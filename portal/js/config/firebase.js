// File: portal/js/config/firebase.js

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.5.0/firebase-auth.js";

// Konfigurasi asli Firebase Anda
const firebaseConfig = {
  apiKey: "AIzaSyAj2zV9dMEgA2eBpSMi7Yo_a7nPjoBsL9Y",
  authDomain: "newmarkaz.firebaseapp.com",
  projectId: "newmarkaz",
  storageBucket: "newmarkaz.firebasestorage.app",
  messagingSenderId: "444411311088",
  appId: "1:444411311088:web:0b379f2747a3bec76f2335",
  measurementId: "G-EN7C1X5MZS"
};

// Inisialisasi Firebase
const app = initializeApp(firebaseConfig);

// Ekspor db dan auth agar bisa diakses oleh file JS lainnya
export const db = getFirestore(app);
export const auth = getAuth(app);

export function createIsolatedAuthApp() {
  return initializeApp(firebaseConfig, `employee-creation-${crypto.randomUUID()}`);
}