// Shared meal UI for Idag and Kost: one day's meals as rows. The plan is followed unless you say otherwise.
// "Annat" on a row opens a sheet: one tap on something you ate before, or a size (small, ordinary, big).
// Exact amounts and searching are one step further in. "+ Åt något extra" is the same sheet for snacks.
// Opening a row shows what is in the meal, another dish, and the amounts folded.
import * as meals from "../meals.js";
import * as mealplan from "../mealplan.js";
import * as foods from "../foods.js";
import { actionMenu, esc } from "../html.js";
import { createOwnFood, foodHint, editDialog } from "./ownfood.js";
import * as dishes from "../dishes.js";
import { dishGroups, openPicker } from "./picker.js";

const nf = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 });
const amount = (i) => `${nf.format(i.amount)} ${i.unit}`;
const signed = (v) => (v > 0 ? `+${nf.format(v)}` : v < 0 ? `−${nf.format(-v)}` : "0");

const openMeals = new Set(); // "day:slot" of opened meals, kept while the app runs

const amountsOpen = new Set(); // "day:slot" whose "Ändra mängder" is unfolded
let addFor = null; // "day:slot" whose "Lägg till livsmedel" search is open
let swapIndex = null;
export function closePanels() { addFor = null; }

// Foods picked in the "Åt något annat" form; they fill in kcal and protein. Each row is
// { nummer, amount, unit, abv? }: a drink is `amount` glasses of `unit` cl, food is `amount` portions or grams.
let customRows = [];
let foodsState = "idle"; // idle | loading | ready | failed

const num = (s) => { const v = Number(String(s).trim().replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : NaN; };
const numText = (v) => (Number.isFinite(v) ? nf.format(v).replace(/\s/g, "") : "");
const portionGrams = (f) => foods.servingGrams(f) ?? meals.defaultGrams(f);

function rowGrams(r) {
  const f = foods.foodByNumber(r.nummer);
  if (!Number.isFinite(r.amount)) return 0;
  if (foods.isDrink(f)) return r.amount * r.unit * 10;
  return r.unit === "portion" ? r.amount * portionGrams(f) : foods.gramsOf(r.amount, r.unit, f.name).grams;
}

function customMacros() {
  const t = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  for (const r of customRows) {
    const m = foods.itemMacros(foods.foodByNumber(r.nummer), rowGrams(r), Number.isFinite(r.abv) ? r.abv : undefined);
    for (const k in t) t[k] += m[k];
  }
  for (const k in t) t[k] = Math.round(t[k]);
  return t;
}

// A stored row is only used again if it still makes sense.
const validRow = (r) => !!r && Number.isInteger(r.nummer) && Number.isFinite(r.amount) && r.amount > 0
  && (["portion", ...meals.ADD_UNITS].includes(r.unit) || Number.isFinite(r.unit)) && (r.abv === undefined || Number.isFinite(r.abv));

function newRow(f) {
  if (foods.isDrink(f)) return { nummer: f.nummer, amount: 1, unit: foods.drinkSize(f), abv: foods.abvOf(f) || undefined };
  if (foods.servingGrams(f)) return { nummer: f.nummer, amount: 1, unit: "portion" };
  const measure = foods.measureOf(f);
  return { nummer: f.nummer, amount: measure?.amount ?? meals.defaultGrams(f), unit: measure?.unit ?? "g" };
}

const drinkName = (f) => f.name.replace(/ vol\. % [\d,]+/, "").replace(" (uppskattning)", "");

function calcRowHtml(r, i) {
  const f = foods.foodByNumber(r.nummer);
  const remove = `<button type="button" class="icon-btn" data-act="calc-remove" data-i="${i}" aria-label="Ta bort ${esc(f.name)}">✕</button>`;
  if (foods.isDrink(f)) {
    const abv = r.abv === undefined ? "" : `<label class="abv">Alkoholhalt <input type="text" inputmode="decimal" autocomplete="off" data-abv="${i}" value="${numText(r.abv)}" aria-label="Alkoholhalt ${esc(drinkName(f))}, procent"> %</label>`;
    return `<div class="ing-row">
      <div class="ing-name"><span class="ex-name">${esc(drinkName(f))}</span>${abv}
        ${f.nummer >= 9000000 ? `<span class="note">Uppskattning</span>` : ""}</div>
      <div class="ing-amount">
        <input type="text" inputmode="decimal" autocomplete="off" data-amount="${i}" value="${numText(r.amount)}" aria-label="Antal ${esc(drinkName(f))}">
        <span class="note" aria-hidden="true">×</span>
        <select data-unit="${i}" aria-label="Storlek ${esc(drinkName(f))}">${foods.DRINK_SIZES.map((s) => `<option value="${s}"${s === r.unit ? " selected" : ""}>${s} cl</option>`).join("")}</select>
        ${remove}
      </div></div>`;
  }
  const measure = foods.measureOf(f);
  const units = [...(measure ? [[measure.unit, measure.unit]] : []), ["g", "g"], ["portion", `portion (≈ ${portionGrams(f)} g)`]];
  return `<div class="ing-row">
    <div class="ing-name"><span class="ex-name">${esc(f.name)}</span></div>
    <div class="ing-amount">
      <input type="text" inputmode="decimal" autocomplete="off" data-amount="${i}" value="${numText(r.amount)}" aria-label="Mängd ${esc(f.name)}">
      <select data-unit="${i}" aria-label="Enhet ${esc(f.name)}">${units.map(([v, label]) => `<option value="${v}"${v === r.unit ? " selected" : ""}>${label}</option>`).join("")}</select>
      ${remove}
    </div></div>`;
}

const calcRowsHtml = () => customRows.map(calcRowHtml).join("");

function calcHtml() {
  if (foodsState !== "ready") {
    return `<p class="note">${foodsState === "failed" ? "Kunde inte läsa livsmedelsdata. Fyll i kalorierna själv." : "Hämtar livsmedelsdata…"}</p>`;
  }
  customRows = customRows.filter((r) => foods.foodByNumber(r.nummer));
  return `<div class="ing-list" id="c-rows">${calcRowsHtml()}</div>
    <div class="field"><label for="c-search">Sök mat</label>
      <input id="c-search" type="search" autocomplete="off" placeholder="Sök, t.ex. hamburgare, pommes, öl">
      <div class="results" id="c-results"></div>
      <button class="link-btn" type="button" data-act="calc-own">Skapa eget livsmedel</button></div>
    <p class="calc-total" id="c-total" aria-live="polite"></p>`;
}

// `prev`: what you entered before (editing it), or null.
function customForm(d, slot, prev) {
  const val = (v) => (prev && Number.isFinite(v) ? ` value="${v}"` : "");
  return `<form class="custom-form form" data-day="${d}" data-slot="${slot}" novalidate>
    <div id="c-calc">${calcHtml()}</div>
    <div class="field"><label for="c-name">Namn (valfritt)</label>
      <input id="c-name" name="name" type="text" autocomplete="off" maxlength="40"${prev?.name ? ` value="${esc(prev.name)}"` : ""}></div>
    <div class="field-pair">
      <div class="field"><label for="c-kcal">Kalorier, ungefär</label>
        <input id="c-kcal" name="kcal" type="text" inputmode="decimal" autocomplete="off" aria-describedby="err-c-kcal"${val(prev?.kcal)}>
        <p class="field-error" id="err-c-kcal" hidden></p></div>
      <div class="field"><label for="c-protein">Protein (g)</label>
        <input id="c-protein" name="protein" type="text" inputmode="decimal" autocomplete="off" aria-describedby="err-c-protein"${val(prev?.protein)}>
        <p class="field-error" id="err-c-protein" hidden></p></div>
    </div>
    <div class="btn-row">
      <button class="btn-secondary" type="button" data-act="sheet-quick">Tillbaka</button>
      <button class="btn-primary" type="submit">Spara</button>
    </div>
  </form>`;
}

// The ingredients as one line: protein first, then the sides.
const ingredientsText = (info) => [...info.ingredients].sort((a, b) => (a.part === b.part ? 0 : a.part === "p" ? -1 : 1))
  .filter((i) => i.amount > 0).map((i) => esc(`${amount(i)} ${i.name.toLowerCase()}`)).join(" · ");

// "Quinoa, tillagad" -> "kokt quinoa", and raw weight for meat and fish: what you weigh before cooking.
function eatText(i) {
  const [, name, state] = i.name.match(/^(.*?), (tillaga[dt]|kokta?|torrt?)$/i) ?? [, i.name, ""];
  const how = /^torr/i.test(state) ? "okokt " : state ? "kokt " : "";
  return `${amount(i)} ${how}${name.toLowerCase()}${i.raw ? " (rå vikt)" : ""}`;
}
// What to eat, one line per ingredient, protein first.
const eatHtml = (lines) => `<span class="eat">${lines.map((x) => `<span>${esc(x)}</span>`).join("")}</span>`;
const eatLines = (info) => [...info.ingredients].filter((i) => i.amount > 0).sort((a, b) => (a.part === b.part ? 0 : a.part === "p" ? -1 : 1)).map(eatText);
const numbersHtml = (x) => `<span class="meal-numbers"><b>${Math.round(x.protein)} g protein</b> · ${nf.format(Math.round(x.kcal))} kcal</span>`;

// One amount you can change: − / the number (type it) / +.
function amountRow(name, value, unit, { attrs, stepAct, inputAttr, i, canDown, canUp, actions, note = "" }) {
  const lower = esc(name.toLowerCase());
  return `<div class="ingredient-row"><span class="pick-label">${esc(name)}${note ? `<small class="note">${esc(note)}</small>` : ""}</span>
    <span class="amt-ctl">
      <button class="icon-btn" type="button" data-act="${stepAct}" data-ing="${i}" data-dir="-1" ${attrs} aria-label="Mindre ${lower}"${canDown ? "" : " disabled"}>−</button>
      <input class="amt" type="text" inputmode="decimal" autocomplete="off" ${inputAttr}="${i}" ${attrs} value="${numText(value) || "0"}" aria-label="${esc(name)}, ${esc(unit)}">
      <span class="amt-unit">${esc(unit)}</span>
      <button class="icon-btn" type="button" data-act="${stepAct}" data-ing="${i}" data-dir="1" ${attrs} aria-label="Mer ${lower}"${canUp ? "" : " disabled"}>+</button>
    </span>
    ${actionMenu(name, actions)}
  </div>`;
}

// "Lägg till livsmedel": a search in the food database.
function addFormHtml(attrs) {
  return `<div class="add-food">
    <label class="pick-label" for="a-search">${swapIndex === null ? "Lägg till livsmedel" : "Sök ersättare"}</label>
    <input id="a-search" type="search" autocomplete="off" placeholder="Sök, t.ex. banan, keso, ost" ${attrs}>
    <div class="results" id="a-results"></div>
    <button class="link-btn" type="button" data-act="add-own" ${attrs}>Skapa eget livsmedel</button>
    <button class="link-btn" type="button" data-act="add-close" ${attrs}>Avbryt</button>
  </div>`;
}

// The meal's ingredients to change, and foods to add.
function amountsHtml(d, m) {
  const attrs = `data-day="${d}" data-slot="${m.slot}"`;
  const info = meals.mealInfo(m);
  const dish = meals.dishOf(m.dish);
  const nDish = dish.ingredients.length;
  const key = `${d}:${m.slot}`;
  const canAdd = foods.isLoaded() && (m.add?.length ?? 0) < meals.ADD_MAX;
  const additions = meals.addsOf(m);
  const swapButton = (j, name) => `<button class="link-btn" type="button" data-act="ing-swap" data-ing="${j}" ${attrs} aria-label="Byt ut ${esc(name)}">Byt ut</button>`;
  const restoreButton = (j) => `<button class="link-btn" type="button" data-act="ing-restore" data-ing="${j}" ${attrs}>Återställ ingrediens</button>`;
  const rows = !dish.lines ? `<p class="note">${ingredientsText(info)}</p>` : info.ingredients.map((it, j) => {
    if (it.added) {
      const k = j - nDish;
      const source = additions[k]?.replaces;
      const original = info.ingredients[source]?.name;
      return amountRow(it.name, it.amount, it.unit, {
        attrs, stepAct: "add-step", inputAttr: "data-add-amt", i: k, canDown: true, canUp: true,
        note: original ? `Ersätter ${original.toLowerCase()}` : "",
        actions: original ? swapButton(source, it.name) + restoreButton(source)
          : `<button class="link-btn" type="button" data-act="add-remove" data-ing="${k}" ${attrs}>Ta bort</button>`,
      });
    }
    const t = Array.isArray(m.tweak) ? m.tweak[j] ?? 1 : 1;
    const lower = esc(it.name.toLowerCase());
    const swap = canAdd ? swapButton(j, it.name) : "";
    // Left out of this meal only: swap it for something else or put it back.
    if (t === 0) {
      if (additions.some((item) => item.replaces === j)) return "";
      return `<div class="ingredient-row ing-off"><span class="pick-label"><s>${esc(it.name)}</s> <small class="note">Borttagen</small></span>
        <button class="link-btn" type="button" data-act="ing-restore" data-ing="${j}" ${attrs}>Lägg tillbaka</button>${swap ? actionMenu(it.name, swap) : ""}</div>`;
    }
    return amountRow(it.name, it.amount, it.unit, {
      attrs, stepAct: "tweak", inputAttr: "data-amt", i: j, canDown: it.amount > 0, canUp: t < meals.TWEAK_MAX,
      actions: `${swap}<button class="link-btn" type="button" data-act="ing-remove" data-ing="${j}" ${attrs} aria-label="Ta bort ${lower} från måltiden">Ta bort</button>`,
    });
  }).join("");
  const adder = addFor === key ? addFormHtml(attrs)
    : canAdd ? `<button class="link-btn add-btn" type="button" data-act="add-open" ${attrs}>+ Lägg till livsmedel</button>` : "";
  return `<details class="more" data-amounts="${key}"${amountsOpen.has(key) || addFor === key ? " open" : ""}><summary>Ändra mängder</summary>
    <div class="edit-box">
      ${rows}
      ${adder}
      ${meals.isTouched(m) && foods.isLoaded() ? `<details class="recipe-options"><summary>Receptalternativ</summary><div>
        <button type="button" class="link-btn" data-act="recipe-copy" ${attrs}>Spara som ny rätt</button>
        ${meals.isListed(m.dish) ? `<button type="button" class="link-btn" data-act="recipe-update" ${attrs}>Uppdatera grundreceptet</button>` : ""}
      </div></details>` : ""}
      <p class="note macros">Fett ${info.fat} g · Kolhydrater ${info.carbs} g</p>
      ${meals.isTouched(m) ? `<button class="link-btn" type="button" data-act="reset" ${attrs}>Tillbaka till vanliga mängder</button>` : ""}
    </div></details>`;
}

// The dishes a meal can be changed to, the current one included.
function offeredDishes(day, meal) {
  const other = meals.otherMain(day, meal.slot);
  const offered = (meals.DISHES[meal.slot] ?? []).filter((dish) => dish.id !== other);
  const current = meals.dishOf(meal.dish);
  return current && !offered.includes(current) ? [...offered, current] : offered;
}

function mealHtml(week, d, m) {
  const key = `${d}:${m.slot}`;
  const info = meals.mealInfo(m);
  const attrs = `data-day="${d}" data-slot="${m.slot}"`;
  const planned = esc(meals.dishOf(m.dish)?.name.toLowerCase() ?? "det planerade");
  const changed = info.custom || meals.isSkipped(m);
  const body = changed
    ? `<p class="note">I stället för ${planned}.</p>
      <button class="btn-secondary" type="button" data-act="undo" ${attrs}>Tillbaka till planen</button>`
    : `${meals.isFamily(m.dish) ? `<p class="note">${esc(meals.dishOf(m.dish).stewText)}</p>` : ""}
      ${offeredDishes(week.days[d], m).length > 1 ? `<button class="btn-secondary" type="button" data-act="pick-dish" ${attrs} aria-haspopup="dialog">Byt rätt</button>` : ""}
      ${meals.isFamily(m.dish) ? "" : amountsHtml(d, m)}`;
  const badge = !changed && meals.isTouched(m) ? ` <span class="badge">Ändrad</span>` : "";
  return `<div class="meal-row"><details class="meal${meals.isSkipped(m) ? " skipped" : ""}" data-meal="${key}"${openMeals.has(key) || addFor === key ? " open" : ""}>
    <summary><span class="meal-slot">${meals.slotLabel(m.slot)}</span>
      <span class="meal-name">${meals.isSkipped(m) ? "Åt inte" : esc(info.name)}${badge}</span>
      ${changed ? "" : eatHtml(meals.isFamily(m.dish) ? meals.dishOf(m.dish).portionText : eatLines(info))}
      ${meals.isSkipped(m) ? "" : numbersHtml(info)}</summary>
    <div class="meal-body">${body}</div>
  </details>
  <button class="btn-secondary other-btn" type="button" data-act="sheet" ${attrs} aria-label="Åt något annat till ${meals.slotLabel(m.slot).toLowerCase()}" aria-haspopup="dialog">Annat</button></div>`;
}

// --- The sheet: "Annat" for a meal, or something extra (slot "extra") ---
const EXTRA = "extra";
const SIZES = {
  meal: [["Liten", 400, 20], ["Vanlig", 650, 35], ["Stor", 950, 45]],
  snack: [["Litet", 150, 5], ["Mellan", 300, 8], ["Stort", 500, 12]],
};
const kindOf = (slot) => (slot === EXTRA ? "snack" : "meal");
let picks = []; // the quick picks shown in the open sheet

function quickHtml(d, slot, meal) {
  const attrs = `data-day="${d}" data-slot="${slot}"`;
  picks = mealplan.quickPicks(kindOf(slot));
  return `<div class="quick-picks">${picks.map((x, i) => `<button type="button" class="quick" data-act="quick-pick" data-i="${i}" ${attrs}>
      <span>${esc(x.name)}</span><span class="note">ca ${nf.format(x.kcal)} kcal</span></button>`).join("")}</div>
    <div class="field"><label for="q-name">Något annat? Skriv vad (valfritt) och välj storlek</label>
      <input id="q-name" type="text" autocomplete="off" maxlength="40"></div>
    <div class="quick-sizes">${SIZES[kindOf(slot)].map(([label, kcal], i) => `<button type="button" class="quick" data-act="quick-size" data-i="${i}" ${attrs}>
      <span>${label}</span><span class="note">ca ${kcal} kcal</span></button>`).join("")}</div>
    <div class="sheet-foot">
      ${!meal ? "<span></span>" : meal.custom || meals.isSkipped(meal) ? `<button class="link-btn" type="button" data-act="undo" ${attrs}>Tillbaka till planen</button>`
        : `<button class="link-btn" type="button" data-act="skip" ${attrs}>Åt inte</button>`}
      <button class="link-btn" type="button" data-act="sheet-exact" ${attrs}>Räkna exakt</button>
    </div>`;
}

// A top-up picker for row `k` of day `d`: as planned (row 0), none, or one from your list.
function extraSelectHtml(week, d, id = `extra-${d}`, k = 0) {
  const day = week.days[d];
  const over = meals.dayOver(week, d);
  const info = meals.extrasInfo(day);
  const cur = info[k];
  let choice = k === 0 ? meals.extraChoice(day) : cur?.dish ?? "none";
  if (over && choice === "auto") choice = cur?.dish ?? "none";
  const list = [...meals.DISHES.mellanmal];
  if (choice !== "auto" && choice !== "none" && !list.some((o) => o.id === choice) && meals.dishOf(choice)) list.push(meals.dishOf(choice));
  const opt = (v, text) => `<option value="${esc(v)}"${v === choice ? " selected" : ""}>${esc(text)}</option>`;
  const head = k === 0 ? `${over ? "" : opt("auto", "Enligt planen")}${opt("none", "Ingen")}` : opt("none", "Ta bort");
  return `<select class="pick" id="${id}" data-extra-day="${d}" data-row="${k}" aria-label="Påfyllning ${k + 1} ">
    ${head}${list.map((o) => opt(o.id, o.name)).join("")}
  </select>`;
}

// One top-up row: what it is, how many portions, and the picker.
function topupRowHtml(week, d, e, k) {
  const day = week.days[d];
  const key = `${d}:extra${k}`;
  const portion = meals.extraPortions(day, k);
  const portions = `<div class="ate-row ing-tweak"><span class="pick-label">Portioner</span><span class="amt-ctl">
      <button class="icon-btn" type="button" data-act="topup-step" data-row="${k}" data-dir="-1" data-day="${d}" aria-label="Halv portion mindre"${portion > 0.5 ? "" : " disabled"}>−</button>
      <span class="ate-val">${nf.format(portion)}</span>
      <button class="icon-btn" type="button" data-act="topup-step" data-row="${k}" data-dir="1" data-day="${d}" aria-label="Halv portion mer"${portion < meals.EXTRA_PORTION_MAX ? "" : " disabled"}>+</button>
    </span></div>`;
  return `<details class="meal topup-row" data-meal="${key}"${openMeals.has(key) ? " open" : ""}>
    <summary><span class="meal-slot">Påfyllning${k ? " 2" : ""}</span><span class="meal-name">${esc(e.name)}</span>
      ${eatHtml(eatLines(e))}${numbersHtml(e)}</summary>
    <div class="meal-body">
      ${portions}
      <div class="pick-row"><label class="pick-label" for="extra-${d}-${k}">Byt påfyllning</label>${extraSelectHtml(week, d, `extra-${d}-${k}`, k)}</div>
    </div>
  </details>`;
}

const PROTEIN_HINT = 15; // g short before a shake is suggested

// One day's meals, top-ups and extras, with the day's total.
export function dayHtml(week, d, target, { isToday = false } = {}) {
  const day = week.days[d];
  const goal = meals.dayTarget(day, target);
  const t = meals.dayTotals(day);
  const short = isToday ? meals.proteinShort(day, target) : 0;
  const snacks = meals.snacksOf(day).map((x, i) => `<div class="snack-row"><span class="meal-slot">Extra</span>
      <span class="meal-name">${esc(x.name)}</span>${numbersHtml(x)}
      <button class="icon-btn" type="button" data-act="snack-remove" data-day="${d}" data-i="${i}" aria-label="Ta bort ${esc(x.name)}">✕</button></div>`).join("");
  const reached = t.protein >= goal.protein - PROTEIN_HINT;
  return `<div class="day-goal">
      <p><b>${t.protein} av ${goal.protein} g protein</b> · ${nf.format(t.kcal)} av ${nf.format(goal.kcal)} kcal</p>
      <div class="goal-bar${reached ? " is-ok" : ""}" aria-hidden="true"><i style="width: ${Math.min(100, Math.round((t.protein / goal.protein) * 100))}%"></i></div>
      ${short >= PROTEIN_HINT ? `<div class="topup-more"><span class="note">${short} g protein saknas idag.</span>
      <button class="link-btn" type="button" data-act="add-shake" data-day="${d}">+ Shake, 1 dl pulver</button></div>`
        : `<p class="note">${reached ? "Ät det här så når du ditt protein." : "Dagen ligger under ditt proteinmål."}</p>`}
    </div>
    <div class="meals">${day.meals.map((m) => mealHtml(week, d, m)).join("")}${meals.extrasInfo(day).map((e, k) => topupRowHtml(week, d, e, k)).join("")}${snacks}</div>
    <button class="link-btn" type="button" data-act="sheet" data-day="${d}" data-slot="${EXTRA}" aria-haspopup="dialog">+ Åt något extra</button>`;
}

// Wires the meal rows inside `el` for the week starting `start` (a date, or a function giving it when the
// view can switch weeks). `rerender()` draws the view again.
export function bindMeals(el, { start, target, rerender, failed }) {
  closePanels();
  const startOf = typeof start === "function" ? start : () => start;
  const week = () => mealplan.weekMeals(startOf(), target);
  const save = (next, focusSel) => {
    const ok = !!next && mealplan.saveWeek(next);
    rerender();
    if (next && !ok) failed();
    if (focusSel) el.querySelector(focusSel)?.focus();
    return ok;
  };

  // --- The sheet lives inside `el`, so its buttons and form are handled below like the rest.
  const sheet = () => el.querySelector("dialog.sheet");
  const mealAt = (day, slot) => week().days[+day].meals.find((x) => x.slot === slot);
  function openSheet(day, slot) {
    const dialog = document.createElement("dialog");
    dialog.className = "food-dialog sheet";
    const title = slot === EXTRA ? "Vad åt du extra?" : `Vad blev det till ${meals.slotLabel(slot).toLowerCase()}?`;
    dialog.setAttribute("aria-label", title);
    dialog.innerHTML = `<header class="dish-picker-header"><h2>${title}</h2>
      <button type="button" class="btn-secondary" data-act="sheet-close">Stäng</button></header>
      <div class="sheet-body">${quickHtml(day, slot, mealAt(day, slot))}</div>`;
    dialog.addEventListener("close", () => { dialog.remove(); customRows = []; }, { once: true });
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); }); // a tap beside it
    el.append(dialog);
    dialog.showModal();
  }
  function showExact(day, slot) {
    const cur = mealAt(day, slot)?.custom;
    customRows = Array.isArray(cur?.rows) ? cur.rows.filter(validRow).map((r) => ({ ...r })) : [];
    foodsState = foods.isLoaded() ? "ready" : "loading";
    const box = sheet().querySelector(".sheet-body");
    box.innerHTML = customForm(day, slot, cur ?? null);
    box.querySelector("#c-search")?.focus();
    if (foodsState !== "loading") return;
    foods.load().then(() => "ready", () => "failed").then((state) => {
      foodsState = state;
      const calc = box.querySelector("#c-calc");
      if (calc) calc.innerHTML = calcHtml();
    });
  }
  // Stores what you ate and closes the sheet (drawing the view again removes it).
  function log(day, slot, entry) {
    const next = slot === EXTRA ? meals.addSnack(week(), +day, entry) : meals.setCustom(week(), +day, slot, entry);
    openMeals.delete(`${day}:${slot}`);
    sheet()?.close();
    save(next, `[data-act="sheet"][data-day="${day}"][data-slot="${slot}"]`);
  }

  function recalc() {
    const total = el.querySelector("#c-total");
    if (!total) return;
    const form = el.querySelector("form.custom-form");
    if (!customRows.length) {
      total.textContent = "";
      form.querySelector("#c-kcal").value = "";
      form.querySelector("#c-protein").value = "";
      return;
    }
    const m = customMacros();
    form.querySelector("#c-kcal").value = m.kcal;
    form.querySelector("#c-protein").value = m.protein;
    for (const k of ["kcal", "protein"]) {
      form.querySelector(`#err-c-${k}`).hidden = true;
      form.querySelector(`#c-${k}`).removeAttribute("aria-invalid");
    }
    total.textContent = `Räknat: ${m.kcal} kcal · ${m.protein} g protein`;
  }

  el.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "a-search") {
      const hits = foods.lookup(t.value);
      el.querySelector("#a-results").innerHTML = hits.map((f) => `<button type="button" class="result" data-act="add-pick" data-nr="${f.nummer}" data-day="${t.dataset.day}" data-slot="${t.dataset.slot}">
          <span>${esc(f.name)}</span><span class="note">${foodHint(f)}${Math.round(f.kcal)} kcal · ${nf.format(f.protein)} g protein /100 g</span></button>`).join("");
    } else if (t.id === "c-search") {
      const hits = foods.lookup(t.value);
      el.querySelector("#c-results").innerHTML = hits.map((f) => {
        const per = foods.isDrink(f) ? `${Math.round(f.kcal * foods.drinkSize(f) / 10)} kcal per ${foods.drinkSize(f)} cl` : `${Math.round(f.kcal)} kcal · ${nf.format(f.protein)} g protein /100 g`;
        return `<button type="button" class="result" data-act="calc-add" data-nr="${f.nummer}">
          <span>${esc(f.name)}</span><span class="note">${foodHint(f)}${per}</span></button>`;
      }).join("");
    } else if (t.dataset.amount !== undefined) {
      customRows[+t.dataset.amount].amount = num(t.value);
      recalc();
    } else if (t.dataset.abv !== undefined) {
      const v = Number(t.value.trim().replace(",", "."));
      customRows[+t.dataset.abv].abv = t.value.trim() !== "" && v >= 0 && v <= 80 ? v : NaN;
      recalc();
    }
  });

  el.addEventListener("keydown", (e) => {
    const t = e.target;
    if (e.key !== "Enter") return;
    if (t.classList?.contains("amt")) { e.preventDefault(); t.blur(); return; } // the amount is saved on change
    if (t.id === "a-search" || t.id === "c-search") e.preventDefault();
    else if (t.dataset?.amount !== undefined || t.dataset?.abv !== undefined) e.preventDefault();
  });

  el.addEventListener("toggle", (e) => {
    const det = e.target;
    if (det instanceof HTMLDetailsElement && det.dataset.amounts) {
      if (det.open) amountsOpen.add(det.dataset.amounts); else amountsOpen.delete(det.dataset.amounts);
    }
    if (!(det instanceof HTMLDetailsElement) || !det.dataset.meal) return;
    if (det.open) openMeals.add(det.dataset.meal); else openMeals.delete(det.dataset.meal);
  }, true);

  el.addEventListener("change", (e) => {
    const sel = e.target;
    // A typed amount: one of the dish's ingredients, or a food you added.
    if (sel instanceof HTMLInputElement && sel.classList.contains("amt")) {
      const v = Number(sel.value.trim().replace(",", "."));
      const { day, slot } = sel.dataset;
      if (!(sel.value.trim() !== "" && v >= 0 && Number.isFinite(v))) { rerender(); return; }
      mealplan.tick();
      openMeals.add(`${day}:${slot}`);
      const next = sel.dataset.amt !== undefined
        ? meals.setAmount(week(), +day, slot, +sel.dataset.amt, v)
        : meals.setAddAmount(week(), +day, slot, +sel.dataset.addAmt, v);
      if (next) save(next); else rerender();
      return;
    }
    if (sel instanceof HTMLSelectElement && sel.dataset.unit !== undefined) {
      const i = +sel.dataset.unit, r = customRows[i], f = foods.foodByNumber(r.nummer);
      if (foods.isDrink(f)) r.unit = Number(sel.value);
      else {
        const grams = rowGrams(r);
        const per = sel.value === "portion" ? portionGrams(f) : foods.gramsOf(1, sel.value, f.name).grams;
        if (Number.isFinite(r.amount)) r.amount = Math.round(grams / per * 100) / 100;
        r.unit = sel.value;
        const input = el.querySelector(`[data-amount="${i}"]`);
        if (input) input.value = numText(r.amount);
      }
      recalc();
      return;
    }
    if (sel instanceof HTMLSelectElement && sel.dataset.extraDay !== undefined) {
      mealplan.tick();
      const k = +(sel.dataset.row ?? 0);
      openMeals.add(`${sel.dataset.extraDay}:extra${k}`);
      save(meals.setTopup(week(), +sel.dataset.extraDay, k, sel.value), `#${sel.id}`);
      return;
    }
  });

  el.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    mealplan.tick(); // the app may have been open for hours: what is past is decided now
    const { act } = btn.dataset;
    const form = btn.closest("form.custom-form");
    const day = btn.dataset.day ?? form?.dataset.day, slot = btn.dataset.slot ?? form?.dataset.slot;
    const key = `${day}:${slot}`;
    const sel = (a) => `[data-act="${a}"][data-day="${day}"]${slot ? `[data-slot="${slot}"]` : ""}`;
    if (act === "sheet") openSheet(day, slot);
    else if (act === "sheet-close") sheet().close();
    else if (act === "sheet-quick") {
      customRows = [];
      sheet().querySelector(".sheet-body").innerHTML = quickHtml(day, slot, mealAt(day, slot));
    }
    else if (act === "sheet-exact") showExact(day, slot);
    else if (act === "quick-pick") log(day, slot, { ...picks[+btn.dataset.i] });
    else if (act === "quick-size") {
      const [label, kcal, protein] = SIZES[kindOf(slot)][+btn.dataset.i];
      const name = sheet().querySelector("#q-name").value.trim();
      log(day, slot, name ? { name, kcal, protein } : { name: slot === EXTRA ? `${label} mellanmål` : `${label} måltid`, kcal, protein, unnamed: true });
    }
    else if (act === "snack-remove") save(meals.removeSnack(week(), +day, +btn.dataset.i), `[data-act="sheet"][data-day="${day}"][data-slot="${EXTRA}"]`);
    else if (act === "add-shake") {
      const shake = meals.dishOf(meals.SHAKE_ID);
      const { kcal, protein } = shake.water ?? shake;
      save(meals.addSnack(week(), +day, { name: "Proteinshake", kcal, protein }), `[data-act="sheet"][data-day="${day}"][data-slot="${EXTRA}"]`);
    }
    else if (act === "pick-dish") {
      const current = week().days[+day];
      const meal = mealAt(day, slot);
      openPicker({
        title: "Byt rätt", note: meals.slotLabel(slot), groups: dishGroups(offeredDishes(current, meal)), current: meal.dish,
        save: (id) => {
          const next = meals.changeDish(week(), +day, slot, id);
          if (!next || !mealplan.saveWeek(next)) return null;
          return () => { rerender(); el.querySelector(sel("pick-dish"))?.focus({ preventScroll: true }); };
        },
      });
    }
    else if (act === "calc-add" || act === "calc-own") {
      const pick = (food) => {
        if (!food) return;
        if (!customRows.length) el.querySelector("#c-name").value = ""; // a name from before belongs to something else
        customRows.push(newRow(food));
        el.querySelector("#c-rows").innerHTML = calcRowsHtml();
        el.querySelector("#c-results").innerHTML = "";
        const s = el.querySelector("#c-search");
        s.value = "";
        recalc();
        s.focus();
      };
      if (act === "calc-own") createOwnFood(el.querySelector("#c-search").value, pick);
      else pick(foods.foodByNumber(Number(btn.dataset.nr)));
    }
    else if (act === "calc-remove") {
      customRows.splice(+btn.dataset.i, 1);
      el.querySelector("#c-rows").innerHTML = calcRowsHtml();
      recalc();
      el.querySelector("#c-search")?.focus();
    }
    else if (act === "undo") {
      sheet()?.close();
      const skipped = meals.isSkipped(mealAt(day, slot));
      save(skipped ? meals.setSkip(week(), +day, slot, false) : meals.setCustom(week(), +day, slot, null), sel("sheet"));
    }
    else if (act === "skip") { sheet()?.close(); openMeals.delete(key); addFor = null; save(meals.setSkip(week(), +day, slot, true), sel("sheet")); }
    else if (act === "add-open") { swapIndex = null; addFor = key; openMeals.add(key); rerender(); el.querySelector("#a-search")?.focus(); }
    else if (act === "add-close") { addFor = null; rerender(); el.querySelector(sel("add-open"))?.focus(); }
    else if (act === "add-pick" || act === "add-own") {
      const pick = (food) => {
        if (!food) return;
        const current = week();
        const meal = current.days[+day].meals.find((m) => m.slot === slot);
        if (swapIndex === null) {
          addFor = null;
          save(meals.addFood(current, +day, slot, food, foods.measureOf(food)), sel("add-open"));
          return;
        }
        const index = swapIndex;
        const previous = meals.mealInfo(meal);
        const ingredient = previous.ingredients[index];
        const previousDay = meals.dayTotals(current.days[+day]);
        const replaced = meals.addsOf(meal).find((item) => item.replaces === index);
        const grams = replaced ? replaced.amount * replaced.gpu * (meal.ate ?? 1) : ingredient.amount
          ? Math.round(foods.gramsOf(ingredient.amount, ingredient.unit, ingredient.name).grams) : meals.defaultGrams(food);
        const measure = foods.measureOf(food);
        const unit = measure?.unit ?? "g";
        const initial = unit === "st" ? Math.max(1, Math.round(grams / measure.gpu))
          : measure ? Math.max(0.1, Math.round(grams / measure.gpu * 10) / 10) : Math.max(1, Math.round(grams));
        const candidate = (data) => meals.replaceIngredient(current, +day, slot, index, food, num(data.get("amount")));
        editDialog("Byt ingrediens", `<p>${esc(ingredient.name)} → ${esc(food.name)}</p>
          <label class="field">Mängd (${unit}) <input name="amount" type="number" min="${measure ? 0.01 : 1}" max="${5000 / (measure?.gpu ?? 1)}" step="any" value="${initial}" required></label>
          <p class="note" aria-live="polite" data-impact></p>`, "Byt i måltiden", (data) => {
          const next = candidate(data);
          if (!next) return "Kontrollera mängden.";
          addFor = null;
          swapIndex = null;
          if (!save(next)) return "Kunde inte spara måltiden.";
        }, (data, form) => {
          const next = candidate(data);
          const impact = form.querySelector("[data-impact]");
          if (!next) { impact.textContent = ""; return; }
          const nextDay = meals.dayTotals(next.days[+day]);
          const nextMeal = meals.mealInfo(next.days[+day].meals.find((m) => m.slot === slot));
          impact.textContent = `Måltiden: ${signed(nextMeal.kcal - previous.kcal)} kcal · ${signed(nextMeal.protein - previous.protein)} g protein. Dagen: ${signed(nextDay.kcal - previousDay.kcal)} kcal · ${signed(nextDay.protein - previousDay.protein)} g protein.`;
        });
      };
      if (act === "add-own") createOwnFood(el.querySelector("#a-search").value, pick);
      else pick(foods.foodByNumber(Number(btn.dataset.nr)));
    }
    else if (act === "recipe-copy" || act === "recipe-update") {
      const current = week();
      const meal = current.days[+day].meals.find((m) => m.slot === slot);
      const dish = meals.dishOf(meal.dish);
      const ingredients = meals.mealInfo(meal).ingredients.flatMap((item, i) => {
        if (item.amount <= 0) return [];
        const extra = item.added ? meals.addsOf(meal)[i - dish.ingredients.length] : null;
        if (extra) return [[item.name, extra.amount * (meal.ate ?? 1), extra.unit, item.category, extra.nummer]];
        return [[item.name, item.amount, item.unit, item.category, dish.ingredients[i][4]]];
      });
      const copy = act === "recipe-copy";
      const title = copy ? "Spara som ny rätt" : "Uppdatera grundreceptet";
      const name = copy ? (dish.name.slice(0, 50) + " – variant") : dish.name;
      const body = copy ? `<label class="field">Namn <input name="name" required maxlength="60" value="${esc(name)}"></label>
        <p>Rätten sparas i Rätter och används i den här måltiden.</p>`
        : "<p>Ingredienserna och mängderna i den här måltiden blir grundreceptet för kommande måltider. Tidigare måltider behåller sina recept.</p>";
      editDialog(title, body, title, (data) => {
        const macros = foods.macrosOf(ingredients);
        const { values, errors } = meals.validateDish({ ...dish, ...macros, name: data.get("name") ?? name, ingredients, auto: false }, dish.slot);
        if (errors.name || errors.ingredients) return errors.name || errors.ingredients;
        const ok = copy ? dishes.saveMealAsDish(dish.slot, values, current, +day, slot) : dishes.updateFromMeal(dish.id, values, current, +day, slot);
        if (!ok) return "Kunde inte spara receptet.";
        rerender();
        el.querySelector(`[data-meal="${key}"] > summary`)?.focus();
      });
    }
    else if (act === "add-step") {
      const ing = +btn.dataset.ing, dir = +btn.dataset.dir;
      save(meals.stepAdd(week(), +day, slot, ing, dir), `[data-act="add-step"][data-day="${day}"][data-slot="${slot}"][data-ing="${ing}"][data-dir="${dir}"]:not(:disabled)`);
    }
    else if (act === "ing-remove") {
      openMeals.add(key);
      const ing = +btn.dataset.ing;
      save(meals.setAmount(week(), +day, slot, ing, 0), `[data-act="ing-restore"][data-day="${day}"][data-slot="${slot}"][data-ing="${ing}"]`);
    }
    else if (act === "ing-restore") {
      openMeals.add(key);
      const ing = +btn.dataset.ing;
      save(meals.restoreIngredient(week(), +day, slot, ing), `[data-amt="${ing}"][data-day="${day}"][data-slot="${slot}"]`);
    }
    else if (act === "ing-swap") { swapIndex = +btn.dataset.ing; addFor = key; openMeals.add(key); rerender(); el.querySelector("#a-search")?.focus(); }
    else if (act === "add-remove") save(meals.setAddAmount(week(), +day, slot, +btn.dataset.ing, 0), sel("add-open"));
    else if (act === "tweak") {
      const ing = +btn.dataset.ing, dir = +btn.dataset.dir;
      save(meals.tweakIngredient(week(), +day, slot, ing, dir), `[data-act="tweak"][data-day="${day}"][data-slot="${slot}"][data-ing="${ing}"][data-dir="${dir}"]:not(:disabled)`);
    }
    else if (act === "reset") save(meals.resetMeal(week(), +day, slot), `[data-meal="${key}"] > summary`);
    else if (act === "topup-step") {
      const k = btn.dataset.row;
      openMeals.add(`${day}:extra${k}`);
      save(meals.stepTopup(week(), +day, +k, +btn.dataset.dir), `[data-act="topup-step"][data-day="${day}"][data-row="${k}"][data-dir="${btn.dataset.dir}"]:not(:disabled)`);
    }
  });

  el.addEventListener("submit", (e) => {
    const form = e.target;
    if (!form.classList?.contains("custom-form")) return;
    e.preventDefault();
    const badRow = customRows.findIndex((r) => !Number.isFinite(r.amount));
    if (badRow >= 0) { form.querySelector(`[data-amount="${badRow}"]`)?.focus(); return; }
    const raw = Object.fromEntries(new FormData(form));
    if (!String(raw.name).trim() && customRows.length) {
      const names = customRows.map((r) => { const f = foods.foodByNumber(r.nummer); return foods.isDrink(f) ? drinkName(f) : f.name.split(" ")[0]; });
      raw.name = [...new Set(names)].join(", ");
    }
    const { values, errors } = meals.validateCustom(raw);
    for (const k of ["kcal", "protein"]) {
      const err = form.querySelector(`#err-c-${k}`);
      err.hidden = !errors[k];
      err.textContent = errors[k] ?? "";
      form.querySelector(`#c-${k}`).toggleAttribute("aria-invalid", !!errors[k]);
    }
    const bad = ["kcal", "protein"].find((k) => errors[k]);
    if (bad) { form.querySelector(`#c-${bad}`).focus(); return; }
    const { day, slot } = form.dataset;
    if (customRows.length) values.rows = customRows.map((r) => ({ nummer: r.nummer, amount: r.amount, unit: r.unit, ...(Number.isFinite(r.abv) ? { abv: r.abv } : {}) }));
    mealplan.tick();
    log(day, slot, values);
  });
}
