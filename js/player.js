// Téléphone du joueur : rejoindre avec un pseudo, puis répondre.
import { openStore } from "./store.js";
import { GAMES } from "./games/index.js";
import { $, h, fmt, ranking } from "./util.js";

const app = $("#app");
let store;
try {
  store = await openStore();
} catch (e) {
  app.replaceChildren(h("div", { class: "card-p" }, h("h2", {}, "Connexion impossible"), h("p", {}, "Vérifie ta connexion internet puis recharge la page.")));
  throw e;
}
const uid = store.uid;
const params = new URLSearchParams(location.search);
let code = (params.get("r") || "").toUpperCase();
let joined = false;
let state = {}, players = {}, scores = {}, myAnswer = null;
let renderedKey = "", unsubs = [], unsubAns = null;

const R = (p = "") => `rooms/${code}${p ? "/" + p : ""}`;

// ------------------------------------------------------------------ Rejoindre
function joinView(msg) {
  joined = false;
  unsubs.forEach((u) => u && u());
  let saved = "";
  try { saved = localStorage.getItem("sj-name") || ""; } catch {}
  const name = h("input", { id: "name", maxlength: 16, placeholder: "Ton prénom ou pseudo", value: saved, autocomplete: "off" });
  const room = h("input", { id: "room", maxlength: 4, placeholder: "Code de la salle", value: code, style: "text-transform:uppercase", autocomplete: "off" });
  const err = h("p", { class: "err" }, msg || "");
  const btn = h("button", { class: "btn primary big", type: "submit" }, "C'est parti !");
  const limit = (p) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000))]);
  let busyJoin = false;
  const go = async (e) => {
    e.preventDefault();
    if (busyJoin) return;
    const n = name.value.trim().replace(/\s+/g, " ");
    code = room.value.trim().toUpperCase();
    if (!n) return (err.textContent = "Entre un prénom ou un pseudo.");
    if (!/^[A-Z]{4}$/.test(code)) return (err.textContent = "Le code de la salle fait 4 lettres.");
    busyJoin = true; btn.disabled = true; btn.textContent = "Connexion…"; err.textContent = "";
    try {
      const meta = await limit(store.get(R("meta")));
      if (!meta) { err.textContent = "Salle introuvable. Vérifie le code affiché à l'écran."; return; }
      const taken = Object.entries((await limit(store.get(R("players")))) || {})
        .some(([u, p]) => u !== uid && String(p?.name || "").toLowerCase() === n.toLowerCase());
      if (taken) { err.textContent = "Ce pseudo est déjà pris dans la partie : choisis-en un autre (ex. ajoute une initiale)."; return; }
      await limit(store.set(R("players/" + uid), { name: n, joined: store.TS }));
      try { localStorage.setItem("sj-name", n); } catch {}
      enter();
    } catch (ex) {
      err.textContent = ex && ex.message === "timeout"
        ? "La connexion ne répond pas. Vérifie le wifi / la 4G et réessaie."
        : "Impossible de rejoindre (" + (ex?.code || ex?.message || "erreur") + "). Recharge la page et réessaie.";
    } finally {
      busyJoin = false; btn.disabled = false; btn.textContent = "C'est parti !";
    }
  };
  app.replaceChildren(h("form", { class: "join", onsubmit: go },
    h("h1", { class: "title" }, "Soirée jeux"),
    name,
    code && params.get("r") ? null : room,
    btn,
    err));
  if (code && params.get("r")) room.value = code;
  name.focus();
}

function enter() {
  joined = true;
  renderedKey = "";
  history.replaceState(null, "", "?r=" + code + (params.has("local") ? "&local=1" : ""));
  keepAwake();
  unsubs = [
    store.on(R("players"), (v) => {
      players = v || {};
      if (joined && !players[uid]) return joinView("Tu as été retiré de la partie. Tu peux revenir avec un pseudo.");
      render();
    }),
    store.on(R("scores"), (v) => { scores = v || {}; render(); }),
    store.on(R("state"), (v) => { state = v || {}; watchMyAnswer(); render(); }),
  ];
}

function watchMyAnswer() {
  const key = state.roundKey || null;
  if (unsubAns && unsubAns.key === key) return;
  if (unsubAns) unsubAns();
  myAnswer = null;
  if (!key) { unsubAns = null; return; }
  const u = store.on(R(`answers/${key}/${uid}`), (v) => { myAnswer = v ? v.v : null; render(); });
  unsubAns = () => u && u();
  unsubAns.key = key;
}

// Jeux à vies : chaque essai est ajouté dans players/<moi>/tries/<question>/<n>
const myTries = () => Object.values(players[uid]?.tries?.[state.roundKey] || {}).filter(Boolean);
async function submitTry(v) {
  const game = state.game && GAMES[state.game.type];
  const n = myTries().length;
  if (state.phase !== "question" || !game || n >= game.lives) return;
  await store.set(R(`players/${uid}/tries/${state.roundKey}/${n}`), { v, at: store.TS });
}

async function submit(v) {
  if (myAnswer || state.phase !== "question") return;
  myAnswer = v;
  render();
  try { await store.set(R(`answers/${state.roundKey}/${uid}`), { v, at: store.TS }); }
  catch { myAnswer = null; render(); }
}

// ------------------------------------------------------------------ Affichage
// un bug d'affichage ne doit jamais bloquer le joueur : on affiche un message et on réessaie
function render() {
  try { renderInner(); }
  catch (e) {
    console.error(e);
    renderedKey = "";
    app.replaceChildren(h("div", { class: "sent" }, h("div", { class: "icon" }, "⏳"), h("p", {}, "Tu es dans la partie !"), h("p", { class: "muted" }, "Regarde l'écran, la prochaine question va s'afficher ici.")));
  }
}
function renderInner() {
  if (!joined) return;
  const me = players[uid];
  const key = [state.phase, state.gi, state.ri, state.step || 0, myAnswer, timeUp(), Object.keys(players).length, myTries().length, JSON.stringify((state.fb || {})[uid] || null)].join("|");
  $("#me").textContent = me ? me.name + " · " + fmt(scores[uid] || 0) + " pts" : "";
  if (key === renderedKey) return;
  renderedKey = key;
  const box = h("div", { class: "screen" });
  const g = state.game;
  const game = g && GAMES[g.type];

  switch (state.phase) {
    case "menu": {
      const list = ranking(players, scores);
      const mine = list.find((p) => p.uid === uid);
      box.append(h("div", { class: "sent" }, h("div", { class: "icon" }, "🎲"), h("p", {}, "L'animateur choisit le prochain jeu…"),
        mine && mine.score > 0 ? h("p", { class: "muted" }, `Tu es ${mine.rank}${mine.rank === 1 ? "er" : "e"} sur ${list.length} · ${fmt(mine.score)} pts`) : h("p", { class: "muted" }, "Regarde l'écran !")));
      break;
    }
    case "intro":
      box.append(h("p", { class: "kicker" }, `Manche ${g.index}`), h("h2", {}, g.title), h("p", { class: "rules" }, g.rules), h("p", { class: "muted" }, "Regarde l'écran, ça va commencer !"));
      break;
    case "question":
      if (state.duration) box.append(h("div", { class: "timer" }, h("div", { id: "timer-fill", class: "timer-fill" })));
      else if (state.chronoEnd) box.append(h("div", { class: "chrono-row" }, h("span", { id: "timer-sec", class: "timer-sec small" }, ""), h("div", { class: "timer" }, h("div", { id: "timer-fill", class: "timer-fill" }))));
      if (game.lives) game.player.question(box, state.q, submitTry, { tries: myTries(), fb: (state.fb || {})[uid], lives: game.lives });
      else if (myAnswer) box.append(h("div", { class: "sent" }, h("div", { class: "icon" }, "✓"), h("p", {}, "Réponse envoyée"), h("p", { class: "muted" }, game.player.answerLabel ? game.player.answerLabel(state.q, myAnswer) : "")));
      else if (timeUp()) box.append(h("div", { class: "sent" }, h("div", { class: "icon" }, "⏱"), h("p", {}, "Trop tard !")));
      else game.player.question(box, state.q, submit);
      break;
    case "reveal": {
      const pts = (state.last || {})[uid];
      const answered = (state.answers || {})[uid];
      box.append(
        h("div", { class: "verdict " + (pts ? "ok" : "ko") },
          h("div", { class: "icon" }, pts ? "✓" : "✗"),
          h("p", { class: "big" }, pts ? "+" + fmt(pts) : answered ? "Raté !" : "Pas de réponse"),
          (state.times || {})[uid] ? h("p", { class: "muted" }, "Répondu en " + state.times[uid]) : ""),
        game.player.revealText ? h("p", { class: "muted" }, game.player.revealText(state.q, state.reveal)) : null);
      break;
    }
    case "scores":
    case "end": {
      const list = ranking(players, scores);
      const mine = list.find((p) => p.uid === uid);
      box.append(
        h("p", { class: "kicker" }, state.phase === "end" ? "Classement final" : "Classement"),
        h("div", { class: "myrank" }, mine ? mine.rank + (mine.rank === 1 ? "er" : "e") : "–"),
        h("p", { class: "muted" }, `sur ${list.length} · ${fmt(mine ? mine.score : 0)} pts`),
        state.phase === "end" ? h("p", {}, "Merci d'avoir joué !") : h("p", { class: "muted" }, "Prochain jeu dans un instant…"));
      break;
    }
    default:
      box.append(h("div", { class: "sent" }, h("div", { class: "icon" }, "🎉"), h("p", {}, "Tu es dans la partie !"), h("p", { class: "muted" }, `${Object.keys(players).length} joueur(s) connecté(s). On attend le lancement…`)));
  }
  app.replaceChildren(box);
}

const timeUp = () => state.phase === "question" && state.duration > 0 && typeof state.startedAt === "number" && store.now() > state.startedAt + state.duration * 1000;

setInterval(() => {
  if (state.phase === "question" && !state.duration && state.chronoEnd) { // chrono de l'animateur (affichage seulement)
    const left = state.chronoLeft != null ? state.chronoLeft : state.chronoEnd - store.now(), total = (state.chronoTotal || 45) * 1000;
    const bar = $("#timer-fill"), sec = $("#timer-sec");
    if (bar) bar.style.width = Math.max(0, Math.min(100, (left / total) * 100)) + "%";
    if (sec) sec.textContent = Math.max(0, Math.ceil(left / 1000)) + " s" + (state.chronoLeft != null ? " ⏸" : "");
    return;
  }
  if (state.phase !== "question" || !state.duration || typeof state.startedAt !== "number") return;
  const left = state.startedAt + state.duration * 1000 - store.now();
  const bar = $("#timer-fill");
  if (bar) bar.style.width = Math.max(0, (left / (state.duration * 1000)) * 100) + "%";
  if (timeUp()) render();
}, 200);

async function keepAwake() {
  try { await navigator.wakeLock?.request("screen"); } catch {}
}
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && joined && keepAwake());

// Retour automatique dans la partie après un rechargement de page
let already = null;
try { already = code ? await store.get(R("players/" + uid)) : null; } catch {}
if (already) enter();
else joinView();
