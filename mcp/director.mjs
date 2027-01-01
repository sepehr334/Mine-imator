// Tools for big projects and character rigs: finding objects, faces, hands with IK, skin light, film lights and lenses.
import path from 'node:path';
import { cp, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { lookRotation } from './studio.mjs';

const round = (n) => Math.round(n * 1000) / 1000;
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, n) => a.map((v) => v * n);

// Position under a parent from a position in the world. The matrix has its axes in rows and the position last
function toLocal(m, point) {
	const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m;
	const [px, py, pz] = sub(point, [x, y, z]);
	const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
	if (Math.abs(det) < 1e-9) throw new Error('The parent of the object has no size, so a place in the world can not be used');
	return [
		(px * (e * i - f * h) + py * (f * g - d * i) + pz * (d * h - e * g)) / det,
		(px * (c * h - b * i) + py * (a * i - c * g) + pz * (b * g - a * h)) / det,
		(px * (b * f - c * e) + py * (c * d - a * f) + pz * (a * e - b * d)) / det,
	].map(round);
}

// Changes to a face, relative to how the face looks on the first frame.
// open: height of the eyes, pupil: size of the pupils, brow: height of the eyebrows, tilt: degrees, positive is angry, look: [side, up]
const FACES = {
	neutral: {},
	angry: { open: 0.8, brow: -0.45, tilt: 14, pupil: 0.9 },
	furious: { open: 1.15, brow: -0.6, tilt: 20, pupil: 0.65 },
	sad: { open: 0.75, brow: 0.15, tilt: -14, look: [0, -0.25] },
	worried: { open: 1.1, brow: 0.4, tilt: -12, pupil: 0.9 },
	surprised: { open: 1.5, brow: 0.35, pupil: 0.75 },
	scared: { open: 1.45, brow: 0.3, tilt: -12, pupil: 0.55 },
	happy: { open: 0.7, brow: 0.45, tilt: -3 },
	suspicious: { open: 0.5, brow: -0.4, tilt: 6 },
	tired: { open: 0.45, brow: -0.1, tilt: -6, look: [0, -0.2] },
	determined: { open: 0.85, brow: -0.35, tilt: 9 },
	closed: { open: 0.0005 },
};

// Side is toward the left of the picture, seen from the camera. Distances are for a head in a room
const MOODS = {
	warm_room: { key: ['#FFC98A', 2.1], fill: ['#8FA6FF', 0.35], rim: ['#FFB060', 2.2], key_at: [-42, 46, 26], text: 'Lamp light with a blue fill, for taverns and houses' },
	interview: { key: ['#FFF0DC', 1.5], fill: ['#DCE8FF', 0.6], rim: ['#FFFFFF', 1.6], key_at: [-40, 50, 24], text: 'Clear and friendly' },
	dramatic: { key: ['#FFE2BE', 2.6], fill: ['#5C74C8', 0.12], rim: ['#FFFFFF', 2.4], key_at: [-62, 14, 24], text: 'Half of the face is dark' },
	moonlight: { key: ['#9DB8FF', 2], fill: ['#3C4FA8', 0.3], rim: ['#CFE0FF', 2.6], key_at: [-46, 36, 46], text: 'Cold night' },
	villain: { key: ['#FF6A4A', 1.5], fill: ['#3A2C80', 0.3], rim: ['#FF2E2E', 2.8], key_at: [-30, 44, -14], text: 'Red light from below' },
	teal_orange: { key: ['#FFB273', 2], fill: ['#2BA8B8', 0.5], rim: ['#36D6E8', 2.4], key_at: [-46, 42, 24], text: 'Colors of action films' },
	soft: { key: ['#FFF6EC', 1.1], fill: ['#FFF6EC', 0.8], rim: ['#FFFFFF', 1], key_at: [-26, 54, 24], text: 'Almost no shadows' },
};

// SUBSURFACE is how deep light goes, in units. Lights without shadows shine through everything that has any
const SKINS = {
	skin: { SUBSURFACE: 0.18, SUBSURFACE_RADIUS_RED: 1, SUBSURFACE_RADIUS_GREEN: 0.35, SUBSURFACE_RADIUS_BLUE: 0.2, SUBSURFACE_COLOR: '#FFC2AC' },
	pale_skin: { SUBSURFACE: 0.25, SUBSURFACE_RADIUS_RED: 1, SUBSURFACE_RADIUS_GREEN: 0.45, SUBSURFACE_RADIUS_BLUE: 0.35, SUBSURFACE_COLOR: '#FFD2C6' },
	wax: { SUBSURFACE: 0.6, SUBSURFACE_RADIUS_RED: 1, SUBSURFACE_RADIUS_GREEN: 0.7, SUBSURFACE_RADIUS_BLUE: 0.35, SUBSURFACE_COLOR: '#FFE9C4' },
	leaves: { SUBSURFACE: 0.6, SUBSURFACE_RADIUS_RED: 0.5, SUBSURFACE_RADIUS_GREEN: 1, SUBSURFACE_RADIUS_BLUE: 0.2, SUBSURFACE_COLOR: '#D6FFA8' },
	slime: { SUBSURFACE: 1, SUBSURFACE_RADIUS_RED: 0.4, SUBSURFACE_RADIUS_GREEN: 1, SUBSURFACE_RADIUS_BLUE: 0.5, SUBSURFACE_COLOR: '#B4FFA8' },
	ice: { SUBSURFACE: 0.8, SUBSURFACE_RADIUS_RED: 0.4, SUBSURFACE_RADIUS_GREEN: 0.8, SUBSURFACE_RADIUS_BLUE: 1, SUBSURFACE_COLOR: '#C8ECFF' },
	none: { SUBSURFACE: 0 },
};

const LIMBS = { left_arm: /^left[ _]?arm$/i, right_arm: /^right[ _]?arm$/i, left_leg: /^left[ _]?leg$/i, right_leg: /^right[ _]?leg$/i };
const DEFAULTS = { SCA_X: 1, SCA_Y: 1, SCA_Z: 1 };
const read = (values, name) => values[name] ?? DEFAULTS[name] ?? 0;

export function registerDirector({ tool, call, str, num, bool, vec, map, id }) {
	const READ = { readOnlyHint: true };
	const pick = (o, description) => ({ type: 'string', enum: Object.keys(o), description });
	const ease = str('Movement after this keyframe, such as easeinoutquad, easeoutquad, linear or instant');
	const place = { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }] };
	const posOf = ([x, y, z]) => ({ POS_X: round(x), POS_Y: round(y), POS_Z: round(z) });

	async function onFrame(frame, run) {
		const { project } = await call('status');
		if (frame !== undefined) await call('timeline', { frame });
		try { return await run(); } finally { if (frame !== undefined) await call('timeline', { frame: project.frame }); }
	}

	// The whole scene with names of body parts and quick ways to walk through it
	async function loadScene() {
		const { objects } = await call('scene', { include_parts: true });
		const byId = new Map(objects.map((o) => [o.id, o]));
		const children = new Map();
		for (const o of objects) {
			o.label = (o.part ?? o.name ?? '').trim() || o.type;
			if (!children.has(o.parent)) children.set(o.parent, []);
			children.get(o.parent).push(o);
		}
		const pathOf = (o) => { const names = []; for (let n = o; n; n = byId.get(n.parent)) names.unshift(n.label); return names.join('/'); };
		const below = (root) => { const all = []; const walk = (o) => { for (const c of children.get(o.id) ?? []) { all.push(c); walk(c); } }; walk(root); return all; };
		const find = async (key) => byId.get(key) ?? byId.get((await call('get_object', { id: key })).object.id);
		return { objects, byId, children, pathOf, below, find };
	}

	async function write(who, frame, values, transition) {
		const { object } = await call('get_object', { id: who });
		// On an object without animation the first keyframe would also change the time before it
		if (frame === undefined) return call('update_object', { id: who, values });
		if (!object.keyframes.length && frame > 0) await call('set_keyframes', { id: who, keyframes: [{ frame: 0, values: {} }] });
		return call('set_keyframes', { id: who, keyframes: [{ frame, values, transition }] });
	}

	async function pointOf(target, lift) {
		if (Array.isArray(target)) return target;
		const { object } = await call('get_object', { id: target });
		if (lift === undefined) return object.world_position;
		return add(object.world_position, [0, 0, lift]);
	}

	// ---------- Finding things ----------

	tool('find_objects', 'Finds objects and body parts in a project of any size, with their path. Use it instead of get_scene in projects with many objects. Every tool also accepts a path such as Steve/Eyes/Eyebrows as an id, and steps in between can be left out.', {
		name: str('Part of the name'), type: str('Type such as model, character, model_part, spot_light, point_light, camera, camera_effect, folder or item'), inside: str('Only under this object'),
		animated: bool('Only objects with more than one keyframe'), hidden: bool('Only hidden, or only visible objects'), limit: num('50 by default'),
	}, [], async ({ name, type, inside, animated, hidden, limit = 50 }) => {
		const scene = await loadScene();
		const list = inside ? scene.below(await scene.find(inside)) : scene.objects;
		const wanted = (type ?? '').replace(/_/g, '');
		const found = list.filter((o) => (!name || o.label.toLowerCase().includes(name.toLowerCase())) && (!type || o.type.replace(/_/g, '') === wanted)
			&& (animated === undefined || (o.keyframes.length > 1) === animated) && (hidden === undefined || o.hidden === hidden));
		return { ok: true, found: found.length, objects: found.slice(0, limit).map((o) => ({
			id: o.id, type: o.type, path: scene.pathOf(o), world_position: o.world_position, hidden: o.hidden || undefined, keyframes: o.keyframes.length || undefined,
		})) };
	}, READ);
	tool('object_tree', 'Shows what is inside an object or the project as an outline, to understand how a rig or a set is built.', { id: str('Object to show, or nothing for the whole project'), depth: num('Levels to show, 3 by default') }, [], async ({ id: who, depth = 3 }) => {
		const scene = await loadScene();
		const lines = [];
		const show = (o, level) => {
			if (lines.length >= 400) return;
			const inner = scene.children.get(o.id) ?? [];
			lines.push(`${'  '.repeat(level)}${o.label} [${o.type}] ${o.id}${o.keyframes.length ? ` ${o.keyframes.length} keyframes` : ''}${o.hidden ? ' hidden' : ''}${level === depth && inner.length ? ` (${inner.length} inside)` : ''}`);
			if (level < depth) for (const c of inner) show(c, level + 1);
		};
		if (who) show(await scene.find(who), 0);
		else for (const o of scene.objects) if (!scene.byId.has(o.parent)) show(o, 0);
		return { ok: true, tree: lines.join('\n'), cut: lines.length >= 400 || undefined };
	}, READ);
	tool('copy_project', 'Copies a project folder, so that a project from an older version can be opened and changed without touching the original.', {
		path: str('Full path of the .miproject file'), folder: str('Full path of the new folder, which must not exist'),
	}, ['path', 'folder'], async ({ path: file, folder }) => {
		if (!/\.miproject$/i.test(file) || !existsSync(file)) throw new Error('The .miproject file was not found');
		const from = path.resolve(path.dirname(file));
		const to = path.resolve(folder);
		if (existsSync(to) && (await readdir(to)).length) throw new Error('The new folder already has files');
		if ((to + path.sep).startsWith(from + path.sep)) throw new Error('The new folder must be outside the project');
		await mkdir(to, { recursive: true });
		await cp(from, to, { recursive: true, errorOnExist: true, force: false });
		return { ok: true, file: path.join(to, path.basename(file)) };
	});

	// ---------- Rigs ----------

	const isControl = (o) => /\bIK\b/i.test(o.label) && o.type !== 'model_part' || /angle \(ignore\)/i.test(o.label);

	async function limbsOf(scene, root) {
		const limbs = {};
		for (const o of scene.below(root)) {
			if (o.type !== 'model_part') continue;
			for (const [name, rule] of Object.entries(LIMBS)) {
				if (limbs[name] || !rule.test(o.label)) continue;
				const { values } = await call('get_object', { id: o.id });
				limbs[name] = { part: o.id, target: values.IK_TARGET, angle_target: values.IK_TARGET_ANGLE };
			}
		}
		return limbs;
	}

	// Parts of a face made of objects, which are found by their usual names
	function faceOf(scene, root) {
		const all = scene.below(root);
		const first = (...rules) => { for (const rule of rules) { const o = all.find((c) => rule.test(c.label)); if (o) return o; } return undefined; };
		return {
			eyes: first(/^eyes$/i, /^eyes?\b.*(control|all|main)/i), lids: first(/eye ?lids?/i), pupils: first(/^pupils?\b/i, /^iris(es)?\b/i),
			brows: first(/^eye ?brows\b/i, /^brows\b/i), left_brow: first(/^(l|left)[ ._-]*eye ?brow/i, /eye ?brow[ ._-]*(l|left)$/i), right_brow: first(/^(r|right)[ ._-]*eye ?brow/i, /eye ?brow[ ._-]*(r|right)$/i),
			mouth: first(/^mouth/i),
		};
	}

	async function needFace(who) {
		const scene = await loadScene();
		const face = faceOf(scene, await scene.find(who));
		if (!face.eyes && !face.pupils && !face.brows && !face.left_brow) throw new Error('This character has no face made of objects, its eyes are only painted on the skin. Duplicate a character that has a face rig, or import one as .miobject and attach it to the head');
		return face;
	}

	// How the face looks on the first frame
	const baseOf = (o) => call('get_object', { id: o.id }).then((r) => r.values);

	tool('inspect_rig', 'Shows how a character can be controlled: its arms and legs, the IK controls of its hands and feet, and the parts of its face. Use this first on characters made from models.', { id }, ['id'], async ({ id: who }) => {
		const scene = await loadScene();
		const root = await scene.find(who);
		const name = (key) => (scene.byId.get(key) ? { id: key, path: scene.pathOf(scene.byId.get(key)), world_position: scene.byId.get(key).world_position } : undefined);
		const limbs = await limbsOf(scene, root);
		const face = faceOf(scene, root);
		const body = scene.below(root).filter((o) => o.type === 'model_part' && !/^(outline|hat)$/i.test(o.label)).map((o) => ({ part: o.label, id: o.id }));
		return {
			ok: true, body: body.slice(0, 60),
			limbs: Object.fromEntries(Object.entries(limbs).map(([k, v]) => [k, v.target ? { part: v.part, ik_control: name(v.target), elbow_or_knee: name(v.angle_target) } : { part: v.part, note: 'No IK. Rotate it, or use setup_ik' }])),
			face: Object.fromEntries(Object.entries(face).filter(([, o]) => o).map(([k, o]) => [k, { id: o.id, name: o.label }])),
			tips: 'Move a limb with IK using move_limb, because its own rotation is ignored. Turn the head by rotating its part. Use face_expression, blink and look_eyes for the face.',
		};
	}, READ);

	const addIk = async ({ id: who, limbs }) => {
		const scene = await loadScene();
		const root = await scene.find(who);
		const have = await limbsOf(scene, root);
		const missing = limbs.filter((l) => !have[l]);
		if (missing.length) throw new Error(`The object has no part named ${missing.join(', ')}`);
		const todo = limbs.filter((l) => !have[l].target);
		const made = {};
		if (todo.length) {
			const { object: { id: folder } } = await call('create_object', { type: 'folder', name: 'IK controls', parent: root.id });
			for (const limb of todo) {
				const { object, parent_matrix: m } = await call('get_object', { id: have[limb].part });
				const arm = limb.endsWith('arm');
				const axis = (i) => { const v = m.slice(i * 4, i * 4 + 3); const l = Math.hypot(...v) || 1; return mul(v, 1 / l); };
				const size = Math.hypot(...m.slice(8, 11)) || 1;
				const end = add(object.world_position, mul(axis(2), -(arm ? 9 : 11.5) * size));
				const bendTo = add(add(object.world_position, mul(axis(2), -5 * size)), mul(axis(1), (arm ? -10 : 10) * size));
				const ids = [];
				for (const [suffix, point] of [['IK', end], ['angle', bendTo]]) {
					const { object: control } = await call('create_object', { type: 'folder', name: `${limb.replace('_', ' ')} ${suffix}`, parent: folder });
					const { parent_matrix: inside } = await call('get_object', { id: control.id });
					await call('update_object', { id: control.id, values: posOf(toLocal(inside, point)) });
					ids.push(control.id);
				}
				const values = { IK_TARGET: ids[0], IK_TARGET_ANGLE: ids[1] };
				const frames = object.keyframes;
				if (frames.length) await call('set_keyframes', { id: object.id, keyframes: frames.map((frame) => ({ frame, values })) });
				else await call('update_object', { id: object.id, values });
				made[limb] = { ik_control: ids[0], elbow_or_knee: ids[1] };
			}
		}
		return { ok: true, added: made, had_ik: limbs.filter((l) => !todo.includes(l)) };
	};
	tool('setup_ik', 'Adds IK controls to the arms or legs of a character, so that a hand or foot stays on a place or follows an object while the body moves.', {
		id, limbs: { type: 'array', items: { type: 'string', enum: Object.keys(LIMBS) }, minItems: 1 },
	}, ['id', 'limbs'], addIk);
	tool('move_limb', 'Moves a hand or foot that has IK to a place, another object, or a distance from where it is, for example to grab a cup or put a hand on a table. The arm or leg bends by itself.', {
		id, limb: { type: 'string', enum: Object.keys(LIMBS) }, to: { ...place, description: 'Object to reach, or a point [x, y, z] in the world' }, offset: vec('Distance from that place, or from the place it has now'),
		frame: num('Frame to arrive on'), transition: ease, control: { type: 'string', enum: ['hand', 'elbow'], description: 'elbow moves the control that decides where the elbow or knee points' },
	}, ['id', 'limb'], async ({ id: who, limb, to, offset = [0, 0, 0], frame, transition = 'easeinoutquad', control = 'hand' }) => {
		const scene = await loadScene();
		const found = (await limbsOf(scene, await scene.find(who)))[limb];
		if (!found) throw new Error(`The object has no ${limb}`);
		const key = control === 'hand' ? found.target : found.angle_target;
		if (!key) throw new Error(`The ${limb} has no IK. Use setup_ik first`);
		return onFrame(frame, async () => {
			const { object, parent_matrix: matrix } = await call('get_object', { id: key });
			const point = add(to === undefined ? object.world_position : await pointOf(to), offset);
			await write(key, frame, posOf(toLocal(matrix, point)), transition);
			return { ok: true, control: key, world_position: point.map(round) };
		});
	});
	tool('place_object', 'Moves an object to a place in the world, also when it is attached to a turned or scaled parent.', {
		id, part: str('Body part'), to: { ...place, description: 'Object or point [x, y, z] in the world' }, offset: vec('Distance from that place'), frame: num('Set a keyframe on this frame'), transition: ease,
	}, ['id', 'to'], ({ id: who, part, to, offset = [0, 0, 0], frame, transition }) => onFrame(frame, async () => {
		const { object, parent_matrix: matrix } = await call('get_object', { id: who, part });
		const point = add(await pointOf(to), offset);
		await write(object.id, frame, posOf(toLocal(matrix, point)), transition);
		return { ok: true, id: object.id, world_position: point.map(round) };
	}));
	tool('hide_rig_controls', 'Hides the IK handles of characters in the rendered picture, and keeps them in the quick view for working. Projects from version 2.0 need this, because handles that were hidden in high quality show up in renders now.', {
		id: str('Only this character. By default the whole project'), hidden: bool('true by default, false shows them again'),
	}, [], async ({ id: who, hidden = true }) => {
		const scene = await loadScene();
		const list = (who ? scene.below(await scene.find(who)) : scene.objects).filter(isControl);
		const ids = new Set(list.map((o) => o.id));
		const inList = (o) => { for (let n = scene.byId.get(o.parent); n; n = scene.byId.get(n.parent)) if (ids.has(n.id)) return true; return false; };
		const tops = list.filter((o) => !inList(o)); // It applies to everything inside
		for (const o of tops) await call('set_options', { target: 'object', id: o.id, options: { visible_standard: !hidden, visible_realistic: !hidden } });
		return { ok: true, hidden, groups: tops.length, controls: list.length };
	});

	// ---------- Faces ----------

	tool('face_expression', `Changes the face of a character that has eyes and eyebrows made of objects: ${Object.keys(FACES).join(', ')}. The change is relative to the face on the first frame, so the style of the character is kept.`, {
		id, expression: pick(FACES), frame: num('Frame on which the face is reached'), length: num('Frames the change takes, 5 by default'), strength: num('1 is normal, 0.5 is half'),
		custom: { type: 'object', description: 'Own changes on top of the expression', properties: { open: num('Height of the eyes, 1 is normal'), pupil: num('Size of the pupils'), brow: num('Height of the eyebrows'), tilt: num('Degrees of the eyebrows, positive is angry'), look: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: '[side, up] of the pupils, -1 to 1' } } },
	}, ['id', 'expression'], async ({ id: who, expression, frame, length = 5, strength = 1, custom = {} }) => {
		const face = await needFace(who);
		const e = { open: 1, pupil: 1, brow: 0, tilt: 0, look: [0, 0], ...FACES[expression], ...custom };
		const soft = (v, rest) => rest + (v - rest) * (expression === 'closed' ? 1 : strength);
		const plan = await onFrame(0, async () => {
			const steps = [];
			const plans = [
				[face.eyes, (b) => ({ SCA_Z: Math.max(0.0001, round(read(b, 'SCA_Z') * soft(e.open, 1))) })],
				[face.pupils, (b) => ({ ...(e.look[0] || e.look[1] ? { POS_X: round(read(b, 'POS_X') + soft(e.look[0], 0) * 0.45), POS_Z: round(read(b, 'POS_Z') + soft(e.look[1], 0) * 0.45) } : {}), SCA_X: round(read(b, 'SCA_X') * soft(e.pupil, 1)), SCA_Z: round(read(b, 'SCA_Z') * soft(e.pupil, 1)) })],
				[face.brows, (b) => ({ POS_Z: round(read(b, 'POS_Z') + soft(e.brow, 0)) })],
			];
			if (!face.brows) for (const one of [face.left_brow, face.right_brow]) plans.push([one, (b) => ({ POS_Z: round(read(b, 'POS_Z') + soft(e.brow, 0)), ...browTurn(one, face, b, soft(e.tilt, 0)) })]);
			else for (const one of [face.left_brow, face.right_brow]) plans.push([one, (b) => browTurn(one, face, b, soft(e.tilt, 0))]);
			for (const [o, values] of plans) if (o) steps.push([o.id, values(await baseOf(o))]);
			return steps;
		});
		if (frame === undefined) for (const [who2, values] of plan) await call('update_object', { id: who2, values });
		else {
			const start = Math.max(0, frame - length);
			for (const [who2, values] of plan) {
				if (start < frame) await hold(who2, start);
				await write(who2, frame, values, 'easeinoutquad');
			}
		}
		return { ok: true, expression, changed: Object.entries(face).filter(([, o]) => o).map(([k]) => k) };
	});
	function browTurn(one, face, base, tilt) {
		const left = one === face.left_brow;
		const turned = Math.abs((Math.abs(read(base, 'ROT_Z')) % 360) - 180) < 1; // Mirrored eyebrows turn the other way
		return { ROT_Y: round(read(base, 'ROT_Y') + tilt * (left ? 1 : -1) * (turned ? -1 : 1)) };
	}
	// Keeps what an object looks like on a frame, so a change starts there and not earlier
	async function hold(who, frame, transition = 'easeinoutquad') {
		const { object } = await call('get_object', { id: who });
		if (!object.keyframes.length && frame > 0) await call('set_keyframes', { id: who, keyframes: [{ frame: 0, values: {} }] });
		await call('set_keyframes', { id: who, keyframes: [{ frame, values: {}, transition }] });
	}
	// Open, closed two frames later, and open again
	const blinkOn = async (who, list) => {
		const face = await needFace(who); if (!face.eyes) throw new Error('The face has no object named Eyes');
		for (const f of list) {
			const open = await onFrame(f, async () => read((await call('get_object', { id: face.eyes.id })).values, 'SCA_Z'));
			await hold(face.eyes.id, f, 'easeoutquad');
			await call('set_keyframes', { id: face.eyes.id, keyframes: [{ frame: f + 2, values: { SCA_Z: 0.0001 }, transition: 'linear' }, { frame: f + 3, values: { SCA_Z: 0.0001 }, transition: 'easeoutquad' }, { frame: f + 6, values: { SCA_Z: open }, transition: 'easeinoutquad' }] });
		}
	};
	tool('blink', 'Lets a character with a face rig blink on the given frames, or now and then during a part of the animation.', {
		id, frames: { type: 'array', items: { type: 'number' }, description: 'Frames to blink on' }, start: num('Or the first frame'), end: num('and the last frame'), every: num('with this many frames between blinks, 75 by default'),
	}, ['id'], async ({ id: who, frames, start, end, every = 75 }) => {
		const face = await needFace(who);
		if (!face.eyes) throw new Error('The face has no object named Eyes');
		let list = frames;
		if (!list) {
			if (start === undefined || end === undefined) throw new Error('Give frames, or start and end');
			list = [];
			for (let f = start + Math.round(every / 3), i = 0; f + 5 <= end && i < 200; i++) { list.push(f); f += Math.max(8, Math.round(every * (0.7 + ((i * 37) % 60) / 100))); }
		}
		for (const f of [...list].sort((a, b) => a - b)) {
			// Open, closed two frames later, and open again
			const open = await onFrame(f, async () => read((await call('get_object', { id: face.eyes.id })).values, 'SCA_Z'));
			await hold(face.eyes.id, f, 'easeoutquad');
			await call('set_keyframes', { id: face.eyes.id, keyframes: [{ frame: f + 2, values: { SCA_Z: 0.0001 }, transition: 'linear' }, { frame: f + 3, values: { SCA_Z: 0.0001 }, transition: 'easeoutquad' }, { frame: f + 6, values: { SCA_Z: open }, transition: 'easeinoutquad' }] });
		}
		return { ok: true, frames: list };
	});
	tool('look_eyes', 'Moves the pupils of a character with a face rig. People look with the eyes a few frames before the head turns.', {
		id, side: num('-1 is far to the right of the character, 1 far to its left, 0 is straight ahead'), up: num('-1 is down, 1 is up'), frame: num('Frame to arrive on'), length: num('Frames the movement takes, 3 by default'),
	}, ['id'], async ({ id: who, side = 0, up = 0, frame, length = 3 }) => {
		const face = await needFace(who);
		if (!face.pupils) throw new Error('The face has no object named Pupils');
		const base = await onFrame(0, () => baseOf(face.pupils));
		const width = side * 0.45;
		const values = { POS_X: round(width), POS_Z: round(read(base, 'POS_Z') + up * 0.45) };
		if (frame !== undefined && frame - length >= 0) await hold(face.pupils.id, frame - length, 'easeoutquad');
		await write(face.pupils.id, frame, values, 'easeinoutquad');
		return { ok: true, pupils: face.pupils.id, ...values };
	});

	// ---------- Cameras ----------

	const EFFECT_TYPES = ['fade', 'shake', 'dof', 'bloom', 'lens_dirt', 'grain', 'vignette', 'chromatic_aberration', 'distort', 'light_management', 'color_correction', 'motion_blur'];
	const EFFECT_NAMES = { dof: 'depth of field', lens_dirt: 'lens dirt', chromatic_aberration: 'chromatic', light_management: 'light management', color_correction: 'color correction', motion_blur: 'motion blur' };

	async function findEffect(scene, camera, effect) {
		for (const o of scene.below(camera)) {
			if (o.type.replace('_', '') !== 'cameraeffect') continue;
			const { details } = await call('get_object', { id: o.id, details: true });
			const type = String(details[0].camera_effect_type ?? '').toLowerCase().replace(/ /g, '_');
			if (type === effect || o.label.toLowerCase().includes(EFFECT_NAMES[effect] ?? effect)) return o;
		}
		return undefined;
	}
	tool('camera_effect', 'Changes the values of an effect a camera already has, such as its depth of field or shake, and adds the effect if it is missing. With a frame the change is animated. See add_camera_effect for the values, and get_object for the current ones.', {
		camera: str('Id or name of the camera'), effect: { type: 'string', enum: EFFECT_TYPES }, values: map('Values such as {"CAM_FX_DOF_DEPTH": 60}'), frame: num('Set a keyframe on this frame'), transition: ease,
	}, ['camera', 'effect', 'values'], async ({ camera, effect, values, frame, transition }) => {
		const scene = await loadScene();
		const root = await scene.find(camera);
		const existing = await findEffect(scene, root, effect);
		if (!existing) {
			const { object } = await call('create_object', { type: 'camera_effect', asset: effect, parent: root.id, values });
			return { ok: true, added: true, id: object.id };
		}
		// Without a frame it applies to the whole animation
		if (frame === undefined && existing.keyframes.length) await call('set_keyframes', { id: existing.id, keyframes: existing.keyframes.map((f) => ({ frame: f, values })) });
		else await write(existing.id, frame, values, transition);
		return { ok: true, added: false, id: existing.id };
	});
	tool('frame_shot', 'Points a camera at a character or object as a film shot, with the right distance for the zoom and the rule of thirds. It can cut to the shot, move slowly and focus on the subject.', {
		camera: str('Id or name of the camera'), subject: str('Id or name of the subject'), size: { type: 'string', enum: ['extreme_close_up', 'close_up', 'medium', 'full', 'wide'] },
		angle: num('Degrees around the subject: 0 is in front of it, 90 is its left side, 180 is behind'), pitch: num('Degrees from above, negative looks up from below'), fov: num('40 by default. A smaller number is a longer lens, which flatters faces'),
		side: { type: 'string', enum: ['center', 'left', 'right'], description: 'Where the subject stands in the picture' }, front: num('Direction the subject faces in degrees. By default its own rotation'),
		start: num('First frame of the shot'), end: num('Last frame of the shot'), push: num('Part of the distance the camera moves in until the end, 0.04 is slow and alive'), focus: bool('Blur the background, true by default'), height: num('Height of the point to look at, above the subject'),
	}, ['camera', 'subject', 'size'], async ({ camera, subject, size, angle = 25, pitch = 4, fov = 40, side = 'center', front, start, end, push = 0.04, focus = true, height }) => {
		const scene = await loadScene();
		const lens = await scene.find(camera);
		const who = await scene.find(subject);
		return onFrame(start, async () => {
			const { object } = await call('get_object', { id: who.id });
			const head = scene.below(who).find((o) => o.type === 'model_part' && /^head$/i.test(o.label));
			const headAt = head ? (await call('get_object', { id: head.id })).object.world_position : undefined;
			const tall = { extreme_close_up: 7, close_up: 16, medium: 30, full: 44, wide: 110 }[size];
			const near = size === 'extreme_close_up' || size === 'close_up';
			let look;
			if (height !== undefined) look = add(object.world_position, [0, 0, height]);
			else if (headAt) look = add(headAt, [0, 0, near ? 3 : size === 'medium' ? -2 : -10]);
			else look = add(object.world_position, [0, 0, 8]);
			const turn = ((front ?? object.rotation[2]) + 90 - angle) * (Math.PI / 180);
			const distance = tall / 2 / Math.tan((fov / 2) * (Math.PI / 180));
			const flat = Math.cos(pitch * (Math.PI / 180)) * distance;
			const offset = [Math.cos(turn) * flat, Math.sin(turn) * flat, Math.sin(pitch * (Math.PI / 180)) * distance];
			// Moving the camera and its aim sideways puts the subject on a third
			const shift = side === 'center' ? 0 : tall * 0.3 * (side === 'left' ? 1 : -1);
			const right = mul([Math.sin(turn), -Math.cos(turn), 0], shift);
			const at = (part) => { const from = add(add(look, mul(offset, part)), right); const r = lookRotation(from, add(look, right)); return { ...posOf(from), ROT_X: r[0], ROT_Y: 0, ROT_Z: r[2], CAM_FOV: fov }; };
			const keyframes = [];
			if (start === undefined) await call('update_object', { id: lens.id, values: at(1) });
			else {
				const before = lens.keyframes.filter((f) => f < start).pop();
				if (before !== undefined) await call('set_keyframes', { id: lens.id, keyframes: [{ frame: before, values: {}, transition: 'instant' }] });
				keyframes.push({ frame: start, values: at(1), transition: 'easeinoutsine' });
				if (end !== undefined && end > start) {
					const last = at(1 - push);
					last.ROT_Z = keyframes[0].values.ROT_Z + ((((last.ROT_Z - keyframes[0].values.ROT_Z) % 360) + 540) % 360) - 180;
					keyframes.push({ frame: end, values: last, transition: 'instant' });
				}
				await call('set_keyframes', { id: lens.id, keyframes });
			}
			let effect;
			if (focus) {
				const values = { CAM_FX_DOF_DEPTH: round(distance), CAM_FX_DOF_RANGE: round(Math.max(8, tall * 0.5)), CAM_FX_DOF_FADE_SIZE: round(Math.max(12, tall * 1.2)), CAM_FX_DOF_BLUR_SIZE: near ? 0.02 : 0.012 };
				const existing = await findEffect(scene, lens, 'dof');
				if (!existing) effect = (await call('create_object', { type: 'camera_effect', asset: 'dof', parent: lens.id, values })).object.id;
				else { await write(existing.id, start, values, 'instant'); effect = existing.id; }
			}
			return { ok: true, distance: round(distance), position: add(add(look, offset), right).map(round), focus_effect: effect };
		});
	});

	// ---------- Light ----------

	tool('list_lights', 'Lists every light with its color, strength, range and place, and the sun and sky, to judge and improve the light of a scene. Lights without shadows shine through walls and heads: turn their shadows on with set_object_options.', { near: str('Only lights that reach this object'), frame: num('Frame to look at'), include_hidden: bool('Also hidden lights') }, [], ({ near, frame, include_hidden: all = false }) => onFrame(frame, async () => {
		const scene = await loadScene();
		const point = near ? (await call('get_object', { id: near })).object.world_position : undefined;
		const hiddenAbove = (o) => { for (let n = o; n; n = scene.byId.get(n.parent)) if (n.hidden) return true; return false; };
		const lights = [];
		for (const o of scene.objects) {
			if (!/light$/.test(o.type.replace('_', ''))) continue;
			const hidden = hiddenAbove(o);
			if (hidden && !all) continue;
			const { values: v, details } = await call('get_object', { id: o.id, details: true });
			const range = v.LIGHT_RANGE ?? 250;
			const distance = point ? round(Math.hypot(...sub(o.world_position, point))) : undefined;
			if (distance > range) continue;
			lights.push({ id: o.id, name: o.label, type: o.type, hidden: hidden || undefined, color: v.LIGHT_COLOR ?? '#FFFFFF', strength: v.LIGHT_STRENGTH ?? 1, shadows: details?.[0]?.shadows, range, size: v.LIGHT_SIZE ?? 2, spot_radius: v.LIGHT_SPOT_RADIUS, position: o.world_position, distance });
		}
		const { environment } = await call('get_settings');
		return { ok: true, count: lights.length, lights: lights.slice(0, 120), environment };
	}), READ);
	tool('cinematic_light', `Lights a character like a film does, seen from a camera: a key light, a weak fill and a rim light that separates it from the background. Moods: ${Object.entries(MOODS).map(([k, v]) => `${k}: ${v.text}`).join('. ')}.`, {
		subject: str('Id or name of the character'), camera: str('Id or name of the camera'), mood: pick(MOODS), frame: num('Frame on which the camera and the subject are measured'),
		strength: num('1 is normal'), distance: num('Distance of the lights, 1 is normal. Use less in a small room, so no wall is between'), side: { type: 'string', enum: ['left', 'right'], description: 'Side of the picture the key light comes from' }, softness: num('Size of the lights, 6 by default. Larger makes softer shadows'),
		attach: bool('Let the lights move with the subject'), replace: bool('Hide the lamps near the subject that already light it, or the face gets too bright. They are hidden for the whole animation'),
	}, ['subject', 'camera', 'mood'], ({ subject, camera, mood, frame, strength = 1, distance = 1, side = 'left', softness = 6, attach = false, replace = false }) => onFrame(frame, async () => {
		const scene = await loadScene();
		const who = await scene.find(subject);
		const head = scene.below(who).find((o) => o.type === 'model_part' && /^head$/i.test(o.label));
		const point = head ? add((await call('get_object', { id: head.id })).object.world_position, [0, 0, 3]) : await pointOf(who.id, 20);
		const eye = await pointOf(camera);
		const flat = [eye[0] - point[0], eye[1] - point[1], 0];
		const length = Math.hypot(...flat);
		if (length < 0.5) throw new Error('The camera is right above the subject');
		const to = mul(flat, 1 / length);
		const right = [to[1], -to[0], 0]; // Right in the picture
		const s = MOODS[mood];
		const mirror = side === 'left' ? 1 : -1;
		// Lights close by that already reach the face
		const old = [];
		for (const o of scene.objects) {
			if (!/^(spot|point)_light$/.test(o.type) || o.hidden) continue;
			const gap = Math.hypot(...sub(o.world_position, point));
			if (gap > 110) continue;
			let above = scene.byId.get(o.parent);
			while (above && !above.hidden) above = scene.byId.get(above.parent);
			if (above || gap > ((await call('get_object', { id: o.id })).values.LIGHT_RANGE ?? 250)) continue;
			old.push({ id: o.id, name: o.label, distance: round(gap) });
		}
		if (replace) for (const o of old) await call('update_object', { id: o.id, hidden: true });
		const spots = [['Key', s.key, s.key_at, 42], ['Fill', s.fill, [48, 52, 8], 60], ['Rim', s.rim, [34, -44, 34], 42]];
		const { object: { id: folder } } = await call('create_object', { type: 'folder', name: `Film light ${mood}` });
		const lights = [];
		for (const [name, [color, power], [x, y, z], radius] of spots) {
			const at = add(add(point, mul(right, x * mirror * distance)), add(mul(to, y * distance), [0, 0, z * distance]));
			const { object } = await call('create_object', { type: 'spot_light', name, parent: folder, position: at.map(round), rotation: lookRotation(at, point), values: {
				LIGHT_COLOR: color, LIGHT_STRENGTH: round(power * strength), LIGHT_RANGE: round(Math.hypot(x, y, z) * distance * 2.2), LIGHT_FADE_SIZE: 0.7, LIGHT_SIZE: softness, LIGHT_SPOT_RADIUS: radius, LIGHT_SPOT_SHARPNESS: 0.3,
			} });
			// The app turns shadows off for new lights in projects with many lights, and then a rim light shines through the head
			await call('set_options', { target: 'object', id: object.id, options: { shadows: true } });
			lights.push({ id: object.id, name, position: at.map(round) });
		}
		if (attach) {
			for (const light of lights) {
				await call('update_object', { id: light.id, parent: who.id });
				const { parent_matrix: m } = await call('get_object', { id: light.id });
				const a = toLocal(m, light.position);
				await call('update_object', { id: light.id, values: { ...posOf(a), ROT_X: lookRotation(a, toLocal(m, point))[0], ROT_Y: 0, ROT_Z: lookRotation(a, toLocal(m, point))[2] } });
			}
			await call('remove_object', { id: folder });
		}
		return { ok: true, mood, lights, [replace ? 'hidden_lights' : 'other_lights_on_subject']: old, tip: old.length && !replace ? 'Other lights also hit the subject. If the face is too bright, undo and use replace, or lower them' : 'Render a frame to check it' };
	}));
	tool('subsurface', 'Lets light pass into the surface of an object (subsurface scattering), so skin looks soft and glows a little when light comes from behind. If a face is too bright or flat, look for lights without shadows with list_lights: they shine right through an object that has subsurface. Every renderer shows the light from behind, and only the realistic renderer also blurs it, which needs the full version of the app.', {
		id, material: pick(SKINS), strength: num('1 is normal'), color: str('Color of the light inside'), samples: num('Quality, 12 by default'), backlight: num('How much light from behind shines through, 1 by default'),
	}, ['id', 'material'], async ({ id: who, material, strength = 1, color, samples = 12, backlight = 1 }) => {
		const values = { ...SKINS[material], SUBSURFACE: Math.min(1, round(SKINS[material].SUBSURFACE * strength)) };
		if (color) values.SUBSURFACE_COLOR = color;
		const { object } = await call('get_object', { id: who });
		if (object.keyframes.length) await call('set_keyframes', { id: object.id, keyframes: object.keyframes.map((frame) => ({ frame, values })) });
		else await call('update_object', { id: object.id, values });
		const { trial } = await call('status');
		if (!trial) await call('set_options', { target: 'render', renderer: 'realistic', options: { subsurface_samples: samples, subsurface_backlight_strength: backlight } });
		return { ok: true, values, note: trial ? 'Light from behind shows in every render. The soft blur on the skin only shows in the realistic renderer, which is locked in this trial version until the user enters a key in the app' : 'Render with the realistic renderer to see it' };
	});
	return { loadScene, limbsOf, faceOf, addIk: (who, limbs) => addIk({ id: who, limbs }), blink: blinkOn };
}
