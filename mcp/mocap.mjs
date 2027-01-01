// Motion capture: reads .bvh files and moves a Minecraft character with them.
import { readFile } from 'node:fs/promises';
import { anglesOf } from './contact.mjs';

const round = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D = Math.PI / 180;
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, n) => a.map((v) => v * n), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), len = (a) => Math.hypot(...a), unit = (a) => mul(a, 1 / (len(a) || 1)), mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const flat = (v, n) => sub(v, mul(n, dot(v, n)));

// Matrices are three rows, used as row times column
const turn = (axis, a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return axis === 'X' ? [[1, 0, 0], [0, c, -s], [0, s, c]] : axis === 'Y' ? [[c, 0, s], [0, 1, 0], [-s, 0, c]] : [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
const times = (a, b) => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])), apply = (m, v) => m.map((r) => dot(r, v));

export function readBvh(text) {
	const w = text.split(/\s+/).filter(Boolean), joints = []; let i = 0, channels = 0;
	const expect = (t) => { if (w[i++]?.toUpperCase() !== t) throw new Error('This is not a readable .bvh file'); }; expect('HIERARCHY');
	const joint = (parent) => {
		const kind = w[i++].toUpperCase(); let name = w[i++]; if (kind === 'END') name = `${joints[parent].name}_end`; const j = { name, parent, offset: [0, 0, 0], channels: [] }, me = joints.push(j) - 1; while (w[i] !== '{') { j.name += `_${w[i++]}`; if (i >= w.length) throw new Error('This .bvh file ends too early'); } i++;
		while (w[i] !== '}') { const t = w[i]?.toUpperCase(); if (t === 'OFFSET') { j.offset = [1, 2, 3].map((k) => Number(w[i + k])); i += 4; } else if (t === 'CHANNELS') { const n = Number(w[i + 1]); j.channels = w.slice(i + 2, i + 2 + n).map((c) => [c[0].toUpperCase(), /position/i.test(c), channels++]); i += 2 + n; } else if (t === 'JOINT' || t === 'END') joint(me); else throw new Error('This .bvh file has an unknown part'); } i++;
	};
	joint(-1); while (i < w.length && w[i].toUpperCase() !== 'MOTION') i++; expect('MOTION'); expect('FRAMES:'); const count = Number(w[i++]); i += 2; const time = Number(w[i++]), data = Float64Array.from(w.slice(i, i + count * channels), Number);
	if (!channels || !(time > 0) || data.length < channels) throw new Error('This .bvh file has no movement'); return { joints, time, channels, count: Math.floor(data.length / channels), data };
}
// Places of all joints on a frame
function places(b, frame) {
	const m = [], p = []; for (const [k, j] of b.joints.entries()) { let r = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], o = [...j.offset], moved = false; for (const [axis, pos, c] of j.channels) { const v = frame < 0 ? 0 : b.data[frame * b.channels + c]; if (pos) { if (frame >= 0) { if (!moved && j.parent < 0) { o = [0, 0, 0]; moved = true; } o['XYZ'.indexOf(axis)] = moved ? v : v; } } else r = times(r, turn(axis, v)); } if (j.parent < 0) { m[k] = r; p[k] = o; } else { m[k] = times(m[j.parent], r); p[k] = add(p[j.parent], apply(m[j.parent], o)); } } return p;
}

const SIDE = { left: /(^|[^a-z])l(eft)?([^a-z]|$)|left|^l(?=[A-Z])|:l(?=[A-Z])/, right: /(^|[^a-z])r(ight)?([^a-z]|$)|right|^r(?=[A-Z])|:r(?=[A-Z])/ };
const KINDS = { upper_arm: [/upper_?arm/i, /shldr|shoulder(?!.*(blade|_end))/i, /(^|[^e])arm$/i], fore_arm: [/fore_?arm|lower_?arm/i, /elbow/i], hand: [/hand$/i, /wrist/i], thigh: [/up_?leg|upper_?leg|thigh/i, /(^|[^a-z])hip$|hip$/i], shin: [/(low|lower)_?leg|shin|calf/i, /knee/i, /(^|[^p])leg$/i], foot: [/foot$/i, /ankle/i] };
const MIDDLE = { neck: [/neck(?!.*_end)/i, /neck/i], head: [/head$/i, /head/i], chest: [/chest|upper_?spine|spine_?[23]$/i, /thorax|spine_?1$/i, /spine|torso|abdomen/i] };
// Joints of the character, by name or by the words in them
function match(b, names = {}) {
	const find = (list, ok = () => true) => { for (const re of list) { const k = b.joints.findIndex((j) => re.test(j.name.replace(/^.*:/, '')) && ok(j.name)); if (k >= 0) return k; } return -1; }, out = { hips: 0 };
	for (const s of ['left', 'right']) for (const [k, list] of Object.entries(KINDS)) out[`${s}_${k}`] = find(list, (n) => { const t = n.replace(/^.*:/, ''), spaced = t.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); return (SIDE[s].test(t) || SIDE[s].test(spaced)) && !SIDE[s === 'left' ? 'right' : 'left'].test(spaced); });
	for (const [k, list] of Object.entries(MIDDLE)) out[k] = find(list);
	for (const [k, n] of Object.entries(names)) { const at = b.joints.findIndex((j) => j.name === n); if (at < 0) throw new Error(`There is no joint ${n}`); out[k] = at; }
	if (out.head < 0 && out.neck >= 0) out.head = b.joints.findIndex((j) => j.parent === out.neck); const missing = ['left_upper_arm', 'left_fore_arm', 'left_hand', 'right_upper_arm', 'right_fore_arm', 'right_hand', 'left_thigh', 'left_shin', 'left_foot', 'right_thigh', 'right_shin', 'right_foot'].filter((k) => out[k] < 0);
	if (missing.length) throw new Error(`These joints were not recognized: ${missing.join(', ')}. Give them with joints, this file has: ${b.joints.map((j) => j.name).filter((n) => !n.endsWith('_end')).join(', ')}`); return out;
}

export function registerMocap({ tool, call, str, num, bool, id }) {
	tool('import_motion', 'Moves a character with motion capture from a .bvh file, such as those of Mixamo, Rokoko, CMU or a video tracker. The size of the person, the speed of the timeline and the way a Minecraft character bends are taken into account. Free .bvh files are found on many sites.', {
		id, path: str('Full path of the .bvh file'), start: num('First frame of the timeline'), from: num('First second of the recording to use'), to: num('Last second of the recording to use'), speed: num('1 is normal'), travel: bool('Let the character move through the scene, true by default. false keeps it on its place'), direction: num('Turns the whole movement, in degrees'), up: { type: 'string', enum: ['y', 'z'], description: 'Axis that points up in the file. Found by itself' }, smooth: num('Frames to smooth over, 1 by default. 0 is the raw recording'), step: num('Frames between keyframes, 2 by default'), ground: num('Height of the ground, the height of the character by default'),
		joints: { type: 'object', additionalProperties: { type: 'string' }, description: 'Names of joints that are not recognized, such as {"left_hand": "LHand01"}. Keys: left_ or right_ with upper_arm, fore_arm, hand, thigh, shin, foot, and neck, head, chest' },
	}, ['id', 'path', 'start'], async ({ id: who, path: file, start, from = 0, to, speed = 1, travel = true, direction = 0, up, smooth = 1, step = 2, ground, joints }) => {
		const b = readBvh(await readFile(file, 'utf8')), j = match(b, joints), { project } = await call('status'), fps = project.tempo ?? 24, { object } = await call('get_object', { id: who }); if (!object.parts?.includes('left_arm')) throw new Error('This tool needs a character with the usual arms and legs');
		const rest = places(b, -1), first = places(b, 0), spread = (k) => Math.abs(mix(first[j.left_foot], first[j.right_foot], 0.5)[k] - (j.head >= 0 ? first[j.head] : first[j.hips])[k]), axis = up ?? (spread(1) >= spread(2) ? 'y' : 'z'), turned = (p) => p.map(([x, y, z]) => (axis === 'y' ? [x, z, y] : [x, -y, z]));
		const leg = (p) => (len(sub(p[j.left_thigh], p[j.left_shin])) + len(sub(p[j.left_shin], p[j.left_foot]))), size = leg(rest) || leg(first), scale = 12 / size, last = Math.min((b.count - 1) * b.time, to ?? Infinity), seconds = (last - from) / speed; if (!(seconds > 0)) throw new Error('The chosen part of the recording is empty'); if (seconds * fps > 20000) throw new Error('This recording is too long, choose a part with from and to');
		const at = (s) => { const f = clamp(s / b.time, 0, b.count - 1), i = Math.floor(f), A = places(b, i), B = i < b.count - 1 ? places(b, i + 1) : A; return turned(A.map((v, k) => mix(v, B[k], f - i))); };
		// Every pose as turns of the parts. Body parts hang under the character, and the body faces +Y
		const frames = Math.ceil(seconds * fps), poses = []; let low = Infinity, origin, heading, seen = 0;
		for (let f = 0; f <= frames; f++) {
			const p = at(from + (f / fps) * speed), hipL = p[j.left_thigh], hipR = p[j.right_thigh], mid = mix(hipL, hipR, 0.5), armL = p[j.left_upper_arm], armR = p[j.right_upper_arm], top = mix(armL, armR, 0.5); low = Math.min(low, p[j.left_foot][2], p[j.right_foot][2]);
			// The app shows the world mirrored: the left side of a character that faces +Y is +X
			const side = unit(flat(sub(hipL, hipR), [0, 0, 1])), yaw = Math.atan2(-side[1], side[0]); if (heading === undefined) { heading = yaw; origin = mid; } seen = yaw + 2 * Math.PI * Math.round((seen - yaw) / (2 * Math.PI));
			const ca = Math.cos(yaw), sa = Math.sin(yaw), face = (v) => [v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca, v[2]], spine = unit(face(sub(top, mid))), X0 = unit(flat(face(sub(armL, armR)), spine)), Y0 = cross(spine, X0);
			const inBody = (v) => { const q = face(v); return [dot(q, X0), dot(q, Y0), dot(q, spine)]; }, parts = { body: { axes: [X0, Y0, spine] } };
			const limb = (a, m, e, space, kind) => { const u = unit(space(sub(p[m], p[a]))), l = unit(space(sub(p[e], p[m]))), Z = mul(u, -1), out = flat(l, u), bend = Math.acos(clamp(dot(u, l), -1, 1)), sign = kind === 'arm' ? 1 : -1; let Y = flat([0, 1, 0], u); if (len(Y) < 0.25) Y = flat([0, 0, u[1] > 0 ? 1 : -1], u); Y = unit(Y); const sure = clamp((bend / D - 12) / 25, 0, 1); if (sure > 0) { const w = mul(unit(out), sign), d = mix(Y, w, sure); Y = unit(len(d) > 0.2 ? flat(d, u) : w); } return { axes: [cross(Y, Z), Y, Z], bend: (kind === 'arm' ? -1 : 1) * (bend / D) * (bend / D < 6 ? 0 : 1) }; };
			parts.left_arm = limb(j.left_upper_arm, j.left_fore_arm, j.left_hand, inBody, 'arm'); parts.right_arm = limb(j.right_upper_arm, j.right_fore_arm, j.right_hand, inBody, 'arm'); parts.left_leg = limb(j.left_thigh, j.left_shin, j.left_foot, face, 'leg'); parts.right_leg = limb(j.right_thigh, j.right_shin, j.right_foot, face, 'leg');
			if (j.head >= 0) { const base = j.neck >= 0 && j.neck !== j.head ? p[j.neck] : top, Z = unit(mix([0, 0, 1], unit(inBody(sub(p[j.head], base))), 0.7)), Y = unit(flat([0, 1, 0], Z)); parts.head = { axes: [cross(Y, Z), Y, Z] }; }
			poses.push({ mid, yaw: seen, parts });
		}
		const floor = ground ?? object.position[2], d = direction * D, tracks = { root: [] }, before = {}, near = (k, v) => { const o = before[k]; return (before[k] = o === undefined ? v : v + 360 * Math.round((o - v) / 360)); };
		const { object: bodyPart } = await call('get_object', { id: who, part: 'body' }), { object: arm } = await call('get_object', { id: who, part: 'left_arm' }), nested = arm.parent === bodyPart.id;
		const inWorld = (axes, body) => axes.map((v) => add(add(mul(body[0], v[0]), mul(body[1], v[1])), mul(body[2], v[2])));
		for (const q of poses) {
			const r = sub(q.mid, origin), a = d - heading, c = Math.cos(a), s = Math.sin(a), x = (r[0] * c + r[1] * s) * scale, y = (-r[0] * s + r[1] * c) * scale;
			tracks.root.push([travel ? object.position[0] + x : object.position[0], travel ? object.position[1] + y : object.position[1], floor + (q.mid[2] - low) * scale - 12, ...[0, 0, near('root', ((q.yaw - heading) / D) + direction)]]);
			for (const [part, v] of Object.entries(q.parts)) { const axes = !nested && !['body', 'left_leg', 'right_leg'].includes(part) ? inWorld(v.axes, q.parts.body.axes) : v.axes, e = anglesOf(...axes).map((n, i) => near(part + i, n)); (tracks[part] ??= []).push(v.bend === undefined ? e : [...e, v.bend]); }
		}
		// A short average takes away the trembling of a recording
		const soft = (list) => (smooth > 0 ? list.map((v, i) => { const sum = v.map(() => 0); let w = 0; for (let k = -Math.ceil(smooth); k <= Math.ceil(smooth); k++) { const o = list[clamp(i + k, 0, list.length - 1)], g = Math.exp((-k * k) / (2 * (smooth * 0.7) ** 2)); w += g; o.forEach((n, q) => { sum[q] += n * g; }); } return sum.map((n) => n / w); }) : list);
		const names = { root: ['POS_X', 'POS_Y', 'POS_Z', 'ROT_X', 'ROT_Y', 'ROT_Z'] }, limbs = ['ROT_X', 'ROT_Y', 'ROT_Z', 'BEND_ANGLE_X'];
		for (const [part, raw] of Object.entries(tracks)) {
			const list = soft(raw), keyframes = []; for (let f = 0; f <= frames; f = f === frames ? frames + 1 : Math.min(frames, f + Math.max(1, Math.round(step)))) keyframes.push({ frame: start + f, values: Object.fromEntries(list[f].map((v, i) => [(names[part] ?? limbs)[i], round(v)])), transition: 'linear' });
			const target = part === 'root' ? { id: who } : { id: who, part }, { object: o } = await call('get_object', target), old = o.keyframes.filter((f) => f >= start && f <= start + frames); if (old.length) await call('remove_keyframes', { ...target, frames: old });
			for (let i = 0; i < keyframes.length; i += 250) await call('set_keyframes', { ...target, keyframes: keyframes.slice(i, i + 250) });
		}
		return { ok: true, start, end: start + frames, seconds: round(seconds), up: axis, joints: Object.fromEntries(Object.entries(j).filter(([, k]) => k >= 0).map(([k, v]) => [k, b.joints[v].name])), tip: 'Feet that slide a little are normal, look with check_contact' };
	});
}
