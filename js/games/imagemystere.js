// Mini-jeu « Image mystère » : une image très pixelisée se précise peu à peu.
// Plus tu réponds tôt (et juste), plus tu marques. Une seule réponse par image !
import { h, fmt, shuffle } from "../util.js";
import { IMAGES } from "../content.js";

const L = ["A", "B", "C", "D"];
const BLOCKS = [64, 48, 36, 28, 22, 17, 13, 10, 8, 6, 4, 3, 2]; // taille des pixels, du plus flou au plus net
const cats = () => [...new Set(IMAGES.map((i) => i.categorie))];
const pointsAt = (sec, total) => Math.max(200, Math.round(1000 - 800 * Math.min(1, sec / total)));

export default {
  type: "imagemystere",
  icon: "🖼️",
  label: "Image mystère",
  defaults: {
    title: "Image mystère",
    rules: "Une image floue se précise petit à petit. Trouve ce que c'est le plus tôt possible : plus tu réponds vite, plus tu marques. Attention, une seule réponse par image !",
    duration: 0,
    revealSec: 25,
  },

  options(cfg) {
    const max = cfg.max || 10;
    return [
      ...cats().map((c) => ({ key: c, label: c, n: Math.min(max, IMAGES.filter((i) => i.categorie === c).length), opts: { categorie: c } })),
      { key: "tout", label: "Tout mélangé", n: Math.min(max, IMAGES.length), opts: { categorie: null } },
    ];
  },
  titleFor(cfg) {
    return cfg.categorie ? "Image mystère : " + cfg.categorie.toLowerCase() : cfg.title || this.defaults.title;
  },

  buildRounds(cfg) {
    const pool = IMAGES.filter((i) => i.img && (!cfg.categorie || i.categorie === cfg.categorie));
    const revealSec = cfg.revealSec || this.defaults.revealSec;
    return shuffle(pool).slice(0, cfg.max || 10).map((it) => {
      const same = IMAGES.filter((o) => o !== it && o.categorie === it.categorie && o.reponse !== it.reponse);
      const others = it.choix && it.choix.length >= 3
        ? shuffle(it.choix).slice(0, 3)
        : [...new Set(shuffle(same.length >= 3 ? same : IMAGES.filter((o) => o.reponse !== it.reponse)).map((o) => o.reponse))].slice(0, 3);
      const choices = shuffle([it.reponse, ...others]);
      return { pub: { img: it.img, choices, categorie: it.categorie, revealSec }, secret: { answer: choices.indexOf(it.reponse) } };
    });
  },

  score(round, answers, ctx) {
    const ok = round.secret.answer;
    const points = {}, counts = round.pub.choices.map(() => 0), order = [];
    for (const [uid, a] of Object.entries(answers || {})) {
      const i = Number(a.v);
      if (!Number.isInteger(i) || i < 0 || i >= counts.length) continue;
      counts[i]++;
      if (i === ok) {
        const sec = Math.max(0, ((a.at || 0) - (ctx.startedAt || 0)) / 1000);
        points[uid] = pointsAt(sec, round.pub.revealSec);
        order.push({ uid, sec: Math.round(sec * 10) / 10 });
      }
    }
    order.sort((a, b) => a.sec - b.sec);
    return { points, reveal: { answer: ok, counts, order } };
  },

  host: {
    question(el, pub, ctx) {
      const canvas = h("canvas", { class: "mystery" });
      const gauge = h("div", { class: "mgauge" }, h("div", { class: "mgauge-fill" }));
      const ptsLabel = h("span", { class: "mpts" }, "1000 pts");
      el.append(
        h("div", { class: "mystery-wrap" }, canvas),
        h("div", { class: "mbar" }, gauge, ptsLabel),
        h("div", { class: "mchoices" }, pub.choices.map((c, i) => h("div", { class: "mchoice opt-" + i }, h("b", {}, L[i]), c))),
      );
      const img = new Image();
      img.referrerPolicy = "no-referrer";
      img.onload = () => animate();
      img.onerror = () => canvas.replaceWith(h("p", { class: "muted" }, "Image indisponible : appuie sur Espace pour passer."));
      img.src = pub.img;
      const small = document.createElement("canvas");
      const animate = () => {
        const W = 1200, Hh = Math.round((1200 * img.naturalHeight) / img.naturalWidth);
        canvas.width = W; canvas.height = Hh;
        const g = canvas.getContext("2d"), sg = small.getContext("2d");
        let last = -1;
        const frame = () => {
          if (!canvas.isConnected) return;
          const t0 = ctx?.startedAt || Date.now();
          const sec = Math.max(0, ((ctx?.now ? ctx.now() : Date.now()) - t0) / 1000);
          const k = Math.min(1, sec / pub.revealSec);
          const level = Math.min(BLOCKS.length - 1, Math.floor(k * BLOCKS.length));
          if (level !== last) {
            last = level;
            const b = BLOCKS[level];
            small.width = Math.max(1, Math.round(W / b)); small.height = Math.max(1, Math.round(Hh / b));
            sg.imageSmoothingEnabled = true;
            sg.drawImage(img, 0, 0, small.width, small.height);
            g.imageSmoothingEnabled = false;
            g.drawImage(small, 0, 0, small.width, small.height, 0, 0, W, Hh);
          }
          gauge.firstChild.style.width = (1 - k) * 100 + "%";
          ptsLabel.textContent = pointsAt(sec, pub.revealSec) + " pts";
          requestAnimationFrame(frame);
        };
        frame();
      };
    },
    reveal(el, pub, rev, ctx) {
      el.append(
        h("div", { class: "mystery-wrap" }, h("img", { class: "mystery", src: pub.img, alt: "", referrerpolicy: "no-referrer" })),
        h("div", { class: "mchoices" }, pub.choices.map((c, i) =>
          h("div", { class: "mchoice opt-" + i + (i === rev.answer ? " win" : " lose") }, h("b", {}, L[i]), c, h("small", {}, " · " + rev.counts[i])))),
        h("p", { class: "muted center" }, rev.order.length
          ? "Le plus rapide : " + (ctx?.players?.[rev.order[0].uid]?.name || "?") + " en " + rev.order[0].sec + " s"
          : ""),
      );
    },
  },

  player: {
    question(el, pub, submit) {
      el.append(
        h("p", { class: "kicker" }, pub.categorie || ""),
        h("p", { class: "p-prompt" }, "Qu'est-ce que c'est ?"),
        h("div", { class: "pgrid" }, pub.choices.map((c, i) =>
          h("button", { class: "choice small-choice opt-" + i, onclick: () => submit(String(i)) }, h("b", {}, L[i]), h("span", {}, c)))),
        h("p", { class: "muted small" }, "Une seule réponse : plus tu attends, plus c'est facile… mais moins ça rapporte !"),
      );
    },
    answerLabel(pub, v) {
      return pub.choices[Number(v)] || "";
    },
    revealText(pub, rev) {
      return "C'était : " + pub.choices[rev.answer];
    },
  },
};
