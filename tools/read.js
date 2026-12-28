// Runs on GitHub, not on a phone: reads the words under one public Instagram post, because a web page is not allowed to do that itself
'use strict';
const fs = require('fs'), url = process.env.LINK || '';
const m = /^https:\/\/(?:www\.|m\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv|share)\/((?:p\/|reel\/)?[\w-]+)/i.exec(url);
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const plain = t => t.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[\u200e\u200f]/g, '').trim();
const get = async u => { try { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }, signal: AbortSignal.timeout(20000) }); return { at: r.url, t: r.ok ? await r.text() : '' }; } catch (e) { return { at: u, t: '' }; } };
const desc = t => { const x = /<meta property="og:description" content="([^"]*)"/.exec(t); return x ? plain(x[1]).replace(/^[\s\S]{0,200}?:\s*"/, '').replace(/"\.?\s*$/, '') : ''; };
const under = t => { const x = /<div class="Caption">([\s\S]*?)<div class="CaptionComments">/.exec(t) || /<div class="Caption">([\s\S]*?)<\/div>/.exec(t); return x ? plain(x[1].replace(/<a class="CaptionUsername"[\s\S]*?<\/a>/, '')) : ''; };
(async () => {
  let text = '';
  if (m) for (let i = 0; i < 3 && !text; i++) {
    if (i) await new Promise(ok => setTimeout(ok, 700));
    let kind = m[1], id = m[2]; if (kind === 'share') { const g = await get(url), n = /instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]+)/.exec(g.at); if (!n) continue; kind = n[1]; id = n[2]; }
    const root = 'https://www.instagram.com/' + (kind === 'reels' ? 'reel' : kind) + '/' + id + '/', one = (u, f) => get(u).then(r => f(r.t) || Promise.reject(new Error('empty'))); text = await Promise.any([one(root, desc), one(root + 'embed/captioned/', under)]).catch(() => '');
  }
  fs.writeFileSync(process.argv[2], JSON.stringify({ text: text.slice(0, 20000) })); console.log(text ? 'read' : 'nothing'); setTimeout(() => process.exit(0), 50);
})();
