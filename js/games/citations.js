// Mini-jeu « Qui a dit ça ? » : une réplique culte s'affiche, on tape le film, le personnage ou l'acteur.
// Essais illimités ; les premiers à trouver marquent le plus.
import { h, fmt, shuffle, secs } from "../util.js";
import { CITATIONS } from "../content.js";
import { found } from "./blindtest.js";

const RANK = [1000, 700, 500, 350, 250, 200, 150, 100];
const ok = (v, c) =>
  [c.film, ...(c.alias || [])].some((t) => found(v, t)) ||
  (c.perso || []).some((t) => found(v, t, true)) ||
  (c.acteur || []).some((t) => found(v, t, true));

export default {
  type: "citations",
  icon: "💬",
  label: "Qui a dit ça ?",
  lives: 50, // essais illimités
  defaults: {
    title: "Qui a dit ça ?",
    rules: "Une réplique culte de film s'affiche. Tape le titre du film, le nom du personnage OU de l'acteur : une seule bonne info suffit ! Essais illimités, mais les premiers à trouver marquent le plus.",
    duration: 0,
  },

  buildRounds(cfg) {
    return shuffle(cfg.citations || CITATIONS).slice(0, cfg.max || 10).map((c) => ({ pub: { q: c.q }, secret: c }));
  },

  feedback(round, tries) {
    const i = tries.findIndex((t) => ok(t.v, round.secret));
    return { n: tries.length, done: i >= 0, good: i >= 0 ? String(tries[i].v).slice(0, 60) : "" };
  },

  score(round, answers, ctx) {
    const c = round.secret;
    const res = Object.entries(answers || {}).map(([uid, raw]) => {
      const tries = Array.isArray(raw) ? raw : raw && raw.v !== undefined ? [raw] : Object.values(raw || {});
      const hit = tries.find((t) => ok(t.v, c));
      return { uid, good: !!hit, at: hit ? hit.at || 0 : Number.MAX_SAFE_INTEGER, v: String((hit || tries[tries.length - 1] || {}).v || "").slice(0, 50), n: tries.length };
    }).sort((a, b) => a.at - b.at);
    const points = {};
    let rank = 0;
    for (const r of res) {
      r.pts = r.good ? RANK[rank] ?? 100 : 0;
      r.rank = r.good ? rank++ : null;
      if (r.pts) points[r.uid] = r.pts;
      r.t = r.good ? secs(r.at, ctx?.startedAt) : "";
    }
    const times = Object.fromEntries(res.filter((r) => r.good).map((r) => [r.uid, r.at]));
    return { points, times, reveal: { film: c.film, perso: (c.perso || []).join(" / "), acteur: (c.acteur || []).join(" / "), list: res, nOk: rank } };
  },

  host: {
    question(el, pub) {
      el.append(h("div", { class: "quote-wrap" }, h("div", { class: "quote-mark" }, "“"), h("blockquote", { class: "quote" }, pub.q), h("p", { class: "muted" }, "Film, personnage ou acteur ?")));
    },
    reveal(el, pub, rev, ctx) {
      el.append(
        h("div", { class: "quote-wrap small" }, h("blockquote", { class: "quote" }, pub.q)),
        h("div", { class: "quote-answer" },
          h("h2", {}, "🎬 " + rev.film),
          rev.perso ? h("p", {}, "Personnage : ", h("b", {}, rev.perso)) : "",
          rev.acteur ? h("p", { class: "muted" }, "Acteur / voix : " + rev.acteur) : ""),
        h("div", { class: "mlist quote-list" }, rev.list.length ? rev.list.map((r) => {
          const row = h("button", { class: "mrow" + (r.good ? " good" : " bad") },
            h("span", { class: "mname" }, ctx?.players?.[r.uid]?.name || "?"),
            h("span", { class: "mval" }, "« " + r.v + " »"),
            h("span", { class: "muted" }, r.n + " essai" + (r.n > 1 ? "s" : "")),
            h("span", { class: "mtime" }, r.t || ""),
            h("b", { class: "mpts" }, r.good ? "+" + fmt(r.pts) : "✗"));
          // correction par l'animateur
          row.addEventListener("click", () => {
            const rank = r.rank ?? rev.nOk++;
            const next = r.good ? 0 : RANK[rank] ?? 100;
            ctx?.award && ctx.award(r.uid, next - r.pts, () => {
              r.good = !r.good; r.rank = rank; r.pts = next;
              row.className = "mrow" + (r.good ? " good" : " bad");
              row.lastChild.textContent = r.good ? "+" + fmt(r.pts) : "✗";
            });
          });
          return row;
        }) : h("p", { class: "muted" }, "Personne n'a répondu.")),
      );
    },
  },

  player: {
    question(el, pub, submitTry, st = {}) {
      const tries = st.tries || [], fb = st.fb || { n: 0 };
      el.append(h("p", { class: "p-quote" }, "« " + pub.q + " »"));
      if (fb.done) {
        el.append(h("div", { class: "verdict ok" }, h("div", { class: "icon" }, "✓"), h("p", { class: "big" }, "Trouvé !"), h("p", { class: "muted" }, "« " + fb.good + " »")));
        return;
      }
      const pending = tries.length > (fb.n || 0);
      const input = h("input", { class: "num-input text-input", type: "text", placeholder: "Film, personnage ou acteur", autocomplete: "off", autocapitalize: "sentences", maxlength: 60 });
      const send = (e) => { e.preventDefault(); if (input.value.trim()) submitTry(input.value.trim()); };
      const last = tries[tries.length - 1];
      el.append(
        pending ? h("p", { class: "muted" }, "Vérification…") : last ? h("p", { class: "err" }, "Raté : « " + last.v + " »") : h("p", { class: "p-prompt" }, "Qui a dit ça ?"),
        h("form", { class: "num-form", onsubmit: send }, input, h("button", { class: "btn primary big", type: "submit", disabled: pending }, "Valider")),
        h("p", { class: "muted small" }, "Essais illimités. Une seule bonne info suffit (film, personnage ou acteur)."),
      );
      setTimeout(() => input.focus(), 50);
    },
    answerLabel(pub, v) {
      return "« " + v + " »";
    },
    revealText(pub, rev) {
      return rev.film + (rev.perso ? " · " + rev.perso : "");
    },
  },
};
