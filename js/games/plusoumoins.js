// Mini-jeu « Plus ou moins » : deux artistes ou deux titres, lequel a le plus gros chiffre ?
import { h, fmt, shuffle, speedPoints, countUp } from "../util.js";

const embed = (spotify) =>
  spotify
    ? h("iframe", {
        class: "spotify",
        src: "https://open.spotify.com/embed/" + spotify + "?utm_source=generator&theme=0",
        allow: "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture",
        loading: "lazy",
      })
    : null;

export default {
  type: "plusoumoins",
  icon: "⚖️",
  label: "Plus ou moins",
  defaults: {
    title: "Plus ou moins",
    rules: "Deux propositions s'affichent. Choisis celle qui a le plus gros chiffre sur Spotify. Plus tu réponds vite, plus tu marques.",
    duration: 15,
  },

  // cfg.pairs : [{ a:{label, sub, value, spotify}, b:{...}, metric? }]
  buildRounds(cfg) {
    const pairs = cfg.shuffle === false ? cfg.pairs : shuffle(cfg.pairs);
    return pairs.map((p) => {
      const swap = Math.random() < 0.5; // la bonne réponse n'est pas toujours à gauche
      const [a, b] = swap ? [p.b, p.a] : [p.a, p.b];
      const pick = ({ label, sub, spotify }) => ({ label, sub: sub || "", spotify: spotify || "" });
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
        pub.metric ? h("p", { class: "metric" }, pub.metric) : null,
        h("div", { class: "duel" },
          card("A", pub.a, true),
          h("div", { class: "vs" }, "VS"),
          card("B", pub.b, true)),
      );
    },
    reveal(el, pub, rev) {
      const va = h("div", { class: "big-num" }, "0");
      const vb = h("div", { class: "big-num" }, "0");
      const ca = card("A", pub.a, false, va, rev.counts.a);
      const cb = card("B", pub.b, false, vb, rev.counts.b);
      if (rev.correct === "a" || rev.correct === "both") ca.classList.add("win");
      if (rev.correct === "b" || rev.correct === "both") cb.classList.add("win");
      el.append(
        h("h2", { class: "prompt" }, pub.prompt),
        pub.metric ? h("p", { class: "metric" }, pub.metric) : null,
        h("div", { class: "duel" }, ca, h("div", { class: "vs" }, "VS"), cb),
      );
      countUp(va, rev.values.a);
      countUp(vb, rev.values.b);
    },
  },

  player: {
    question(el, pub, submit) {
      el.append(
        h("p", { class: "p-prompt" }, pub.prompt),
        h("button", { class: "choice choice-a", onclick: () => submit("a") }, h("b", {}, "A"), h("span", {}, pub.a.label), pub.a.sub ? h("small", {}, pub.a.sub) : null),
        h("button", { class: "choice choice-b", onclick: () => submit("b") }, h("b", {}, "B"), h("span", {}, pub.b.label), pub.b.sub ? h("small", {}, pub.b.sub) : null),
      );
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

function card(letter, item, withPlayer, numEl, count) {
  return h("div", { class: "card card-" + letter.toLowerCase() },
    h("div", { class: "letter" }, letter),
    h("div", { class: "label" }, item.label),
    item.sub ? h("div", { class: "sub" }, item.sub) : null,
    numEl || null,
    count != null ? h("div", { class: "count" }, count + (count > 1 ? " votes" : " vote")) : null,
    withPlayer ? embed(item.spotify) : null);
}
