// Movement from physics, written down as keyframes: falling, throwing, collapsing, swinging and ragdolls.
import { anglesOf } from './contact.mjs';

const round = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), D = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, n) => [a[0] * n, a[1] * n, a[2] * n], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const GRAVITY = 9.81 * 16; // Units per second squared

// Turns are quaternions [x, y, z, w]
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
const qinv = ([x, y, z, w]) => [-x, -y, -z, w];
const qaxis = (axis, angle) => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
// The rotation of the app is -Z, then -X, then -Y
export const fromAngles = ([x, y, z]) => qmul(qmul(qaxis([0, 0, 1], -z * D), qaxis([1, 0, 0], -x * D)), qaxis([0, 1, 0], -y * D));
export const toAngles = (q) => anglesOf(qrot(q, [1, 0, 0]), qrot(q, [0, 1, 0]), qrot(q, [0, 0, 1]));

// The same numbers on every run
export function randomOf(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

const CORNERS = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])));
// Boxes that fall on the ground and push each other. half: half of the size, mid: middle of the box seen from the position
export function simulate(bodies, { ground, seconds, fps, bounce, friction }) {
	const steps = 24, dt = 1 / (fps * steps), tracks = bodies.map(() => []), frames = Math.ceil(seconds * fps);
	for (const b of bodies) { const [x, y, z] = b.half; b.inertia = [(y * y + z * z) / 3, (x * x + z * z) / 3, (x * x + y * y) / 3].map((v) => Math.max(v, 0.05)); b.c = add(b.pos, qrot(b.q, b.mid)); b.r = Math.min(x, y, z); b.still = 0; }
	const turned = (b, v) => { const l = qrot(qinv(b.q), v); return qrot(b.q, [l[0] / b.inertia[0], l[1] / b.inertia[1], l[2] / b.inertia[2]]); };
	const push = (b, r, j) => { b.v = add(b.v, j); b.w = add(b.w, turned(b, cross(r, j))); };
	const contact = (b, r, n, other, ro, depth) => {
		const vel = () => { const a = add(b.v, cross(b.w, r)); return other ? sub(a, add(other.v, cross(other.w, ro))) : a; };
		const mass = (dir) => 1 + dot(cross(turned(b, cross(r, dir)), r), dir) + (other ? 1 + dot(cross(turned(other, cross(ro, dir)), ro), dir) : 0);
		const v = vel(), vn = dot(v, n); let jn = 0;
		if (vn < 0) { jn = (-vn * (1 + (vn < -24 ? bounce : 0))) / mass(n); push(b, r, mul(n, jn)); if (other) push(other, ro, mul(n, -jn)); }
		const v2 = vel(), t = sub(v2, mul(n, dot(v2, n))), tl = len(t); if (tl > 1e-6 && jn > 0) { const dir = mul(t, 1 / tl), jt = Math.min(tl / mass(dir), friction * jn); push(b, r, mul(dir, -jt)); if (other) push(other, ro, mul(dir, jt)); }
		const out = Math.max(0, depth - 0.02) * 0.2; b.c = add(b.c, mul(n, other ? out / 2 : out)); if (other) other.c = sub(other.c, mul(n, out / 2));
	};
	for (let f = 0; f <= frames; f++) {
		bodies.forEach((b, i) => tracks[i].push({ pos: sub(b.c, qrot(b.q, b.mid)), q: b.q }));
		for (let s = 0; s < steps; s++) for (const b of bodies) {
			if (f < (b.delay ?? 0) || b.still > fps * steps * 0.35) continue;
			b.v[2] -= GRAVITY * dt; b.c = add(b.c, mul(b.v, dt)); const w = len(b.w); if (w > 1e-6) b.q = qmul(qaxis(mul(b.w, 1 / w), w * dt), b.q); const l = Math.hypot(...b.q); b.q = b.q.map((v) => v / l);
			const down = CORNERS.map((k) => qrot(b.q, [k[0] * b.half[0], k[1] * b.half[1], k[2] * b.half[2]])).filter((r) => b.c[2] + r[2] <= ground); let touches = down.length;
			// All corners are solved together, otherwise a flat landing would push the box to one side
			for (let n = down.length ? 6 : 0; n > 0; n--) { const v0 = b.v, w0 = b.w; let dv = [0, 0, 0], dw = [0, 0, 0]; for (const r of down) { b.v = v0; b.w = w0; contact(b, r, [0, 0, 1], null, null, n === 6 ? (ground - b.c[2] - r[2]) / down.length : 0); dv = add(dv, sub(b.v, v0)); dw = add(dw, sub(b.w, w0)); } b.v = add(v0, mul(dv, 1 / down.length)); b.w = add(w0, mul(dw, 1 / down.length)); }
			for (const o of bodies) { if (o === b || Math.abs(o.c[0] - b.c[0]) > 200) continue; const d = sub(b.c, o.c), l2 = len(d), reach = b.r + o.r; if (l2 < reach && l2 > 1e-4) { const n = mul(d, 1 / l2); contact(b, mul(n, -b.r), n, o, mul(n, o.r), reach - l2); o.still = len(b.v) > 20 ? 0 : o.still; touches++; } }
			if (touches) { b.v = mul(b.v, 1 - 0.4 * dt); b.w = mul(b.w, 1 - 2.5 * dt); }
			b.still = touches >= 3 && len(b.v) < 6 && len(b.w) < 0.4 ? b.still + 1 : 0;
		}
	}
	return tracks;
}

export function registerPhysics({ tool, call, str, num, bool, id, rig }) {
	const point = { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, size = { anyOf: [{ type: 'number' }, point], description: 'Size of the object in units, or [x, y, z]. 16, a block, by default' };
	const fpsOf = async () => (await call('status')).project.tempo ?? 24;
	const keep = async (run) => { const { project } = await call('status'); try { return await run(); } finally { await call('timeline', { frame: project.frame }); } };
	const local = (m, p) => { const q = sub(p, m.slice(12, 15)), r = [0, 4, 8].map((k) => m.slice(k, k + 3)), s = r.map((v) => dot(v, v) || 1); return r.map((v, i) => dot(q, v) / s[i]); };
	// Blocks stand on their corner or middle, so the middle of the box is measured from the position
	const body = async (who, dims, middle) => {
		const { object: o, parent_matrix: m } = await call('get_object', { id: who }), half = (Array.isArray(dims) ? dims : [dims, dims, dims]).map((v, i) => Math.max(0.5, (v / 2) * Math.abs(o.scale[i] ?? 1)));
		return { id: o.id, name: o.name, m, half, mid: middle ?? [0, 0, o.type === 'block' || o.type === 'character' || o.type === 'char' || o.type === 'special_block' ? half[2] : 0], pos: o.world_position, q: fromAngles(o.rotation), v: [0, 0, 0], w: [0, 0, 0] };
	};
	// Writes only the frames that are needed
	const bake = async (b, track, start) => {
		const list = []; let last; for (const [i, t] of track.entries()) { const p = local(b.m, t.pos), r = toAngles(t.q).map((v, k) => (last ? v + 360 * Math.round((last[k] - v) / 360) : v)); last = r; list.push({ frame: start + i, values: { POS_X: round(p[0]), POS_Y: round(p[1]), POS_Z: round(p[2]), ROT_X: round(r[0]), ROT_Y: round(r[1]), ROT_Z: round(r[2]) }, transition: 'linear' }); }
		let end = list.length - 1; while (end > 1 && Object.entries(list[end].values).every(([k, v]) => Math.abs(v - list[end - 1].values[k]) < 0.01)) end--;
		const { object } = await call('get_object', { id: b.id }), old = object.keyframes.filter((f) => f >= start && f <= start + track.length); if (old.length) await call('remove_keyframes', { id: b.id, frames: old }); if (start > 0 && !object.keyframes.some((f) => f < start)) await call('set_keyframes', { id: b.id, keyframes: [{ frame: 0, values: list[0].values, transition: 'instant' }] });
		for (let i = 0; i <= end; i += 250) await call('set_keyframes', { id: b.id, keyframes: list.slice(i, Math.min(end + 1, i + 250)) }); return start + end;
	};

	tool('physics', 'Lets objects move by physics and writes the movement as normal keyframes: they fall, tumble, bounce, hit each other and lie still on the ground. fall drops them, throw gives them a speed or lets them land on a target, collapse breaks a stack from the bottom, and explode blows them away from a point. Objects are boxes, and the ground is flat.', {
		ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 60, description: 'Ids or names of the objects' }, mode: { type: 'string', enum: ['fall', 'throw', 'collapse', 'explode'] }, start: num('First frame'), seconds: num('Longest time, 4 by default'), size, ground: num('Height of the ground, 0 by default'),
		velocity: { ...point, description: 'For throw: speed in units per second' }, target: { ...point, description: 'For throw: place to land on' }, height: num('For throw: how high it goes above the start, 24 by default'), center: { ...point, description: 'For explode: place of the explosion' }, power: num('For explode and collapse, 1 is normal'), spin: num('How much they turn, 1 is normal'), bounce: num('0 is a bag of sand, 0.35 is a block and 0.8 is a ball'), friction: num('0.5 by default'), seed: num('Another number gives another result'),
	}, ['ids', 'mode', 'start'], async ({ ids, mode, start, seconds = 4, size: dims = 16, ground = 0, velocity, target, height = 24, center, power = 1, spin = 1, bounce = 0.35, friction = 0.5, seed = 1 }) => keep(async () => {
		await call('timeline', { frame: start }); const fps = await fpsOf(), random = randomOf(seed), any = (n) => (random() * 2 - 1) * n, bodies = []; for (const one of ids) bodies.push(await body(one, dims)); if (seconds > 30) throw new Error('seconds must be 30 or less');
		const mid = bodies.reduce((a, b) => add(a, mul(b.pos, 1 / bodies.length)), [0, 0, 0]), low = Math.min(...bodies.map((b) => b.pos[2]));
		for (const b of bodies) {
			b.w = [any(1.2), any(1.2), any(0.8)].map((v) => v * spin);
			if (mode === 'throw') { if (target) { const up = Math.max(height, target[2] - b.pos[2] + 4), vz = Math.sqrt(2 * GRAVITY * up), t = vz / GRAVITY + Math.sqrt((2 * Math.max(0, up - (target[2] - b.pos[2]))) / GRAVITY); b.v = [(target[0] - b.pos[0]) / t, (target[1] - b.pos[1]) / t, vz]; } else if (velocity) b.v = [...velocity]; else throw new Error('Give a target or a velocity'); b.w = add(b.w, mul(cross([0, 0, 1], b.v), 0.04 * spin)); }
			if (mode === 'explode') { const d = sub(add(b.pos, [0, 0, b.half[2]]), center ?? [mid[0], mid[1], low - 8]), l = Math.max(len(d), 4); b.v = add(mul(d, (220 * power) / l / Math.max(1, l / 48)), [any(25), any(25), 90 * power * (0.6 + random() * 0.6)]); b.w = [any(9), any(9), any(6)].map((v) => v * spin * power); }
			if (mode === 'collapse') { b.delay = Math.round(((b.pos[2] - low) / 16) * 0.8 + random() * 3); const d = sub(b.pos, mid); b.v = [d[0] * 0.6 * power + any(14), d[1] * 0.6 * power + any(14), 0]; b.w = [any(3), any(3), any(1.5)].map((v) => v * spin); }
		}
		const tracks = simulate(bodies, { ground, seconds, fps, bounce, friction }), ends = []; for (const [i, b] of bodies.entries()) ends.push({ id: b.id, rests_at: tracks[i].at(-1).pos.map(round), last: await bake(b, tracks[i], start) });
		return { ok: true, mode, last: Math.max(...ends.map((e) => e.last)), objects: ends };
	}));

	tool('swing_physics', 'Lets something hang and swing by physics, such as a lamp, a sign, a rope or a tail: it swings out slowly, and follows when its parent moves. The object turns around its own position, so the position must be at the top.', {
		id, part: str('Body part that hangs, such as a tail'), start: num('First frame'), end: num('Last frame'), length: num('Length in units, longer swings slower. 24 by default'), push: num('Angle at the start in degrees, 25 by default'), direction: num('Direction of the push in degrees, 0 is +Y'), damping: num('0 swings forever, 1 stops within a few swings. 0.3 by default'), limit: num('Largest angle, 80 by default'),
	}, ['id', 'start', 'end'], async ({ id: who, part, start, end, length = 24, push = 25, direction = 0, damping = 0.3, limit = 80 }) => keep(async () => {
		if (end <= start || end - start > 2400) throw new Error('end must be after start, with at most 2400 frames'); const fps = await fpsOf(), { object } = await call('get_object', { id: who, part }), follow = object.parent !== undefined || part !== undefined, track = [], step = Math.max(1, Math.ceil((end - start) / 240));
		// Places of the top in the world, for the pull when the parent moves
		if (follow) for (let f = start; f <= end; f += step) { await call('timeline', { frame: f }); const o = await call('get_object', { id: who, part }); track.push([f, o.object.world_position, o.parent_matrix]); }
		const at = (f) => { if (track.length < 2) return [0, 0, 0]; const i = clamp(Math.floor((f - start) / step), 0, track.length - 2), u = clamp((f - track[i][0]) / step, 0, 1); return track[i][1].map((v, k) => v + (track[i + 1][1][k] - v) * u); };
		let a = [Math.cos(direction * D) * push * D, Math.sin(direction * D) * push * D], v = [0, 0]; const g = GRAVITY / length, n = 20, dt = 1 / (fps * n), keyframes = [];
		for (let f = start; f <= end; f++) {
			const base = track.length ? track[clamp(Math.round((f - start) / step), 0, track.length - 1)][2] : undefined, tilt = [a[0], a[1]];
			// Directions of the swing in the space of the parent
			let dir = [Math.sin(tilt[1]), Math.sin(tilt[0]), -Math.cos(Math.min(1.4, Math.hypot(...tilt)))]; if (base) { const r = [0, 4, 8].map((k) => base.slice(k, k + 3)).map((w) => mul(w, 1 / (len(w) || 1))); dir = r.map((w) => dot(w, dir)); }
			const up = mul(dir, -1 / len(dir)), rx = Math.asin(clamp(up[1], -1, 1)) / D, ry = Math.atan2(up[0], up[2]) / D; if (!Number.isFinite(rx + ry)) throw new Error('The movement could not be calculated');
			if ((f - start) % 2 === 0 || f === end) keyframes.push({ frame: f, values: { ROT_X: round(clamp(-rx, -limit, limit)), ROT_Y: round(clamp(-ry, -limit, limit)) }, transition: 'linear' });
			const h = 1, p0 = at(f - h), p1 = at(f), p2 = at(f + h), acc = [0, 1].map((k) => ((p2[k] - 2 * p1[k] + p0[k]) * fps * fps) / (h * h)); for (let i = 0; i < n; i++) for (const [k, pull] of [[0, acc[1]], [1, acc[0]]]) { v[k] += (-g * Math.sin(a[k]) - (pull / length) * Math.cos(a[k]) - v[k] * damping * 2) * dt; a[k] = clamp(a[k] + v[k] * dt, -1.4, 1.4); }
		}
		for (let i = 0; i < keyframes.length; i += 250) await call('set_keyframes', { id: who, part, keyframes: keyframes.slice(i, i + 250) }); return { ok: true, start, end, keyframes: keyframes.length };
	}));

	tool('ragdoll', 'Lets a character go limp: it is thrown or falls, tumbles over the ground and lies still, and the arms, legs and head swing along. For deaths, hits and explosions.', {
		id, start: num('First frame'), velocity: { ...point, description: 'Speed in units per second, [0, -60, 50] is a hit from the front. Falls over without it' }, seconds: num('3 by default'), ground: num('Height of the ground, 0 by default'), spin: num('1 is normal'), looseness: num('How much arms and legs swing, 1 is normal'), seed: num('Another number gives another fall'),
	}, ['id', 'start'], async ({ id: who, start, velocity, seconds = 3, ground = 0, spin = 1, looseness = 1, seed = 1 }) => keep(async () => {
		await call('timeline', { frame: start }); const fps = await fpsOf(), random = randomOf(seed), any = (n) => (random() * 2 - 1) * n, b = await body(who, [8, 7, 30], undefined), { object } = await call('get_object', { id: who }), rest = {};
		for (const p of ['head', 'left_arm', 'right_arm', 'left_leg', 'right_leg']) if (object.parts?.includes(p)) rest[p] = (await call('get_object', { id: who, part: p })).values ?? {}; if (!Object.keys(rest).length) throw new Error('This tool needs a character with the usual arms and legs');
		const back = qrot(b.q, [0, -1, 0]); b.v = velocity ? [...velocity] : mul(back, 14); const axis = cross([0, 0, 1], b.v), l = len(axis) || 1; b.w = add(mul(axis, ((velocity ? 2.2 : 1.6) * spin) / l), [0, 0, any(1.2) * spin]);
		const [track] = simulate([b], { ground, seconds, fps, bounce: 0.15, friction: 0.7 }), last = await bake(b, track, start), limp = {};
		const S = { head: [0, 45, 0.5], left_arm: [-25, 130, 1], right_arm: [-25, 130, 1], left_leg: [0, 70, 0.8], right_leg: [0, 70, 0.8] }, state = {};
		for (const p of Object.keys(rest)) { limp[p] = []; const r = rest[p]; state[p] = { a: [(r.ROT_X ?? 0) * D, (r.ROT_Y ?? 0) * D], v: [any(3), any(2)], z: r.ROT_Z ?? 0, b: r.BEND_ANGLE_X ?? 0, to: p.endsWith('arm') ? -10 - random() * 45 : p.endsWith('leg') ? 8 + random() * 45 : 0 }; }
		for (let f = 0; f < track.length; f++) {
			const q = track[f].q, p0 = track[Math.max(0, f - 1)].pos, p1 = track[f].pos, p2 = track[Math.min(track.length - 1, f + 1)].pos, acc = [0, 1, 2].map((k) => clamp((p2[k] - 2 * p1[k] + p0[k]) * fps * fps, -1500, 1500)), pull = qrot(qinv(q), sub([0, 0, -GRAVITY], mul(acc, 0.8)));
			for (const [p, s] of Object.entries(state)) {
				const [mid, max, loose] = S[p], head = p === 'head' ? -1 : 1, side = p.startsWith('left') ? 1 : p.startsWith('right') ? -1 : 0;
				for (let i = 0; i < 12; i++) { const dt = 1 / (fps * 12), k = (looseness * loose) / 11, want = [-pull[1] * Math.cos(s.a[0]) * k * head - pull[2] * -Math.sin(s.a[0]) * k * head, (-pull[0] * k * head) * 0.6]; s.v[0] += (want[0] - (s.a[0] - mid * D) * 6 - s.v[0] * 5) * dt; s.v[1] += (want[1] - (s.a[1] - side * 12 * D) * 14 - s.v[1] * 6) * dt; s.a = s.a.map((v, j) => v + s.v[j] * dt); const top = max * D, wide = (p === 'head' ? 30 : 75) * D; if (Math.abs(s.a[0]) > top) { s.a[0] = Math.sign(s.a[0]) * top; s.v[0] *= -0.2; } if (Math.abs(s.a[1]) > wide) { s.a[1] = Math.sign(s.a[1]) * wide; s.v[1] *= -0.2; } }
				s.b += (s.to - s.b) * 0.08; if (f % 2 === 0 || f === track.length - 1) limp[p].push({ frame: start + f, values: { ROT_X: round(s.a[0] / D), ROT_Y: round(s.a[1] / D), ROT_Z: round(s.z * Math.max(0, 1 - f / 12)), ...(p === 'head' ? {} : { BEND_ANGLE_X: round(s.b) }) }, transition: 'linear' });
			}
		}
		for (const [part, keyframes] of Object.entries(limp)) for (let i = 0; i < keyframes.length; i += 250) await call('set_keyframes', { id: who, part, keyframes: keyframes.slice(i, i + 250) });
		return { ok: true, last, rests_at: track.at(-1).pos.map(round), tip: 'Look at it with render_frames. Another seed gives another fall' };
	}));
}
