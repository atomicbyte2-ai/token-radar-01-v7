// Token Launch Radar v7 — main.ts: snapshot in, board + dashboard + dossier out.
// No network, no clock, no Math.random. Deterministic: two runs write byte-identical output.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { buildDossier } from './vendor/makefun-board.ts';

const here = dirname(fileURLToPath(import.meta.url));
const Radar = createRequire(import.meta.url)(join(here, 'dashboard', 'radar.js'));

const args = process.argv.slice(2);
let input = '/input/snapshot.json';
for (let i = 0; i < args.length; i++) if (args[i] === '--input' && args[i + 1]) input = args[++i];
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const snap = JSON.parse(readFileSync(input, 'utf8'));
const B = Radar.build(snap, {});

const fails: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) fails.push(msg); };

const rows = B.rows;
check(rows.length >= 100 && rows.length <= 4000, `rows ${rows.length} outside 100-4000`);
const slugs = new Set(snap.protocols.map((p: any) => p.slug));
check(rows.every((r: any) => slugs.has(r.slug)), 'row slug not in snapshot');
check(new Set(rows.map((r: any) => r.slug)).size === rows.length, 'duplicate row slug');
check(rows.every((r: any, i: number) => r.rank === i + 1), 'ranks not exactly 1..N');
check(rows.every((r: any, i: number) => i === 0 || r.implied_value_usd <= rows[i - 1].implied_value_usd), 'implied values rise');
check(rows.some((r: any, i: number) => i > 0 && r.implied_value_usd !== rows[0].implied_value_usd), 'all implied equal');
check(snap.watchlist.every((s: string) => rows.some((r: any) => r.slug === s)), 'watchlist not fully ranked');
check(rows.every((r: any) => r.farm_steps.length >= 3 && r.farm_steps.length <= 12 && r.farm_steps.every((s: string) => s.trim().length >= 20 && s.trim().length <= 600)), 'farm_steps out of 3-12 x 20-600 chars');

// ---- write outputs
mkdirSync(join(out, 'dashboard'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
const boardJson = JSON.stringify({ rows }, null, 2) + '\n';
writeFileSync(join(out, 'board.json'), boardJson);
const dataJs = 'window.RADAR_DATA = ' + JSON.stringify({ snapshot: snap, board: rows, model: B.model, checksum: B.checksum }) + ';\n';
writeFileSync(join(out, 'data.js'), dataJs);
const copyTree = (src: string, dst: string) => {
  mkdirSync(dst, { recursive: true });
  for (const e of readdirSync(src, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.name.startsWith('.')) continue;
    const s = join(src, e.name), d = join(dst, e.name);
    if (e.isDirectory()) copyTree(s, d);
    else if (e.isFile()) copyFileSync(s, d);
  }
};
copyTree(join(here, 'dashboard'), join(out, 'dashboard'));
copyTree(join(here, 'screenshots'), join(out, 'screenshots'));

// ---- dashboard gates (checked on what was copied)
let dashBytes = 0;
const walk = (d: string): string[] => {
  const fs: string[] = [];
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) fs.push(...walk(p));
    else if (e.isFile()) fs.push(p);
  }
  return fs;
};
for (const f of walk(join(out, 'dashboard'))) {
  const s = statSync(f).size;
  dashBytes += s;
  const txt = readFileSync(f, 'utf8');
  check(!/https?:\/\//.test(txt), `${f} has http(s)`);
}
check(dashBytes <= 58000, `dashboard ${dashBytes} bytes over 58000`);
// screenshots: exactly 3 JPEGs, 1440x1440, 290-320 KiB each
const jpegSize = (buf: Buffer): [number, number] | null => {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
};
const shots = readdirSync(join(out, 'screenshots')).sort();
check(JSON.stringify(shots) === JSON.stringify(['1-board.jpg', '2-detail.jpg', '3-filtered.jpg']), `screenshots are ${shots.join(',')}, expected exactly 1-board.jpg, 2-detail.jpg, 3-filtered.jpg`);
for (const name of ['1-board.jpg', '2-detail.jpg', '3-filtered.jpg']) {
  const p = join(out, 'screenshots', name);
  try {
    const buf = readFileSync(p);
    const s = buf.length;
    check(s >= 290 * 1024 && s <= 320 * 1024, `screenshot ${name} ${s} bytes outside 290-320 KiB`);
    check(buf[0] === 0xff && buf[1] === 0xd8, `screenshot ${name} is not a JPEG`);
    const dim = jpegSize(buf);
    check(dim !== null && dim[0] === 1440 && dim[1] === 1440, `screenshot ${name} is ${dim ? dim[0] + 'x' + dim[1] : 'unreadable'}, expected 1440x1440`);
  } catch { check(false, `screenshot ${name} unreadable`); }
}

// ---- dossier last
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: 65536, screenshots: { max: 4, max_bytes: 524288 }, dashboard: { max_files: 400, max_bytes: 4194304 } }));
const dosSize = statSync(join(out, 'dossier.json')).size;
check(dosSize <= 1572864, `dossier ${dosSize} bytes over cap`);

const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
console.log(`rows=${rows.length} watch=${B.ledger.watch} early=${B.ledger.early} off=${B.ledger.off}`);
console.log(`value: flat ${B.model.value.flat.loo.toFixed(2)}/${B.model.value.flat.wf.toFixed(2)} carry ${B.model.value.final.loo.toFixed(2)}/${B.model.value.final.wf.toFixed(2)}`);
console.log(`odds: base ${B.model.odds.base.ten.toFixed(4)}/${B.model.odds.base.wf.toFixed(4)} final ${B.model.odds.final.ten.toFixed(4)}/${B.model.odds.final.wf.toFixed(4)}`);
console.log(`verdicts default: FARM ${B.counts.FARM} MARGINAL ${B.counts.MARGINAL} SKIP ${B.counts.SKIP}`);
console.log(`dashboard=${dashBytes}B dossier=${dosSize}B checksum=${B.checksum}`);
console.log(`sha256 board.json ${sha(boardJson)}`);
console.log(`sha256 dossier.json ${sha(readFileSync(join(out, 'dossier.json')))}`);
if (fails.length) { console.error('SELF-CHECK FAILED:'); for (const f of fails) console.error(' - ' + f); process.exit(1); }
console.log('SELF-CHECK OK');
