import { auth } from "../firebase-config.js";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

// Lista de apps del Hub (cuando creemos una nueva, añadimos 1 línea aquí)
const APPS = [
  { name: "Pipo", desc: "Paseos y comidas", icon: "🐶", url: "/pipo/" }
];

const loaderView = document.getElementById("loader-view");
const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");
const loginError = document.getElementById("login-error");
const userGreeting = document.getElementById("user-greeting");
const hubGrid = document.getElementById("hub-grid");

document.getElementById("btn-login").addEventListener("click", async () => {
  loginError.classList.add("hidden");
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    loginError.textContent = "Error al iniciar sesión: " + err.message;
    loginError.classList.remove("hidden");
  }
});

document.getElementById("btn-logout").addEventListener("click", () => signOut(auth));

function renderHub() {
  hubGrid.innerHTML = APPS.map(
    (app) => `
      <a href="${app.url}" class="rounded-3xl p-5 bg-slate-900 border border-slate-800 hover:border-slate-700 active:scale-95 transition flex flex-col justify-between min-h-[130px] shadow-lg">
        <span class="text-3xl">${app.icon}</span>
        <div class="mt-4">
          <div class="font-bold text-base text-slate-100">${app.name}</div>
          <div class="text-xs text-slate-400 mt-0.5">${app.desc}</div>
        </div>
      </a>
    `
  ).join("");
}

onAuthStateChanged(auth, (user) => {
  loaderView.classList.add("hidden");
  if (user) {
    const firstName = (user.displayName || user.email || "").split(" ")[0];
    userGreeting.textContent = `Hola, ${firstName}`;
    renderHub();
    loginView.classList.add("hidden");
    appView.classList.remove("hidden");
  } else {
    appView.classList.add("hidden");
    loginView.classList.remove("hidden");
  }
});
