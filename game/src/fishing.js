// fishing.js — the cast → wait → read the bite → fight loop.
// Casting is a charged throw (distance picks the depth zone); the bite must
// be read from the bobber, not spammed; the fight is a tension duel where
// surges are telegraphed and reeling through one risks the line.

import { SPECIES, DAYPARTS } from './data.js';
import { speciesById, tackleStats, daypartOf, weatherOf, tideOf } from './state.js';
import { drawBackdrop, drawWater, drawAngler, drawFish, drawBobber, drawRipples, drawParticles, SCENE_W, WATER_Y, ANGLER_X } from './art.js';
import { sfx } from './audio.js';

const CAST_MIN_X = 330;
const CAST_MAX_X = 838;

export class Fishing {
  constructor(state, rng, hooks) {
    this.state = state;
    this.rng = rng;
    this.hooks = hooks;              // {message(text,kind), landed(fish), escaped(reason), phase(name)}
    this.phase = 'idle';             // idle|charging|casting|waiting|bite|fight|done
    this.time = 0;
    this.charge = 0;
    this.chargeDir = 1;
    this.bobber = null;              // {x,y,vx,vy,landed,dip}
    this.target = null;              // fish deciding whether to bite
    this.waitTimer = 0;
    this.waitTotal = 1;
    this.nibbleTimer = 0;
    this.biteTimer = 0;
    this.biteWindow = 0.7;
    this.fight = null;               // {fish,distance,tension,surge,surgeTimer,leap,...}
    this.ripples = [];
    this.particles = [];
    this.ambient = [];
    this.rodAngle = -0.52;
    this.bend = 0;
    this.message = '';
    this.messageUntil = 0;
    this.reelClick = 0;
    this.seedAmbient();
  }

  get ground() { return this.hooks.ground(); }
  get stats() { return tackleStats(this.state); }

  seedAmbient() {
    this.ambient = [];
    const pool = SPECIES.filter(s => s.grounds.includes(this.state.groundId));
    for (let i = 0; i < 8; i++) {
      const sp = pool[Math.floor(this.rng() * pool.length)] || SPECIES[0];
      this.ambient.push({
        species: sp,
        x: 280 + this.rng() * 560,
        y: WATER_Y + 46 + this.rng() * 230,
        dir: this.rng() > 0.5 ? 1 : -1,
        speed: 9 + this.rng() * 20,
        len: 34 + this.rng() * 54,
        wag: this.rng() * 9,
        leap: 0,
      });
    }
  }

  setPhase(phase) {
    this.phase = phase;
    this.hooks.phase?.(phase);
  }

  say(text, seconds = 2.6) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  // ------------------------------------------------------------ fish choice
  // Weighted pick from species that live here, favouring the right daypart,
  // bait family and depth zone; rarity and luck shape the tail. A released
  // fish at large in this ground may come back instead — bolder and bigger.
  pickFish(depthZone) {
    const st = this.state;
    const daypart = daypartOf(st.minutes);
    const stats = this.stats;

    const locals = st.released.filter(f => f.groundId === st.groundId);
    if (locals.length && this.rng() < 0.16 * stats.luck) {
      const friend = locals[Math.floor(this.rng() * locals.length)];
      const sp = speciesById[friend.speciesId];
      return this.makeFish(sp, friend.size, friend);
    }

    const weather = weatherOf(st.weather);
    let total = 0;
    const weighted = [];
    for (const sp of SPECIES) {
      if (!sp.grounds.includes(st.groundId)) continue;
      let w = [0, 100, 55, 26, 10, 3.2][sp.rarity];
      if (sp.day.includes(daypart)) w *= 2.1; else w *= 0.32;
      if (sp.bait === stats.baitFamily) w *= 1.9;
      if (sp.depth === depthZone) w *= 2.3;
      else if (Math.abs(sp.depth - depthZone) === 1) w *= 0.75;
      else w *= 0.28;
      if (st.weather === 'fog' && sp.rarity >= 4) w *= 1.8;
      const tide = tideOf(st.minutes);
      if (tide.id === 'high' && sp.depth === 2) w *= 1.7;   // deep fish ride the high tide in
      if (tide.id === 'flood' && sp.depth === 0) w *= 1.4;  // surface fish push inshore
      if (sp.rarity >= 3) w *= stats.luck;
      weighted.push([sp, w]); total += w;
    }
    let roll = this.rng() * total;
    let chosen = weighted[0][0];
    for (const [sp, w] of weighted) { roll -= w; if (roll <= 0) { chosen = sp; break; } }

    // size: bell-ish within the species range, luck nudges the top end
    const t = Math.min(1, (this.rng() + this.rng() + this.rng()) / 3 * (0.92 + stats.luck * 0.1));
    const size = Math.round(chosen.size[0] + (chosen.size[1] - chosen.size[0]) * t);
    return this.makeFish(chosen, size, null);
  }

  makeFish(sp, size, friend) {
    const avg = (sp.size[0] + sp.size[1]) / 2;
    let value = sp.value * Math.pow(size / avg, 1.6);
    if (friend) value *= 1 + 0.4 * friend.times;      // old friends are worth more
    return {
      speciesId: sp.id, species: sp, size,
      value: Math.max(1, Math.round(value)),
      name: friend ? friend.name : null,
      friend: friend || null,
      fightPower: sp.fight * (0.75 + size / sp.size[1] * 0.55) * (friend ? 1.18 : 1),
    };
  }

  depthZoneFor(x) {
    const t = (x - CAST_MIN_X) / (CAST_MAX_X - CAST_MIN_X);
    return t < 0.34 ? 0 : t < 0.72 ? 1 : 2;
  }

  // ------------------------------------------------------------------ input
  press() {
    if (this.phase === 'idle') {
      this.charge = 0; this.chargeDir = 1;
      this.setPhase('charging');
    } else if (this.phase === 'waiting') {
      // striking at a nibble scares the fish; only the real bite counts
      this.scare('Too soon — that was only a nibble.');
    } else if (this.phase === 'bite') {
      // striking in the first fifth of a second is a perfect hook
      const perfect = (this.biteWindow - this.biteTimer) < 0.2;
      this.hookFish(perfect);
    }
  }

  release() {
    if (this.phase === 'charging') this.cast();
  }

  cast() {
    const stats = this.stats;
    const reach = Math.min(1, this.charge * (0.72 + stats.power * 0.3));
    const landX = CAST_MIN_X + reach * (CAST_MAX_X - CAST_MIN_X);
    this.bobber = { x: ANGLER_X + 190, y: WATER_Y - 190, vx: 0, vy: 0, landed: false, dip: 0, landX };
    // simple ballistic arc to the landing point
    const flight = 0.85;
    this.bobber.vx = (landX - this.bobber.x) / flight;
    this.bobber.vy = (WATER_Y - this.bobber.y) / flight - 0.5 * 620 * flight;
    this.setPhase('casting');
    sfx.cast();
    this.state.castCount++;
    this.hooks.cast?.(this.depthZoneFor(landX));
  }

  scare(reason) {
    sfx.splash(false);
    this.say(reason);
    this.hooks.escaped?.(reason);
    this.reset();
  }

  hookFish(perfect = false) {
    const fish = this.target;
    fish.perfect = perfect;
    this.fight = {
      fish,
      distance: 0.55 + this.depthZoneFor(this.bobber.x) * 0.16,
      tension: perfect ? 0.08 : 0.25,
      surge: 'calm',            // calm | warning | surging
      surgeTimer: 1.6 + this.rng() * 1.8,
      leap: 0, leapDir: 1,
      x: this.bobber.x, y: WATER_Y + 60 + fish.species.depth * 55,
      wag: 0, overTime: 0,
    };
    this.setPhase('fight');
    sfx.hook();
    this.splash(this.bobber.x, WATER_Y, 16);
    this.say(perfect
      ? `Perfect hook!${fish.name ? ` It's ${fish.name}!` : ''} The line starts slack — use it.`
      : fish.name ? `It's ${fish.name}! Hold on — old friends fight hard.` : 'Hooked! Reel gently, ease off when it surges.', 3);
  }

  reset() {
    this.bobber = null;
    this.target = null;
    this.fight = null;
    this.charge = 0;
    this.setPhase('idle');
  }

  splash(x, y, count = 12, spread = 130) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y, vx: (this.rng() - 0.5) * spread, vy: -60 - this.rng() * 150,
        r: 1.6 + this.rng() * 3, age: 0, life: 0.5 + this.rng() * 0.45,
      });
    }
    this.ripples.push({ x, y: WATER_Y + 3, age: 0, life: 1.1, max: 46 + count * 2 });
  }

  // ----------------------------------------------------------------- update
  update(dt, held) {
    this.time += dt;
    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter(r => r.age < r.life);
    for (const p of this.particles) {
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
    }
    this.particles = this.particles.filter(p => p.age < p.life);

    // ambient fish drift and wrap; now and then one leaps clear of the water
    for (const f of this.ambient) {
      f.wag += dt * (3 + f.speed * 0.12);
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(this.time * 0.8 + f.wag) * 6 * dt;
      if (f.leap > 0) f.leap = Math.max(0, f.leap - dt * 1.4);
      else if (this.rng() < dt * 0.012 && f.y < WATER_Y + 120) {
        f.leap = 1;
        this.splash(f.x, WATER_Y, 7, 90);
      }
      if (f.x > SCENE_W + 70) { f.x = -70; }
      if (f.x < -70) { f.x = SCENE_W + 70; }
    }

    const targetAngle = { idle: -0.52, charging: -1.08, casting: -0.18, waiting: -0.38, bite: -0.3, fight: -0.62 }[this.phase] ?? -0.52;
    this.rodAngle += (targetAngle - this.rodAngle) * Math.min(1, dt * 7);
    const targetBend = this.phase === 'fight' && this.fight
      ? Math.min(1, this.fight.tension / this.stats.tensionCap) : this.phase === 'charging' ? this.charge * 0.35 : 0;
    this.bend += (targetBend - this.bend) * Math.min(1, dt * 6);

    switch (this.phase) {
      case 'charging': {
        this.charge += this.chargeDir * dt * 0.85;
        if (this.charge >= 1) { this.charge = 1; this.chargeDir = -1; }
        if (this.charge <= 0) { this.charge = 0; this.chargeDir = 1; }
        break;
      }
      case 'casting': {
        const b = this.bobber;
        b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y >= WATER_Y && b.vy > 0) {
          b.y = WATER_Y; b.landed = true;
          sfx.plip();
          this.splash(b.x, WATER_Y, 8, 80);
          this.beginWait();
        }
        break;
      }
      case 'waiting': {
        const b = this.bobber;
        b.dip *= Math.pow(0.02, dt);
        this.waitTimer -= dt;
        this.nibbleTimer -= dt;
        if (this.nibbleTimer <= 0 && this.waitTimer > 0.7) {
          this.nibbleTimer = 0.9 + this.rng() * 1.6;
          b.dip = 5 + this.rng() * 5;
          sfx.nibble();
          this.ripples.push({ x: b.x, y: WATER_Y + 3, age: 0, life: 0.9, max: 30 });
          this.say('…a nibble. Wait for the plunge.', 1.4);
        }
        if (this.waitTimer <= 0) {
          b.dip = 22;
          this.biteWindow = Math.max(0.42, 0.78 - this.target.species.rarity * 0.06);
          this.biteTimer = this.biteWindow;
          this.setPhase('bite');
          sfx.bite();
          this.splash(b.x, WATER_Y, 10, 90);
          this.say('NOW! Strike!', 0.8);
        }
        break;
      }
      case 'bite': {
        this.bobber.dip = 20 + Math.sin(this.time * 30) * 4;
        this.biteTimer -= dt;
        if (this.biteTimer <= 0) this.scare('It spat the hook. Read the plunge, then strike.');
        break;
      }
      case 'fight': this.updateFight(dt, held); break;
    }
  }

  beginWait() {
    const zone = this.depthZoneFor(this.bobber.x);
    this.target = this.pickFish(zone);
    const dp = DAYPARTS.find(d => d.id === daypartOf(this.state.minutes));
    const rate = this.stats.bite * dp.bite * weatherOf(this.state.weather).bite * tideOf(this.state.minutes).bite;
    this.waitTimer = (2.2 + this.rng() * 4.5) / rate;
    this.waitTotal = this.waitTimer;
    this.nibbleTimer = 0.8 + this.rng() * 1.2;
    this.setPhase('waiting');
    const zoneName = ['the shallows', 'mid-water', 'the deep'][zone];
    this.say(`Cast into ${zoneName}. Watch the bobber…`, 2.2);
  }

  updateFight(dt, held) {
    const f = this.fight;
    const stats = this.stats;
    f.wag += dt * (7 + f.fish.fightPower);
    f.surgeTimer -= dt;

    // surge cycle: calm → warning (telegraphed) → surging → calm
    if (f.surgeTimer <= 0) {
      if (f.surge === 'calm') {
        f.surge = 'warning'; f.surgeTimer = 0.65;
        this.say('It\'s gathering itself — ease off!', 1.1);
      } else if (f.surge === 'warning') {
        f.surge = 'surging'; f.surgeTimer = 0.9 + this.rng() * 0.7;
        sfx.surge();
        if (f.distance < 0.55 && this.rng() < 0.55) { f.leap = 1; f.leapDir = this.rng() > 0.5 ? 1 : -1; }
      } else {
        f.surge = 'calm'; f.surgeTimer = Math.max(1.1, 2.6 - f.fish.fightPower * 0.14) + this.rng() * 1.4;
      }
    }
    if (f.leap > 0) {
      const before = f.leap;
      f.leap = Math.max(0, f.leap - dt * 1.5);
      if (before > 0.5 && f.leap <= 0.5) this.splash(f.x, WATER_Y, 18, 170);
    }

    const power = f.fish.fightPower;
    if (held) {
      // reeling gains line; tension climbs, violently so during a surge
      const gain = (0.16 * stats.control) / (0.55 + power * 0.11);
      f.distance -= gain * dt * (f.surge === 'surging' ? 0.25 : 1);
      f.tension += dt * (0.34 + power * 0.045) * (f.surge === 'surging' ? 2.6 : f.surge === 'warning' ? 1.5 : 1) / stats.control;
      this.reelClick -= dt;
      if (this.reelClick <= 0) { this.reelClick = 0.09; sfx.reel(); }
    } else {
      f.tension -= dt * 0.85;
      // a surging fish takes line back if you give it slack
      if (f.surge === 'surging') f.distance += dt * (0.05 + power * 0.008);
      else f.distance += dt * 0.008;
    }
    f.tension = Math.max(0.04, f.tension);
    f.distance = Math.min(1.12, f.distance);

    // fish position follows distance; it thrashes side to side
    const shoreX = ANGLER_X + 150;
    f.x = shoreX + f.distance * (CAST_MAX_X - shoreX);
    const baseY = WATER_Y + 54 + f.fish.species.depth * 58;
    f.y = baseY + Math.sin(this.time * 2.6) * 16 - (f.leap > 0 ? Math.sin(f.leap * Math.PI) * 150 : 0);
    if (f.leap > 0 && f.y < WATER_Y - 6 && this.rng() < 0.5) this.splash(f.x, WATER_Y, 3, 70);

    if (f.tension >= stats.tensionCap) {
      f.overTime += dt;
      if (f.overTime > 0.32) {
        sfx.snap();
        this.splash(f.x, WATER_Y, 20, 180);
        this.scare(`The line snapped! A ${f.fish.species.name} too strong for this tackle.`);
        return;
      }
    } else f.overTime = Math.max(0, f.overTime - dt * 2);

    if (f.distance >= 1.1) {
      this.scare(`It ran for the deep and threw the hook — the ${f.fish.species.name} is gone.`);
      return;
    }
    if (f.distance <= 0.045) {
      const fish = f.fish;
      sfx.splash(true);
      this.splash(ANGLER_X + 150, WATER_Y, 26, 200);
      this.reset();
      this.hooks.landed?.(fish);
    }
  }

  // ------------------------------------------------------------------- draw
  draw(ctx, view) {
    drawBackdrop(ctx, view);
    drawWater(ctx, view);

    // ambient silhouettes under the surface, one occasionally leaping
    for (const f of this.ambient) {
      const leapY = f.leap > 0 ? Math.sin(f.leap * Math.PI) * 118 : 0;
      drawFish(ctx, f.x, f.y - leapY, f.len, f.dir, f.species, {
        wag: f.wag, silhouette: leapY < 26, alpha: 0.85,
        tilt: f.leap > 0 ? Math.sin(f.leap * Math.PI * 2) * 0.45 : 0,
      });
    }

    // the fish that is deciding about your bait: a shadow closing on the
    // bobber as the wait runs down, so the bite can be read, not guessed
    if ((this.phase === 'waiting' || this.phase === 'bite') && this.target && this.bobber) {
      const progress = this.phase === 'bite' ? 1
        : Math.min(1, Math.max(0, 1 - this.waitTimer / this.waitTotal));
      const ease = progress * progress * (3 - 2 * progress);
      const fromX = this.bobber.x + 300;
      const tx = fromX + (this.bobber.x - 26 - fromX) * ease;
      const ty = WATER_Y + 44 + this.target.species.depth * 52 + Math.sin(this.time * 2.2) * 7;
      const len = 52 + this.target.size * 0.8;
      drawFish(ctx, tx, ty, len, -1, this.target.species, {
        wag: this.time * 6, silhouette: true, alpha: 0.55 + progress * 0.4,
      });
      if (progress > 0.72 && this.phase === 'waiting') {
        ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,233,184,0.9)';
        ctx.fillText('something is circling the bait…', tx, ty - len * 0.34 - 8);
      }
    }

    const { tipX, tipY } = drawAngler(ctx, view, this.rodAngle, this.bend);

    // cast guide while charging: where the bobber will land + depth zone
    if (this.phase === 'charging') {
      const stats = this.stats;
      const reach = Math.min(1, this.charge * (0.72 + stats.power * 0.3));
      const landX = CAST_MIN_X + reach * (CAST_MAX_X - CAST_MIN_X);
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo((tipX + landX) / 2, WATER_Y - 230, landX, WATER_Y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,217,138,0.95)';
      ctx.beginPath(); ctx.ellipse(landX, WATER_Y + 3, 20, 6, 0, 0, 7); ctx.stroke();
      const zone = ['SHALLOWS · surface fish', 'MID-WATER', 'DEEP · bottom fish'][this.depthZoneFor(landX)];
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,24,36,0.72)';
      const w = ctx.measureText(zone).width + 18;
      roundRect(ctx, landX - w / 2, WATER_Y - 44, w, 24, 8); ctx.fill();
      ctx.fillStyle = '#ffe9b8';
      ctx.fillText(zone, landX, WATER_Y - 28);
      ctx.restore();
    }

    // the line: from rod tip to bobber or fish, sagging when slack, taut in a fight
    let lineEnd = null;
    if (this.bobber && this.phase !== 'fight') lineEnd = { x: this.bobber.x, y: this.bobber.y };
    if (this.phase === 'fight' && this.fight) {
      const f = this.fight;
      lineEnd = { x: f.x - f.fish.size * 0.4, y: Math.min(f.y, WATER_Y + 130) };
    }
    if (lineEnd) {
      const tensionT = this.phase === 'fight' && this.fight
        ? Math.min(1, this.fight.tension / this.stats.tensionCap) : 0.15;
      const sag = (1 - tensionT) * 46;
      ctx.strokeStyle = tensionT > 0.82 ? 'rgba(255,120,90,0.95)' : 'rgba(240,248,255,0.85)';
      ctx.lineWidth = tensionT > 0.82 ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo((tipX + lineEnd.x) / 2, Math.max(tipY, lineEnd.y) + sag, lineEnd.x, lineEnd.y);
      ctx.stroke();
    }

    if (this.bobber && this.phase !== 'fight') {
      if (this.phase === 'casting') drawBobber(ctx, this.bobber.x, this.bobber.y, 0, this.time);
      else drawBobber(ctx, this.bobber.x, WATER_Y, this.bobber.dip, this.time);
      if (this.phase === 'bite') {
        ctx.font = '900 44px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd98a';
        ctx.strokeStyle = 'rgba(90,40,10,0.9)'; ctx.lineWidth = 6;
        const bounce = Math.abs(Math.sin(this.time * 14)) * 10;
        ctx.strokeText('!', this.bobber.x, WATER_Y - 46 - bounce);
        ctx.fillText('!', this.bobber.x, WATER_Y - 46 - bounce);
      }
    }

    // the hooked fish, in colour, thrashing
    if (this.phase === 'fight' && this.fight) {
      const f = this.fight;
      const len = 56 + f.fish.size * 0.85;
      const shake = f.surge === 'warning' ? Math.sin(this.time * 46) * 4 : 0;
      drawFish(ctx, f.x + shake, f.y, len, -1, f.fish.species, {
        wag: f.wag, tilt: f.leap > 0 ? Math.sin(f.leap * Math.PI * 2) * 0.5 : Math.sin(this.time * 3) * 0.08,
        glowPulse: this.time * 5,
      });
      if (f.fish.name) {
        ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe9b8';
        ctx.strokeStyle = 'rgba(10,24,36,0.85)'; ctx.lineWidth = 4;
        const label = `★ ${f.fish.name}`;
        ctx.strokeText(label, f.x, f.y - len * 0.42 - 12);
        ctx.fillText(label, f.x, f.y - len * 0.42 - 12);
      }
      this.drawFightHud(ctx);
    }

    drawRipples(ctx, this.ripples);
    drawParticles(ctx, this.particles);

    if (this.phase === 'charging') this.drawChargeBar(ctx);
    if (this.message && this.time < this.messageUntil) this.drawMessage(ctx);
  }

  drawChargeBar(ctx) {
    const w = 340, x = (SCENE_W - w) / 2, y = 64;
    ctx.save();
    ctx.fillStyle = 'rgba(10,24,36,0.78)';
    roundRect(ctx, x - 14, y - 30, w + 28, 58, 12); ctx.fill();
    ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText('CAST POWER — release to throw', SCENE_W / 2, y - 12);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x, y, w, 14, 7); ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7ac74f'); grad.addColorStop(0.62, '#f0b35e'); grad.addColorStop(1, '#e85a3d');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, w * this.charge, 14, 7); ctx.fill();
    ctx.restore();
  }

  drawFightHud(ctx) {
    const f = this.fight;
    const cap = this.stats.tensionCap;
    const t = Math.min(1, f.tension / cap);
    const w = 430, x = (SCENE_W - w) / 2, y = 40;
    ctx.save();
    ctx.fillStyle = 'rgba(10,24,36,0.8)';
    roundRect(ctx, x - 16, y - 14, w + 32, 86, 14); ctx.fill();

    ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9b8';
    const name = f.fish.name ? `★ ${f.fish.name} the ${f.fish.species.name}` : f.fish.species.name;
    ctx.fillText(`${name} · ${f.fish.size} cm`, x, y + 6);
    ctx.textAlign = 'right';
    ctx.fillStyle = f.surge === 'surging' ? '#ff9a7a' : f.surge === 'warning' ? '#ffd98a' : '#a8d8b8';
    ctx.fillText(f.surge === 'surging' ? 'SURGING — LET IT RUN' : f.surge === 'warning' ? 'GATHERING…' : 'REEL — HOLD', x + w, y + 6);

    // tension bar with danger zone
    ctx.textAlign = 'left'; ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('LINE TENSION', x, y + 26);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, x, y + 32, w, 13, 6); ctx.fill();
    ctx.fillStyle = 'rgba(232,90,61,0.5)';
    roundRect(ctx, x + w * 0.82, y + 32, w * 0.18, 13, 6); ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7ac74f'); grad.addColorStop(0.65, '#f0b35e'); grad.addColorStop(1, '#e83d2b');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y + 32, Math.max(8, w * t), 13, 6); ctx.fill();

    // distance-to-shore bar
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('DISTANCE TO SHORE', x, y + 62);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, x, y + 66, w, 8, 4); ctx.fill();
    ctx.fillStyle = '#6ec3e8';
    roundRect(ctx, x, y + 66, w * Math.max(0.02, 1 - f.distance), 8, 4); ctx.fill();
    ctx.restore();
  }

  drawMessage(ctx) {
    ctx.save();
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(this.message).width + 36;
    const x = (SCENE_W - w) / 2, y = 556;
    ctx.fillStyle = 'rgba(10,24,36,0.82)';
    roundRect(ctx, x, y, w, 38, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.5)'; ctx.lineWidth = 1.4;
    roundRect(ctx, x, y, w, 38, 12); ctx.stroke();
    ctx.fillStyle = '#fff3d8';
    ctx.fillText(this.message, SCENE_W / 2, y + 25);
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
