// state.js — the angler's persistent ledger: coins, creel, codex, tackle,
// harbour orders, feats, and the released fish who remember you.
// Saved to localStorage; a fresh ledger starts with the starter kit.

import { GROUNDS, SPECIES, TACKLE, STARTER, FEATS, ORDER_GIVERS, WEATHERS, RANKS, FISH_NAMES } from './data.js';

const SAVE_KEY = 'tide-ledger-save-v1';

// Small deterministic RNG so screenshot staging and tests are reproducible.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const speciesById = Object.fromEntries(SPECIES.map(s => [s.id, s]));
export const groundById = Object.fromEntries(GROUNDS.map(g => [g.id, g]));
export const tackleById = Object.fromEntries(TACKLE.map(t => [t.id, t]));

export function freshState() {
  return {
    day: 1,
    minutes: 6 * 60,            // 06:00, first light
    weather: 'sunny',
    groundId: 'pond',
    coins: 40,
    xp: 0,
    owned: [],                  // tackle upgrade ids bought
    equip: { rod: STARTER.rod.id, line: STARTER.line.id, bait: STARTER.bait.id },
    creel: [],                  // kept fish awaiting sale: {speciesId,size,value,day}
    codex: {},                  // speciesId -> {count,best,firstDay}
    released: [],               // named fish at large: {name,speciesId,size,groundId,times,day}
    orders: [],                 // {giver,line,speciesId,need,have,reward,done}
    feats: [],                  // earned feat ids
    log: [],                    // recent ledger lines {day,text,kind}
    stats: { caught:0, kept:0, released:0, reunions:0, earned:0, bestSize:0, bestDay:0, species:0 },
    today: { caught:0, earned:0, best:0, bestName:'' },
    muted: false,
    castCount: 0,
    streak: 0,                  // consecutive landed fish; boosts value
    derby: null,                // {castsLeft, score, landed} while a derby runs
    derbyBest: 0,
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || typeof s.day !== 'number' || !s.stats) return null;
    return Object.assign(freshState(), s);
  } catch { return null; }
}

export function saveState(state) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* private mode */ }
}

export function rankOf(state) {
  let cur = RANKS[0];
  for (const r of RANKS) if (state.xp >= r.xp) cur = r;
  const next = RANKS.find(r => r.xp > state.xp) || null;
  return { ...cur, next };
}

export function daypartOf(minutes) {
  const h = minutes / 60;
  if (h < 9) return 'dawn';
  if (h < 17) return 'day';
  if (h < 20) return 'dusk';
  return 'night';
}

// The living tide: a six-hour cycle. Flood water brings fish inshore and
// feeding; low water stills the harbour. Deep species ride the high tide.
export function tideOf(minutes) {
  const phase = ((minutes % 360) + 360) % 360 / 360;
  if (phase < 0.25) return { id: 'flood', name: 'Flood tide', icon: '⇑', bite: 1.2, note: 'Water rising, fish moving inshore to feed.' };
  if (phase < 0.5) return { id: 'high', name: 'High tide', icon: '▲', bite: 1.1, note: 'Full water over the banks; deep fish cruise close.' };
  if (phase < 0.75) return { id: 'ebb', name: 'Ebb tide', icon: '⇓', bite: 1.05, note: 'Water drawing out, bait washing off the flats.' };
  return { id: 'low', name: 'Low tide', icon: '▼', bite: 0.85, note: 'Slack, shallow water. The harbour holds its breath.' };
}

export function clockText(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(Math.floor(m % 60)).padStart(2, '0');
  return `${hh}:${mm}`;
}

// Resolve equipped tackle into the numbers the fishing logic consumes.
export function tackleStats(state) {
  const rod = state.equip.rod === STARTER.rod.id ? STARTER.rod : tackleById[state.equip.rod];
  const line = state.equip.line === STARTER.line.id ? STARTER.line : tackleById[state.equip.line];
  const bait = state.equip.bait === STARTER.bait.id ? STARTER.bait : tackleById[state.equip.bait];
  let luck = 1;
  for (const id of state.owned) {
    const t = tackleById[id];
    if (t && t.kind === 'boat') luck = Math.max(luck, t.luck);
  }
  return {
    rod, line, bait, luck,
    power: rod.power, control: rod.control,
    tensionCap: line.cap, bite: bait.bite, baitFamily: bait.family,
  };
}

export function logLine(state, text, kind = 'info') {
  state.log.unshift({ day: state.day, text, kind });
  if (state.log.length > 60) state.log.length = 60;
}

// Three fresh harbour orders each morning, scaled to what the angler can reach.
export function rollOrders(state, rng) {
  const rank = rankOf(state).rank;
  const reachable = SPECIES.filter(sp =>
    sp.grounds.some(gid => groundById[gid].unlock <= rank) && sp.rarity <= 3);
  const orders = [];
  const used = new Set();
  for (let i = 0; i < 3; i++) {
    let sp = reachable[Math.floor(rng() * reachable.length)];
    let guard = 0;
    while (used.has(sp.id) && guard++ < 20) sp = reachable[Math.floor(rng() * reachable.length)];
    used.add(sp.id);
    const giver = ORDER_GIVERS[Math.floor(rng() * ORDER_GIVERS.length)];
    const need = 1 + Math.floor(rng() * 3);
    orders.push({
      giver: giver.who, line: giver.line, speciesId: sp.id,
      need, have: 0, reward: Math.round(sp.value * need * 1.8) + 10, done: false,
    });
  }
  state.orders = orders;
}

export function rollWeather(rng) {
  const r = rng();
  if (r < 0.45) return 'sunny';
  if (r < 0.7) return 'breeze';
  if (r < 0.88) return 'rain';
  return 'fog';
}

export const weatherOf = id => WEATHERS.find(w => w.id === id) || WEATHERS[0];

// Record a landed fish in the codex; returns {isNew,isRecord}.
export function recordCatch(state, speciesId, size) {
  const entry = state.codex[speciesId];
  const isNew = !entry;
  const isRecord = !entry || size > entry.best;
  if (isNew) state.codex[speciesId] = { count: 1, best: size, firstDay: state.day };
  else { entry.count++; entry.best = Math.max(entry.best, size); }
  state.stats.species = Object.keys(state.codex).length;
  state.stats.bestSize = Math.max(state.stats.bestSize, size);
  return { isNew, isRecord };
}

// The hook mechanic: a released fish gets a name, grows while it is free,
// and may come back bolder — bigger, worth more, and harder to land.
export function releaseFish(state, fish, rng) {
  const taken = new Set(state.released.map(f => f.name));
  const free = FISH_NAMES.filter(n => !taken.has(n));
  const name = fish.name || free[Math.floor(rng() * free.length)] || 'Nameless';
  const existing = state.released.find(f => f.name === name);
  if (existing) {
    existing.size = fish.size;
    existing.times++;
    existing.day = state.day;
    existing.groundId = state.groundId;
  } else {
    state.released.push({
      name, speciesId: fish.speciesId, size: fish.size,
      groundId: state.groundId, times: 1, day: state.day,
    });
  }
  state.stats.released++;
  return name;
}

// Overnight, every released fish grows a little and gets bolder.
export function growReleased(state) {
  for (const f of state.released) {
    const sp = speciesById[f.speciesId];
    const cap = sp.size[1] * 1.25;
    f.size = Math.min(cap, Math.round(f.size * 1.06 + 1));
  }
}

// Check feats after any meaningful event; returns newly earned feats.
export function checkFeats(state) {
  const earned = [];
  for (const feat of FEATS) {
    if (!state.feats.includes(feat.id) && feat.test(state.stats)) {
      state.feats.push(feat.id);
      earned.push(feat);
      state.coins += 25;
      logLine(state, `Feat earned: ${feat.name} (+25 coins)`, 'feat');
    }
  }
  return earned;
}

export function addXp(state, amount) {
  const before = rankOf(state).rank;
  state.xp += amount;
  const after = rankOf(state);
  return after.rank > before ? after : null;
}
