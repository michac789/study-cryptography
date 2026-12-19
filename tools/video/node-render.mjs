// Runs the Video-tab engine (lecture-video/engine.js + content/lectureN/video/*.js) in Node on a Skia canvas
// (@napi-rs/canvas), so stills and MP4s can be rendered without a browser. Same code as the site player.
import { createCanvas } from '@napi-rs/canvas';
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

export function createRenderer(n, { width = 1920, height = 1080, subs = true } = {}) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const warnings = [];
  const context = {
    console: { log: (...a) => console.log(...a), warn: (...a) => warnings.push(a.join(' ')), error: (...a) => warnings.push('ERROR ' + a.join(' ')) },
    document: { createElement: () => createCanvas(256, 256), fonts: { ready: Promise.resolve() } },
    Math, JSON, Object, Array, String, Number, Set, Map, Infinity, NaN, isFinite, parseInt, parseFloat,
  };
  context.window = context;
  vm.createContext(context);
  const files = [path.join(ROOT, 'lecture-video', 'engine.js'),
    path.join(ROOT, 'content', `lecture${n}`, 'video', 'timeline.js'),
    path.join(ROOT, 'content', `lecture${n}`, 'video', 'scenes.js')];
  for (const f of files) vm.runInContext(fs.readFileSync(f, 'utf8'), context, { filename: path.relative(ROOT, f) });
  const L = context.LV.timelines[n], scenes = context.LV.scenes[n] || {};
  const missing = L.scenes.filter(s => !scenes[s.id]).map(s => s.id);
  if (missing.length) warnings.push('scenes without a draw(): ' + missing.join(', '));
  const scale = width / 1920;
  return {
    canvas, ctx, warnings, L, scenes,
    render(t) { ctx.setTransform(scale, 0, 0, scale, 0, 0); context.ENGINE.draw(ctx, t, { L, scenes, subs }); },
  };
}
