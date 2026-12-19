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
    title: "Le hit des années 80",
    decennie: 1980,          // ou  annee: 1985  ou  annees: [1985, 1992, 2003]
    duration: 20,
    // ordre: "hasard",      // par défaut les années défilent dans l'ordre
  },
  {
    type: "plusoumoins",
    title: "Le plus écouté",
    prompt: "Lequel est le plus écouté sur Spotify ?",
    metric: "Nombre total d'écoutes",
    duration: 15,
    pairs: [
      {
        a: { label: "Savoir aimer", sub: "Florent Pagny", value: 54448412 },
        b: { label: "Allumer le feu", sub: "Johnny Hallyday", value: 39810902 },
      },
      // EXEMPLES À REMPLACER par tes propres paires (chiffres fictifs) :
      {
        a: { label: "Titre exemple 1", sub: "Artiste 1", value: 120000000 },
        b: { label: "Titre exemple 2", sub: "Artiste 2", value: 85000000 },
      },
    ],
  },
  {
    type: "plusoumoins",
    title: "Le plus d'auditeurs",
    prompt: "Qui a le plus d'auditeurs mensuels ?",
    metric: "Auditeurs mensuels Spotify",
    duration: 12,
    pairs: [
      {
        a: { label: "Johnny Hallyday", value: 2000000, spotify: "artist/2HALYSe657tNJ1iKVXP2xA" },
        b: { label: "Florent Pagny", value: 985000, spotify: "artist/0g7hZVprd3orBpMrSLWeJ9" },
      },
    ],
  },
];
