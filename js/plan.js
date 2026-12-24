// Weekly training plan: template, week creation and the (derived) schedule. No DOM, no storage.
export const DAYS = ["Måndag", "Tisdag", "Onsdag", "Torsdag", "Fredag", "Lördag", "Söndag"];
export const SHORT_DAYS = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];

export const DAILY_MIN = { pullups: 10, pushups: 50 };

// Each pass has fixed slots (one per muscle group / movement). You pick which exercise fills a slot,
// but a slot can never be empty or doubled, so the pass stays balanced. First option is the default.
// The exercises are common ones for a home gym: barbell, dumbbells, bench, pull-up bar and bands.
// Slot order = exercise order in the stored week. Which pass is done on which day is the template.
const ex = (id, name, sets, reps) => ({ id, name, sets, reps });
export const CATALOG = [
  { id: "push", title: "Push", slots: [
    { id: "push-bröst", label: "Bröst", options: [
      ex("incline-hantelpress", "Incline hantelpress", 4, "8–10"),
      ex("bänkpress-skivstång", "Bänkpress med skivstång", 4, "8"),
      ex("golvpress-hantlar", "Golvpress med hantlar", 4, "10"),
      ex("bänkpress-hantlar", "Bänkpress med hantlar", 4, "8–10"),
      ex("incline-skivstång", "Incline bänkpress med skivstång", 4, "8"),
      ex("hantelflyes", "Hantelflyes", 3, "12"),
      ex("incline-flyes", "Incline hantelflyes", 3, "12"),
      ex("golvpress-skivstång", "Golvpress med skivstång", 4, "8"),
      ex("squeeze-press", "Squeeze press med hantlar", 3, "10"),
      ex("armhävningar-viktade", "Armhävningar med extra vikt", 4, "10"),
      ex("armhävningar-upphöjda", "Armhävningar med fötterna högt", 4, "12"),
      ex("dips-bröst", "Dips, framåtlutad", 3, "8"),
    ] },
    { id: "push-axlar", label: "Axlar", options: [
      ex("militärpress-skivstång", "Militärpress med skivstång", 3, "8"),
      ex("axelpress-hantlar", "Axelpress med hantlar", 3, "10"),
      ex("pike-armhävningar", "Pike-armhävningar", 3, "10"),
      ex("arnoldpress", "Arnoldpress", 3, "10"),
      ex("push-press", "Push press med skivstång", 4, "6"),
      ex("sittande-axelpress", "Sittande axelpress med hantlar", 3, "8–10"),
      ex("enarms-axelpress", "Enarms axelpress med hantel", 3, "8"),
      ex("z-press", "Z-press", 3, "8"),
      ex("landmine-press", "Landmine press", 3, "10"),
      ex("framåtlyft", "Framåtlyft med hantlar", 3, "12"),
    ] },
    { id: "push-sidoaxlar", label: "Sidoaxlar", options: [
      ex("sidolyft-hantlar", "Sidolyft med hantlar", 3, "12"),
      ex("upprätt-rodd", "Upprätt rodd med skivstång", 3, "10"),
      ex("sidolyft-lutande", "Lutande sidolyft med hantel", 3, "12"),
      ex("sidolyft-sittande", "Sittande sidolyft", 3, "12"),
      ex("sidolyft-band", "Sidolyft med gummiband", 3, "15"),
      ex("sidolyft-paus", "Sidolyft med paus i toppen", 3, "10"),
      ex("upprätt-rodd-hantlar", "Upprätt rodd med hantlar", 3, "12"),
      ex("y-lyft", "Y-lyft med lätta hantlar", 3, "12"),
    ] },
    { id: "push-triceps", label: "Triceps", options: [
      ex("french-press", "Triceps french press", 3, "10"),
      ex("triceps-över-huvudet", "Triceps över huvudet med hantel", 3, "10"),
      ex("smal-bänkpress", "Smal bänkpress", 3, "8"),
      ex("dips-stolar", "Dips mellan stolar", 3, "12"),
      ex("skullcrushers-hantlar", "Skullcrushers med hantlar", 3, "10"),
      ex("kickbacks", "Triceps kickbacks", 3, "12"),
      ex("diamantarmhävningar", "Diamantarmhävningar", 3, "10"),
      ex("tate-press", "Tate press", 3, "10"),
      ex("triceps-band", "Triceps pressdown med gummiband", 3, "15"),
      ex("jm-press", "JM press med skivstång", 3, "8"),
      ex("triceps-enarm", "Enarms triceps över huvudet", 3, "10"),
    ] },
  ] },
  { id: "distans", title: "Distans", cardio: true, slots: [
    { id: "distans", label: "Kondition", options: [
      ex("distanslöpning", "Distanslöpning, lugnt tempo", 1, "40 min"),
      ex("cykling", "Cykling, lugnt tempo", 1, "50 min"),
      ex("promenad", "Rask promenad", 1, "60 min"),
    ] },
  ] },
  { id: "pull", title: "Pull", slots: [
    { id: "pull-rodd", label: "Rygg, tung rodd", options: [
      ex("skivstångsrodd", "Skivstångsrodd", 4, "8"),
      ex("hantelrodd-böjd", "Hantelrodd, böjd framåt", 4, "10"),
      ex("pendlay-rodd", "Pendlay-rodd", 4, "6"),
      ex("skivstångsrodd-underhand", "Skivstångsrodd med underhandsgrepp", 4, "8"),
      ex("t-bar-rodd", "T-bar-rodd med skivstång", 4, "8"),
      ex("bröststödd-rodd", "Bröststödd hantelrodd på bänk", 4, "10"),
      ex("sälrodd", "Sälrodd med skivstång", 4, "8"),
      ex("marklyft", "Marklyft", 4, "5"),
      ex("rack-pull", "Marklyft från upphöjning", 4, "6"),
    ] },
    { id: "pull-rygg2", label: "Rygg, komplettering", options: [
      ex("enarmsrodd", "Enarmsrodd med hantel", 3, "10"),
      ex("pullups", "Pull-ups", 3, "5–8"),
      ex("chinups", "Chins", 3, "5–8"),
      ex("pullups-breda", "Breda pull-ups", 3, "5–8"),
      ex("pullups-neutrala", "Pull-ups med neutralt grepp", 3, "5–8"),
      ex("pullups-viktade", "Pull-ups med extra vikt", 3, "5"),
      ex("pullups-negativa", "Negativa pull-ups", 3, "5"),
      ex("inverterad-rodd", "Inverterad rodd under skivstång", 3, "10"),
      ex("pullover", "Pullover med hantel", 3, "12"),
      ex("kroc-rodd", "Kroc-rodd", 3, "15"),
      ex("latsdrag-band", "Latsdrag med gummiband", 3, "15"),
      ex("shrugs", "Shrugs med hantlar", 3, "12"),
    ] },
    { id: "pull-bakaxel", label: "Bakre axel", options: [
      ex("bakre-axel-hantlar", "Bakre axel med hantlar", 3, "12"),
      ex("band-pull-apart", "Band pull-aparts", 3, "15"),
      ex("omvända-flyes-bänk", "Omvända flyes mot lutande bänk", 3, "12"),
      ex("facepulls-band", "Face pulls med gummiband", 3, "15"),
      ex("bakre-axel-rodd", "Bred hantelrodd för bakre axel", 3, "12"),
      ex("bakre-axel-skivstång", "Bred skivstångsrodd mot bröstet", 3, "10"),
      ex("bakre-axel-enarm", "Enarms omvänd flye", 3, "12"),
      ex("prone-y", "Y-lyft liggande på bänk", 3, "12"),
    ] },
    { id: "pull-biceps", label: "Biceps", options: [
      ex("bicepscurl", "Bicepscurl", 3, "10"),
      ex("hammarcurl", "Hammarcurl", 3, "10"),
      ex("skivstångscurl", "Curl med skivstång", 3, "10"),
      ex("incline-curl", "Incline-curl på bänk", 3, "10"),
      ex("koncentrationscurl", "Koncentrationscurl", 3, "10"),
      ex("zottman-curl", "Zottman-curl", 3, "10"),
      ex("spider-curl", "Spider-curl", 3, "10"),
      ex("omvänd-curl", "Omvänd curl med skivstång", 3, "10"),
      ex("drag-curl", "Drag curl med skivstång", 3, "10"),
      ex("korscurl", "Hammarcurl tvärs över kroppen", 3, "10"),
      ex("curl-21", "21:or med skivstång", 3, "21"),
      ex("curl-band", "Bicepscurl med gummiband", 3, "15"),
    ] },
  ] },
  { id: "intervaller", title: "Intervaller", cardio: true, slots: [
    { id: "intervaller", label: "Kondition", options: [
      ex("intervaller-löpning", "Löpintervall: 1 min hårt, 2 min lugnt", 6, "1 min"),
      ex("intervaller-cykel", "Cykelintervall: 1 min hårt, 2 min lugnt", 6, "1 min"),
      ex("backintervaller", "Backintervall: 30 s uppför, gå ner", 8, "30 s"),
    ] },
  ] },
  { id: "legs", title: "Legs", slots: [
    { id: "legs-knäböj", label: "Knäböj", options: [
      ex("knäböj-skivstång", "Knäböj med skivstång", 4, "8"),
      ex("goblet-squat", "Goblet squat med hantel", 4, "10"),
      ex("knäböj-hantlar", "Knäböj med hantlar", 4, "10"),
      ex("frontböj", "Frontböj med skivstång", 4, "6"),
      ex("pausböj", "Knäböj med paus i botten", 4, "6"),
      ex("boxböj", "Boxböj", 4, "8"),
      ex("sumoböj-hantel", "Sumoböj med hantel", 4, "10"),
      ex("knäböj-upphöjda-hälar", "Knäböj med upphöjda hälar", 4, "10"),
      ex("zercher-böj", "Zercher-knäböj", 4, "8"),
      ex("tempoböj", "Knäböj med långsam sänkning", 4, "8"),
    ] },
    { id: "legs-höft", label: "Höft och bakre lår", options: [
      ex("rdl-skivstång", "Romanian deadlift med skivstång", 3, "8"),
      ex("rdl-hantlar", "Romanian deadlift med hantlar", 3, "10"),
      ex("rdl-enben", "Enbens Romanian deadlift", 3, "8"),
      ex("hip-thrust", "Hip thrust", 3, "10"),
      ex("marklyft-raka", "Marklyft med raka ben", 3, "8"),
      ex("sumomarklyft", "Sumomarklyft", 3, "6"),
      ex("good-mornings", "Good mornings", 3, "10"),
      ex("höftlyft-skivstång", "Höftlyft från golv med skivstång", 3, "10"),
      ex("höftlyft-enben", "Enbens höftlyft", 3, "12"),
      ex("hantelsving", "Sving med hantel", 3, "15"),
      ex("lårcurl-hantel", "Liggande lårcurl med hantel", 3, "12"),
      ex("nordic-curl", "Nordic hamstring curl", 3, "5"),
    ] },
    { id: "legs-enben", label: "Enbensövning", options: [
      ex("utfall-hantlar", "Utfall med hantlar", 3, "10"),
      ex("split-squat", "Bulgarian split squat", 3, "8"),
      ex("enbens-knäböj", "Enbens-knäböj med hantel", 3, "6"),
      ex("gångutfall", "Gångutfall", 3, "12"),
      ex("bakåtutfall", "Bakåtutfall med hantlar", 3, "10"),
      ex("step-ups", "Step-ups med hantlar", 3, "10"),
      ex("sidoutfall", "Sidoutfall med hantel", 3, "10"),
      ex("korsade-utfall", "Korsade bakåtutfall", 3, "10"),
      ex("utfall-skivstång", "Utfall med skivstång", 3, "8"),
      ex("split-squat-golv", "Split squat på golv", 3, "10"),
      ex("skridskoböj", "Skridskoböj", 3, "8"),
    ] },
    { id: "legs-vader", label: "Vader", options: [
      ex("vadlyft", "Vadlyft", 3, "15"),
      ex("vadlyft-enben", "Enbens vadlyft", 3, "12"),
      ex("vadlyft-sittande", "Sittande vadlyft med hantlar", 3, "15"),
      ex("vadlyft-skivstång", "Vadlyft med skivstång", 3, "12"),
      ex("vadlyft-kant", "Vadlyft på trappsteg", 3, "15"),
      ex("vadlyft-paus", "Vadlyft med paus i toppen", 3, "12"),
      ex("tibialyft", "Tålyft för framsida underben", 3, "15"),
    ] },
  ] },
];

export const passType = (id) => CATALOG.find((p) => p.id === id);

// Pass type per weekday (0 = Monday), null = rest day.
export const DEFAULT_TEMPLATE = ["push", "distans", "pull", "intervaller", "legs", null, null];

// Stored templates may be damaged; anything that is not seven known pass types or nulls is the default.
export const normTemplate = (t) =>
  Array.isArray(t) && t.length === 7 && t.every((x) => x === null || !!passType(x)) ? t : DEFAULT_TEMPLATE;

// Progression. Every exercise has a `step` (0 = catalog start). Two full weeks in a row raise it by one.
// Strength: reps climb through the range first (a lone number n counts as n..n+2); passing the top
// resets reps to the bottom and asks for more weight. Weights are not logged, so the note only says
// how much more than the starting weight. Cardio: more minutes, or one more interval, up to a cap.
const CARDIO = {
  "distanslöpning": { kind: "minutes", base: 40, by: 5, max: 60 },
  "cykling": { kind: "minutes", base: 50, by: 5, max: 75 },
  "promenad": { kind: "minutes", base: 60, by: 5, max: 90 },
  "intervaller-löpning": { kind: "sets", by: 1, max: 10 },
  "intervaller-cykel": { kind: "sets", by: 1, max: 10 },
  "backintervaller": { kind: "sets", by: 1, max: 12 },
};
const BODYWEIGHT = new Set(["pike-armhävningar", "dips-stolar", "pullups", "chinups", "band-pull-apart",
  "armhävningar-viktade", "armhävningar-upphöjda", "dips-bröst", "sidolyft-band", "diamantarmhävningar", "triceps-band",
  "pullups-breda", "pullups-neutrala", "pullups-viktade", "pullups-negativa", "inverterad-rodd", "latsdrag-band",
  "facepulls-band", "curl-band", "höftlyft-enben", "nordic-curl", "skridskoböj", "vadlyft-kant", "vadlyft-paus", "tibialyft"]);
const KG_PER_TIER = 2.5;
export const WEEKS_FOR_STEP = 2;

const repRange = (reps) => {
  const m = /^(\d+)(?:–(\d+))?$/.exec(reps);
  return m ? [+m[1], m[2] ? +m[2] : +m[1] + 2] : null;
};
const kg = (n) => String(n).replace(".", ",");

export function levelOf(option, step = 0) {
  const c = CARDIO[option.id];
  if (c?.kind === "minutes") return { sets: option.sets, reps: `${Math.min(c.base + c.by * step, c.max)} min` };
  if (c?.kind === "sets") return { sets: Math.min(option.sets + c.by * step, c.max), reps: option.reps };
  const range = repRange(option.reps);
  if (!range || step <= 0) return { sets: option.sets, reps: option.reps };
  const [lo, hi] = range;
  const width = hi - lo + 1, tier = Math.floor(step / width), off = step % width;
  const total = kg(tier * KG_PER_TIER);
  let note;
  if (tier > 0) {
    const how = BODYWEIGHT.has(option.id) ? "extra vikt eller långsammare tempo" : `+${total} kg mot startvikten`;
    note = off === 0 ? `Höj vikten: ${how}` : `Behåll vikten: ${how}`;
  }
  return { sets: option.sets, reps: String(lo + off), ...(note && { note }) };
}

const pick = (slot, id) => slot.options.find((o) => o.id === id) ?? slot.options[0];
const fill = (slot, o, progress = {}) => {
  const { sets, reps, note } = levelOf(o, progress[o.id]?.step ?? 0);
  return { slot: slot.id, id: o.id, name: o.name, sets, reps, ...(note && { note }) };
};

// choices = { slotId: optionId }, your latest pick per slot; unknown ids fall back to the default.
// progress = { exerciseId: { step, streak } }.
function buildPass(typeId, choices = {}, progress = {}) {
  const p = passType(typeId);
  if (!p) return null;
  return { type: p.id, title: p.title, exercises: p.slots.map((slot) => fill(slot, pick(slot, choices[slot.id]), progress)) };
}

// The week's plan has one entry per weekday: a pass, or null for a rest day.
const buildPlan = (template, choices, progress) => normTemplate(template).map((t) => buildPass(t, choices, progress));

export const isCardio = (pass) => !!passType(pass?.type)?.cardio;

const pad = (n) => String(n).padStart(2, "0");
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseIso(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return isoDate(d) === s ? d : null;
}

export function mondayOf(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDate(d);
}

// Day index (0 = Monday) of `today` inside the week starting at `start`; may fall outside 0..6.
export function dayIndex(start, today) {
  const a = parseIso(start), b = parseIso(today);
  return Math.round((b - a) / 86400000);
}

export function createWeek(start, choices = {}, progress = {}, template = DEFAULT_TEMPLATE) {
  return { start, plan: buildPlan(template, choices, progress), done: {}, doneOn: {} };
}

const exerciseDone = (week, p, e) => {
  const sets = week.plan[p].exercises[e].sets;
  for (let s = 0; s < sets; s++) if (!week.done[setKey(p, e, s)]) return false;
  return sets > 0;
};

// Folds one finished week into the progress: a fully checked exercise extends its streak (and steps up
// at WEEKS_FOR_STEP), anything else resets it, and so does an exercise that was not in the week.
// An exercise done on several days this week only counts as full if every one of them was.
export function evaluateWeek(week, progress) {
  const full = {};
  week.plan.forEach((pass, p) => pass?.exercises.forEach((ex, e) => {
    full[ex.id] = (full[ex.id] ?? true) && exerciseDone(week, p, e);
  }));
  const next = {};
  for (const [id, v] of Object.entries(progress)) next[id] = { ...v, streak: 0 };
  for (const [id, ok] of Object.entries(full)) {
    const cur = progress[id] ?? { step: 0, streak: 0 };
    if (!ok) next[id] = { step: cur.step, streak: 0 };
    else if (cur.streak + 1 >= WEEKS_FOR_STEP) next[id] = { step: cur.step + 1, streak: 0 };
    else next[id] = { step: cur.step, streak: cur.streak + 1 };
  }
  return next;
}

// Called once when a new week is about to be created. Evaluates last week (if it exists and has not
// been counted yet); with no last week the streaks reset, since a gap breaks "two weeks in a row".
export function advance(weeks, progress, start) {
  const d = parseIso(start);
  d.setDate(d.getDate() - 7);
  const prevStart = isoDate(d), prev = weeks[prevStart] && upgradeWeek(weeks[prevStart]);
  if (!prev) return { weeks, progress: evaluateWeek({ plan: [], done: {} }, progress) };
  if (prev.evaluated) return { weeks, progress };
  return { weeks: { ...weeks, [prevStart]: { ...prev, evaluated: true } }, progress: evaluateWeek(prev, progress) };
}

// Older stored weeks: before slots existed (no `slot` on exercises) the plan is rebuilt with defaults;
// before pass types existed the plan had five passes, one per weekday from Monday. Exercise order and
// set counts match, so checked sets stay valid in both cases.
export function upgradeWeek(week, choices = {}, progress = {}) {
  if (week.plan?.length === 7) return week;
  const doneOn = week.doneOn ?? {};
  if (!week.plan?.[0]?.exercises?.[0]?.slot) return { ...week, plan: buildPlan(DEFAULT_TEMPLATE, choices, progress), doneOn };
  const plan = DEFAULT_TEMPLATE.map((t, d) => (week.plan[d] ? { type: t, ...week.plan[d] } : null));
  return { ...week, plan, doneOn };
}

const clearDay = (week, day) => {
  const done = { ...week.done };
  for (const k of Object.keys(done)) if (k.startsWith(`${day}:`)) delete done[k];
  const doneOn = { ...week.doneOn };
  delete doneOn[day];
  return { done, doneOn };
};

// Swap the exercise in one slot. Checked sets of that exercise are cleared (the sets differ).
export function applyChoice(week, day, exIdx, optionId, progress = {}) {
  const pass = week.plan[day];
  const slot = passType(pass?.type)?.slots[exIdx];
  const option = slot?.options.find((o) => o.id === optionId);
  if (!option) return week;
  const plan = week.plan.map((p, i) => i !== day ? p : {
    ...p, exercises: p.exercises.map((e, j) => (j === exIdx ? fill(slot, option, progress) : e)),
  });
  const done = { ...week.done };
  for (const k of Object.keys(done)) if (k.startsWith(`${day}:${exIdx}:`)) delete done[k];
  const doneOn = { ...week.doneOn };
  const next = { ...week, plan, done, doneOn };
  if (!passProgress(next, day).complete) delete doneOn[day];
  return next;
}

// Puts other pass types on the week's days (template: one type id or null per day). Days that keep
// their type are untouched; a changed day starts over with no checked sets.
export function applyTemplate(week, template, choices = {}, progress = {}) {
  const t = normTemplate(template);
  let next = week;
  t.forEach((type, d) => {
    if ((next.plan[d]?.type ?? null) === type) return;
    const cleared = clearDay(next, d);
    next = { ...next, ...cleared, plan: next.plan.map((p, i) => (i === d ? buildPass(type, choices, progress) : p)) };
  });
  return next;
}

export const templateOf = (week) => week.plan.map((p) => p?.type ?? null);

export const setKey = (day, ex, set) => `${day}:${ex}:${set}`;

export function passProgress(week, day) {
  const pass = week.plan[day];
  let total = 0, done = 0;
  pass?.exercises.forEach((ex, e) => {
    for (let s = 0; s < ex.sets; s++) {
      total++;
      if (week.done[setKey(day, e, s)]) done++;
    }
  });
  return { total, done, complete: total > 0 && done === total };
}

// Check/uncheck one set. A pass that becomes complete remembers the day it was finished on, so it
// stays there instead of jumping back to its original day.
export function applyToggle(week, key, checked, todayIdx) {
  const done = { ...week.done };
  if (checked) done[key] = true; else delete done[key];
  const doneOn = { ...week.doneOn };
  const day = Number(key.split(":")[0]);
  const next = { ...week, done, doneOn };
  if (passProgress(next, day).complete) doneOn[day] = Math.min(Math.max(todayIdx, 0), 6);
  else delete doneOn[day];
  return next;
}

// Marks every set of the pass from `day` as done (or none of them). `shownOn` is the day the pass was
// shown on when it was marked, so it stays there.
export function applyPassDone(week, day, isDone, shownOn) {
  const pass = week.plan[day];
  if (!pass) return week;
  const { done, doneOn } = clearDay(week, day);
  if (isDone) {
    pass.exercises.forEach((ex, e) => { for (let s = 0; s < ex.sets; s++) done[setKey(day, e, s)] = true; });
    doneOn[day] = Math.min(Math.max(shownOn, 0), 6);
  }
  return { ...week, done, doneOn };
}

// Which passes sit on which day. A pass finished on another day stays where it was finished. A pass
// from an earlier day that is not complete moves to the next day this week that has no pass of its
// own (and no moved pass yet). If there is none it stays put.
// Returns { byDay: [[day, ...] x7], movedTo: { day: day } }; entries are the pass's own (home) day.
export function schedule(week, todayIdx) {
  const byDay = Array.from({ length: 7 }, (_, d) => (week.plan[d] ? [d] : []));
  const movedTo = {};
  const move = (p, d) => {
    byDay[p] = byDay[p].filter((x) => x !== p);
    byDay[d].push(p);
    movedTo[p] = d;
  };
  for (let p = 0; p < 7; p++) {
    const d = week.doneOn?.[p];
    if (week.plan[p] && d !== undefined && d !== p && passProgress(week, p).complete) move(p, d);
  }
  for (let p = 0; p < 7 && p < todayIdx; p++) {
    if (!week.plan[p] || movedTo[p] !== undefined || passProgress(week, p).complete) continue;
    for (let d = Math.max(todayIdx, 0); d < 7; d++) {
      if (byDay[d].length) continue;
      move(p, d);
      break;
    }
  }
  return { byDay, movedTo };
}
