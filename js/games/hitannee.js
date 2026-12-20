// Mini-jeu « Le hit de l'année » : l'animateur choisit une décennie, puis une question par année :
// quelle chanson sortie cette année-là est la plus écoutée sur Spotify ?
import { h, fmt, shuffle, speedPoints, rankPoints, countUp, player, cover } from "../util.js";
import { ANNEES } from "../content.js";

const L = ["A", "B", "C", "D", "E", "F"];
export const DECENNIES = [1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
export const decadeLabel = (d) => "années " + (d < 2000 ? String(d).slice(2) : d);

// Chansons d'une année. Une question compare toujours des chansons de la même « langue » :
// uniquement françaises, ou uniquement internationales (en mode mix, on alterne selon les années).
const frOf = (y) => (ANNEES[y] || []).filter((o) => o.fr);
const inOf = (y) => (ANNEES[y] || []).filter((o) => !o.fr);
const songsOf = (y, langue) => {
  if (langue === "fr") return frOf(y);
  const f = frOf(y), i = inOf(y);
  return f.length >= i.length ? f : i; // pour compter : le plus grand des deux groupes
};
function groupFor(y, langue, k) {
  if (langue === "fr") return frOf(y);
  const f = frOf(y), i = inOf(y);
  const okF = f.length >= 3, okI = i.length >= 3;
  if (okF && okI) return k % 2 ? f : i;     // une année sur deux en français
  if (okF || okI) return okF ? f : i;
  return f.length >= i.length ? f : i;      // sinon le groupe le plus fourni (au moins 2)
}
const yearsOf = (d, langue) => Object.keys(ANNEES).map(Number).filter((y) => y >= d && y < d + 10 && songsOf(y, langue).length >= 2).sort((a, b) => a - b);

export default {
  type: "hitannee",
  icon: "📅",
  label: "Hit de l'année",
  defaults: {
    title: "Le hit de l'année",
    rules: "Pour chaque année de la décennie, 4 chansons sorties cette année-là. Trouve celle qui a le plus d'écoutes sur Spotify. La première bonne réponse rapporte le plus de points !",
    duration: 0,
    prompt: "Quelle chanson de {annee} est la plus écoutée ?",
  },

  // L'animateur choisit une décennie au lancement (menu).
  options(cfg) {
    return DECENNIES.map((d) => ({ key: String(d), label: decadeLabel(d), n: Math.min(yearsOf(d, cfg.langue).length, cfg.max || 10), opts: { decennie: d } }));
  },
  titleFor(cfg) {
    return cfg.decennie != null ? "Le hit des " + decadeLabel(cfg.decennie) : cfg.title || this.defaults.title;
  },

  // cfg.decennie: 1990  |  cfg.annee: 1985  |  cfg.annees: [1985, 1999]
  buildRounds(cfg) {
    let years;
    if (cfg.annee) years = [cfg.annee];
    else if (cfg.annees) years = cfg.annees;
    else if (cfg.decennie != null) years = yearsOf(cfg.decennie, cfg.langue);
    else years = Object.keys(ANNEES).map(Number).sort((a, b) => a - b);
    years = years.filter((y) => songsOf(y, cfg.langue).length >= 2);
    if (cfg.ordre === "hasard") years = shuffle(years);
    if (cfg.max) years = years.slice(0, cfg.max);
    const prompt = cfg.prompt || this.defaults.prompt;
    const startFr = Math.random() < 0.5 ? 1 : 0;
    return years.map((y, k) => {
      // 4 chansons de valeurs différentes (pas d'égalité possible)
      const opts = [];
      for (const o of shuffle(groupFor(y, cfg.langue, k + startFr))) if (opts.length < (cfg.choix || 4) && !opts.some((p) => p.value === o.value)) opts.push(o);
      return {
        pub: {
          annee: y,
          prompt: prompt.replace("{annee}", y),
          metric: cfg.metric || "Nombre total d'écoutes sur Spotify",
          opts: opts.map((o) => ({ label: o.label, sub: o.sub || "", spotify: o.spotify || "", youtube: o.youtube || "", img: o.img || "" })),
        },
        secret: { values: opts.map((o) => o.value) },
      };
    });
  },

  score(round, answers, ctx) {
    const v = round.secret.values;
    const best = Math.max(...v);
    const good = (x) => { const i = Number(x); return Number.isInteger(i) && v[i] === best; };
    let points = {};
    const counts = v.map(() => 0);
    for (const [uid, ans] of Object.entries(answers || {})) {
      const i = Number(ans.v);
      if (!Number.isInteger(i) || i < 0 || i >= v.length) continue;
      counts[i]++;
      if (ctx.duration && v[i] === best) points[uid] = speedPoints(ans.at, ctx.startedAt, ctx.duration);
    }
    if (!ctx.duration) points = rankPoints(answers, good);
    return { points, reveal: { values: v, best, counts } };
  },

  host: {
    question(el, pub) {
      el.append(
        h("div", { class: "yhead" }, h("div", { class: "year" }, pub.annee), h("h2", { class: "prompt" }, pub.prompt)),
        h("div", { class: "opts n" + pub.opts.length }, pub.opts.map((o, i) =>
          h("div", { class: "opt opt-" + i },
            h("div", { class: "cover-wrap" }, cover(o, "thumb"), h("div", { class: "letter" }, L[i])),
            h("div", { class: "otext" }, h("div", { class: "label" }, o.label), o.sub ? h("div", { class: "sub" }, o.sub) : null),
            player(o, "mini")))),
      );
    },
    reveal(el, pub, rev) {
      // les propositions classées, de la plus écoutée à la moins écoutée
      const order = pub.opts.map((o, i) => ({ ...o, i, v: rev.values[i], n: rev.counts[i] })).sort((a, b) => b.v - a.v);
      const max = order[0].v || 1;
      el.append(
        h("div", { class: "yhead" }, h("div", { class: "year" }, pub.annee), h("p", { class: "metric" }, pub.metric)),
        h("div", { class: "ranklist" }, order.map((o, k) => {
          const num = h("span", { class: "rnum" }, "0");
          const row = h("div", { class: "rrow" + (o.v === rev.best ? " win" : ""), style: `animation-delay:${(order.length - 1 - k) * 250}ms` },
            h("div", { class: "rbar", style: `width:${(o.v / max) * 100}%` }),
            h("span", { class: "letter opt-" + o.i }, L[o.i]),
            cover(o, "row"),
            h("span", { class: "rlabel" }, o.label, o.sub ? h("small", {}, "  " + o.sub) : null),
            h("span", { class: "rvotes muted" }, o.n + (o.n > 1 ? " votes" : " vote")),
            num);
          setTimeout(() => countUp(num, o.v), (order.length - 1 - k) * 250);
          return row;
        })),
        player(order[0], "compact winner-player") || "",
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
            o.img ? h("img", { class: "pcover", src: o.img, alt: "", referrerpolicy: "no-referrer", onerror: (e) => e.target.remove() }) : h("b", {}, L[i]),
            h("span", {}, o.label), o.sub ? h("small", {}, o.sub) : null))),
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
