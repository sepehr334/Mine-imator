// Makes a character look alive: the back bends, the head and the eyes look at things, and it blinks and breathes.
import { anglesOf } from './contact.mjs';
import { randomOf } from './physics.mjs';

const round = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D = Math.PI / 180;
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, n) => a.map((v) => v * n), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const soft = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); }, wrap = (a) => ((a + 540) % 360 + 360) % 360 - 180;
const axes = (m) => [0, 1, 2].map((i) => unit(m.slice(i * 4, i * 4 + 3)));
// Directions as [angle to the side, angle up], and back. The first is 0 at +Y and grows toward +X
const toAngles = (d) => [Math.atan2(d[0], d[1]) / D, Math.asin(clamp(d[2], -1, 1)) / D], toDir = ([a, u]) => [Math.sin(a * D) * Math.cos(u * D), Math.cos(a * D) * Math.cos(u * D), Math.sin(u * D)];

export function registerLife({ tool, call, str, num, bool, id, rig }) {
	tool('bring_to_life', 'Makes stiff animation of a character natural, on top of the movement it has: the back bends and twists in the waist instead of staying straight like a board, the chest follows the hips a little later, it breathes, the eyes jump to what it looks at and the head follows, and it blinks. Use it on every character that the camera sees, once, after walking, holding items and fighting are done. Give looks, so that it looks at the right things.', {
		id, start: num('First frame'), end: num('Last frame'),
		looks: { type: 'array', maxItems: 100, items: { type: 'object', required: ['frame', 'at'], additionalProperties: false, properties: { frame: num('Frame on which the eyes move there'), at: { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }], description: 'Id or name of an object or character, which is followed when it moves, a place [x, y, z], or "free" to look ahead as in the animation, with small glances' } } }, description: 'What it looks at over time. Without it the character looks where the animation points the head, with small glances around' },
		bend: num('How much of the leaning and turning happens in the waist, 0.7 by default. 0 leaves the back as it is'), energy: num('Breathing and small movements, 1 is normal, 2 is out of breath and 0 is none'), head: num('How far the head turns along with the eyes, 0.7 by default'), blink: bool('Also blink, true by default'), step: num('Frames between keyframes, 2 by default and 3 for long parts'), seed: num('Another number gives other small movements'),
	}, ['id', 'start', 'end'], async ({ id: who, start, end, looks = [], bend = 0.7, energy = 1, head: follow = 0.7, blink = true, step = end - start > 200 ? 3 : 2, seed = 1 }) => {
		if (!(end > start) || (end - start) / step > 1200) throw new Error('end must be after start, with at most 1200 steps'); bend = clamp(bend, 0, 0.9); const scene = await rig.loadScene(), root = await scene.find(who), parts = scene.below(root).filter((o) => o.type === 'model_part'), part = (re) => parts.find((o) => re.test(o.label)), body = part(/^(body|torso|chest)$/i), head = part(/^head$/i);
		if (!body || !head) throw new Error('This tool needs a character with parts named body and head'); const face = rig.faceOf(scene, root), eyes = face.pupils, lids = face.eyes, { project } = await call('status'), fps = project.tempo ?? 24, r = randomOf(seed), legs = await rig.limbsOf(scene, root), feet = ['left_leg', 'right_leg'].map((n) => legs[n]?.target);
		const frames = [...new Set([...Array.from({ length: Math.floor((end - start) / step) + 1 }, (_, i) => start + i * step), end, ...[body, head].flatMap((o) => o.keyframes ?? []).filter((f) => f >= start && f <= end)])].sort((a, b) => a - b), get = (o) => call('get_object', { id: o.id ?? o }), targets = {}, above = scene.byId.get(body.parent), hips = above?.type === 'model_part' && feet[0] && feet[1] && !scene.below(above).some((o) => feet.includes(o.id)) ? above : undefined, moves = ['POS_X', 'POS_Y', 'POS_Z', 'ROT_X', 'ROT_Y', 'ROT_Z'];
		for (const l of looks) if (typeof l.at === 'string' && l.at !== 'free' && !targets[l.at]) { const o = await scene.find(l.at), h = scene.below(o).find((p) => p.type === 'model_part' && /^head$/i.test(p.label)); targets[l.at] = { o, h }; }
		const S = [], track = async (list, o) => { for (let i = 0; i < list.length; i += 150) await call('set_keyframes', { id: o.id, keyframes: list.slice(i, i + 150) }); };
		try {
			// How it moves now
			const restPupil = eyes && await (async () => { await call('timeline', { frame: 0 }); return (await get(eyes)).values; })();
			for (const f of frames) {
				await call('timeline', { frame: f }); const b = await get(body), h = await get(head), v = b.values, hv = h.values, H = axes(h.parent_matrix), t = hv ?? {}, q = turnOf([t.ROT_X ?? 0, t.ROT_Y ?? 0, t.ROT_Z ?? 0]);
				const s = { f, rot: ['X', 'Y', 'Z'].map((k) => v[`ROT_${k}`] ?? 0), old: ['X', 'Y', 'Z'].map((k) => v[`BEND_ANGLE_${k}`] ?? 0), look: toAngles(inAxes(H, q[1])), frame: axes(b.parent_matrix), legs: 0, aim: {} }; if (hips) { const u = (await get(hips)).values; s.hips = moves.map((n) => u[n] ?? 0); }
				if (feet[0] && feet[1]) { const a = (await get(feet[0])).object.world_position, c = (await get(feet[1])).object.world_position, d = sub(a, c); s.legs = clamp(dot(d, s.frame[1]) / 11, -1.3, 1.3); }
				for (const [k, { o, h: th }] of Object.entries(targets)) { const g = (await get(th ?? o)).object.world_position; s.aim[k] = th ? [g[0], g[1], g[2] + 4] : g; } S.push(s);
			}
			const at = (f, pick) => { if (f <= S[0].f) return pick(S[0]); for (let i = 1; i < S.length; i++) if (f <= S[i].f) { const a = pick(S[i - 1]), b = pick(S[i]), u = (f - S[i - 1].f) / (S[i].f - S[i - 1].f); return Array.isArray(a) ? a.map((v, k) => v + (b[k] - v) * u) : a + (b - a) * u; } return pick(S.at(-1)); };
			// The back. The hips move as before, and the chest takes its part of it a little later
			const late = fps / 12, fade = Math.min(fps / 3, (end - start) / 4), shift = r() * 10, bodyKeys = S.map((s) => {
				const w = soft((s.f - start) / fade) * soft((end - s.f) / fade), k = bend * w, then = at(s.f - late, (v) => v.rot), t = s.f / fps + shift, walk = at(s.f - late / 2, (v) => v.legs), breath = Math.sin((t * 2 * Math.PI) / (energy > 1.4 ? 1.5 : 3.4));
				const now = s.rot, lean = [s.old[0] + k * 1.35 * then[0] + w * (energy * 2.2 * breath + 3), s.old[1] + k * 1.2 * then[1] + w * energy * 2.6 * Math.sin(t * 0.83), s.old[2] + k * 1.2 * then[2] + w * (walk * -7 * (bend / 0.5) + energy * 3 * Math.sin(t * 0.61 + 1))];
				return { frame: s.f, values: { ROT_X: round(now[0] * (1 - k)), ROT_Y: round(now[1] * (1 - k)), ROT_Z: round(now[2] * (1 - k) + w * walk * 3 * (bend / 0.5)), BEND_ANGLE_X: round(clamp(lean[0], -50, 70)), BEND_ANGLE_Y: round(clamp(lean[1], -35, 35)), BEND_ANGLE_Z: round(clamp(lean[2], -45, 45)) }, transition: 'linear' };
			}); await track(bodyKeys, body);
			// The weight goes slowly from one leg to the other. The feet stay, because their controls are not inside the hips
			if (hips) await track(S.map((s) => { const w = soft((s.f - start) / fade) * soft((end - s.f) / fade) * energy, t = s.f / fps + shift, side = Math.sin(t * 0.83); return { frame: s.f, values: Object.fromEntries(moves.map((n, i) => [n, round(s.hips[i] + w * ([0.55 * side, 0.2 * Math.sin(t * 0.5), -0.25 - 0.2 * Math.abs(side)][i] ?? 0))])), transition: 'linear' }; }), hips);
			// What the eyes look at: the given things, or short looks around the direction of the animation
			const plan = [], cuts = []; let f = start; const given = [...looks].sort((a, b) => a.frame - b.frame); while (f < end) { plan.push({ f, off: plan.length ? [(plan.length % 2 ? 1 : -1) * (8 + r() * 20), (r() * 2 - 1) * 7 - 1] : [0, 0] }); f += Math.round(fps * (0.9 + r() * 1.9)); }
			const free = (fr) => { const n = plan.findLast((p) => p.f <= fr) ?? plan[0]; return n; }, mode = (fr) => given.findLast((l) => l.frame <= fr);
			const gaze = []; for (const s of S) {
				await call('timeline', { frame: s.f }); const h = await get(head), H = axes(h.parent_matrix), from = add(h.object.world_position, mul(H[2], 4)), m = mode(s.f); let want, key;
				if (m && m.at !== 'free') { const p = Array.isArray(m.at) ? m.at : s.aim[m.at]; want = toAngles(unit(sub(p, from))); const n = free(s.f); want = [want[0] + n.off[0] * 0.12, want[1] + n.off[1] * 0.2]; key = `${m.frame}`; } else { const n = free(s.f); want = [s.look[0] + n.off[0] * energy, s.look[1] + n.off[1] * energy]; key = `free ${n.f}`; }
				// Only as far as a neck can turn from the chest
				const chest = toAngles(H[1]), side = clamp(wrap(want[0] - chest[0]), -95, 95); gaze.push({ f: s.f, H, chest, want: [chest[0] + side, clamp(want[1], -60, 60)], key }); if (gaze.length > 1 && key !== gaze.at(-2).key) cuts.push([s.f, Math.abs(wrap(want[0] - gaze.at(-2).want[0]))]);
			}
			// The head follows softly, like a weight on a spring without swinging. The eyes do the rest at once
			let pos = null, vel = [0, 0]; const headKeys = [], eyeKeys = []; for (const [i, g] of gaze.entries()) {
				const s = S[i], w = soft((g.f - start) / fade) * soft((end - g.f) / fade), m = mode(g.f), aimed = m && m.at !== 'free', goal = [s.look[0] + wrap(g.want[0] - s.look[0]) * (aimed ? follow : follow * 0.6), s.look[1] + (g.want[1] - s.look[1]) * (aimed ? follow : follow * 0.6)];
				if (!pos) pos = [...s.look]; else { const dt = (g.f - gaze[i - 1].f) / fps, K = 11, n = Math.max(1, Math.ceil(dt * 60)); for (let q = 0; q < n; q++) for (const k of [0, 1]) { const d = k ? goal[1] - pos[1] : wrap(goal[0] - pos[0]); vel[k] += (K * K * d - 2 * K * vel[k]) * (dt / n); pos[k] += vel[k] * (dt / n); } }
				const d = [s.look[0] + wrap(pos[0] - s.look[0]) * w, s.look[1] + (pos[1] - s.look[1]) * w], dir = toDir(d), into = (v) => g.H.map((a) => dot(a, v)), Y = into(dir), tilt = clamp(vel[0] * 0.012, -4, 4) * w, up = into(unit(add([0, 0, 1], mul(cross(dir, [0, 0, 1]), Math.tan(tilt * D))))), X = unit(cross(Y, up)), Z = cross(X, Y), a = anglesOf(X, Y, Z);
				headKeys.push({ frame: g.f, values: { ROT_X: round(clamp(a[0], -70, 70)), ROT_Y: round(clamp(a[1], -25, 25)), ROT_Z: round(clamp(wrap(a[2]), -85, 85)) }, transition: 'linear' });
				if (eyes) { const left = [wrap(g.want[0] - d[0]), g.want[1] - d[1]]; eyeKeys.push({ frame: g.f, values: { POS_X: round(clamp(left[0] / 32, -1, 1) * 0.45 * w + (restPupil.POS_X ?? 0) * (1 - w)), POS_Z: round((restPupil.POS_Z ?? 0) + clamp(left[1] / 32, -0.8, 0.8) * 0.45 * w) }, transition: 'linear' }); }
			}
			await track(headKeys, head);
			// Eyes jump within two frames and then stay, they do not slide
			if (eyes) { const list = []; eyeKeys.forEach((k, i) => { if (i && gaze[i].key !== gaze[i - 1].key && k.frame - eyeKeys[i - 1].frame > 1) list.push({ ...eyeKeys[i - 1], frame: k.frame - 1 }); list.push(k); }); await track(list, eyes); }
			let blinks = []; if (blink && lids) { let n = start + Math.round(fps * (0.4 + r())); const big = cuts.filter(([, d]) => d > 18).map(([c]) => c); while (n < end - 7) { const near = big.find((c) => Math.abs(c - n) < fps); blinks.push(near ?? n); n = Math.max(near ?? n, n) + Math.round(fps * (1.8 + r() * 2.8)); } blinks = [...new Set([...blinks, ...big.filter((c) => c < end - 7)])].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > fps * 0.6).filter((v) => !(lids.keyframes ?? []).some((k) => Math.abs(k - v) < fps * 0.7)); await rig.blink(root.id, blinks); }
			return { ok: true, start, end, back_bends: true, looks_at: given.length || 'glances', eyes: eyes ? 'move' : 'painted on the skin, so only the head moves', ...(blinks.length ? { blink_frames: blinks } : {}) };
		} finally { await call('timeline', { frame: project.frame }); }

		// Axes of a part turned by its own rotation, seen from its parent
		function turnOf([x, y, z]) { const rz = (v) => { const c = Math.cos(-z * D), s2 = Math.sin(-z * D); return [v[0] * c - v[1] * s2, v[0] * s2 + v[1] * c, v[2]]; }, rx = (v) => { const c = Math.cos(-x * D), s2 = Math.sin(-x * D); return [v[0], v[1] * c - v[2] * s2, v[1] * s2 + v[2] * c]; }, ry = (v) => { const c = Math.cos(-y * D), s2 = Math.sin(-y * D); return [v[0] * c + v[2] * s2, v[1], -v[0] * s2 + v[2] * c]; }; return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => rz(rx(ry(v)))); }
		function inAxes(A, v) { return [0, 1, 2].map((k) => A[0][k] * v[0] + A[1][k] * v[1] + A[2][k] * v[2]); }
	});
}