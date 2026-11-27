'use strict';
// Progression: save data, worlds, star goals, unlocks, powers, daily garden.

const WORLD_SIZE = 5;
const WORLD_COUNT = THEMES.length; // 6 handcrafted worlds, then endless remixes

const save = (() => {
  const s = Store.get('gb.save', {});
  s.level = s.level || 1;          // highest level unlocked
  s.best = s.best || 0;
  s.hints = s.hints || {};
  s.stars = s.stars || {};         // level -> 0..3
  s.seen = s.seen || {};           // unlock ids already announced
  s.power = s.power || null;       // equipped power id
  s.settings = Object.assign({ music: true, fx: 'full' }, s.settings || {});
  s.daily = s.daily || { date: '', best: 0 };
  s.skins = s.skins || {};          // species id -> skin set
  return s;
})();
function persist() { Store.set('gb.save', save); }

function worldOf(n) { return Math.ceil(n / WORLD_SIZE); }
function isHive(n) { return n % WORLD_SIZE === 0; }
function themeFor(n) { return THEMES[(worldOf(n) - 1) % THEMES.length]; }
function totalStars() { let t = 0; for (const k in save.stars) t += save.stars[k]; return t; }

// species index -> first level it can appear
const SPECIES_FROM = [1, 1, 2, 3, 4, 6, 11, 16, 21, 26, 31];
const WORLD_NEW_SPECIES = { 2: 5, 3: 6, 4: 7, 5: 8, 6: 9, 7: 10 }; // world -> species introduced there

const UNLOCKS = [
  { id: 'spark', stars: 6, kind: 'Power', name: 'Spark', desc: 'Make any bug glow instantly.' },
  { id: 'daily', stars: 15, kind: 'Mode', name: 'Daily Garden', desc: 'A new garden every day. Beat your best.' },
  { id: 'bomb', stars: 24, kind: 'Power', name: 'Seed Bomb', desc: 'Drop a bomb anywhere you tap.' },
  { id: 'skins', stars: 30, kind: 'Style', name: 'Bug Skins', desc: 'Pick alternate looks for every bug.' },
  { id: 'lure', stars: 36, kind: 'Power', name: 'Nectar Lure', desc: 'Plant nectar to steer your bugs.' },
  { id: 'rainbow', stars: 50, kind: 'Style', name: 'Rainbow Trails', desc: 'Flung bugs leave rainbow trails.' },
  { id: 'gold', stars: 70, kind: 'Style', name: 'Golden Bursts', desc: 'Every bust showers gold.' }
];
function isUnlocked(id) { const u = UNLOCKS.find(x => x.id === id); return !!u && totalStars() >= u.stars; }

const POWERS = {
  spark: { name: 'Spark', icon: '⚡', color: '#fff27a', target: 'bug', tip: 'Tap a bug to make it glow' },
  bomb: { name: 'Seed Bomb', icon: '✸', color: '#ff7a3d', target: 'any', tip: 'Tap where to drop the bomb' },
  lure: { name: 'Nectar Lure', icon: '●', color: '#ffb52e', target: 'any', tip: 'Tap where to plant nectar' }
};
function unlockedPowers() { return Object.keys(POWERS).filter(isUnlocked); }

// ---------- star goals ----------
const OBJECTIVES = {
  chain: { text: n => `Make a chain of ×${n}`, done: (G, n) => G.chainBest >= n },
  combo: { text: n => `Bust ${n} in a row (combo)`, done: (G, n) => G.comboBest >= n },
  pods: { text: () => 'Pop every spore pod', done: G => G.stats.podsTotal > 0 && G.stats.pods >= G.stats.podsTotal },
  nectar: { text: () => 'Feed bugs all the nectar', done: G => G.stats.nectarTotal > 0 && G.stats.nectarFed >= G.stats.nectarTotal },
  devour: { text: n => `Let bugs eat ${n} other bugs`, done: (G, n) => G.stats.devour >= n },
  merge: { text: n => `Merge bugs ${n} times`, done: (G, n) => G.stats.merges >= n },
  big: { text: () => 'Bust a giant bug', done: G => G.stats.giant > 0 },
  nomolt: { text: () => 'No glowing bug flies away', done: G => G.stats.molts === 0, failable: true }
};
function chooseObjective(n, cfg, R) {
  const tier = Math.min(3, Math.floor((n - 1) / 6));
  const opts = [
    { id: 'chain', n: 2 + (tier >= 2 ? 1 : 0) + (tier >= 3 ? 1 : 0) },
    { id: 'combo', n: 3 + tier },
    { id: 'merge', n: 2 + tier },
    { id: 'big' },
    { id: 'nomolt' }
  ];
  if (cfg.pods > 0) opts.push({ id: 'pods' });
  if (cfg.nectar > 0) opts.push({ id: 'nectar' });
  if (cfg.species.length >= 3) opts.push({ id: 'devour', n: 2 + tier });
  return opts[(R() * opts.length) | 0];
}
function objText(o) { return OBJECTIVES[o.id].text(o.n); }
function objDone(G, o) { return OBJECTIVES[o.id].done(G, o.n); }
function saveNeed(cfg) { return Math.max(1, Math.round(cfg.supply * 0.15)); }

// ---------- level config ----------
function levelConfig(n, area, daily = false) {
  const k = clamp(area / 240000, 0.75, 2.6), sk = Math.sqrt(k);
  const w = worldOf(n), R = mulberry32(n * 131 + 7);
  let species;
  if (n <= 4) species = [[0, 1], [0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 3, 4]][n - 1];
  else {
    const pool = SPECIES_FROM.map((from, i) => i).filter(i => SPECIES_FROM[i] <= n);
    const fresh = WORLD_NEW_SPECIES[w];
    species = pool.slice().sort(() => R() - 0.5).slice(0, Math.min(pool.length, 4 + (n > 20 ? 1 : 0)));
    if (fresh !== undefined && !species.includes(fresh)) species[0] = fresh;
    if (!species.includes(0)) species.push(0); // grubs are always around
  }
  const rocks = n < 2 ? 0 : Math.round(Math.min(3 + n * 1.1, 18) * sk);
  const wood = Math.round(Math.min(3 + n * 0.8, 12) * sk), roots = Math.min(1 + Math.floor(n / 3), 5);
  const hive = !daily && isHive(n);
  return {
    n, w, daily, hive, theme: themeFor(n), species, rocks, wood, roots,
    pods: Math.round((n < 2 ? 1 : Math.min(2 + Math.floor(n / 4), 6)) * sk),
    nectar: Math.round((2 + (n > 6 ? 1 : 0)) * sk),
    objects: Math.round((6 + Math.min(n, 8)) * sk),
    supply: Math.round((16 + species.length * 0.8 + rocks * 0.2 + wood * 0.1) * k * (1 - Math.min(0.22, Math.max(0, n - 6) * 0.012)) + (hive ? 3 : 0)),
    goal: Math.min(0.82 + Math.min(n, 30) * 0.004, 0.92) - (hive ? 0.08 : 0),
    ripeTime: Math.max(5.5, 10 - n * 0.15),
    dropTime: Math.max(2.2, 3.6 - n * 0.05),
    maxAlive: Math.round(7 + k * 2),
    hiveHp: 3 + Math.min(3, Math.floor(n / 15))
  };
}

function todayKey() { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }
function dailyLevelNumber() { const k = +todayKey(); return 6 + (k % 19); } // a mid-game remix

// ---------- level select ----------
let selWorld = 1;
function renderLevelSelect() {
  const maxWorld = Math.max(WORLD_COUNT, worldOf(save.level));
  selWorld = clamp(selWorld, 1, maxWorld);
  const th = themeFor(selWorld * WORLD_SIZE);
  $('lsWorld').textContent = `World ${selWorld}`;
  $('lsBiome').textContent = selWorld <= WORLD_COUNT ? th.name : `${th.name} Remix`;
  $('lsPrev').disabled = selWorld <= 1;
  $('lsNext').disabled = selWorld >= maxWorld;
  const card = $('levels').querySelector('.card');
  card.style.setProperty('--w1', th.sky[1]); card.style.setProperty('--w2', th.leaves[0]);
  const grid = $('lsGrid'); grid.innerHTML = '';
  for (let i = 1; i <= WORLD_SIZE; i++) {
    const n = (selWorld - 1) * WORLD_SIZE + i, locked = n > save.level, st = save.stars[n] || 0;
    const b = document.createElement('button');
    b.className = 'lvl' + (locked ? ' locked' : '') + (isHive(n) ? ' hive' : '') + (n === save.level ? ' current' : '');
    b.innerHTML = locked ? `<span class="num">🔒</span>` :
      `<span class="num">${isHive(n) ? '⬢' : n}</span><span class="st">${[1, 2, 3].map(j => `<i class="${j <= st ? 'on' : ''}">★</i>`).join('')}</span>`;
    if (isHive(n) && !locked) b.title = 'Hive';
    if (!locked) b.onclick = () => beginRun(n);
    grid.appendChild(b);
  }
  const ts = totalStars();
  $('lsStars').textContent = `★ ${ts}`;
  const next = UNLOCKS.find(u => ts < u.stars);
  $('lsNextUnlock').textContent = next ? `Next unlock at ★${next.stars}: ${next.name}` : 'Everything unlocked!';
  const db = $('btnDaily');
  if (isUnlocked('daily')) {
    db.disabled = false;
    db.innerHTML = `Daily Garden <small>${save.daily.date === todayKey() && save.daily.best ? 'best ' + save.daily.best.toLocaleString() : 'new today'}</small>`;
  } else { db.disabled = true; db.innerHTML = `Daily Garden <small>🔒 ★15</small>`; }
  renderPowerPick();
}
function renderPowerPick() {
  const row = $('powerPick'), list = unlockedPowers();
  row.innerHTML = '';
  if (!list.length) { row.innerHTML = '<span class="muted">Powers unlock with stars</span>'; return; }
  if (!save.power || !list.includes(save.power)) { save.power = list[0]; persist(); }
  for (const id of list) {
    const p = POWERS[id], b = document.createElement('button');
    b.className = 'pw' + (save.power === id ? ' on' : '');
    b.innerHTML = `<span style="color:${p.color}">${p.icon}</span> ${p.name}`;
    b.onclick = () => { save.power = id; persist(); renderPowerPick(); };
    row.appendChild(b);
  }
}

// bug guide in How to Play, with locked entries
function renderDex() {
  const blurbs = ['steady digger', 'fast, small pop', 'chews wood & rock', 'flies, never falls', 'hunts other bugs', 'long rear blast', 'bursts into ants', 'dust makes bugs glow', 'super hungry, turns into a moth', 'can\'t be eaten, huge blast', 'stings bigger bugs'];
  $('dex').innerHTML = SPECIES.map((sp, i) => {
    const seen = save.level >= SPECIES_FROM[i];
    return seen ? `<div><i style="--c:${sp.c}"></i><b>${sp.name}</b> ${blurbs[i]}</div>`
      : `<div class="locked"><i style="--c:#555"></i><b>???</b> reach level ${SPECIES_FROM[i]}</div>`;
  }).join('');
}

// ---------- bug skins ----------
function renderSkins() {
  const list = $('skinList'), open = isUnlocked('skins');
  $('skinNote').textContent = open ? 'Tap the arrows to change a bug\'s look.' : 'Alternate skins unlock at ★30. Toon (drawn) style is always available.';
  list.innerHTML = '';
  SPECIES.forEach((sp, si) => {
    const row = document.createElement('div'); row.className = 'skin-row';
    if (save.level < SPECIES_FROM[si]) { row.innerHTML = `<div class="skin-pic locked">?</div><div class="skin-name"><b>???</b><span>reach level ${SPECIES_FROM[si]}</span></div>`; list.appendChild(row); return; }
    const opts = skinOptions(si).filter((o, i) => i === 0 || o === 'toon' || open), cur = currentSkin(si);
    const names = (SKIN_DB && SKIN_DB.names) || { toon: 'Toon' };
    const pic = cur === 'toon' ? FRONT[si].toDataURL() : `sprites/${cur}/${sp.id}-${SKIN_DB.whole.includes(sp.id) ? 'whole' : 'front'}.png`;
    row.innerHTML = `<div class="skin-pic" style="--c:${sp.c}"><img src="${pic}" alt=""></div>
      <div class="skin-name"><b>${sp.name}</b><span>${names[cur] || cur}</span></div>
      <button class="arrow sm" data-d="-1" ${opts.length < 2 ? 'disabled' : ''}>‹</button><button class="arrow sm" data-d="1" ${opts.length < 2 ? 'disabled' : ''}>›</button>`;
    row.querySelectorAll('button').forEach(b => b.onclick = () => {
      const k = (opts.indexOf(cur) + +b.dataset.d + opts.length) % opts.length;
      save.skins[sp.id] = opts[k]; persist(); applySkin(si); renderSkins();
    });
    list.appendChild(row);
  });
}
