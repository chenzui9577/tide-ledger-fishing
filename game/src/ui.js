// ui.js — the harbour ledger around the water: top bar (day, clock, weather,
// coins, rank), and six tabs — Grounds, Codex, Shop, Orders, Log, Feats.
// Also the catch card, day summary and help overlays.

import { GROUNDS, SPECIES, TACKLE, FEATS, DAYPARTS, RARITY_NAMES, RARITY_COLORS } from './data.js';
import { speciesById, groundById, rankOf, daypartOf, clockText, weatherOf, tackleStats, tideOf } from './state.js';
import { drawFish } from './art.js';
import { sfx } from './audio.js';

const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(state, actions) {
    this.state = state;
    this.actions = actions;   // {travel,buy,equip,sellAll,deliver,sleep,toggleMute,reset}
    this.tab = 'grounds';
    this.bindTabs();
    this.bindTopbar();
  }

  bindTabs() {
    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.tab = btn.dataset.tab;
        sfx.page();
        this.render();
      });
    });
  }

  bindTopbar() {
    $('#btn-sleep').addEventListener('click', () => this.actions.sleep());
    $('#btn-mute').addEventListener('click', () => this.actions.toggleMute());
    $('#btn-help').addEventListener('click', () => this.showHelp());
  }

  openTab(tab) { this.tab = tab; this.render(); }

  render() {
    this.renderTopbar();
    document.querySelectorAll('[data-tab]').forEach(btn =>
      btn.classList.toggle('active', btn.dataset.tab === this.tab));
    const panel = $('#panel');
    panel.innerHTML = {
      grounds: () => this.groundsHtml(),
      codex: () => this.codexHtml(),
      shop: () => this.shopHtml(),
      orders: () => this.ordersHtml(),
      log: () => this.logHtml(),
      feats: () => this.featsHtml(),
    }[this.tab]();
    this.bindPanel();
    if (this.tab === 'codex') this.paintCodexFish();
  }

  renderTopbar() {
    const s = this.state;
    const dp = DAYPARTS.find(d => d.id === daypartOf(s.minutes));
    const weather = weatherOf(s.weather);
    const rank = rankOf(s);
    const creelValue = s.creel.reduce((sum, f) => sum + f.value, 0);
    $('#hud-day').textContent = `Day ${s.day}`;
    $('#hud-clock').textContent = `${dp.icon} ${clockText(s.minutes)} · ${dp.name}`;
    $('#hud-weather').textContent = `${weather.icon} ${weather.name}`;
    $('#hud-weather').title = weather.note;
    const tide = tideOf(s.minutes);
    $('#hud-tide').textContent = `${tide.icon} ${tide.name}`;
    $('#hud-tide').title = tide.note;
    $('#hud-coins').textContent = `◉ ${s.coins} coins`;
    $('#hud-creel').textContent = `Creel ${s.creel.length} fish · ${creelValue}c`;
    const derbyChip = $('#hud-derby');
    derbyChip.hidden = !s.derby;
    if (s.derby) derbyChip.textContent = `🏆 Derby ${s.derby.score} pts · ${s.derby.castsLeft} casts left`;
    if (s.streak >= 2) $('#hud-creel').textContent += ` · 🔥 streak ${s.streak}`;
    $('#hud-rank').textContent = `Rank ${rank.rank} · ${rank.title}`;
    const xpPct = rank.next
      ? Math.round(((s.xp - rank.xp) / (rank.next.xp - rank.xp)) * 100) : 100;
    $('#hud-xp-fill').style.width = `${xpPct}%`;
    $('#hud-xp-label').textContent = rank.next ? `${s.xp} / ${rank.next.xp} XP` : `${s.xp} XP · max rank`;
    $('#btn-mute').textContent = s.muted ? '🔇 Sound off' : '🔊 Sound on';
    const ground = groundById[s.groundId];
    $('#scene-title').textContent = ground.name;
    $('#scene-tag').textContent = ground.tag;
  }

  // ------------------------------------------------------------------ tabs
  groundsHtml() {
    const s = this.state;
    const rank = rankOf(s).rank;
    const cards = GROUNDS.map(g => {
      const here = SPECIES.filter(sp => sp.grounds.includes(g.id));
      const found = here.filter(sp => s.codex[sp.id]).length;
      const friends = s.released.filter(f => f.groundId === g.id);
      const locked = rank < g.unlock;
      const current = s.groundId === g.id;
      return `<article class="ground-card scene-${g.scene} ${current ? 'current' : ''} ${locked ? 'locked' : ''}">
        <div class="ground-head">
          <h3>${esc(g.name)}</h3>
          <span class="ground-badge">${current ? 'YOU ARE HERE' : locked ? `RANK ${g.unlock}` : 'OPEN'}</span>
        </div>
        <p class="ground-tag">${esc(g.tag)}</p>
        <p class="ground-desc">${esc(g.desc)}</p>
        <p class="ground-meta">${here.length} species live here · ${found} discovered
          ${friends.length ? `· ★ ${friends.map(f => esc(f.name)).join(', ')} at large` : ''}</p>
        <button class="btn ${current ? 'btn-ghost' : 'btn-main'}" data-travel="${g.id}" ${locked || current ? 'disabled' : ''}>
          ${current ? 'Fishing here' : locked ? `Reach rank ${g.unlock} to travel` : 'Travel & fish →'}</button>
      </article>`;
    }).join('');
    const weather = weatherOf(s.weather);
    const derbyCard = `<article class="order-card">
        <div class="order-head"><h3>🏆 Harbour Derby</h3>
          <span class="order-reward">${s.derby ? `${s.derby.score} pts · ${s.derby.castsLeft} casts left` : `best ${s.derbyBest} pts`}</span></div>
        <p class="order-line">Ten casts, wherever you stand. Rarity ×10 + size ÷4 + 15 for a perfect hook.
        The harbour pays a purse of half your score.</p>
        <button class="btn btn-gold btn-wide" data-derby ${s.derby ? 'disabled' : ''}>
          ${s.derby ? 'Derby running — cast!' : 'Enter the derby (10 casts)'}</button>
      </article>
      <article class="order-card">
        <div class="order-head"><h3>${weather.icon} Today: ${weather.name}</h3>
          <span class="order-reward">bite ×${weather.bite}</span></div>
        <p class="order-line">${weather.note}</p>
        <p class="order-hint">Bite by daypart — ◐ Dawn ×1.25 · ☀ Day ×1.0 · ◑ Dusk ×1.3 · ☾ Night ×0.85
        (but the legendary ones only move at night).</p>
        <p class="order-hint">${tideOf(s.minutes).icon} <b>${tideOf(s.minutes).name}</b> — ${tideOf(s.minutes).note}
        Tide turns every 90 minutes: flood ⇑ bites ×1.2, high ▲ brings deep fish close, ebb ⇓ ×1.05, low ▼ ×0.85.</p>
      </article>`;
    return `<div class="panel-head"><h2>6 Fishing Grounds</h2>
      <p>Each ground holds different species. Dawn and dusk bite hardest; night belongs to the strange ones.</p></div>${derbyCard}${cards}`;
  }

  codexHtml() {
    const s = this.state;
    const found = Object.keys(s.codex).length;
    const cells = SPECIES.map(sp => {
      const entry = s.codex[sp.id];
      const grounds = sp.grounds.map(id => groundById[id].name.split(' ')[0]).join(' · ');
      return `<article class="codex-cell ${entry ? '' : 'undiscovered'}">
        <canvas class="codex-fish" width="132" height="56" data-fish="${sp.id}"></canvas>
        <h4 style="color:${entry ? RARITY_COLORS[sp.rarity] : '#5a6b7a'}">${entry ? esc(sp.name) : '???'}</h4>
        <p class="codex-rarity">${RARITY_NAMES[sp.rarity]} · ${sp.size[0]}–${sp.size[1]} cm</p>
        ${entry
          ? `<p class="codex-meta">Caught ×${entry.count} · best ${entry.best} cm<br>${esc(sp.blurb)}</p>`
          : `<p class="codex-meta">Lives: ${esc(grounds)}<br>Active: ${sp.day.join(', ')} · loves ${sp.bait}</p>`}
      </article>`;
    }).join('');
    return `<div class="panel-head"><h2>Species Codex — ${found} / 32</h2>
      <p>Every fish in the ledger. Undiscovered entries hint where and when to look.</p></div>
      <div class="codex-grid">${cells}</div>`;
  }

  paintCodexFish() {
    document.querySelectorAll('canvas[data-fish]').forEach(canvas => {
      const sp = speciesById[canvas.dataset.fish];
      const ctx = canvas.getContext('2d');
      const known = !!this.state.codex[sp.id];
      drawFish(ctx, 66, 30, Math.min(112, 44 + sp.size[1] * 0.34), 1, sp,
        { wag: 1.2, silhouette: !known, glowPulse: 2 });
    });
  }

  shopHtml() {
    const s = this.state;
    const creelValue = s.creel.reduce((sum, f) => sum + f.value, 0);
    const stats = tackleStats(s);
    const groups = [
      ['rod', 'Rods — cast farther, control the fight'],
      ['line', 'Lines — hold more tension before snapping'],
      ['bait', 'Baits — bite faster, attract their favourites'],
      ['boat', 'Boat & ledger — luck with rare fish and old friends'],
    ];
    let html = `<div class="panel-head"><h2>Harbour Shop</h2>
      <p>Sell the creel, then spend it on 18 tackle upgrades. Equipped: <b>${esc(stats.rod.name)}</b>,
      <b>${esc(stats.line.name)}</b>, <b>${esc(stats.bait.name)}</b>.</p>
      <button class="btn btn-gold btn-wide" data-sell ${s.creel.length ? '' : 'disabled'}>
        Sell creel — ${s.creel.length} fish for ${creelValue} coins</button></div>`;
    for (const [kind, label] of groups) {
      html += `<h3 class="shop-group">${label}</h3>`;
      for (const item of TACKLE.filter(t => t.kind === kind)) {
        const owned = s.owned.includes(item.id);
        const equipped = s.equip[kind] === item.id;
        const afford = s.coins >= item.price;
        const stat = kind === 'rod' ? `Cast ×${item.power} · control ×${item.control}`
          : kind === 'line' ? `Tension cap ×${item.cap}`
          : kind === 'bait' ? `${item.family} bait · bite ×${item.bite}`
          : `Luck ×${item.luck}`;
        html += `<article class="shop-item ${equipped ? 'equipped' : ''}">
          <div class="shop-info">
            <h4>${esc(item.name)} ${equipped ? '<span class="tag">EQUIPPED</span>' : owned && kind !== 'boat' ? '<span class="tag tag-owned">OWNED</span>' : owned ? '<span class="tag tag-owned">ACTIVE</span>' : ''}</h4>
            <p>${esc(item.desc)}</p><p class="shop-stat">${stat}</p>
          </div>
          ${owned
            ? (kind === 'boat' || equipped ? '' : `<button class="btn btn-ghost" data-equip="${item.id}">Equip</button>`)
            : `<button class="btn ${afford ? 'btn-main' : 'btn-ghost'}" data-buy="${item.id}" ${afford ? '' : 'disabled'}>◉ ${item.price}</button>`}
        </article>`;
      }
    }
    return html;
  }

  ordersHtml() {
    const s = this.state;
    const cards = s.orders.map((order, i) => {
      const sp = speciesById[order.speciesId];
      const inCreel = s.creel.filter(f => f.speciesId === order.speciesId).length;
      const ready = !order.done && inCreel >= order.need;
      return `<article class="order-card ${order.done ? 'done' : ''}">
        <div class="order-head"><h3>${esc(order.giver)}</h3>
          <span class="order-reward">${order.done ? 'DELIVERED ✓' : `◉ ${order.reward}`}</span></div>
        <p class="order-line">“${esc(order.line)}”</p>
        <p class="order-need">Wants <b>${order.need} × ${esc(sp.name)}</b>
          <span class="order-progress">— in your creel: ${Math.min(inCreel, order.need)} / ${order.need}</span></p>
        <p class="order-hint">Found at ${sp.grounds.map(id => esc(groundById[id].name)).join(', ')} · active ${sp.day.join(', ')}</p>
        ${order.done ? '' : `<button class="btn ${ready ? 'btn-gold' : 'btn-ghost'} btn-wide" data-deliver="${i}" ${ready ? '' : 'disabled'}>
          ${ready ? `Deliver ${order.need} × ${esc(sp.name)} for ${order.reward} coins` : 'Catch more to deliver'}</button>`}
      </article>`;
    }).join('');
    return `<div class="panel-head"><h2>Harbour Orders</h2>
      <p>Three fresh orders every morning. They pay well above market price — check before you sell.</p></div>${cards}`;
  }

  logHtml() {
    const s = this.state;
    const friends = s.released.length
      ? s.released.map(f => {
          const sp = speciesById[f.speciesId];
          return `<li>★ <b>${esc(f.name)}</b> the ${esc(sp.name)} — ${f.size} cm, released ×${f.times},
            last seen at ${esc(groundById[f.groundId].name)} (day ${f.day}). Growing bolder…</li>`;
        }).join('')
      : '<li>No released fish yet. Let one go and it will remember you.</li>';
    const lines = s.log.length
      ? s.log.map(l => `<li class="log-${l.kind}"><span class="log-day">Day ${l.day}</span> ${esc(l.text)}</li>`).join('')
      : '<li>The ledger is blank. Cast a line.</li>';
    return `<div class="panel-head"><h2>The Ledger</h2>
      <p>Today: <b>${s.today.caught} fish</b> · earned <b>${s.today.earned} coins</b>
      ${s.today.bestName ? `· best ${esc(s.today.bestName)} (${s.today.best} cm)` : ''}.
      Lifetime: ${s.stats.caught} caught, ${s.stats.released} released, ${s.stats.reunions} reunions,
      ${s.stats.earned} coins earned.</p></div>
      <h3 class="shop-group">★ Fish who remember you (${s.released.length})</h3>
      <ul class="ledger-list">${friends}</ul>
      <h3 class="shop-group">Ledger entries</h3>
      <ul class="ledger-list">${lines}</ul>
      <button class="btn btn-ghost btn-wide" data-reset>Start a new ledger (erase save)</button>`;
  }

  featsHtml() {
    const s = this.state;
    const cells = FEATS.map(feat => {
      const earned = s.feats.includes(feat.id);
      return `<article class="feat-cell ${earned ? 'earned' : ''}">
        <div class="feat-medal">${earned ? '★' : '☆'}</div>
        <h4>${esc(feat.name)}</h4><p>${esc(feat.desc)}</p>
        <p class="feat-state">${earned ? 'Earned · +25 coins' : 'Not yet'}</p>
      </article>`;
    }).join('');
    return `<div class="panel-head"><h2>Feats — ${s.feats.length} / 12</h2>
      <p>Deeds worth writing in the ledger. Each pays 25 coins when earned.</p></div>
      <div class="feat-grid">${cells}</div>`;
  }

  bindPanel() {
    const panel = $('#panel');
    panel.querySelectorAll('[data-travel]').forEach(b =>
      b.addEventListener('click', () => this.actions.travel(b.dataset.travel)));
    panel.querySelectorAll('[data-buy]').forEach(b =>
      b.addEventListener('click', () => this.actions.buy(b.dataset.buy)));
    panel.querySelectorAll('[data-equip]').forEach(b =>
      b.addEventListener('click', () => this.actions.equip(b.dataset.equip)));
    panel.querySelectorAll('[data-deliver]').forEach(b =>
      b.addEventListener('click', () => this.actions.deliver(Number(b.dataset.deliver))));
    const derby = panel.querySelector('[data-derby]');
    if (derby) derby.addEventListener('click', () => this.actions.startDerby());
    const sell = panel.querySelector('[data-sell]');
    if (sell) sell.addEventListener('click', () => this.actions.sellAll());
    const reset = panel.querySelector('[data-reset]');
    if (reset) reset.addEventListener('click', () => this.actions.reset());
  }

  // --------------------------------------------------------------- overlays
  showOverlay(html) {
    const overlay = $('#overlay');
    overlay.innerHTML = `<div class="overlay-card">${html}</div>`;
    overlay.classList.add('show');
    return overlay;
  }
  hideOverlay() {
    const overlay = $('#overlay');
    overlay.classList.remove('show');
    overlay.innerHTML = '';
  }

  // The catch card: keep it for the creel, or release it and be remembered.
  showCatch(fish, meta, onKeep, onRelease) {
    const sp = fish.species;
    const overlay = this.showOverlay(`
      <p class="catch-kicker">${meta.perfect ? '✦ PERFECT HOOK ✦ ' : ''}${meta.isNew ? '✦ NEW SPECIES FOR THE CODEX ✦' : meta.isRecord ? '✦ PERSONAL RECORD ✦' : 'LANDED'}${meta.streak >= 2 ? ` · 🔥 STREAK ${meta.streak}` : ''}</p>
      <h2 class="catch-name" style="color:${RARITY_COLORS[sp.rarity]}">
        ${fish.name ? `★ ${esc(fish.name)} the ` : ''}${esc(sp.name)}</h2>
      <canvas id="catch-fish" width="420" height="170"></canvas>
      <div class="catch-stats">
        <div><span>${fish.size} cm</span><label>length</label></div>
        <div><span>${RARITY_NAMES[sp.rarity]}</span><label>rarity</label></div>
        <div><span>◉ ${fish.value}</span><label>market value</label></div>
        <div><span>+${meta.xp} XP</span><label>experience</label></div>
      </div>
      <p class="catch-blurb">${esc(sp.blurb)}</p>
      ${fish.name ? `<p class="catch-friend">You released ${esc(fish.name)} before. It came back bigger — and it remembers your hands.</p>` : ''}
      <div class="catch-actions">
        <button class="btn btn-main btn-big" id="catch-keep">Keep in creel</button>
        <button class="btn btn-gold btn-big" id="catch-release">Release — let it remember you ★</button>
      </div>
      <p class="catch-note">Released fish get a name, grow while free, and return bolder: worth more, harder to land.</p>`);
    const canvas = overlay.querySelector('#catch-fish');
    const ctx = canvas.getContext('2d');
    let start = performance.now();
    const animate = now => {
      if (!document.body.contains(canvas)) return;
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, 420, 170);
      drawFish(ctx, 210, 88 + Math.sin(t * 2.2) * 5, Math.min(330, 120 + fish.size * 1.15), 1, sp,
        { wag: t * 7, glowPulse: t * 5 });
      requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
    overlay.querySelector('#catch-keep').addEventListener('click', () => { this.hideOverlay(); onKeep(); });
    overlay.querySelector('#catch-release').addEventListener('click', () => { this.hideOverlay(); onRelease(); });
  }

  showDaySummary(summary, onWake) {
    const overlay = this.showOverlay(`
      <p class="catch-kicker">THE LEDGER CLOSES ON DAY ${summary.day}</p>
      <h2 class="catch-name">What the day was worth</h2>
      <div class="catch-stats">
        <div><span>${summary.caught}</span><label>fish landed</label></div>
        <div><span>◉ ${summary.earned}</span><label>coins earned</label></div>
        <div><span>${summary.best ? `${summary.best} cm` : '—'}</span><label>${summary.bestName ? esc(summary.bestName) : 'best catch'}</label></div>
        <div><span>${summary.species} / 32</span><label>codex</label></div>
      </div>
      <p class="catch-blurb">Tomorrow: ${summary.weatherIcon} ${esc(summary.weatherName)} — ${esc(summary.weatherNote)}
      Three new harbour orders will be waiting, and every fish you released grows a little bolder overnight.</p>
      <div class="catch-actions">
        <button class="btn btn-main btn-big" id="wake">Wake at dawn — day ${summary.day + 1} →</button>
      </div>`);
    overlay.querySelector('#wake').addEventListener('click', () => { this.hideOverlay(); onWake(); });
  }

  showDerbyResult(result) {
    const overlay = this.showOverlay(`
      <p class="catch-kicker">🏆 HARBOUR DERBY — FINAL SCORE</p>
      <h2 class="catch-name">${result.score} points</h2>
      <div class="catch-stats">
        <div><span>${result.landed} / 10</span><label>casts landed</label></div>
        <div><span>◉ ${result.purse}</span><label>prize purse</label></div>
        <div><span>${result.best}</span><label>${result.isBest ? 'new personal best!' : 'personal best'}</label></div>
        <div><span>${result.score >= 220 ? 'S' : result.score >= 160 ? 'A' : result.score >= 110 ? 'B' : result.score >= 60 ? 'C' : 'D'}</span><label>derby grade</label></div>
      </div>
      <p class="catch-blurb">${result.isBest
        ? 'The harbour bell rings for you. Your name goes on the derby board.'
        : 'The old hands nod approvingly. Beat your best next tide.'}</p>
      <div class="catch-actions"><button class="btn btn-main btn-big" id="derby-close">Back to the water</button></div>`);
    overlay.querySelector('#derby-close').addEventListener('click', () => this.hideOverlay());
  }

  showHelp() {
    const overlay = this.showOverlay(`
      <p class="catch-kicker">HOW TO FISH THE LEDGER</p>
      <h2 class="catch-name">Tide Ledger</h2>
      <div class="help-body">
        <p><b>Cast:</b> hold <kbd>SPACE</kbd> or hold the mouse on the water to charge, release to throw.
        Short casts land in the shallows (surface fish), long casts in the deep (bottom fish).</p>
        <p><b>Read the bite:</b> nibbles dip the bobber gently — striking then scares the fish.
        When it <b>plunges</b> with a <b>!</b>, strike at once.</p>
        <p><b>Fight:</b> hold to reel, but watch the tension bar. When the fish gathers itself
        and surges, <b>let go</b> and let it run, or the line snaps. Land it before it runs to the deep.</p>
        <p><b>The hook:</b> release a fish and it gets a name. It grows while free and may return
        to the same ground — bigger, worth more, and fighting like it remembers you. Because it does.</p>
        <p><b>Progress:</b> sell your creel, fill harbour orders, buy 18 tackle upgrades, and rank up
        to unlock all 6 grounds. Dawn and dusk bite hardest; rain stirs the shallows; fog brings the rare ones close.</p>
        <p><b>Derby &amp; streaks:</b> enter the Harbour Derby from the Grounds tab — ten casts scored on
        rarity, size and perfect hooks (strike within a blink of the plunge). Landing fish in a row
        builds a streak that raises their market value.</p>
        <p><b>Keys:</b> <kbd>SPACE</kbd> cast / strike / reel · <kbd>1–6</kbd> tabs · <kbd>M</kbd> mute · <kbd>H</kbd> help</p>
      </div>
      <div class="catch-actions"><button class="btn btn-main btn-big" id="help-close">Back to the water</button></div>`);
    overlay.querySelector('#help-close').addEventListener('click', () => this.hideOverlay());
  }

  toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
  }
}
