// Tools for contact: steps with feet that stay on the ground, hands that hold an item, and a check for sliding and clipping.
import { curve } from './motion.mjs';

const round = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.PI / 180;
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, n) => a.map((v) => v * n), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), len = (a) => Math.hypot(...a), unit = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

// ---------- Matrices: axes in rows and the position last, the same as parent_matrix ----------
const times = (a, b) => { const m = Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) m[r * 4 + c] += a[r * 4 + k] * b[k * 4 + c]; return m; };
const apply = (p, m) => [0, 1, 2].map((c) => p[0] * m[c] + p[1] * m[4 + c] + p[2] * m[8 + c] + m[12 + c]);
function invert(m) {
	const a = [m.slice(0, 3), m.slice(4, 7), m.slice(8, 11)], c = [cross(a[1], a[2]), cross(a[2], a[0]), cross(a[0], a[1])], det = dot(a[0], c[0]); if (Math.abs(det) < 1e-9) throw new Error('An object in this rig has no size');
	const o = Array(16).fill(0); for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) o[r * 4 + k] = c[k][r] / det; o[15] = 1;
	const t = m.slice(12, 15); for (let k = 0; k < 3; k++) o[12 + k] = -(t[0] * o[k] + t[1] * o[4 + k] + t[2] * o[8 + k]); return o;
}
// Column form Rz(-z) Rx(-x) Ry(-y), written down as rows
function pose(pos = [0, 0, 0], [x, y, z] = [0, 0, 0], sca = [1, 1, 1]) {
	const [a, b, c] = [-z * R, -x * R, -y * R], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
	const X = [ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, -cb * sc], Y = [-sa * cb, ca * cb, sb], Z = [ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, cb * cc];
	return [...mul(X, sca[0]), 0, ...mul(Y, sca[1]), 0, ...mul(Z, sca[2]), 0, ...pos, 1];
}
export const anglesOf = (X, Y, Z) => [-Math.asin(clamp(Y[2], -1, 1)), -Math.atan2(-X[2], Z[2]), -Math.atan2(-Y[0], Y[1])].map((v) => v / R);
const near = (v, last) => (last === undefined ? v : v + 360 * Math.round((last - v) / 360));
const turnTo = (a, b, v) => { const k = cross(a, b), s = len(k), c = dot(a, b); if (s < 1e-9) return c > 0 ? v : sub(mul(a, 2 * dot(a, v)), v); const n = mul(k, 1 / s); return add(add(mul(v, c), mul(cross(n, v), s)), mul(n, dot(n, v) * (1 - c))); };
const slerp = (a, b, u) => { const w = Math.acos(clamp(dot(a, b), -1, 1)); return w < 1e-4 ? b : w > 3.1 ? unit(add(mix(a, b, u), [0, 0.3, 0])) : unit(add(mul(a, Math.sin((1 - u) * w) / Math.sin(w)), mul(b, Math.sin(u * w) / Math.sin(w)))); };
const posOf = (p) => ({ POS_X: round(p[0]), POS_Y: round(p[1]), POS_Z: round(p[2]) });

// Places of the feet and times of the steps. The body is above each foot halfway through its contact
export function gait(length, step, duty) {
	const m = Math.max(1, Math.round(length / step - 0.5)), l = length / (m + 0.5), plants = []; for (let k = 0; k <= m; k++) plants.push((k + 0.5) * l); plants.push(length);
	const swing = 2 * (1 - duty), K = plants.length, end = K - 1 + swing, pts = [[0, 0], ...plants.slice(0, -1).map((p, k) => [k + 2 - duty, p])]; if (pts.at(-1)[0] < end) pts.push([end, length]);
	const n = pts.length, h = [], d = [], m1 = Array(n).fill(0); for (let i = 0; i < n - 1; i++) { h.push(pts[i + 1][0] - pts[i][0]); d.push((pts[i + 1][1] - pts[i][1]) / h[i]); }
	for (let i = 1; i < n - 1; i++) m1[i] = d[i - 1] * d[i] > 0 ? (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]) : 0;
	const body = (t) => { if (t <= 0) return 0; if (t >= pts[n - 1][0]) return length; let i = 0; while (t > pts[i + 1][0]) i++; const u = (t - pts[i][0]) / h[i], v = u * u, w = v * u; return (2 * w - 3 * v + 1) * pts[i][1] + (w - 2 * v + u) * h[i] * m1[i] + (3 * v - 2 * w) * pts[i + 1][1] + (w - v) * h[i] * m1[i + 1]; };
	// side 0 steps first. Returns the distance along the path and how far the swing is, 0 while the foot stands
	const foot = (side, t) => { let at = 0; for (let k = side; k < K; k += 2) { if (t <= k) break; if (t < k + swing) return [at + (plants[k] - at) * smooth((t - k) / swing), (t - k) / swing]; at = plants[k]; } return [at, 0]; };
	return { end, step: l, plants, body, foot };
}

// Place for the control that decides where a knee points: straight in front of the middle of the leg, so knees do not turn out or in
export function kneePoint(hip, foot, ahead, up, far) {
	const mid = hip.map((v, i) => (v + foot[i]) / 2), leg = foot.map((v, i) => v - hip[i]), l = Math.hypot(...leg) || 1, d = leg.map((v) => v / l), flat = (v) => { const n = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; return v.map((w, i) => w - d[i] * n); };
	const a = flat(ahead), b = flat(up), la = Math.hypot(...a), w = clamp((0.45 - la) / 0.3, 0, 1), o = a.map((v, i) => v + b[i] * w), lo = Math.hypot(...o) || 1; return mid.map((v, i) => v + (o[i] / lo) * far);
}

export function registerContact({ tool, call, str, num, bool, id, rig }) {
	const point = { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 };
	const status = async () => (await call('status')).project;
	const own = (g, values = g.values) => times(pose(['X', 'Y', 'Z'].map((k) => values[`POS_${k}`] ?? 0), ['X', 'Y', 'Z'].map((k) => values[`ROT_${k}`] ?? 0), ['X', 'Y', 'Z'].map((k) => values[`SCA_${k}`] ?? 1)), g.parent_matrix);
	const keys = async (who, list, part) => { for (let i = 0; i < list.length; i += 150) await call('set_keyframes', { id: who, part, keyframes: list.slice(i, i + 150) }); };
	// Removes the old keyframes of an object between two frames, so old movement does not come through
	const clear = async (who, start, end) => { const { object } = await call('get_object', { id: who }), frames = object.keyframes.filter((f) => f >= start && f <= end); if (frames.length) await call('remove_keyframes', { id: who, frames }); };
	async function limbs(who, names, add_ik) {
		let scene = await rig.loadScene(), root = await scene.find(who), have = await rig.limbsOf(scene, root); const missing = names.filter((n) => !have[n]); if (missing.length) throw new Error(`The object has no ${missing.join(', ')}. This tool needs a character with the usual arms and legs`);
		const without = names.filter((n) => !have[n].target); if (without.length && add_ik) { await add_ik(root.id, without); scene = await rig.loadScene(); root = await scene.find(who); have = await rig.limbsOf(scene, root); }
		return { scene, root, have };
	}

	tool('walk_steps', 'Walks or runs a character with real steps: each foot stays on its place on the ground until it lifts, and the body moves only as far as the steps carry it. Use this instead of walk_character when the picture should look natural. Adds IK to the legs when needed. Check the result with check_contact.', {
		id, points: { type: 'array', minItems: 2, items: point, description: 'Places to walk through, at ground height' }, start: num('First frame'), end: num('Last frame. Left out, the time follows from a natural speed. That is best'), style: { type: 'string', enum: ['walk', 'sneak', 'run'] },
		step: num('Length of one step in units. 11 for walk, 8 for sneak and 20 for run'), lift: num('Height of the foot while it moves'), arms: { type: 'string', enum: ['both', 'left', 'right', 'none'], description: 'Arms that swing along. Leave out arms that hold something' },
		scale: num('Size of the character, 1 by default'),
	}, ['id', 'points', 'start'], async ({ id: who, points, start, end, style = 'walk', step, lift, arms = 'both', scale = 1 }) => {
		const S = { walk: { step: 11, pace: 2.1, duty: 0.6, lift: 2.2, arm: 26 }, sneak: { step: 8, pace: 1.5, duty: 0.66, lift: 1.6, arm: 8 }, run: { step: 20, pace: 3.3, duty: 0.34, lift: 4.5, arm: 46 } }[style]; if (!S) throw new Error('style must be walk, sneak or run');
		const { tempo, frame: back } = await status(), c = curve(points), g = gait(c.length, (step ?? S.step) * scale, S.duty), natural = Math.max(6, Math.round(g.end / S.pace * tempo)), frames = end === undefined ? natural : Math.round(end - start); if (frames < 4) throw new Error('end must be after start');
		const { root, have } = await limbs(who, ['left_leg', 'right_leg'], (r, l) => rig.addIk(r, l));
		await call('timeline', { frame: start });
		try {
			const rg = await call('get_object', { id: root.id }), W0 = own(rg), inv0 = invert(W0), legs = [];
			for (const name of ['right_leg', 'left_leg']) { const t = await call('get_object', { id: have[name].target }), l = await call('get_object', { id: have[name].part }), hip = apply(l.object.world_position, inv0); const k = have[name].angle_target && await call('get_object', { id: have[name].angle_target }); legs.push({ name, knee: have[name].angle_target, kneeInside: k && times(k.parent_matrix, inv0), target: have[name].target, inside: times(t.parent_matrix, inv0), hip, x: hip[0] + Math.sign(hip[0]) * 0.3, sole: hip[2] - 11.6 }); }
			const world = invert(rg.parent_matrix), headings = (d) => { const e = Math.min(2, c.length / 20), p = c.at(d - e), q = c.at(d + e); return Math.atan2(q[0] - p[0], q[1] - p[1]) / R; };
			const rootKeys = [], footKeys = legs.map(() => []), kneeKeys = legs.map(() => []), track = []; let yaw, drop = 0; const plan = [];
			for (let i = 0; i <= frames; i++) {
				const t = (i / frames) * g.end, d = g.body(t), p = c.at(d); yaw = near(headings(d), yaw);
				const feet = legs.map((l, k) => { const [s, u] = g.foot(k, t), q = c.at(s), h = headings(s) * R; return { at: [q[0] + Math.cos(h) * l.x * scale, q[1] - Math.sin(h) * l.x * scale, q[2] + Math.sin(Math.PI * u) ** 1.3 * (lift ?? S.lift) * scale], stand: u === 0 }; });
				// The hips sink as far as the legs need to reach both feet, and a run rises between the steps
				let need = 0; feet.forEach((f, k) => { const h = yaw * R, hx = p[0] + Math.cos(h) * legs[k].hip[0] * scale, hy = p[1] - Math.sin(h) * legs[k].hip[0] * scale, flat = Math.hypot(f.at[0] - hx, f.at[1] - hy), r = 11.45 * scale; need = Math.max(need, f.stand || flat < r ? 11.6 * scale - Math.sqrt(Math.max(4, r * r - flat * flat)) + p[2] - f.at[2] : 0); });
				plan.push({ p, yaw, feet, need: clamp(need, 0, 6 * scale), air: feet.every((f) => !f.stand) });
			}
			const level = plan.map((_, i) => { let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const q = plan[clamp(i + k, 0, frames)]; s += Math.max(q.need, plan[i].need) * (3 - Math.abs(k)); w += 3 - Math.abs(k); } return s / w; });
			plan.forEach(({ p, yaw: z, feet }, i) => {
				const at = [p[0], p[1], p[2] - level[i] - (style === 'sneak' ? 1 : 0)], local = apply(at, world), W = times(pose(local, [0, 0, z], [0, 4, 8].map((k) => len(W0.slice(k, k + 3)))), rg.parent_matrix); track.push(W);
				rootKeys.push({ frame: start + i, values: { ...posOf(local), ROT_X: 0, ROT_Y: 0, ROT_Z: round(z) }, transition: 'linear' });
				feet.forEach((f, k) => { const l = legs[k]; footKeys[k].push({ frame: start + i, values: posOf(apply([f.at[0], f.at[1], f.at[2] + 0.4 * scale], invert(times(l.inside, W)))), transition: 'linear' });
					if (l.knee) { const hip = apply(l.hip, W), axis = (n) => W.slice(n * 4, n * 4 + 3).map((v) => v / len(W.slice(n * 4, n * 4 + 3))); kneeKeys[k].push({ frame: start + i, values: posOf(apply(kneePoint(hip, f.at, axis(1), axis(2), 24 * scale), invert(times(l.kneeInside, W)))), transition: 'linear' }); } });
			});
			for (const l of [root.id, ...legs.map((v) => v.target), ...legs.filter((v) => v.knee).map((v) => v.knee)]) await clear(l, start, start + frames);
			await keys(root.id, rootKeys); for (const [k, l] of legs.entries()) { await keys(l.target, footKeys[k]); if (l.knee) await keys(l.knee, kneeKeys[k]); }
			// Arms swing against the leg of the same side and a little later
			if (arms !== 'none') for (const [k, name] of ['right_arm', 'left_arm'].entries()) {
				if (arms !== 'both' && !name.startsWith(arms) || !have[name]) continue; const list = [], a = have[name], l = legs[k], late = Math.round(tempo / 12), swing = (i) => { const q = plan[clamp(i - late, 0, frames)], v = sub(q.feet[k].at, q.p), h = q.yaw * R; return clamp((Math.sin(h) * v[0] + Math.cos(h) * v[1]) / ((step ?? S.step) * scale), -1, 1) * S.arm; };
				const t = a.target && await call('get_object', { id: a.target }), shoulder = t && apply((await call('get_object', { id: a.part })).object.world_position, inv0), out = t && times(t.parent_matrix, inv0);
				for (let i = 0; i <= frames; i += i + 2 > frames && i < frames ? frames - i : 2) { const w = -swing(i) * R, bend = style === 'run' ? 0.8 : 0.96; list.push({ frame: start + i, transition: 'linear', values: t ? posOf(apply(add(shoulder, [Math.sign(shoulder[0]) * 1, Math.sin(w) * 9 * bend + (style === 'run' ? 3 : 0.6), -Math.cos(w) * 9 * bend]), invert(out))) : { ROT_X: round(-w / R), ROT_Y: 0, ROT_Z: 0 } }); }
				const key = t ? a.target : a.part; await clear(key, start, start + frames); await keys(key, list);
			}
			const pace = (g.end / frames) * tempo, notes = []; if (pace > S.pace * 1.35) notes.push(`${round(pace)} steps per second is too fast to look natural. Use about ${natural} frames or longer steps`); if (pace < S.pace * 0.6) notes.push('Very slow steps. Use fewer frames or stop on the way'); if ((step ?? S.step) > (style === 'run' ? 26 : 14)) notes.push('The steps are longer than the legs can reach');
			return { ok: true, start, end: start + frames, steps: g.plants.length, step_length: round(g.step), steps_per_second: round(pace), speed: round(c.length / frames * tempo), ...(notes.length ? { notes } : {}) };
		} finally { await call('timeline', { frame: back }); }
	});

	tool('aim_knees', 'Makes the knees of an existing animation point forward again. The feet of a character with IK move, but the control that decides where the knee points, often named "Leg angle (ignore)", usually stays behind, and then the legs look bowed. This moves that control along with each leg. walk_steps does it by itself.', {
		id, start: num('First frame'), end: num('Last frame'), legs: { type: 'array', items: { type: 'string', enum: ['left_leg', 'right_leg'] } }, turn_out: num('Degrees the knees point outward, 0 by default. 5 to 15 for a wide, heavy stance'), step: num('Frames between keyframes, 2 by default and 4 for long parts'),
	}, ['id', 'start', 'end'], async ({ id: who, start, end, legs: names = ['left_leg', 'right_leg'], turn_out: out = 0, step = end - start > 200 ? 4 : 2 }) => {
		if (end < start || (end - start) / step > 2000) throw new Error('end must be after start, with at most 2000 steps'); const { frame: back } = await status(), { root, have } = await limbs(who, names), list = names.filter((n) => have[n].target && have[n].angle_target); if (!list.length) throw new Error('These legs have no IK. Use setup_ik first');
		const made = Object.fromEntries(list.map((n) => [n, []])), most = Object.fromEntries(list.map((n) => [n, 0])), frames = []; for (let f = start; f <= end; f += Math.max(1, Math.round(step))) frames.push(f); if (frames.at(-1) !== end) frames.push(end);
		try {
			for (const frame of frames) {
				await call('timeline', { frame }); const W = own(await call('get_object', { id: root.id })), size = len(W.slice(8, 11)), axis = (n) => W.slice(n * 4, n * 4 + 3).map((v) => v / len(W.slice(n * 4, n * 4 + 3))), [X, Y, Z] = [axis(0), axis(1), axis(2)];
				for (const n of list) {
					const hip = (await call('get_object', { id: have[n].part })).object.world_position, foot = (await call('get_object', { id: have[n].target })).object.world_position, c = await call('get_object', { id: have[n].angle_target }), a = out * R * (n === 'left_leg' ? 1 : -1), ahead = Y.map((v, i) => v * Math.cos(a) + X[i] * Math.sin(a)), to = kneePoint(hip, foot, ahead, Z, 24 * size);
					const mid = hip.map((v, i) => (v + foot[i]) / 2), u = sub(c.object.world_position, mid), v = sub(to, mid), side = (w) => Math.atan2(w[0] * X[0] + w[1] * X[1] + w[2] * X[2], w[0] * Y[0] + w[1] * Y[1] + w[2] * Y[2]) / R; most[n] = Math.max(most[n], Math.abs(((side(u) - side(v) + 540) % 360) - 180)); made[n].push({ frame, values: posOf(apply(to, invert(c.parent_matrix))), transition: 'linear' });
				}
			}
			for (const n of list) { await clear(have[n].angle_target, start, end); await keys(have[n].angle_target, made[n]); }
		} finally { await call('timeline', { frame: back }); }
		return { ok: true, start, end, legs: list, largest_error_before: Object.fromEntries(list.map((n) => [n, round(most[n])])), unit: 'degrees' };
	});

	tool('hold_item', `Lets a character hold a long item such as a sword, staff or spear in one or two hands, and moves it through poses. The hands follow the item exactly, and the item is kept out of the head and the body. Everything is measured from the character: it stands at [0, 0, 0], faces +Y, its right side is -X, its shoulders are at height 22 and its head is between 24 and 32. The item is attached to the character. A swing looks strong with a slow wind-up, a fast strike and a slow end.`, {
		id, item: str('Id or name of the item'), hand: { type: 'string', enum: ['right', 'left'], description: 'Hand that leads' }, two_hands: bool('Also keep the other hand on the item'),
		poses: { type: 'array', minItems: 1, description: 'Places of the item over time', items: { type: 'object', properties: { frame: { type: 'number' }, grip: { ...point, description: 'Place of the leading hand, such as [-8, 6, 14]' }, direction: { ...point, description: 'Where the top of the item points, such as [0, 0.3, 1] for upright' }, speed: { type: 'string', enum: ['smooth', 'strike', 'settle'], description: 'Movement to this pose: strike gets faster until the hit, settle starts fast and stops softly' }, one_hand: { type: 'boolean', description: 'The other hand lets go at this pose' } }, required: ['frame', 'grip', 'direction'] } },
		grip_height: num('Place on the item where the leading hand holds it, along its length in its own units'), second_grip: num('Distance to the other hand along the item in units, -8 is below the leading hand'), from: num('Lowest point of the item along its length, -12 by default'), to: num('Highest point, 24 by default'), item_scale: num('Size of the item, its current size by default'), step: num('Frames between keyframes, 1 by default'),
	}, ['id', 'item', 'poses'], async ({ id: who, item, hand = 'right', two_hands: two = false, poses, grip_height: gh = 0, second_grip: sg = -8, from = -12, to = 24, item_scale, step = 1 }) => {
		const other = hand === 'right' ? 'left' : 'right', names = [`${hand}_arm`, ...(two ? [`${other}_arm`] : [])], { root, have } = await limbs(who, names, (r, l) => rig.addIk(r, l)), { frame: back } = await status(), list = [...poses].sort((a, b) => a.frame - b.frame);
		const it = (await call('get_object', { id: item })).object.id; await call('update_object', { id: it, parent: root.id });
		const scene = await rig.loadScene(), head = scene.below(root).find((o) => o.type === 'model_part' && /^head$/i.test(o.label)), heads = [], shoulders = {}, controls = {}, rests = {};
		try {
			for (const [i, p] of list.entries()) { await call('timeline', { frame: p.frame }); const inv = invert(own(await call('get_object', { id: root.id }))); heads.push(head ? apply(apply([0, 0, 4], own(await call('get_object', { id: head.id }))), inv) : [0, 0, 28]); for (const n of names) { (shoulders[n] ??= []).push(apply((await call('get_object', { id: have[n].part })).object.world_position, inv)); if (!i) { const t = await call('get_object', { id: have[n].target }); controls[n] = invert(times(t.parent_matrix, inv)); rests[n] = apply(t.object.world_position, inv); } } }
			const g = await call('get_object', { id: it }), size = item_scale ?? g.object.scale[2], F = ['smooth', 'strike', 'settle'], rate = { smooth, strike: (u) => u ** 2.2, settle: (u) => 1 - (1 - u) ** 2.4 }; for (const p of list) if (p.speed && !F.includes(p.speed)) throw new Error('speed must be smooth, strike or settle');
			const low = (from - gh) * size, high = (to - gh) * size, out = [], first = list[0].frame, last = list.at(-1).frame; let Z, Y = [0, 1, 0], X = [1, 0, 0], ang = [], moved = 0; const short = {}, miss = (n, f, d, s) => { if (d > (short[n]?.d ?? 0.5)) short[n] = { d, f, s }; };
			const raw = []; for (let f = first; f <= last; f += f + step > last && f < last ? last - f : step) {
				let i = 0; while (i < list.length - 2 && f > list[i + 1].frame) i++; const a = list[i], b = list[Math.min(i + 1, list.length - 1)], j = Math.min(i + 1, list.length - 1), u = b.frame > a.frame ? rate[b.speed ?? 'smooth'](clamp((f - a.frame) / (b.frame - a.frame), 0, 1)) : 1;
				const dir = slerp(unit(a.direction), unit(b.direction), u), grip = mix(a.grip, b.grip, u), hc = mix(heads[i], heads[j], u), sh = names.map((n) => mix(shoulders[n][i], shoulders[n][j], u)), free = (a.one_hand ? 1 : 0) * (1 - u) + (b.one_hand ? 1 : 0) * u;
				let push = [0, 0, 0]; for (let n = 0; n < 6; n++) { // Out of the head (8 wide) and the chest (8 by 4)
					const p = add(grip, push), s = clamp(dot(sub(hc, p), dir), low, high), q = add(p, mul(dir, s)), v = sub(q, hc), side = Math.hypot(v[0], v[1]) > 0.3 ? [v[0], v[1], 0] : [hand === 'right' ? -1 : 1, 0.5, 0]; if (len(v) < 7.2) push = add(push, mul(unit(side), 7.3 - len(v)));
					for (let k = low; k <= high; k += 2) { const w = add(add(grip, push), mul(dir, k)); if (w[2] > 11 && w[2] < 24 && Math.abs(w[0]) < 4.8 && Math.abs(w[1]) < 3.2) { push = add(push, [0, (w[1] >= 0 ? 3.3 : -3.3) - w[1], 0]); break; } }
				}
				raw.push({ f, dir, grip, push, sh, free });
				if (f === last) break;
			}
			const wide = Math.max(1, Math.round(4 / step)); raw.forEach((r, i) => { let s = [0, 0, 0], w = 0; for (let k = -wide; k <= wide; k++) { const q = raw[clamp(i + k, 0, raw.length - 1)].push, v = wide + 1 - Math.abs(k); s = add(s, mul(len(q) > len(r.push) ? q : r.push, v)); w += v; } r.at = add(r.grip, mul(s, 1 / w)); moved = Math.max(moved, len(mul(s, 1 / w))); });
			const itemKeys = [], handKeys = names.map(() => []);
			for (const r of raw) {
				if (!Z) { Z = r.dir; X = turnTo([0, 0, 1], Z, X); Y = turnTo([0, 0, 1], Z, Y); } else { X = turnTo(Z, r.dir, X); Y = turnTo(Z, r.dir, Y); Z = r.dir; } X = unit(sub(X, mul(Z, dot(X, Z)))); Y = cross(Z, X);
				const reach = sub(r.at, r.sh[0]), d = len(reach); if (d > 9.6) { miss(hand, r.f, d - 9.6, r.sh[0]); r.at = add(r.sh[0], mul(reach, 9.6 / d)); }
				const e = anglesOf(X, Y, Z).map((v, k) => near(v, ang[k])); ang = e; itemKeys.push({ frame: r.f, transition: 'linear', values: { ...posOf(sub(r.at, mul(Z, gh * size))), ROT_X: round(e[0]), ROT_Y: round(e[1]), ROT_Z: round(e[2]), ...(item_scale ? { SCA_X: size, SCA_Y: size, SCA_Z: size } : {}) } });
				handKeys[0].push({ frame: r.f, transition: 'linear', values: posOf(apply(r.at, controls[names[0]])) });
				if (two) { // The nearest place on the item that the other arm can reach
					const s1 = r.sh[1], want = [sg]; for (let k = 3; k < 24; k += 0.5) want.push(sg + k, sg - k); const k = want.find((v) => v > low && v < high && Math.abs(v) > 2.5 && len(sub(add(r.at, mul(Z, v)), s1)) < 9.6) ?? clamp(dot(sub(s1, r.at), Z), low, high); (r.k = k);
					const prev = handKeys[1].k; const kk = prev === undefined ? k : prev + clamp(k - prev, -0.8 * step, 0.8 * step); handKeys[1].k = kk; const q = mix(add(r.at, mul(Z, kk)), rests[names[1]], r.free), far = len(sub(q, s1)); if (r.free < 0.1) miss(other, r.f, far - 10, s1); handKeys[1].push({ frame: r.f, transition: 'linear', values: posOf(apply(q, controls[names[1]])) });
				}
			}
			for (const k of [it, ...names.map((n) => have[n].target)]) await clear(k, first, last); await keys(it, itemKeys); for (const [k, n] of names.entries()) await keys(have[n].target, [...handKeys[k]]);
			const notes = []; if (moved > 0.5) notes.push(`The item was moved up to ${round(moved)} units to keep it out of the head and body`); for (const [n, v] of Object.entries(short)) notes.push(`The ${n} hand is ${round(v.d)} units short at frame ${v.f}. Its shoulder is at [${v.s.map(Math.round)}] there and the arm is 10 long. Bring the item closer to it, turn the body before this tool so the shoulder comes forward (negative ROT_Z of the body for the left one), or set one_hand`);
			return { ok: true, start: first, end: last, keyframes: itemKeys.length, hands: names, ...(notes.length ? { notes } : {}) };
		} finally { await call('timeline', { frame: back }); }
	});

	tool('check_contact', 'Measures what makes a character look unnatural: feet that slide while they stand on the ground, legs that can not reach their place, hands that leave the item they hold, and an item that goes through the head, the body or the ground. Use it after animating a character and before a long render. check_motion looks at walls and sudden speed.', {
		id, start: num('First frame'), end: num('Last frame'), step: num('Check every so many frames, 1 by default'), item: str('Id or name of an item it holds'), from: num('Lowest point of the item along its length, -12 by default'), to: num('Highest point, 24 by default'), hands: { type: 'array', items: { type: 'string', enum: ['right', 'left'] }, description: 'Hands that should be on the item, right by default' }, ground: num('Height of the ground, 0 by default'),
	}, ['id', 'start', 'end'], async ({ id: who, start, end, step = 1, item, from = -12, to = 24, hands = ['right'], ground = 0 }) => {
		if ((end - start) / step > 400) throw new Error('Too much for one check. Use a shorter piece or a larger step');
		const { scene, root, have } = await limbs(who, ['left_leg', 'right_leg']), { tempo, frame: back } = await status(), part = (r) => scene.below(root).find((o) => o.type === 'model_part' && r.test(o.label))?.id, head = part(/^head$/i), body = part(/^body$/i), it = item && (await call('get_object', { id: item })).object.id;
		const spots = [], bad = { item_in_head: [], item_in_body: [], item_in_ground: [], hand_off_item: [], leg_too_short: [] }; let off = 0;
		const tip = async (name) => { const l = have[name], g = await call('get_object', { id: l.part }), arm = name.endsWith('arm'), L = arm ? 10 : 12; if (l.target) { const t = (await call('get_object', { id: l.target })).object.world_position, h = g.object.world_position, d = len(sub(t, h)), size = len(g.parent_matrix.slice(8, 11)); return { p: d > L * size ? add(h, mul(sub(t, h), L * size / d)) : t, miss: Math.max(0, d - L * size) }; }
			const x = pose([0, 0, 0], ['X', 'Y', 'Z'].map((k) => g.values[`ROT_${k}`] ?? 0)), b = -(g.values.BEND_ANGLE_X ?? 0) * R * (arm ? -1 : 1), half = L / 2, q = [0, -Math.sin(-b) * half, -half - Math.cos(b) * half]; return { p: apply(add(apply(q, x), [g.values.POS_X ?? 0, g.values.POS_Y ?? 0, g.values.POS_Z ?? 0]), g.parent_matrix), miss: 0 }; };
		try {
			for (let f = start; f <= end; f += step) {
				await call('timeline', { frame: f }); const feet = {}; for (const n of ['left_leg', 'right_leg']) { const t = await tip(n); feet[n] = t.p; if (t.miss > 0.8) bad.leg_too_short.push([f, t.miss]); } spots.push([f, feet]);
				if (!it) continue; const g = await call('get_object', { id: it }), M = own(g), line = []; for (let k = from; k <= to; k += 0.5) line.push(apply([0, 0, k], M));
				for (const [key, o, box] of [['item_in_head', head, [[-4, 4], [-4, 4], [0, 8]]], ['item_in_body', body, [[-4, 4], [-2, 2], [0, 12]]]]) { if (!o) continue; const inv = invert(own(await call('get_object', { id: o }))); if (line.some((p) => apply(p, inv).every((v, i) => v > box[i][0] - 0.2 && v < box[i][1] + 0.2))) bad[key].push([f]); }
				const low = Math.min(...line.map((p) => p[2])); if (low < ground - 0.5) bad.item_in_ground.push([f, ground - low]);
				for (const h of hands) { const t = await tip(`${h}_arm`), d = Math.min(...line.map((p) => len(sub(p, t.p)))); off = Math.max(off, d); if (d > 2) bad.hand_off_item.push([f, d]); }
			}
		} finally { await call('timeline', { frame: back }); }
		const slides = [], feet = {}; for (const n of ['left_leg', 'right_leg']) { const floor = Math.min(...spots.map((s) => s[1][n][2])), runs = []; let run; for (const [f, s] of spots) { const p = s[n]; if (p[2] < floor + 0.35) { if (!run) runs.push(run = { foot: n.replace('_leg', ''), first: f, p, slide: 0 }); run.last = f; run.slide = Math.max(run.slide, Math.hypot(p[0] - run.p[0], p[1] - run.p[1])); } else run = undefined; } const r = runs.filter((v) => v.last > v.first); feet[n.replace('_leg', '')] = { contacts: r.length, largest_slide: round(Math.max(0, ...r.map((v) => v.slide))) }; for (const v of r) if (v.slide > 1) slides.push({ foot: v.foot, first: v.first, last: v.last, slide: round(v.slide), speed: round(v.slide / (v.last - v.first) * tempo) }); }
		const problems = Object.fromEntries(Object.entries(bad).filter(([, v]) => v.length).map(([k, v]) => [k, { first: v[0][0], last: v.at(-1)[0], frames: v.length, ...(v[0].length > 1 ? { worst: round(Math.max(...v.map((w) => w[1]))) } : {}) }]));
		return { ok: true, natural_contact: !slides.length && !Object.keys(problems).length, feet, sliding: slides.slice(0, 20), ...(it ? { largest_hand_distance: round(off) } : {}), problems, note: 'Numbers can not judge a pose. Look at close pictures from the camera as well' };
	});
}
