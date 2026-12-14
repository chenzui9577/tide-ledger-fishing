// shots.js — deterministic staging for the entry screenshots (?shot=cover
// etc.). It builds a believable mid-game ledger and poses real game states
// (a fight, the grounds, the codex, the shop) so the screenshots are honest
// renders of the game's own code, exactly as a player would see them.

import { SPECIES } from './data.js';
import { freshState, speciesById, rollOrders, makeRng } from './state.js';

export function stagedState() {
  const s = freshState();
  s.day = 6;
  s.minutes = 18 * 60 + 40;          // dusk, the golden hour
  s.weather = 'breeze';
  s.groundId = 'pier';
  s.coins = 1240;
  s.xp = 1180;                       // rank 5, every ground open
  s.owned = ['rod-carbon', 'line-braid', 'bait-lures', 'bait-flies', 'boat-skiff', 'boat-lantern'];
  s.equip = { rod: 'rod-carbon', line: 'line-braid', bait: 'bait-lures' };
  s.creel = [
    { speciesId: 'seabass', size: 64, value: 71, day: 6 },
    { speciesId: 'mackerel', size: 38, value: 12, day: 6 },
    { speciesId: 'mackerel', size: 41, value: 14, day: 6 },
    { speciesId: 'flounder', size: 39, value: 27, day: 6 },
    { speciesId: 'trout', size: 47, value: 41, day: 6 },
  ];
  // 21 of 32 species discovered, with believable counts and bests
  const discovered = SPECIES.slice(0, 21);
  discovered.forEach((sp, i) => {
    s.codex[sp.id] = {
      count: 1 + ((i * 7) % 9),
      best: Math.round(sp.size[0] + (sp.size[1] - sp.size[0]) * (0.45 + (i % 5) * 0.11)),
      firstDay: 1 + (i % 5),
    };
  });
  s.released = [
    { name: 'Bramble', speciesId: 'pike', size: 88, groundId: 'marsh', times: 2, day: 4 },
    { name: 'Socks', speciesId: 'carp', size: 71, groundId: 'pond', times: 1, day: 5 },
    { name: 'Captain', speciesId: 'seabass', size: 79, groundId: 'pier', times: 3, day: 6 },
  ];
  s.feats = ['first', 'ten', 'fifty', 'species8', 'species20', 'big', 'release', 'reunion'];
  s.streak = 4;
  s.derbyBest = 186;
  s.stats = { caught: 63, kept: 48, released: 15, reunions: 4, earned: 3910, bestSize: 112, bestDay: 640, species: 21 };
  s.today = { caught: 7, earned: 286, best: 64, bestName: 'Pier Seabass' };
  s.log = [
    { day: 6, text: '★ Captain the Pier Seabass came back — 79 cm now, and bolder. Released again.', kind: 'catch' },
    { day: 6, text: 'Landed a Pier Seabass, 64 cm (71 coins in the creel).', kind: 'catch' },
    { day: 6, text: 'Delivered 2 × Harbour Mackerel to Mabel at the inn (+48 coins).', kind: 'info' },
    { day: 6, text: 'Feat earned: Twenty Kinds (+25 coins)', kind: 'feat' },
    { day: 5, text: 'Released Socks the Old Mill Carp at Dawnmere Pond. It will remember you.', kind: 'info' },
    { day: 5, text: 'Bought the Carbon Flight Rod for 420 coins.', kind: 'info' },
  ];
  rollOrders(s, makeRng(42));
  // make one order deliverable from the staged creel
  s.orders[0] = { giver: 'Mabel at the inn', line: 'For tonight’s supper board.', speciesId: 'mackerel', need: 2, have: 0, reward: 48, done: false };
  s.orders[1].done = true;
  return s;
}

export function stageScene(name, fishing, ui) {
  const state = fishing.state;
  if (name === 'cover') {
    // Mid-fight at dusk on the pier: a named old friend, leaping, line taut.
    const sp = speciesById.seabass;
    const friend = state.released.find(f => f.name === 'Captain');
    const fish = fishing.makeFish(sp, 79, friend);
    fishing.phase = 'fight';
    fishing.fight = {
      fish, distance: 0.34, tension: 0.86, surge: 'warning', surgeTimer: 9,
      leap: 0.52, leapDir: 1, x: 618, y: 252, wag: 2.4, overTime: 0,
    };
    fishing.rodAngle = -0.66;
    fishing.bend = 0.64;
    fishing.time = 12.4;
    fishing.say('It\'s Captain! Hold on — old friends fight hard.', 99);
    document.getElementById('hint').innerHTML =
      'Hold to reel. When it gathers itself and <b>surges</b>, let go — reeling through a surge snaps lines.';
    fishing.splash(618, 302, 22, 190);
    fishing.splash(560, 302, 10, 120);
    ui.openTab('log');
  } else if (name === 'grounds') {
    state.groundId = 'cove';
    state.minutes = 10 * 60 + 20;
    state.weather = 'sunny';
    fishing.seedAmbient();
    fishing.time = 7.2;
    fishing.say('Kelpfall Cove — big, slow, valuable fish patrol the drop-off.', 99);
    ui.openTab('grounds');
  } else if (name === 'codex') {
    state.groundId = 'pond';
    state.minutes = 6 * 60 + 50;
    state.weather = 'sunny';
    fishing.seedAmbient();
    fishing.time = 4.6;
    fishing.say('Dawn on Dawnmere Pond. The Emperor Koi rises early…', 99);
    ui.openTab('codex');
  } else if (name === 'shop') {
    state.groundId = 'deep';
    state.minutes = 21 * 60 + 15;
    state.weather = 'fog';
    fishing.seedAmbient();
    fishing.time = 9.8;
    fishing.say('The Moonlit Deep. Lanternfish below, legends beyond.', 99);
    ui.openTab('shop');
  }
  ui.render();
}
