// Écran projecteur + pilotage de l'animateur.
import { openStore } from "./store.js";
import { GAMES } from "./games/index.js";
import { PLAYLIST, TITRE_FINAL } from "./content.js";
import { $, h, fmt, newRoomCode, ranking } from "./util.js";

const store = await openStore();
const stage = $("#stage");
const SAVE = "sj-host";

let code = null;
let players = {}, scores = {}, state = {}, nAnswers = 0;
let rounds = [];            // questions du jeu en cours, réponses comprises (jamais publiées avant la révélation)
let renderedKey = "";
let unsubAnswers = null, unsubs = [];
let busy = false;

const R = (p = "") => `rooms/${code}${p ? "/" + p : ""}`;
const save = () => localStorage.setItem(SAVE, JSON.stringify({ code, rounds, uid: store.uid }));

// ------------------------------------------------------------------ Salle
async function createRoom() {
  code = newRoomCode();
  rounds = [];
  // meta d'abord : les règles de sécurité vérifient ensuite que c'est bien l'hôte qui écrit l'état
  await store.set(R("meta"), { host: store.uid, created: store.TS });
  await store.set(R("state"), { phase: "lobby" });
  save();
  attach();
}

async function resumeOrCreate() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE));
    if (s && s.code && s.uid === store.uid) {
      const meta = await store.get(`rooms/${s.code}/meta`);
      if (meta && meta.host === store.uid) {
        code = s.code; rounds = s.rounds || [];
        return attach();
      }
    }
  } catch {}
  return createRoom();
}

function attach() {
  unsubs.forEach((u) => u && u());
  renderedKey = "";
  unsubs = [
    store.on(R("players"), (v) => { players = v || {}; render(); }),
    store.on(R("scores"), (v) => { scores = v || {}; render(); }),
    store.on(R("state"), (v) => { state = v || { phase: "lobby" }; watchAnswers(); render(); }),
  ];
}

function watchAnswers() {
  const key = state.phase === "question" ? state.roundKey : null;
  if (unsubAnswers && unsubAnswers.key === key) return;
  if (unsubAnswers) unsubAnswers();
  unsubAnswers = null;
  nAnswers = 0;
  if (!key) return;
  const u = store.on(R("answers/" + key), (v) => { nAnswers = v ? Object.keys(v).length : 0; render(); });
  unsubAnswers = () => u && u();
  unsubAnswers.key = key;
}

const setState = (s) => store.set(R("state"), s);
const cfgOf = (gi) => PLAYLIST[gi];
const gameOf = (gi) => GAMES[PLAYLIST[gi].type];

// ------------------------------------------------------------------ Enchaînement des phases
async function goIntro(gi) {
  const cfg = cfgOf(gi), game = gameOf(gi);
  rounds = game.buildRounds(cfg);
  save();
  await setState({
    phase: "intro", gi, ri: -1,
    game: { type: cfg.type, title: cfg.title || game.defaults.title, rules: cfg.rules || game.defaults.rules, n: rounds.length, index: gi + 1, total: PLAYLIST.length },
    before: { ...scores },
  });
}

async function goQuestion(ri) {
  const cfg = cfgOf(state.gi), game = gameOf(state.gi);
  await setState({
    ...state, phase: "question", ri,
    roundKey: `g${state.gi}r${ri}`,
    q: rounds[ri].pub,
    duration: cfg.duration || game.defaults.duration,
    startedAt: store.TS,
    reveal: null, last: null, answers: null,
  });
}

async function goReveal() {
  const answers = (await store.get(R("answers/" + state.roundKey))) || {};
  const { points, reveal } = gameOf(state.gi).score(rounds[state.ri], answers, { startedAt: state.startedAt, duration: state.duration });
  const upd = { state: { ...state, phase: "reveal", reveal, last: points, answers: Object.fromEntries(Object.entries(answers).map(([u, a]) => [u, a.v])) } };
  for (const [uid, pts] of Object.entries(points)) upd["scores/" + uid] = (scores[uid] || 0) + pts;
  await store.update(R(), upd);
}

const goScores = () => setState({ ...state, phase: "scores", q: null, reveal: null });
const goEnd = () => setState({ phase: "end", game: null });

async function next() {
  if (busy) return;
  busy = true;
  try {
    const p = state.phase;
    if (p === "lobby") {
      if (!Object.keys(players).length && !confirm("Aucun joueur connecté. Lancer quand même ?")) return;
      await goIntro(0);
    } else if (p === "intro") await goQuestion(0);
    else if (p === "question") await goReveal();
    else if (p === "reveal") await (state.ri + 1 < state.game.n ? goQuestion(state.ri + 1) : goScores());
    else if (p === "scores") await (state.gi + 1 < PLAYLIST.length ? goIntro(state.gi + 1) : goEnd());
  } finally {
    busy = false;
  }
}

async function skipGame() {
  if (["intro", "question", "reveal"].includes(state.phase)) await goScores();
}

async function restart() {
  if (!confirm("Recommencer la partie ? Les scores sont remis à zéro, les joueurs restent connectés.")) return;
  rounds = []; save();
  await store.update(R(), { scores: null, answers: null });
  await setState({ phase: "lobby" });
}

async function kick(uid) {
  const p = players[uid];
  if (p && confirm(`Retirer ${p.name} de la partie ?`)) await store.update(R(), { ["players/" + uid]: null, ["scores/" + uid]: null });
}

// Révélation automatique : temps écoulé ou tout le monde a répondu.
setInterval(() => {
  if (state.phase !== "question" || typeof state.startedAt !== "number") return;
  const left = state.startedAt + state.duration * 1000 - store.now();
  const bar = $("#timer-fill");
  if (bar) bar.style.width = Math.max(0, (left / (state.duration * 1000)) * 100) + "%";
  const sec = $("#timer-sec");
  if (sec) sec.textContent = Math.max(0, Math.ceil(left / 1000));
  const n = Object.keys(players).length;
  if (left < -400 || (n > 0 && nAnswers >= n)) next();
}, 200);

// ------------------------------------------------------------------ Affichage
const joinUrl = () => {
  const u = new URL("index.html", location.href);
  u.search = "?r=" + code + (store.mode === "local" && new URLSearchParams(location.search).has("local") ? "&local=1" : "");
  return u.toString();
};

function render() {
  if (!code) return;
  $("#room-code").textContent = code;
  $("#mode").textContent = store.mode === "local" ? "mode local (test)" : "en ligne";
  $("#mode").className = "badge " + store.mode;
  $("#nplayers").textContent = Object.keys(players).length + " joueur" + (Object.keys(players).length > 1 ? "s" : "");
  renderControls();

  const key = [state.phase, state.gi, state.ri].join("|");
  if (key !== renderedKey) {
    renderedKey = key;
    stage.replaceChildren();
    stage.className = "stage phase-" + state.phase;
    ({ lobby, intro, question, reveal, scores: scoreboard, end }[state.phase] || lobby)();
  }
  // éléments qui bougent sans tout redessiner (on ne recharge pas le lecteur Spotify)
  const list = $("#lobby-players");
  if (list) fillLobby(list);
  const ac = $("#answer-count");
  if (ac) ac.textContent = `${nAnswers} / ${Object.keys(players).length} réponses`;
}

function lobby() {
  const qrBox = h("div", { class: "qr" });
  try {
    const qr = qrcode(0, "M");
    qr.addData(joinUrl());
    qr.make();
    qrBox.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  } catch { qrBox.textContent = "QR indisponible"; }
  stage.append(
    h("div", { class: "lobby" },
      h("div", { class: "lobby-left" },
        h("h1", { class: "title" }, "Soirée jeux"),
        qrBox,
        h("p", { class: "join-hint" }, "Scanne pour rejoindre, ou va sur"),
        h("p", { class: "join-url" }, joinUrl().replace(/^https?:\/\//, "").replace(/\?.*$/, "")),
        h("p", { class: "join-code" }, "Code : ", h("b", {}, code))),
      h("div", { class: "lobby-right" },
        h("h2", {}, "Joueurs"),
        h("div", { id: "lobby-players", class: "chips" }),
        h("p", { class: "muted small" }, "Clique sur un nom pour le retirer."))),
  );
}

function fillLobby(list) {
  const entries = Object.entries(players).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
  list.replaceChildren(...(entries.length
    ? entries.map(([uid, p]) => h("button", { class: "chip", onclick: () => kick(uid) }, p.name))
    : [h("p", { class: "muted" }, "En attente des joueurs…")]));
}

function intro() {
  const g = state.game;
  stage.append(h("div", { class: "intro" },
    h("p", { class: "kicker" }, `Jeu ${g.index} / ${g.total}`),
    h("h1", { class: "title" }, g.title),
    h("p", { class: "rules" }, g.rules),
    h("p", { class: "muted" }, `${g.n} question${g.n > 1 ? "s" : ""}`)));
}

function question() {
  const g = state.game;
  const box = h("div", { class: "question" });
  stage.append(
    h("div", { class: "qhead" },
      h("span", { class: "kicker" }, `${g.title} · question ${state.ri + 1} / ${g.n}`),
      h("span", { id: "answer-count", class: "kicker" }, ""),
      h("span", { id: "timer-sec", class: "timer-sec" }, state.duration)),
    h("div", { class: "timer" }, h("div", { id: "timer-fill", class: "timer-fill" })),
    box);
  GAMES[g.type].host.question(box, state.q);
}

function reveal() {
  const g = state.game;
  const box = h("div", { class: "question" });
  const winners = Object.entries(state.last || {}).sort((a, b) => b[1] - a[1]);
  stage.append(
    h("div", { class: "qhead" }, h("span", { class: "kicker" }, `${g.title} · question ${state.ri + 1} / ${g.n}`)),
    box,
    h("div", { class: "winners" },
      winners.length
        ? winners.map(([uid, pts]) => h("span", { class: "chip ok" }, (players[uid]?.name || "?") + "  +" + fmt(pts)))
        : h("span", { class: "muted" }, "Personne n'a trouvé !")));
  GAMES[g.type].host.reveal(box, state.q, state.reveal);
}

function scoreboard() {
  const before = ranking(players, state.before || {});
  const hadScores = before.some((p) => p.score > 0); // pas de flèches après le tout premier jeu
  const prevRank = Object.fromEntries(before.map((p) => [p.uid, p.rank]));
  const list = ranking(players, scores);
  stage.append(
    h("h1", { class: "title" }, "Classement"),
    h("p", { class: "kicker" }, state.game ? `après « ${state.game.title} »` : ""),
    h("ol", { class: "board" }, list.map((p, i) => {
      const gain = p.score - ((state.before || {})[p.uid] || 0);
      const d = hadScores ? (prevRank[p.uid] || p.rank) - p.rank : 0;
      return h("li", { class: "row", style: `animation-delay:${i * 90}ms` },
        h("span", { class: "rank" }, p.rank),
        h("span", { class: "name" }, p.name),
        h("span", { class: "move " + (d > 0 ? "up" : d < 0 ? "down" : "") }, d > 0 ? "▲" + d : d < 0 ? "▼" + -d : ""),
        h("span", { class: "gain" }, gain ? "+" + fmt(gain) : ""),
        h("span", { class: "score" }, fmt(p.score)));
    })));
}

function end() {
  const list = ranking(players, scores);
  const pod = [list[1], list[0], list[2]];
  stage.append(
    h("h1", { class: "title" }, TITRE_FINAL),
    h("div", { class: "podium" }, pod.map((p, i) => p
      ? h("div", { class: "step step-" + [2, 1, 3][i] },
          h("div", { class: "pname" }, p.name),
          h("div", { class: "pscore" }, fmt(p.score)),
          h("div", { class: "block" }, p.rank))
      : h("div", { class: "step empty" }))),
    h("ol", { class: "board small", start: 4 }, list.slice(3).map((p) =>
      h("li", { class: "row" }, h("span", { class: "rank" }, p.rank), h("span", { class: "name" }, p.name), h("span"), h("span"), h("span", { class: "score" }, fmt(p.score))))));
}

function renderControls() {
  const p = state.phase;
  const g = state.game;
  const label = {
    lobby: "Lancer la partie",
    intro: "Première question",
    question: "Révéler maintenant",
    reveal: g && state.ri + 1 < g.n ? "Question suivante" : "Voir le classement",
    scores: state.gi + 1 < PLAYLIST.length ? "Jeu suivant" : "Résultats finaux",
    end: "Partie terminée",
  }[p] || "Suivant";
  const bar = $("#controls");
  bar.replaceChildren(...[
    h("button", { class: "btn primary", disabled: p === "end", onclick: next }, label + "  ⏎"),
    ["intro", "question", "reveal"].includes(p) ? h("button", { class: "btn", onclick: skipGame }, "Passer ce jeu") : null,
    p !== "lobby" ? h("button", { class: "btn", onclick: restart }, "Recommencer") : null,
    h("button", { class: "btn", onclick: () => confirm("Créer une nouvelle salle ? Les joueurs devront rescanner le QR.") && createRoom() }, "Nouvelle salle"),
    store.mode === "local" ? h("a", { class: "btn", href: joinUrl(), target: "_blank", rel: "noopener" }, "+ Joueur test") : null,
    h("span", { class: "muted small keys" }, "Espace : suivant · F : plein écran · H : masquer"),
  ].filter(Boolean));
}

addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (e.code === "Space" || e.code === "ArrowRight" || e.code === "Enter") { e.preventDefault(); next(); }
  if (e.code === "KeyF") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (e.code === "KeyH") document.body.classList.toggle("hide-controls");
});

await resumeOrCreate();
