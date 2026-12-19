// =====================================================================
//  QUESTIONS « Le juste chiffre » : q = question, a = réponse, unit = unité affichée,
//  theme = thème, info = petite précision affichée à la révélation (facultatif).
//  Tu peux en ajouter, en retirer ou en corriger librement.
// =====================================================================

export const CHIFFRES = [
  // Histoire
  { theme: "Histoire", q: "En quelle année a eu lieu la prise de la Bastille ?", a: 1789, unit: "" },
  { theme: "Histoire", q: "En quelle année le Titanic a-t-il coulé ?", a: 1912, unit: "" },
  { theme: "Histoire", q: "En quelle année l'Homme a-t-il marché sur la Lune pour la première fois ?", a: 1969, unit: "" },
  { theme: "Histoire", q: "En quelle année le mur de Berlin est-il tombé ?", a: 1989, unit: "" },
  { theme: "Histoire", q: "En quelle année les pièces et billets en euros ont-ils été mis en circulation ?", a: 2002, unit: "" },
  { theme: "Histoire", q: "En quelle année a été signé le traité de Rome, à l'origine de l'Union européenne ?", a: 1957, unit: "" },
  { theme: "Histoire", q: "À quel âge Napoléon Ier est-il mort ?", a: 51, unit: "ans" },
  { theme: "Histoire", q: "En quelle année la tour Eiffel a-t-elle été inaugurée ?", a: 1889, unit: "" },
  // Géographie
  { theme: "Géographie", q: "Combien de pays sont membres de l'Union européenne ?", a: 27, unit: "pays" },
  { theme: "Géographie", q: "Combien de pays sont membres de l'ONU ?", a: 193, unit: "pays" },
  { theme: "Géographie", q: "Quelle est la superficie du Luxembourg ?", a: 2586, unit: "km²" },
  { theme: "Géographie", q: "Combien de départements compte la France (métropole et outre-mer) ?", a: 101, unit: "départements" },
  { theme: "Géographie", q: "Quelle est la longueur de la Seine ?", a: 777, unit: "km" },
  { theme: "Géographie", q: "Quelle est la hauteur de la tour Eiffel, antennes comprises ?", a: 330, unit: "mètres" },
  { theme: "Géographie", q: "Quelle est la hauteur de la Burj Khalifa à Dubaï, plus haute tour du monde ?", a: 828, unit: "mètres" },
  { theme: "Géographie", q: "Quelle est l'altitude du mont Blanc ?", a: 4805, unit: "mètres", info: "Mesure de 2021 : 4 805,59 m (elle varie avec la neige)." },
  { theme: "Géographie", q: "Quelle est la profondeur maximale de la fosse des Mariannes ?", a: 10994, unit: "mètres", info: "Environ 11 km sous la surface de l'océan Pacifique." },
  { theme: "Géographie", q: "Combien de pays le Danube traverse-t-il ?", a: 10, unit: "pays" },
  // Sciences
  { theme: "Sciences", q: "Combien d'os compte le squelette d'un adulte ?", a: 206, unit: "os" },
  { theme: "Sciences", q: "Combien de dents a un adulte (dents de sagesse comprises) ?", a: 32, unit: "dents" },
  { theme: "Sciences", q: "Combien de chromosomes possède une cellule humaine ?", a: 46, unit: "chromosomes" },
  { theme: "Sciences", q: "Quelle est la distance moyenne entre la Terre et la Lune ?", a: 384400, unit: "km" },
  { theme: "Sciences", q: "Quelle est la vitesse de la lumière ?", a: 299792, unit: "km par seconde" },
  { theme: "Sciences", q: "À combien de degrés Fahrenheit l'eau bout-elle ?", a: 212, unit: "°F" },
  { theme: "Sciences", q: "Combien y a-t-il de secondes dans une journée ?", a: 86400, unit: "secondes" },
  // Culture & divertissement
  { theme: "Culture", q: "Combien de touches compte un piano classique ?", a: 88, unit: "touches" },
  { theme: "Culture", q: "En quelle année est sorti le premier film Star Wars ?", a: 1977, unit: "" },
  { theme: "Culture", q: "Combien de temps dure le film Titanic de James Cameron ?", a: 194, unit: "minutes" },
  { theme: "Culture", q: "En quelle année est sorti le premier livre Harry Potter (en anglais) ?", a: 1997, unit: "" },
  { theme: "Culture", q: "Combien d'épisodes compte la série Friends ?", a: 236, unit: "épisodes" },
  { theme: "Culture", q: "En quelle année a été diffusé le tout premier épisode des Simpson (série) ?", a: 1989, unit: "" },
  { theme: "Culture", q: "En quelle année est né Johnny Hallyday ?", a: 1943, unit: "" },
  { theme: "Culture", q: "Combien de cartes compte un jeu de tarot ?", a: 78, unit: "cartes" },
  { theme: "Culture", q: "Combien d'étoiles y a-t-il sur le drapeau des États-Unis ?", a: 50, unit: "étoiles" },
  // Technologie
  { theme: "Technologie", q: "En quelle année Google a-t-il été fondé ?", a: 1998, unit: "" },
  { theme: "Technologie", q: "En quelle année le premier iPhone est-il sorti ?", a: 2007, unit: "" },
  { theme: "Technologie", q: "En quelle année Facebook a-t-il été lancé ?", a: 2004, unit: "" },
  { theme: "Technologie", q: "En quelle année la première PlayStation est-elle sortie au Japon ?", a: 1994, unit: "" },
  // Sport
  { theme: "Sport", q: "En quelle année a eu lieu la première Coupe du monde de football ?", a: 1930, unit: "" },
  { theme: "Sport", q: "En quelle année a eu lieu le premier Tour de France ?", a: 1903, unit: "" },
  { theme: "Sport", q: "Combien de buts Just Fontaine a-t-il marqués lors de la Coupe du monde 1958 (record toujours d'actualité) ?", a: 13, unit: "buts" },
  { theme: "Sport", q: "Quelle est la distance exacte d'un marathon ?", a: 42.195, unit: "km" },
  { theme: "Sport", q: "Combien de fois la France a-t-elle gagné la Coupe du monde de football masculine ?", a: 2, unit: "fois", info: "En 1998 et en 2018." },
];
