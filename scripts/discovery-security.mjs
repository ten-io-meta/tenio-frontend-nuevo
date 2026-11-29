// A deliberately narrow static-document contract. CSP is the browser enforcement layer.
import assert from 'node:assert/strict';
const allowedHosts = new Set(['app.ens.domains','doi.org','etherscan.io','github.com','music.apple.com','open.spotify.com','ten-io-fragments.vercel.app','tiktok.com','youtube.com','www.instagram.com','x.com','tenio.eth.limo','www.evmgazette.com','news.bacoor.io']);
export function checkStaticDocument(html, label = 'document') {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  assert.equal(scripts.length, 1, label+' must have exactly one JSON-LD script');
  assert.equal(scripts[0][1].trim(), 'type="application/ld+json"', label+' executable or external script');
  JSON.parse(scripts[0][2]);
  const body = html.replace(scripts[0][0], '');
  assert(!/<\s*(?:script|iframe|object|embed|form|input|base|svg|math|video|audio)\b/i.test(body), label+' active or embedded content');
  assert(!/\s(?:on[a-z]+|style|srcdoc)\s*=/i.test(body), label+' inline executable/style attribute');
  assert(!/<meta\b[^>]*http-equiv\s*=/i.test(body), label+' meta redirect');
  assert(!/<\s*style\b/i.test(body), label+' inline style');
  const attrs = [...body.matchAll(/\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)];
  for (const m of attrs) {
    const v = m[1] ?? m[2] ?? m[3];
    assert(!/[\u0000-\u0020\\]/.test(v) && !v.includes('&'), label+' ambiguous URL');
    if (/^#(?:content|section-[1-9][0-9]*)$/.test(v)) continue;
    if (v.startsWith('/') && !v.startsWith('//')) continue;
    const parsed = new URL(v);
    assert(parsed.protocol === 'https:' && !parsed.username && !parsed.password && allowedHosts.has(parsed.hostname) && !parsed.port, label+' unapproved URL');
    if (['www.evmgazette.com','news.bacoor.io'].includes(parsed.hostname)) assert(["https://www.evmgazette.com/p/evm-gazette-november-3-2025","https://news.bacoor.io/erc-8060-native-eth-nfts/"].includes(v),label+' unapproved coverage link');
    if (['www.instagram.com','x.com','tenio.eth.limo'].includes(parsed.hostname)) assert(['https://www.instagram.com/ten.io.metaverse/','https://x.com/ten_IO_META','https://tenio.eth.limo/'].includes(v),label+' unapproved identity link');
  }
}
