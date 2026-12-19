// Mini-jeu « Plus ou moins » : deux titres ou deux artistes, lequel a le plus gros chiffre ?
import { h, fmt, shuffle, speedPoints, countUp, player, cover } from "../util.js";

export default {
  type: "plusoumoins",
  icon: "⚖️",
  label: "Plus ou moins",
  defaults: {
    title: "Plus ou moins",
    rules: "Deux propositions s'affichent. Choisis celle qui a le plus gros chiffre sur Spotify.",
    duration: 0,
  },

  // cfg.pairs : [{ a:{label, sub, value, spotify, song, youtube, img}, b:{...} }]   cfg.max : nombre de questions
  buildRounds(cfg) {
    let pairs = cfg.shuffle === false ? cfg.pairs : shuffle(cfg.pairs);
    if (cfg.max) pairs = pairs.slice(0, cfg.max);
    return pairs.map((p) => {
      const swap = Math.random() < 0.5; // la bonne réponse n'est pas toujours à gauche
      const [a, b] = swap ? [p.b, p.a] : [p.a, p.b];
      const pick = (o) => ({ label: o.label, sub: o.sub || "", spotify: o.spotify || "", song: o.song || "", youtube: o.youtube || "", img: o.img || "", songName: o.songName || "" });
      return {
        pub: { a: pick(a), b: pick(b), metric: p.metric || cfg.metric || "", prompt: p.prompt || cfg.prompt || "Lequel est le plus haut ?" },
        secret: { values: { a: a.value, b: b.value } },
      };
    });
  },

  score(round, answers, ctx) {
    const { a, b } = round.secret.values;
    const correct = a === b ? "both" : a > b ? "a" : "b";
    const points = {};
    const counts = { a: 0, b: 0 };
    for (const [uid, ans] of Object.entries(answers || {})) {
      if (ans.v === "a" || ans.v === "b") counts[ans.v]++;
      if (correct === "both" || ans.v === correct) points[uid] = speedPoints(ans.at, ctx.startedAt, ctx.duration);
    }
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
        o.img ? h("img", { class: "pcover", src: o.img, alt: "", referrerpolicy: "no-referrer" }) : h("b", {}, k.toUpperCase()),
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
    item.songName ? h("div", { class: "sub small" }, "♪ " + item.songName) : null,
    numEl || null,
    count != null ? h("div", { class: "count" }, count + (count > 1 ? " votes" : " vote")) : null,
    player(item, "compact"));
}
