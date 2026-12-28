/* The lock on the front. The book itself is in book.bin, and only the family's code opens it. A phone asks once and then remembers. */
(function () {
'use strict';
const V = +((document.currentScript.src.match(/v=(\d+)/) || [])[1] || 0), $ = s => document.querySelector(s), subtle = window.crypto && window.crypto.subtle;
const get = k => { try { return JSON.parse(localStorage.getItem('tr.' + k)); } catch (e) { return null; } }, set = (k, v) => { try { if (v === null) localStorage.removeItem('tr.' + k); else localStorage.setItem('tr.' + k, JSON.stringify(v)); } catch (e) {} };
const to64 = b => { b = new Uint8Array(b); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(t); };
const from64 = s => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
let bin = null, digits = '', busy = false;

const load = () => bin || (bin = fetch('book.bin?v=' + V).then(r => { if (!r.ok) throw new Error('net'); return r.arrayBuffer(); }).then(b => new Uint8Array(b)).catch(e => { bin = null; throw e; }));
const aes = raw => subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function turn(code, b) {                                          // slow on purpose
  const n = new DataView(b.buffer).getUint32(4); return subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b.slice(8, 24), iterations: n }, await subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']), 256);
}
async function open(raw, b) {                                           // gives back nothing when the key is wrong
  const key = await aes(raw); let t; try { t = await subtle.decrypt({ name: 'AES-GCM', iv: b.slice(24, 36) }, key, b.slice(36)); } catch (e) { return null; }
  return { key, p: JSON.parse(new TextDecoder().decode(t)) };
}
function show(x) {
  const art = {}; Object.keys(x.p.art).forEach(f => { art[f] = 'data:image/png;base64,' + x.p.art[f]; });
  window.VERSION = V; window.ART = art;
  window.SAFE = {
    seal: t => { const iv = window.crypto.getRandomValues(new Uint8Array(12)); return subtle.encrypt({ name: 'AES-GCM', iv }, x.key, new TextEncoder().encode(t)).then(c => { const o = new Uint8Array(12 + c.byteLength); o.set(iv); o.set(new Uint8Array(c), 12); return to64(o); }); },
    open: s => Promise.resolve().then(() => { const b = from64(s); return subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, x.key, b.slice(12)); }).then(t => new TextDecoder().decode(t))
  };
  const h = x.p.text['index.html'], a = h.indexOf('<body>') + 6, z = h.indexOf('<script', a);
  document.removeEventListener('keydown', typed); document.body.innerHTML = h.slice(a, z).replace(/img\/cover-title\.png/g, art['cover-title.png']);
  ['book.js', 'kitchen.js', 'awake.js', 'family.js', 'sheet.js', 'write.js', 'app.js'].forEach(f => { const s = document.createElement('script'); s.textContent = x.p.text[f]; document.body.appendChild(s); });
}

/* ---------- asking for the code ---------- */
const say = (t, bad) => { const s = $('#lk-say'); s.textContent = t; s.className = bad ? 'bad' : ''; }, HINT = 'Hint: address';
function dots() { Array.prototype.forEach.call(document.querySelectorAll('#lk-dots i'), (d, i) => { d.className = i < digits.length ? 'on' : ''; }); }
function press(k) {
  if (busy) return; if (k === 'x') digits = digits.slice(0, -1); else if (digits.length < 4) digits += k; dots(); if (digits.length) say(HINT); if (digits.length === 4) attempt();
}
function typed(e) { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('x'); }
const again = (t, bad) => { busy = false; digits = ''; dots(); $('#lock').classList.remove('busy'); say(t, bad); };
async function attempt() {
  const no = get('no') || { n: 0, t: 0 }, left = no.n >= 5 ? Math.ceil((no.t + 30000 - Date.now()) / 1000) : 0; if (left > 0 && left <= 30) { again('Wait ' + left + ' seconds and try again', true); return; }
  busy = true; $('#lock').classList.add('busy'); say('Opening…');
  try {
    const b = await load(), raw = await turn(digits, b), x = await open(raw, b);
    if (x) { set('key', to64(raw)); set('no', null); show(x); return; }
    set('no', { n: no.n + 1, t: Date.now() }); const d = $('#lk-dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); again('That’s not the code. ' + HINT, true);
  } catch (e) { again('No internet right now. Try again.', true); }
}
function lock() {
  $('#lock').hidden = false; $('#lk-keys').addEventListener('click', e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); }); document.addEventListener('keydown', typed); load().catch(() => {});
  if (!subtle) say('This phone can’t open the book. Open it from its own link.', true);
}
(async () => {
  const k = get('key'); let x = null;
  if (k && subtle) try { x = await open(from64(k), await load()); } catch (e) {}
  if (x) show(x); else lock();
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
