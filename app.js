import { auth, db } from "./firebase-config.js";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { mountPipo } from "./modules/pipo.js";

// Registro de módulos del Hub (añadir aquí los futuros)
const MODULES = {
  pipo: { label: "🐶 Pipo", mount: mountPipo }
};

const DEFAULT_MODULE = "pipo";

const loaderView = document.getElementById("loader-view");
const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");
const loginError = document.getElementById("login-error");
const moduleNav = document.getElementById("module-nav");
const moduleContainer = document.getElementById("module-container");

let currentUser = null;
let currentCleanup = null;

document.getElementById("btn-login").addEventListener("click", async () => {
  loginError.classList.add("hidden");
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  } catch (err) {
    loginError.textContent = "Error al iniciar sesión: " + err.message;
    loginError.classList.remove("hidden");
  }
});

document.getElementById("btn-logout").addEventListener("click", () => signOut(auth));

function getActiveModuleKey() {
  const hash = window.location.hash.replace("#", "").toLowerCase();
  return MODULES[hash] ? hash : DEFAULT_MODULE;
}

function renderNav(activeKey) {
  moduleNav.innerHTML = Object.entries(MODULES)
    .map(([key, mod]) => {
      const active = key === activeKey;
      const cls = active
        ? "bg-slate-100 text-slate-950 font-semibold"
        : "bg-slate-900 text-slate-400 border border-slate-800";
      return `<a href="#${key}" class="px-3.5 py-1.5 rounded-full text-sm transition shrink-0 ${cls}">${mod.label}</a>`;
    })
    .join("");
}

function loadCurrentModule() {
  if (!currentUser) return;
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }
  const key = getActiveModuleKey();
  renderNav(key);
  currentCleanup = MODULES[key].mount(moduleContainer, { db, user: currentUser });
}

window.addEventListener("hashchange", loadCurrentModule);

onAuthStateChanged(auth, (user) => {
  loaderView.classList.add("hidden");
  currentUser = user;

  if (user) {
    loginView.classList.add("hidden");
    appView.classList.remove("hidden");
    loadCurrentModule();
  } else {
    if (currentCleanup) {
      currentCleanup();
      currentCleanup = null;
    }
    appView.classList.add("hidden");
    loginView.classList.remove("hidden");
  }
});