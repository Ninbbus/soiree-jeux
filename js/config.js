// =====================================================================
//  CONFIGURATION FIREBASE
//  Colle ici la config de ton projet Firebase (voir README, étape 2).
//  Tant que c'est null, le site tourne en « mode local » : tout se passe
//  dans les onglets d'un même navigateur, idéal pour tester sur ton PC.
// =====================================================================

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDRfYOg3u8ViDoLw8cxfazu0GB9BQRYOsI",
  authDomain: "soiree-jeu-d91f4.firebaseapp.com",
  databaseURL: "https://soiree-jeu-d91f4-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "soiree-jeu-d91f4",
  storageBucket: "soiree-jeu-d91f4.firebasestorage.app",
  messagingSenderId: "63607613522",
  appId: "1:63607613522:web:81420c9748fd5b6fc2178b"
};

/* Exemple, une fois ton projet créé :
export const FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "soiree-jeux-xxxx.firebaseapp.com",
  databaseURL: "https://soiree-jeux-xxxx-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "soiree-jeux-xxxx",
  storageBucket: "soiree-jeux-xxxx.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:xxxxxxxx"
};
*/

// Ajoute ?local=1 à l'adresse pour forcer le mode local même avec Firebase configuré.
export const FORCE_LOCAL = new URLSearchParams(location.search).has("local");
