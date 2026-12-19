export const $ = (sel, root = document) => root.querySelector(sel);

// Crée un élément ; le texte passe toujours par textContent (jamais de HTML venant des joueurs).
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

// Points standard : 500 si bonne réponse + jusqu'à 500 de bonus selon la vitesse.
export function speedPoints(answerAt, startedAt, durationS) {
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
