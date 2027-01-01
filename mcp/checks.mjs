// Checks before and after a render, an overview picture, saved poses, made sounds and a list of projects.
import path from 'node:path';
import os from 'node:os';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { readPng, writePng } from './pictures.mjs';
import { sceneryWalls } from './motion.mjs';
import { fromAngles, randomOf } from './physics.mjs';

const round = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const turn = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const SMALL = /(^|_)(grass|fern|flower|torch|carpet)/;

// ---------- Made sounds ----------
const RATE = 44100;
const SOUNDS = {
	whoosh: { text: 'Something fast that passes', seconds: 0.5 }, impact: { text: 'Heavy hit', seconds: 0.9 }, boom: { text: 'Explosion far away', seconds: 2.5 }, rumble: { text: 'Deep shaking ground', seconds: 4 }, riser: { text: 'Rising tension before a cut', seconds: 3 }, wind: { text: 'Wind that can be repeated', seconds: 6 }, rain: { text: 'Steady rain', seconds: 6 }, heartbeat: { text: 'Two beats', seconds: 1.1 }, step: { text: 'Foot on the ground', seconds: 0.18 }, magic: { text: 'Shining bells', seconds: 1.8 }, glitch: { text: 'Broken signal', seconds: 0.6 }, drone: { text: 'Dark background tone', seconds: 8 }, laser: { text: 'Falling tone', seconds: 0.35 }, click: { text: 'Button', seconds: 0.05 },
};
function synth(kind, seconds, pitch, seed) {
	const n = Math.round(seconds * RATE), r = randomOf(seed), out = new Float32Array(n), noise = () => r() * 2 - 1, TAU = Math.PI * 2; let low = 0, low2 = 0, band = 0, ph = 0, ph2 = 0, hold = 0;
	const filter = (v, hz) => { const a = 1 - Math.exp((-TAU * Math.min(hz, 16000)) / RATE); low += (v - low) * a; low2 += (low - low2) * a; return low2; };
	const res = (v, hz, q) => { const f = 2 * Math.sin((Math.PI * Math.min(hz, 9000)) / RATE); hold += f * band; const high = v - hold - q * band; band += f * high; return band; };
	const bells = Array.from({ length: 14 }, (_, i) => [r() * seconds * 0.6, 700 * pitch * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.floor(r() * 11)] / 12), 0.3 + r() * 0.7, i]);
	for (let i = 0; i < n; i++) {
		const t = i / RATE, u = t / seconds; let v = 0;
		if (kind === 'whoosh') v = res(noise(), (300 + 2600 * Math.sin(Math.PI * u) ** 2) * pitch, 0.5) * Math.sin(Math.PI * u) ** 2 * 0.7;
		else if (kind === 'impact') { ph += (TAU * (45 + 130 * Math.exp(-t * 28)) * pitch) / RATE; v = Math.sin(ph) * Math.exp(-t * 6) * 1.1 + filter(noise(), 1800 * Math.exp(-t * 10) + 120) * Math.exp(-t * 14) * 1.3; }
		else if (kind === 'boom') { ph += (TAU * (30 + 40 * Math.exp(-t * 6)) * pitch) / RATE; v = Math.sin(ph) * Math.exp(-t * 2.2) + filter(noise(), 90 + 700 * Math.exp(-t * 3)) * Math.exp(-t * 1.8) * 3; }
		else if (kind === 'rumble') v = filter(noise(), 70 * pitch) * 9 * (0.7 + 0.3 * Math.sin(TAU * 1.3 * t)) * Math.min(1, u * 6, (1 - u) * 6);
		else if (kind === 'riser') { ph += (TAU * 110 * pitch * 2 ** (u * 3)) / RATE; v = (res(noise(), 200 + 5000 * u * u, 0.35) * 0.5 + Math.sin(ph) * 0.25 + Math.sin(ph * 1.5) * 0.12) * u * u * Math.min(1, (1 - u) * 60); }
		else if (kind === 'wind') { const a = TAU * u; v = res(noise(), (320 + 160 * Math.sin(a) + 90 * Math.sin(a * 3 + 1)) * pitch, 0.25) * (0.3 + 0.14 * Math.sin(a * 2 + 2)); }
		else if (kind === 'rain') v = (noise() - filter(noise(), 900)) * 0.12 + (r() < 0.0016 ? noise() * 0.6 : 0);
		else if (kind === 'heartbeat') { for (const [at, g] of [[0, 1], [0.28, 0.7]]) if (t >= at) { const q = t - at; v += Math.sin(TAU * 52 * pitch * q * (1 + Math.exp(-q * 30) * 0.4)) * Math.exp(-q * 16) * g; } }
		else if (kind === 'step') v = filter(noise(), 900 * pitch) * Math.exp(-t * 38) * 2.5 + Math.sin(TAU * 85 * t) * Math.exp(-t * 45) * 0.6;
		else if (kind === 'magic') { for (const [at, hz, g] of bells) if (t >= at) { const q = t - at; v += (Math.sin(TAU * hz * q) + 0.3 * Math.sin(TAU * hz * 2.76 * q)) * Math.exp(-q * 5) * g * 0.16; } }
		else if (kind === 'glitch') { if (i % Math.floor(RATE / 24) === 0) { ph2 = 80 + r() * 2400 * pitch; hold = r(); } ph += (TAU * ph2) / RATE; v = hold < 0.35 ? noise() * 0.5 : hold < 0.8 ? Math.sign(Math.sin(ph)) * 0.35 : 0; }
		else if (kind === 'drone') { const a = TAU * 55 * pitch * t, e = Math.min(1, u * 5, (1 - u) * 5); v = (Math.sin(a) * 0.5 + Math.sin(a * 1.006) * 0.4 + Math.sin(a * 1.498) * 0.18 + filter(noise(), 260) * 0.9) * e * 0.6; }
		else if (kind === 'laser') { ph += (TAU * (200 + 2200 * Math.exp(-t * 12)) * pitch) / RATE; v = Math.sin(ph) * Math.exp(-t * 7) * 0.7; }
		else v = Math.sin(TAU * 1800 * pitch * t) * Math.exp(-t * 130);
		out[i] = v;
	}
	let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); const edge = Math.min(200, n >> 2), loop = kind === 'rain' || kind === 'wind'; for (let i = 0; i < n; i++) out[i] *= (0.85 / (top || 1)) * (loop ? 1 : Math.min(1, i / 40, (n - 1 - i) / edge));
	if (loop) { const c = Math.min(RATE >> 1, n >> 2); for (let i = 0; i < c; i++) { const u = i / c; out[i] = out[i] * Math.sqrt(u) + out[n - c + i] * Math.sqrt(1 - u); } return out.subarray(0, n - c); } return out;
}
const wav = (s) => { const b = Buffer.alloc(44 + s.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + s.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(s.length * 2, 40); s.forEach((v, i) => b.writeInt16LE(Math.round(clamp(v, -1, 1) * 32767), 44 + i * 2)); return b; };

// ---------- Pictures ----------
function measure({ width, height, data }) {
	const small = new Float32Array(64 * 36), hist = new Uint32Array(256); let sum = 0, sat = 0, n = 0; const step = Math.max(1, Math.floor(Math.sqrt((width * height) / 40000)));
	for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) { const o = (y * width + x) * 4, r = data[o], g = data[o + 1], b = data[o + 2], l = 0.2126 * r + 0.7152 * g + 0.0722 * b; hist[Math.round(l)]++; sum += l; sat += Math.max(r, g, b) - Math.min(r, g, b); n++; }
	for (let y = 0; y < 36; y++) for (let x = 0; x < 64; x++) { const o = (Math.floor(((y + 0.5) / 36) * height) * width + Math.floor(((x + 0.5) / 64) * width)) * 4; small[y * 64 + x] = (data[o] + data[o + 1] + data[o + 2]) / 3; }
	const at = (p) => { let c = 0; for (let i = 0; i < 256; i++) { c += hist[i]; if (c >= n * p) return i; } return 255; }, part = (a, b) => hist.slice(a, b).reduce((s, v) => s + v, 0) / n; return { brightness: round(sum / n / 255), contrast: round((at(0.95) - at(0.05)) / 255), dark: round(part(0, 8)), blown: round(part(250, 256)), color: round(sat / n / 255), small };
}
const judge = (m) => [...(m.brightness < 0.02 ? ['black'] : m.brightness < 0.1 ? ['very dark'] : []), ...(m.blown > 0.12 ? ['large parts are pure white'] : []), ...(m.brightness >= 0.02 && m.contrast < 0.18 ? ['flat, with little contrast'] : []), ...(m.dark > 0.6 && m.brightness >= 0.02 ? ['most of the picture is black'] : [])];
const shrink = (im, w, h) => { const data = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.floor((x * im.width) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * im.width) / w)), y0 = Math.floor((y * im.height) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * im.height) / h)), s = [0, 0, 0]; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const o = (j * im.width + i) * 4; s[0] += im.data[o]; s[1] += im.data[o + 1]; s[2] += im.data[o + 2]; } const o = (y * w + x) * 4, c = (x1 - x0) * (y1 - y0); data[o] = s[0] / c; data[o + 1] = s[1] / c; data[o + 2] = s[2] / c; data[o + 3] = 255; } return { width: w, height: h, data }; };

export function registerChecks({ tool, call, str, num, bool, id, appDir }) {
	const READ = { readOnlyHint: true }, camera = str('Id or name of the camera'), pick = (o) => ({ type: 'string', enum: Object.keys(o), description: Object.entries(o).map(([k, v]) => `${k}: ${v.text}`).join('. ') });
	const store = path.join(process.env.APPDATA ?? path.join(os.homedir(), '.config'), 'Mine-imator MCP'), isCharacter = (o) => o.type === 'character' || o.type === 'char';
	const keep = async (run) => { const { project } = await call('status'); try { return await run(project); } finally { await call('timeline', { frame: project.frame }); } };
	// Renders frames in a small size and removes the files again
	async function shots(frames, args) {
		const folder = await mkdtemp(path.join(os.tmpdir(), 'mine-imator-')), out = [];
		try { for (const frame of frames) { const file = path.join(folder, `${frame}.png`), end = Date.now() + 120_000; await call('render_image', { ...args, frame, path: file }); for (;;) { const { render } = await call('status'); if (!render || render.finished) break; if (Date.now() > end) throw new Error(`Frame ${frame} takes too long, use the standard renderer or a smaller size`); await sleep(250); } out.push({ frame, image: readPng(await readFile(file)) }); } return out; }
		finally { await rm(folder, { recursive: true, force: true }); }
	}
	const spread = (start, end, n) => [...new Set(Array.from({ length: n }, (_, i) => Math.round(start + ((end - start) * i) / Math.max(1, n - 1))))];

	tool('check_shots', 'Tells who and what a camera sees on frames of the animation, without rendering: whether each character is in the picture, how large, where, from which side, and whether blocks of a .schem scenery stand in front of it or the camera is inside a wall. Use it before a long render.', {
		camera, frames: { type: 'array', items: { type: 'number' }, maxItems: 40, description: 'Frames to look at' }, start: num('First frame, instead of frames'), end: num('Last frame'), subjects: { type: 'array', items: { type: 'string' }, maxItems: 20, description: 'Ids or names, all characters by default' },
	}, ['camera'], async ({ camera: cam, frames, start = 0, end, subjects }) => keep(async (project) => {
		const scene = await call('scene', {}), notes = [], walls = await sceneryWalls(call, scene, path.dirname(project.file), notes), aspect = (project.width ?? 16) / (project.height ?? 9), who = subjects ? await Promise.all(subjects.map(async (s) => (await call('get_object', { id: s })).object)) : scene.objects.filter((o) => isCharacter(o) && !o.hidden).slice(0, 20), list = frames ?? spread(start, end ?? project.length ?? start, 8), out = [], problems = [];
		for (const frame of list) {
			await call('timeline', { frame }); const c = await call('get_object', { id: cam }), m = c.parent_matrix, q = fromAngles(c.object.rotation), axis = (v) => { const l = turn(q, v), w = [0, 1, 2].map((k) => l[0] * m[k] + l[1] * m[4 + k] + l[2] * m[8 + k]), n = len(w) || 1; return w.map((x) => x / n); }, right = axis([-1, 0, 0]), ahead = axis([0, 1, 0]), up = axis([0, 0, 1]), from = c.object.world_position, tan = Math.tan(((c.values.CAM_FOV ?? 45) / 2) * D);
			const see = (p) => { const d = sub(p, from), z = dot(d, ahead); return z < 1 ? null : [dot(d, right) / (z * tan * aspect), dot(d, up) / (z * tan), z]; }, inside = walls.find((w) => { const b = w.at(from); return b && !SMALL.test(b); }); if (inside) problems.push(`Frame ${frame}: the camera is inside ${inside.name}`);
			const seen = []; for (const s of who) {
				const g = await call('get_object', { id: s.id }), o = g.object, tall = (isCharacter(o) ? 32 : 16) * Math.abs(o.scale?.[2] ?? 1), low = see(o.world_position), high = see([o.world_position[0], o.world_position[1], o.world_position[2] + tall]), face = [o.world_position[0], o.world_position[1], o.world_position[2] + tall * 0.85], f = see(face), hidden = g.values.VISIBLE === false; let state = 'outside';
				if (f && !hidden) { const ok = Math.abs(f[0]) <= 1 && Math.abs(f[1]) <= 1, any = [low, high, f].some((p) => p && Math.abs(p[0]) <= 1.05 && Math.abs(p[1]) <= 1.05); state = ok ? 'visible' : any ? 'partly' : 'outside'; }
				const r = { name: o.name, state: hidden ? 'hidden' : state }; if (r.state === 'visible' || r.state === 'partly') {
					let block; const d = sub(face, from), L = len(d); for (let t = 8; t < L - 10 && !block; t += 4) for (const w of walls) { const b = w.at(from.map((v, i) => v + (d[i] * t) / L)); if (b && !SMALL.test(b)) { block = b; break; } } if (block) { r.state = 'blocked'; r.by = block; }
					r.at = [round((f[0] + 1) / 2), round((1 - f[1]) / 2)]; r.height = low && high ? round(Math.abs(high[1] - low[1]) / 2) : undefined; const e = (((Math.atan2(from[1] - o.world_position[1], from[0] - o.world_position[0]) / D - 90 - (o.rotation?.[2] ?? 0)) % 360) + 540) % 360 - 180; r.side = Math.abs(e) < 45 ? 'front' : Math.abs(e) > 135 ? 'back' : 'side'; if (r.height > 1.6 && f[1] > 0.9) problems.push(`Frame ${frame}: the head of ${o.name} is cut off`);
				} seen.push(r);
			}
			if (who.length && !seen.some((s) => s.state === 'visible')) problems.push(`Frame ${frame}: no subject can be seen well`); out.push({ frame, subjects: seen });
		}
		return { ok: true, good: !problems.length, problems, frames: out, ...(notes.length ? { notes } : {}), legend: 'at is the place of the face in the picture, [0, 0] is the top left. height is the part of the picture height' };
	}), READ);

	tool('check_render', 'Renders small pictures on several frames and measures them: black or frozen pictures, parts that are too bright, and too little contrast. Use it after changing the light and before the final render. It can also look at a folder of PNG files.', {
		camera, folder: str('Folder with rendered PNG files to measure instead'), start: num('First frame'), end: num('Last frame'), count: num('Number of pictures, 8 by default'), renderer: { type: 'string', enum: ['standard', 'realistic'] },
	}, [], async ({ camera: cam, folder, start = 0, end, count = 8, renderer = 'standard' }) => {
		let list; if (folder) { const files = (await readdir(folder)).filter((f) => /\.png$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); if (!files.length) throw new Error('There are no PNG files in this folder'); list = []; for (const i of spread(0, files.length - 1, clamp(count, 2, 40))) list.push({ frame: files[i], image: readPng(await readFile(path.join(folder, files[i]))) }); }
		else { const { project } = await call('status'); list = await shots(spread(start, end ?? project.length ?? start + 24, clamp(count, 2, 24)), { camera: cam, renderer, width: 320, height: 180 }); }
		const problems = [], rows = []; let last; for (const { frame, image } of list) { const { small, ...m } = measure(image); for (const p of judge(m)) problems.push(`${frame}: ${p}`); if (last) { let d = 0; small.forEach((v, i) => { d += Math.abs(v - last[i]); }); m.change = round(d / small.length / 255); if (m.change < 0.0005) problems.push(`${frame}: the same picture as the one before, nothing moves`); } last = small; rows.push({ frame, ...m }); }
		return { ok: true, good: !problems.length, problems, pictures: rows };
	}, READ);

	tool('contact_sheet', 'Renders frames of the whole animation and puts them together in one picture, to see the story, the cuts and the light at a glance.', {
		path: str('Full path of the new PNG file'), camera, start: num('First frame'), end: num('Last frame'), frames: { type: 'array', items: { type: 'number' }, maxItems: 36 }, count: num('Number of pictures, 12 by default'), columns: num('Pictures in a row, 4 by default'), renderer: { type: 'string', enum: ['quick', 'standard', 'realistic'] }, width: num('Width of one picture, 320 by default'),
	}, ['path'], async ({ path: file, camera: cam, start = 0, end, frames, count = 12, columns = 4, renderer = 'standard', width = 320 }) => {
		if (existsSync(file)) throw new Error('This file exists already, choose another name'); const { project } = await call('status'), list = frames ?? spread(start, end ?? project.length ?? 0, clamp(count, 1, 36)), h = Math.round((width * (project.height ?? 9)) / (project.width ?? 16)), cols = clamp(Math.round(columns), 1, list.length), rows = Math.ceil(list.length / cols), gap = 6, done = await shots(list, { camera: cam, renderer, width, height: h });
		const W = cols * (width + gap) + gap, H = rows * (h + gap) + gap, data = Buffer.alloc(W * H * 4); for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = 24; data[i + 3] = 255; }
		done.forEach(({ image }, i) => { const im = image.width === width && image.height === h ? image : shrink(image, width, h), x = gap + (i % cols) * (width + gap), y = gap + Math.floor(i / cols) * (h + gap); for (let k = 0; k < h; k++) im.data.copy(data, ((y + k) * W + x) * 4, k * width * 4, (k + 1) * width * 4); for (let k = y; k < y + h; k++) for (let j = x; j < x + width; j++) data[(k * W + j) * 4 + 3] = 255; });
		const png = writePng({ width: W, height: H, data }); await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, png); return { ok: true, file, order: 'From left to right, then down', frames: list, ...(png.length < 4e6 ? { image: png.toString('base64') } : {}) };
	});

	tool('scene_doctor', 'Looks through the project for common mistakes: no camera, missing files, lights without shadows, characters that never move, float or stand in each other, and effects that hide the picture.', { ground: num('Height of the ground, 0 by default') }, [], async ({ ground }) => {
		const { project } = await call('status'), { objects, resources } = await call('scene', {}), dir = path.dirname(project.file), found = [], say = (level, text, ids) => found.push({ level, text, ...(ids ? { ids } : {}) }), cams = objects.filter((o) => o.type === 'camera'), people = objects.filter((o) => isCharacter(o) && !o.hidden), lights = objects.filter((o) => /light$/.test(o.type)), last = Math.max(0, ...objects.flatMap((o) => o.keyframes ?? []));
		if (!cams.length) say('problem', 'There is no camera'); if (!last) say('hint', 'Nothing is animated yet'); for (const r of resources ?? []) { if (r.file && !existsSync(path.join(dir, r.file))) say('problem', `The file ${r.file} is missing from the project folder`); else if (r.ready === false) say('hint', `${r.file} is still loading`); }
		const dark = []; for (const l of lights.slice(0, 60)) { const { details } = await call('get_object', { id: l.id, details: true }); if (details?.[0]?.shadows === false) dark.push(l.id); } if (dark.length) say('hint', `${dark.length} lights have no shadows and shine through walls`, dark.slice(0, 20));
		for (const p of people) { const n = p.keyframes?.length ?? 0; if (last && !n) { const parts = await Promise.all((p.parts ?? []).map((part) => call('get_object', { id: p.id, part }))); if (!parts.some((v) => v.object.keyframes.length)) say('hint', `${p.name} never moves, add breathing or looking around`, [p.id]); } if (ground !== undefined && Math.abs(p.world_position[2] - ground) > 1) say('hint', `${p.name} is ${round(p.world_position[2] - ground)} units above the ground on this frame`, [p.id]); }
		for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) { const d = sub(people[i].world_position, people[j].world_position); if (Math.hypot(d[0], d[1]) < 7 && Math.abs(d[2]) < 24) say('problem', `${people[i].name} and ${people[j].name} stand in each other on this frame`, [people[i].id, people[j].id]); }
		for (const c of cams) { const fx = objects.filter((o) => o.parent === c.id && o.type === 'camera_effect' && !o.hidden); for (const k of new Set(fx.map((o) => o.name))) { const same = fx.filter((o) => o.name === k); if (same.length > 1) say('hint', `${c.name} has the effect ${k} ${same.length} times`, same.map((o) => o.id)); } }
		return { ok: true, healthy: !found.some((f) => f.level === 'problem'), objects: objects.length, cameras: cams.length, lights: lights.length, characters: people.length, last_keyframe: last, found: found.slice(0, 60) };
	}, READ);

	tool('list_projects', 'Lists the projects in the projects folder of the app with their date and size, the newest first.', { search: str('Part of a name'), limit: num('30 by default') }, [], async ({ search = '', limit = 30 }) => {
		const root = path.join(appDir, 'Projects'), out = []; for (const e of await readdir(root, { withFileTypes: true }).catch(() => [])) { if (!e.isDirectory() || !e.name.toLowerCase().includes(search.toLowerCase())) continue; const dir = path.join(root, e.name); for (const f of (await readdir(dir)).filter((n) => n.endsWith('.miproject'))) { const s = await stat(path.join(dir, f)); out.push({ name: path.parse(f).name, path: path.join(dir, f), changed: s.mtime.toISOString(), kilobytes: Math.round(s.size / 1024) }); } }
		return { ok: true, projects: out.sort((a, b) => b.changed.localeCompare(a.changed)).slice(0, limit) };
	}, READ);

	tool('pose_library', 'Keeps poses for later, in every project: save the pose of a character on a frame under a name, use it on any character, and mirror it.', {
		action: { type: 'string', enum: ['list', 'save', 'use', 'remove'] }, name: str('Name of the pose'), id, frame: num('Frame to read from or to set a keyframe on'), mirror: bool('Swap left and right'), strength: num('1 is the full pose, 0.5 halfway from standing'), transition: str('Movement after the keyframe'),
	}, ['action'], async ({ action, name, id: who, frame, mirror = false, strength = 1, transition }) => {
		const file = path.join(store, 'poses.json'); let all = {}; try { all = JSON.parse(await readFile(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw new Error(`The saved poses in ${file} can not be read`); } const save = async () => { await mkdir(store, { recursive: true }); await writeFile(file, JSON.stringify(all, null, '\t')); };
		if (action === 'list') return { ok: true, poses: Object.keys(all) }; if (!name) throw new Error('Give the name of the pose'); if (action === 'remove') { if (!Object.hasOwn(all, name)) throw new Error(`There is no pose ${name}`); delete all[name]; await save(); return { ok: true }; } if (!who) throw new Error('Give the id of the character');
		if (action === 'save') { const pose = await keep(async () => { if (frame !== undefined) await call('timeline', { frame }); const { object } = await call('get_object', { id: who }), parts = {}; for (const part of object.parts ?? []) { const { values } = await call('get_object', { id: who, part }); parts[part] = Object.fromEntries(Object.entries(values).filter(([k]) => /^(ROT|POS|BEND_ANGLE)_[XYZ]$/.test(k))); } return parts; }); if (!Object.keys(pose).length) throw new Error('This object has no body parts'); all[name] = pose; await save(); return { ok: true, name, parts: Object.keys(pose) }; }
		if (!Object.hasOwn(all, name)) throw new Error(`There is no pose ${name}. Saved are: ${Object.keys(all).join(', ') || 'none'}`); const { object } = await call('get_object', { id: who }), rest = { ROT_X: 0, ROT_Y: 0, ROT_Z: 0, BEND_ANGLE_X: 0 }, swap = (p) => (mirror ? p.replace(/left|right/, (m) => (m === 'left' ? 'right' : 'left')) : p), used = [];
		for (const [part, v] of Object.entries(all[name])) { const to = swap(part); if (!object.parts?.includes(to)) continue; const values = Object.fromEntries(Object.entries({ ...rest, ...v }).map(([k, n]) => [k, round(n * strength * (mirror && /^(ROT_Y|ROT_Z|POS_X|BEND_ANGLE_Y|BEND_ANGLE_Z)$/.test(k) ? -1 : 1))])); if (frame === undefined) await call('update_object', { id: who, part: to, values }); else await call('set_keyframes', { id: who, part: to, keyframes: [{ frame, values, transition }] }); used.push(to); } return { ok: true, name, parts: used };
	});

	tool('make_sound', 'Makes a sound effect from nothing, free of rights, and plays it on a frame of the timeline.', {
		sound: pick(SOUNDS), frame: num('Frame to play it on. Left out, it is only saved'), seconds: num('Length'), pitch: num('1 is normal, 0.5 is deeper'), volume: num('From 0 to 1'), seed: num('Another number gives another sound'), save: str('Full path of a new wav file to save it in'), track: str('Id or name of an existing audio track'),
	}, ['sound'], async ({ sound, frame, seconds, pitch = 1, volume = 1, seed = 1, save, track }) => {
		const s = SOUNDS[sound]; if (!s) throw new Error(`sound must be one of: ${Object.keys(SOUNDS).join(', ')}`); if (frame === undefined && !save) throw new Error('Give a frame or a file to save it in'); const time = seconds ?? s.seconds; if (!(time > 0.01 && time <= 60)) throw new Error('seconds must be from 0.01 to 60'); const data = wav(synth(sound, time, clamp(pitch, 0.1, 8), seed)); if (save) { await mkdir(path.dirname(save), { recursive: true }); await writeFile(save, data, { flag: 'wx' }); } if (frame === undefined) return { ok: true, file: save };
		const folder = await mkdtemp(path.join(os.tmpdir(), 'mine-imator-')); try { const file = path.join(folder, `${sound} ${Date.now().toString(36)}.wav`); await writeFile(file, data); const { resources } = await call('import_asset', { path: file }); if (!resources?.[0]) throw new Error('The sound could not be imported'); const to = track ?? (await call('create_object', { type: 'audio', name: sound })).object.id; await call('set_keyframes', { id: to, keyframes: [{ frame, values: { SOUND_OBJ: resources[0].id, SOUND_VOLUME: volume, SOUND_PITCH: 1 } }] }); return { ok: true, track: to, sound: resources[0].id, seconds: round((data.length - 44) / 2 / RATE), ...(save ? { file: save } : {}) }; } finally { await rm(folder, { recursive: true, force: true }); }
	});
}
