// Registre des mini-jeux. Pour en ajouter un : créer le fichier et l'ajouter ici.
import plusoumoins from "./plusoumoins.js";
import hitannee from "./hitannee.js";

export const GAMES = Object.fromEntries([plusoumoins, hitannee].map((g) => [g.type, g]));
