// Registre des mini-jeux. Pour en ajouter un : créer le fichier et l'ajouter ici.
import plusoumoins from "./plusoumoins.js";
import hitannee from "./hitannee.js";
import imagemystere from "./imagemystere.js";
import ouestce from "./ouestce.js";
import justechiffre from "./justechiffre.js";
import blindtest from "./blindtest.js";
import citations from "./citations.js";

export const GAMES = Object.fromEntries([plusoumoins, hitannee, blindtest, citations, imagemystere, ouestce, justechiffre].map((g) => [g.type, g]));
