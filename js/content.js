// =====================================================================
//  CONTENU DE LA SOIRÉE : la liste des jeux proposés dans le menu.
//  Les chansons et artistes sont dans js/data/musique.js (générés depuis kworb.net + Spotify).
//
//  duration : 0 = pas de chrono (la 1re bonne réponse marque le plus, puis la 2e, etc.)
//  max      : nombre de questions par partie
// =====================================================================

import { ANNEES, ARTISTES } from "./data/musique.js";
import { CHIFFRES } from "./data/chiffres.js";
import { LIEUX } from "./data/lieux.js";
import { IMAGES } from "./data/images.js";
import { BT_FILMS } from "./data/blindtest.js";
import { CITATIONS } from "./data/citations.js";
export { ANNEES, ARTISTES, CHIFFRES, LIEUX, IMAGES, BT_FILMS, CITATIONS };

// Titre affiché sur le podium final (mets "Joyeux Noël !" pour le test du 24).
export const TITRE_FINAL = "Bonne année !";

export const PLAYLIST = [
  {
    type: "hitannee",
    title: "Le hit de l'année",
    choisir: "Choisis une décennie",
    duration: 0,
  },
  {
    type: "plusoumoins",
    title: "Quel titre est le plus écouté ?",
    prompt: "Quel titre est le plus écouté sur Spotify ?",
    metric: "Nombre total d'écoutes sur Spotify",
    source: "titres",       // paires tirées au hasard dans le catalogue des chansons
    duration: 0,
    max: 10,
  },
  {
    type: "plusoumoins",
    title: "Quel artiste est le plus écouté ?",
    prompt: "Quel artiste est le plus écouté sur Spotify ?",
    metric: "Écoutes totales de l'artiste sur Spotify",
    source: "artistes",
    duration: 0,
    max: 10,
  },
  {
    type: "blindtest",
    title: "Blind test",
    choisir: "Choisis un thème",
    duration: 0,
    max: 10,
  },
  {
    type: "citations",
    title: "Qui a dit ça ?",
    duration: 0,
    max: 10,
  },
  {
    type: "imagemystere",
    title: "Image mystère",
    choisir: "Choisis une catégorie",
    revealSec: 25,           // durée pour que l'image devienne nette
    duration: 0,
    max: 10,
  },
  {
    type: "ouestce",
    title: "Où est-ce ?",
    duration: 0,
    max: 10,
  },
  {
    type: "justechiffre",
    title: "Le juste chiffre",
    duration: 0,
    max: 10,
    // themes: ["Histoire", "Géographie"],   // pour limiter à certains thèmes
  },
];
