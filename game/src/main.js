// main.js — boot, input, the day clock, and every consequence of landing a
// fish: codex, creel, orders, feats, rank-ups, and the released fish who
// remember you. The water itself lives in fishing.js; the ledger in ui.js.

import { GROUNDS } from './data.js';
import {
  freshState, loadState, saveState, makeRng, groundById, tackleById,
  recordCatch, releaseFish, growReleased, checkFeats, addXp, logLine,
  rollOrders, rollWeather, weatherOf, daypartOf,
} from './state.js';
import { Fishing } from './fishing.js';
import { UI } from './ui.js';
import { ensureAudio, setMuted, setAmbienceLevel, sfx } from './audio.js';
import { stagedState, stageScene } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || (Date.now() % 2147483647);
const rng = makeRng(seed);

let state;
if (shot) {
  state = stagedState();
} else {
  state = loadState() || freshState();
  if (!state.orders.length) rollOrders(state, rng);
}
setMuted(state.muted);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hintEl = document.getElementById('hint');
const statusEl = document.getElementById('status');

const HINTS = {
  idle: 'Hold <kbd>SPACE</kbd> or press-and-hold the water to charge your cast — short for the shallows, long for the deep.',
  charging: 'Release to throw! The dashed arc shows where the bobber lands and which depth zone you are fishing.',
  casting: 'Away it goes…',
  waiting: 'Watch the bobber. Nibbles dip it gently — wait for the plunge and the <b>!</b>, then strike.',
  bite: '<b>NOW!</b> Press <kbd>SPACE</kbd> or click to strike!',
  fight: 'Hold to reel. When it gathers itself and <b>surges</b>, let go — reeling through a surge snaps lines.',
  done: 'Hold <kbd>SPACE</kbd> to cast again.',
};

let ui;
const fishing = new Fishing(state, rng, {
  ground: () => groundById[state.groundId],
  phase(name) { hintEl.innerHTML = HINTS[name] || HINTS.idle; },
  cast() {
    advanceTime(18);
    if (state.derby) { state.derby.castsLeft--; ui.renderTopbar(); }
  },
  landed: onLanded,
  escaped(reason) {
    statusEl.textContent = reason;
    if (state.streak >= 3) ui.toast(`Streak of ${state.streak} broken.`);
    state.streak = 0;
    advanceTime(6);
    persist();
    maybeFinishDerby();
  },
});

ui = new UI(state, {
  travel: travelTo,
  startDerby,
  buy: buyTackle,
  equip: equipTackle,
  sellAll,
  deliver: deliverOrder,
  sleep: endDay,
  toggleMute,
  reset: confirmReset,
});

function persist() {
  if (!shot) saveState(state);
  ui.render();
}

function celebrateFeats() {
  for (const feat of checkFeats(state)) {
    ui.toast(`★ Feat earned: ${feat.name} (+25 coins)`);
    sfx.feat();
  }
}

function gainXp(amount) {
  const ranked = addXp(state, amount);
  if (ranked) {
    const unlocked = GROUNDS.filter(g => g.unlock === ranked.rank).map(g => g.name);
    logLine(state, `Rank up: ${ranked.title}${unlocked.length ? ` — ${unlocked.join(', ')} now open` : ''}`, 'feat');
    ui.toast(`⬆ Rank ${ranked.rank}: ${ranked.title}${unlocked.length ? ` — ${unlocked.join(', ')} unlocked!` : ''}`);
    sfx.feat();
  }
}

// The clock: casts and travel eat the day. Past 03:00 the ledger insists.
function advanceTime(minutes) {
  const before = daypartOf(state.minutes);
  state.minutes += minutes;
  const after = daypartOf(state.minutes);
  if (before !== after && !shot) {
    const names = { dawn: 'Dawn breaks', day: 'Morning settles in', dusk: 'Dusk — the golden hour', night: 'Night falls; strange fish stir' };
    ui.toast(`${names[after]} · ${groundById[state.groundId].name}`);
  }
  if (state.minutes >= 27 * 60 && fishing.phase === 'idle') endDay();
}

function onLanded(fish) {
  const { isNew, isRecord } = recordCatch(state, fish.speciesId, fish.size);
  state.stats.caught++;
  state.today.caught++;
  state.streak++;
  // a hot streak makes every fish worth a little more at market
  const streakBonus = Math.min(10, state.streak - 1) * 0.02;
  if (streakBonus > 0) fish.value = Math.round(fish.value * (1 + streakBonus));
  if (fish.perfect) fish.value = Math.round(fish.value * 1.1);
  if (state.derby) {
    state.derby.landed++;
    state.derby.score += fish.species.rarity * 10 + Math.round(fish.size / 4) + (fish.perfect ? 15 : 0);
  }
  if (fish.size > state.today.best) { state.today.best = fish.size; state.today.bestName = fish.species.name; }
  if (fish.friend) state.stats.reunions++;
  const xp = 6 + fish.species.rarity * 7 + Math.round(fish.species.fight * 1.5) + (fish.perfect ? 8 : 0);
  gainXp(xp);
  advanceTime(10);
  sfx.splash(true);
  statusEl.textContent = `Landed a ${fish.species.name}, ${fish.size} centimetres.`;
  ui.showCatch(fish, { isNew, isRecord, xp, streak: state.streak, perfect: !!fish.perfect },
    () => { // keep
      state.creel.push({ speciesId: fish.speciesId, size: fish.size, value: fish.value, day: state.day });
      state.stats.kept++;
      if (fish.friend) {
        state.released = state.released.filter(f => f.name !== fish.name);
        logLine(state, `Kept ★ ${fish.name} the ${fish.species.name} (${fish.size} cm) — the ledger closes on an old friend.`, 'catch');
      } else {
        logLine(state, `Landed a ${fish.species.name}, ${fish.size} cm (${fish.value} coins in the creel).`, 'catch');
      }
      sfx.coin();
      celebrateFeats();
      persist();
      maybeFinishDerby();
    },
    () => { // release — the hook mechanic
      const name = releaseFish(state, fish, rng);
      logLine(state, fish.friend
        ? `★ ${name} the ${fish.species.name} came back at ${fish.size} cm — released again, bolder still.`
        : `Released ${name} the ${fish.species.name} at ${groundById[state.groundId].name}. It will remember you.`, 'catch');
      ui.toast(`★ ${name} swims free — and remembers you.`);
      sfx.plip();
      celebrateFeats();
      persist();
      maybeFinishDerby();
    });
  persist();
}

// The Harbour Derby: ten casts, score for rarity, size and perfect hooks.
// The harbour pays a prize purse of half your score in coins.
function startDerby() {
  if (state.derby) { ui.toast('A derby is already running — finish your casts!'); return; }
  if (fishing.phase !== 'idle') { ui.toast('Finish this cast before entering the derby.'); return; }
  state.derby = { castsLeft: 10, score: 0, landed: 0 };
  logLine(state, `Entered the Harbour Derby at ${groundById[state.groundId].name}: 10 casts.`);
  ui.toast('🏆 Harbour Derby: 10 casts. Rarity, size and perfect hooks score!');
  sfx.feat();
  persist();
}

function maybeFinishDerby() {
  const derby = state.derby;
  if (!derby || derby.castsLeft > 0 || fishing.phase !== 'idle') return;
  state.derby = null;
  const purse = Math.round(derby.score / 2);
  const isBest = derby.score > state.derbyBest;
  state.derbyBest = Math.max(state.derbyBest, derby.score);
  earn(purse);
  logLine(state, `Harbour Derby finished: ${derby.score} points from ${derby.landed} fish (+${purse} coins purse).`, 'feat');
  celebrateFeats();
  persist();
  ui.showDerbyResult({ ...derby, purse, isBest, best: state.derbyBest });
}

function travelTo(groundId) {
  if (fishing.phase !== 'idle') { ui.toast('Finish this cast before travelling.'); return; }
  state.groundId = groundId;
  fishing.seedAmbient();
  advanceTime(30);
  logLine(state, `Travelled to ${groundById[groundId].name}.`);
  fishing.say(`${groundById[groundId].name} — ${groundById[groundId].tag}.`, 3);
  sfx.page();
  persist();
}

function buyTackle(id) {
  const item = tackleById[id];
  if (!item || state.owned.includes(id)) return;
  if (state.coins < item.price) { sfx.error(); ui.toast('Not enough coins — sell the creel or fill an order.'); return; }
  state.coins -= item.price;
  state.owned.push(id);
  if (item.kind !== 'boat') state.equip[item.kind] = id;
  logLine(state, `Bought ${item.name} for ${item.price} coins.`);
  ui.toast(`Bought ${item.name}${item.kind !== 'boat' ? ' — equipped' : ''}.`);
  sfx.buy();
  persist();
}

function equipTackle(id) {
  const item = tackleById[id];
  if (!item || !state.owned.includes(id) || item.kind === 'boat') return;
  state.equip[item.kind] = id;
  ui.toast(`Equipped ${item.name}.`);
  sfx.page();
  persist();
}

function earn(amount) {
  state.coins += amount;
  state.stats.earned += amount;
  state.today.earned += amount;
  state.stats.bestDay = Math.max(state.stats.bestDay, state.today.earned);
}

function sellAll() {
  if (!state.creel.length) return;
  const total = state.creel.reduce((sum, f) => sum + f.value, 0);
  const count = state.creel.length;
  state.creel = [];
  earn(total);
  logLine(state, `Sold ${count} fish from the creel for ${total} coins.`);
  ui.toast(`Sold ${count} fish for ◉ ${total}.`);
  sfx.coin();
  celebrateFeats();
  persist();
}

function deliverOrder(index) {
  const order = state.orders[index];
  if (!order || order.done) return;
  let need = order.need;
  state.creel = state.creel.filter(f => {
    if (need > 0 && f.speciesId === order.speciesId) { need--; return false; }
    return true;
  });
  if (need > 0) { sfx.error(); return; }
  order.done = true;
  earn(order.reward);
  gainXp(15);
  logLine(state, `Delivered ${order.need} × ${order.speciesId} to ${order.giver} (+${order.reward} coins).`);
  ui.toast(`Order delivered: ◉ ${order.reward} from ${order.giver}.`);
  sfx.coin();
  celebrateFeats();
  persist();
}

function endDay() {
  if (fishing.phase !== 'idle') { ui.toast('Finish this cast first — the fish is waiting.'); return; }
  const summary = {
    day: state.day,
    caught: state.today.caught,
    earned: state.today.earned,
    best: state.today.best,
    bestName: state.today.bestName,
    species: Object.keys(state.codex).length,
  };
  state.weather = rollWeather(rng);
  const weather = weatherOf(state.weather);
  summary.weatherName = weather.name;
  summary.weatherIcon = weather.icon;
  summary.weatherNote = weather.note;
  growReleased(state);
  rollOrders(state, rng);
  logLine(state, `Day ${state.day} closed: ${summary.caught} fish, ${summary.earned} coins earned.`);
  state.day++;
  state.minutes = 6 * 60;
  state.today = { caught: 0, earned: 0, best: 0, bestName: '' };
  sfx.sleep();
  persist();
  ui.showDaySummary(summary, () => {
    fishing.say(`Day ${state.day} at ${groundById[state.groundId].name}. ${weather.icon} ${weather.name} — ${weather.note}`, 4);
    persist();
  });
}

function toggleMute() {
  state.muted = !state.muted;
  setMuted(state.muted);
  persist();
}

function confirmReset() {
  const overlay = ui.showOverlay(`
    <p class="catch-kicker">A FRESH LEDGER?</p>
    <h2 class="catch-name">Erase this save?</h2>
    <p class="catch-blurb">Coins, codex, tackle, feats — and every fish who remembers you — will be gone.
    This cannot be undone.</p>
    <div class="catch-actions">
      <button class="btn btn-ghost btn-big" id="reset-no">Keep my ledger</button>
      <button class="btn btn-gold btn-big" id="reset-yes">Erase and start over</button>
    </div>`);
  overlay.querySelector('#reset-no').addEventListener('click', () => ui.hideOverlay());
  overlay.querySelector('#reset-yes').addEventListener('click', () => {
    localStorage.removeItem('tide-ledger-save-v1');
    location.reload();
  });
}

// --------------------------------------------------------------------- input
let held = false;
function pressDown(event) {
  ensureAudio();
  if (event.repeat) return;
  if (document.getElementById('overlay').classList.contains('show')) return;
  held = true;
  fishing.press();
}
function pressUp() {
  if (!held) return;
  held = false;
  fishing.release();
}
window.addEventListener('keydown', event => {
  if (event.code === 'Space') { event.preventDefault(); pressDown(event); }
  else if (event.key >= '1' && event.key <= '6') {
    ui.openTab(['grounds', 'codex', 'shop', 'orders', 'log', 'feats'][Number(event.key) - 1]);
  } else if (event.key.toLowerCase() === 'm') toggleMute();
  else if (event.key.toLowerCase() === 'h') ui.showHelp();
});
window.addEventListener('keyup', event => {
  if (event.code === 'Space') { event.preventDefault(); pressUp(); }
});
canvas.addEventListener('pointerdown', event => { canvas.setPointerCapture(event.pointerId); pressDown(event); });
canvas.addEventListener('pointerup', pressUp);
canvas.addEventListener('pointercancel', pressUp);
window.addEventListener('blur', pressUp);

// ---------------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) fishing.update(dt, held);
  const view = {
    ground: groundById[state.groundId],
    daypart: daypartOf(state.minutes),
    weather: state.weather,
    time: fishing.time,
  };
  setAmbienceLevel(view.daypart === 'night' ? 0.35 : 1);
  fishing.draw(ctx, view);
  requestAnimationFrame(frame);
}

ui.render();
hintEl.innerHTML = HINTS.idle;
if (shot) stageScene(shot, fishing, ui);
else if (state.stats.caught === 0) {
  fishing.say('Welcome to the harbour. Hold SPACE to charge your first cast.', 5);
}
requestAnimationFrame(frame);

// A small handle for automated play-testing; harmless in normal play.
window.__tide = { state, fishing, ui };
