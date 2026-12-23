// 1) Paste your Firebase web config here (Firebase console > Project settings > Your apps > Web app).
export const firebaseConfig = {
  apiKey: "AIzaSyB5L8Se8TUl8QF8OUffoISroyMuy5t8G9w",
  authDomain: "study-clash-33a97.firebaseapp.com",
  projectId: "study-clash-33a97",
  storageBucket: "study-clash-33a97.firebasestorage.app",
  messagingSenderId: "866136823375",
  appId: "1:866136823375:web:7c5860763d621271143c3a"
};

// 2) Everyone signs in with a username. Behind the scenes the app adds this ending, so "jonathan" is
//    jonathan@studyclash.invalid. Nobody can own an address ending in .invalid, so no email is ever sent.
//    If you change it, change it in firestore.rules (hasOurLogin) and tools/reset-password.mjs too.
export const LOGIN_DOMAIN = "studyclash.invalid";

export const APP_NAME = "Study Clash";
