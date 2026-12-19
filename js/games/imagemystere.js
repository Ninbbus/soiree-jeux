// Mini-jeu « Image mystère » : une image pixelisée qui se dévoile en 5 étapes, quand l'animateur avance.
// Les joueurs tapent leur réponse (une seule par image) : plus tôt = plus de points.
import { h, fmt, shuffle } from "../util.js";
import { IMAGES } from "../content.js";

const BLOCKS = [56, 30, 17, 10, 5]; // taille des « pixels » à chaque étape (du plus flou au moins flou)
const PTS = [1000, 800, 600, 400, 200];
const cats = () => [...new Set(IMAGES.map((i) => i.categorie))];

// Comparaison tolérante : accents, majuscules, ponctuation, articles et petites fautes de frappe.
const clean = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/['’`]/g, " ").replace(/[^a-z0-9 ]+/g, " ")
  .replace(/\b(le|la|les|l|un|une|des|du|de|d|the|a|an)\b/g, " ").replace(/\s+/g, " ").trim();
function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
export function matches(guess, answers) {
  const g = clean(guess);
  if (!g) return false;
  return answers.some((a) => {
    const t = clean(a);
    if (!t) return false;
    if (g === t || g.replace(/ /g, "") === t.replace(/ /g, "")) return true;
    const tol = t.length >= 10 ? 2 : t.length >= 4 ? 1 : 0;
    if (lev(g, t) <= tol) return true;
    // un nom de famille seul suffit (« Zidane » pour « Zinédine Zidane »)
    const words = t.split(" ");
    const lastW = words[words.length - 1];
    return words.length >= 2 && lastW.length >= 4 && lev(g, lastW) <= (lastW.length >= 7 ? 1 : 0);
  });
}
const stepOf = (at, stepAt) => Math.max(0, (stepAt || []).filter((t) => typeof t === "number" && t <= at).length - 1);

export default {
  type: "imagemystere",
  icon: "🖼️",
  label: "Image mystère",
  steps: BLOCKS.length, // le moteur fait avancer les étapes avec la touche Espace
  lives: 3,             // 3 essais par image
  check(round, v) {
    return matches(v, [round.secret.answer, ...round.secret.alias]);
  },
  defaults: {
    title: "Image mystère",
    rules: "Une image pixelisée se dévoile en 5 étapes. Tape ta réponse sur ton téléphone dès que tu penses avoir trouvé : plus tu trouves tôt, plus tu marques. Tu as 3 vies par image : chaque mauvaise réponse en coûte une !",
    duration: 0,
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
    return shuffle(pool).slice(0, cfg.max || 10).map((it) => ({
      pub: { img: it.img, categorie: it.categorie },
      secret: { answer: it.reponse, alias: it.alias || [] },
    }));
  },

  score(round, answers, ctx) {
    const ok = [round.secret.answer, ...round.secret.alias];
    const points = {}, list = [];
    for (const [uid, raw] of Object.entries(answers || {})) {
      const tries = (Array.isArray(raw) ? raw : raw && raw.v !== undefined ? [raw] : Object.values(raw || {})).slice(0, this.lives);
      if (!tries.length) continue;
      const okAt = tries.findIndex((t) => matches(t.v, ok));
      const good = okAt >= 0;
      const ref = good ? tries[okAt] : tries[tries.length - 1];
      const step = stepOf(ref.at, ctx.stepAt);
      if (good) points[uid] = PTS[step] ?? 200;
      list.push({ uid, v: tries.map((t) => String(t.v).slice(0, 40)).join(" · "), step, good, pts: good ? PTS[step] ?? 200 : 0, tries: tries.length });
    }
    list.sort((x, y) => (y.good - x.good) || (x.step - y.step));
    return { points, reveal: { answer: round.secret.answer, list } };
  },

  host: {
    question(el, pub, ctx) {
      const step = ctx?.step || 0;
      const canvas = h("canvas", { class: "mystery" });
      el.append(
        h("div", { class: "mystery-wrap" }, canvas),
        h("div", { class: "msteps" }, BLOCKS.map((_, i) =>
          h("span", { class: "mstep" + (i === step ? " on" : i < step ? " past" : "") }, `Étape ${i + 1}`, h("small", {}, PTS[i] + " pts")))),
        h("p", { class: "muted center" }, step < BLOCKS.length - 1 ? "Espace : étape suivante (image moins floue)" : "Dernière étape · Espace : révéler la réponse"),
      );
      const img = new Image();
      img.onload = () => {
        const W = 1200, Hh = Math.round((1200 * img.naturalHeight) / img.naturalWidth);
        canvas.width = W; canvas.height = Hh;
        const b = BLOCKS[Math.min(step, BLOCKS.length - 1)];
        const small = document.createElement("canvas");
        small.width = Math.max(1, Math.round(W / b)); small.height = Math.max(1, Math.round(Hh / b));
        small.getContext("2d").drawImage(img, 0, 0, small.width, small.height);
        const g = canvas.getContext("2d");
        g.imageSmoothingEnabled = false;
        g.drawImage(small, 0, 0, small.width, small.height, 0, 0, W, Hh);
      };
      img.onerror = () => canvas.replaceWith(h("p", { class: "muted" }, "Image indisponible : appuie sur Espace pour passer."));
      img.src = pub.img;
    },
    reveal(el, pub, rev, ctx) {
      el.append(
        h("div", { class: "mreveal" },
          h("div", { class: "mystery-wrap" }, h("img", { class: "mystery", src: pub.img, alt: "" })),
          h("div", { class: "mside" },
            h("p", { class: "kicker" }, "C'était"),
            h("h2", { class: "manswer" }, rev.answer),
            h("div", { class: "mlist" }, rev.list.length ? rev.list.map((x) => {
              const row = h("button", { class: "mrow" + (x.good ? " good" : " bad"), title: "Cliquer pour valider / invalider" },
                h("span", { class: "mname" }, ctx?.players?.[x.uid]?.name || "?"),
                h("span", { class: "mval" }, "« " + x.v + " »"),
                h("span", { class: "mstepv muted" }, "étape " + (x.step + 1)),
                h("b", { class: "mpts" }, x.good ? "+" + fmt(x.pts) : "✗"));
              // correction manuelle par l'animateur
              row.addEventListener("click", () => ctx?.award && ctx.award(x.uid, x.good ? -x.pts : PTS[x.step] ?? 200, () => {
                x.good = !x.good;
                x.pts = x.good ? PTS[x.step] ?? 200 : 0;
                row.className = "mrow" + (x.good ? " good" : " bad");
                row.lastChild.textContent = x.good ? "+" + fmt(x.pts) : "✗";
              }));
              return row;
            }) : h("p", { class: "muted" }, "Personne n'a répondu.")),
            rev.list.length ? h("p", { class: "muted small" }, "Une réponse mal reconnue ? Clique sur le joueur pour la valider ou l'annuler.") : "")),
      );
    },
  },

  player: {
    // st = { tries: mes essais, fb: résultat vérifié par l'animateur, lives: 3 }
    question(el, pub, submitTry, st = {}) {
      const lives = st.lives || 3, tries = st.tries || [], fb = st.fb;
      const wrong = fb ? fb.w : 0;
      const left = Math.max(0, lives - wrong);
      const hearts = h("div", { class: "hearts" }, Array.from({ length: lives }, (_, i) => h("span", { class: i < left ? "heart" : "heart lost" }, i < left ? "❤️" : "🤍")));
      el.append(h("p", { class: "kicker" }, pub.categorie || ""), hearts);
      const pending = tries.length > (fb ? fb.n : 0);
      if (fb && fb.ok) {
        el.append(h("div", { class: "verdict ok" }, h("div", { class: "icon" }, "✓"), h("p", { class: "big" }, "Trouvé !"), h("p", { class: "muted" }, "« " + tries[fb.n - 1]?.v + " »")));
        return;
      }
      if (left <= 0) {
        el.append(h("div", { class: "verdict ko" }, h("div", { class: "icon" }, "💔"), h("p", { class: "big" }, "Plus de vies !"), h("p", { class: "muted" }, "Attends la réponse à l'écran.")));
        return;
      }
      if (pending) {
        el.append(h("div", { class: "sent" }, h("div", { class: "icon" }, "⏳"), h("p", {}, "Vérification…")));
        return;
      }
      const input = h("input", { class: "num-input text-input", type: "text", placeholder: "Ta réponse", autocomplete: "off", autocapitalize: "sentences", maxlength: 60 });
      const send = (e) => {
        e.preventDefault();
        if (input.value.trim()) submitTry(input.value.trim());
      };
      el.append(
        wrong ? h("p", { class: "err" }, `Raté (« ${tries[tries.length - 1]?.v} ») · encore ${left} vie${left > 1 ? "s" : ""}`) : h("p", { class: "p-prompt" }, "Qu'est-ce que c'est ?"),
        h("form", { class: "num-form", onsubmit: send }, input, h("button", { class: "btn primary big", type: "submit" }, "Valider")),
        h("p", { class: "muted small" }, "Plus tu trouves tôt, plus tu marques. Chaque erreur coûte une vie !"),
      );
      setTimeout(() => input.focus(), 50);
    },
    answerLabel(pub, v) {
      return "« " + v + " »";
    },
    revealText(pub, rev) {
      return "C'était : " + rev.answer;
    },
  },
};
