// Render the lecture to an MP4: Skia frames (same scene code as the player) piped into ffmpeg,
// muxed with audio/mix.m4a (narration + ducked music).
//   node tools/video/render_video.mjs N [--fps 30] [--from 0] [--to <end>] [--out lecture9-stream-processing.mp4] [--no-subs]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRenderer, ROOT } from './node-render.mjs';
const N = Number(process.argv[2]);

const argv = process.argv.slice(3);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const fps = Number(opt('--fps', 30));
const R = createRenderer(N, { width: 1920, height: 1080, subs: !argv.includes('--no-subs') });
const from = Number(opt('--from', 0));
const to = Number(opt('--to', R.L.duration));
const out = path.resolve(ROOT, opt('--out', '.cache/video' + N + '/lecture' + N + '.mp4'));
const n = Math.round((to - from) * fps);

const ff = spawn('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-r', String(fps), '-i', 'pipe:0',
  '-ss', String(from), '-t', String(to - from), '-i', path.join(ROOT, '.cache', 'video' + N, 'mix.wav'),
  '-map', '0:v', '-map', '1:a',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-tune', 'animation',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((res, rej) => ff.on('close', code => (code === 0 ? res() : rej(new Error('ffmpeg exited ' + code)))));

const t0 = Date.now();
for (let i = 0; i < n; i++) {
  const t = from + i / fps;
  R.render(t);
  const buf = R.ctx.getImageData(0, 0, 1920, 1080).data;
  if (!ff.stdin.write(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength))) await new Promise(r => ff.stdin.once('drain', r));
  if (i % (fps * 10) === 0) {
    const el = (Date.now() - t0) / 1000;
    const eta = i ? (el / i) * (n - i) : 0;
    console.log(`frame ${i}/${n}  t=${t.toFixed(1)}s  elapsed ${el.toFixed(0)}s  eta ${eta.toFixed(0)}s`);
  }
}
ff.stdin.end();
await done;
if (R.warnings.length) console.log('WARNINGS:\n' + [...new Set(R.warnings)].join('\n'));
console.log(`wrote ${out} (${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
