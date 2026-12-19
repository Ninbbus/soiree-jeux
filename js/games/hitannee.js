// Mini-jeu « Le hit de l'année » : pour chaque année, trouver la chanson la plus écoutée parmi 4.
import { h, fmt, shuffle, speedPoints, countUp } from "../util.js";
import { ANNEES } from "../content.js";

const L = ["A", "B", "C", "D", "E", "F"];

export default {
  type: "hitannee",
  icon: "📅",
  label: "Hit de l'année",
  defaults: {
    title: "Le hit de l'année",
    rules: "Une année s'affiche avec plusieurs chansons sorties cette année-là. Trouve celle qui a le plus d'écoutes sur Spotify. Plus tu réponds vite, plus tu marques.",
    duration: 20,
    prompt: "Quelle chanson de {annee} est la plus écoutée ?",
  },

  // cfg.annee: 1985  |  cfg.annees: [1985, 1999]  |  cfg.decennie: 1980  (sinon toutes les années du catalogue)
  buildRounds(cfg) {
    const all = Object.keys(ANNEES).map(Number).sort((a, b) => a - b);
    let years = all;
    if (cfg.annee) years = [cfg.annee];
    else if (cfg.annees) years = cfg.annees;
    else if (cfg.decennie != null) years = all.filter((y) => y >= cfg.decennie && y < cfg.decennie + 10);
    years = years.filter((y) => ANNEES[y] && ANNEES[y].length >= 2);
    if (cfg.ordre === "hasard") years = shuffle(years);
    const prompt = cfg.prompt || this.defaults.prompt;
    return years.map((y) => {
      const opts = shuffle(ANNEES[y]).slice(0, cfg.choix || 4);
      return {
        pub: {
          annee: y,
          prompt: prompt.replace("{annee}", y),
          metric: cfg.metric || "Nombre total d'écoutes sur Spotify",
          opts: opts.map((o) => ({ label: o.label, sub: o.sub || "", spotify: o.spotify || "" })),
        },
        secret: { values: opts.map((o) => o.value) },
      };
    });
  },

  score(round, answers, ctx) {
    const v = round.secret.values;
    const best = Math.max(...v);
    const points = {};
    const counts = v.map(() => 0);
    for (const [uid, ans] of Object.entries(answers || {})) {
      const i = Number(ans.v);
      if (!Number.isInteger(i) || i < 0 || i >= v.length) continue;
      counts[i]++;
      if (v[i] === best) points[uid] = speedPoints(ans.at, ctx.startedAt, ctx.duration);
    }
    return { points, reveal: { values: v, best, counts } };
  },

  host: {
    question(el, pub) {
      el.append(
        h("div", { class: "year" }, pub.annee),
        h("h2", { class: "prompt" }, pub.prompt),
        h("div", { class: "opts n" + pub.opts.length }, pub.opts.map((o, i) =>
          h("div", { class: "opt opt-" + i },
            h("div", { class: "letter" }, L[i]),
            h("div", { class: "otext" }, h("div", { class: "label" }, o.label), o.sub ? h("div", { class: "sub" }, o.sub) : null),
            o.spotify ? h("iframe", { class: "spotify mini", src: "https://open.spotify.com/embed/" + o.spotify + "?theme=0", allow: "autoplay; encrypted-media", loading: "lazy" }) : null))),
      );
    },
    reveal(el, pub, rev) {
      // classement des propositions, du plus écouté au moins écouté
      const order = pub.opts.map((o, i) => ({ ...o, i, v: rev.values[i], n: rev.counts[i] })).sort((a, b) => b.v - a.v);
      const max = order[0].v || 1;
      el.append(
        h("div", { class: "year" }, pub.annee),
        h("p", { class: "metric" }, pub.metric),
        h("div", { class: "ranklist" }, order.map((o, k) => {
          const num = h("span", { class: "rnum" }, "0");
          const row = h("div", { class: "rrow" + (o.v === rev.best ? " win" : ""), style: `animation-delay:${(order.length - 1 - k) * 250}ms` },
            h("span", { class: "letter opt-" + o.i }, L[o.i]),
            h("span", { class: "rlabel" }, o.label, o.sub ? h("small", {}, "  " + o.sub) : null),
            h("span", { class: "rvotes muted" }, o.n + (o.n > 1 ? " votes" : " vote")),
            num,
            h("div", { class: "rbar", style: `width:${(o.v / max) * 100}%` }));
          setTimeout(() => countUp(num, o.v), (order.length - 1 - k) * 250);
          return row;
        })),
      );
    },
  },

  player: {
    question(el, pub, submit) {
      el.append(
        h("p", { class: "kicker" }, String(pub.annee)),
        h("p", { class: "p-prompt" }, "La plus écoutée ?"),
        h("div", { class: "pgrid" }, pub.opts.map((o, i) =>
          h("button", { class: "choice small-choice opt-" + i, onclick: () => submit(String(i)) },
            h("b", {}, L[i]), h("span", {}, o.label), o.sub ? h("small", {}, o.sub) : null))),
      );
    },
    answerLabel(pub, v) {
      return pub.opts[Number(v)]?.label || "";
    },
    revealText(pub, rev) {
      const i = rev.values.indexOf(rev.best);
      return `Le hit de ${pub.annee} : ${pub.opts[i].label} (${fmt(rev.best)} écoutes)`;
    },
  },
};
