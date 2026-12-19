// Stills for checking a lecture video (written to .cache/snaps/lectureN/).
//   node tools/video/snap.mjs N 12.5 40          stills at those times
//   node tools/video/snap.mjs N --beats           one still near the end of every beat (state after it is spoken)
//   node tools/video/snap.mjs N --scene id [step] stills every `step` s (default 1.5) through one scene
// Then: tools/video/sheets.sh N  tiles them 2x2 into .cache/sheets/lectureN/ for quick review.
import fs from 'node:fs';
import path from 'node:path';
import { createRenderer, ROOT } from './node-render.mjs';

const [nArg, ...args] = process.argv.slice(2);
const n = Number(nArg);
const OUT = path.join(ROOT, '.cache', 'snaps', `lecture${n}`);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const R = createRenderer(n, { width: 1280, height: 720 });
const L = R.L;
let times = [];
if (args[0] === '--beats') L.scenes.forEach(s => s.beats.forEach(b => times.push(b.start + b.dur * 0.85)));
else if (args[0] === '--scene') {
  const s = L.scenes.find(x => x.id === args[1]);
  if (!s) throw new Error('no scene ' + args[1]);
  const step = parseFloat(args[2] || '1.5');
  for (let t = s.start + 0.6; t < s.end; t += step) times.push(t);
  times.push(s.end - 0.6);
} else times = args.map(Number);
for (const t of times) {
  R.render(t);
  const f = path.join(OUT, `t${t.toFixed(2).padStart(7, '0')}.jpg`);
  fs.writeFileSync(f, await R.canvas.encode('jpeg', 82));
}
console.log(`${times.length} stills in ${path.relative(ROOT, OUT)}`);
if (R.warnings.length) console.log('WARNINGS:\n' + [...new Set(R.warnings)].join('\n'));
