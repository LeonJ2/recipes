// Locks and unlocks the app. Everything that is private lives inside book.bin, locked with the family's code. The code is never written here.
//   CODE=.... node tools/build.js open . <folder>     takes the readable app out of book.bin into a folder outside this repository
//   CODE=.... node tools/build.js lock <folder> .     locks that folder again and writes the public files here
'use strict';
const fs = require('fs'), path = require('path'), { webcrypto: { subtle }, randomBytes } = require('crypto');
const [, , what, from, to] = process.argv, code = process.env.CODE, ROUNDS = 1000000; if (!/^\d{4}$/.test(code || '') || !from || !to) { console.log('CODE=.... node tools/build.js open|lock <from> <to>'); process.exit(1); }
const JS = ['book.js', 'kitchen.js', 'awake.js', 'family.js', 'sheet.js', 'write.js', 'app.js'], TEXT = JS.concat('index.html', 'sw.js', 'manifest.webmanifest'), ART = ['cover-title.png', 'kitchen.png', 'mom.png', 'intro.png', 'leon.png'];
const key = async (salt, n) => subtle.importKey('raw', await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: n }, await subtle.importKey('raw', Buffer.from(code), 'PBKDF2', false, ['deriveBits']), 256), 'AES-GCM', false, ['encrypt', 'decrypt']);
// book.bin: 4 letters, the number of rounds, 16 bytes of salt, 12 bytes of iv, then the locked words. The salt stays the same, so phones that know the code never have to ask again
const unlock = async f => { const b = fs.readFileSync(f), k = await key(b.subarray(8, 24), b.readUInt32BE(4)); return JSON.parse(Buffer.from(await subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(24, 36) }, k, b.subarray(36))).toString()); };
const all = (d, at = '') => fs.readdirSync(path.join(d, at), { withFileTypes: true }).reduce((l, e) => e.name === '.git' ? l : l.concat(e.isDirectory() ? all(d, path.join(at, e.name)) : path.join(at, e.name)), []);
const put = (d, f, b) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), b); };
(async () => {
  if (what === 'open') {
    const p = await unlock(path.join(from, 'book.bin')); all(from).filter(f => !/^(book\.bin|lock\.js|family\.json|README\.md|tools)/.test(f)).forEach(f => put(to, f, fs.readFileSync(path.join(from, f))));
    TEXT.forEach(f => put(to, f, p.text[f])); ART.forEach(f => put(to, 'img/' + f, Buffer.from(p.art[f], 'base64'))); put(to, 'lock.html', fs.readFileSync(path.join(from, 'index.html'))); put(to, 'lock.js', fs.readFileSync(path.join(from, 'lock.js'))); put(to, 'family.json', '{"v":1,"r":[\n\n]}\n'); return console.log('open');
  }
  const p = { text: {}, art: {} }, bin = path.join(to, 'book.bin'), old = fs.existsSync(bin); if (old) await unlock(bin);            // a wrong code stops here
  TEXT.forEach(f => { p.text[f] = fs.readFileSync(path.join(from, f), 'utf8'); }); ART.forEach(f => { p.art[f] = fs.readFileSync(path.join(from, 'img', f)).toString('base64'); });
  const salt = old ? fs.readFileSync(bin).subarray(8, 24) : randomBytes(16), iv = randomBytes(12), n = Buffer.alloc(4), v = /recipes-(\d+)/.exec(p.text['sw.js'])[1]; n.writeUInt32BE(ROUNDS);
  const body = Buffer.concat([Buffer.from('TRB1'), n, salt, iv, Buffer.from(await subtle.encrypt({ name: 'AES-GCM', iv }, await key(salt, ROUNDS), Buffer.from(JSON.stringify(p))))]);
  all(from).filter(f => !TEXT.includes(f) && !ART.includes(path.basename(f)) && !/^(lock\.html|family\.json|README\.md|tools)/.test(f)).forEach(f => put(to, f, fs.readFileSync(path.join(from, f))));
  const open = JS.concat(ART.map(f => 'img/' + f)).filter(f => fs.existsSync(path.join(to, f))); if (open.length) console.log('STILL READABLE HERE, take these away:', open.join(' '));
  put(to, 'book.bin', body);
  const links = /<!--startup-->[\s\S]*?(?=<\/head>)/, html = fs.readFileSync(path.join(from, 'lock.html'), 'utf8'); put(to, 'index.html', html.replace(links, links.exec(p.text['index.html'])[0]).replace(/\?v=\d+/g, '?v=' + v));
  put(to, 'manifest.webmanifest', JSON.stringify(Object.assign(JSON.parse(p.text['manifest.webmanifest']), { name: 'Recipes', description: undefined })) + '\n');
  let sw = p.text['sw.js']; const swap = (a, b) => { if (sw.split(a).length !== 2) throw new Error('sw.js: ' + a); sw = sw.replace(a, b); };
  swap(/const APP = \[.*\];/.exec(sw)[0], "const APP = ['./', 'style.css', 'lock.js', 'book.bin', 'manifest.webmanifest'];"); swap("'cover-title.png', ", ''); swap("'kitchen', 'mom', 'intro', 'leon'", ''); put(to, 'sw.js', sw.replace("'rose-right', ]", "'rose-right']"));
  const shared = path.join(to, 'family.json'), now = fs.existsSync(shared) && fs.readFileSync(shared, 'utf8');                 // the family's own recipes: locked too, if they are not yet
  if (now && !JSON.parse(now).x) { const i = randomBytes(12); fs.writeFileSync(shared, '{"v":2,"x":"' + Buffer.concat([i, Buffer.from(await subtle.encrypt({ name: 'AES-GCM', iv: i }, await key(salt, ROUNDS), Buffer.from(now)))]).toString('base64') + '"}\n'); console.log('family.json locked, recipes in it:', JSON.parse(now).r.length); }
  console.log('locked, version', v, Math.round(body.length / 1024) + ' KB');
})().catch(e => { console.log(e.name === 'OperationError' ? 'That is not the code.' : e); process.exit(1); });
