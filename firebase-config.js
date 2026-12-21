import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAjz-QO-LC8WDNlVdDnK9HhUwvfBuanAx0",
  authDomain: "hub-familiar-b034a.firebaseapp.com",
  projectId: "hub-familiar-b034a",
  storageBucket: "hub-familiar-b034a.firebasestorage.app",
  messagingSenderId: "933527916627",
  appId: "1:933527916627:web:f761bdf4ef58adfc4fb6a6"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);