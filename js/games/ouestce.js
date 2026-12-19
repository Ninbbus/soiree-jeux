// Mini-jeu « Où est-ce ? » : une photo, chacun pose un point sur la carte du monde.
import { h, fmt, shuffle } from "../util.js";
import { LIEUX } from "../content.js";

const MAP = "img/monde.svg"; // carte équirectangulaire 2000 x 1000
const toXY = (lat, lon) => ({ x: (lon + 180) / 360, y: (90 - lat) / 180 }); // en fraction de la carte
const toLatLon = (x, y) => ({ lat: 90 - y * 180, lon: x * 360 - 180 });
function km(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
const parse = (v) => {
  const [lat, lon] = String(v).split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
};
const pointsFor = (d) => Math.max(0, Math.round(1000 * Math.exp(-d / 1500)));
const COLORS = ["#ff5d8f", "#4dc9ff", "#ffcc4d", "#9b7bff", "#4ee09a", "#ff9a6b", "#f6f1ff", "#ff6b6b", "#7be0ff", "#c8ff6b"];

export default {
  type: "ouestce",
  icon: "🌍",
  label: "Où est-ce ?",
  defaults: {
    title: "Où est-ce ?",
    rules: "Une photo s'affiche : place un point sur la carte du monde, là où tu penses qu'elle a été prise. Plus tu es près, plus tu marques (jusqu'à 1000 points).",
    duration: 0,
  },

  buildRounds(cfg) {
    const list = shuffle((cfg.lieux || LIEUX).filter((l) => l.img && l.lat != null)).slice(0, cfg.max || 10);
    return list.map((l) => ({ pub: { img: l.img }, secret: { name: l.nom, lat: l.lat, lon: l.lon, pays: l.pays || "" } }));
  },

  score(round, answers) {
    const T = { lat: round.secret.lat, lon: round.secret.lon };
    const points = {}, guesses = [];
    for (const [uid, a] of Object.entries(answers || {})) {
      const p = parse(a.v);
      if (!p) continue;
      const d = km(p, T);
      points[uid] = pointsFor(d);
      guesses.push({ uid, ...p, d: Math.round(d), pts: points[uid] });
    }
    guesses.sort((a, b) => a.d - b.d);
    return { points, reveal: { ...round.secret, guesses } };
  },

  host: {
    question(el, pub) {
      el.append(h("div", { class: "place-photo" }, h("img", { src: pub.img, alt: "", referrerpolicy: "no-referrer" })));
    },
    reveal(el, pub, rev, ctx) {
      const map = h("div", { class: "map-reveal" }, h("img", { src: MAP, alt: "" }));
      const t = toXY(rev.lat, rev.lon);
      rev.guesses.forEach((g, i) => {
        const p = toXY(g.lat, g.lon);
        const c = COLORS[i % COLORS.length];
        // trait entre la réponse du joueur et le vrai lieu
        const line = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        line.setAttribute("class", "map-lines");
        line.setAttribute("viewBox", "0 0 1000 500");
        line.setAttribute("preserveAspectRatio", "none");
        const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
        Object.entries({ x1: p.x * 1000, y1: p.y * 500, x2: t.x * 1000, y2: t.y * 500, stroke: c, "stroke-width": 2, "stroke-dasharray": "6 5", "vector-effect": "non-scaling-stroke" }).forEach(([k, v]) => l.setAttribute(k, v));
        line.append(l);
        map.append(line, h("div", { class: "pin", style: `left:${p.x * 100}%;top:${p.y * 100}%;--c:${c}` }, h("span", {}, ctx?.players?.[g.uid]?.name || "?")));
      });
      map.append(h("div", { class: "pin target", style: `left:${t.x * 100}%;top:${t.y * 100}%` }, h("span", {}, "★ " + rev.name)));
      el.append(
        h("div", { class: "place-reveal" },
          h("div", { class: "place-side" },
            h("img", { class: "place-thumb", src: pub.img, alt: "", referrerpolicy: "no-referrer" }),
            h("h2", {}, rev.name),
            rev.pays ? h("p", { class: "muted" }, rev.pays) : "",
            h("div", { class: "dist-list" }, rev.guesses.map((g, i) =>
              h("div", { class: "dist", style: `--c:${COLORS[i % COLORS.length]}` },
                h("span", { class: "dot" }), h("span", { class: "dname" }, ctx?.players?.[g.uid]?.name || "?"),
                h("span", { class: "muted" }, fmt(g.d) + " km"), h("b", {}, "+" + fmt(g.pts)))))),
          map),
      );
    },
  },

  player: {
    question(el, pub, submit) {
      let zoom = 1, pick = null;
      const img = h("img", { src: MAP, alt: "", draggable: "false" });
      const pin = h("div", { class: "pin mine", style: "display:none" });
      const inner = h("div", { class: "pmap-inner" }, img, pin);
      const box = h("div", { class: "pmap" }, inner);
      const ok = h("button", { class: "btn primary big", disabled: true, onclick: () => pick && submit(pick.lat.toFixed(3) + "," + pick.lon.toFixed(3)) }, "Valider ma position");
      const place = () => {
        if (!pick) return;
        const p = toXY(pick.lat, pick.lon);
        pin.style.display = "";
        pin.style.left = p.x * 100 + "%";
        pin.style.top = p.y * 100 + "%";
      };
      const setZoom = (z) => {
        const cx = (box.scrollLeft + box.clientWidth / 2) / inner.clientWidth, cy = (box.scrollTop + box.clientHeight / 2) / inner.clientHeight;
        zoom = Math.max((box.clientHeight * 2) / box.clientWidth, Math.min(12, z));
        inner.style.width = zoom * 100 + "%";
        requestAnimationFrame(() => {
          box.scrollLeft = cx * inner.clientWidth - box.clientWidth / 2;
          box.scrollTop = cy * inner.clientHeight - box.clientHeight / 2;
        });
      };
      inner.addEventListener("click", (e) => {
        const r = inner.getBoundingClientRect();
        pick = toLatLon((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        place();
        ok.disabled = false;
      });
      // au départ : la carte remplit la hauteur de la zone, centrée sur l'Europe
      requestAnimationFrame(() => {
        zoom = Math.max(1, (box.clientHeight * 2) / box.clientWidth);
        inner.style.width = zoom * 100 + "%";
        requestAnimationFrame(() => {
          const c = toXY(48, 10);
          box.scrollLeft = c.x * inner.clientWidth - box.clientWidth / 2;
          box.scrollTop = c.y * inner.clientHeight - box.clientHeight / 2;
        });
      });
      el.append(
        h("p", { class: "p-prompt" }, "Où a été prise cette photo ?"),
        box,
        h("div", { class: "zoom-row" },
          h("button", { class: "btn", onclick: () => setZoom(zoom / 2) }, "－ Dézoomer"),
          h("button", { class: "btn", onclick: () => setZoom(zoom * 2) }, "＋ Zoomer")),
        h("p", { class: "muted small" }, "Touche la carte pour placer ton point, zoome pour être plus précis."),
        ok,
      );
    },
    answerLabel() {
      return "Position envoyée";
    },
    revealText(pub, rev) {
      return rev.name + (rev.pays ? " (" + rev.pays + ")" : "");
    },
  },
};
