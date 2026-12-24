export const $ = (sel, root = document) => root.querySelector(sel);

// Crée un élément ; le texte passe toujours par textContent (jamais de HTML venant des joueurs).
// délai de réponse lisible : « 4,2 s »
export function secs(at, start) {
  if (typeof at !== "number" || typeof start !== "number" || at >= Number.MAX_SAFE_INTEGER || at < start) return "";
  const s = (at - start) / 1000;
  return (s < 10 ? s.toFixed(1) : String(Math.round(s))).replace(".", ",") + " s";
}

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const fmt = (n) => new Intl.NumberFormat("fr-FR").format(Math.round(n));

export function newRoomCode() {
  const L = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // sans I ni O pour éviter les confusions
  return Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join("");
}

export function shuffle(a) {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

// Sans chrono : parmi les bonnes réponses, la plus rapide marque 1000, puis 900, 800… (minimum 300).
export function rankPoints(answers, isCorrect) {
  const ok = Object.entries(answers || {}).filter(([, a]) => isCorrect(a.v)).sort((x, y) => (x[1].at || 0) - (y[1].at || 0));
  const pts = {};
  ok.forEach(([uid], i) => (pts[uid] = Math.max(300, 1000 - 100 * i)));
  return pts;
}

// Points standard : 500 si bonne réponse + jusqu'à 500 de bonus selon la vitesse.
export function speedPoints(answerAt, startedAt, durationS) {
  if (!durationS) return 1000; // sans chrono : 1000 points par bonne réponse
  const t = Math.max(0, (answerAt - startedAt) / 1000);
  const left = Math.max(0, 1 - t / durationS);
  return 500 + Math.round(500 * left);
}

// Classement : tri par score, ex aequo = même rang.
export function ranking(players, scores) {
  const list = Object.entries(players || {}).map(([uid, p]) => ({ uid, name: p.name, score: (scores || {})[uid] || 0 }));
  list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  let rank = 0, prev = null;
  list.forEach((p, i) => { if (p.score !== prev) { rank = i + 1; prev = p.score; } p.rank = rank; });
  return list;
}

// Animation de compteur (révélation des chiffres).
export function countUp(el, target, ms = 1200) {
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    el.textContent = fmt(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ------------------------------------------------------------------ Médias (pochette + lecteur)
// item : { spotify: "track/ID" | "artist/ID", song: "track/ID" (chanson jouée pour un artiste),
//          youtube: "ID vidéo", img: "https://..." (pochette ou photo) }

// Lecteur : YouTube si renseigné, sinon Spotify (la chanson de l'artiste, ou le titre lui-même).
export function player(item, cls = "") {
  if (item.youtube)
    return h("iframe", { class: "media yt " + cls, src: "https://www.youtube-nocookie.com/embed/" + item.youtube, allow: "autoplay; encrypted-media; picture-in-picture", allowfullscreen: true, loading: "lazy" });
  const track = item.song || item.spotify;
  if (!track) return null;
  return h("iframe", { class: "media spotify " + cls, src: "https://open.spotify.com/embed/" + track + "?utm_source=generator&theme=0", allow: "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture", loading: "lazy" });
}

// Pochette : image fournie, sinon demandée à Spotify (oEmbed) et gardée en cache.
// Pochette par défaut : une note de musique (pas d'icône d'image cassée).
const NOTE = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#251c47"/><text x="50" y="66" font-size="48" text-anchor="middle" fill="#6d5fa6">♪</text></svg>');

export function cover(item, cls = "") {
  const img = h("img", { class: "cover " + cls, alt: "", referrerpolicy: "no-referrer", src: NOTE });
  img.addEventListener("error", () => { if (img.src !== NOTE) img.src = NOTE; });
  const ref = item.spotify || item.song;
  if (item.img) img.src = item.img;
  else if (ref) oembedThumb(ref).then((u) => { if (u) img.src = u; });
  return img;
}

const thumbCache = (() => { try { return JSON.parse(localStorage.getItem("sj-thumbs")) || {}; } catch { return {}; } })();
async function oembedThumb(ref) {
  if (thumbCache[ref]) return thumbCache[ref];
  try {
    const r = await fetch("https://open.spotify.com/oembed?url=" + encodeURIComponent("https://open.spotify.com/" + ref));
    const j = await r.json();
    if (j.thumbnail_url && /^https:\/\//.test(j.thumbnail_url)) {
      thumbCache[ref] = j.thumbnail_url;
      try { localStorage.setItem("sj-thumbs", JSON.stringify(thumbCache)); } catch {}
      return j.thumbnail_url;
    }
  } catch {}
  return null;
}
