// Mini-jeu « Blind test » : la musique se joue sur le projecteur sans rien dévoiler,
// chacun tape l'artiste et/ou le titre dans un seul champ. Pas de chrono, mais les points
// baissent fortement selon l'ordre des bonnes réponses.
import { h, fmt, shuffle, cover, secs } from "../util.js";
import { ANNEES, BT_FILMS } from "../content.js";

const DECS = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
const decLabel = (d) => "années " + (d < 2000 ? String(d).slice(2) : d);
const RANK = [1, 0.7, 0.5, 0.35, 0.25, 0.2, 0.15, 0.1]; // 1re bonne réponse, 2e, 3e…
const BASE = { titre: 400, artiste: 400, bonus: 200 };    // les deux = 1000 pour le premier

// ------------------------------------------------------------------ catalogue
const songs = (fr, decs) => Object.entries(ANNEES).flatMap(([y, list]) =>
  decs.includes(Math.floor(y / 10) * 10) ? list.filter((o) => !!o.fr === fr).map((o) => ({ ...o, year: +y })) : []);
const countDec = (fr, d) => songs(fr, [d]).length;
function pool(cfg) {
  const CAT = { films: "Film", dessins: "Dessin animé", anime: "Anime" }[cfg.theme];
  if (CAT) return BT_FILMS.filter((o) => o.cat === CAT).map((o) => ({ titre: o.titre, oeuvre: o.oeuvre, artiste: o.artiste, spotify: o.spotify || "", youtube: o.youtube || "", img: o.img || "", cat: o.cat, titreAffiche: o.titreAffiche, alias: o.alias || [], single: o.cat !== "Film" }));
  const decs = cfg.decennies && cfg.decennies.length ? cfg.decennies : DECS;
  return songs(cfg.theme === "fr", decs).map((o) => ({ titre: o.label.replace(/\s*[\(\[].*$/, "").replace(/\s+-\s+.*$/, ""), artiste: o.sub, spotify: o.spotify, img: o.img, year: o.year }));
}

// ------------------------------------------------------------------ correction tolérante
const clean = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/&/g, " et ").replace(/['’`]/g, " ").replace(/[^a-z0-9 ]+/g, " ")
  .replace(/\b(le|la|les|l|un|une|des|du|de|d|the|a|an|et|and)\b/g, " ").replace(/\s+/g, " ").trim();
function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
// version « phonétique » : l'orthographe compte peu (h muets, lettres doublées, y/i, k/c/q, ph/f…)
const loose = (s) => clean(s).replace(/ph/g, "f").replace(/ou/g, "u").replace(/[kq]/g, "c").replace(/y/g, "i").replace(/z/g, "s")
  .replace(/h/g, "").replace(/(.)\1+/g, "$1").replace(/(\w)(e|s|x)\b/g, "$1").replace(/ /g, "");
// nom d'une œuvre (dessins animés, anime) : très tolérant — alias, nom court, fautes d'orthographe
export function foundOeuvre(guess, item) {
  const names = [item.oeuvre, ...(item.alias || [])];
  if (item.titre && /[a-z]/i.test(item.titre)) names.push(item.titre); // le titre de la chanson marche aussi
  const g = loose(guess);
  if (g.length < 3) return false;
  for (const n of names) {
    if (found(guess, n)) return true;
    const t = loose(n);
    if (t.length < 3) continue;
    if (g.includes(t) || (t.length >= 6 && t.includes(g) && g.length >= Math.max(5, t.length * 0.6))) return true;
    const tol = t.length >= 12 ? 3 : t.length >= 7 ? 2 : t.length >= 4 ? 1 : 0;
    if (lev(g, t) <= tol) return true;
  }
  return false;
}
// la cible apparaît-elle (à peu près) quelque part dans la réponse ?
export function found(guess, target, person = false) {
  const g = clean(guess), t = clean(target);
  if (!g || !t) return false;
  if ((" " + g + " ").includes(" " + t + " ") || g.replace(/ /g, "").includes(t.replace(/ /g, ""))) return true;
  const gw = g.split(" "), tw = t.split(" ");
  const tol = t.length >= 10 ? 2 : t.length >= 4 ? 1 : 0;
  for (let len = Math.max(1, tw.length - 1); len <= tw.length + 1; len++)
    for (let i = 0; i + len <= gw.length; i++) if (lev(gw.slice(i, i + len).join(" "), t) <= tol) return true;
  // une personne : le nom de famille seul suffit
  if (person && tw.length >= 2) {
    const last = tw[tw.length - 1];
    if (last.length >= 4 && gw.some((w) => w === last || (last.length >= 7 && lev(w, last) <= 1))) return true;
  }
  return false;
}
const artistsOf = (a) => [a, ...String(a).split(/\s*(?:&|,|feat\.?|ft\.?| et | and | x )\s*/i)].filter((s) => s && s.length >= 2);
export function judge(guess, s) {
  const titres = [s.titre, s.oeuvre].filter(Boolean);
  if (s.single) { const ok = foundOeuvre(guess, s); return { titre: ok, artiste: ok }; } // l'œuvre suffit
  return {
    titre: titres.some((t) => found(guess, t)),
    artiste: artistsOf(s.artiste).some((a) => found(guess, a, true)),
  };
}
// Points : titre ET artiste rapporte toujours plus qu'un seul des deux, même trouvé plus vite.
//   les deux  : 600 + 400 × rang parmi ceux qui ont tout trouvé  (1000, 880, 800… jamais moins de 640)
//   un seul   : 100 + 300 × rang parmi ceux qui n'en ont qu'un   (400, 310, 250… jamais plus de 400)
//   thèmes « œuvre seule » (dessins animés, anime) : 1000, 700, 500…
const tierOf = (r) => (r.titre && r.artiste ? 2 : r.titre || r.artiste ? 1 : 0);
const ptsFor = (r, rank, single) => {
  const k = RANK[rank] ?? 0.1, t = tierOf(r);
  if (!t) return 0;
  if (single) return Math.round(1000 * k);
  return Math.round(t === 2 ? 600 + 400 * k : 100 + 300 * k);
};

// ------------------------------------------------------------------ lecteurs cachés : Spotify (iFrame API) et YouTube (IFrame API)
let apiP = null, ctrl = null, ctrlP = null, holder = null, curUri = null, onState = null, playing = false, startedUri = null;
let ytP = null, yt = null, ytReady = null, ytId = null, active = "sp", onYtError = null;
let lastPos = 0;
const LIMIT = 30000;   // durée d'écoute pendant la question (ms)
let limitOn = false;   // la coupure à 30 s ne s'applique que pendant l'écoute
function ensureHolder() {
  if (!holder) {
    holder = h("div", { class: "bt-holder hidden" }, h("div", { class: "bt-sp" }, h("div", { id: "bt-embed" })), h("div", { class: "bt-yt" }, h("div", { id: "bt-yt" })));
    document.body.append(holder);
  }
}
function setActive(kind) {
  active = kind;
  ensureHolder();
  holder.dataset.kind = kind;
  try { if (kind === "yt" && ctrl) ctrl.pause(); if (kind === "sp" && yt) yt.pauseVideo(); } catch {}
}
function api() {
  if (!apiP) apiP = new Promise((res) => {
    window.onSpotifyIframeApiReady = (IFrameAPI) => res(IFrameAPI);
    const s = document.createElement("script");
    s.src = "https://open.spotify.com/embed/iframe-api/v1";
    s.async = true;
    document.body.append(s);
  });
  return apiP;
}
function controller(uri) {
  ensureHolder();
  if (!ctrlP) ctrlP = api().then((IFrameAPI) => new Promise((res) =>
    IFrameAPI.createController(document.getElementById("bt-embed"), { uri, width: "100%", height: 152 }, (c) => {
      ctrl = c;
      curUri = uri;
      c.addListener("playback_update", (e) => {
        if (active !== "sp") return;
        playing = !e.data.isPaused;
        lastPos = e.data.position;
        if (limitOn && playing && e.data.position >= LIMIT) { c.pause(); playing = false; }
        onState && onState(e.data);
      });
      res(c);
    })));
  return ctrlP.then((c) => {
    if (curUri !== uri) { c.loadUri(uri); curUri = uri; playing = false; }
    return c;
  });
}
function ytApi() {
  if (!ytP) ytP = new Promise((res) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev && prev(); res(window.YT); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.body.append(s);
  });
  return ytP;
}
function ytController(id) {
  ensureHolder();
  if (!ytReady) ytReady = ytApi().then((YT) => new Promise((res) => {
    yt = new YT.Player("bt-yt", { videoId: id, width: "100%", height: "100%", playerVars: { rel: 0, modestbranding: 1, playsinline: 1 }, events: { onReady: () => res(yt), onError: (e) => { if ([2, 5].includes(e.data)) return; markBlocked(ytId); onYtError && onYtError(ytId, e.data); } } });
    ytId = id;
  }));
  return ytReady.then((p) => {
    if (ytId !== id) { p.cueVideoById(id); ytId = id; playing = false; }
    return p;
  });
}
// suivi de la lecture YouTube (position, pause, coupure à 30 s)
setInterval(() => {
  if (active !== "yt" || !yt || !yt.getPlayerState) return;
  const st = yt.getPlayerState(), pos = (yt.getCurrentTime() || 0) * 1000, dur = (yt.getDuration() || 0) * 1000;
  playing = st === 1;
  lastPos = pos;
  if (limitOn && playing && pos >= LIMIT) { yt.pauseVideo(); playing = false; }
  onState && onState({ position: pos, duration: dur, isPaused: !playing });
}, 250);
// interface commune aux deux lecteurs
function media(pub) {
  if (pub.yt) {
    setActive("yt");
    return ytController(pub.yt).then((p) => ({
      start: () => { p.seekTo(0, true); p.playVideo(); },
      pause: () => p.pauseVideo(),
      resume: () => p.playVideo(),
      restart: () => { p.seekTo(0, true); p.playVideo(); },
    }));
  }
  setActive("sp");
  return controller(pub.uri).then((c) => ({
    start: () => c.play(),
    pause: () => c.pause(),
    resume: () => c.resume(),
    restart: () => { c.seek(0); c.resume(); },
  }));
}
function showPlayer(visible) {
  ensureHolder();
  holder.classList.toggle("hidden", !visible);
}
const time = (ms) => { const s = Math.floor((ms || 0) / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

// vidéos YouTube qui ne passent pas (bloquées dans le pays, intégration interdite…) : mémorisées sur ce PC
const BLOCK_KEY = "sj-yt-bloque";
export function blocked() { try { return new Set(JSON.parse(localStorage.getItem(BLOCK_KEY) || "[]")); } catch { return new Set(); } }
export function markBlocked(id) { try { const b = blocked(); b.add(id); localStorage.setItem(BLOCK_KEY, JSON.stringify([...b])); } catch {} }
const toRound = (s) => ({ pub: { uri: s.spotify ? "spotify:" + s.spotify.replace("/", ":") : "", yt: s.youtube || "", single: !!s.single }, secret: s });
// remplaçant pour une question dont la vidéo est bloquée : même thème, œuvre pas encore jouée
function spare(rounds, cat) {
  const used = new Set(rounds.map((r) => r.secret.oeuvre || r.secret.artiste)), bad = blocked();
  const c = shuffle(pool({ theme: { "Dessin animé": "dessins", Anime: "anime", Film: "films" }[cat] }))
    .find((s) => !used.has(s.oeuvre) && !(s.youtube && bad.has(s.youtube)));
  return c ? toRound(c) : null;
}

export default {
  type: "blindtest",
  lives: 50, // réponses « illimitées » (plafond anti-abus)
  // résultat cumulé des essais d'un joueur (vérifié par l'hôte, affiché sur son téléphone)
  feedback(round, tries) {
    let titre = false, artiste = false;
    for (const t of tries) { const r = judge(t.v, round.secret); titre ||= r.titre; artiste ||= r.artiste; }
    return { n: tries.length, titre, artiste, done: titre && artiste };
  },
  icon: "🎧",
  label: "Blind test",
  defaults: {
    title: "Blind test",
    rules: "Écoute l'extrait (30 secondes) et tape l'artiste et/ou le titre dans le même champ, autant de fois que tu veux. Chaque bonne info rapporte des points, avec un bonus si tu as les deux. Plus tu trouves avant les autres, plus tu marques !",
    duration: 0,
  },

  // Thèmes ; pour Français et International, cases à cocher par décennie.
  options(cfg) {
    const max = cfg.max || 10;
    const checks = (fr) => DECS.map((d) => ({ key: String(d), label: decLabel(d), n: countDec(fr, d) })).filter((c) => c.n > 0);
    return [
      { key: "films", label: "🎬 Musiques de films", n: Math.min(max, BT_FILMS.filter((o) => o.cat === "Film").length), opts: { theme: "films" } },
      { key: "dessins", label: "📺 Dessins animés (VF)", n: Math.min(max, BT_FILMS.filter((o) => o.cat === "Dessin animé").length), opts: { theme: "dessins" } },
      { key: "anime", label: "🍥 Anime", n: Math.min(max, BT_FILMS.filter((o) => o.cat === "Anime").length), opts: { theme: "anime" } },
      { key: "fr", label: "🇫🇷 Français", n: max, checks: checks(true), opts: { theme: "fr" } },
      { key: "intl", label: "🌍 International", n: max, checks: checks(false), opts: { theme: "intl" } },
    ];
  },
  titleFor(cfg) {
    const t = { films: "Blind test : musiques de films", dessins: "Blind test : dessins animés", anime: "Blind test : anime", fr: "Blind test français", intl: "Blind test international" }[cfg.theme] || "Blind test";
    const ds = [...(cfg.decennies || [])].sort((x, y) => x - y);
    const contiguous = ds.length > 2 && ds.every((x, i) => !i || x - ds[i - 1] === 10);
    const d = ds.length && ds.length < DECS.length ? " (" + (contiguous ? decLabel(ds[0]) + " à " + (ds[ds.length - 1] < 2000 ? String(ds[ds.length - 1]).slice(2) : ds[ds.length - 1]) : ds.map(decLabel).join(", ")) + ")" : "";
    return t + (cfg.theme === "fr" || cfg.theme === "intl" ? d : "");
  },

  buildRounds(cfg) {
    const seenArtist = new Set(), list = [], bad = blocked();
    for (const s of shuffle(pool(cfg))) {
      if (s.youtube && bad.has(s.youtube)) continue; // vidéo bloquée en France / non intégrable
      if (list.length >= (cfg.max || 10)) break;
      const key = s.cat ? s.oeuvre : s.artiste; // un seul titre par artiste (ou par œuvre)
      if (seenArtist.has(key)) continue;
      seenArtist.add(key);
      list.push(s);
    }
    return list.map(toRound);
  },

  score(round, answers, ctx) {
    const s = round.secret;
    // chaque joueur : ses essais ; titre et artiste se cumulent, le classement se fait sur la 1re bonne info
    const res = Object.entries(answers || {}).map(([uid, raw]) => {
      const tries = Array.isArray(raw) ? raw : raw && raw.v !== undefined ? [raw] : Object.values(raw || {});
      let titre = false, artiste = false, at = Infinity; // at = moment où le joueur a atteint son meilleur résultat
      for (const t of tries) {
        const r = judge(t.v, s);
        if ((r.titre && !titre) || (r.artiste && !artiste)) at = t.at || 0;
        titre ||= r.titre; artiste ||= r.artiste;
      }
      const shown = tries.filter((t) => { const r = judge(t.v, s); return r.titre || r.artiste; });
      return { uid, v: (shown.length ? shown : tries.slice(-1)).map((t) => String(t.v).slice(0, 40)).join(" · "), at: at === Infinity ? Number.MAX_SAFE_INTEGER : at, titre, artiste, n: tries.length };
    }).sort((x, y) => tierOf(y) - tierOf(x) || x.at - y.at); // d'abord ceux qui ont tout, puis par rapidité
    const points = {}, times = {}, nTier = [0, 0, 0];
    let rank = 0;
    for (const r of res) {
      const t = tierOf(r);
      if (t) { r.rank = nTier[t]++; rank++; r.pts = ptsFor(r, r.rank, s.single); points[r.uid] = r.pts; times[r.uid] = r.at; }
      else { r.pts = 0; r.rank = null; }
      r.t = t ? secs(r.at, ctx?.startedAt) : "";
    }
    const { titre, oeuvre, artiste, img, year, cat, titreAffiche } = s;
    return { points, times, reveal: { titre: titreAffiche || titre || oeuvre, oeuvre: oeuvre || "", artiste: artiste || "", img: img || "", year: year || "", cat: cat || "", single: !!s.single, list: res, nOk: rank, nTier } };
  },

  host: {
    // Écran pendant l'écoute : juste un gros bouton lecture, rien qui dévoile la réponse.
    question(el, pub, ctx) {
      const btn = h("button", { class: "bt-play", title: "Lecture / pause (touche P)" }, "▶");
      const bar = h("div", { class: "bt-bar" }, h("div", { class: "bt-fill" }));
      const tm = h("span", { class: "bt-time muted" }, "0:00");
      const msg = h("p", { class: "muted center small" }, "Clique sur ▶ (ou touche P) pour lancer la musique depuis le début.");
      el.append(
        h("div", { class: "bt-stage" },
          h("div", { class: "bt-disc" }, "🎧"),
          btn,
          h("div", { class: "bt-progress" }, bar, tm),
          h("div", { class: "bt-actions" },
            h("button", { class: "btn", onclick: () => media(pub).then((m) => { startedUri = pub.uri || pub.yt; m.restart(); }) }, "⏮ Reprendre au début"),
            h("button", { class: "btn", onclick: () => showPlayer(holder && holder.classList.contains("hidden")) }, "Afficher / cacher le lecteur")),
          msg));
      showPlayer(false);
      limitOn = true;
      onYtError = pub.yt ? (id) => {
        if (id !== pub.yt) return;
        msg.textContent = "Cette vidéo est bloquée ici : on passe à un autre générique…";
        setTimeout(() => ctx?.replaceRound && ctx.replaceRound((rounds, ri) => spare(rounds, rounds[ri].secret.cat))
          .then((ok) => { if (!ok) msg.textContent = "Vidéo bloquée et plus de remplaçant : passe à la question suivante (Espace)."; }), 1200);
      } : null;
      onState = (d) => {
        const pos = Math.min(d.position, LIMIT);
        const over = d.position >= LIMIT - 300;
        btn.textContent = d.isPaused || over ? "▶" : "⏸";
        btn.classList.toggle("on", !d.isPaused && !over);
        bar.firstChild.style.width = (100 * pos) / LIMIT + "%";
        tm.textContent = time(pos) + " / 0:30";
        if (over) msg.textContent = "Fin de l'extrait. « Reprendre au début » pour réécouter, Espace pour révéler.";
      };
      const key = pub.uri || pub.yt;
      media(pub).catch(() => (msg.textContent = "Le lecteur ne répond pas : vérifie la connexion internet du PC."));
      btn.addEventListener("click", () => media(pub).then((m) => {
        if (startedUri !== key) { startedUri = key; m.start(); } // 1er clic : depuis le début
        else if (playing) m.pause();
        else { lastPos >= LIMIT - 300 ? m.restart() : m.resume(); } // extrait fini : on repart du début
      }));
    },
    reveal(el, pub, rev, ctx) {
      showPlayer(true); // on montre le lecteur : la musique continue, sans limite de durée
      limitOn = false;
      const rows = rev.list.map((r) => {
        const row = h("button", { class: "bt-row" + (r.pts ? " good" : "") },
          h("span", { class: "mname" }, ctx?.players?.[r.uid]?.name || "?"),
          h("span", { class: "mval" }, "« " + r.v + " »"),
          rev.single ? h("span", { class: "bt-tags" }, h("span", { class: "tag" + (r.titre ? " ok" : "") }, "Œuvre"))
            : h("span", { class: "bt-tags" }, h("span", { class: "tag" + (r.titre ? " ok" : "") }, "Titre"), h("span", { class: "tag" + (r.artiste ? " ok" : "") }, "Artiste")),
          h("span", { class: "mtime" }, r.t || ""),
          h("b", { class: "mpts" }, r.pts ? "+" + fmt(r.pts) : "✗"));
        // correction par l'animateur : clic = rien → titre → artiste → les deux → rien…
        row.addEventListener("click", () => {
          const states = rev.single ? [[false, false], [true, true]] : [[false, false], [true, false], [false, true], [true, true]];
          const i = states.findIndex(([t, a]) => t === r.titre && a === r.artiste);
          const [t, a] = states[(i + 1) % 4];
          // nouveau rang : dans le groupe d'arrivée (on se place à la fin de ce groupe)
          const nt = rev.nTier || [0, 0, 0], tier = tierOf({ titre: t, artiste: a });
          const rank = tier === tierOf(r) ? r.rank : tier ? nt[tier]++ : null;
          const next = tier ? ptsFor({ titre: t, artiste: a }, rank, rev.single) : 0;
          ctx?.award && ctx.award(r.uid, next - r.pts, () => {
            r.titre = t; r.artiste = a; r.rank = rank; r.pts = next;
            row.className = "bt-row" + (next ? " good" : "");
            const tags = row.querySelectorAll(".tag");
            tags[0].className = "tag" + (t ? " ok" : "");
            if (tags[1]) tags[1].className = "tag" + (a ? " ok" : "");
            row.lastChild.textContent = next ? "+" + fmt(next) : "✗";
          });
        });
        return row;
      });
      el.append(h("div", { class: "bt-reveal" },
        h("div", { class: "bt-card" },
          rev.img ? cover({ img: rev.img }, "bt-cover") : "",
          h("div", {},
            rev.single ? h("p", { class: "kicker" }, rev.cat) : rev.oeuvre ? h("p", { class: "kicker" }, rev.cat + " · " + rev.oeuvre) : rev.year ? h("p", { class: "kicker" }, String(rev.year)) : "",
            h("h2", { class: "bt-title" }, rev.single ? rev.oeuvre : rev.titre),
            rev.single && rev.titre && rev.titre !== rev.oeuvre ? h("p", { class: "bt-artist" }, "♪ " + rev.titre) : "",
            rev.artiste ? h("p", { class: "bt-artist" }, rev.artiste) : "")),
        h("div", { class: "mlist" }, rows.length ? rows : h("p", { class: "muted" }, "Personne n'a répondu.")),
        rows.length ? h("p", { class: "muted small" }, rev.single ? "Une réponse mal reconnue ? Clique sur le joueur pour la valider ou l'annuler." : "Une réponse mal reconnue ? Clique sur le joueur pour changer (titre / artiste / les deux).") : ""));
    },
    // appelé à chaque changement d'écran : on coupe la musique en quittant le blind test
    onStage(state) {
      const here = state.game && state.game.type === "blindtest" && (state.phase === "question" || state.phase === "reveal");
      if (!here) { try { ctrl && ctrl.pause(); yt && yt.pauseVideo && yt.pauseVideo(); } catch {} if (holder) showPlayer(false); }
    },
  },

  player: {
    // st = { tries: mes essais, fb: ce que l'animateur a validé (titre / artiste) }
    question(el, pub, submitTry, st = {}) {
      const tries = st.tries || [], fb = st.fb || { n: 0, titre: false, artiste: false };
      const pending = tries.length > (fb.n || 0);
      el.append(
        h("div", { class: "bt-disc small" }, "🎧"),
        pub.single
          ? h("div", { class: "bt-found" }, h("span", { class: "tag big" + (fb.titre ? " ok" : "") }, (fb.titre ? "✓ " : "") + "Œuvre"))
          : h("div", { class: "bt-found" },
              h("span", { class: "tag big" + (fb.titre ? " ok" : "") }, (fb.titre ? "✓ " : "") + "Titre"),
              h("span", { class: "tag big" + (fb.artiste ? " ok" : "") }, (fb.artiste ? "✓ " : "") + "Artiste")));
      if (fb.titre && fb.artiste) {
        el.append(h("div", { class: "verdict ok" }, h("div", { class: "icon" }, "✓"), h("p", { class: "big" }, "Tout trouvé !")));
        return;
      }
      const input = h("input", { class: "num-input text-input", type: "text", placeholder: pub.single ? "Nom du dessin animé / de l'anime" : fb.titre ? "Et l'artiste ?" : fb.artiste ? "Et le titre ?" : "Artiste et/ou titre", autocomplete: "off", autocapitalize: "sentences", maxlength: 80 });
      const send = (e) => { e.preventDefault(); if (input.value.trim()) submitTry(input.value.trim()); };
      const last = tries[tries.length - 1];
      el.append(
        pending ? h("p", { class: "muted" }, "Vérification…")
          : last ? h("p", { class: fb.titre || fb.artiste ? "muted" : "err" }, "Dernier essai : « " + last.v + " »")
          : h("p", { class: "p-prompt" }, "C'est quoi cette musique ?"),
        h("form", { class: "num-form", onsubmit: send }, input, h("button", { class: "btn primary big", type: "submit", disabled: pending }, "Valider")),
        h("p", { class: "muted small" }, "Essais illimités. Les premiers à trouver marquent le plus, bonus si tu as titre + artiste !"),
      );
      setTimeout(() => input.focus(), 50);
    },
    answerLabel(pub, v) {
      return "« " + v + " »";
    },
    revealText(pub, rev) {
      return rev.titre + " · " + rev.artiste;
    },
  },
};

// Raccourci clavier P : lecture / pause pendant l'écoute
globalThis.addEventListener?.("keydown", (e) => {
  if (e.code === "KeyP" && e.target.tagName !== "INPUT") document.querySelector(".bt-play")?.click();
});
