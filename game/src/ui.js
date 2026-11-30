// Last Ember — the DOM layer: HUD bars, clock, goals, hotbar, prompt, message log, toasts,
// and the six panels (pack, craft, build, codex, feats, help). The canvas draws the world;
// everything readable lives here where text is crisp.
import {
  ANIMALS, BIOMES, BUILDINGS, FEATS, ITEMS, NODES, RECIPES, STATION_NAMES,
} from './config.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(game, hooks) {
    this.game = game;
    this.hooks = hooks; // { useItem(id), craft(id), startPlace(id), }
    this.panel = null;
    this.hotbarIds = [];
    this._panelTimer = 0;
    this._lastInvKey = '';
    for (const btn of document.querySelectorAll('#menubar .mbtn')) {
      btn.addEventListener('click', () => this.toggle(btn.dataset.open));
    }
  }

  setGame(game) { this.game = game; this._lastInvKey = ''; }

  // ------------------------------------------------------------ toasts & log
  toast(title, sub = '') {
    const root = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${esc(title)}${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`;
    root.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; }, 3200);
    setTimeout(() => el.remove(), 3700);
    while (root.children.length > 3) root.firstChild.remove();
  }
  log(text) {
    const root = $('#log');
    const el = document.createElement('div');
    el.textContent = text;
    root.prepend(el);
    while (root.children.length > 5) root.lastChild.remove();
    setTimeout(() => { el.style.opacity = '0.35'; }, 9000);
  }

  // ------------------------------------------------------------ HUD
  refresh(dt) {
    const g = this.game;
    if (!g) return;
    const p = g.player;
    const season = g.season();
    $('#clockline').innerHTML = `Day ${g.day} · ${g.clockText()} <span class="season">${season.icon} ${season.name} · ${g.day}/15</span>`;
    const w = g.weather();
    $('#weatherline').textContent = `${w.icon} ${w.name} · ${g.tempC}°C · ${w.desc}`;
    $('#goallist').innerHTML = g.goals.map((goal) => {
      const done = g.goalDone(goal);
      const prog = Math.min(g.goalProgress(goal), goal.target);
      return `<div class="${done ? 'done' : ''}">${goal.icon} ${esc(goal.text)} — ${done ? 'done' : `${prog}/${goal.target}`}</div>`;
    }).join('');
    const bars = [['hp', p.hp], ['sat', p.satiety], ['thr', p.thirst], ['wrm', p.warmth], ['sta', p.stamina]];
    for (const [id, v] of bars) {
      const el = document.getElementById(id);
      el.querySelector('.fill').style.transform = `scaleX(${Math.max(0, v) / 100})`;
      el.querySelector('.v').textContent = `${Math.round(v)}`;
      el.classList.toggle('low', v < 25);
    }
    // prompt (only while the HUD is up, i.e. not behind the title card)
    const tgt = g.target();
    const prompt = $('#prompt');
    if (tgt && !this.panel && !$('#hud').classList.contains('hidden')) {
      prompt.classList.remove('hidden');
      prompt.innerHTML = `<b>E</b> ${esc(tgt.label)}`;
    } else prompt.classList.add('hidden');
    this.refreshHotbar();
    if (this.panel) {
      this._panelTimer -= dt;
      if (this._panelTimer <= 0) { this._panelTimer = 0.35; this.renderPanel(); }
    }
  }

  refreshHotbar() {
    const g = this.game;
    const usable = [...g.inv.entries()]
      .filter(([id]) => ['food', 'drink', 'med'].includes(ITEMS[id].kind))
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(0, 6);
    const keySig = usable.map(([id, n]) => `${id}:${n}`).join('|');
    if (keySig === this._lastInvKey) return;
    this._lastInvKey = keySig;
    this.hotbarIds = usable.map(([id]) => id);
    $('#hotbar').innerHTML = usable.map(([id, n], i) => `
      <div class="slot" data-use="${id}"><span class="k">${i + 1}</span>${ITEMS[id].icon}<span class="n">${n}</span></div>`).join('')
      || '<div class="slot" style="font-size:12px;color:#bfae8d">eat via<br>🎒 Pack</div>';
    for (const el of document.querySelectorAll('#hotbar .slot[data-use]')) {
      el.addEventListener('click', () => this.hooks.useItem(el.dataset.use));
    }
  }
  quickUse(n) {
    const id = this.hotbarIds[n - 1];
    if (id) this.hooks.useItem(id);
  }

  // ------------------------------------------------------------ panels
  toggle(name) {
    if (this.panel === name) this.close();
    else this.open(name);
  }
  open(name) { this.panel = name; this._panelTimer = 0; this.renderPanel(); }
  close() { this.panel = null; $('#panelroot').innerHTML = ''; }
  get isOpen() { return this.panel !== null; }

  panelShell(title, tag, bodyHtml) {
    $('#panelroot').innerHTML = `
      <div class="panel">
        <header><h2>${title}<span class="tag">${tag}</span></h2><button class="xbtn" id="panel-x">✕</button></header>
        <div class="body">${bodyHtml}</div>
      </div>`;
    $('#panel-x').addEventListener('click', () => this.close());
  }

  renderPanel() {
    if (!this.panel) return;
    ({ inventory: () => this.renderInventory(), craft: () => this.renderCraft(),
       build: () => this.renderBuild(), codex: () => this.renderCodex(),
       achieve: () => this.renderAchieve(), help: () => this.renderHelp() })[this.panel]?.();
  }

  renderInventory() {
    const g = this.game;
    const entries = [...g.inv.entries()].sort((a, b) => ITEMS[a[0]].kind.localeCompare(ITEMS[b[0]].kind) || a[0].localeCompare(b[0]));
    const equipped = (id) => g.equip.tool === id || g.equip.weapon === id || g.equip.clothes.includes(id);
    const cells = entries.map(([id, n]) => {
      const def = ITEMS[id];
      const eq = equipped(id);
      const action = ['food', 'drink', 'med'].includes(def.kind) ? 'Use' : ['tool', 'weapon', 'clothes'].includes(def.kind) ? (eq ? 'Unequip' : 'Equip') : '';
      return `<div class="cell ${eq ? 'eq' : ''}" data-use="${id}" title="${esc(def.desc)}">
        <span class="ct">${n}</span><div class="ic">${def.icon}</div><div class="nm">${esc(def.name)}</div>
        ${eq ? '<div class="eqtag">EQUIPPED</div>' : action ? `<div class="eqtag" style="color:#ffb347">${action}</div>` : ''}</div>`;
    }).join('');
    const worn = [`🛠️ ${g.equip.tool ? ITEMS[g.equip.tool].name : 'bare hands'}`,
      `⚔️ ${g.equip.weapon ? ITEMS[g.equip.weapon].name : 'fists (4 dmg)'}`,
      `🧥 ${g.equip.clothes.length ? g.equip.clothes.map((c) => ITEMS[c].name).join(' + ') : 'shirt'} (+${g.clothingWarmth()} warmth)`].join(' · ');
    this.panelShell('🎒 Expedition Pack', `${entries.length} kinds · ${[...g.inv.values()].reduce((a, b) => a + b, 0)} items`,
      `<div style="font-size:13px;color:#d8c9a8;margin-bottom:10px">${esc(worn)}</div>
       ${cells ? `<div class="grid">${cells}</div>` : '<p>Empty. The valley provides — go and take.</p>'}
       <div class="secttl">HOW IT WORKS</div>
       <p style="font-size:13px;color:#d8c9a8;line-height:1.55">Click food, drink and medicine to use it. Click a tool, weapon or piece of clothing to wear it.
       Tools must be equipped to speed up chopping and mining; the best weapon you equip is the one you fight with.
       Clothing warmth stacks — you will want all of it by winter.</p>`);
    for (const el of document.querySelectorAll('#panelroot [data-use]')) {
      el.addEventListener('click', () => { this.hooks.useItem(el.dataset.use); this.renderPanel(); });
    }
  }

  costHtml(needs) {
    const g = this.game;
    return Object.entries(needs).map(([id, n]) => {
      const have = g.count(id);
      return `<span class="${have < n ? 'lack' : ''}">${ITEMS[id].icon} ${ITEMS[id].name} ${have}/${n}</span>`;
    }).join(' · ');
  }

  renderCraft() {
    const g = this.game;
    const groups = [[null, 'By Hand'], ['fire', 'At the Campfire'], ['bench', 'At the Workbench'], ['furnace', 'At the Furnace'], ['rack', 'At the Drying Rack']];
    let html = '';
    for (const [station, title] of groups) {
      const recipes = RECIPES.filter((r) => r.station === station);
      if (!recipes.length) continue;
      const avail = g.stationAvailable(station);
      html += `<div class="secttl">${title}${station && !avail ? ` — <span style="color:#ff6b5e">no ${STATION_NAMES[station]} nearby</span>` : ''}</div>`;
      html += recipes.map((r) => {
        const def = ITEMS[r.gives];
        const can = avail && Object.entries(r.needs).every(([id, n]) => g.count(id) >= n);
        return `<div class="row"><div class="ic">${def.icon}</div>
          <div class="info"><div class="nm">${esc(def.name)}${g.count(r.gives) ? ` <span style="color:#8fd14f;font-size:12px">owned ×${g.count(r.gives)}</span>` : ''}</div>
          <div class="ds">${esc(r.blurb)}</div></div>
          <div class="cost">${this.costHtml(r.needs)}</div>
          <button class="btn" data-craft="${r.id}" ${can ? '' : 'disabled'}>Craft</button></div>`;
      }).join('');
    }
    this.panelShell('🔨 Crafting', `${RECIPES.length} recipes`, html);
    for (const el of document.querySelectorAll('#panelroot [data-craft]')) {
      el.addEventListener('click', () => { this.hooks.craft(el.dataset.craft); this.renderPanel(); });
    }
  }

  renderBuild() {
    const g = this.game;
    const rows = BUILDINGS.map((b) => {
      const built = g.structures.filter((s) => s.kind === b.id).length;
      const can = Object.entries(b.needs).every(([id, n]) => g.count(id) >= n) && (!b.station || g.stationAvailable(b.station));
      return `<div class="row"><div class="ic">${b.icon}</div>
        <div class="info"><div class="nm">${esc(b.name)}${built ? ` <span style="color:#8fd14f;font-size:12px">×${built} built</span>` : ''}</div>
        <div class="ds">${esc(b.desc)}${b.station ? ` <i>(build near a ${STATION_NAMES[b.station]})</i>` : ''}</div></div>
        <div class="cost">${this.costHtml(b.needs)}</div>
        <button class="btn" data-build="${b.id}" ${can ? '' : 'disabled'}>Place</button></div>`;
    }).join('');
    this.panelShell('🏕️ Build Camp', `${BUILDINGS.length} structures · click Place, then click a tile near you`, rows);
    for (const el of document.querySelectorAll('#panelroot [data-build]')) {
      el.addEventListener('click', () => { this.close(); this.hooks.startPlace(el.dataset.build); });
    }
  }

  renderCodex() {
    const g = this.game;
    const section = (title, entries, get) => {
      const cells = entries.map(([id, def]) => {
        const found = g.codex.has(`${title === 'Places' ? 'biomes' : title === 'Wildlife' ? 'animals' : title === 'Things' ? 'items' : 'nodes'}:${id}`);
        return `<div class="row" style="${found ? '' : 'opacity:.42'}"><div class="ic">${found ? def.icon : '❔'}</div>
          <div class="info"><div class="nm">${found ? esc(def.name) : 'Undiscovered'}</div>
          <div class="ds">${found ? esc(def.desc) : 'Keep exploring the valley.'}</div></div></div>`;
      }).join('');
      return `<div class="secttl">${title} — ${entries.filter(([id]) => get(id)).length}/${entries.length}</div>${cells}`;
    };
    const biomeEntries = Object.entries(BIOMES).map(([id, b]) => [id, b]);
    const html =
      section('Places', biomeEntries, (id) => g.codex.has(`biomes:${id}`)) +
      section('Wildlife', Object.entries(ANIMALS), (id) => g.codex.has(`animals:${id}`)) +
      section('Things', Object.entries(ITEMS), (id) => g.codex.has(`items:${id}`)) +
      section('Gathering', Object.entries(NODES), (id) => g.codex.has(`nodes:${id}`));
    this.panelShell('📖 Field Guide', `${g.codex.size} entries discovered`, html);
  }

  renderAchieve() {
    const g = this.game;
    const feats = FEATS;
    const cells = feats.map((f) => {
      const got = g.feats.has(f.id);
      return `<div class="ach ${got ? '' : 'locked'}"><div class="ic">${got ? f.icon : '🔒'}</div>
        <div><div class="nm">${esc(f.name)}</div><div class="ds">${esc(f.desc)}</div></div></div>`;
    }).join('');
    this.panelShell('🏆 Feats of Survival', `${g.feats.size}/${feats.length} earned`, `<div class="achgrid">${cells}</div>`);
  }

  renderHelp() {
    this.panelShell('❓ Survivor’s Handbook', 'everything, briefly', `
      <div class="secttl">THE MISSION</div>
      <p style="font-size:13.5px;line-height:1.6;color:#e8dcbf">Survive until dawn on <b>Day 16</b>. Keep five bars alive: Health, Food, Water, Warmth, Stamina.
      Any bar at zero drains your health. Eat, drink, dress warm, sleep in shelter.</p>
      <div class="secttl">A DAY IN THE VALLEY</div>
      <p style="font-size:13.5px;line-height:1.6;color:#e8dcbf">Gather near camp first: berries, fiber, wood, stone. Build a <b>campfire</b> before dark,
      craft a <b>stone axe</b> and <b>spear</b>, then a <b>waterskin</b> and <b>fishing rod</b>. Sleep in a lean-to or tent to skip the night and heal.
      Every morning brings new goals — finish all three for a supply cache.</p>
      <div class="secttl">THE FOUR SEASONS</div>
      <p style="font-size:13.5px;line-height:1.6;color:#e8dcbf">Spring (1–4) is kind. Summer (5–8) brings heatwaves and storms — drink more.
      Autumn (9–12) is for stockpiling: jerky, stew, furs. Winter (13–15) kills the unprepared: fur coat, hat and boots, a cabin, and a full larder.</p>
      <div class="secttl">CONTROLS</div>
      <p style="font-size:13.5px;line-height:1.7;color:#e8dcbf">
      <span class="kbd">W A S D</span> move · <span class="kbd">Shift</span> sprint · <span class="kbd">E</span> gather / interact / fish / sleep ·
      <span class="kbd">F</span> attack · <span class="kbd">1–6</span> quick eat &amp; drink ·
      <span class="kbd">I</span> pack · <span class="kbd">C</span> craft · <span class="kbd">B</span> build · <span class="kbd">X</span> codex ·
      <span class="kbd">T</span> feats · <span class="kbd">H</span> help · <span class="kbd">Esc</span> close / cancel</p>
      <div class="secttl">FIELD WISDOM</div>
      <p style="font-size:13.5px;line-height:1.6;color:#e8dcbf">Wolves hunt at dusk. Boars charge. The bear is a boss fight wearing a fur coat —
      bring a steel spear and full health, or bring your running boots. Fences keep teeth out of camp. A garden, traps and a rain collector
      feed you while you explore. Somewhere in the crags or the fen stand old ruins, and something in them is still warm.</p>`);
  }

  // ------------------------------------------------------------ end screen
  showEnd(game) {
    const s = game.summary();
    const won = game.won;
    const causes = {
      rescued: 'At dawn on Day 16 the rescue plane banks over the lake — and there you are, waving a torch on the shore. You made it.',
      cold: 'The valley kept your warmth. They find your camp in spring, neat and stocked, the fire long cold.',
      thirst: 'So close to a lake, too. Dehydration is a quiet thief.',
      hunger: 'An empty stomach makes poor decisions, then none at all.',
      wounds: 'The valley’s teeth were sharper, this time.',
      beast: 'Something in the Wildwood eats well tonight.',
    };
    $('#end-title').textContent = won ? '🏆 RESCUED' : 'THE EMBER FADES';
    $('#end-title').style.color = won ? '#8fd14f' : '#ff6b5e';
    $('#end-sub').textContent = won ? `You survived all 15 days of the Wildwood.` : `You survived ${s.days} day${s.days === 1 ? '' : 's'} of 15.`;
    $('#end-cause').textContent = causes[game.cause] ?? causes.wounds;
    const stats = [
      [s.days, 'days survived'], [s.gathered, 'items gathered'], [s.kills, 'animals hunted'], [s.fish, 'fish caught'],
      [s.crafted, 'items crafted'], [s.built, 'structures built'], [`${s.feats}/20`, 'feats earned'], [`${s.codex}`, 'codex entries'],
    ];
    $('#end-stats').innerHTML = stats.map(([v, k]) => `<div class="statbox"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
    $('#endscreen').classList.remove('hidden');
  }
}
