// Blockbench models with their textures, groups and animations.
import path from 'node:path';
import os from 'node:os';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { readPng, writePng } from './pictures.mjs';

// ---------- Matrices (columns are the axes) ----------
const D = Math.PI / 180;
const mulM = (a, b) => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
const tr = (a) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[j][i]));
const mv = (a, v) => a.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
function euler([x, y, z]) { // Blockbench: X first, then Y, then Z
	const [a, b, c] = [x * D, y * D, z * D], X = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
	const Y = [[Math.cos(b), 0, Math.sin(b)], [0, 1, 0], [-Math.sin(b), 0, Math.cos(b)]], Z = [[Math.cos(c), -Math.sin(c), 0], [Math.sin(c), Math.cos(c), 0], [0, 0, 1]];
	return mulM(Z, mulM(Y, X));
}
const P = [[-1, 0, 0], [0, 0, -1], [0, 1, 0]]; // Blockbench to the app, turned half around
const toApp = (m) => mulM(P, mulM(m, tr(P)));
function angles(m) {
	return [Math.asin(Math.max(-1, Math.min(1, -m[2][1]))) / D, Math.atan2(m[2][0], m[2][2]) / D, Math.atan2(m[0][1], m[1][1]) / D];
}
const r4 = (n) => Math.round(n * 1e4) / 1e4 + 0;
const fileV = ([x, y, z]) => [r4(-x), r4(y), r4(-z)]; // Blockbench position in the file
const fileR = (rot) => { const [x, y, z] = angles(toApp(euler(rot))); return [r4(x), r4(z), r4(y)]; };

// ---------- Textures ----------
class Atlas {
	constructor(size, k) { this.s = size; this.k = k; this.x = 1; this.y = 1; this.rowH = 0; this.img = { width: size * k, height: size * k, data: Buffer.alloc((size * k) ** 2 * 4) }; }
	place(w, h) { w = Math.ceil(w) + 1; h = Math.ceil(h) + 1; if (this.x + w > this.s) { this.x = 1; this.y += this.rowH; this.rowH = 0; } if (this.x + w > this.s || this.y + h > this.s) throw new Error('atlas too small'); const p = [this.x, this.y]; this.x += w; this.rowH = Math.max(this.rowH, h); return p; }
	blit(x, y, w, h, tex, uv, tint, turn) { // Copies a face
		if (!tex || w <= 0 || h <= 0) return; const k = this.k, x0 = Math.round(x * k), x1 = Math.max(x0 + 1, Math.round((x + w) * k)), y0 = Math.round(y * k), y1 = Math.max(y0 + 1, Math.round((y + h) * k));
		for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
			let u = (px + 0.5 - x0) / (x1 - x0), v = (py + 0.5 - y0) / (y1 - y0);
			if (turn === 180) { u = 1 - u; v = 1 - v; } else if (turn === 90) [u, v] = [v, 1 - u]; else if (turn === 270) [u, v] = [1 - v, u];
			const sx = Math.min(tex.w - 1, Math.max(0, Math.floor((uv[0] + (uv[2] - uv[0]) * u) * tex.sx))), sy = Math.min(tex.h - 1, Math.max(0, Math.floor((uv[1] + (uv[3] - uv[1]) * v) * tex.sy)));
			const s = (sy * tex.w + sx) * 4, o = (py * this.img.width + px) * 4;
			for (let c = 0; c < 3; c++) this.img.data[o + c] = tint ? tex.data[s + c] * tint[c] / 255 : tex.data[s + c];
			this.img.data[o + 3] = tex.data[s + 3];
		}
	}
}

// One cube in Blockbench coordinates to a shape of a part with the given origin
function shape(e, origin, atlas, texOf) {
	const from = [0, 1, 2].map((i) => Math.min(e.from[i], e.to[i])), to = [0, 1, 2].map((i) => Math.max(e.from[i], e.to[i]));
	const flip = [0, 1, 2].filter((i) => e.to[i] < e.from[i]).length % 2 === 1;
	const [w, h, d] = [0, 1, 2].map((i) => to[i] - from[i]);
	const [ax, ay] = atlas.place(2 * (w + d), d + h), ux = ax + d, uy = ay + d;
	const f = e.faces, put = (face, x, y, fw, fh, turn = 0) => { const q = f[face]; if (!q || q.texture === null || q.texture === undefined) return; const t = texOf(q); atlas.blit(x, y, fw, fh, t.tex, q.uv, t.tint, (turn + (q.rotation ?? 0)) % 360); };
	put('north', ux, uy, w, h); put('west', ux + w, uy, d, h); put('south', ux + w + d, uy, w, h); put('east', ux - d, uy, d, h); // Turned half around
	put('up', ux, uy - d, w, d, 180); put('down', ux + w, uy - d, w, d, 180);
	const piv = e.rotation?.some?.((v) => v) ? e.origin : [0, 1, 2].map((i) => (from[i] + to[i]) / 2), a = fileV(from.map((v, i) => v - piv[i])), b = fileV(to.map((v, i) => v - piv[i]));
	const s = { type: 'block', from: [0, 1, 2].map((i) => Math.min(a[i], b[i])), to: [0, 1, 2].map((i) => Math.max(a[i], b[i])), uv: [ux, uy], position: fileV(piv.map((v, i) => v - origin[i])) };
	if (e.rotation?.some?.((v) => v)) s.rotation = fileR(e.rotation); if (e.inflate) s.inflate = e.inflate; if (flip) s.invert = true; if (e.glow) s.color_brightness = e.glow;
	return s;
}

// Turns a .bbmodel file into a .mimodel with one texture in a folder. Returns the bones and animations
export async function convertBb(file, folder) {
	const j = JSON.parse(await readFile(file, 'utf8')), name = path.parse(file).name, res = j.resolution ?? { width: 16, height: 16 };
	if (!Array.isArray(j.elements) || !Array.isArray(j.outliner)) throw new Error('This is not a Blockbench model');
	const texs = (j.textures ?? []).map((t) => { if (!t.source?.includes('base64,')) return undefined; const i = readPng(Buffer.from(t.source.split(',')[1], 'base64')); return { w: i.width, h: i.height, data: i.data, sx: i.width / (t.uv_width || res.width), sy: i.height / (t.uv_height || res.height) }; });
	const usable = j.elements.filter((e) => (e.type ?? 'cube') === 'cube' && e.from && e.to && e.faces), skipped = j.elements.filter((e) => e.type && !['cube', 'locator', 'null_object'].includes(e.type)).length;
	const cubes = new Map(usable.map((e) => [e.uuid, e])), groups = new Map((j.groups ?? []).map((g) => [g.uuid, g])), zoom = Math.min(8, Math.max(1, Math.ceil(Math.max(1, ...texs.filter(Boolean).flatMap((t) => [t.sx, t.sy])))));
	for (let size = 64; ; size *= 2) {
		if (size > 4096) throw new Error('This model is too large');
		const atlas = new Atlas(size, Math.min(zoom, Math.floor(4096 / size))), bones = {}, used = new Set();
		const unique = (n) => { let r = n, i = 2; while (used.has(r)) r = `${n} ${i++}`; used.add(r); return r; };
		const shapes = (list, origin) => list.filter((c) => typeof c === 'string').map((c) => cubes.get(c)).filter(Boolean).map((e) => shape(e, origin, atlas, (q) => ({ tex: texs[q.texture] })));
		const merge = (n) => ({ ...groups.get(n.uuid), ...n });
		const part = (node, parent) => {
			const g = merge(node), origin = g.origin ?? [0, 0, 0], rest = g.rotation ?? [0, 0, 0], label = unique(g.name ?? 'part'); bones[g.uuid] = { part: label, name: g.name, rest };
			const p = { name: label, position: fileV(origin.map((v, i) => v - parent[i])) }; if (rest.some((v) => v)) p.rotation = fileR(rest);
			const own = shapes(g.children ?? [], origin); if (own.length) p.shapes = own;
			const parts = (g.children ?? []).filter((c) => typeof c !== 'string').map((c) => part(c, origin)); if (parts.length) p.parts = parts; return p;
		};
		try {
			const parts = j.outliner.filter((n) => typeof n !== 'string').map((n) => part(n, [0, 0, 0])), loose = shapes(j.outliner, [0, 0, 0]); if (loose.length) parts.unshift({ name: unique('model'), position: [0, 0, 0], shapes: loose });
			if (!parts.length) throw new Error('This model has no cubes');
			const out = path.join(folder, name); await writeFile(`${out}.mimodel`, JSON.stringify({ name, texture: `${name}.png`, texture_size: [size, size], parts }, null, '\t')); await writeFile(`${out}.png`, writePng(atlas.img));
			const val = (v) => Number(v) || 0, anims = {};
			for (const a of j.animations ?? []) {
				const tracks = {};
				for (const [key, an] of Object.entries(a.animators ?? {})) {
					const bone = bones[key] ? key : Object.keys(bones).find((u) => bones[u].name === an.name); if (!bone) continue; const ch = {};
					for (const q of an.keyframes ?? []) if (q.data_points?.[0]) (ch[q.channel] ??= []).push({ t: q.time, v: ['x', 'y', 'z'].map((c) => val(q.data_points[0][c])), i: q.interpolation });
					for (const l of Object.values(ch)) l.sort((x, y) => x.t - y.t); tracks[bone] = ch;
				}
				anims[a.name] = { length: a.length || Math.max(0, ...Object.values(tracks).flatMap((c) => Object.values(c).flat().map((q) => q.t))), loop: a.loop === 'loop' || a.loop === true, tracks };
			}
			return { file: `${out}.mimodel`, name, bones, anims, skipped };
		} catch (err) { if (err.message !== 'atlas too small') throw err; }
	}
}

function sample(list, t, rest = [0, 0, 0]) {
	if (!list?.length) return rest; if (t <= list[0].t) return list[0].v; const n = list.findIndex((q) => q.t > t); if (n < 0) return list.at(-1).v;
	const a = list[n - 1], b = list[n], u = (t - a.t) / (b.t - a.t); if (a.i === 'step') return a.v;
	if (a.i !== 'catmullrom' && b.i !== 'catmullrom') return a.v.map((v, i) => v + (b.v[i] - v) * u);
	const z = (list[n - 2] ?? a).v, c = (list[n + 1] ?? b).v;
	return a.v.map((v, i) => 0.5 * (2 * v + (b.v[i] - z[i]) * u + (2 * z[i] - 5 * v + 4 * b.v[i] - c[i]) * u * u + (3 * v - z[i] - 3 * b.v[i] + c[i]) * u * u * u));
}
// Values of every bone of an animation at a time in seconds. Newer files have X and Y turned the other way
function pose(model, anim, t) {
	const out = {};
	for (const [bone, ch] of Object.entries(model.anims[anim].tracks)) {
		const { rest, part } = model.bones[bone], r = sample(ch.rotation, t), p = sample(ch.position, t), s = sample(ch.scale, t, [1, 1, 1]);
		const R0 = toApp(euler(rest)), R = toApp(euler([rest[0] - r[0], rest[1] - r[1], rest[2] + r[2]])), V = angles(mulM(tr(R0), R)), q = mv(tr(R0), mv(P, [-p[0], p[1], p[2]]));
		out[part] = { ...(ch.rotation ? { ROT_X: r4(V[0]), ROT_Y: r4(V[1]), ROT_Z: r4(V[2]) } : {}), ...(ch.position ? { POS_X: r4(q[0]), POS_Y: r4(q[1]), POS_Z: r4(q[2]) } : {}), ...(ch.scale ? { SCA_X: r4(Math.max(s[0], 0.001)), SCA_Y: r4(Math.max(s[2], 0.001)), SCA_Z: r4(Math.max(s[1], 0.001)) } : {}) };
	}
	return out;
}

export function registerModel({ tool, call, str, num, bool, id }) {
	const point = { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, known = new Map();
	const play = async (who, model, anim, { start = 0, speed = 1, loops, end }) => {
		const a = model.anims[anim]; if (!a) throw new Error(`There is no animation ${anim}. This model has: ${Object.keys(model.anims).join(', ') || 'none'}`);
		const { project } = await call('status'), fps = project.tempo ?? 24, one = Math.max(1, Math.round((a.length / speed) * fps)), times = loops ?? (end !== undefined && a.loop ? Math.ceil((end - start) / one) : 1), last = Math.min(end ?? Infinity, start + one * times), { object } = await call('get_object', { id: who }), parts = new Set((object.parts ?? []).map((p) => (typeof p === 'string' ? p : p.name ?? p.part)));
		const step = Math.max(1, Math.round(fps / 24)), keys = {}, seen = {};
		for (let f = start; f <= last; f = f === last ? last + 1 : Math.min(last, f + step)) { const into = ((f - start) / one) * a.length, t = f === last && times * one <= last - start ? a.length : into % (a.length || 1); for (const [part, values] of Object.entries(pose(model, anim, t))) { if (parts.size && !parts.has(part)) continue; for (const k of ['ROT_X', 'ROT_Y', 'ROT_Z']) if (values[k] !== undefined) { const b = seen[part + k]; values[k] = r4(b === undefined ? values[k] : values[k] + 360 * Math.round((b - values[k]) / 360)); seen[part + k] = values[k]; } (keys[part] ??= []).push({ frame: f, values, transition: 'linear' }); } }
		for (const [part, list] of Object.entries(keys)) { const kept = list.filter((k, i) => !i || i === list.length - 1 || JSON.stringify(k.values) !== JSON.stringify(list[i - 1].values) || JSON.stringify(k.values) !== JSON.stringify(list[i + 1].values)); for (let i = 0; i < kept.length; i += 300) await call('set_keyframes', { id: who, part, keyframes: kept.slice(i, i + 300) }); }
		return { first: start, last, parts: Object.keys(keys).length };
	};
	tool('import_blockbench', 'Brings a Blockbench model (.bbmodel) into the project with its textures, groups and animations. The model faces +Y like a character, and every group can be animated as a body part. Meshes are left out, only cubes are used.', {
		path: str('Full path of the .bbmodel file'), position: point, rotation: point, scale: { anyOf: [{ type: 'number' }, point] }, name: str('Name'), parent: str('Id or name of the object to attach it to'), animation: str('Animation of the model to play'), start: num('First frame of the animation'), end: num('Repeat until this frame'), loops: num('Number of repeats'), speed: num('1 is normal'),
	}, ['path'], async ({ path: file, position, rotation, scale, name, parent, animation, ...when }) => {
		const folder = await mkdtemp(path.join(os.tmpdir(), 'mine-imator-'));
		try {
			const model = await convertBb(file, folder), { resources, objects } = await call('import_asset', { path: model.file }), res = resources?.find((r) => r.type === 'model') ?? resources?.[0]; if (!res) throw new Error('The model could not be imported');
			for (const o of objects ?? []) await call('remove_object', { id: o.id }); // The app places it in the middle itself
			const { object } = await call('create_object', { type: 'model', asset: res.id, name: name ?? model.name, position, rotation, parent, ...(scale ? { scale: Array.isArray(scale) ? scale : [scale, scale, scale] } : {}) }); known.set(object.id, model);
			return { ok: true, object: { id: object.id, name: object.name }, resource: res.id, parts: Object.values(model.bones).map((b) => b.part), animations: Object.entries(model.anims).map(([n, a]) => ({ name: n, seconds: a.length, loop: a.loop })), ...(model.skipped ? { skipped_meshes: model.skipped } : {}), ...(animation ? { played: await play(object.id, model, animation, when) } : {}) };
		} finally { await rm(folder, { recursive: true, force: true }); }
	});
	tool('play_blockbench', 'Plays an animation of a Blockbench model on an object that was made from it.', { id, path: str('The .bbmodel file, when the model was imported in an earlier session'), animation: str('Name of the animation'), start: num('First frame'), end: num('Repeat until this frame'), loops: num('Number of repeats'), speed: num('1 is normal') }, ['id', 'animation', 'start'], async ({ id: who, path: file, animation, ...when }) => {
		const { object } = await call('get_object', { id: who }); let model = known.get(object.id);
		if (!model) { if (!file) throw new Error('Give the path of the .bbmodel file'); const folder = await mkdtemp(path.join(os.tmpdir(), 'mine-imator-')); try { model = await convertBb(file, folder); known.set(object.id, model); } finally { await rm(folder, { recursive: true, force: true }); } }
		return { ok: true, ...(await play(object.id, model, animation, when)) };
	});
}