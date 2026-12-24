// Kost: the week as a strip, one day's food, and the menu (breakfast and two lunches) when you want to change it.
import * as plan from "../plan.js";
import * as meals from "../meals.js";
import * as dishes from "../dishes.js";
import * as mealplan from "../mealplan.js";
import { todayIso, storageErrorHtml } from "./training.js";
import * as mealui from "./mealui.js";
import { dishGroups, openPicker } from "./picker.js";
import { esc } from "../html.js";

export const title = "Kost";

// A dot on the days you logged something else; nothing is ever marked as failed.
const isLogged = (day) => day.meals.some(meals.isLogged) || meals.snacksOf(day).length > 0;

function chipsHtml(week, todayIdx, shown) {
  return `<div class="chips day-chips">${week.days.map((day, d) => {
    const isToday = d === todayIdx, logged = isLogged(day);
    return `<button type="button" class="chip ${isToday ? "st-today is-today" : "st-later"}" data-act="goto" data-day="${d}" aria-pressed="${d === shown}"
      aria-label="${plan.DAYS[d]}${isToday ? ", idag" : ""}${logged ? ", har avvikelser" : ""}"><span class="chip-day">${plan.SHORT_DAYS[d]}</span><span class="chip-sym" aria-hidden="true">${logged ? "•" : isToday ? "Idag" : "&nbsp;"}</span></button>`;
  }).join("")}</div>`;
}

const MENU = [["frukost", "Frukost"], ["lunch-0", "Lunch mån–tors"], ["lunch-1", "Lunch fre–sön"]];
const menuId = (key) => (key === "frukost" ? meals.breakfastId() : meals.lunchIds()[+key.slice(-1)]);

function menuHtml() {
  return `<section class="card">
    <h2><span class="dot" style="background: var(--c-midja)"></span>Din meny</h2>
    ${MENU.map(([key, label]) => `<div class="plan-row"><span class="pick-label">${label}</span>
      <button type="button" class="plan-dish-button" data-act="menu-pick" data-key="${key}" aria-haspopup="dialog">
        <span>${esc(meals.dishOf(menuId(key)).name)}</span><span class="plan-dish-action" aria-hidden="true">Byt ›</span></button></div>`).join("")}
    <div class="plan-row"><span class="pick-label">Middag</span><span class="plan-fixed">Familjens middag</span></div>
    <p class="note">Gäller varje vecka tills du byter. Vill du ha något annat en enda dag, byt rätt på den dagen.</p>
    <div class="btn-row">
      <a class="btn-secondary" href="#/ratter">Alla rätter</a>
      <button class="btn-primary" type="button" data-act="menu-close">Klar</button>
    </div>
    ${storageErrorHtml}
  </section>`;
}

export function mount(el) {
  const target = mealplan.currentTarget();
  if (!target) {
    el.innerHTML = `
      <section class="card">
        <h2><span class="dot" style="background: var(--c-midja)"></span>Kost</h2>
        <p class="empty">Inget kostschema än.</p>
        <p class="empty">Fyll i din profil så räknar appen ut veckans måltider.</p>
        <a class="btn-secondary" href="#/profil">Till profilen</a>
      </section>`;
    return;
  }

  const root = document.createElement("div");
  root.className = "view";
  el.append(root);

  const today = todayIso();
  const start = mealplan.weekStart(today);
  const todayIdx = plan.dayIndex(start, today);
  let shown = todayIdx;
  let menuOpen = false;

  function render() {
    if (menuOpen) { root.innerHTML = menuHtml(); return; }
    const week = mealplan.weekMeals(start, target);
    root.innerHTML = `<section class="card">
        ${chipsHtml(week, todayIdx, shown)}
        <div class="btn-row">
          <a class="btn-secondary" href="#/handla">Inköpslista</a>
          <button class="btn-secondary" type="button" data-act="menu-open">Ändra menyn</button>
        </div>
        ${storageErrorHtml}
      </section>
      <section class="card">
        <h2><span class="dot" style="background: var(--c-midja)"></span>${plan.DAYS[shown]}${shown === todayIdx ? " · idag" : ""}</h2>
        ${mealui.dayHtml(week, shown, target, { isToday: shown === todayIdx })}
      </section>`;
  }

  root.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    const act = btn?.dataset.act;
    if (act === "goto") {
      shown = +btn.dataset.day;
      mealui.closePanels();
      render();
      root.querySelector(`[data-act="goto"][data-day="${shown}"]`)?.focus({ preventScroll: true });
    } else if (act === "menu-open" || act === "menu-close") {
      menuOpen = act === "menu-open";
      render();
      window.scrollTo(0, 0);
      root.querySelector(menuOpen ? '[data-act="menu-pick"]' : '[data-act="menu-open"]')?.focus({ preventScroll: true });
    } else if (act === "menu-pick") {
      const { key } = btn.dataset;
      const slot = key === "frukost" ? "frukost" : "lunch";
      openPicker({
        title: "Byt rätt", note: MENU.find(([k]) => k === key)[1], current: menuId(key), groups: dishGroups(meals.DISHES[slot]),
        save: (id) => {
          mealplan.tick();
          const from = { start, from: todayIdx };
          if (!(slot === "frukost" ? dishes.setBreakfast(id, from) : dishes.setLunch(+key.slice(-1), id, from))) return null;
          return () => { render(); root.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true }); };
        },
      });
    }
  });

  mealui.bindMeals(root, { start, target, rerender: render, failed: () => root.querySelector(".storage-error")?.removeAttribute("hidden") });
  render();
}
