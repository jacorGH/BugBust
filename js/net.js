'use strict';
// BugBust — peer-to-peer link for Versus / Co-op.
// Uses WebRTC data channels through PeerJS. WebRTC works in Safari, Chrome, and inside the
// WKWebView / Android WebView that Capacitor uses for App Store and Play Store builds.
// Only small JSON messages are sent (attacks, abilities, a coarse view of each garden),
// so each phone runs its own garden and lag never makes the game unfair.

const NET_CONFIG = {
  // PeerJS's free cloud server handles the handshake. For the store release, run your own
  // PeerServer (free tier on Render/Fly) and fill in host/port/path/secure here.
  peer: {},            // e.g. { host: 'peer.yourdomain.com', port: 443, path: '/bugbust', secure: true }
  iceServers: null,    // null = PeerJS defaults (Google STUN + PeerJS TURN). Add your own TURN for cellular reliability.
  prefix: 'bugbust-v1-',
  // Invite links. siteUrl is your GitHub Pages address, used for invites sent from the store apps
  // (and as the canonical link everywhere once filled in). Leave blank to use the current page.
  siteUrl: '',         // e.g. 'https://yourname.github.io/bugbust/'
  appStoreUrl: '',     // e.g. 'https://apps.apple.com/app/id0000000000'  (fill in after launch)
  playStoreUrl: '',    // e.g. 'https://play.google.com/store/apps/details?id=com.jacobcooper.bugbust'
  peerjsLocal: 'js/vendor/peerjs.min.js',
  peerjsCdn: 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'
};
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newRoomCode() { let s = ''; for (let i = 0; i < 4; i++) s += ROOM_CHARS[(Math.random() * ROOM_CHARS.length) | 0]; return s; }

function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => ok(); s.onerror = () => { s.remove(); fail(new Error('load ' + src)); };
    document.head.appendChild(s);
  });
}
function loadPeerJS() {
  if (window.Peer) return Promise.resolve();
  // bundle the library in js/vendor/ for app builds; fall back to the CDN on the web
  return loadScript(NET_CONFIG.peerjsLocal).catch(() => loadScript(NET_CONFIG.peerjsCdn)).then(() => {
    if (!window.Peer) throw new Error('PeerJS missing');
  });
}

// A Link is one open connection to the other player.
class Link {
  constructor(kind) { this.kind = kind; this.h = {}; this.open = false; this.lastRx = performance.now(); this._ping = 0; }
  on(t, f) { (this.h[t] = this.h[t] || []).push(f); return this; }
  emit(t, ...a) { for (const f of this.h[t] || []) f(...a); }
  _rx(msg) {
    this.lastRx = performance.now();
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'ping') return;
    this.emit('msg', msg);
  }
  _opened() {
    this.open = true; this.lastRx = performance.now();
    clearInterval(this._ping);
    this._ping = setInterval(() => {
      if (!this.open) return;
      this.send({ t: 'ping' });
      if (performance.now() - this.lastRx > 9000) this._closed('timeout');
    }, 2000);
    this.emit('open');
  }
  _closed(why) {
    if (!this.open && why !== 'error') return;
    this.open = false; clearInterval(this._ping);
    this.emit('close', why);
  }
  send() { }
  close() { }
}

// --- PeerJS (real internet play) ---
class PeerLink extends Link {
  constructor() { super('peer'); this.peer = null; this.conn = null; }
  _cfg() {
    const o = Object.assign({ debug: 0 }, NET_CONFIG.peer);
    if (NET_CONFIG.iceServers) o.config = { iceServers: NET_CONFIG.iceServers };
    return o;
  }
  _wire(conn) {
    this.conn = conn;
    conn.on('open', () => this._opened());
    conn.on('data', d => { try { this._rx(typeof d === 'string' ? JSON.parse(d) : d); } catch (e) { } });
    conn.on('close', () => this._closed('closed'));
    conn.on('error', () => this._closed('error'));
  }
  // after the host flips to Messages and back, make sure the room is still reachable
  revive() {
    const p = this.peer;
    if (!p || this.open || !this.hostCode) return;
    if (p.destroyed) { this.host(this.hostCode).catch(() => this.emit('lost')); return; }
    if (p.disconnected) try { p.reconnect(); } catch (e) { }
  }
  host(code) {
    this.hostCode = code;
    return loadPeerJS().then(() => new Promise((ok, fail) => {
      const p = new Peer(NET_CONFIG.prefix + code, this._cfg());
      this.peer = p;
      p.on('open', () => ok(code));
      p.on('error', e => { if (!this.open) fail(e); else this._closed('error'); });
      p.on('connection', conn => {
        if (this.conn && this.open) { conn.on('open', () => { conn.send(JSON.stringify({ t: 'full' })); setTimeout(() => conn.close(), 300); }); return; }
        this._wire(conn);
      });
      p.on('disconnected', () => { try { p.reconnect(); } catch (e) { } });
    }));
  }
  join(code) {
    return loadPeerJS().then(() => new Promise((ok, fail) => {
      const p = new Peer(undefined, this._cfg());
      this.peer = p;
      const to = setTimeout(() => fail(new Error('No room with that code')), 15000);
      p.on('open', () => {
        const conn = p.connect(NET_CONFIG.prefix + code, { reliable: true, serialization: 'raw' });
        this._wire(conn);
        this.on('open', () => { clearTimeout(to); ok(code); });
      });
      p.on('error', e => { clearTimeout(to); if (!this.open) fail(e.type === 'peer-unavailable' ? new Error('No room with that code') : e); else this._closed('error'); });
    }));
  }
  send(m) { if (this.open && this.conn) try { this.conn.send(JSON.stringify(m)); } catch (e) { } }
  close() { this.open = false; clearInterval(this._ping); try { this.conn && this.conn.close(); } catch (e) { } try { this.peer && this.peer.destroy(); } catch (e) { } }
}

// --- same-device link between two browser tabs (for testing without a second phone) ---
// open index.html?net=local in two tabs; host in one, join with the code in the other
class LocalLink extends Link {
  constructor() { super('local'); this.ch = null; this.me = Math.random().toString(36).slice(2); this.role = ''; }
  _chan(code) {
    this.ch = new BroadcastChannel('bugbust-' + code);
    this.ch.onmessage = e => {
      const m = e.data; if (!m || m.from === this.me) return;
      if (m.t === '_hello' && this.role === 'host' && !this.open) { this.ch.postMessage({ t: '_welcome', from: this.me }); this._opened(); return; }
      if (m.t === '_welcome' && this.role === 'guest' && !this.open) { this._opened(); return; }
      if (m.t === '_bye') { this._closed('closed'); return; }
      this._rx(m.m);
    };
  }
  host(code) { this.role = 'host'; this._chan(code); return Promise.resolve(code); }
  join(code) {
    this.role = 'guest'; this._chan(code);
    return new Promise((ok, fail) => {
      const to = setTimeout(() => fail(new Error('No room with that code')), 4000);
      this.on('open', () => { clearTimeout(to); ok(code); });
      this.ch.postMessage({ t: '_hello', from: this.me });
    });
  }
  send(m) { if (this.open && this.ch) this.ch.postMessage({ t: 'm', from: this.me, m }); }
  close() { if (this.ch) { try { this.ch.postMessage({ t: '_bye', from: this.me }); this.ch.close(); } catch (e) { } } this.open = false; clearInterval(this._ping); }
}

// ---------- invite links ----------
const IN_APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/.test(navigator.userAgent);
function siteBase() {
  if (NET_CONFIG.siteUrl) return NET_CONFIG.siteUrl;
  if (/^https?:$/.test(location.protocol) && !IN_APP) return location.origin + location.pathname.replace(/[^/]*$/, '');
  return '';
}
function inviteUrl(code, mode, from) {
  const q = new URLSearchParams({ join: code, m: mode });
  if (from) q.set('from', from);
  if (/[?&]net=local\b/.test(location.search)) q.set('net', 'local');
  return siteBase() + '?' + q.toString();
}
function parseInvite(url) {
  try {
    const u = new URL(url, location.href), code = (u.searchParams.get('join') || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 4) return null;
    return { code, mode: u.searchParams.get('m') === 'coop' ? 'coop' : 'versus', from: (u.searchParams.get('from') || '').slice(0, 12) };
  } catch (e) { return null; }
}
function storeUrl() { return IS_IOS ? NET_CONFIG.appStoreUrl : IS_ANDROID ? NET_CONFIG.playStoreUrl : ''; }

function makeLink() { return /[?&]net=local\b/.test(location.search) ? new LocalLink() : new PeerLink(); }
