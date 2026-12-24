// The user's changes to the dish catalog: stored edits, own dishes and which dishes are used.
// Storage shape: { items: { [id]: { slot, name, kcal, protein, fat, carbs, ingredients, meals?, kind? } },
//   visible: { [id]: boolean }, deleted?: { [id]: item }, topup?: id, topup2?: id }.
// Older data has `removed: { [id]: true }`; such dishes are simply switched off (see init).
import { get, set, setMany } from "./store.js";
import * as meals from "./meals.js";
import * as foods from "./foods.js";

const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

const categorySettings = () => get("dishCategorySettings") ?? {};
export const categories = () => categorySettings().categories ?? meals.DISH_CATEGORIES;
export const categoryChoice = (id) => categorySettings().choices?.[id] ?? "";

export function categoriesOf(dish) {
  const chosen = categoryChoice(dish.id);
  const ids = chosen ? [chosen] : meals.dishCategories(dish);
  const available = categories().filter((category) => ids.includes(category.id));
  return available.length ? available : [{ id: "utan", label: "Utan kategori" }];
}

export function saveCategory(id, name) {
  name = name.trim();
  const list = categories();
  if (!name || name.length > 35 || /^(alla|utan kategori|automatiskt)$/i.test(name)) return "Välj ett annat namn med 1–35 tecken.";
  if (list.some((category) => category.id !== id && category.label.toLocaleLowerCase("sv") === name.toLocaleLowerCase("sv"))) {
    return "Det finns redan en kategori med det namnet.";
  }
  const next = id ? list.map((category) => category.id === id ? { ...category, label: name } : category)
    : [...list, { id: `kategori-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`, label: name }];
  return set("dishCategorySettings", { ...categorySettings(), categories: next }) ? null : "Kunde inte spara kategorin.";
}

export function deleteCategory(id) {
  const choices = Object.fromEntries(Object.entries(categorySettings().choices ?? {}).map(([dish, current]) =>
    [dish, current === id ? "utan" : current]));
  return set("dishCategorySettings", { choices, categories: categories().filter((category) => category.id !== id) });
}

export function moveDish(id, category) {
  if (!meals.isListed(id) || (category && category !== "utan" && !categories().some((item) => item.id === category))) return false;
  const choices = { ...categorySettings().choices };
  if (category) choices[id] = category;
  else delete choices[id];
  return set("dishCategorySettings", { ...categorySettings(), choices });
}

// Applies the stored catalog. With the food database loaded each ingredient is classed as protein or side.
export function init() {
  meals.setAnalyzer(foods.isLoaded() ? foods.macrosOf : null);
  const cur = get("dishes");
  // "Borttagna" and "avstängda" are one thing now: switched off. Moved once, in memory and storage.
  if (isObject(cur) && isObject(cur.removed) && Object.keys(cur.removed).length) {
    const visible = { ...(isObject(cur.visible) ? cur.visible : {}) };
    for (const [id, v] of Object.entries(cur.removed)) if (v === true) visible[id] = false;
    const { removed: _r, ...rest } = cur;
    setMany({ dishes: { ...rest, visible } }); // if refused, the overlay still reads `removed` as off
    meals.applyDishes(get("dishes"));
    return;
  }
  meals.applyDishes(cur);
}

// Applies the change, updates planned weeks and stores both in one write. If storing fails the catalog
// goes back to what it was. `changed` is a set of dish ids whose days are re-fitted; `replace`
// ({ start, from, menu? }) swaps dishes that are no longer on offer out of the plan from that day on; with
// `menu` the everyday breakfast and the lunches are put in again too.
function commit(next, changed, replace) {
  const prev = get("dishes");
  meals.applyDishes(next);
  const planned = isObject(get("meals")) ? get("meals") : null;
  const fields = { dishes: next };
  if (planned) {
    let all = planned;
    if (changed.size) all = Object.fromEntries(Object.entries(all).map(([start, w]) => [start, meals.isWeek(w) && meals.resolves(w) ? meals.refitWeek(w, changed) : w]));
    // This week from today on, and any later week already planned.
    if (replace) {
      all = Object.fromEntries(Object.entries(all).map(([start, w]) => {
        if (start < replace.start || !meals.isWeek(w) || !meals.resolves(w)) return [start, w];
        const from = start === replace.start ? replace.from : 0;
        const next = meals.replaceHidden(w, from);
        return [start, replace.menu ? meals.setMenuFrom(next, from) : next];
      }));
    }
    if (all !== planned) fields.meals = all;
  }
  const ok = setMany(fields);
  if (!ok) meals.applyDishes(prev);
  return ok;
}

// New dish when `id` is null. Returns the id, or null if it could not be stored.
export function saveDish(id, slot, values, replace) {
  const cur = get("dishes") ?? {};
  const dishId = id ?? `egen-${Date.now().toString(36)}`;
  const next = { ...cur, items: { ...cur.items, [dishId]: { slot, ...values } } };
  return commit(next, new Set([dishId]), replace) ? dishId : null;
}

export function saveMealAsDish(slot, values, week, dayIndex, mealSlot) {
  const previous = get("dishes") ?? {};
  const id = `egen-${Date.now().toString(36)}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
  const next = { ...previous, items: { ...previous.items, [id]: { slot, ...values } } };
  meals.applyDishes(next);
  const updated = meals.useSavedRecipe(week, dayIndex, mealSlot, id);
  if (updated && setMany({ dishes: next, meals: { ...get("meals"), [week.start]: updated } })) return id;
  meals.applyDishes(previous);
  return null;
}

export function updateFromMeal(id, values, currentWeek, dayIndex, slot) {
  const original = meals.dishOf(id);
  const cur = get("dishes") ?? {};
  const archive = `recept-${crypto.randomUUID()}`;
  const { lines: _lines, ...snapshot } = original;
  const next = {
    ...cur,
    items: { ...cur.items, [id]: { slot: original.slot, ...values } },
    deleted: { ...cur.deleted, [archive]: snapshot },
  };
  const planned = { ...get("meals"), [currentWeek.start]: currentWeek };
  const preserve = (m) => m?.dish === id ? { ...m, dish: archive } : m;
  const changed = new Set([id]);
  meals.applyDishes(next);
  const weeks = Object.fromEntries(Object.entries(planned).map(([start, week]) => {
    if (!meals.isWeek(week) || !meals.resolves(week)) return [start, week];
    const days = week.days.map((day, d) => {
      const over = meals.dayOver(week, d);
      const rows = day.meals.map((m, i) => {
        const source = start === currentWeek.start && d === dayIndex && m.slot === slot;
        return m.dish === id && (source || over || meals.isPinned(week, d, i) || meals.isTouched(m)) ? preserve(m) : m;
      });
      return { ...day, meals: rows, ...(over && day.extra ? { extra: preserve(day.extra) } : {}),
        ...(over && day.extra2 ? { extra2: preserve(day.extra2) } : {}) };
    });
    return [start, meals.refitWeek({ ...week, days }, changed)];
  }));
  const ok = setMany({ dishes: next, meals: weeks });
  if (!ok) meals.applyDishes(cur);
  return ok;
}

// Puts a built-in dish back the way it shipped.
export function resetDish(id, replace) {
  const cur = get("dishes") ?? {};
  const { [id]: _gone, ...items } = cur.items ?? {};
  return commit({ ...cur, items }, new Set([id]), replace);
}

// A dish can be switched off while every meal it is offered for keeps enough dishes.
export const offBlock = (id) => {
  const d = meals.dishOf(id);
  if (!d) return "Rätten finns inte.";
  if (id === meals.breakfastId() && meals.DISHES.frukost.length > 1) return "Det är din vardagsfrukost. Välj en annan först.";
  if (meals.isVisible(id) && meals.lunchIds().includes(id)) return "Den är en av dina luncher. Byt lunch under Ändra menyn först.";
  if (meals.isVisible(id) && !d.meals.every((slot) => meals.DISHES[slot].length > meals.minDishes(slot))) {
    return `Minst ${meals.minDishes(d.slot)} rätter behövs här.`;
  }
  return null;
};
export const canHide = (id) => !offBlock(id);

export function setVisible(id, show, replace) {
  if (!show && !canHide(id)) return false;
  const cur = get("dishes") ?? {};
  return commit({ ...cur, visible: { ...cur.visible, [id]: show } }, new Set(), replace);
}

// Deletes any dish: gone from every list and never planned again. It is kept out of sight so days
// already planned with it still show it (and so Ångra can bring it back).
export function deleteDish(id, replace) {
  const cur = get("dishes") ?? {};
  if (!meals.isListed(id) || offBlock(id)) return false;
  if (meals.isBuiltIn(id)) return commit({ ...cur, gone: { ...cur.gone, [id]: true } }, new Set(), replace);
  const item = cur.items?.[id];
  if (!item) return false;
  const { [id]: _gone, ...items } = cur.items;
  return commit({ ...cur, items, deleted: { ...cur.deleted, [id]: item } }, new Set(), replace);
}

// Undoes deleteDish.
export function undeleteDish(id) {
  const cur = get("dishes") ?? {};
  if (cur.gone?.[id]) {
    const { [id]: _g, ...gone } = cur.gone;
    return commit({ ...cur, gone }, new Set([id]));
  }
  const item = cur.deleted?.[id];
  if (!item) return false;
  const { [id]: _gone, ...deleted } = cur.deleted;
  return commit({ ...cur, deleted, items: { ...cur.items, [id]: item } }, new Set([id]));
}

// The everyday breakfast; the days not changed by you get it from now on.
export function setBreakfast(id, replace) {
  if (!meals.fits(meals.dishOf(id), "frukost")) return false;
  const cur = get("dishes") ?? {};
  return commit({ ...cur, breakfast: id, visible: { ...cur.visible, [id]: true } }, new Set(), replace && { ...replace, menu: true });
}

// Lunch `k` of the menu: 0 = Monday to Thursday, 1 = Friday to Sunday.
export function setLunch(k, id, replace) {
  if (!meals.fits(meals.dishOf(id), "lunch")) return false;
  const cur = get("dishes") ?? {};
  const lunches = meals.lunchIds().map((x, i) => (i === k ? id : x));
  return commit({ ...cur, lunches, visible: { ...cur.visible, [id]: true } }, new Set(), replace && { ...replace, menu: true });
}
