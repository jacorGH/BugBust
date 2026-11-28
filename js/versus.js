'use strict';
// BugBust — Versus & Co-op.
// Versus: race a friend (or the CPU) to clear 70% of your garden. Busts and chains build up
// rocks that drop into your rival's garden after a short warning. Busting while rocks are
// incoming counters them first, like Puyo Puyo. Each character has a charged ability.
// Co-op: team up against the Weed King. Busts hit him; he throws rocks back at both gardens.

const VS_CHARS = [
  { id: 'grub', si: 0, abil: 'Feast', icon: '✦', color: '#ffb43a', rate: 1.1,
    vs: 'Your 3 biggest bugs glow instantly.', coop: 'Your 3 biggest bugs glow instantly.' },
  { id: 'beetle', si: 2, abil: 'Boulder', icon: '⬣', color: '#2fd3ff', rate: 0.8,
    vs: 'Drop a huge boulder in your rival\'s garden.', coop: 'Slam the Weed King for heavy damage.' },
  { id: 'firefly', si: 3, abil: 'Blackout', icon: '◐', color: '#c6ff3a', rate: 0.9,
    vs: 'Your rival\'s garden goes dark for 6s. Only glowing bugs show.', coop: 'Dazzle the Weed King: no rocks for 10s.' },
  { id: 'spider', si: 4, abil: 'Web', icon: '✳', color: '#d05cff', rate: 0.9,
    vs: 'Your rival\'s bugs get stuck in webs for 5s.', coop: 'A web net catches the next 8 rocks, for both of you.' },
  { id: 'ant', si: 1, abil: 'Dig Crew', icon: '⛏', color: '#ff4a3d', rate: 1.15,
    vs: 'Clear all incoming rocks and drop in 3 hungry ants.', coop: 'Clear incoming rocks for both of you, plus 3 ants.' },
  { id: 'bombard', si: 5, abil: 'Barrage', icon: '✸', color: '#ff7a1a', rate: 0.9,
    vs: '3 blasts rain on the thickest parts of your garden.', coop: '3 blasts rain on the thickest parts of your garden.' }
];
const VS_ABIL = {};
for (const c of VS_CHARS) VS_ABIL['ab_' + c.id] = { name: c.abil, icon: c.icon, color: c.color, tip: c.vs };
const charById = id => VS_CHARS.find(c => c.id === id) || VS_CHARS[0];
// react: seconds before busting a glowing bug · dropK: slower/faster drops · aim: how often it drops on food · chainy: waits to set up chains
const CPU_LEVELS = [
  { name: 'Easy', react: 4.6, dropK: 2.1, aim: 0.2, chainy: false },
  { name: 'Normal', react: 2.0, dropK: 1.35, aim: 0.6, chainy: false },
  { name: 'Hard', react: 0.6, dropK: 1.0, aim: 0.95, chainy: true }
];
const VS_GOAL = 0.7, VS_TIME = 240, COOP_TIME = 240, WARN_T = 2.8;
const VS_TUNE = { pairs: 0.4, triples: 0.08, blast: 0.62, bite: 0.45, pods: 1, nectar: 1, goal: 0.7, dropCD: 3.7, maxAlive: 5 };

// ---------- lobby ----------
const VSL = { mode: 'versus', link: null, code: '', ready: { me: false, them: false }, rivalHello: null, busy: false };
function vsSave() { save.vs = save.vs || { ch: 'grub', diff: 1, name: '' }; return save.vs; }

function openVs() {
  Sfx.unlock(); Music.start();
  hideAll(); renderVsMenu(); show($('vs'));
}
function renderVsMenu() {
  const S = vsSave();
  document.querySelectorAll('#vs .tabs button').forEach(b => b.classList.toggle('on', b.dataset.m === VSL.mode));
  $('vsModeTip').textContent = VSL.mode === 'versus'
    ? 'Bust chains to drop rocks in your rival\'s garden. Bust while rocks are coming to counter them. First to clear 70% wins.'
    : 'Team up against the Weed King. Every bust hits him, and he throws rocks into both gardens. Beat him in 4 minutes.';
  $('charGrid').innerHTML = VS_CHARS.map(c => `<button class="char ${S.ch === c.id ? 'on' : ''}" data-id="${c.id}" style="--c:${c.color}">
    <img src="sprites/setD/${c.id}-idle.png" alt="" onerror="this.style.visibility='hidden'">
    <b>${SPECIES[c.si].name}</b><span class="ab">${c.icon} ${c.abil}</span></button>`).join('');
  $('charGrid').querySelectorAll('.char').forEach(b => b.onclick = () => { S.ch = b.dataset.id; persist(); renderVsMenu(); });
  const ch = charById(S.ch);
  $('charTip').innerHTML = `<b style="color:${ch.color}">${ch.icon} ${ch.abil}</b> ${VSL.mode === 'versus' ? ch.vs : ch.coop}`;
  $('vsName').value = S.name || '';
  $('vsCpu').textContent = VSL.mode === 'versus' ? 'Practice vs CPU' : 'Solo vs Weed King';
  document.querySelectorAll('#vs .cpuLvl').forEach(b => b.classList.toggle('on', +b.dataset.l === S.diff));
  $('cpuRow').style.display = VSL.mode === 'versus' && !PENDING_INVITE ? '' : 'none';
  renderInviteBanner();
}
function vsStatus(html, waiting) {
  $('vsStatus').innerHTML = html || '';
  $('vsStatus').style.display = html ? '' : 'none';
  $('vsLobby').style.display = waiting ? 'none' : '';
  $('vs').classList.toggle('waiting', !!waiting);
}
function myName() { return (vsSave().name || '').trim().slice(0, 12) || 'Player'; }
function closeLink() { if (VSL.link) { try { VSL.link.close(); } catch (e) { } } VSL.link = null; }

function vsHost() {
  if (VSL.busy) return; VSL.busy = true;
  closeLink();
  const link = VSL.link = makeLink(), tryHost = (left) => {
    const code = newRoomCode();
    vsStatus('Opening a room…', true);
    link.host(code).then(() => {
      VSL.busy = false; VSL.code = code; VSL.role = 'host';
      const canLink = !!siteBase();
      vsStatus(`<div class="code-label">Room code · ${VSL.mode === 'versus' ? 'Versus' : 'Co-op'}</div><div class="code">${code}</div>
        ${canLink ? '<button class="btn primary" id="vsInvite">💬 Send Invite</button>' : ''}
        <div class="muted small">${canLink ? 'Text your friend a link, or have them tap <b>Join</b> and type the code.' : 'Your friend taps <b>Join</b> and types this code.'}<br>Keep this screen open until they join.</div>
        <div class="invite-row" id="inviteRow" style="display:none"><a class="btn" id="vsSms">Text</a><button class="btn" id="vsCopy">Copy link</button></div>
        <button class="btn ghost" id="vsCancel">Cancel</button>`, true);
      $('vsCancel').onclick = vsCancel;
      if (canLink) $('vsInvite').onclick = () => sendInvite(code);
    }).catch(e => {
      if (left > 0 && e && e.type === 'unavailable-id') return tryHost(left - 1);
      VSL.busy = false; closeLink();
      vsStatus(`Couldn't open a room. Check your connection and try again.<br><small>${(e && (e.type || e.message)) || ''}</small>`, false);
    });
  };
  wireLobby(link, 'host');
  tryHost(3);
}
function inviteMessage(code) {
  const url = inviteUrl(code, VSL.mode, myName() === 'Player' ? '' : myName());
  const text = VSL.mode === 'versus'
    ? `${myName() === 'Player' ? 'I' : myName()} challenged you to a BugBust match! 🐛💥 Tap to join room ${code}:`
    : `Help me beat the Weed King in BugBust! 🐛🌿 Tap to join room ${code}:`;
  return { url, text };
}
function sendInvite(code) {
  const { url, text } = inviteMessage(code);
  if (navigator.share) {
    navigator.share({ title: 'BugBust', text, url }).catch(() => showInviteFallback(code));
  } else showInviteFallback(code);
}
function showInviteFallback(code) {
  const { url, text } = inviteMessage(code), body = encodeURIComponent(text + ' ' + url);
  $('inviteRow').style.display = '';
  $('vsSms').href = (IS_IOS ? 'sms:&body=' : 'sms:?body=') + body;
  $('vsCopy').onclick = () => {
    const done = () => { $('vsCopy').textContent = 'Copied!'; setTimeout(() => { if ($('vsCopy')) $('vsCopy').textContent = 'Copy link'; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(done, done); else done();
  };
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && VSL.link && VSL.role === 'host' && VSL.link.revive) VSL.link.revive();
});

// opened from an invite link (web), or the app opened by one (Capacitor deep link)
let PENDING_INVITE = null;
function handleInvite(inv) {
  if (!inv) return;
  if (G.vs && !G.vs.over) return; // already in a match
  PENDING_INVITE = inv;
  VSL.mode = inv.mode;
  if (G.state !== 'menu' && G.state !== 'demo') goMenu();
  openVs();
}
function renderInviteBanner() {
  const inv = PENDING_INVITE, el = $('inviteBanner');
  if (!inv) { el.style.display = 'none'; $('vsHost').style.display = ''; $('vsCpu').style.display = ''; return; }
  const who = inv.from || 'A friend', store = !IN_APP && storeUrl();
  el.style.display = '';
  el.innerHTML = `<div class="ib-title">${who} invited you to <b>${inv.mode === 'versus' ? 'Versus' : 'Co-op'}</b>!</div>
    <div class="muted small">Pick your bug below, then join room <b>${inv.code}</b>.</div>
    <button class="btn primary" id="vsJoinInvite">Join ${inv.from ? inv.from + '’s' : 'the'} Room</button>
    ${store ? `<a class="btn store" href="${store}">${IS_IOS ? ' Get the App' : '▶ Get it on Google Play'}</a>` : ''}
    <button class="btn ghost tiny-btn" id="vsDismissInvite">Not now</button>`;
  $('vsCode').value = inv.code;
  $('vsHost').style.display = 'none'; $('vsCpu').style.display = 'none';
  $('vsJoinInvite').onclick = () => { PENDING_INVITE = null; renderInviteBanner(); vsJoin(); };
  $('vsDismissInvite').onclick = () => { PENDING_INVITE = null; renderInviteBanner(); };
}

function vsJoin() {
  if (VSL.busy) return;
  Sfx.unlock(); Music.start();
  const code = ($('vsCode').value || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (code.length !== 4) { $('vsCode').classList.remove('nope'); void $('vsCode').offsetWidth; $('vsCode').classList.add('nope'); return; }
  VSL.busy = true; closeLink();
  const link = VSL.link = makeLink();
  VSL.role = 'guest';
  wireLobby(link, 'guest');
  vsStatus(`Joining <b>${code}</b>…`, true);
  link.join(code).then(() => { VSL.busy = false; VSL.code = code; vsStatus(`Connected to <b>${code}</b>. Starting…`, true); })
    .catch(e => { VSL.busy = false; closeLink(); vsStatus(`${(e && e.message) || 'Couldn\'t join'}. The room may have closed. Check the code, or ask for a new invite.`, false); });
}
function vsCancel() { closeLink(); VSL.busy = false; vsStatus('', false); }

function wireLobby(link, role) {
  link.on('open', () => link.send({ t: 'hello', name: myName(), ch: vsSave().ch, mode: VSL.mode, v: 1 }));
  link.on('msg', m => {
    if (m.t === 'full') { vsStatus('That room is already full.', false); closeLink(); return; }
    if (m.t === 'hello') {
      VSL.rivalHello = m;
      if (role === 'host') hostStart();
      return;
    }
    if (m.t === 'start' && role === 'guest') { startMatch({ mode: m.mode, seed: m.seed, role: 'guest', link, rival: VSL.rivalHello || {} }); return; }
    if (m.t === 'rematch') { VSL.ready.them = true; if (VSL.role === 'host' && VSL.ready.me) hostStart(); else vsResultNote(`${(VSL.rivalHello || {}).name || 'Your friend'} wants a rematch!`); return; }
    if (m.t === 'bye') { if (G.vs && !G.vs.over) vsFinish(true, `${G.vs.rival.name} left the match`); else vsResultNote('Your friend left.'); closeLink(); return; }
    if (G.vs && G.vs.link === link) vsReceive(m);
  });
  link.on('close', why => {
    if (G.vs && G.vs.link === link && !G.vs.over && G.state !== 'menu') vsFinish(true, 'Connection lost. You win by default.');
    else if ($('vs').classList.contains('show')) vsStatus('Connection closed.', false);
    VSL.link = null;
  });
}
function hostStart() {
  const seed = (Math.random() * 1e9) | 0;
  VSL.ready = { me: false, them: false };
  VSL.link.send({ t: 'start', seed, mode: VSL.mode });
  startMatch({ mode: VSL.mode, seed, role: 'host', link: VSL.link, rival: VSL.rivalHello || {} });
}
function startCpu() {
  const S = vsSave();
  closeLink();
  startMatch({ mode: VSL.mode, seed: (Math.random() * 1e9) | 0, role: 'solo', cpu: VSL.mode === 'versus', diff: S.diff });
}

// ---------- match ----------
function startMatch(o) {
  Sfx.unlock(); Music.start();
  hideAll(); hide($('vs')); hide($('vsResult'));
  UI.hud.classList.remove('hidden');
  const ch = charById(vsSave().ch), rivalCh = o.rival ? charById(o.rival.ch) : null;
  G.score = 0;
  G.vs = {
    mode: o.mode, role: o.role, link: o.link || null, seed: o.seed, char: ch, diff: o.diff || 0,
    goal: o.mode === 'versus' ? VS_TUNE.goal : 2, timeLeft: o.mode === 'versus' ? VS_TIME : COOP_TIME,
    cd: 3.6, over: false, atk: 0, atkIdle: 0, incoming: [], rocks: [], shield: 0, dark: 0, stT: 0, itT: 0, endWait: 0, ev: [], metaQ: [],
    rival: { name: o.cpu ? `CPU · ${CPU_LEVELS[o.diff].name}` : (o.rival && o.rival.name) || 'Rival', ch: rivalCh, p: 0, flash: 0, chain: 0,
      mood: '', moodT: 0, moodAge: 0, tick: '', tickT: 0 },
    ghost: null, cpuOpts: o.cpu ? { diff: o.diff } : null, cpu: null, boss: null,
    stats: { sent: 0, countered: 0, taken: 0, abil: 0 }, cdStep: 4
  };
  VSL.ready = { me: false, them: false };
  UI.obj.style.display = 'none';
  requestAnimationFrame(() => {
    startLevel(9, false, false);
    const T = G.terrain, v = G.vs, area = T.W * (T.H - T.topY);
    v.started = true;
    if (v.cpuOpts) { v.cpu = new CpuPlayer(v.seed, T, area, v.cpuOpts.diff); v.ghost = v.cpu.g; v.rival.ch = v.cpu.ch; }
    if (v.link) {
      // every bite and blast in my garden is replayed on my friend's copy of it
      const oe = T.eat.bind(T), ob = T.blast.bind(T), r1 = x => Math.round(x * 10) / 10;
      T.eat = (x, y, r, maxT) => { const res = oe(x, y, r, maxT); if (res.n && !v.over) v.ev.push(EV_EAT, r1(x), r1(y), r1(r), maxT); return res; };
      T.blast = (x, y, r) => { const n = ob(x, y, r); if (!v.over) v.ev.push(EV_BLAST, r1(x), r1(y), r1(r)); return n; };
      vsSend({ t: 'meta', W: T.W, H: T.H, top: T.topY, area, si: v.char.si });
    }
    if (v.mode === 'coop' && v.role !== 'guest') {
      const max = v.link ? 90 : 45;
      v.boss = { hp: max, max, t: 12, stun: 0, wave: 0, sendT: 0 };
    } else if (v.mode === 'coop') v.boss = { hp: 90, max: 90, t: 99, stun: 0, wave: 0 };
    Music.setWorld(v.seed % 6);
    setupRivalPanel();
    const q = v.metaQ; v.metaQ = [];
    for (const m of q) vsReceive(m);
  });
}
function vsConfig(area) { const c = vsConfigFor(area, G.vs.seed, G.vs.char.si); c.goal = G.vs.goal; return c; }
// same inputs give the same garden, which is how a friend's garden is rebuilt on your phone
function vsConfigFor(area, seed, charSi) {
  const c = levelConfig(9, area);
  c.theme = THEMES[Math.abs(seed) % THEMES.length];
  c.hive = false; c.supply = 9999; c.goal = VS_TUNE.goal;
  c.species = [...new Set([0, 1, 2, 3, charSi])];
  c.dropTime = 1.7; c.ripeTime = 9; c.maxAlive = VS_TUNE.maxAlive; c.dropCD = VS_TUNE.dropCD;
  c.rocks = Math.round(c.rocks * 0.6);
  c.blastMul = VS_TUNE.blast; c.biteMul = VS_TUNE.bite;
  c.pairs = VS_TUNE.pairs; c.triples = VS_TUNE.triples;
  c.pods = VS_TUNE.pods; c.nectar = VS_TUNE.nectar;
  return c;
}

function vsSend(m) {
  const v = G.vs; if (!v) return;
  if (v.link) v.link.send(m);
  else if (v.cpu) cpuReceive(m);
}
function cpuReceive(m) {
  const c = G.vs.cpu;
  if (m.t === 'atk') c.inc.push({ n: m.n, big: 0, t: WARN_T });
  else if (m.t === 'ab') {
    if (m.id === 'boulder') c.inc.push({ n: 1, big: 1, t: WARN_T });
    else if (m.id === 'blackout') { c.slow = 6; c.g.dark = 6; rivalMood('scared', 2); }
    else if (m.id === 'web') { for (const b of c.g.bugs) b.webT = 5; rivalMood('angry', 2); }
  }
}

// attack points from my busts
function vsAddAtk(a) { const v = G.vs; if (!v || v.over || v.cd > 0) return; v.atk += a; v.atkIdle = 0; }
function vsOnBust(b, depth, cm) {
  vsAddAtk(1 + depth * 1.5 + (b.mass >= 60 ? 0.5 : 0) + Math.max(0, cm - 1) * 1.0 + (b.mix ? b.mix.length : 0));
  const v = G.vs;
  if (v.link) {
    const rp = b.rearPos(); v.ev.push(EV_POP, Math.round(rp.x), Math.round(rp.y), Math.round(blastR(b)), b.si);
    if (depth >= 1) vsSend({ t: 'chain', n: depth + 1 });
    if (b.mix && b.mix.length && depth === 0) vsSend({ t: 'ev', s: b.mix.length > 1 ? '🌈 Super Hybrid bust!' : '🎨 Hybrid bust!' });
  }
}
function incWeight(list) { return list.reduce((s, e) => s + e.n * (e.big ? 5 : 1), 0); }
function flushAttack() {
  const v = G.vs;
  let n = Math.floor(v.atk); if (n <= 0) return;
  v.atk -= n;
  // counter what's coming at me first
  let cancel = 0;
  while (n > 0 && v.incoming.length) {
    const e = v.incoming[0], w = e.big ? 5 : 1;
    if (e.big && n < 5) break;
    n -= w; cancel += w;
    if (--e.n <= 0) v.incoming.shift();
  }
  if (cancel) {
    v.stats.countered += cancel;
    G.fx.text(W() / 2, H() * 0.34, `COUNTER −${cancel}`, '#7affd2', 26, 1.1, 'counter');
    G.fx.confetti(W() / 2, G.hudBottom + 20, 14, 0.5);
    sfx('combo', 3);
  }
  if (n <= 0) return;
  if (v.mode === 'coop') { bossDamage(n, true); return; }
  v.stats.sent += n;
  vsSend({ t: 'atk', n });
  G.fx.text(W() / 2, G.hudBottom + 34, `+${n} ROCK${n > 1 ? 'S' : ''} SENT`, '#ffd23f', 18, 1, 'sent');
  sfx('whistle');
}

// messages from the rival (network or CPU)
function vsReceive(m) {
  const v = G.vs; if (!v) return;
  switch (m.t) {
    case 'atk':
      if (v.over) return;
      v.incoming.push({ n: m.n, big: 0, t: WARN_T, boss: !!m.boss });
      sfx('arm');
      if (m.boss) G.fx.text(W() / 2, G.hudBottom + 30, 'The Weed King hurls rocks!', '#ff9a7a', 16, 1.2, 'boss');
      break;
    case 'ab':
      if (v.over) return;
      if (m.id === 'boulder') { v.incoming.push({ n: 1, big: 1, t: WARN_T }); showBanner('BOULDER INCOMING!', 'Bust 5+ to counter it', 1600, true); sfx('whistle'); }
      else if (m.id === 'blackout') { v.dark = 6; showBanner('BLACKOUT!', 'Only glowing bugs show', 1500, true); sfx('zap'); if (v.link) vsSend({ t: 'hit', id: 'blackout' }); }
      else if (m.id === 'web') { for (const b of G.bugs) b.webT = 5; showBanner('WEBBED!', 'Your bugs are stuck for 5s', 1500, true); sfx('chomp'); }
      break;
    case 'meta':
      if (!v.started) { v.metaQ.push(m); break; }
      try { v.ghost = new GhostBoard({ W: m.W, H: m.H, top: m.top, area: m.area, seed: v.seed, charSi: m.si }); } catch (e) { v.ghost = null; }
      break;
    case 'st':
      if (!v.started || (!v.ghost && v.metaQ.length)) { v.metaQ.push(m); break; }
      v.rival.p = m.p;
      if (v.ghost) { v.ghost.applyEvents(m.e); v.ghost.setState(m); }
      break;
    case 'chain': v.rival.flash = 1; v.rival.chain = m.n; rivalTick(`⚡ Chain ×${m.n}!`); rivalMood('excited', 1.6); break;
    case 'ev': rivalTick(m.s); rivalMood('excited', 1.2); break;
    case 'landed': showCutIn(m.n, !!m.big); rivalMood('dizzy', 2); break;
    case 'hit': if (m.id === 'blackout') rivalMood('scared', 2); else if (m.id === 'web') rivalMood('angry', 2); break;
    case 'win': if (!v.over) vsFinish(false, `${v.rival.name} cleared ${Math.round(v.goal * 100)}% first`); break;
    case 'end': if (!v.over) vsFinish(m.win, m.why); break;
    case 'dmg': if (v.role === 'host') bossDamage(m.n, false); break;
    case 'boss': if (v.boss) { v.boss.hp = m.hp; v.boss.max = m.max; v.boss.stun = m.stun || 0; } break;
    case 'stun': if (v.boss && v.role === 'host') v.boss.stun = Math.max(v.boss.stun, m.s); break;
    case 'shield': v.shield += m.n; G.fx.text(W() / 2, G.hudBottom + 30, `Partner's web net: ${m.n}`, '#d05cff', 15, 1.2); break;
    case 'clearInc': v.incoming = []; G.fx.text(W() / 2, G.hudBottom + 30, 'Partner cleared your rocks!', '#ff8a7a', 15, 1.2); break;
  }
}

// ---------- Co-op boss ----------
function bossDamage(n, mine) {
  const v = G.vs, bs = v.boss; if (!bs || v.over) return;
  if (v.role === 'guest' && mine) { vsSend({ t: 'dmg', n }); bs.hp = Math.max(0, bs.hp - n); }
  else bs.hp = Math.max(0, bs.hp - n);
  if (mine) { v.stats.sent += n; G.fx.text(W() / 2, G.hudBottom + 34, `−${n} WEED KING`, '#7affd2', 18, 1, 'sent'); sfx('whistle'); }
  if (v.role !== 'guest') {
    bs.dirty = true;
    if (bs.hp <= 0) { vsSend({ t: 'end', win: true, why: 'The Weed King is beaten!' }); vsFinish(true, 'The Weed King is beaten!'); }
  }
}
function bossUpdate(dt) {
  const v = G.vs, bs = v.boss; if (!bs || v.role === 'guest') return;
  if (bs.stun > 0) bs.stun -= dt; else bs.t -= dt;
  if (bs.t <= 0) {
    bs.wave++;
    const el = COOP_TIME - v.timeLeft, n = Math.min(10, 2 + Math.floor(el / 35));
    bs.t = Math.max(7, 11 - bs.wave * 0.3);
    vsReceive({ t: 'atk', n, boss: true });
    if (v.link) vsSend({ t: 'atk', n, boss: true });
  }
  bs.sendT -= dt;
  if (v.link && (bs.dirty || bs.sendT <= 0)) { bs.dirty = false; bs.sendT = 1; vsSend({ t: 'boss', hp: bs.hp, max: bs.max, stun: bs.stun > 0 ? bs.stun : 0 }); }
}

// ---------- abilities ----------
function vsAbility() {
  const v = G.vs, pw = G.power;
  if (!pw || v.over || v.cd > 0 || pw.charge < 1) { UI.power.classList.remove('nope'); void UI.power.offsetWidth; UI.power.classList.add('nope'); return; }
  pw.charge = 0; v.stats.abil++;
  if (v.link) vsSend({ t: 'ev', s: `${v.char.icon} ${v.char.abil}!` });
  const ch = v.char, coop = v.mode === 'coop', T = G.terrain;
  showBanner(ch.abil + '!', coop ? ch.coop : ch.vs, 1500, true);
  G.flash.a = 0.35; G.flash.c = ch.color;
  switch (ch.id) {
    case 'grub': {
      const list = G.bugs.filter(b => !b.dead && !b.ripe).sort((a, b) => b.mass - a.mass).slice(0, 3);
      for (const b of list) { b.mass = Math.min(b.sp.max, Math.max(b.mass, b.ripeAt(G) + 2)); b.flash = 1; G.fx.sparks(b.x, b.y, ch.color, 24, 160); G.fx.ring(b.x, b.y, b.r * 3, ch.color, 0.5); }
      sfx('zap'); break;
    }
    case 'beetle':
      if (coop) bossDamage(8, true); else vsSend({ t: 'ab', id: 'boulder' });
      sfx('boom'); break;
    case 'firefly':
      if (coop) { if (v.role === 'guest') vsSend({ t: 'stun', s: 10 }); else v.boss.stun = Math.max(v.boss.stun, 10); }
      else vsSend({ t: 'ab', id: 'blackout' });
      sfx('zap'); break;
    case 'spider':
      if (coop) { v.shield += 8; vsSend({ t: 'shield', n: 8 }); } else vsSend({ t: 'ab', id: 'web' });
      sfx('chomp'); break;
    case 'ant': {
      const had = incWeight(v.incoming); v.incoming = [];
      if (had) G.fx.text(W() / 2, H() * 0.34, `DUG OUT ${had}!`, ch.color, 24, 1.1, 'counter');
      if (coop) vsSend({ t: 'clearInc' });
      for (let i = 0; i < 3; i++) {
        const ant = new Bug(W() * (0.25 + i * 0.25), danglerY(), 1, 12);
        ant.launch((i - 1) * 120, 120); G.bugs.push(ant);
      }
      sfx('drop'); break;
    }
    case 'bombard': {
      const spots = [];
      for (let k = 0; k < 40; k++) {
        const x = 30 + Math.random() * (T.W - 60), y = T.topY + 30 + Math.random() * (T.H - T.topY - 50);
        spots.push({ x, y, f: T.foodAround(x, y, 70, 3) });
      }
      spots.sort((a, b) => b.f - a.f);
      const pick = [];
      for (const s of spots) { if (pick.every(p => Math.hypot(p.x - s.x, p.y - s.y) > 120)) pick.push(s); if (pick.length === 3) break; }
      pick.forEach((s, i) => G.bombs.push({ x: s.x, y: danglerY() - 20 - i * 60, vy: 200, ty: s.y }));
      sfx('whistle'); break;
    }
  }
}

// ---------- rocks falling into my garden ----------
function spawnRocks(e) {
  const v = G.vs;
  let hit = 0;
  for (let i = 0; i < e.n; i++) {
    if (v.shield > 0) { v.shield--; G.fx.text(W() * (0.2 + Math.random() * 0.6), G.hudBottom + 40, 'caught!', '#d05cff', 13, 0.8); continue; }
    hit++;
    const s = e.big ? 46 : 16 + Math.random() * 8;
    v.rocks.push({ x: s + Math.random() * (W() - s * 2), y: danglerY() - 30 - i * 26, vy: 60 + Math.random() * 80, s, delay: i * 0.07, rot: Math.random() * TAU, seed: (Math.random() * 1e9) | 0 });
    v.stats.taken += e.big ? 5 : 1;
  }
  if (hit && v.link && v.mode === 'versus' && !e.boss) vsSend({ t: 'landed', n: hit, big: e.big ? 1 : 0 });
}
function rockLand(r) {
  const T = G.terrain;
  T.addRock(r.x, r.y, r.s, mulberry32(r.seed));
  if (G.vs.link) G.vs.ev.push(EV_ROCK, Math.round(r.x), Math.round(r.y), Math.round(r.s * 10) / 10, r.seed);
  for (const b of G.bugs) {
    if (b.dead || b.primed || b.sp.shell) continue;
    const d = Math.hypot(b.x - r.x, b.y - r.y);
    if (d < r.s * 1.9 + b.r) { const a = Math.atan2(b.y - r.y, b.x - r.x); b.launch(Math.cos(a) * 260, -200); }
  }
  G.fx.clods(r.x, r.y, [T.theme.pebble, shade(T.theme.pebble, -0.3), T.theme.soil[0]], r.s > 30 ? 26 : 8, r.s > 30 ? 380 : 200);
  G.fx.shake = Math.max(G.fx.shake, r.s > 30 ? 14 : 4);
  if (r.s > 30) { juice(r.x, r.y, 120, '#9aa0aa', 1); sfx('boom'); } else sfx('chomp');
}
function updateRocks(dt) {
  const v = G.vs, T = G.terrain;
  for (const r of v.rocks) {
    if (r.delay > 0) { r.delay -= dt; continue; }
    r.vy += GRAV * 1.2 * dt; r.y += r.vy * dt; r.rot += dt * 3;
    if (r.y < T.topY - 40) continue;
    if (T.solidAt(r.x, r.y + r.s * 0.6) || r.y >= T.H - r.s * 0.7) { r.dead = true; rockLand(r); }
  }
  v.rocks = v.rocks.filter(r => !r.dead);
}

// ---------- per-frame ----------
function vsUpdate(dt) {
  const v = G.vs, T = G.terrain;
  if (v.cd > 0) {
    v.cd -= dt;
    const step = Math.ceil(v.cd);
    if (step < v.cdStep && step >= 0) { v.cdStep = step; sfx(step > 0 ? 'arm' : 'whistle'); }
    if (v.cd <= 0) { G.fx.text(W() / 2, H() * 0.42, 'BUST!', '#ffd23f', 52, 1.0, 'cd'); G.dangler = null; G.danglerCD = 0.2; }
    return;
  }
  if (v.over) return;
  v.timeLeft -= dt;
  v.camCD = Math.max(0, (v.camCD || 0) - dt);
  v.dark = Math.max(0, v.dark - dt);
  v.rival.flash = Math.max(0, v.rival.flash - dt * 1.5);
  // attack goes out once a chain settles
  v.atkIdle += dt;
  if (v.atk >= 1 && v.atkIdle > 0.45 && !G.pending.length) flushAttack();
  // incoming warnings tick down, then the rocks fall
  for (const e of v.incoming) e.t -= dt;
  while (v.incoming.length && v.incoming[0].t <= 0) {
    const e = v.incoming.shift();
    if (e.n > 12 && !e.big) { v.incoming.unshift({ n: e.n - 12, big: 0, t: 1.2 }); e.n = 12; }
    spawnRocks(e);
  }
  updateRocks(dt);
  // rival
  if (v.cpu) {
    // during a cut-in the CPU keeps moving (slowly) so you can watch the rocks land
    const cdt = v.cam ? dt / v.cam.slow * 0.55 : dt;
    v.cpu.update(cdt, {
      attack: n => vsReceive({ t: 'atk', n }),
      ability: id => { vsReceive({ t: 'ab', id: id === 'beetle' ? 'boulder' : id === 'firefly' ? 'blackout' : 'web' }); rivalMood('excited', 1.5); },
      chain: n => { v.rival.flash = 1; v.rival.chain = n; rivalTick(`⚡ Chain ×${n}!`); rivalMood('excited', 1.6); },
      landed: (n, big) => { showCutIn(n, big); rivalMood('dizzy', 2); },
      event: s => rivalTick(s)
    });
    v.rival.p = v.cpu.progress();
  } else if (v.ghost) { v.ghost.update(dt); v.ghost.tickPuppets(dt); }
    bossUpdate(dt);
  // tell the other phone what my garden looks like: changes since last time + my bugs
  if (v.link) {
    v.stT -= dt;
    if (v.stT <= 0) {
      v.stT = 0.1;
      const r = Math.round, d = G.dangler;
      const m = { t: 'st', p: +T.progress().toFixed(3), e: v.ev,
        b: G.bugs.filter(b => !b.dead).slice(0, 16).map(b => [b.id, r(b.x), r(b.y), r(b.angle * 100), r(b.displayR * 10), r(b.displayFill * 100), b.si,
          (b.ripe ? 1 : 0) | (b.flip ? 2 : 0) | (b.state === 'air' ? 4 : 0) | (b.primed ? 8 : 0) | (b.webT > 0 ? 16 : 0) | (b.state === 'fly' ? 32 : 0),
          b.mix && b.mix.length ? b.mix.join('') : '', b.moodT > 0.2 ? Math.max(0, MOODS.indexOf(b.mood)) : 0]) };
      if (d) m.d = [r(d.x), r(danglerY()), d.bug.si, ...(d.extras || []).map(e => e.si)];
      if (v.rocks.length) m.k = v.rocks.filter(q => q.delay <= 0).map(q => [r(q.x), r(q.y), r(q.s)]);
      if (v.dark > 0) m.dk = 1;
      if ((v.itT -= 1) <= 0) { v.itT = 5; m.i = G.items.filter(it => !it.dead).map(it => [it.id, r(it.x), r(it.y)]); }
      v.ev = [];
      vsSend(m);
    }
  }
  updateRivalMood(dt);
    drawRivalPanel();
  // win / lose
  const me = T.progress();
  if (v.mode === 'versus') {
    if (me >= v.goal) { vsSend({ t: 'win' }); vsFinish(true, `You cleared ${Math.round(v.goal * 100)}% first!`); return; }
    if (v.cpu && v.rival.p >= v.goal) { vsFinish(false, `The CPU cleared ${Math.round(v.goal * 100)}% first`); return; }
  }
  if (v.timeLeft <= 0) {
    if (v.mode === 'coop') {
      if (v.role !== 'guest') { vsSend({ t: 'end', win: false, why: 'Time\'s up. The Weed King got away.' }); vsFinish(false, 'Time\'s up. The Weed King got away.'); }
      else if ((v.endWait += dt) > 4) vsFinish(false, 'Time\'s up.');
    } else if (v.role !== 'guest') {
      const win = me >= v.rival.p, why = `Time! You ${Math.floor(me * 100)}% · ${v.rival.name} ${Math.floor(v.rival.p * 100)}%`;
      vsSend({ t: 'end', win: !win, why: `Time! You ${Math.floor(v.rival.p * 100)}% · ${myName()} ${Math.floor(me * 100)}%` });
      vsFinish(win, why);
    } else if ((v.endWait += dt) > 4) vsFinish(me >= v.rival.p, 'Time!');
  }
}

function vsFinish(win, why) {
  const v = G.vs; if (!v || v.over) return;
  v.over = true; v.win = win; v.why = why;
  G.state = 'vsover'; G.dangler = null; endCutIn();
  if (G.drag && G.drag.bug) G.drag.bug.held = false;
  G.drag = null; if (G.power) G.power.armed = false;
  v.incoming = [];
  if (win) {
    sfx('clear'); G.slowT = 0.8; G.fx.confetti(W() * 0.2, H() * 0.5, 60); G.fx.confetti(W() * 0.8, H() * 0.5, 60);
    showBanner(v.mode === 'coop' ? 'Victory!' : 'You Win!', why);
    save.vsWins = (save.vsWins || 0) + 1; persist();
  } else { sfx('fail'); showBanner(v.mode === 'coop' ? 'Defeated' : 'You Lose', why); }
  Music.setIntensity(0);
  setTimeout(showVsResult, 2000);
}
function showVsResult() {
  const v = G.vs; if (!v) return;
  const me = Math.floor(G.terrain.progress() * 100), coop = v.mode === 'coop';
  $('vsResTitle').textContent = coop ? (v.win ? 'Weed King Beaten!' : 'Defeated') : (v.win ? 'You Win!' : 'You Lose');
  $('vsResTitle').className = v.win ? 'win' : 'lose';
  $('vsResWhy').textContent = v.why || '';
  const row = (k, val) => `<div><span>${k}</span><b>${val}</b></div>`;
  $('vsResStats').innerHTML =
    (coop ? row('Weed King', `${Math.max(0, Math.ceil(v.boss.hp))} / ${v.boss.max} HP`) : row('Your garden', me + '%') + row(v.rival.name, Math.floor(v.rival.p * 100) + '%')) +
    row(coop ? 'Damage dealt' : 'Rocks sent', v.stats.sent) + row('Rocks countered', v.stats.countered) + row('Rocks taken', v.stats.taken) +
    row('Best chain', G.chainBest > 1 ? '×' + G.chainBest : '—') + row(`${v.char.abil} used`, v.stats.abil);
  $('vsResNote').textContent = '';
  $('vsRematch').disabled = false;
  $('vsRematch').textContent = v.link ? 'Rematch' : 'Play Again';
  hideAll(); show($('vsResult'));
}
function vsResultNote(t) { if ($('vsResult').classList.contains('show')) $('vsResNote').textContent = t; }
function vsRematch() {
  const v = G.vs; if (!v) return;
  if (!v.link) { startMatch({ mode: v.mode, seed: (Math.random() * 1e9) | 0, role: 'solo', cpu: !!v.cpuOpts, diff: v.diff }); return; }
  if (!v.link.open) { vsResultNote('Your friend has left.'); return; }
  VSL.ready.me = true; v.link.send({ t: 'rematch' });
  $('vsRematch').disabled = true;
  if (v.role === 'host' && VSL.ready.them) hostStart();
  else vsResultNote(VSL.ready.them ? 'Starting…' : 'Waiting for your friend…');
}
function vsLeave() {
  if (VSL.link) { try { VSL.link.send({ t: 'bye' }); } catch (e) { } }
  setTimeout(closeLink, 150);
  endCutIn();
  G.vs = null;
  $('rival').classList.remove('show');
  UI.obj.style.display = '';
  UI.fill.parentElement.classList.remove('boss');
  UI.lvl.parentElement.firstChild.nodeValue = 'LV ';
}

// ---------- HUD bits ----------
function vsHud() {
  const v = G.vs, T = G.terrain;
  const t = Math.max(0, Math.ceil(v.timeLeft)), ts = `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`;
  UI.lvl.parentElement.firstChild.nodeValue = '⏱ ';
  setText(UI.lvl, 'lvl', ts);
  UI.lvl.parentElement.classList.toggle('low', t <= 20 && !v.over);
  setText(UI.supply, 'sup', '∞');
  if (v.mode === 'coop' && v.boss) {
    UI.fill.parentElement.classList.add('boss');
    setText(UI.ptext, 'pt', `Weed King ${Math.max(0, Math.ceil(v.boss.hp))}/${v.boss.max}${v.boss.stun > 0 ? ' ✦dazed' : ''}`);
    const w = (v.boss.hp / v.boss.max * 100).toFixed(1) + '%';
    if (hudCache.w !== w) { hudCache.w = w; UI.fill.style.width = w; }
  } else {
    const p = T.progress();
    setText(UI.ptext, 'pt', `${Math.floor(p * 100)}% / ${Math.round(v.goal * 100)}%`);
    const w = Math.min(100, p / v.goal * 100).toFixed(1) + '%';
    if (hudCache.w !== w) { hudCache.w = w; UI.fill.style.width = w; }
  }
}

function setupRivalPanel() {
  const v = G.vs, el = $('rival');
  const solo = v.mode === 'coop' && !v.link;
  el.classList.toggle('show', !solo);
  el.classList.toggle('coop', v.mode === 'coop');
  el.classList.toggle('mini', !!vsSave().mini);
  $('rvName').textContent = (v.mode === 'coop' ? '🤝 ' : '') + v.rival.name;
  $('rvPct').textContent = '0%'; $('rvTick').textContent = '';
  G.items.forEach((it, i) => it.id = i);
  if (!$('rvCanvas').getContext('2d')) return;
  const c = $('rvCanvas').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 999, 999);
}
// the rival's face reacts to the match
function rivalMood(m, dur) { const r = G.vs && G.vs.rival; if (!r) return; if (r.mood !== m || r.moodT <= 0) r.moodAge = 0; r.mood = m; r.moodT = dur; }
function rivalTick(s) { const r = G.vs && G.vs.rival; if (!r) return; r.tick = s; r.tickT = 2.2; }
function updateRivalMood(dt) {
  const v = G.vs, r = v.rival;
  if (r.moodT > 0) { r.moodT -= dt; r.moodAge += dt; }
  else if (v.mode === 'versus') {
    const lead = r.p - G.terrain.progress();
    if (lead > 0.12) rivalMood('happy', 1.2); else if (lead < -0.15) rivalMood('hungry', 1.2);
  }
  if (r.tickT > 0) { r.tickT -= dt; if (r.tickT <= 0) r.tick = ''; }
}
const FACE_IMG = {};
function faceImg(id) { if (!FACE_IMG[id]) { const im = new Image(); im.src = `sprites/setD/${id}-idle.png`; FACE_IMG[id] = im; } return FACE_IMG[id]; }
function drawFace(cv, ch, r) {
  const d = 2, S = 30;
  if (cv.width !== S * d) { cv.width = cv.height = S * d; }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, S, S);
  const col = ch ? ch.color : '#888';
  const g = c.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0.12));
  c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, TAU); c.fillStyle = g; c.fill(); c.clip();
  const im = ch && faceImg(ch.id), m = r.moodT > 0 ? r.mood : '';
  if (im && im.complete && im.naturalWidth) {
    const wob = m === 'dizzy' ? Math.sin(r.moodAge * 11) * 0.25 : 0, jit = m === 'scared' ? Math.sin(r.moodAge * 70) * 0.8 : 0;
    const hop = m === 'excited' || m === 'happy' ? -Math.abs(Math.sin(r.moodAge * 9)) * 2.5 : 0;
    c.translate(S / 2 + jit, S / 2 + 3 + hop); c.rotate(wob); c.scale(-1, 1);
    c.drawImage(im, -S * 0.72, -S * 0.72, S * 1.44, S * 1.44);
  }
  c.restore();
  c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, TAU); c.stroke();
  if (m) drawEmote(c, { mood: m, moodT: r.moodT, moodAge: r.moodAge, displayR: 9, angle: 0, x: S * 0.62, y: S * 0.62, col });
}
function drawRivalPanel() {
  const v = G.vs, r = v.rival;
  if (!$('rival').classList.contains('show')) return;
  $('rvPct').textContent = Math.floor(r.p * 100) + '%';
  $('rvBar').style.width = Math.min(100, r.p / (v.mode === 'versus' ? v.goal : 1) * 100).toFixed(1) + '%';
  $('rival').classList.toggle('flash', r.flash > 0.5);
  if ($('rvTick').textContent !== r.tick) $('rvTick').textContent = r.tick;
  drawFace($('rvFace'), r.ch, r);
  if (v.ghost && !v.cam) {
    v.panelSkip = !v.panelSkip;
    if (!v.panelSkip || v.ghost.dark > 0) v.ghost.render($('rvCanvas'), vsSave().mini ? 72 : 104, vsSave().mini ? 120 : 176);
  }
}

// ---------- "your rocks landed" cut-in: a quick look at the rival's garden ----------
function showCutIn(n, big) {
  const v = G.vs; if (!v || v.over) return;
  v.rival.flash = 1;
  if (!(n >= 3 || big) || v.cam || (v.camCD || 0) > 0 || fxScale() < 1 || !v.ghost) return;
  v.cam = { t: 0, dur: big ? 2.1 : 1.8, last: performance.now(), slow: v.cpu ? 0.1 : 0.5 };
  v.camCD = 4;
  $('camTitle').innerHTML = big ? `🪨 BOULDER hits <b>${v.rival.name}</b>!` : `+${n} rocks hit <b>${v.rival.name}</b>!`;
  $('sendCam').classList.add('show');
  sfx('whistle');
}
function drawCutIn() {
  const v = G.vs, cam = v && v.cam; if (!cam) return;
  const now = performance.now(), dt = Math.min(0.05, (now - cam.last) / 1000); cam.last = now;
  cam.t += dt;
  if (v.ghost) {
    const sh = v.ghost.shake;
    $('sendCam').style.setProperty('--sx', ((Math.random() - 0.5) * sh * 0.6).toFixed(1) + 'px');
    $('sendCam').style.setProperty('--sy', ((Math.random() - 0.5) * sh * 0.6).toFixed(1) + 'px');
    v.ghost.render($('camCv'), 200, 300);
  }
  if (cam.t >= cam.dur) endCutIn();
}
function endCutIn() {
  const v = G.vs; if (v) v.cam = null;
  $('sendCam').classList.remove('show');
}

// ---------- drawing in the garden ----------
function vsDrawWorld(c) {
  const v = G.vs; if (!v) return;
  const T = G.terrain;
  // webs
  for (const b of G.bugs) {
    if (!(b.webT > 0) || b.dead) continue;
    c.save(); c.globalAlpha = Math.min(1, b.webT) * 0.85; c.strokeStyle = '#f2ecff'; c.lineWidth = 1.2;
    const R = b.r * 1.6;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + b.x * 0.01; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + Math.cos(a) * R, b.y + Math.sin(a) * R); c.stroke(); }
    for (const f of [0.45, 0.8]) { c.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU + b.x * 0.01, px = b.x + Math.cos(a) * R * f, py = b.y + Math.sin(a) * R * f; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); }
    c.restore();
  }
  // falling rocks + where they'll land
  for (const r of v.rocks) {
    if (r.delay > 0) continue;
    c.save(); c.translate(r.x, r.y); c.rotate(r.rot);
    const g = c.createRadialGradient(-r.s * 0.3, -r.s * 0.35, r.s * 0.1, 0, 0, r.s);
    g.addColorStop(0, shade(T.theme.pebble, 0.35)); g.addColorStop(1, shade(T.theme.pebble, -0.45));
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r.s, r.s * 0.8, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(20,24,32,0.8)'; c.lineWidth = 1.6; c.stroke();
    c.restore();
  }
  // blackout: everything dark except glowing rears and the next bug
  if (v.dark > 0) {
    const a = Math.min(1, v.dark * 1.5, (6 - v.dark) * 4) * 0.93;
    c.save(); c.fillStyle = `rgba(4,2,10,${a.toFixed(3)})`;
    c.beginPath(); c.rect(-20, -20, T.W + 40, T.H + 40);
    for (const b of G.bugs) { if (b.dead || !b.ripe) continue; const rp = b.rearPos(); c.moveTo(rp.x + rp.r * 2.6, rp.y); c.arc(rp.x, rp.y, rp.r * 2.6, 0, TAU); }
    c.fill('evenodd'); c.restore();
  }
}
function vsDrawScreen(c) {
  const v = G.vs; if (!v) return;
  drawCutIn();
  if (v.cd > 0 && G.state === 'play') {
    const n = Math.ceil(v.cd - 0.6), f = (v.cd - 0.6) % 1;
    if (n >= 1) {
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 ${Math.round(90 + f * 40)}px ${getComputedStyle(document.body).fontFamily}`;
      c.globalAlpha = Math.min(1, f * 2.5); c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.strokeText(n, CW / 2, PH * 0.45); c.fillStyle = '#fff'; c.fillText(n, CW / 2, PH * 0.45);
      c.font = `800 18px ${getComputedStyle(document.body).fontFamily}`; c.globalAlpha = 0.9;
      c.fillText(v.mode === 'coop' ? 'Beat the Weed King together' : `vs ${v.rival.name}`, CW / 2, PH * 0.45 + 80);
      c.restore();
    }
  }
  // incoming rocks warning, top centre
  const w = incWeight(v.incoming);
  if (w > 0 && !v.over) {
    const e0 = v.incoming[0], urgent = e0.t < 1, y = G.hudBottom + 10;
    const icons = []; for (const e of v.incoming) for (let i = 0; i < e.n && icons.length < 12; i++) icons.push(e.big);
    let tw = icons.reduce((s, b) => s + (b ? 22 : 13), 0) + 46;
    let x = CW / 2 - tw / 2;
    c.save();
    c.fillStyle = urgent ? `rgba(120,20,30,${0.65 + Math.sin(G.time * 18) * 0.2})` : 'rgba(16,12,28,0.7)';
    roundRectPath(c, x - 8, y - 14, tw + 16, 28, 14); c.fill();
    for (const big of icons) {
      const s = big ? 9 : 5.5; x += big ? 11 : 6.5;
      c.fillStyle = big ? '#c4cad6' : '#9aa0ab'; c.beginPath(); c.ellipse(x, y, s, s * 0.8, 0, 0, TAU); c.fill();
      c.strokeStyle = '#1a1d24'; c.lineWidth = 1.2; c.stroke();
      x += big ? 11 : 6.5;
    }
    c.fillStyle = '#fff'; c.font = `900 14px ${getComputedStyle(document.body).fontFamily}`; c.textBaseline = 'middle';
    c.fillText(`×${w}`, x + 6, y + 1);
    c.fillStyle = urgent ? '#ff5a6e' : '#ffd23f';
    c.fillRect(CW / 2 - tw / 2, y + 11, tw * clamp(e0.t / WARN_T, 0, 1), 2.5);
    c.restore();
  }
  if (v.shield > 0 && !v.over) {
    c.save(); c.fillStyle = '#d05cff'; c.font = `900 13px ${getComputedStyle(document.body).fontFamily}`; c.textAlign = 'right';
    c.fillText(`✳ net ${v.shield}`, CW - 12, PH - 24); c.restore();
  }
}

// ---------- wiring ----------
$('btnVs').onclick = openVs;
$('vsBack').onclick = () => { vsCancel(); hideAll(); show(UI.menu); };
document.querySelectorAll('#vs .tabs button').forEach(b => b.onclick = () => { VSL.mode = b.dataset.m; renderVsMenu(); });
document.querySelectorAll('#vs .cpuLvl').forEach(b => b.onclick = () => { vsSave().diff = +b.dataset.l; persist(); renderVsMenu(); });
$('vsName').oninput = e => { vsSave().name = e.target.value.slice(0, 12); persist(); };
$('vsCode').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); };
$('vsHost').onclick = vsHost;
$('vsJoin').onclick = vsJoin;
$('vsCpu').onclick = startCpu;
$('vsRematch').onclick = vsRematch;
$('rival').onclick = () => { const S = vsSave(); S.mini = !S.mini; persist(); $('rival').classList.toggle('mini', S.mini); };
$('vsResMenu').onclick = () => { goMenu(); };
if (/[?&]net=local\b/.test(location.search)) document.body.classList.add('net-local');

// web: ?join=ABCD in the address
(() => {
  const inv = parseInvite(location.href);
  if (!inv) return;
  const keep = /[?&]net=local\b/.test(location.search) ? '?net=local' : '';
  try { history.replaceState(null, '', location.pathname + keep); } catch (e) { }
  setTimeout(() => handleInvite(inv), 400);
})();
// store apps: universal links / app links open the app with the same URL
try {
  const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (App) {
    App.addListener('appUrlOpen', e => handleInvite(parseInvite(e.url)));
    if (App.getLaunchUrl) App.getLaunchUrl().then(r => r && r.url && handleInvite(parseInvite(r.url))).catch(() => { });
  }
} catch (e) { }
