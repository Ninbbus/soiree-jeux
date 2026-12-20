// Mini-jeu « Plus ou moins » : deux titres ou deux artistes, lequel a le plus gros chiffre ?
import { h, fmt, shuffle, speedPoints, rankPoints, countUp, player, cover } from "../util.js";
import { ANNEES, ARTISTES } from "../content.js";

// Paires tirées au hasard dans un catalogue : deux propositions assez proches pour que ce soit dur.
// Toujours français contre français, ou international contre international.
// Pour les titres, les questions tournent sur les décennies pour varier les époques.
function makePairs(pool, n) {
  const used = new Set(), out = [];
  const who = (o) => String(o.artistKey || o.label).replace(/^Maître /, "");
  const dec = (o) => (o.year ? Math.floor(o.year / 10) * 10 : 0);
  const ratio = (a, b) => Math.max(a.value, b.value) / Math.min(a.value, b.value);
  const findB = (a, lo, hi) => {
    const c = pool.filter((b) => b !== a && !used.has(b) && !!b.fr === !!a.fr && who(b) !== who(a) && b.value !== a.value && ratio(a, b) >= lo && ratio(a, b) <= hi);
    // de préférence une autre décennie que A
    const other = c.filter((b) => dec(b) !== dec(a));
    const list = other.length ? other : c;
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  };
  // ordre de tirage de A : une décennie différente à chaque question, et alternance français / international
  const groups = {};
  for (const o of shuffle(pool)) (groups[dec(o) + (o.fr ? "fr" : "in")] ||= []).push(o);
  const keys = shuffle(Object.keys(groups));
  const order = [];
  for (let k = 0; order.length < pool.length; k++) {
    const g = groups[keys[k % keys.length]];
    if (g.length) order.push(g.shift());
    if (keys.every((x) => !groups[x].length)) break;
  }
  for (const [lo, hi] of [[1.2, 3], [1.1, 6], [1.01, 1000]]) {
    for (const a of order) {
      if (out.length >= n) break;
      if (used.has(a)) continue;
      const b = findB(a, lo, hi);
      if (!b) continue;
      used.add(a); used.add(b);
      out.push({ a, b });
    }
    if (out.length >= n) break;
  }
  return shuffle(out);
}

function poolOf(cfg) {
  let pool;
  if (cfg.source === "titres")
    pool = Object.entries(ANNEES).flatMap(([y, list]) => list.map((o) => ({ ...o, year: +y, artistKey: o.sub, sub: `${o.sub} · ${y}` })));
  else if (cfg.source === "artistes") pool = ARTISTES.map((o) => ({ ...o }));
  else return null;
  if (cfg.langue === "fr") pool = pool.filter((o) => o.fr);
  return pool;
}

export default {
  type: "plusoumoins",
  icon: "⚖️",
  label: "Plus ou moins",
  defaults: {
    title: "Plus ou moins",
    rules: "Deux propositions s'affichent. Choisis celle qui a le plus d'écoutes sur Spotify. La première bonne réponse rapporte le plus de points !",
    duration: 0,
  },

  // cfg.pairs : [{ a:{label, sub, value, spotify, song, youtube, img}, b:{...} }]   cfg.max : nombre de questions
  buildRounds(cfg) {
    const pool = poolOf(cfg);
    let pairs = pool ? makePairs(pool, cfg.max || 10) : cfg.shuffle === false ? cfg.pairs : shuffle(cfg.pairs);
    if (cfg.max) pairs = pairs.slice(0, cfg.max);
    return pairs.map((p) => {
      const swap = Math.random() < 0.5; // la bonne réponse n'est pas toujours à gauche
      const [a, b] = swap ? [p.b, p.a] : [p.a, p.b];
      const pick = (o) => ({ label: o.label, sub: o.sub || "", spotify: o.spotify || "", song: o.song || "", song2: o.song2 || "", youtube: o.youtube || "", img: o.img || "" });
      return {
        pub: { a: pick(a), b: pick(b), metric: p.metric || cfg.metric || "", prompt: p.prompt || cfg.prompt || "Lequel est le plus haut ?" },
        secret: { values: { a: a.value, b: b.value } },
      };
    });
  },

  score(round, answers, ctx) {
    const { a, b } = round.secret.values;
    const correct = a === b ? "both" : a > b ? "a" : "b";
    const good = (v) => (v === "a" || v === "b") && (correct === "both" || v === correct);
    const counts = { a: 0, b: 0 };
    let points = {};
    for (const [uid, ans] of Object.entries(answers || {})) {
      if (ans.v === "a" || ans.v === "b") counts[ans.v]++;
      if (ctx.duration && good(ans.v)) points[uid] = speedPoints(ans.at, ctx.startedAt, ctx.duration);
    }
    if (!ctx.duration) points = rankPoints(answers, good);
    return { points, reveal: { correct, values: round.secret.values, counts } };
  },

  host: {
    question(el, pub) {
      el.append(
        h("h2", { class: "prompt" }, pub.prompt),
        pub.metric ? h("p", { class: "metric" }, pub.metric) : "",
        h("div", { class: "duel" }, card("A", pub.a), h("div", { class: "vs" }, "VS"), card("B", pub.b)),
      );
    },
    reveal(el, pub, rev) {
      const va = h("div", { class: "big-num" }, "0");
      const vb = h("div", { class: "big-num" }, "0");
      const ca = card("A", pub.a, va, rev.counts.a);
      const cb = card("B", pub.b, vb, rev.counts.b);
      if (rev.correct === "a" || rev.correct === "both") ca.classList.add("win");
      if (rev.correct === "b" || rev.correct === "both") cb.classList.add("win");
      el.append(
        h("h2", { class: "prompt" }, pub.prompt),
        pub.metric ? h("p", { class: "metric" }, pub.metric) : "",
        h("div", { class: "duel" }, ca, h("div", { class: "vs" }, "VS"), cb),
      );
      countUp(va, rev.values.a);
      countUp(vb, rev.values.b);
    },
  },

  player: {
    question(el, pub, submit) {
      const btn = (k, o) => h("button", { class: "choice choice-" + k, onclick: () => submit(k) },
        o.img ? h("img", { class: "pcover", src: o.img, alt: "", referrerpolicy: "no-referrer", onerror: (e) => e.target.remove() }) : h("b", {}, k.toUpperCase()),
        h("span", {}, o.label), o.sub ? h("small", {}, o.sub) : null);
      el.append(h("p", { class: "p-prompt" }, pub.prompt), btn("a", pub.a), btn("b", pub.b));
    },
    answerLabel(pub, v) {
      return v === "a" ? pub.a.label : v === "b" ? pub.b.label : "";
    },
    revealText(pub, rev) {
      const n = (k) => pub[k].label + " : " + fmt(rev.values[k]);
      return n("a") + " · " + n("b");
    },
  },
};

// Carte du projecteur : pochette, nom, chiffre (à la révélation), lecteur.
function card(letter, item, numEl, count) {
  return h("div", { class: "card card-" + letter.toLowerCase() },
    h("div", { class: "cover-wrap" }, cover(item, "big"), h("div", { class: "letter" }, letter)),
    h("div", { class: "label" }, item.label),
    item.sub ? h("div", { class: "sub" }, item.sub) : null,

    numEl || null,
    count != null ? h("div", { class: "count" }, count + (count > 1 ? " votes" : " vote")) : null,
    player(item, "compact"),
    item.song2 ? player({ spotify: item.song2 }, "compact") : null);
}
