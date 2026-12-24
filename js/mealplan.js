// The stored meal week. Storage: meals = { [monday]: week }.
import { get, set } from "./store.js";
import * as plan from "./plan.js";
import * as meals from "./meals.js";
import * as checkin from "./checkin.js";
import * as clock from "./clock.js";

// Tells the planner what time it is: meals whose time has passed count as eaten as planned.
export function tick() {
  const n = clock.now();
  meals.setNow(clock.todayIso(), n.getHours() * 60 + n.getMinutes());
}

const KEEP_WEEKS = 12; // older weeks are dropped so storage stays small

const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

export const currentTarget = checkin.currentTarget;

export const weekStart = (todayIso) => plan.mondayOf(plan.parseIso(todayIso));

export function prevWeekStart(start) {
  const d = plan.parseIso(start);
  d.setDate(d.getDate() - 7);
  return plan.isoDate(d);
}

export function nextWeekStart(start) {
  const d = plan.parseIso(start);
  d.setDate(d.getDate() + 7);
  return plan.isoDate(d);
}

const allWeeks = () => (isObject(get("meals")) ? get("meals") : {});

// Stores one week; old weeks beyond KEEP_WEEKS are dropped. Returns false if storage refused.
export function saveWeek(week) {
  const next = { ...allWeeks(), [week.start]: week };
  const keep = Object.keys(next).sort().slice(-KEEP_WEEKS);
  return set("meals", Object.fromEntries(keep.map((k) => [k, next[k]])));
}

// The stored week is reused while every dish still resolves. A new target (weigh-in or profile) keeps the
// dishes and re-fits the amounts. A week stored by an older planner keeps the days that are over and plans the
// rest again. A week that can't be read is planned from scratch.
export function weekMeals(start, target) {
  const cur = allWeeks()[start];
  const usable = meals.isWeek(cur) && meals.resolves(cur);
  if (usable && cur.v === meals.PLAN_VERSION && cur.target.kcal === target.kcal && cur.target.protein === target.protein) return cur;
  const week = !usable ? meals.generateWeek(start, target)
    : cur.v === meals.PLAN_VERSION ? meals.retarget(cur, target)
      : meals.migrateWeek(cur, target);
  // Without the food database (it failed to load) dishes are not split into protein and sides; such a plan
  // is shown but not stored, so it is made properly once the database is there.
  if (meals.hasAnalyzer()) saveWeek(week);
  return week;
}

// Quick picks for "Annat" and "Åt något extra": what you logged before (latest first), then common ones.
// Rough numbers for an ordinary portion.
const COMMON = {
  meal: [["Pizza", 1000, 45], ["Hamburgare och pommes", 950, 35], ["Kebabtallrik", 1000, 45], ["Tacos", 700, 35], ["Smörgåsar", 400, 20], ["Sushi", 600, 25]],
  snack: [["Proteinbar", 200, 20], ["Frukt", 90, 1], ["Nötter", 300, 10], ["Kaffebröd", 300, 5], ["Godis", 350, 2], ["Chips", 500, 6], ["Glass", 250, 4], ["Öl 50 cl", 220, 2]],
};
const PICKS_MAX = 8;
export function quickPicks(kind) {
  const logged = Object.entries(allWeeks()).sort(([a], [b]) => b.localeCompare(a)).flatMap(([, w]) => (meals.isWeek(w) ? [...w.days].reverse() : []))
    .flatMap((day) => (kind === "snack" ? [...meals.snacksOf(day)] : day.meals.map((m) => m.custom).filter(Boolean)).reverse());
  const named = logged.filter((x) => x.name && !x.unnamed && !/^något (annat|extra)$/i.test(x.name));
  const by = new Map();
  for (const x of [...named, ...COMMON[kind].map(([name, kcal, protein]) => ({ name, kcal, protein }))]) {
    const key = x.name.toLocaleLowerCase("sv");
    if (!by.has(key)) by.set(key, { name: x.name, kcal: x.kcal, protein: x.protein });
  }
  return [...by.values()].slice(0, PICKS_MAX);
}
