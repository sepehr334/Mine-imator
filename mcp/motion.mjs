// Tools for natural movement and a shader look: smooth curves, a check for jumps and walls, and light with reflections.
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { lookRotation } from './studio.mjs';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), round = (n) => Math.round(n * 1000) / 1000;
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const soft = (v) => { v = clamp(v, 0, 1); return v * v * v * (v * (v * 6 - 15) + 10); };

// Curve through points without corners (cubic spline over the distance), read by distance, so the speed stays even
export function curve(pts) {
	const n = pts.length, T = [0]; for (let i = 1; i < n; i++) T.push(T[i - 1] + (far(pts[i], pts[i - 1]) || 1e-6));
	const M = [0, 1, 2].map((k) => {
		const b = Array(n).fill(1), c = Array(n).fill(0), a = Array(n).fill(0), d = Array(n).fill(0), m = Array(n).fill(0);
		for (let i = 1; i < n - 1; i++) { const h = T[i] - T[i - 1], g = T[i + 1] - T[i]; a[i] = h; b[i] = 2 * (h + g); c[i] = g; d[i] = 6 * ((pts[i + 1][k] - pts[i][k]) / g - (pts[i][k] - pts[i - 1][k]) / h); }
		for (let i = 1; i < n; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }
		m[n - 1] = d[n - 1] / b[n - 1]; for (let i = n - 2; i >= 0; i--) m[i] = (d[i] - c[i] * m[i + 1]) / b[i]; return m;
	});
	const raw = (t) => { let i = 1; while (i < n - 1 && t > T[i]) i++; const h = T[i] - T[i - 1], A = (T[i] - t) / h, B = 1 - A; return [0, 1, 2].map((k) => A * pts[i - 1][k] + B * pts[i][k] + ((A ** 3 - A) * M[k][i - 1] + (B ** 3 - B) * M[k][i]) * h * h / 6); };
	const S = [[0, 0]]; let p = raw(0), L = 0; for (let j = 1; j <= 1000; j++) { const t = T[n - 1] * j / 1000, q = raw(t); L += far(p, q); S.push([L, t]); p = q; }
	return { length: L, at: (s) => { s = clamp(s, 0, L); let a = 0, b = 1000; while (b - a > 1) { const m = (a + b) >> 1; if (S[m][0] <= s) a = m; else b = m; } const u = (s - S[a][0]) / (S[b][0] - S[a][0] || 1); return raw(S[a][1] + (S[b][1] - S[a][1]) * u); } };
}

// ---------- Blocks of a .schem file ----------
function readNbt(b) {
	let p = 0; const str = () => { const n = b.readUInt16BE(p); p += 2 + n; return b.toString('utf8', p - n, p); };
	const val = (t) => {
		switch (t) {
			case 1: return b.readInt8(p++); case 2: p += 2; return b.readInt16BE(p - 2); case 3: p += 4; return b.readInt32BE(p - 4); case 4: p += 8; return Number(b.readBigInt64BE(p - 8));
			case 5: p += 4; return b.readFloatBE(p - 4); case 6: p += 8; return b.readDoubleBE(p - 8); case 7: { const n = b.readInt32BE(p); p += 4 + n; return b.subarray(p - n, p); } case 8: return str();
			case 9: { const k = b[p++], n = b.readInt32BE(p), l = []; p += 4; for (let i = 0; i < n; i++) l.push(val(k)); return l; }
			case 10: { const o = {}; for (let k; (k = b[p++]);) { const name = str(); o[name] = val(k); } return o; }
			case 11: case 12: { const n = b.readInt32BE(p); p += 4 + n * (t === 11 ? 4 : 8); return null; } default: throw new Error('unreadable file');
		}
	};
	const t = b[p++]; const name = str(); const root = val(t); return name === '' && root.Schematic ? root.Schematic : root;
}
const THIN = /:(air|cave_air|void_air|water|lava|cobweb|vine|light|snow|[a-z_]*(carpet|sapling|flower|torch|fern|tulip|rod|button|rail|lantern|candle|grass|bush|roots|sign|banner|pressure_plate))(\[|$)/;
async function readSchem(file) {
	const raw = await readFile(file), s = readNbt(raw[0] === 0x1f ? gunzipSync(raw) : raw), box = s.Blocks ?? {}, palette = s.Palette ?? box.Palette, data = s.BlockData ?? box.Data;
	if (!palette || !data) throw new Error('Only .schem files can be checked for walls');
	const names = []; for (const [k, v] of Object.entries(palette)) names[v] = THIN.test(k) && !/grass_block/.test(k) ? null : k.replace('minecraft:', '').replace(/\[.*/, '');
	const W = s.Width & 65535, H = s.Height & 65535, L = s.Length & 65535, ids = new Uint16Array(W * H * L); let o = 0;
	for (let i = 0; i < ids.length; i++) { let v = 0, sh = 0, c; do { c = data[o++]; v |= (c & 127) << sh; sh += 7; } while (c & 128); ids[i] = v; }
	return (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= L ? null : names[ids[(y * L + z) * W + x]]) ?? null;
}

// Tells for every .schem scenery which block is at a place in the world
export async function sceneryWalls(call, scene, dir, notes) {
	const walls = [];
	for (const o of scene.objects.filter((v) => v.type === 'scenery' && !v.hidden)) {
		const files = (scene.resources ?? []).map((r) => r.file).filter((f) => /\.schem$/i.test(f ?? '')), file = files.find((f) => path.parse(f).name === o.name) ?? files.find((f) => path.parse(f).name.replace(/ [a-z0-9]{8}$/, '') === o.name) ?? (files.length === 1 ? files[0] : undefined);
		if (!file) { notes.push(`${o.name} could not be checked, only .schem sceneries with the name of their file can`); continue; }
		const block = await readSchem(path.join(dir, file)), raw = gunzipSync(await readFile(path.join(dir, file))), s = readNbt(raw), { parent_matrix: m, object: v } = await call('get_object', { id: o.id });
		const turn = (-(v.rotation[2]) * Math.PI) / 180, [cx, cy] = [Math.cos(turn), Math.sin(turn)]; if (v.rotation[0] || v.rotation[1] || m[0] !== 1) { notes.push(`${o.name} is tilted or attached, so it was not checked`); continue; }
		walls.push({ name: o.name, at: (p) => { const q = [0, 1, 2].map((i) => p[i] - v.world_position[i]), x = (q[0] * cx + q[1] * cy) / v.scale[0], y = (-q[0] * cy + q[1] * cx) / v.scale[1]; return block(Math.floor((s.Width & 65535) / 2 - y / 16), Math.floor(q[2] / v.scale[2] / 16), Math.floor(x / 16 + (s.Length & 65535) / 2)); } });
	}
	return walls;
}

// Settings of the realistic renderer that make the difference with the standard one
export const SHADER_RENDER = {
	samples: 32, indirect: true, indirect_strength: 2, indirect_bounces: 2, indirect_precision: 0.5, reflections: true, reflections_precision: 0.6, water_reflections: true, water_roughness: 0.06, water_wave_strength: 0.25,
	ssao: true, shadows: true, shadows_transparent: true, shadows_sun_buffer_size: 4096, shadows_blur_size: 1.4, subsurface_samples: 12, subsurface_backlight_strength: 2, block_subsurface: 6, block_emissive: 2.5, glow: true, glow_radius: 0.9, glow_intensity: 0.7,
};
const SKIES = {
	golden: { env: { ENV_SKY_TIME: 62, ENV_SUNLIGHT_STRENGTH: 7.5, ENV_SUNLIGHT_COLOR: '#FFB469', ENV_AMBIENT_COLOR: '#7C8CC0', ENV_SKY_COLOR: '#6E97DC', ENV_FOG_COLOR: '#E8BE92' }, exposure: 1.4, text: 'Low warm sun with long shadows' },
	day: { env: { ENV_SKY_TIME: 35, ENV_SUNLIGHT_STRENGTH: 7, ENV_SUNLIGHT_COLOR: '#FFE9C8', ENV_AMBIENT_COLOR: '#8FA6D8', ENV_SKY_COLOR: '#5E93E6', ENV_FOG_COLOR: '#BBD3F2' }, exposure: 1.2, text: 'Clear and bright' },
	sunset: { env: { ENV_SKY_TIME: 74, ENV_SUNLIGHT_STRENGTH: 9, ENV_SUNLIGHT_COLOR: '#FF9550', ENV_AMBIENT_COLOR: '#6F74B4', ENV_SKY_COLOR: '#6C7FC8', ENV_FOG_COLOR: '#E89A78' }, exposure: 1.6, text: 'Red light and very long shadows' },
};

export function registerMotion({ tool, call, str, num, bool, vec, id }) {
	const pick = (o) => ({ type: 'string', enum: Object.keys(o), description: Object.entries(o).map(([k, v]) => `${k}: ${v.text}`).join('. ') });
	const status = async () => (await call('status')).project;
	const point = { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }], description: 'Id or name of an object, or a point [x, y, z], to keep looking at' };

	tool('smooth_move', 'Moves an object or camera along a curve through points with even speed, without corners or sudden changes of speed. Use this for flying, driving and camera moves instead of separate keyframes. Check the result with check_motion.', {
		id, points: { type: 'array', minItems: 2, items: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, description: 'Places to pass through' }, start: num('First frame'), end: num('Last frame'),
		ease_in: num('Share of the time used to speed up, 0 to 0.5. 0.2 by default, 0 starts at full speed'), ease_out: num('Share of the time used to slow down, 0.2 by default'),
		face: bool('Turn toward the direction of travel, for animals and vehicles'), bank: num('Lean into turns: 1 is normal for flying, 0 by default'), look_at: point, step: num('Frames between keyframes, 2 by default'),
	}, ['id', 'points', 'start', 'end'], async ({ id: who, points, start, end, ease_in: a = 0.2, ease_out: b = 0.2, face = false, bank = 0, look_at: look, step = 2 }) => {
		if (end <= start) throw new Error('end must be after start');
		const c = curve(points), n = Math.round(end - start), { tempo, frame } = await status(), speed = (u) => (a ? soft(u / a) : 1) * (b ? soft((1 - u) / b) : 1);
		const s = [0]; for (let i = 1; i <= n; i++) s.push(s[i - 1] + speed((i - 0.5) / n)); const pos = s.map((v) => c.at(v / s[n] * c.length));
		const e = c.length / 60, dir = s.map((v) => { const d = v / s[n] * c.length, p = c.at(d - e), q = c.at(d + e); return q.map((w, i) => w - p[i]); }), yaw = []; for (const d of dir) { const y = Math.atan2(d[0], d[1]) * 180 / Math.PI, l = yaw.at(-1); yaw.push(l === undefined ? y : y + 360 * Math.round((l - y) / 360)); }
		const keyframes = []; let last;
		try {
			for (let i = 0; i <= n; i = i === n ? n + 1 : Math.min(n, i + Math.max(1, Math.round(step)))) {
				const values = { POS_X: round(pos[i][0]), POS_Y: round(pos[i][1]), POS_Z: round(pos[i][2]) };
				if (look) { let to = look; if (typeof look === 'string') { await call('timeline', { frame: start + i }); const { object } = await call('get_object', { id: look }); to = object.world_position ?? object.position; } const r = lookRotation(pos[i], to); last = r[2] = last === undefined ? r[2] : r[2] + 360 * Math.round((last - r[2]) / 360); Object.assign(values, { ROT_X: r[0], ROT_Y: r[1], ROT_Z: r[2] }); }
				else if (face) { const w = Math.min(i, n - i, 8) || 1, rate = (yaw[Math.min(n, i + w)] - yaw[Math.max(0, i - w)]) / (Math.min(n, i + w) - Math.max(0, i - w)) * tempo; Object.assign(values, { ROT_X: round(-Math.atan2(dir[i][2], Math.hypot(dir[i][0], dir[i][1])) * 180 / Math.PI * 0.55), ROT_Y: round(clamp(-rate * 1.1 * bank, -40, 40)), ROT_Z: round(yaw[i]) }); }
				keyframes.push({ frame: start + i, values, transition: 'linear' });
			}
		} finally { if (look) await call('timeline', { frame }); }
		for (let i = 0; i < keyframes.length; i += 150) await call('set_keyframes', { id: who, keyframes: keyframes.slice(i, i + 150) });
		return { ok: true, keyframes: keyframes.length, length: round(c.length), average_speed: round(c.length / n * tempo) };
	});

	tool('check_motion', 'Looks for what makes an animation look wrong: an object, body part or camera that goes through blocks of an imported .schem scenery, and sudden changes of speed or direction. Use it after animating and before a long render. Cuts of a camera are left out when they are given.', {
		id, parts: { type: 'array', maxItems: 12, items: { type: 'string' }, description: 'Body parts to check as well, such as the outer wings, the head and the tail' }, start: num('First frame'), end: num('Last frame'), step: num('Check every so many frames, 2 by default'),
		margin: num('Free space that is needed around each point in units, 4 by default'), cuts: { type: 'array', items: { type: 'number' }, description: 'Frames where the camera cuts to another place' },
	}, ['id', 'start', 'end'], async ({ id: who, parts = [], start, end, step = 2, margin = 4, cuts = [] }) => {
		const project = await status(), dir = path.dirname(project.file), scene = await call('scene', {}), notes = [], walls = [];
		if ((end - start) / step * (parts.length + 1) > 2400) throw new Error('Too much for one check. Use a larger step, fewer parts or a shorter piece');
		walls.push(...(await sceneryWalls(call, scene, dir, notes)).map((w) => w.at));
		const hits = {}, tracks = new Map([undefined, ...parts].map((p) => [p, []])), dirs = margin ? [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]] : [[0, 0, 0]];
		try {
			for (let f = start; f <= end; f += step) { await call('timeline', { frame: f }); for (const [part, list] of tracks) { const { object } = await call('get_object', { id: who, part }), p = object.world_position; list.push([f, p]); for (const w of walls) for (const d of dirs) { const b = w(p.map((v, i) => v + d[i] * margin)); if (b) { const k = part ?? 'object'; (hits[k] ??= { frames: [], blocks: new Set() }).blocks.add(b); if (hits[k].frames.at(-1) !== f) hits[k].frames.push(f); } } } }
		} finally { await call('timeline', { frame: project.frame }); }
		const list = tracks.get(undefined), fps = project.tempo / step, v = list.slice(1).map(([f, p], i) => p.map((c, k) => (c - list[i][1][k]) * fps)), sp = v.map((c) => Math.hypot(...c)), top = Math.max(...sp, 1e-6), jumps = [];
		for (let i = 1; i < v.length; i++) { const d = far(v[i], v[i - 1]), f = list[i][0]; if (d > Math.max(top * 0.25, 12) && !cuts.some((c) => Math.abs(c - f) <= step)) jumps.push({ frame: f, speed_before: round(sp[i - 1]), speed_after: round(sp[i]) }); }
		return { ok: true, smooth: !jumps.length, free: !Object.keys(hits).length, checked_sceneries: walls.length, top_speed: round(top), speed_jumps: jumps.slice(0, 20), in_blocks: Object.fromEntries(Object.entries(hits).map(([k, h]) => [k, { first: h.frames[0], last: h.frames.at(-1), frames: h.frames.length, blocks: [...h.blocks].slice(0, 6) }])), ...(notes.length ? { notes } : {}) };
	});

	tool('shader_look', 'Makes the scene look like Minecraft with shaders: a low sun with long soft shadows, light that bounces, reflections on water and wet blocks, leaves and skin that let light through, and haze. Render with renderer "realistic" to see it, the standard renderer leaves most of it out.', {
		sky: pick(SKIES), sun_direction: num('Turns the sun, in degrees. Sun from behind or from the side of the subject looks best'), wetness: num('How much blocks of sceneries reflect, 0 is dry and 1 is a mirror. 0.45 by default'), samples: num('Quality, 32 by default. 64 for the final picture'),
	}, [], async ({ sky = 'golden', sun_direction: dir, wetness = 0.45, samples = 32 }) => {
		if (!SKIES[sky]) throw new Error(`sky must be one of: ${Object.keys(SKIES).join(', ')}`);
		const { env, exposure } = SKIES[sky];
		await call('environment', { values: { ...env, ENV_SUNLIGHT_SPECULAR_STRENGTH: 0.45, ENV_SKY_SUN_SCALE: 1.6, ENV_FOG_SHOW: true, ENV_FOG_CUSTOM_COLOR: true, ENV_FOG_DISTANCE: 11000, ENV_FOG_SIZE: 10400, ...(dir === undefined ? {} : { ENV_SKY_ROTATION: dir }) } });
		await call('set_options', { target: 'render', renderer: 'realistic', options: { ...SHADER_RENDER, samples, tonemapper: 'agx_punchy', exposure } });
		const { objects } = await call('scene', {}), places = objects.filter((o) => o.type === 'scenery'); for (const o of places) await call('update_object', { id: o.id, values: { ROUGHNESS: round(1 - clamp(wetness, 0, 1)) } });
		return { ok: true, sky, sceneries: places.length, tip: 'Render with renderer "realistic". Use subsurface on characters.' };
	});
}
