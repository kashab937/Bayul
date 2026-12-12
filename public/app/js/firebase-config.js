import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyCXPPpd8HBWTRELJSOgBDYXGglFrKz5kHE",
  authDomain: "bayul-marketplace.firebaseapp.com",
  projectId: "bayul-marketplace",
  storageBucket: "bayul-marketplace.firebasestorage.app",
  messagingSenderId: "81513760527",
  appId: "1:81513760527:web:de466f0b2ad2118f0ca07a",
  measurementId: "G-N1K22E5K4L"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
