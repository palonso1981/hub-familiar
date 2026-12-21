import {
  doc,
  onSnapshot,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const HISTORY_HOURS = 36;
const RING_MAX_HOURS = 8;
const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function getTodayStr(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatTime(ts) {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatDayTime(ts) {
  const d = new Date(ts);
  const today = getTodayStr();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getTodayStr(yesterdayDate);
  const dayStr = getTodayStr(d);

  const prefix = dayStr === today ? "Hoy" : dayStr === yesterday ? "Ayer" : `${d.getDate()}/${d.getMonth() + 1}`;
  return `${prefix} · ${formatTime(ts)}`;
}

function getElapsed(ts) {
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return { diffMin, h, m, text: h > 0 ? `${h}h ${m}m` : `${m}m` };
}

function parsePastTimeToTs(timeStr) {
  const [hh, mm] = timeStr.split(":").map(Number);
  const d = new Date();
  d.setHours(hh, mm, 0, 0);
  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
  return d.getTime();
}

export function mountPipo(container, { db, user }) {
  const ref = doc(db, "hub", "pipo");
  const userName = (user.displayName || user.email || "Usuario").split(" ")[0];
  let state = {};
  let editingMealKey = null;

  container.innerHTML = `
    <div class="space-y-4 w-full pb-6">
      <!-- Tarjeta Paseos con Anillo Visual -->
      <section id="walk-card" class="rounded-3xl p-5 bg-slate-900 border border-slate-800 transition-colors duration-300 shadow-xl">
        <div class="flex items-center justify-between text-xs uppercase tracking-wider opacity-80 mb-3">
          <span id="walk-status" class="font-semibold">Sin registros</span>
          <span id="walk-count">Hoy: 0 paseos</span>
        </div>

        <div class="flex items-center gap-5 my-2">
          <!-- Anillo SVG -->
          <div class="relative w-32 h-32 shrink-0 flex items-center justify-center">
            <svg class="w-full h-full -rotate-90" viewBox="0 0 128 128">
              <circle cx="64" cy="64" r="${RING_RADIUS}" fill="none" stroke="currentColor" stroke-width="10" class="opacity-15" />
              <circle id="walk-ring" cx="64" cy="64" r="${RING_RADIUS}" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round"
                stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${RING_CIRCUMFERENCE}" class="transition-all duration-500 text-emerald-400" />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span class="text-[10px] uppercase tracking-widest opacity-65">Sin bajar</span>
              <span id="walk-elapsed" class="text-2xl font-extrabold tracking-tight leading-tight">--</span>
            </div>
          </div>

          <!-- Info + Botón rápido -->
          <div class="flex-1 space-y-3">
            <p id="walk-meta" class="text-xs opacity-80 leading-relaxed">Pulsa para registrar el primer paseo</p>
            <button id="btn-walk" class="w-full py-3.5 px-4 rounded-2xl bg-white text-slate-950 font-bold text-sm shadow-md active:scale-95 transition">
              + Paseo ahora
            </button>
          </div>
        </div>

        <div class="mt-3 flex items-center justify-center gap-4">
          <button id="btn-past-toggle" class="text-xs underline opacity-80 hover:opacity-100 py-1 px-2">
            + Paseo anterior
          </button>
          <button id="btn-undo-walk" class="hidden text-xs underline opacity-70 hover:opacity-100 py-1 px-2">
            Deshacer último
          </button>
        </div>

        <!-- Panel paseo pasado -->
        <div id="past-walk-panel" class="hidden mt-3 pt-3 border-t border-white/10 space-y-2.5">
          <div class="grid grid-cols-3 gap-2">
            <button data-mins="30" class="btn-quick-past py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold active:scale-95 transition">Hace 30m</button>
            <button data-mins="60" class="btn-quick-past py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold active:scale-95 transition">Hace 1h</button>
            <button data-mins="120" class="btn-quick-past py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold active:scale-95 transition">Hace 2h</button>
          </div>
          <div class="flex gap-2">
            <input id="past-walk-time" type="time" class="flex-1 rounded-xl bg-slate-950/60 border border-white/15 px-3 py-2 text-sm text-white" />
            <button id="btn-past-save" class="px-4 py-2 rounded-xl bg-white text-slate-950 font-bold text-sm active:scale-95 transition">Guardar</button>
          </div>
        </div>
      </section>

      <!-- Bloque Comidas -->
      <section class="space-y-3">
        <div class="grid grid-cols-2 gap-3">
          <div id="card-desayuno" class="rounded-3xl p-4 border transition flex flex-col justify-between min-h-[118px] bg-slate-900 border-slate-800 relative">
            <button id="btn-desayuno" class="text-left w-full flex-1 flex flex-col justify-between active:scale-95 transition">
              <div class="flex items-center justify-between w-full">
                <span class="text-2xl">🥣</span>
                <span id="desayuno-badge" class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">Pendiente</span>
              </div>
              <div class="mt-3 pr-7">
                <div class="font-bold text-base">Desayuno</div>
                <div id="desayuno-meta" class="text-xs text-slate-400 mt-0.5">Toca para marcar</div>
              </div>
            </button>
            <button id="btn-desayuno-time" title="Otra hora" class="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs active:scale-90 transition">
              🕒
            </button>
          </div>

          <div id="card-cena" class="rounded-3xl p-4 border transition flex flex-col justify-between min-h-[118px] bg-slate-900 border-slate-800 relative">
            <button id="btn-cena" class="text-left w-full flex-1 flex flex-col justify-between active:scale-95 transition">
              <div class="flex items-center justify-between w-full">
                <span class="text-2xl">🌙</span>
                <span id="cena-badge" class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">Pendiente</span>
              </div>
              <div class="mt-3 pr-7">
                <div class="font-bold text-base">Cena</div>
                <div id="cena-meta" class="text-xs text-slate-400 mt-0.5">Toca para marcar</div>
              </div>
            </button>
            <button id="btn-cena-time" title="Otra hora" class="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs active:scale-90 transition">
              🕒
            </button>
          </div>
        </div>

        <!-- Panel comida a pasado -->
        <div id="past-meal-panel" class="hidden rounded-2xl p-4 bg-slate-900 border border-slate-700 space-y-2.5">
          <div class="flex items-center justify-between">
            <span id="past-meal-title" class="text-xs font-semibold text-slate-300">Hora de comida</span>
            <button id="btn-past-meal-cancel" class="text-xs text-slate-400 hover:text-white">Cancelar</button>
          </div>
          <div class="flex gap-2">
            <input id="past-meal-time" type="time" class="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white" />
            <button id="btn-past-meal-save" class="px-4 py-2 rounded-xl bg-emerald-400 text-slate-950 font-bold text-sm active:scale-95 transition">Guardar</button>
          </div>
        </div>
      </section>

      <!-- Historial últimas 36h -->
      <section class="rounded-3xl p-4 bg-slate-900/70 border border-slate-800/80">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-400">Últimas 36 horas</h2>
          <span id="history-count" class="text-xs text-slate-500">0 eventos</span>
        </div>
        <ul id="history-list" class="space-y-2 text-sm"></ul>
      </section>

      <p id="pipo-error" class="hidden text-center text-xs text-rose-400 bg-rose-950/50 border border-rose-900 rounded-xl p-3"></p>
    </div>
  `;

  const walkCard = container.querySelector("#walk-card");
  const walkStatus = container.querySelector("#walk-status");
  const walkRing = container.querySelector("#walk-ring");
  const walkElapsed = container.querySelector("#walk-elapsed");
  const walkCount = container.querySelector("#walk-count");
  const walkMeta = container.querySelector("#walk-meta");
  const btnWalk = container.querySelector("#btn-walk");
  const btnPastToggle = container.querySelector("#btn-past-toggle");
  const pastPanel = container.querySelector("#past-walk-panel");
  const pastTimeInput = container.querySelector("#past-walk-time");
  const btnPastSave = container.querySelector("#btn-past-save");
  const btnUndoWalk = container.querySelector("#btn-undo-walk");

  const cardDesayuno = container.querySelector("#card-desayuno");
  const cardCena = container.querySelector("#card-cena");
  const btnDesayuno = container.querySelector("#btn-desayuno");
  const btnCena = container.querySelector("#btn-cena");
  const btnDesayunoTime = container.querySelector("#btn-desayuno-time");
  const btnCenaTime = container.querySelector("#btn-cena-time");
  const pastMealPanel = container.querySelector("#past-meal-panel");
  const pastMealTitle = container.querySelector("#past-meal-title");
  const pastMealTime = container.querySelector("#past-meal-time");
  const btnPastMealSave = container.querySelector("#btn-past-meal-save");
  const btnPastMealCancel = container.querySelector("#btn-past-meal-cancel");

  const historyList = container.querySelector("#history-list");
  const historyCount = container.querySelector("#history-count");
  const errorBox = container.querySelector("#pipo-error");

  function getNormalizedMeals() {
    const today = getTodayStr();
    if (state.comidasFecha !== today) return { desayuno: null, cena: null };
    return { desayuno: state.desayuno || null, cena: state.cena || null };
  }

  function getNormalizedWalksToday() {
    const today = getTodayStr();
    return state.paseosFecha === today && Array.isArray(state.paseosHoy) ? state.paseosHoy : [];
  }

  function getRecentEvents() {
    const cutoff = Date.now() - HISTORY_HOURS * 3600000;
    const raw = Array.isArray(state.eventos) ? state.eventos : [];
    return raw.filter((e) => e && e.ts >= cutoff).sort((a, b) => b.ts - a.ts);
  }

  function buildUpdatedEvents(newEvent) {
    const cutoff = Date.now() - HISTORY_HOURS * 3600000;
    const base = (Array.isArray(state.eventos) ? state.eventos : []).filter((e) => e && e.ts >= cutoff);
    return [...base, newEvent].sort((a, b) => b.ts - a.ts);
  }

  function renderMealCard(card, key, mealData) {
    const badge = container.querySelector(`#${key}-badge`);
    const meta = container.querySelector(`#${key}-meta`);

    if (mealData) {
      card.className = "rounded-3xl p-4 border transition flex flex-col justify-between min-h-[118px] bg-emerald-950/70 border-emerald-500/50 text-emerald-50 relative";
      badge.className = "text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300";
      badge.textContent = "Hecho ✓";
      meta.className = "text-xs text-emerald-200/80 mt-0.5";
      meta.textContent = `${mealData.por} · ${mealData.hora}`;
    } else {
      card.className = "rounded-3xl p-4 border transition flex flex-col justify-between min-h-[118px] bg-slate-900 border-slate-800 text-slate-100 relative";
      badge.className = "text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400";
      badge.textContent = "Pendiente";
      meta.className = "text-xs text-slate-400 mt-0.5";
      meta.textContent = "Toca para marcar";
    }
  }

  function renderHistory() {
    const events = getRecentEvents();
    historyCount.textContent = `${events.length} ${events.length === 1 ? "evento" : "eventos"}`;

    if (events.length === 0) {
      historyList.innerHTML = `<li class="text-xs text-slate-500 text-center py-2">Aún no hay actividad registrada.</li>`;
      return;
    }

    const icons = { paseo: "🐾", desayuno: "🥣", cena: "🌙" };
    const labels = { paseo: "Paseo", desayuno: "Desayuno", cena: "Cena" };

    historyList.innerHTML = events
      .map(
        (ev) => `
        <li class="flex items-center justify-between py-2 px-3 rounded-2xl bg-slate-950/60 border border-slate-800/70">
          <div class="flex items-center gap-2.5">
            <span class="text-base">${icons[ev.tipo] || "•"}</span>
            <div>
              <div class="font-medium text-slate-200 leading-tight">${labels[ev.tipo] || ev.tipo}</div>
              <div class="text-[11px] text-slate-400">${ev.por}</div>
            </div>
          </div>
          <span class="text-xs font-medium text-slate-300">${formatDayTime(ev.ts)}</span>
        </li>
      `
      )
      .join("");
  }

  function render() {
    const walksToday = getNormalizedWalksToday();
    walkCount.textContent = `Hoy: ${walksToday.length} ${walksToday.length === 1 ? "paseo" : "paseos"}`;

    const last = state.ultimoPaseo;
    if (last && last.ts) {
      const { diffMin, h, text } = getElapsed(last.ts);
      walkElapsed.textContent = text;
      walkMeta.textContent = `Último: ${last.por} (${formatDayTime(last.ts)})`;

      const ratio = Math.min(1, diffMin / (RING_MAX_HOURS * 60));
      walkRing.style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - ratio);

      if (h < 4) {
        walkStatus.textContent = "🟢 Tranquilo";
        walkCard.className = "rounded-3xl p-5 bg-emerald-950/75 border border-emerald-500/40 text-emerald-50 transition-colors duration-300 shadow-xl";
        walkRing.className.baseVal = "transition-all duration-500 text-emerald-400";
      } else if (h < 7) {
        walkStatus.textContent = "🟡 Toca pronto";
        walkCard.className = "rounded-3xl p-5 bg-amber-950/75 border border-amber-500/50 text-amber-50 transition-colors duration-300 shadow-xl";
        walkRing.className.baseVal = "transition-all duration-500 text-amber-400";
      } else {
        walkStatus.textContent = "🔴 ¡Toca bajar!";
        walkCard.className = "rounded-3xl p-5 bg-rose-950/75 border border-rose-500/60 text-rose-50 transition-colors duration-300 shadow-xl";
        walkRing.className.baseVal = "transition-all duration-500 text-rose-400";
      }

      btnUndoWalk.classList.toggle("hidden", walksToday.length === 0);
    } else {
      walkStatus.textContent = "⚪ Sin registros";
      walkElapsed.textContent = "--";
      walkMeta.textContent = "Pulsa para registrar el primer paseo";
      walkRing.style.strokeDashoffset = RING_CIRCUMFERENCE;
      walkCard.className = "rounded-3xl p-5 bg-slate-900 border border-slate-800 text-slate-100 transition-colors duration-300 shadow-xl";
      btnUndoWalk.classList.add("hidden");
    }

    const meals = getNormalizedMeals();
    renderMealCard(cardDesayuno, "desayuno", meals.desayuno);
    renderMealCard(cardCena, "cena", meals.cena);
    renderHistory();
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

  function registerWalkAt(ts) {
    const today = getTodayStr();
    const walkDay = getTodayStr(new Date(ts));
    const entry = { ts, por: userName };

    let walksToday = getNormalizedWalksToday();
    if (walkDay === today) {
      walksToday = [...walksToday, entry].sort((a, b) => a.ts - b.ts);
    }

    const isNewer = !state.ultimoPaseo || ts >= state.ultimoPaseo.ts;
    savePatch({
      ultimoPaseoAnterior: isNewer ? (state.ultimoPaseo || null) : (state.ultimoPaseoAnterior || null),
      ultimoPaseo: isNewer ? entry : state.ultimoPaseo,
      paseosFecha: today,
      paseosHoy: walksToday,
      eventos: buildUpdatedEvents({ tipo: "paseo", ts, por: userName })
    });
    pastPanel.classList.add("hidden");
  }

  function saveMealAt(key, ts) {
    const today = getTodayStr();
    const mealDay = getTodayStr(new Date(ts));
    const meals = getNormalizedMeals();
    const entry = { por: userName, hora: formatTime(ts), ts };

    const patch = {
      eventos: buildUpdatedEvents({ tipo: key, ts, por: userName })
    };

    if (mealDay === today) {
      patch.comidasFecha = today;
      patch.desayuno = key === "desayuno" ? entry : meals.desayuno;
      patch.cena = key === "cena" ? entry : meals.cena;
    }

    savePatch(patch);
    pastMealPanel.classList.add("hidden");
    editingMealKey = null;
  }

  function toggleMeal(key, label) {
    const today = getTodayStr();
    const meals = getNormalizedMeals();

    if (meals[key]) {
      if (!confirm(`¿Desmarcar ${label}?`)) return;
      const filteredEvents = getRecentEvents().filter(
        (e) => !(e.tipo === key && getTodayStr(new Date(e.ts)) === today)
      );
      savePatch({
        comidasFecha: today,
        desayuno: key === "desayuno" ? null : meals.desayuno,
        cena: key === "cena" ? null : meals.cena,
        eventos: filteredEvents
      });
    } else {
      saveMealAt(key, Date.now());
    }
  }

  function openPastMeal(key, label) {
    editingMealKey = key;
    pastMealTitle.textContent = `Hora de ${label}`;
    pastMealTime.value = formatTime(Date.now());
    pastMealPanel.classList.remove("hidden");
  }

  btnWalk.addEventListener("click", () => registerWalkAt(Date.now()));

  btnPastToggle.addEventListener("click", () => {
    pastTimeInput.value = formatTime(Date.now());
    pastPanel.classList.toggle("hidden");
  });

  container.querySelectorAll(".btn-quick-past").forEach((btn) => {
    btn.addEventListener("click", () => {
      registerWalkAt(Date.now() - Number(btn.dataset.mins) * 60000);
    });
  });

  btnPastSave.addEventListener("click", () => {
    if (!pastTimeInput.value) return;
    registerWalkAt(parsePastTimeToTs(pastTimeInput.value));
  });

  btnUndoWalk.addEventListener("click", () => {
    const walksToday = getNormalizedWalksToday();
    if (walksToday.length === 0) return;
    if (!confirm("¿Deshacer el último paseo registrado?")) return;

    const removed = walksToday[walksToday.length - 1];
    const updated = walksToday.slice(0, -1);
    const restoredLast = updated.length > 0 ? updated[updated.length - 1] : (state.ultimoPaseoAnterior || null);
    const updatedEvents = getRecentEvents().filter((e) => !(e.tipo === "paseo" && e.ts === removed.ts));

    savePatch({
      ultimoPaseo: restoredLast,
      paseosFecha: getTodayStr(),
      paseosHoy: updated,
      eventos: updatedEvents
    });
  });

  btnDesayuno.addEventListener("click", () => toggleMeal("desayuno", "Desayuno"));
  btnCena.addEventListener("click", () => toggleMeal("cena", "Cena"));
  btnDesayunoTime.addEventListener("click", (e) => {
    e.stopPropagation();
    openPastMeal("desayuno", "Desayuno");
  });
  btnCenaTime.addEventListener("click", (e) => {
    e.stopPropagation();
    openPastMeal("cena", "Cena");
  });

  btnPastMealCancel.addEventListener("click", () => {
    pastMealPanel.classList.add("hidden");
    editingMealKey = null;
  });

  btnPastMealSave.addEventListener("click", () => {
    if (!editingMealKey || !pastMealTime.value) return;
    saveMealAt(editingMealKey, parsePastTimeToTs(pastMealTime.value));
  });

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

  const timer = setInterval(render, 30000);

  return () => {
    unsub();
    clearInterval(timer);
  };
}
