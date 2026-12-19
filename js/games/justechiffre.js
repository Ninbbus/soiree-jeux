// Mini-jeu « Le juste chiffre » : chacun tape un nombre, le plus proche gagne.
import { h, fmt, shuffle, countUp } from "../util.js";
import { CHIFFRES } from "../content.js";

const parse = (v) => {
  const n = Number(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const show = (n) => (Number.isInteger(n) && n >= 1000 && n < 2100 && String(n).length === 4 ? String(n) : fmt2(n)); // années sans espace
const fmt2 = (n) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(n);
const PTS = [1000, 850, 700, 600, 500, 400, 350, 300];

export default {
  type: "justechiffre",
  icon: "🎯",
  label: "Le juste chiffre",
  defaults: {
    title: "Le juste chiffre",
    rules: "Une question, un nombre à deviner. Tape ta réponse sur ton téléphone : le plus proche marque le plus de points, et la réponse exacte rapporte un bonus de 500 !",
    duration: 0,
  },

  buildRounds(cfg) {
    let list = (cfg.questions || CHIFFRES).filter((q) => !cfg.themes || cfg.themes.includes(q.theme));
    list = shuffle(list).slice(0, cfg.max || 10);
    return list.map((q) => ({ pub: { q: q.q, unit: q.unit || "", theme: q.theme || "" }, secret: { answer: q.a, info: q.info || "" } }));
  },

  score(round, answers) {
    const A = round.secret.answer;
    const guesses = Object.entries(answers || {})
      .map(([uid, a]) => ({ uid, g: parse(a.v) }))
      .filter((x) => x.g != null)
      .map((x) => ({ ...x, d: Math.abs(x.g - A) }))
      .sort((x, y) => x.d - y.d);
    const points = {};
    let rank = 0;
    guesses.forEach((x, i) => {
      if (i > 0 && x.d !== guesses[i - 1].d) rank = i; // égalité = même rang
      points[x.uid] = (PTS[rank] ?? 300) + (x.d === 0 ? 500 : 0);
      x.pts = points[x.uid];
    });
    return { points, reveal: { answer: A, info: round.secret.info, guesses } };
  },

  host: {
    question(el, pub) {
      el.append(
        pub.theme ? h("p", { class: "kicker" }, pub.theme) : "",
        h("h2", { class: "prompt big-q" }, pub.q),
        pub.unit ? h("p", { class: "metric" }, "Réponse en " + pub.unit) : "",
        h("div", { class: "chiffre-wait" }, "?"),
      );
    },
    reveal(el, pub, rev, ctx) {
      const num = h("span", {}, "0");
      el.append(
        h("h2", { class: "prompt" }, pub.q),
        h("div", { class: "chiffre-answer" }, num, pub.unit ? h("small", {}, " " + pub.unit) : ""),
        rev.info ? h("p", { class: "muted" }, rev.info) : "",
        h("div", { class: "guesses" }, rev.guesses.map((x, i) =>
          h("div", { class: "guess" + (i === 0 ? " best" : ""), style: `animation-delay:${i * 120}ms` },
            h("span", { class: "gname" }, ctx?.players?.[x.uid]?.name || "?"),
            h("span", { class: "gval" }, show(x.g)),
            h("span", { class: "gdelta muted" }, x.d === 0 ? "pile poil !" : (x.g > rev.answer ? "+" : "−") + fmt2(x.d)),
            h("span", { class: "gpts" }, "+" + fmt(x.pts))))),
      );
      // compteur : les années s'affichent sans séparateur de milliers
      const A = rev.answer;
      if (Number.isInteger(A) && A >= 1000 && A < 2100) num.textContent = A;
      else if (Number.isInteger(A)) countUp(num, A);
      else num.textContent = fmt2(A);
    },
  },

  player: {
    question(el, pub, submit) {
      const input = h("input", { class: "num-input", type: "text", inputmode: "decimal", placeholder: "Ta réponse", autocomplete: "off" });
      const err = h("p", { class: "err" }, "");
      const send = (e) => {
        e.preventDefault();
        const n = parse(input.value);
        if (n == null || input.value.trim() === "") return (err.textContent = "Tape un nombre.");
        submit(String(n));
      };
      el.append(
        h("p", { class: "p-prompt" }, pub.q),
        h("form", { class: "num-form", onsubmit: send },
          input,
          pub.unit ? h("p", { class: "muted" }, pub.unit) : "",
          h("button", { class: "btn primary big", type: "submit" }, "Valider"),
          err));
      setTimeout(() => input.focus(), 50);
    },
    answerLabel(pub, v) {
      return show(Number(v)) + (pub.unit ? " " + pub.unit : "");
    },
    revealText(pub, rev) {
      return "Réponse : " + show(rev.answer) + (pub.unit ? " " + pub.unit : "");
    },
  },
};
