# Soirée jeux : mini-jeux sur téléphone avec classement en direct

- **`host.html`** : l'écran projecteur (QR code, questions, classement) et ton pilotage d'animateur.
- **`index.html`** : la page des joueurs. Ils scannent le QR, tapent un pseudo et jouent. Pas de compte.
- **`js/content.js`** : **le seul fichier à modifier** pour changer les jeux et les questions.

---

## 1. Tester tout de suite sur ton PC (sans Firebase)

Tant que `js/config.js` contient `FIREBASE_CONFIG = null`, le site tourne en **mode local** : l'écran et les « joueurs » sont des onglets du même navigateur.

1. Dans le dossier du projet, lance un petit serveur :
   `python -m http.server 8000` (ou l'extension « Live Server » de VS Code).
2. Ouvre `http://localhost:8000/host.html`.
3. Clique sur **+ Joueur test** autant de fois que tu veux de joueurs (un onglet par joueur).
4. Reviens sur l'onglet écran et appuie sur **Espace** pour avancer.

> Ouvrir les fichiers en double-cliquant dessus ne fonctionne pas : il faut passer par un serveur.

## 2. Créer Firebase (gratuit, environ 10 minutes)

1. Va sur <https://console.firebase.google.com> et connecte-toi avec un compte Google.
2. **Ajouter un projet** : nomme-le par exemple `soiree-jeux`. Tu peux désactiver Google Analytics.
3. Menu **Build > Authentication > Commencer**, onglet **Sign-in method** : active **Anonyme**.
   (Ça reste invisible pour les joueurs, ça sert juste à protéger la base.)
4. Menu **Build > Realtime Database > Créer une base de données** :
   - emplacement : **Belgique (europe-west1)** ;
   - mode : **verrouillé**.
5. Dans la base, onglet **Règles** : remplace tout par le contenu de `database.rules.json`, puis **Publier**.
6. Roue dentée **Paramètres du projet**, section « Vos applications », icône **`</>`** (Web) :
   - donne un nom ;
   - ne coche pas Hosting ;
   - copie l'objet `firebaseConfig` affiché.
7. Colle-le dans `js/config.js` à la place de `null`. Vérifie que la ligne `databaseURL` est présente ; sinon, copie l'URL affichée en haut de la page Realtime Database.

## 3. Mettre en ligne sur GitHub Pages

1. Crée un dépôt, par exemple `soiree-jeux`, et mets-y **tout le contenu du dossier**.
2. **Settings > Pages** : choisis *Deploy from a branch*, branche `main`, dossier `/ (root)`.
3. Après une ou deux minutes, le site est sur `https://TON-PSEUDO.github.io/soiree-jeux/host.html`.
4. Dans Firebase, **Authentication > Settings > Domaines autorisés** : ajoute `TON-PSEUDO.github.io`.

Le badge en haut de l'écran indique **en ligne** quand Firebase est actif, et **mode local** sinon.

## 4. Le soir J

1. Branche le projecteur et ouvre `host.html`. Appuie sur **F** pour le plein écran.
2. Les joueurs scannent le QR. Pour retirer un joueur, clique sur son nom dans la liste.
3. Les commandes :
   - **Espace** : étape suivante ;
   - **H** : masquer la barre de pilotage ;
   - **Passer ce jeu** : saute la fin du jeu en cours.
4. Les réponses se révèlent toutes seules quand le temps est écoulé ou que tout le monde a répondu.
5. Si un joueur recharge sa page, il revient automatiquement dans la partie avec son score.
6. Si tu recharges l'écran, la partie reprend où elle en était.

Les extraits Spotify se jouent sur le projecteur (bouton lecture dans la carte). Si ton PC est connecté à Spotify, c'est le morceau complet ; sinon, un extrait de 30 secondes.

## 5. Modifier le contenu (`js/content.js`)

Chaque bloc de la liste `PLAYLIST` est un jeu. Ils s'enchaînent dans l'ordre. Pour un « plus ou moins » :

```js
{
  type: "plusoumoins",
  title: "Le plus écouté",
  prompt: "Lequel est le plus écouté sur Spotify ?",
  metric: "Nombre total d'écoutes",
  duration: 15,                // secondes par question
  pairs: [
    { a: { label: "Titre", sub: "Artiste", value: 54448412, spotify: "track/ID" },
      b: { label: "Titre", sub: "Artiste", value: 39810902, spotify: "track/ID" } },
  ],
},
```

L'ordre des paires et la position gauche/droite sont tirés au hasard à chaque partie.

### « Le hit de l'année »

Le catalogue `ANNEES` liste, pour chaque année, 3 à 6 chansons sorties cette année-là avec leur nombre d'écoutes. Le jeu en tire 4 au hasard par année, et la plus écoutée est la bonne réponse. Dans la `PLAYLIST`, tu choisis les années jouées :

```js
{ type: "hitannee", title: "Le hit des années 80", decennie: 1980, duration: 20 }
{ type: "hitannee", title: "Spécial 1998", annee: 1998 }
{ type: "hitannee", title: "Pot-pourri", annees: [1985, 1999, 2012], ordre: "hasard" }
```

Les années défilent dans l'ordre chronologique, sauf avec `ordre: "hasard"`. Avec une décennie, seules les années présentes dans le catalogue sont jouées.

**Points** : 500 pour une bonne réponse, plus jusqu'à 500 de bonus selon la vitesse.

## Structure du code

```
host.html / index.html     les deux pages
css/style.css              le style (projecteur + téléphone)
js/config.js               config Firebase
js/content.js              jeux et questions
js/store.js                couche de données (Firebase ou local)
js/host.js                 écran + enchaînement des phases
js/player.js               téléphone
js/games/plusoumoins.js    un mini-jeu = un fichier
js/games/index.js          registre des mini-jeux
```

Chaque mini-jeu fournit :
- `buildRounds` : prépare les questions ;
- `score` : calcule les points ;
- `host.question` / `host.reveal` : l'affichage sur le projecteur ;
- `player.question` : l'affichage sur le téléphone.

Le moteur gère tout le reste : phases, chrono, classement, reconnexions.
