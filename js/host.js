// Écran projecteur + pilotage de l'animateur.
import { openStore } from "./store.js";
import { GAMES } from "./games/index.js";
import { PLAYLIST, TITRE_FINAL } from "./content.js";
import { $, h, fmt, newRoomCode, ranking, secs } from "./util.js";

const store = await openStore();
const stage = $("#stage");
const SAVE = "sj-host";

let code = null;
let players = {}, scores = {}, state = {}, nAnswers = 0, nDone = 0;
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
    store.on(R("players"), (v) => { players = v || {}; checkTries(); render(); }),
    store.on(R("scores"), (v) => { scores = v || {}; render(); }),
    store.on(R("state"), (v) => { state = v || { phase: "lobby" }; watchAnswers(); checkTries(); render(); }),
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

// ------------------------------------------------------------------ Jeux à vies (plusieurs essais par question)
// Les essais sont écrits par chaque joueur dans players/<uid>/tries/<question> ; l'hôte les vérifie
// et publie le résultat dans state/fb (trouvé ou non, nombre d'erreurs).
const livesGame = () => (state.phase === "question" && state.gi != null ? gameOf(state.gi).lives : 0);
const triesOf = (uid) => Object.values(players[uid]?.tries?.[state.roundKey] || {}).filter(Boolean).sort((a, b) => (a.at || 0) - (b.at || 0));
function checkTries() {
  const lives = livesGame();
  if (!lives || !rounds[state.ri]) { nDone = 0; return; }
  const g = gameOf(state.gi), fb = {};
  nDone = 0;
  for (const uid of Object.keys(players)) {
    const t = triesOf(uid);
    if (!t.length) continue;
    if (g.feedback) { // le jeu calcule lui-même son retour (ex. blind test : titre / artiste trouvés)
      fb[uid] = g.feedback(rounds[state.ri], t);
      if (fb[uid].done) nDone++;
      continue;
    }
    const okAt = t.findIndex((x) => g.check(rounds[state.ri], x.v));
    const used = okAt >= 0 ? t.slice(0, okAt + 1) : t.slice(0, lives);
    fb[uid] = { n: used.length, ok: okAt >= 0 && okAt < lives, w: okAt >= 0 ? okAt : used.length };
    if (fb[uid].ok || fb[uid].w >= lives) nDone++;
  }
  if (JSON.stringify(fb) !== JSON.stringify(state.fb || {})) store.set(R("state/fb"), fb);
}
const cfgOf = (gi) => PLAYLIST[gi];
const gameOf = (gi) => GAMES[PLAYLIST[gi].type];

// ------------------------------------------------------------------ Enchaînement des phases
// Menu : l'animateur choisit le jeu. played = jeux déjà joués, play = compteur de manches.
const goMenu = () => setState({ phase: "menu", played: state.played || [], play: state.play || 0, langue: state.langue || "mix", chrono: chrono() });
const langue = () => state.langue || "mix";
// chrono par question (secondes, 0 = sans chrono) : à la fin, la solution s'affiche
const chrono = () => state.chrono ?? 45;
async function setChrono(v) {
  if (state.phase === "menu" && v !== chrono()) await setState({ ...state, chrono: v });
}
const chronoLeft = () => state.chronoLeft != null ? state.chronoLeft : state.chronoEnd ? state.chronoEnd - store.now() : null;
async function toggleChrono() {
  if (state.phase !== "question" || !state.chronoEnd) return;
  if (state.chronoLeft != null) await setState({ ...state, chronoEnd: store.now() + state.chronoLeft, chronoLeft: null });
  else await setState({ ...state, chronoLeft: Math.max(0, state.chronoEnd - store.now()) });
}
const withLang = (cfg) => ({ ...cfg, langue: langue() });
async function setLangue(l) {
  if (state.phase === "menu" && l !== langue()) await setState({ ...state, langue: l });
}

// opt : variante choisie au lancement (ex. une décennie) -> { key, opts }
async function goIntro(gi, opt) {
  const game = gameOf(gi);
  const cfg = withLang({ ...cfgOf(gi), ...(opt ? opt.opts : {}) });
  rounds = game.buildRounds(cfg);
  save();
  const key = opt ? `${gi}:${opt.key}` : String(gi);
  const played = [...new Set([...(state.played || []), key])];
  const play = (state.play || 0) + 1;
  await setState({
    phase: "intro", gi, ri: -1, played, play, opts: opt ? opt.opts : null, langue: langue(), chrono: chrono(),
    game: { type: cfg.type, title: game.titleFor ? game.titleFor(cfg) : cfg.title || game.defaults.title, rules: cfg.rules || game.defaults.rules, n: rounds.length, index: play },
    before: { ...scores },
  });
}

const isPlayed = (key) => (state.played || []).includes(key);

async function pickGame(gi, opt) {
  if (busy || state.phase !== "menu") return;
  const g = gameOf(gi);
  if (g.options && !opt) return showOptions(gi);
  if (isPlayed(opt ? `${gi}:${opt.key}` : String(gi)) && !confirm("Déjà joué. Le relancer ? Les points s'ajoutent au score.")) return;
  busy = true;
  try { await goIntro(gi, opt); } finally { busy = false; }
}

// Espace dans le menu : premier jeu simple (sans variante) pas encore joué.
const nextUnplayed = () => PLAYLIST.findIndex((c, i) => !GAMES[c.type].options && !isPlayed(String(i)));

// Variante avec cases à cocher (ex. décennies du blind test)
function showChecks(gi, o, modal) {
  const boxes = o.checks.map((c) => h("input", { type: "checkbox", value: c.key, checked: true }));
  const box = modal.querySelector(".modal-box");
  box.replaceChildren(
    h("h2", {}, o.label),
    h("p", { class: "muted" }, "Coche les décennies à jouer"),
    h("div", { class: "check-grid" }, o.checks.map((c, i) => h("label", { class: "check" }, boxes[i], h("span", {}, c.label), h("small", { class: "muted" }, c.n + " titres")))),
    h("div", { class: "check-actions" },
      h("button", { class: "btn", onclick: () => boxes.forEach((b) => (b.checked = true)) }, "Tout cocher"),
      h("button", { class: "btn", onclick: () => boxes.forEach((b) => (b.checked = false)) }, "Tout décocher"),
      h("button", { class: "btn primary", onclick: () => {
        const sel = boxes.filter((b) => b.checked).map((b) => Number(b.value));
        if (!sel.length) return alert("Coche au moins une décennie.");
        modal.remove();
        pickGame(gi, { key: o.key + ":" + sel.join(","), opts: { ...o.opts, decennies: sel } });
      } }, "Lancer ▶")),
    h("button", { class: "btn", onclick: () => modal.remove() }, "Annuler"));
}

// Choix de la variante (décennie…) dans une fenêtre par-dessus le menu.
function showOptions(gi) {
  const cfg = cfgOf(gi), g = gameOf(gi);
  const close = () => modal.remove();
  const modal = h("div", { class: "modal", onclick: (e) => e.target === modal && close() },
    h("div", { class: "modal-box" },
      h("h2", {}, (g.icon || "") + "  " + (cfg.title || g.defaults.title)),
      h("p", { class: "muted" }, cfg.choisir || "Choisis une décennie"),
      h("div", { class: "opt-grid" }, g.options(withLang(cfg)).map((o) =>
        h("button", { class: "opt-btn" + (isPlayed(`${gi}:${o.key}`) ? " done" : ""), disabled: !o.n, onclick: () => o.checks ? showChecks(gi, o, modal) : (close(), pickGame(gi, o)) },
          h("span", { class: "olabel" }, o.label),
          h("small", {}, o.n ? `${o.n} question${o.n > 1 ? "s" : ""}` : "pas encore de contenu"),
          isPlayed(`${gi}:${o.key}`) ? h("small", { class: "gdone" }, "✓ joué") : null))),
      h("button", { class: "btn", onclick: close }, "Annuler")));
  stage.append(modal);
}

async function goQuestion(ri) {
  const cfg = { ...cfgOf(state.gi), ...(state.opts || {}) }, game = gameOf(state.gi);
  await setState({
    ...state, phase: "question", ri,
    roundKey: `p${state.play || 0}g${state.gi}r${ri}` + (rounds[ri].v ? "v" + rounds[ri].v : ""),
    q: rounds[ri].pub,
    duration: cfg.duration ?? game.defaults.duration ?? 0,
    startedAt: store.TS,
    step: 0, stepAt: [store.TS], fb: null, // étapes successives (jeux à dévoilement progressif), essais vérifiés
    chronoEnd: chrono() ? store.now() + chrono() * 1000 : null, chronoLeft: null, chronoTotal: chrono(),
    reveal: null, last: null, answers: null,
  });
}

async function goReveal() {
  let answers = (await store.get(R("answers/" + state.roundKey))) || {};
  if (gameOf(state.gi).lives) answers = Object.fromEntries(Object.keys(players).map((u) => [u, triesOf(u)]).filter(([, t]) => t.length));
  const { points, reveal, times: gt } = gameOf(state.gi).score(rounds[state.ri], answers, { startedAt: state.startedAt, duration: state.duration, stepAt: state.stepAt });
  // délai de réponse de chacun (ms depuis le début de la question)
  const times = {};
  for (const [u, a] of Object.entries(answers)) {
    const at = gt && gt[u] != null ? gt[u] : Array.isArray(a) ? (a[a.length - 1] || {}).at : a && a.at;
    const t = secs(at, state.startedAt);
    if (t) times[u] = t;
  }
  const upd = { state: { ...state, phase: "reveal", reveal, last: points, times, answers: Object.fromEntries(Object.entries(answers).map(([u, a]) => [u, Array.isArray(a) ? a[a.length - 1].v : a.v])) } };
  for (const [uid, pts] of Object.entries(points)) upd["scores/" + uid] = (scores[uid] || 0) + pts;
  await store.update(R(), upd);
}

const goScores = () => setState({ ...state, phase: "scores", q: null, reveal: null });
const goEnd = () => setState({ phase: "end", game: null, played: state.played || [], play: state.play || 0, langue: langue(), chrono: chrono() });

async function next() {
  if (busy) return;
  busy = true;
  try {
    const p = state.phase;
    if (p === "lobby") {
      if (!Object.keys(players).length && !confirm("Aucun joueur connecté. Lancer quand même ?")) return;
      await goMenu();
    } else if (p === "menu") {
      const gi = nextUnplayed();
      if (gi >= 0) await goIntro(gi);
    } else if (p === "intro") await goQuestion(0);
    else if (p === "question") {
      const g = gameOf(state.gi), st = state.step || 0;
      if (g.steps && st < g.steps - 1) await setState({ ...state, step: st + 1, stepAt: [...(state.stepAt || []), store.TS] });
      else await goReveal();
    }
    else if (p === "reveal") await (state.ri + 1 < state.game.n ? goQuestion(state.ri + 1) : goScores());
    else if (p === "scores") await goMenu();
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
  const n = Object.keys(players).length;
  if (n > 0 && (livesGame() ? nDone : nAnswers) >= n) return next();
  if (state.chronoEnd && !state.duration) {
    const total = (state.chronoTotal || 45) * 1000, left = chronoLeft();
    const bar = $("#timer-fill");
    if (bar) bar.style.width = Math.max(0, (left / total) * 100) + "%";
    const sec = $("#timer-sec");
    if (sec) { sec.textContent = Math.max(0, Math.ceil(left / 1000)); sec.classList.toggle("paused", state.chronoLeft != null); sec.classList.toggle("hurry", left < 10000); }
    if (busy || state.chronoLeft != null) return;
    if (left <= 0) { busy = true; goReveal().finally(() => (busy = false)); return; } // temps écoulé : on révèle
    // jeux à étapes (image mystère) : l'image se dévoile au fil du chrono
    const g = gameOf(state.gi), st = state.step || 0;
    if (g.steps && st < g.steps - 1 && Math.floor((total - left) / (total / g.steps)) > st) {
      busy = true;
      setState({ ...state, step: st + 1, stepAt: [...(state.stepAt || []), store.TS] }).finally(() => (busy = false));
    }
    return;
  }
  if (!state.duration) return; // sans chrono : on attend toutes les réponses ou la touche Espace
  const left = state.startedAt + state.duration * 1000 - store.now();
  const bar = $("#timer-fill");
  if (bar) bar.style.width = Math.max(0, (left / (state.duration * 1000)) * 100) + "%";
  const sec = $("#timer-sec");
  if (sec) sec.textContent = Math.max(0, Math.ceil(left / 1000));
  if (left < -400) next();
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

  qrCorner();
  const key = [state.phase, state.gi, state.ri, state.phase === "menu" ? state.langue + "/" + chrono() : "", state.phase === "question" ? state.step || 0 : ""].join("|");
  if (key !== renderedKey) {
    renderedKey = key;
    Object.values(GAMES).forEach((gm) => gm.host.onStage && gm.host.onStage(state)); // ex. couper la musique
    stage.replaceChildren();
    stage.className = "stage phase-" + state.phase;
    ({ lobby, menu, intro, question, reveal, scores: scoreboard, end }[state.phase] || lobby)();
  }
  // éléments qui bougent sans tout redessiner (on ne recharge pas le lecteur Spotify)
  const list = $("#lobby-players");
  if (list) fillLobby(list);
  const wn = $("#winners");
  if (wn) fillWinners(wn);
  const ac = $("#answer-count");
  if (ac) ac.textContent = livesGame() ? `${nDone} / ${Object.keys(players).length} ont terminé` : `${nAnswers} / ${Object.keys(players).length} réponses`;
}

// QR code toujours visible (hors écran d'accueil où il est en grand) pour rejoindre en cours de partie
let qrEl = null, qrFor = "";
function qrSvg(cell) {
  const qr = qrcode(0, "M");
  qr.addData(joinUrl());
  qr.make();
  return qr.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}
function qrCorner() {
  if (!code) return;
  if (!qrEl) { qrEl = h("div", { class: "qr-corner" }); document.body.append(qrEl); }
  if (qrFor !== code) {
    qrFor = code;
    try {
      const img = h("div", { class: "qr-img" });
      img.innerHTML = qrSvg(4);
      qrEl.replaceChildren(img, h("div", { class: "qr-cap" }, "Rejoindre · ", h("b", {}, code)));
    } catch { qrEl.textContent = code; }
  }
  const show = state.phase && state.phase !== "lobby";
  qrEl.classList.toggle("hidden", !show);
  document.body.classList.toggle("with-qr", !!show);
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

function menu() {
  const played = state.played || [];
  const top = ranking(players, scores).slice(0, 5);
  stage.append(
    h("div", { class: "menu" },
      h("div", { class: "menu-main" },
        h("div", { class: "menu-head" },
          h("h1", { class: "title" }, "Choisis le prochain jeu"),
          h("div", { class: "lang-switch" },
            h("button", { class: "lang" + (langue() === "mix" ? " on" : ""), onclick: () => setLangue("mix") }, "🌍 Mix français + international"),
            h("button", { class: "lang" + (langue() === "fr" ? " on" : ""), onclick: () => setLangue("fr") }, "🇫🇷 100 % français")),
          h("div", { class: "lang-switch" },
            [[45, "⏱ Chrono 45 s"], [60, "⏱ 60 s"], [0, "Sans chrono"]].map(([v, t]) => h("button", { class: "lang" + (chrono() === v ? " on" : ""), onclick: () => setChrono(v) }, t)))),
        h("p", { class: "muted" }, state.play ? `${state.play} manche${state.play > 1 ? "s" : ""} jouée${state.play > 1 ? "s" : ""}` : "Clique sur un jeu pour le lancer."),
        h("div", { class: "games" }, PLAYLIST.map((cfg, gi) => {
          const g = GAMES[cfg.type];
          let meta, done;
          if (g.options) {
            const nDone = played.filter((k) => k.startsWith(gi + ":")).length;
            let total = 0;
            try { total = g.options(withLang(cfg)).reduce((t, o) => t + (o.n || 0), 0); } catch {}
            meta = total ? cfg.choisir || "Choisir une variante" : "Pas encore de contenu";
            done = nDone ? `✓ ${nDone} jouée${nDone > 1 ? "s" : ""}` : null;
          } else {
            let n = 0;
            try { n = g.buildRounds(withLang(cfg)).length; } catch {}
            meta = `${n} question${n > 1 ? "s" : ""}`;
            done = played.includes(String(gi)) ? "✓ joué" : null;
          }
          return h("button", { class: "game-card" + (done && !g.options ? " done" : ""), onclick: () => pickGame(gi) },
            h("div", { class: "gicon" }, g.icon || "🎲"),
            h("div", { class: "gtitle" }, cfg.title || g.defaults.title),
            h("div", { class: "gtype muted" }, g.label || g.defaults.title),
            h("div", { class: "gmeta" }, meta, done ? h("span", { class: "gdone" }, done) : null));
        }))),
      top.length && top.some((p) => p.score > 0)
        ? h("div", { class: "menu-side" },
            h("h2", {}, "Classement"),
            h("ol", { class: "mini-board" }, top.map((p) =>
              h("li", {}, h("span", { class: "rank" }, p.rank), h("span", { class: "name" }, p.name), h("span", { class: "score" }, fmt(p.score))))))
        : null),
  );
}

function intro() {
  const g = state.game;
  stage.append(h("div", { class: "intro" },
    h("p", { class: "kicker" }, `Manche ${g.index}` + (state.langue === "fr" ? " · 100 % français" : "")),
    h("h1", { class: "title" }, g.title),
    h("p", { class: "rules" }, g.rules),
    h("p", { class: "muted" }, `${g.n} question${g.n > 1 ? "s" : ""}`)));
}

// Contexte donné aux mini-jeux : joueurs, heure de départ de la question, horloge partagée.
const hostCtx = () => ({
  players,
  get startedAt() { return typeof state.startedAt === "number" ? state.startedAt : store.now(); },
  now: () => store.now(),
  get step() { return state.step || 0; },
  // remplace la question en cours (ex. vidéo bloquée) et la relance
  replaceRound: async (fn) => {
    if (state.phase !== "question") return false;
    const nr = fn(rounds, state.ri);
    if (!nr) return false;
    nr.v = (rounds[state.ri].v || 0) + 1; // nouvelle clé de réponses
    rounds[state.ri] = nr; save();
    await goQuestion(state.ri);
    return true;
  },
  // correction manuelle des points par l'animateur (ex. réponse tapée mal reconnue)
  award: async (uid, delta, done) => {
    const last = { ...(state.last || {}) };
    last[uid] = Math.max(0, (last[uid] || 0) + delta);
    if (!last[uid]) delete last[uid];
    await store.update(R(), { ["scores/" + uid]: Math.max(0, (scores[uid] || 0) + delta), "state/last": last });
    done && done();
  },
});

function question() {
  const g = state.game;
  const box = h("div", { class: "question" });
  stage.append(
    h("div", { class: "qhead" },
      h("span", { class: "kicker" }, `${g.title} · question ${state.ri + 1} / ${g.n}`),
      h("span", { id: "answer-count", class: "kicker" }, ""),
      state.duration || state.chronoEnd ? h("span", { id: "timer-sec", class: "timer-sec" }, state.duration || state.chronoTotal || "") : h("span")),
    state.duration || state.chronoEnd ? h("div", { class: "timer" }, h("div", { id: "timer-fill", class: "timer-fill" })) : h("div", { class: "timer-space" }),
    box);
  GAMES[g.type].host.question(box, state.q, hostCtx());
}

function fillWinners(el) {
  const winners = Object.entries(state.last || {}).sort((a, b) => b[1] - a[1]);
  el.replaceChildren(...(winners.length
    ? winners.map(([uid, pts]) => h("span", { class: "chip ok" }, (players[uid]?.name || "?") + "  +" + fmt(pts), (state.times || {})[uid] ? h("small", { class: "chip-t" }, " · " + state.times[uid]) : ""))
    : [h("span", { class: "muted" }, "Personne n'a trouvé !")]));
}

function reveal() {
  const g = state.game;
  const box = h("div", { class: "question" });
  stage.append(
    h("div", { class: "qhead" }, h("span", { class: "kicker" }, `${g.title} · question ${state.ri + 1} / ${g.n}`)),
    box,
    h("div", { id: "winners", class: "winners" }));
  GAMES[g.type].host.reveal(box, state.q, state.reveal, hostCtx());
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
    lobby: "Ouvrir le menu des jeux",
    menu: nextUnplayed() >= 0 ? "Lancer le prochain jeu" : "Clique sur un jeu",
    intro: "Première question",
    question: (() => {
      const gm = g && GAMES[g.type];
      if (gm && gm.steps) return (state.step || 0) < gm.steps - 1 ? `Étape suivante (${(state.step || 0) + 2}/${gm.steps})` : "Révéler la réponse";
      return "Révéler maintenant";
    })(),
    reveal: g && state.ri + 1 < g.n ? "Question suivante" : "Voir le classement",
    scores: "Retour au menu des jeux",
    end: "Partie terminée",
  }[p] || "Suivant";
  const bar = $("#controls");
  bar.replaceChildren(...[
    h("button", { class: "btn primary", disabled: p === "end" || (p === "menu" && nextUnplayed() < 0), onclick: next }, label + "  ⏎"),
    ["menu", "scores"].includes(p) ? h("button", { class: "btn", onclick: () => confirm("Terminer la soirée et afficher le podium final ?") && goEnd() }, "Podium final") : null,
    p === "end" ? h("button", { class: "btn", onclick: goMenu }, "Revenir au menu") : null,
    p === "question" && state.chronoEnd ? h("button", { class: "btn", onclick: toggleChrono }, state.chronoLeft != null ? "▶ Reprendre le chrono (T)" : "⏸ Pause chrono (T)") : null,
    ["intro", "question", "reveal"].includes(p) ? h("button", { class: "btn", onclick: skipGame }, "Passer ce jeu") : null,
    p !== "lobby" ? h("button", { class: "btn", onclick: restart }, "Recommencer") : null,
    h("button", { class: "btn", onclick: () => confirm("Créer une nouvelle salle ? Les joueurs devront rescanner le QR.") && createRoom() }, "Nouvelle salle"),
    store.mode === "local" ? h("a", { class: "btn", href: joinUrl(), target: "_blank", rel: "noopener" }, "+ Joueur test") : null,
    ["lobby", "menu"].includes(p) ? h("a", { class: "btn", href: "verif-videos.html", target: "_blank", rel: "noopener" }, "🔍 Vérifier les vidéos") : null,
    h("span", { class: "muted small keys" }, "Espace : suivant · T : pause chrono · F : plein écran · H : masquer"),
  ].filter(Boolean));
}

addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (e.code === "Space" || e.code === "ArrowRight" || e.code === "Enter") { e.preventDefault(); next(); }
  if (e.code === "KeyF") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (e.code === "KeyH") document.body.classList.toggle("hide-controls");
  if (e.code === "KeyT") toggleChrono();
});

await resumeOrCreate();
