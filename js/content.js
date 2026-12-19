// =====================================================================
//  CONTENU DE LA SOIRÉE : c'est le seul fichier à modifier pour changer les questions.
//  Les jeux s'enchaînent dans l'ordre de la liste.
//
//  spotify : facultatif, pour jouer un extrait sur le projecteur.
//    - un titre  : "track/ID"   (l'ID est dans le lien de partage Spotify :
//                                 open.spotify.com/track/3n3Ppam7vgaVa1iaRUc9Lp -> track/3n3Ppam7vgaVa1iaRUc9Lp)
//    - un artiste : "artist/ID"
// =====================================================================

// Titre affiché sur le podium final (mets "Joyeux Noël !" pour le test du 24).
export const TITRE_FINAL = "Bonne année !";

// ---------------------------------------------------------------------
//  DUELS DE TITRES : { a:{ label, sub (artiste), value (écoutes), spotify:"track/ID", img }, b:{...} }
// ---------------------------------------------------------------------
export const TITRES = [
  {
    a: { label: "Savoir aimer", sub: "Florent Pagny", value: 54448412 },
    b: { label: "Allumer le feu", sub: "Johnny Hallyday", value: 39810902 },
  },
];

// ---------------------------------------------------------------------
//  DUELS D'ARTISTES : { a:{ label, value (auditeurs mensuels), spotify:"artist/ID", song:"track/ID", songName, img }, b }
// ---------------------------------------------------------------------
export const ARTISTES = [
  {
    a: { label: "Johnny Hallyday", value: 2000000, spotify: "artist/2HALYSe657tNJ1iKVXP2xA" },
    b: { label: "Florent Pagny", value: 985000, spotify: "artist/0g7hZVprd3orBpMrSLWeJ9" },
  },
];

// ---------------------------------------------------------------------
//  CATALOGUE « Le hit de l'année » : pour chaque année, 3 à 6 chansons sorties cette année-là.
//  value = nombre total d'écoutes Spotify. Le jeu en tire 4 au hasard par année.
//  EXEMPLES FICTIFS À REMPLACER.
// ---------------------------------------------------------------------
export const ANNEES = {
  1985: [
    { label: "Chanson exemple A", sub: "Artiste A", value: 410000000 },
    { label: "Chanson exemple B", sub: "Artiste B", value: 260000000 },
    { label: "Chanson exemple C", sub: "Artiste C", value: 95000000 },
    { label: "Chanson exemple D", sub: "Artiste D", value: 30000000 },
  ],
  1986: [
    { label: "Chanson exemple E", sub: "Artiste E", value: 150000000 },
    { label: "Chanson exemple F", sub: "Artiste F", value: 720000000 },
    { label: "Chanson exemple G", sub: "Artiste G", value: 64000000 },
    { label: "Chanson exemple H", sub: "Artiste H", value: 12000000 },
    { label: "Chanson exemple I", sub: "Artiste I", value: 8000000 },
  ],
};

export const PLAYLIST = [
  {
    type: "hitannee",
    title: "Le hit de l'année",
    choisir: "Choisis une décennie",   // l'animateur choisit la décennie au lancement
    duration: 0,                        // 0 = pas de chrono
  },
  {
    type: "plusoumoins",
    title: "Quel titre est le plus écouté ?",
    prompt: "Quel titre est le plus écouté sur Spotify ?",
    metric: "Nombre total d'écoutes sur Spotify",
    duration: 0,
    max: 10,                            // 10 questions tirées au hasard parmi les paires
    pairs: TITRES,
  },
  {
    type: "plusoumoins",
    title: "Quel artiste est le plus écouté ?",
    prompt: "Quel artiste a le plus d'auditeurs sur Spotify ?",
    metric: "Auditeurs mensuels sur Spotify",
    duration: 0,
    max: 10,
    pairs: ARTISTES,
  },
];
