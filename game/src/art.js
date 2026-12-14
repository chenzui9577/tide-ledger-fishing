// art.js — all painting is procedural canvas work: six grounds, four
// dayparts, four weathers, the angler, and 32 fish drawn from their data
// (shape, pattern, colours). No image files, no network.

import { DAYPARTS } from './data.js';

export const SCENE_W = 880;
export const SCENE_H = 620;
export const WATER_Y = 302;          // surface line in scene coordinates
export const ANGLER_X = 168;         // where the angler stands/sits

const daypartOf = id => DAYPARTS.find(d => d.id === id) || DAYPARTS[1];

function lerp(a, b, t) { return a + (b - a) * t; }
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
export function mix(hexA, hexB, t) {
  const a = hexRgb(hexA), b = hexRgb(hexB);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}
function rgba(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Deterministic pseudo-random from a seed, for stars/reeds/rocks that must
// not shimmer between frames.
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
}

// ---------------------------------------------------------------- sky & land
export function drawBackdrop(ctx, view) {
  const { ground, daypart, weather, time } = view;
  const dp = daypartOf(daypart);
  const W = SCENE_W, horizon = WATER_Y;

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, dp.sky[0]); sky.addColorStop(0.62, dp.sky[1]); sky.addColorStop(1, dp.sky[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 2);

  // stars fade in at night and dusk
  const starAlpha = daypart === 'night' ? 0.9 : daypart === 'dusk' ? 0.35 : 0;
  if (starAlpha > 0) {
    const rnd = seeded(1234);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 110; i++) {
      const x = rnd() * W, y = rnd() * horizon * 0.72, r = rnd() * 1.4 + 0.4;
      ctx.globalAlpha = starAlpha * (0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i)));
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // sun or moon, with a halo
  const sunX = W * (daypart === 'dawn' ? 0.78 : daypart === 'dusk' ? 0.24 : 0.72);
  const sunY = horizon * dp.sunY;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  halo.addColorStop(0, rgba(dp.sun, 0.55)); halo.addColorStop(1, rgba(dp.sun, 0));
  ctx.fillStyle = halo; ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = dp.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, daypart === 'night' ? 24 : 30, 0, 7); ctx.fill();
  if (daypart === 'night') { // crescent shadow + craters
    ctx.fillStyle = dp.sky[0];
    ctx.beginPath(); ctx.arc(sunX + 13, sunY - 6, 21, 0, 7); ctx.fill();
  }

  // drifting clouds
  ctx.fillStyle = rgba('#ffffff', daypart === 'night' ? 0.1 : 0.5);
  const rndC = seeded(77);
  for (let i = 0; i < 6; i++) {
    const cx = ((rndC() * W + time * (4 + i * 1.6)) % (W + 220)) - 110;
    const cy = 34 + rndC() * 110, s = 0.7 + rndC() * 0.9;
    cloud(ctx, cx, cy, s);
  }

  // distant land by scene
  const far = mix(dp.sky[0], '#22384a', 0.55);
  const near = mix(dp.sky[0], '#16262e', 0.72);
  if (ground.scene === 'pond') {
    hills(ctx, horizon, far, 46, 5); hills(ctx, horizon, near, 26, 11);
    willow(ctx, 66, horizon, dp.light); willow(ctx, W - 58, horizon, dp.light);
  } else if (ground.scene === 'marsh') {
    hills(ctx, horizon, far, 30, 7); hills(ctx, horizon, near, 16, 13);
    reedBank(ctx, horizon, dp.light, time, 0, W);
  } else if (ground.scene === 'pier') {
    hills(ctx, horizon, far, 40, 3);
    harbourHouses(ctx, horizon, dp);
    lighthouse(ctx, W - 108, horizon, dp, time);
  } else if (ground.scene === 'river') {
    bluffs(ctx, horizon, far, near);
    pines(ctx, horizon, dp.light);
  } else if (ground.scene === 'cove') {
    cliffs(ctx, horizon, far, near, dp.light);
  } else { // deep
    hills(ctx, horizon, far, 18, 21);
    lighthouse(ctx, W - 70, horizon, dp, time, 0.62);
  }

  // gulls / birds by day
  if (daypart === 'day' || daypart === 'dawn') {
    ctx.strokeStyle = rgba('#1c2c3a', 0.55); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = ((time * (14 + i * 3) + i * 190) % (W + 80)) - 40;
      const by = 62 + i * 22 + Math.sin(time * 1.3 + i * 2) * 7;
      const flap = Math.sin(time * 6 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap); ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
      ctx.stroke();
    }
  }
  if (weather === 'fog') fogBank(ctx, time, horizon);
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 52 * s, 15 * s, 0, 0, 7);
  ctx.ellipse(x - 30 * s, y + 5 * s, 34 * s, 11 * s, 0, 0, 7);
  ctx.ellipse(x + 32 * s, y + 4 * s, 38 * s, 12 * s, 0, 0, 7);
  ctx.ellipse(x + 4 * s, y - 9 * s, 34 * s, 13 * s, 0, 0, 7);
  ctx.fill();
}

function hills(ctx, horizon, color, amp, seed) {
  const rnd = seeded(seed * 999);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, horizon);
  let x = 0;
  while (x < SCENE_W) {
    const w = 90 + rnd() * 150;
    ctx.quadraticCurveTo(x + w / 2, horizon - amp * (0.5 + rnd()), x + w, horizon - amp * rnd() * 0.4);
    x += w;
  }
  ctx.lineTo(SCENE_W, horizon); ctx.closePath(); ctx.fill();
}

function willow(ctx, x, horizon, light) {
  ctx.strokeStyle = mix('#3a2c1e', '#0e1410', 1 - light); ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, horizon + 4);
  ctx.quadraticCurveTo(x + 6, horizon - 78, x - 4, horizon - 128); ctx.stroke();
  // leafy canopy dome over the hanging strands
  ctx.fillStyle = mix('#3d6b34', '#10231a', 1 - light);
  ctx.beginPath(); ctx.ellipse(x, horizon - 126, 66, 34, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = mix('#4a7a3d', '#142a1e', 1 - light);
  ctx.beginPath(); ctx.ellipse(x - 18, horizon - 138, 44, 26, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 24, horizon - 132, 40, 23, 0, Math.PI, 0); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = rgba('#4a7a3d', 0.8);
  const rnd = seeded(x * 7);
  for (let i = 0; i < 52; i++) {
    const sx = x - 62 + rnd() * 124, sy = horizon - 128 + rnd() * 26;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + (rnd() - 0.5) * 16, sy + 46, sx + (rnd() - 0.5) * 24, sy + 78 + rnd() * 34);
    ctx.stroke();
  }
}

function reedBank(ctx, horizon, light, time, x0, x1) {
  const rnd = seeded(4242);
  ctx.lineCap = 'round';
  for (let i = 0; i < 130; i++) {
    const x = x0 + rnd() * (x1 - x0);
    if (x > ANGLER_X - 90 && x < ANGLER_X + 90) continue; // keep the angler clear
    const h = 34 + rnd() * 58;
    const sway = Math.sin(time * 1.1 + x * 0.05) * 4;
    ctx.strokeStyle = mix('#5a7a3d', '#16241a', 1 - light);
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, horizon + 6);
    ctx.quadraticCurveTo(x + sway * 0.4, horizon - h * 0.6, x + sway, horizon - h); ctx.stroke();
    if (rnd() > 0.72) { // cattail head
      ctx.fillStyle = mix('#6b4a2a', '#1c140c', 1 - light);
      ctx.beginPath(); ctx.ellipse(x + sway, horizon - h + 7, 3.4, 9, 0, 0, 7); ctx.fill();
    }
  }
}

function harbourHouses(ctx, horizon, dp) {
  const rnd = seeded(31);
  let x = 18;
  while (x < SCENE_W - 190) {
    const w = 42 + rnd() * 34, h = 34 + rnd() * 40;
    ctx.fillStyle = mix('#5a6b7a', '#101a26', 1 - dp.light);
    ctx.fillRect(x, horizon - h, w, h);
    ctx.fillStyle = mix('#8a4a3a', '#1c1214', 1 - dp.light);
    ctx.beginPath();
    ctx.moveTo(x - 4, horizon - h); ctx.lineTo(x + w / 2, horizon - h - 16); ctx.lineTo(x + w + 4, horizon - h);
    ctx.closePath(); ctx.fill();
    // lit windows at dusk/night
    const lit = dp.light < 0.75;
    ctx.fillStyle = lit ? 'rgba(255,196,96,0.95)' : 'rgba(220,235,245,0.75)';
    for (let wy = horizon - h + 10; wy < horizon - 10; wy += 15)
      for (let wx = x + 7; wx < x + w - 8; wx += 14)
        if (rnd() > 0.42) ctx.fillRect(wx, wy, 6, 8);
    x += w + 8;
  }
}

function lighthouse(ctx, x, horizon, dp, time, scale = 1) {
  const h = 148 * scale, w = 30 * scale;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? mix('#c4452b', '#2a1414', 1 - dp.light) : mix('#e8e2d4', '#3a3f4a', 1 - dp.light);
    const segH = h / 5, inset = i * 1.6 * scale;
    ctx.fillRect(x - w / 2 + inset, horizon - segH * (i + 1), w - inset * 2, segH + 1);
  }
  ctx.fillStyle = mix('#22303c', '#0a1018', 1 - dp.light);
  ctx.fillRect(x - w / 2 - 3, horizon - h - 14 * scale, w + 6, 14 * scale);
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 5, horizon - h - 14 * scale);
  ctx.lineTo(x, horizon - h - 32 * scale);
  ctx.lineTo(x + w / 2 + 5, horizon - h - 14 * scale);
  ctx.closePath(); ctx.fill();
  const lampY = horizon - h - 7 * scale;
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(x, lampY, 5.5 * scale, 0, 7); ctx.fill();
  if (dp.light < 0.8) { // rotating beam at dusk/night
    const ang = Math.sin(time * 0.45) * 0.5 - 0.12;
    const grad = ctx.createLinearGradient(x, lampY, x + Math.cos(ang) * -340, lampY + Math.sin(ang) * 120);
    grad.addColorStop(0, 'rgba(255,217,138,0.34)'); grad.addColorStop(1, 'rgba(255,217,138,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(x, lampY);
    ctx.lineTo(x - 340, lampY + Math.tan(ang) * -340 - 34);
    ctx.lineTo(x - 340, lampY + Math.tan(ang) * -340 + 34);
    ctx.closePath(); ctx.fill();
  }
  // rock it stands on
  ctx.fillStyle = mix('#3d4a52', '#0d141c', 1 - dp.light);
  ctx.beginPath(); ctx.ellipse(x, horizon + 3, 52 * scale, 13 * scale, 0, Math.PI, 0); ctx.fill();
}

function bluffs(ctx, horizon, far, near) {
  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, horizon); ctx.lineTo(0, horizon - 96); ctx.lineTo(210, horizon - 138);
  ctx.lineTo(430, horizon - 84); ctx.lineTo(660, horizon - 126); ctx.lineTo(SCENE_W, horizon - 70);
  ctx.lineTo(SCENE_W, horizon); ctx.closePath(); ctx.fill();
  ctx.fillStyle = near;
  ctx.beginPath();
  ctx.moveTo(0, horizon); ctx.lineTo(0, horizon - 44); ctx.lineTo(260, horizon - 66);
  ctx.lineTo(540, horizon - 38); ctx.lineTo(SCENE_W, horizon - 54);
  ctx.lineTo(SCENE_W, horizon); ctx.closePath(); ctx.fill();
}

function pines(ctx, horizon, light) {
  const rnd = seeded(808);
  for (let i = 0; i < 34; i++) {
    const x = rnd() * SCENE_W, base = horizon - 8 - rnd() * 52, h = 30 + rnd() * 40;
    if (x > ANGLER_X - 70 && x < ANGLER_X + 70 && base > horizon - 40) continue;
    ctx.fillStyle = mix('#274a34', '#0b1712', 1 - light);
    for (let tier = 0; tier < 3; tier++) {
      const tw = (20 - tier * 5) * (h / 46), ty = base - tier * h * 0.3;
      ctx.beginPath();
      ctx.moveTo(x - tw, ty); ctx.lineTo(x, ty - h * 0.42); ctx.lineTo(x + tw, ty);
      ctx.closePath(); ctx.fill();
    }
  }
}

function cliffs(ctx, horizon, far, near, light) {
  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, horizon); ctx.lineTo(0, horizon - 120); ctx.lineTo(150, horizon - 92);
  ctx.lineTo(300, horizon - 128); ctx.lineTo(520, horizon - 78); ctx.lineTo(720, horizon - 112);
  ctx.lineTo(SCENE_W, horizon - 64); ctx.lineTo(SCENE_W, horizon); ctx.closePath(); ctx.fill();
  ctx.fillStyle = near;
  ctx.beginPath();
  ctx.moveTo(0, horizon); ctx.lineTo(0, horizon - 52); ctx.lineTo(190, horizon - 34);
  ctx.lineTo(430, horizon - 58); ctx.lineTo(680, horizon - 30); ctx.lineTo(SCENE_W, horizon - 44);
  ctx.lineTo(SCENE_W, horizon); ctx.closePath(); ctx.fill();
  // pale strata lines
  ctx.strokeStyle = rgba('#e8e2d4', 0.16 * light + 0.04); ctx.lineWidth = 3;
  const rnd = seeded(55);
  for (let i = 0; i < 7; i++) {
    const y = horizon - 18 - rnd() * 86;
    ctx.beginPath(); ctx.moveTo(rnd() * 200, y); ctx.lineTo(300 + rnd() * 500, y - 8 + rnd() * 16); ctx.stroke();
  }
}

function fogBank(ctx, time, horizon) {
  ctx.fillStyle = 'rgba(226,234,240,0.2)';
  for (let i = 0; i < 5; i++) {
    const x = ((time * 9 + i * 230) % (SCENE_W + 320)) - 160;
    ctx.beginPath(); ctx.ellipse(x, horizon - 20 - i * 13, 170, 17, 0, 0, 7); ctx.fill();
  }
}

// --------------------------------------------------------------------- water
export function drawWater(ctx, view) {
  const { ground, daypart, weather, time } = view;
  const dp = daypartOf(daypart);
  const W = SCENE_W, H = SCENE_H, y = WATER_Y;

  const depthTint = ground.depth === 0 ? '#2e6b6e' : ground.depth === 1 ? '#245a74' : '#173d5e';
  const grad = ctx.createLinearGradient(0, y, 0, H);
  grad.addColorStop(0, mix(depthTint, dp.sky[2], 0.42 * dp.light));
  grad.addColorStop(0.35, mix(depthTint, '#0a2233', 0.35 + (1 - dp.light) * 0.3));
  grad.addColorStop(1, mix(depthTint, '#04101e', 0.78));
  ctx.fillStyle = grad; ctx.fillRect(0, y, W, H - y);

  // god-rays by day
  if (dp.light > 0.6) {
    ctx.save();
    ctx.globalAlpha = 0.1 * dp.light;
    ctx.fillStyle = '#fff6d8';
    for (let i = 0; i < 6; i++) {
      const rx = 120 + i * 140 + Math.sin(time * 0.4 + i) * 22;
      ctx.beginPath();
      ctx.moveTo(rx, y); ctx.lineTo(rx + 44, y); ctx.lineTo(rx + 118, H); ctx.lineTo(rx + 30, H);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  drawBottom(ctx, view);

  // surface wave line + sparkles
  ctx.strokeStyle = rgba('#ffffff', 0.5 * dp.light + 0.14);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) {
    const wy = y + Math.sin(x * 0.045 + time * 2.1) * 2.2 + Math.sin(x * 0.013 - time * 1.2) * 1.6;
    x === 0 ? ctx.moveTo(x, wy) : ctx.lineTo(x, wy);
  }
  ctx.stroke();

  const rnd = seeded(2024);
  ctx.fillStyle = rgba(dp.sun, 0.5);
  for (let i = 0; i < 46; i++) {
    const sx = rnd() * W, sy = y + 4 + rnd() * 60;
    const tw = Math.abs(Math.sin(time * 2.4 + i * 1.9));
    ctx.globalAlpha = tw * 0.55 * dp.light;
    ctx.fillRect(sx, sy, 7 + rnd() * 15, 2);
  }
  ctx.globalAlpha = 1;

  if (weather === 'rain') drawRain(ctx, time);
  if (weather === 'fog') {
    ctx.fillStyle = 'rgba(226,234,240,0.2)';
    ctx.fillRect(0, y - 30, W, 74);
  }
}

function drawBottom(ctx, view) {
  const { ground, daypart, time } = view;
  const dp = daypartOf(daypart);
  const H = SCENE_H;
  // sandy/rocky floor
  ctx.fillStyle = mix(ground.depth === 0 ? '#8a7a52' : '#4a5a5e', '#0a141e', 0.55 + (1 - dp.light) * 0.3);
  ctx.beginPath(); ctx.moveTo(0, H);
  const rnd = seeded(ground.id.length * 131);
  for (let x = 0; x <= SCENE_W; x += 44) ctx.lineTo(x, H - 16 - rnd() * 30);
  ctx.lineTo(SCENE_W, H); ctx.closePath(); ctx.fill();

  // rocks
  ctx.fillStyle = mix('#5a6a72', '#101c26', 0.5 + (1 - dp.light) * 0.3);
  const rndR = seeded(909);
  for (let i = 0; i < 9; i++) {
    const x = rndR() * SCENE_W, r = 12 + rndR() * 30;
    ctx.beginPath(); ctx.ellipse(x, H - 12 - rndR() * 16, r, r * 0.55, 0, Math.PI, 0); ctx.fill();
  }

  // weed / kelp swaying
  const tall = ground.scene === 'cove' || ground.scene === 'deep';
  const rndK = seeded(31337);
  ctx.lineCap = 'round';
  for (let i = 0; i < (tall ? 26 : 16); i++) {
    const x = rndK() * SCENE_W;
    const h = tall ? 120 + rndK() * 150 : 44 + rndK() * 66;
    const sway = Math.sin(time * 0.9 + x * 0.04) * 13;
    ctx.strokeStyle = mix(tall ? '#2e6b4a' : '#3d7a52', '#08160f', 0.45 + (1 - dp.light) * 0.35);
    ctx.lineWidth = tall ? 7 : 4;
    ctx.beginPath(); ctx.moveTo(x, H - 8);
    ctx.quadraticCurveTo(x + sway * 0.4, H - h * 0.55, x + sway, H - h);
    ctx.stroke();
    if (tall) { // kelp blades
      ctx.lineWidth = 3;
      for (let b = 1; b <= 3; b++) {
        const by = H - h * b / 3.4, bx = x + sway * b / 3.4;
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + 18, by - 8, bx + 26, by + 8); ctx.stroke();
      }
    }
  }

  // lily pads on the pond
  if (ground.scene === 'pond') {
    const rndL = seeded(66);
    for (let i = 0; i < 12; i++) {
      const x = 300 + rndL() * (SCENE_W - 340), y = WATER_Y + 6 + rndL() * 30, r = 13 + rndL() * 17;
      ctx.fillStyle = mix('#3d7a45', '#10241a', 1 - dp.light);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.34, 0, 0.5, Math.PI * 2 - 0.5); ctx.fill();
      if (rndL() > 0.68) {
        ctx.fillStyle = '#e8a8c4';
        ctx.beginPath(); ctx.ellipse(x + 4, y - 4, 5, 4, 0, 0, 7); ctx.fill();
      }
    }
  }
}

function drawRain(ctx, time) {
  ctx.strokeStyle = 'rgba(205,225,245,0.5)';
  ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  const rnd = seeded(1717);
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = (rnd() * SCENE_W + time * 260) % SCENE_W;
    const y = (rnd() * SCENE_H + time * 640) % SCENE_H;
    ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 15);
  }
  ctx.stroke();
  // rain rings on the surface
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  for (let i = 0; i < 16; i++) {
    const x = (rnd() * SCENE_W + i * 53) % SCENE_W;
    const phase = (time * 1.6 + i * 0.37) % 1;
    ctx.globalAlpha = (1 - phase) * 0.5;
    ctx.beginPath(); ctx.ellipse(x, WATER_Y + 4 + (i % 5) * 9, 4 + phase * 15, 2 + phase * 5, 0, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------- fish
// Draw one fish centred at (x,y), `len` px long, facing `dir` (1 right, -1
// left). `wag` animates the tail; `silhouette` renders a shadow for ambient
// fish; `alpha` for fading. Returns nothing; purely painterly.
export function drawFish(ctx, x, y, len, dir, species, opts = {}) {
  const { wag = 0, silhouette = false, alpha = 1, tilt = 0, glowPulse = 0 } = opts;
  const [body, belly, fin] = species.colors;
  const h = len * (species.shape === 'round' ? 0.52 : species.shape === 'flat' ? 0.62
    : species.shape === 'eel' ? 0.2 : 0.34);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt * dir);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;

  const tailSwing = Math.sin(wag) * len * 0.09;
  const bodyCol = silhouette ? 'rgba(8,26,38,0.62)' : body;
  const bellyCol = silhouette ? 'rgba(8,26,38,0.62)' : belly;
  const finCol = silhouette ? 'rgba(8,26,38,0.62)' : fin;

  // tail fin
  ctx.fillStyle = finCol;
  ctx.beginPath();
  ctx.moveTo(-len * 0.36, 0);
  ctx.quadraticCurveTo(-len * 0.56, -h * 0.52 + tailSwing, -len * 0.62, -h * 0.58 + tailSwing);
  ctx.quadraticCurveTo(-len * 0.52, tailSwing * 0.6, -len * 0.62, h * 0.58 + tailSwing);
  ctx.quadraticCurveTo(-len * 0.56, h * 0.52 + tailSwing, -len * 0.36, 0);
  ctx.fill();

  // dorsal + pectoral fins
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -h * 0.4);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.86, len * 0.2, -h * 0.38);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.3, -len * 0.16, -h * 0.4);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(len * 0.08, h * 0.26, len * 0.11, h * 0.2, 0.7 + Math.sin(wag * 1.4) * 0.25, 0, 7);
  ctx.fill();

  // body: a tapered lens, plumper for round/flat, ribbon for eels
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, bodyCol); grad.addColorStop(0.55, bodyCol); grad.addColorStop(1, bellyCol);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.1, -h * 0.58, len * 0.28, -h * 0.34);
  ctx.quadraticCurveTo(len * 0.5, -h * 0.1, len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.5, h * 0.14, len * 0.26, h * 0.36);
  ctx.quadraticCurveTo(-len * 0.12, h * 0.56, -len * 0.42, 0);
  ctx.fill();

  if (!silhouette) {
    ctx.save();
    ctx.clip();
    if (species.pattern === 'stripes') {
      ctx.fillStyle = rgba(fin, 0.55);
      for (let i = 0; i < 5; i++) {
        const sx = -len * 0.3 + i * len * 0.16;
        ctx.beginPath();
        ctx.ellipse(sx, 0, len * 0.035, h * 0.62, 0.25, 0, 7);
        ctx.fill();
      }
    } else if (species.pattern === 'spots') {
      ctx.fillStyle = rgba(fin, 0.6);
      const rnd = seeded(species.id.length * 7717);
      for (let i = 0; i < 26; i++) {
        ctx.beginPath();
        ctx.arc(-len * 0.38 + rnd() * len * 0.8, (rnd() - 0.5) * h * 0.8, 1.6 + rnd() * len * 0.022, 0, 7);
        ctx.fill();
      }
    } else if (species.pattern === 'bands') {
      ctx.fillStyle = rgba(fin, 0.5);
      for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.32 + i * len * 0.2, -h * 0.6, len * 0.07, h * 1.2);
    } else if (species.pattern === 'glow') {
      const pulse = 0.55 + 0.45 * Math.sin(glowPulse);
      ctx.fillStyle = `rgba(168,232,255,${0.75 * pulse})`;
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(-len * 0.34 + i * len * 0.12, h * 0.16, len * 0.026 + 1, 0, 7);
        ctx.fill();
      }
      // angler-style lure for the abyss fish
      if (species.id === 'angler') {
        ctx.strokeStyle = fin; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(len * 0.34, -h * 0.3);
        ctx.quadraticCurveTo(len * 0.52, -h * 0.95, len * 0.68, -h * 0.72); ctx.stroke();
        const lg = ctx.createRadialGradient(len * 0.68, -h * 0.72, 1, len * 0.68, -h * 0.72, 26);
        lg.addColorStop(0, `rgba(190,240,255,${0.9 * pulse})`); lg.addColorStop(1, 'rgba(190,240,255,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(len * 0.68, -h * 0.72, 26, 0, 7); ctx.fill();
      }
    }
    // gill curve + scale sheen
    ctx.strokeStyle = rgba(fin, 0.65); ctx.lineWidth = Math.max(1.4, len * 0.014);
    ctx.beginPath(); ctx.arc(len * 0.26, 0, h * 0.34, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.ellipse(len * 0.02, -h * 0.24, len * 0.3, h * 0.13, -0.08, 0, 7); ctx.fill();
    ctx.restore();

    // eye + mouth
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(len * 0.36, -h * 0.1, Math.max(2.6, len * 0.045), 0, 7); ctx.fill();
    ctx.fillStyle = '#14202a';
    ctx.beginPath(); ctx.arc(len * 0.375, -h * 0.1, Math.max(1.5, len * 0.026), 0, 7); ctx.fill();
    ctx.strokeStyle = rgba(fin, 0.8); ctx.lineWidth = Math.max(1.3, len * 0.012);
    ctx.beginPath(); ctx.arc(len * 0.47, h * 0.06, len * 0.045, 0.4, 2.2); ctx.stroke();
    // marlin bill / sturgeon scutes get a flourish
    if (species.id === 'marlin') {
      ctx.strokeStyle = fin; ctx.lineWidth = Math.max(2, len * 0.02); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(len * 0.48, -h * 0.04); ctx.lineTo(len * 0.78, -h * 0.1); ctx.stroke();
    }
  }
  ctx.restore();
}

// -------------------------------------------------------------------- angler
// The angler stands on a pier/boardwalk (or sits in the skiff on open water).
// `rodAngle` and `bend` come from the fishing state; returns the rod tip so
// the caller can draw the line from exactly the right point.
export function drawAngler(ctx, view, rodAngle, bend) {
  const { ground, daypart, time } = view;
  const dp = daypartOf(daypart);
  const x = ANGLER_X, surface = WATER_Y;
  const onBoat = ground.scene === 'deep' || ground.scene === 'cove';
  const bob = Math.sin(time * 1.4) * (onBoat ? 3 : 0.8);
  const deckY = surface - 34 + bob;

  if (onBoat) {
    // skiff hull
    ctx.fillStyle = mix('#7a4a2e', '#1c1008', 1 - dp.light);
    ctx.beginPath();
    ctx.moveTo(x - 88, deckY + 6); ctx.lineTo(x + 96, deckY + 6);
    ctx.quadraticCurveTo(x + 74, deckY + 40, x + 30, deckY + 44);
    ctx.lineTo(x - 52, deckY + 44);
    ctx.quadraticCurveTo(x - 80, deckY + 34, x - 88, deckY + 6);
    ctx.fill();
    ctx.fillStyle = mix('#96603c', '#2a180c', 1 - dp.light);
    ctx.fillRect(x - 88, deckY, 184, 8);
    // lantern on the stern
    ctx.strokeStyle = mix('#3a2c1e', '#0e0a06', 1 - dp.light); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 78, deckY); ctx.lineTo(x - 78, deckY - 44); ctx.stroke();
    const lampGlow = dp.light < 0.8 ? 0.85 : 0.25;
    const lg = ctx.createRadialGradient(x - 78, deckY - 50, 2, x - 78, deckY - 50, 46);
    lg.addColorStop(0, `rgba(255,205,110,${lampGlow})`); lg.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x - 78, deckY - 50, 46, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf7a';
    ctx.beginPath(); ctx.arc(x - 78, deckY - 50, 5, 0, 7); ctx.fill();
  } else {
    // boardwalk / pier deck on posts
    ctx.fillStyle = mix('#6b4a2e', '#180f08', 1 - dp.light);
    for (const px of [x - 96, x - 30, x + 38, x + 92]) ctx.fillRect(px, deckY + 8, 11, surface - deckY + 66);
    ctx.fillStyle = mix('#8a6238', '#241408', 1 - dp.light);
    ctx.fillRect(x - 118, deckY, 252, 11);
    ctx.fillStyle = mix('#75522e', '#1c1006', 1 - dp.light);
    for (let i = 0; i < 9; i++) ctx.fillRect(x - 118 + i * 28, deckY, 3, 11);
    // bucket + creel basket beside the angler
    ctx.fillStyle = mix('#4a6b7a', '#101c26', 1 - dp.light);
    ctx.beginPath();
    ctx.moveTo(x - 72, deckY); ctx.lineTo(x - 44, deckY); ctx.lineTo(x - 48, deckY - 24); ctx.lineTo(x - 68, deckY - 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = mix('#b08a4a', '#2c1e0c', 1 - dp.light);
    ctx.beginPath(); ctx.ellipse(x + 66, deckY - 9, 21, 12, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = mix('#8a6a34', '#201608', 1 - dp.light); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x + 66, deckY - 13, 21, 7, 0, Math.PI, 0); ctx.stroke();
  }

  // --- the angler: coat, scarf, hat, boots; lean follows the rod
  const lean = bend * 7;
  const hipY = deckY - 44, shoulderY = deckY - 86;
  const hipX = x + lean * 0.4, shoulderX = x + 4 + lean;
  ctx.lineCap = 'round';
  // legs + boots
  ctx.strokeStyle = mix('#3d4a5e', '#0e141e', 1 - dp.light); ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(x - 9, deckY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(x + 15, deckY - 4); ctx.stroke();
  ctx.fillStyle = mix('#2c2018', '#0a0604', 1 - dp.light);
  ctx.fillRect(x - 17, deckY - 8, 17, 8); ctx.fillRect(x + 9, deckY - 8, 18, 8);
  // coat
  ctx.fillStyle = mix('#c4502e', '#33120a', 1 - dp.light);
  ctx.beginPath();
  ctx.moveTo(hipX - 15, hipY + 8);
  ctx.quadraticCurveTo(shoulderX - 16, shoulderY + 8, shoulderX - 9, shoulderY - 4);
  ctx.lineTo(shoulderX + 13, shoulderY - 2);
  ctx.quadraticCurveTo(shoulderX + 17, hipY - 6, hipX + 15, hipY + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(shoulderX - 2, shoulderY, 4, hipY - shoulderY + 4);
  // scarf fluttering
  ctx.strokeStyle = mix('#e8b34a', '#3a2a0c', 1 - dp.light); ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(shoulderX - 4, shoulderY + 2);
  ctx.quadraticCurveTo(shoulderX - 26, shoulderY + 8 + Math.sin(time * 3.1) * 4,
    shoulderX - 40, shoulderY + 20 + Math.sin(time * 3.1 + 1) * 6);
  ctx.stroke();
  // head + sou'wester hat
  ctx.fillStyle = mix('#eebd94', '#4a3423', 1 - dp.light);
  ctx.beginPath(); ctx.arc(shoulderX + 3, shoulderY - 17, 13, 0, 7); ctx.fill();
  ctx.fillStyle = mix('#e8b34a', '#3a2a0c', 1 - dp.light);
  ctx.beginPath(); ctx.ellipse(shoulderX + 3, shoulderY - 25, 21, 6, -0.06, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(shoulderX + 2, shoulderY - 30, 12, 8, 0, Math.PI, 0); ctx.fill();
  // eye
  ctx.fillStyle = '#22303c';
  ctx.beginPath(); ctx.arc(shoulderX + 11, shoulderY - 17, 2, 0, 7); ctx.fill();

  // arms to the rod grip
  const gripX = shoulderX + 26, gripY = shoulderY + 26;
  ctx.strokeStyle = mix('#c4502e', '#33120a', 1 - dp.light); ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(shoulderX + 8, shoulderY + 8);
  ctx.quadraticCurveTo(shoulderX + 24, shoulderY + 22, gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulderX + 4, shoulderY + 12);
  ctx.quadraticCurveTo(shoulderX + 18, shoulderY + 34, gripX - 13, gripY + 7); ctx.stroke();
  ctx.fillStyle = mix('#eebd94', '#4a3423', 1 - dp.light);
  ctx.beginPath(); ctx.arc(gripX, gripY, 6, 0, 7); ctx.fill();

  // rod: a bending quadratic from grip to tip
  const rodLen = 218;
  const tipX = gripX + Math.cos(rodAngle) * rodLen;
  const tipY = gripY + Math.sin(rodAngle) * rodLen + bend * 46;
  const midX = gripX + Math.cos(rodAngle) * rodLen * 0.52;
  const midY = gripY + Math.sin(rodAngle) * rodLen * 0.52 + bend * 12;
  ctx.strokeStyle = mix('#5a3d22', '#140c06', 1 - dp.light);
  ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(gripX - Math.cos(rodAngle) * 26, gripY - Math.sin(rodAngle) * 26 + 4);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(gripX, gripY); ctx.quadraticCurveTo(midX, midY - 2, tipX, tipY - 1); ctx.stroke();
  // reel
  ctx.fillStyle = mix('#8a949c', '#1c242c', 1 - dp.light);
  ctx.beginPath(); ctx.arc(gripX - 4, gripY + 12, 8, 0, 7); ctx.fill();
  ctx.fillStyle = mix('#3d4a52', '#0c1218', 1 - dp.light);
  ctx.beginPath(); ctx.arc(gripX - 4, gripY + 12, 3.4, 0, 7); ctx.fill();

  return { tipX, tipY, gripX, gripY, deckY };
}

// ------------------------------------------------------------------- bobber
export function drawBobber(ctx, x, y, dip = 0, time = 0) {
  const by = y + Math.sin(time * 2.6 + x * 0.02) * 2 + dip;
  ctx.save();
  ctx.translate(x, by);
  ctx.rotate(Math.sin(time * 2.2) * 0.12 + dip * 0.01);
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#c4452b';
  ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, -17); ctx.stroke();
  ctx.fillStyle = '#f0b35e';
  ctx.beginPath(); ctx.arc(0, -19, 3.4, 0, 7); ctx.fill();
  ctx.restore();
  return by;
}

// Expanding ripple rings where the bobber sits or a fish splashes.
export function drawRipples(ctx, ripples) {
  for (const r of ripples) {
    const t = r.age / r.life;
    if (t >= 1) continue;
    ctx.strokeStyle = `rgba(255,255,255,${(1 - t) * 0.55})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 6 + t * r.max, (6 + t * r.max) * 0.3, 0, 0, 7);
    ctx.stroke();
  }
}

// Splash droplets with simple gravity.
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const t = p.age / p.life;
    if (t >= 1) continue;
    ctx.fillStyle = p.color || `rgba(220,240,250,${1 - t})`;
    ctx.globalAlpha = 1 - t;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
