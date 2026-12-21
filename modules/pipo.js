import {
  doc,
  onSnapshot,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatTime(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function getElapsed(ts) {
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return { h, m, text: h > 0 ? `${h}h ${m}m` : `${m}m` };
}

export function mountPipo(container, { db, user }) {
  const ref = doc(db, "hub", "pipo");
  const userName = (user.displayName || user.email || "Usuario").split(" ")[0];
  let state = {};

  container.innerHTML = `
    <div class="space-y-4 w-full">
      <!-- Tarjeta Paseos -->
      <section id="walk-card" class="rounded-3xl p-6 bg-slate-900 border border-slate-800 transition-colors duration-300 shadow-xl">
        <div class="flex items-center justify-between text-xs uppercase tracking-wider opacity-80 mb-2">
          <span>Último paseo</span>
          <span id="walk-count">Hoy: 0 paseos</span>
        </div>

        <div id="walk-elapsed" class="text-5xl font-extrabold tracking-tight my-3">Sin datos</div>
        <p id="walk-meta" class="text-sm opacity-80 mb-6">Pulsa abajo para registrar el primer paseo</p>

        <button id="btn-walk" class="w-full py-4 rounded-2xl bg-white text-slate-950 font-bold text-lg shadow-md active:scale-95 transition">
          + Registrar paseo ahora
        </button>

        <div class="mt-3 text-center">
          <button id="btn-undo-walk" class="hidden text-xs underline opacity-70 hover:opacity-100 py-1 px-2">
            Deshacer último paseo
          </button>
        </div>
      </section>

      <!-- Bloque Comidas -->
      <section class="grid grid-cols-2 gap-3">
        <button id="btn-desayuno" class="rounded-3xl p-5 text-left border transition active:scale-95 flex flex-col justify-between min-h-[120px] bg-slate-900 border-slate-800">
          <div class="flex items-center justify-between w-full">
            <span class="text-2xl">🥣</span>
            <span id="desayuno-badge" class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">Pendiente</span>
          </div>
          <div>
            <div class="font-bold text-lg">Desayuno</div>
            <div id="desayuno-meta" class="text-xs text-slate-400 mt-0.5">Toca para marcar</div>
          </div>
        </button>

        <button id="btn-cena" class="rounded-3xl p-5 text-left border transition active:scale-95 flex flex-col justify-between min-h-[120px] bg-slate-900 border-slate-800">
          <div class="flex items-center justify-between w-full">
            <span class="text-2xl">🌙</span>
            <span id="cena-badge" class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">Pendiente</span>
          </div>
          <div>
            <div class="font-bold text-lg">Cena</div>
            <div id="cena-meta" class="text-xs text-slate-400 mt-0.5">Toca para marcar</div>
          </div>
        </button>
      </section>

      <p id="pipo-error" class="hidden text-center text-xs text-rose-400 bg-rose-950/50 border border-rose-900 rounded-xl p-3"></p>
    </div>
  `;

  const walkCard = container.querySelector("#walk-card");
  const walkElapsed = container.querySelector("#walk-elapsed");
  const walkCount = container.querySelector("#walk-count");
  const walkMeta = container.querySelector("#walk-meta");
  const btnWalk = container.querySelector("#btn-walk");
  const btnUndoWalk = container.querySelector("#btn-undo-walk");
  const btnDesayuno = container.querySelector("#btn-desayuno");
  const btnCena = container.querySelector("#btn-cena");
  const errorBox = container.querySelector("#pipo-error");

  function getNormalizedMeals() {
    const today = getTodayStr();
    if (state.comidasFecha !== today) {
      return { desayuno: null, cena: null };
    }
    return { desayuno: state.desayuno || null, cena: state.cena || null };
  }

  function getNormalizedWalksToday() {
    const today = getTodayStr();
    return state.paseosFecha === today && Array.isArray(state.paseosHoy)
      ? state.paseosHoy
      : [];
  }

  function renderMealButton(btn, key, mealData) {
    const badge = container.querySelector(`#${key}-badge`);
    const meta = container.querySelector(`#${key}-meta`);

    if (mealData) {
      btn.className = "rounded-3xl p-5 text-left border transition active:scale-95 flex flex-col justify-between min-h-[120px] bg-emerald-950/70 border-emerald-500/50 text-emerald-50";
      badge.className = "text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300";
      badge.textContent = "Hecho ✓";
      meta.className = "text-xs text-emerald-200/80 mt-0.5";
      meta.textContent = `${mealData.por} · ${mealData.hora}`;
    } else {
      btn.className = "rounded-3xl p-5 text-left border transition active:scale-95 flex flex-col justify-between min-h-[120px] bg-slate-900 border-slate-800 text-slate-100";
      badge.className = "text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400";
      badge.textContent = "Pendiente";
      meta.className = "text-xs text-slate-400 mt-0.5";
      meta.textContent = "Toca para marcar";
    }
  }

  function render() {
    const walksToday = getNormalizedWalksToday();
    walkCount.textContent = `Hoy: ${walksToday.length} ${walksToday.length === 1 ? "paseo" : "paseos"}`;

    const last = state.ultimoPaseo;
    if (last && last.ts) {
      const { h, text } = getElapsed(last.ts);
      walkElapsed.textContent = `Hace ${text}`;
      walkMeta.textContent = `Último: ${last.por} a las ${formatTime(last.ts)}`;

      if (h < 4) {
        walkCard.className = "rounded-3xl p-6 bg-emerald-950/80 border border-emerald-500/40 text-emerald-50 transition-colors duration-300 shadow-xl";
      } else if (h < 7) {
        walkCard.className = "rounded-3xl p-6 bg-amber-950/80 border border-amber-500/50 text-amber-50 transition-colors duration-300 shadow-xl";
      } else {
        walkCard.className = "rounded-3xl p-6 bg-rose-950/80 border border-rose-500/60 text-rose-50 transition-colors duration-300 shadow-xl";
      }

      btnUndoWalk.classList.toggle("hidden", walksToday.length === 0);
    } else {
      walkElapsed.textContent = "Sin datos";
      walkMeta.textContent = "Pulsa abajo para registrar el primer paseo";
      walkCard.className = "rounded-3xl p-6 bg-slate-900 border border-slate-800 text-slate-100 transition-colors duration-300 shadow-xl";
      btnUndoWalk.classList.add("hidden");
    }

    const meals = getNormalizedMeals();
    renderMealButton(btnDesayuno, "desayuno", meals.desayuno);
    renderMealButton(btnCena, "cena", meals.cena);
  }

  async function savePatch(patch) {
    errorBox.classList.add("hidden");
    try {
      await setDoc(ref, patch, { merge: true });
    } catch (err) {
      errorBox.textContent = "No se pudo guardar: " + err.message;
      errorBox.classList.remove("hidden");
    }
  }

  btnWalk.addEventListener("click", () => {
    const now = Date.now();
    const today = getTodayStr();
    const walksToday = getNormalizedWalksToday();
    const entry = { ts: now, por: userName };

    savePatch({
      ultimoPaseoAnterior: state.ultimoPaseo || null,
      ultimoPaseo: entry,
      paseosFecha: today,
      paseosHoy: [...walksToday, entry]
    });
  });

  btnUndoWalk.addEventListener("click", () => {
    const walksToday = getNormalizedWalksToday();
    if (walksToday.length === 0) return;
    if (!confirm("¿Deshacer el último paseo registrado?")) return;

    const updated = walksToday.slice(0, -1);
    const restoredLast = updated.length > 0
      ? updated[updated.length - 1]
      : (state.ultimoPaseoAnterior || null);

    savePatch({
      ultimoPaseo: restoredLast,
      paseosFecha: getTodayStr(),
      paseosHoy: updated
    });
  });

  function toggleMeal(key, label) {
    const today = getTodayStr();
    const meals = getNormalizedMeals();

    if (meals[key]) {
      if (!confirm(`¿Desmarcar ${label}?`)) return;
      savePatch({
        comidasFecha: today,
        desayuno: key === "desayuno" ? null : meals.desayuno,
        cena: key === "cena" ? null : meals.cena
      });
    } else {
      const entry = { por: userName, hora: formatTime(Date.now()) };
      savePatch({
        comidasFecha: today,
        desayuno: key === "desayuno" ? entry : meals.desayuno,
        cena: key === "cena" ? entry : meals.cena
      });
    }
  }

  btnDesayuno.addEventListener("click", () => toggleMeal("desayuno", "Desayuno"));
  btnCena.addEventListener("click", () => toggleMeal("cena", "Cena"));

  const unsub = onSnapshot(
    ref,
    (snap) => {
      state = snap.exists() ? snap.data() : {};
      render();
    },
    (err) => {
      errorBox.textContent = err.code === "permission-denied"
        ? `Tu correo (${user.email}) no está autorizado en las reglas de Firestore.`
        : "Error de conexión: " + err.message;
      errorBox.classList.remove("hidden");
    }
  );

  // Actualiza el reloj "Hace Xh Ym" cada 30 segundos sin gastar lecturas de BD
  const timer = setInterval(render, 30000);

  return () => {
    unsub();
    clearInterval(timer);
  };
}