import { SHADER_RENDER } from './motion.mjs';
// Tools that combine several API requests: acting, cameras, lights, weather, materials and sound.
import path from 'node:path';

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const round = (n) => Math.round(n * 1000) / 1000;
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);

// ---------- Poses and movements of a character. Arms and legs: ROT_X -90 points forward ----------

const PARTS = ['head', 'body', 'left_arm', 'right_arm', 'left_leg', 'right_leg'];
const REST = { ROT_X: 0, ROT_Y: 0, ROT_Z: 0, BEND_ANGLE_X: 0 };

export const POSES = {
	stand: {},
	relaxed: { left_arm: { ROT_Y: 6, BEND_ANGLE_X: -12 }, right_arm: { ROT_Y: -6, BEND_ANGLE_X: -12 }, head: { ROT_X: 4 } },
	t_pose: { left_arm: { ROT_Y: 90 }, right_arm: { ROT_Y: -90 } },
	arms_up: { left_arm: { ROT_X: -175, ROT_Y: 12 }, right_arm: { ROT_X: -175, ROT_Y: -12 }, head: { ROT_X: -15 } },
	wave: { right_arm: { ROT_X: -160, ROT_Y: -25 }, head: { ROT_Y: -5 } },
	point: { right_arm: { ROT_X: -90 }, left_arm: { ROT_Y: 6 } },
	zombie: { left_arm: { ROT_X: -90 }, right_arm: { ROT_X: -90 }, head: { ROT_X: 10, ROT_Y: -8 } },
	think: { right_arm: { ROT_X: -60, ROT_Z: 25, BEND_ANGLE_X: -100 }, left_arm: { ROT_X: -40, ROT_Z: -30, BEND_ANGLE_X: -80 }, head: { ROT_X: 14 } },
	arms_open: { left_arm: { ROT_Y: 45, BEND_ANGLE_X: -70, ROT_X: 25 }, right_arm: { ROT_Y: -45, BEND_ANGLE_X: -70, ROT_X: 25 } },
	sit: { position: [0, 0, -10], left_leg: { ROT_X: -88, ROT_Z: -10 }, right_leg: { ROT_X: -88, ROT_Z: 10 }, left_arm: { ROT_X: -30 }, right_arm: { ROT_X: -30 } },
	sad: { head: { ROT_X: 32 }, body: { BEND_ANGLE_X: 8 }, left_arm: { ROT_X: -4 }, right_arm: { ROT_X: -4 } },
	hero: { head: { ROT_X: -12 }, left_arm: { ROT_Y: 28, BEND_ANGLE_X: -20 }, right_arm: { ROT_Y: -28, BEND_ANGLE_X: -20 }, left_leg: { ROT_Y: 9 }, right_leg: { ROT_Y: -9 } },
	run: { left_arm: { ROT_X: -65, BEND_ANGLE_X: -80 }, right_arm: { ROT_X: 55, BEND_ANGLE_X: -80 }, left_leg: { ROT_X: 45, BEND_ANGLE_X: 50 }, right_leg: { ROT_X: -60, BEND_ANGLE_X: 45 }, body: { BEND_ANGLE_X: 8 } },
	sword_ready: { right_arm: { ROT_X: -75, ROT_Z: 20, BEND_ANGLE_X: -25 }, left_arm: { ROT_X: -45, ROT_Z: -25, BEND_ANGLE_X: -50 }, left_leg: { ROT_X: -18 }, right_leg: { ROT_X: 18 } },
};

// at: 0 to 1 within one cycle. Values are added to the values the part already has. root moves the whole character.
const ACTIONS = {
	breathe: { length: 60, loop: true, tracks: { body: [[0, {}], [0.5, { BEND_ANGLE_X: 2 }], [1, {}]], head: [[0, {}], [0.5, { ROT_X: -2 }], [1, {}]], left_arm: [[0, {}], [0.5, { ROT_Y: 3 }], [1, {}]], right_arm: [[0, {}], [0.5, { ROT_Y: -3 }], [1, {}]] } },
	wave: { length: 48, tracks: { right_arm: [[0, {}], [0.2, { ROT_X: -165, ROT_Y: -10 }], [0.35, { ROT_X: -165, ROT_Y: -38 }], [0.5, { ROT_X: -165, ROT_Y: -8 }], [0.65, { ROT_X: -165, ROT_Y: -38 }], [0.8, { ROT_X: -165, ROT_Y: -10 }], [1, {}]], head: [[0, {}], [0.25, { ROT_Y: -7 }], [0.8, { ROT_Y: -7 }], [1, {}]] } },
	nod: { length: 24, tracks: { head: [[0, {}], [0.25, { ROT_X: 20 }], [0.5, { ROT_X: -4 }], [0.75, { ROT_X: 16 }], [1, {}]] } },
	shake_head: { length: 28, tracks: { head: [[0, {}], [0.2, { ROT_Z: 28 }], [0.45, { ROT_Z: -28 }], [0.7, { ROT_Z: 20 }], [1, {}]] } },
	look_around: { length: 90, tracks: { head: [[0, {}], [0.2, { ROT_Z: 45 }], [0.4, { ROT_Z: 45, ROT_X: -6 }], [0.65, { ROT_Z: -45 }], [0.82, { ROT_Z: -45, ROT_X: 5 }], [1, {}]] } },
	talk: { length: 48, loop: true, tracks: { head: [[0, {}], [0.15, { ROT_X: -5 }], [0.3, { ROT_X: 3, ROT_Z: 4 }], [0.5, { ROT_X: -4, ROT_Z: -3 }], [0.75, { ROT_X: 4 }], [1, {}]], right_arm: [[0, {}], [0.25, { ROT_X: -40, ROT_Y: -12, BEND_ANGLE_X: -50 }], [0.5, { ROT_X: -28, ROT_Y: -6, BEND_ANGLE_X: -65 }], [0.75, { ROT_X: -45, ROT_Y: -14, BEND_ANGLE_X: -40 }], [1, {}]] } },
	jump: { length: 24, root: [[0, 0], [0.18, 0], [0.5, 20], [0.82, 0], [1, 0]], tracks: { left_arm: [[0, {}], [0.15, { ROT_X: 30 }], [0.5, { ROT_X: -60, ROT_Y: 25 }], [0.85, { ROT_X: 15 }], [1, {}]], right_arm: [[0, {}], [0.15, { ROT_X: 30 }], [0.5, { ROT_X: -60, ROT_Y: -25 }], [0.85, { ROT_X: 15 }], [1, {}]], left_leg: [[0, {}], [0.5, { ROT_X: -25, BEND_ANGLE_X: 40 }], [0.85, {}], [1, {}]], right_leg: [[0, {}], [0.5, { ROT_X: 12, BEND_ANGLE_X: 30 }], [0.85, {}], [1, {}]] } },
	cheer: { length: 30, loop: true, root: [[0, 0], [0.5, 8], [1, 0]], tracks: { left_arm: [[0, { ROT_X: -150, ROT_Y: 10 }], [0.5, { ROT_X: -178, ROT_Y: 25 }], [1, { ROT_X: -150, ROT_Y: 10 }]], right_arm: [[0, { ROT_X: -150, ROT_Y: -10 }], [0.5, { ROT_X: -178, ROT_Y: -25 }], [1, { ROT_X: -150, ROT_Y: -10 }]], head: [[0, { ROT_X: -5 }], [0.5, { ROT_X: -18 }], [1, { ROT_X: -5 }]] } },
	dance: { length: 48, loop: true, root: [[0, 0], [0.25, 3], [0.5, 0], [0.75, 3], [1, 0]], tracks: { left_arm: [[0, { ROT_X: -40, BEND_ANGLE_X: -60 }], [0.25, { ROT_X: -150, ROT_Y: 20 }], [0.5, { ROT_X: -40, BEND_ANGLE_X: -60 }], [0.75, { ROT_X: 10, ROT_Y: 30 }], [1, { ROT_X: -40, BEND_ANGLE_X: -60 }]], right_arm: [[0, { ROT_X: -40, BEND_ANGLE_X: -60 }], [0.25, { ROT_X: 10, ROT_Y: -30 }], [0.5, { ROT_X: -40, BEND_ANGLE_X: -60 }], [0.75, { ROT_X: -150, ROT_Y: -20 }], [1, { ROT_X: -40, BEND_ANGLE_X: -60 }]], head: [[0, {}], [0.25, { ROT_Y: -12 }], [0.5, {}], [0.75, { ROT_Y: 12 }], [1, {}]], left_leg: [[0, {}], [0.25, { ROT_X: -25, BEND_ANGLE_X: 35 }], [0.5, {}], [1, {}]], right_leg: [[0, {}], [0.5, {}], [0.75, { ROT_X: -25, BEND_ANGLE_X: 35 }], [1, {}]] } },
	clap: { length: 16, loop: true, tracks: { left_arm: [[0, { ROT_X: -75, ROT_Z: 10, BEND_ANGLE_X: -20 }], [0.5, { ROT_X: -75, ROT_Z: -24, BEND_ANGLE_X: -20 }], [1, { ROT_X: -75, ROT_Z: 10, BEND_ANGLE_X: -20 }]], right_arm: [[0, { ROT_X: -75, ROT_Z: -10, BEND_ANGLE_X: -20 }], [0.5, { ROT_X: -75, ROT_Z: 24, BEND_ANGLE_X: -20 }], [1, { ROT_X: -75, ROT_Z: -10, BEND_ANGLE_X: -20 }]] } },
	swing: { length: 20, tracks: { right_arm: [[0, {}], [0.3, { ROT_X: -165, ROT_Z: -15 }], [0.5, { ROT_X: -35, ROT_Z: 25 }], [0.65, { ROT_X: -30, ROT_Z: 28 }], [1, {}]], body: [[0, {}], [0.5, { BEND_ANGLE_X: 10 }], [1, {}]] } },
	punch: { length: 16, tracks: { right_arm: [[0, {}], [0.3, { ROT_X: 30, BEND_ANGLE_X: -100 }], [0.5, { ROT_X: -95 }], [0.65, { ROT_X: -92 }], [1, {}]], left_arm: [[0, {}], [0.4, { ROT_X: -40, BEND_ANGLE_X: -90 }], [1, {}]] } },
	shiver: { length: 8, loop: true, tracks: { left_arm: [[0, { ROT_X: -45, ROT_Z: -32, BEND_ANGLE_X: -70 }], [0.5, { ROT_X: -47, ROT_Z: -35, BEND_ANGLE_X: -73 }], [1, { ROT_X: -45, ROT_Z: -32, BEND_ANGLE_X: -70 }]], right_arm: [[0, { ROT_X: -45, ROT_Z: 32, BEND_ANGLE_X: -70 }], [0.5, { ROT_X: -43, ROT_Z: 35, BEND_ANGLE_X: -67 }], [1, { ROT_X: -45, ROT_Z: 32, BEND_ANGLE_X: -70 }]], head: [[0, { ROT_X: 8, ROT_Z: -1.5 }], [0.5, { ROT_X: 8, ROT_Z: 1.5 }], [1, { ROT_X: 8, ROT_Z: -1.5 }]] } },
};

// ---------- Looks ----------

// Values a preset does not change go back to these
const SKY_DEFAULTS = {
	ENV_SKY_COLOR: '#81ACFF', ENV_SKY_CLOUDS_COLOR: '#FFFFFF', ENV_SKY_CLOUDS_SHOW: true, ENV_GROUND_SHOW: true, ENV_SUNLIGHT_COLOR: '#FFF7E4', ENV_SUNLIGHT_STRENGTH: 1, ENV_AMBIENT_COLOR: '#66708C', ENV_NIGHT_COLOR: '#0E0E18',
	ENV_FOG_SHOW: true, ENV_FOG_CUSTOM_COLOR: false, ENV_FOG_DISTANCE: 10000, ENV_FOG_SIZE: 2000, ENV_WIND: true, ENV_WIND_SPEED: 0.1, ENV_WIND_STRENGTH: 0.5,
};

const SKIES = {
	morning: { ENV_SKY_TIME: -70, ENV_SUNLIGHT_STRENGTH: 1, ENV_FOG_SHOW: true },
	noon: { ENV_SKY_TIME: 0 },
	afternoon: { ENV_SKY_TIME: 45 },
	golden_hour: { ENV_SKY_TIME: 74, ENV_SUNLIGHT_COLOR: '#FFC98A', ENV_AMBIENT_COLOR: '#8C86A8' },
	sunset: { ENV_SKY_TIME: 84, ENV_SUNLIGHT_COLOR: '#FFA060', ENV_AMBIENT_COLOR: '#7A6E96' },
	night: { ENV_SKY_TIME: 180 },
	storm: { ENV_SKY_TIME: 35, ENV_SKY_COLOR: '#4C5663', ENV_SKY_CLOUDS_COLOR: '#5D646E', ENV_SUNLIGHT_COLOR: '#8D98A6', ENV_AMBIENT_COLOR: '#5E6874', ENV_FOG_SHOW: true, ENV_FOG_CUSTOM_COLOR: true, ENV_FOG_COLOR: '#59636F', ENV_FOG_DISTANCE: 1800, ENV_FOG_SIZE: 1500, ENV_WIND: true, ENV_WIND_SPEED: 0.4, ENV_WIND_STRENGTH: 1.5 },
	foggy: { ENV_SKY_TIME: 40, ENV_SKY_COLOR: '#C3CBD2', ENV_FOG_SHOW: true, ENV_FOG_CUSTOM_COLOR: true, ENV_FOG_COLOR: '#C3CBD2', ENV_FOG_DISTANCE: 500, ENV_FOG_SIZE: 450, ENV_SKY_CLOUDS_SHOW: false },
	horror: { ENV_SKY_TIME: 180, ENV_FOG_SHOW: true, ENV_FOG_CUSTOM_COLOR: true, ENV_FOG_COLOR: '#0B0E12', ENV_FOG_DISTANCE: 420, ENV_FOG_SIZE: 380, ENV_NIGHT_COLOR: '#1B2430', ENV_SKY_CLOUDS_SHOW: false },
	studio_white: { ENV_SKY_TIME: 20, ENV_SKY_COLOR: '#FFFFFF', ENV_SKY_CLOUDS_SHOW: false, ENV_GROUND_SHOW: false, ENV_FOG_SHOW: false },
	studio_black: { ENV_SKY_TIME: 20, ENV_SKY_COLOR: '#000000', ENV_SKY_CLOUDS_SHOW: false, ENV_GROUND_SHOW: false, ENV_FOG_SHOW: false },
	green_screen: { ENV_SKY_TIME: 20, ENV_SKY_COLOR: '#00FF00', ENV_SKY_CLOUDS_SHOW: false, ENV_GROUND_SHOW: false, ENV_FOG_SHOW: false },
};

// Lights are placed around the subject: [name, type, offset, values]
const LIGHTS = {
	three_point: [
		['Key light', 'spot_light', [-60, 90, 70], { LIGHT_COLOR: '#FFF1DC', LIGHT_STRENGTH: 1.6, LIGHT_RANGE: 300, LIGHT_SPOT_RADIUS: 45 }],
		['Fill light', 'spot_light', [80, 70, 35], { LIGHT_COLOR: '#CFE0FF', LIGHT_STRENGTH: 0.6, LIGHT_RANGE: 300, LIGHT_SPOT_RADIUS: 55 }],
		['Back light', 'spot_light', [30, -90, 80], { LIGHT_COLOR: '#FFFFFF', LIGHT_STRENGTH: 1.8, LIGHT_RANGE: 300, LIGHT_SPOT_RADIUS: 45 }],
	],
	rim: [
		['Rim left', 'spot_light', [-70, -70, 60], { LIGHT_COLOR: '#FFFFFF', LIGHT_STRENGTH: 2.2, LIGHT_RANGE: 300, LIGHT_SPOT_RADIUS: 45 }],
		['Rim right', 'spot_light', [70, -70, 60], { LIGHT_COLOR: '#FFFFFF', LIGHT_STRENGTH: 2.2, LIGHT_RANGE: 300, LIGHT_SPOT_RADIUS: 45 }],
	],
	neon: [
		['Neon pink', 'point_light', [-45, 40, 20], { LIGHT_COLOR: '#FF2BD0', LIGHT_STRENGTH: 2, LIGHT_RANGE: 160 }],
		['Neon blue', 'point_light', [45, 40, 20], { LIGHT_COLOR: '#16C8FF', LIGHT_STRENGTH: 2, LIGHT_RANGE: 160 }],
	],
	horror: [['Light from below', 'spot_light', [0, 40, -22], { LIGHT_COLOR: '#9FE8B0', LIGHT_STRENGTH: 1.8, LIGHT_RANGE: 160, LIGHT_SPOT_RADIUS: 55 }]],
	campfire: [['Campfire light', 'point_light', [0, 36, -12], { LIGHT_COLOR: '#FF9A3C', LIGHT_STRENGTH: 2, LIGHT_RANGE: 200 }]],
	top: [['Top light', 'spot_light', [0, 1, 110], { LIGHT_COLOR: '#FFFFFF', LIGHT_STRENGTH: 2, LIGHT_RANGE: 260, LIGHT_SPOT_RADIUS: 32 }]],
};

const MATERIALS = {
	normal: [{ EMISSIVE: 0, METALLIC: 0, ROUGHNESS: 1, ALPHA: 1, MIX_PERCENT: 0 }, { glow: false }],
	glowing: [{ EMISSIVE: 1, GLOW_COLOR: '#FFFFFF' }, { glow: true }],
	metal: [{ METALLIC: 1, ROUGHNESS: 0.35 }, {}],
	mirror: [{ METALLIC: 1, ROUGHNESS: 0 }, {}],
	glossy: [{ METALLIC: 0, ROUGHNESS: 0.15 }, {}],
	glass: [{ ALPHA: 0.3, ROUGHNESS: 0.05 }, { shadows: false }],
	ghost: [{ ALPHA: 0.45, EMISSIVE: 0.4, MIX_COLOR: '#BFE6FF', MIX_PERCENT: 0.5 }, { shadows: false }],
	hologram: [{ ALPHA: 0.55, EMISSIVE: 1, MIX_COLOR: '#27D3FF', MIX_PERCENT: 0.8, GLOW_COLOR: '#27D3FF' }, { shadows: false, glow: true }],
	silhouette: [{ MIX_COLOR: '#000000', MIX_PERCENT: 1 }, {}],
};

const QUALITY = {
	draft: { shadows: false, ssao: false, antialiasing: false, samples: 1 },
	balanced: { preset: 'balanced' },
	high: { preset: 'extreme' },
	cinematic: { preset: 'extreme', options: { tonemapper: 'aces', glow: true, glow_radius: 1.2, antialiasing: true } },
};

const EFFECTS = {
	fade: 'MIX_COLOR, MIX_PERCENT (0 is clear, 1 is covered)', shake: 'CAM_FX_SHAKE_STRENGTH_X/Y/Z, CAM_FX_SHAKE_SPEED_X/Y/Z',
	dof: 'CAM_FX_DOF_DEPTH (distance that is sharp), CAM_FX_DOF_RANGE, CAM_FX_DOF_FADE_SIZE, CAM_FX_DOF_BLUR_SIZE', bloom: 'CAM_FX_BLOOM_THRESHOLD, CAM_FX_BLOOM_INTENSITY, CAM_FX_BLOOM_RADIUS',
	lens_dirt: 'CAM_FX_LENS_DIRT_INTENSITY', grain: 'CAM_FX_GRAIN_STRENGTH, CAM_FX_GRAIN_SIZE', vignette: 'CAM_FX_VIGNETTE_RADIUS, CAM_FX_VIGNETTE_STRENGTH, CAM_FX_VIGNETTE_COLOR',
	chromatic_aberration: 'CAM_FX_CA_BLUR_AMOUNT', distort: 'CAM_FX_DISTORT_AMOUNT, CAM_FX_DISTORT_ZOOM_AMOUNT', light_management: 'CAM_FX_EXPOSURE, CAM_FX_GAMMA, CAM_FX_TONEMAPPER',
	color_correction: 'CAM_FX_CONTRAST, CAM_FX_BRIGHTNESS, CAM_FX_SATURATION, CAM_FX_VIBRANCE', motion_blur: 'CAM_FX_MOTION_BLUR_STRENGTH',
	vhs: 'CAM_FX_VHS_DISTORTION, CAM_FX_VHS_NOISE, CAM_FX_VHS_SCANLINES, CAM_FX_VHS_CHROMA_SHIFT (0 to 1)', pixelate: 'CAM_FX_PIXELATE_AMOUNT (size of a pixel)',
};

const CAMERA_LOOKS = {
	cinematic: { vignette: { CAM_FX_VIGNETTE_STRENGTH: 0.45 }, grain: { CAM_FX_GRAIN_STRENGTH: 0.04 }, bloom: { CAM_FX_BLOOM_INTENSITY: 0.35 }, color_correction: { CAM_FX_CONTRAST: 0.08, CAM_FX_SATURATION: 1.08 } },
	old_film: { vignette: { CAM_FX_VIGNETTE_STRENGTH: 0.8 }, grain: { CAM_FX_GRAIN_STRENGTH: 0.25, CAM_FX_GRAIN_SATURATION: 0 }, color_correction: { CAM_FX_SATURATION: 0.15, CAM_FX_CONTRAST: 0.15 } },
	dream: { bloom: { CAM_FX_BLOOM_THRESHOLD: 0.5, CAM_FX_BLOOM_INTENSITY: 1.1, CAM_FX_BLOOM_RADIUS: 1.6 }, color_correction: { CAM_FX_SATURATION: 1.15, CAM_FX_BRIGHTNESS: 0.03 } },
	horror: { vignette: { CAM_FX_VIGNETTE_STRENGTH: 0.9 }, grain: { CAM_FX_GRAIN_STRENGTH: 0.14 }, chromatic_aberration: { CAM_FX_CA_BLUR_AMOUNT: 0.03 }, color_correction: { CAM_FX_SATURATION: 0.6, CAM_FX_CONTRAST: 0.15 } },
};

const PARTICLES = {
	fire_big: 'Effects/Fire big', fire_small: 'Effects/Fire small', smoke: 'Effects/Smoke', huge_smoke: 'Effects/Huge smoke', explosion: 'Effects/Explosion', electric_spark: 'Effects/Electric spark',
	fireflies: 'Effects/Fireflies', firework: 'Effects/Firework blast', cakes: 'Effects/Fountain of cakes', grass_explosion: 'Effects/Grass explosion', potion: 'Effects/Potion effect',
	teleport: 'Effects/Teleport', rain: 'Weather/Rain', snow: 'Weather/Snow',
};

// The head of a camera or a light looks toward +Y without rotation
export function lookRotation(from, to) {
	const [x, y, z] = sub(to, from);
	return [round(deg(Math.atan2(-z, Math.hypot(x, y)))), 0, round(deg(Math.atan2(x, y)))];
}

export function register({ tool, call, str, num, bool, vec, map, id, appDir }) {
	const pick = (o, description) => ({ type: 'string', enum: Object.keys(o), description });
	const ease = str('Movement between keyframes: auto is a smooth curve through all keyframes, easeinoutsine starts and stops softly, linear is constant');
	const frameOf = async (frame) => frame ?? (await call('status')).project.frame;
	const set = (target, frame, values, transition, part) =>
		call('set_keyframes', { id: target, part, keyframes: [{ frame, values, transition }] });
	const pos = ([x, y, z]) => ({ POS_X: round(x), POS_Y: round(y), POS_Z: round(z) });
	const rot = ([x, y, z]) => ({ ROT_X: round(x), ROT_Y: round(y), ROT_Z: round(z) });

	// A target is a point, or an object whose place is read on the given frame
	async function targetPoint(target, frame, height) {
		if (Array.isArray(target)) return target;
		if (frame !== undefined) await call('timeline', { frame });
		const { object } = await call('get_object', { id: target });
		const lift = height ?? (object.type === 'char' || object.type === 'character' ? 24 : 0);
		return add(object.world_position ?? object.position, [0, 0, lift]);
	}

	async function keepFrame(run) {
		const { project } = await call('status');
		try { return await run(); } finally { await call('timeline', { frame: project.frame }); }
	}

	// Keeps the turn between two keyframes short
	const unwind = (angle, last) => (last === undefined ? angle : angle + 360 * Math.round((last - angle) / 360));
	const target = { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }], description: 'Id or name of an object, or a point [x, y, z]' };
	const height = num('Height above the position of the target object to look at. 24, the face, for characters');

	// ---------- Options ----------

	tool('list_options', 'Lists every option of objects, the environment or the renderer with its allowed values.', {
		target: { type: 'string', enum: ['object', 'environment', 'render', 'particle'] },
	}, ['target'], (a) => call('list_options', a), { readOnlyHint: true });
	tool('set_object_options', 'Changes options of an object that are not animated: shadows, glow, blend mode, enchanted glint, inheritance, textures, block repeat, shape and particle settings. See list_options with target "object".', {
		id, part: str('Body part'), options: map('Options such as {"shadows": false, "enchanted": true, "block_repeat_enable": true, "block_repeat": [8, 8, 1]}'),
	}, ['id', 'options'], (a) => call('set_options', { ...a, target: 'object' }));
	tool('set_environment_options', 'Changes the ground block, clouds, sun, moon and background image. See list_options with target "environment".', {
		options: map('Options such as {"ground_block": "stone", "clouds_mode": "faded"}'),
	}, ['options'], (a) => call('set_options', { ...a, target: 'environment' }));
	tool('set_render_options', 'Changes the quality of the renderer: shadows, ambient occlusion, indirect light, reflections, glow, tonemapper, exposure, antialiasing, water and more. See list_options with target "render".', {
		options: map('Options such as {"shadows_sun_buffer_size": 4096, "tonemapper": "aces", "exposure": 1.1}'), renderer: { type: 'string', enum: ['standard', 'realistic'] },
	}, ['options'], (a) => call('set_options', { ...a, target: 'render' }));
	tool('get_settings', 'Shows the environment, render and timeline settings.', { details: bool('Also show every other saved setting of the environment and both renderers') }, [], (a) => call('get_settings', a), { readOnlyHint: true });
	tool('render_quality', 'Chooses a quality for the next renders. draft is the fastest.', { quality: pick(QUALITY) }, ['quality'], async ({ quality }) => {
		const { preset, options, ...plain } = QUALITY[quality];
		if (preset) await call('render_preset', { preset });
		const extra = preset ? options : plain;
		if (extra) await call('set_options', { target: 'render', options: extra });
		// The preset leaves bounced light weak and the look close to the standard renderer
		if (quality === 'high' || quality === 'cinematic') await call('set_options', { target: 'render', renderer: 'realistic', options: { ...SHADER_RENDER, samples: quality === 'high' ? 32 : 64 } });
		return { ok: true, quality };
	});

	// ---------- Objects ----------

	tool('duplicate_object', 'Copies an object with its keyframes and attached objects.', { id, name: str('Name of the copy'), position: vec('Place of the copy') }, ['id'], (a) => call('duplicate_object', a));
	tool('set_path', 'Sets the points of a path object, which can then be followed by objects and cameras with follow_path.', {
		id, points: { type: 'array', minItems: 2, items: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 } },
		closed: bool('Connect the last point to the first'), smooth: bool('Round the corners'),
	}, ['id', 'points'], async ({ closed, smooth, ...a }) => {
		const res = await call('set_path', a);
		const options = {};
		if (closed !== undefined) options.path_closed = closed;
		if (smooth !== undefined) options.path_smooth = smooth;
		if (Object.keys(options).length) await call('set_options', { target: 'object', id: a.id, options });
		return res;
	});
	tool('follow_path', 'Moves an object or camera along a path.', {
		id, path: str('Id or name of the path'), start: num('First frame'), end: num('Last frame'), transition: ease,
	}, ['id', 'path', 'start', 'end'], async ({ id: who, path: way, start, end, transition = 'linear' }) => {
		const { object, length } = await pathLength(way);
		return call('set_keyframes', { id: who, keyframes: [
			{ frame: start, values: { PATH_OBJ: object.id, PATH_OFFSET: 0 }, transition },
			{ frame: end, values: { PATH_OBJ: object.id, PATH_OFFSET: length }, transition },
		] });
	});
	async function pathLength(way) {
		const { object } = await call('get_object', { id: way });
		if (object.type !== 'path') throw new Error('The object given as the path is not a path');
		return { object, length: object.path_length };
	}
	tool('set_material', 'Gives an object a material. Metal, mirror and glass need the realistic renderer to look right.', {
		id, material: pick(MATERIALS), color: str('Color for the glow or tint, such as #FF8800'),
	}, ['id', 'material'], async ({ id: who, material, color }) => {
		const [values, options] = MATERIALS[material];
		const mixed = { ...values };
		if (color) {
			for (const name of ['GLOW_COLOR', 'MIX_COLOR']) if (name in mixed) mixed[name] = color;
			if (!('MIX_COLOR' in mixed)) mixed.RGB_MUL = color;
		}
		const { keyframes = [] } = (await call('get_object', { id: who })).object;
		// An animated object gets it on every keyframe, or it would fade to the old material
		const res = keyframes.length
			? await keepFrame(() => call('set_keyframes', { id: who, keyframes: keyframes.map((frame) => ({ frame, values: mixed })) }))
			: await call('update_object', { id: who, values: mixed });
		if (Object.keys(options).length) await call('set_options', { target: 'object', id: who, options });
		return res;
	});

	// ---------- Animation ----------

	tool('animate_many', 'Sets keyframes of several objects or body parts at once.', {
		tracks: { type: 'array', minItems: 1, items: { type: 'object', required: ['id', 'keyframes'], properties: { id, part: str('Body part'), keyframes: { type: 'array', items: { type: 'object' }, description: 'Same as in set_keyframes: [{"frame": 0, "values": {...}, "transition": "auto"}]' } } } },
	}, ['tracks'], async ({ tracks }) => {
		for (const track of tracks) await call('set_keyframes', track);
		return { ok: true, tracks: tracks.length };
	});
	tool('edit_keyframes', 'Changes existing keyframes of an object and its body parts: move them in time, copy or loop them, make them slower or faster, play them backward, or change their transition.', {
		id, part: str('Only this body part'), mode: { type: 'string', enum: ['move', 'copy', 'scale', 'reverse', 'transition'] },
		start: num('First frame to change'), end: num('Last frame to change'), offset: num('Frames to move, or the distance between copies'), times: num('Number of copies'),
		factor: num('For scale: 2 is twice as slow, 0.5 twice as fast'), transition: ease, include_parts: bool('Also change the body parts, true by default'),
	}, ['id', 'mode'], (a) => call('edit_keyframes', a));
	tool('smooth_animation', 'Makes the movement of objects smooth by changing the transition of all their keyframes.', {
		ids: { type: 'array', items: { type: 'string' }, minItems: 1 }, transition: ease,
	}, ['ids'], async ({ ids, transition = 'auto' }) => {
		for (const one of ids) await call('edit_keyframes', { id: one, mode: 'transition', transition });
		return { ok: true, transition };
	});
	tool('load_keyframes', 'Adds the animation of a .miframes file to an object.', { id, path: str('Full path of the .miframes file'), frame: num('Frame to start on') }, ['id', 'path'], (a) => call('load_keyframes', a));
	tool('walk_character', 'Walks or runs a character to a place with the movement cycle of the app, facing where it goes. Quick, for characters in the background: the feet slide. Use walk_steps when the picture should look natural.', {
		id, to: vec('Place to go to'), from: vec('Starting place, where the character is by default'), start: num('First frame'), end: num('Last frame, chosen from the distance by default'),
		style: { type: 'string', enum: ['walk', 'run'] },
	}, ['id', 'to', 'start'], async ({ id: who, to, from, start, end, style = 'walk' }) => {
		return keepFrame(async () => {
			await call('timeline', { frame: start });
			const origin = from ?? (await call('get_object', { id: who })).object.position;
			const { project } = await call('status');
			const way = sub(to, origin);
			const speed = style === 'run' ? 90 : 69; // Units per second, same as in the game
			const last = end ?? start + Math.max(6, Math.round((Math.hypot(...way) / speed) * project.tempo));
			return call('walk', { id: who, from: origin, to, start, end: last, style, rotation: lookRotation(origin, to)[2] });
		});
	});
	tool('pose_character', 'Poses a character. With a frame the pose becomes a keyframe, so several poses blend into each other.', {
		id, pose: pick(POSES), frame: num('Frame of the pose'), transition: ease,
	}, ['id', 'pose'], async ({ id: who, pose, frame, transition = 'easeinoutsine' }) => {
		const { position, ...parts } = POSES[pose];
		for (const part of PARTS) {
			const values = { ...REST, ...parts[part] };
			if (frame === undefined) await call('update_object', { id: who, part, values });
			else await set(who, frame, values, transition, part);
		}
		if (position) {
			if (frame !== undefined) await call('timeline', { frame });
			const { object } = await call('get_object', { id: who });
			const values = pos(add(object.position, position));
			if (frame === undefined) await call('update_object', { id: who, values });
			else await set(who, frame, values, transition);
		}
		return { ok: true, pose, note: position ? 'The character was lowered so the pose touches the ground' : undefined };
	});
	tool('act_character', 'Plays a movement with a character: wave, jump, dance, talk and so on. The movement is added to the pose the character has on the first frame.', {
		id, action: pick(ACTIONS), start: num('First frame'), length: num('Frames of one movement'), repeat: num('Number of times'), strength: num('1 is normal, 0.5 is half as large'),
	}, ['id', 'action', 'start'], async ({ id: who, action, start, length, repeat = 1, strength = 1 }) => keepFrame(async () => {
		const act = ACTIONS[action];
		const frames = Math.max(4, Math.round(length ?? act.length));
		const times = Math.min(200, Math.max(1, Math.round(repeat)));
		await call('timeline', { frame: start });

		for (const [part, keys] of Object.entries(act.tracks)) {
			const { values = {} } = await call('get_object', { id: who, part });
			const names = [...new Set(keys.flatMap(([, v]) => Object.keys(v)))];
			const list = new Map();
			for (let n = 0; n < times; n++)
				for (const [at, change] of keys)
					list.set(Math.round(start + (n + at) * frames), Object.fromEntries(names.map((k) => [k, round((values[k] ?? 0) + (change[k] ?? 0) * strength)])));
			await call('set_keyframes', { id: who, part, keyframes: [...list].map(([frame, v]) => ({ frame, values: v, transition: 'easeinoutsine' })) });
		}
		if (act.root) {
			const { object } = await call('get_object', { id: who });
			const list = new Map();
			for (let n = 0; n < times; n++)
				for (const [at, up] of act.root) list.set(Math.round(start + (n + at) * frames), round(object.position[2] + up * strength));
			let last = -1;
			const keyframes = [...list].map(([frame, z]) => {
				const key = { frame, values: { POS_Z: z } };
				last = z;
				return key;
			});
			keyframes.forEach((k, i) => { k.transition = keyframes[i + 1]?.values.POS_Z > k.values.POS_Z ? 'easeoutquad' : 'easeinquad'; });
			await call('set_keyframes', { id: who, keyframes });
		}
		return { ok: true, action, start, end: start + frames * times };
	}));
	tool('spin_object', 'Turns an object around its vertical axis, for example to show a model.', { id, start: num('First frame'), end: num('Last frame'), turns: num('Number of turns, negative is the other way') }, ['id', 'start', 'end'],
		async ({ id: who, start, end, turns = 1 }) => {
			const { object } = await call('get_object', { id: who });
			const z = object.rotation[2];
			return call('set_keyframes', { id: who, keyframes: [{ frame: start, values: { ROT_Z: z }, transition: 'linear' }, { frame: end, values: { ROT_Z: z + 360 * turns }, transition: 'linear' }] });
		});
	tool('fade_object', 'Makes an object appear or disappear slowly.', { id, start: num('First frame'), end: num('Last frame'), from: num('Visibility at the start, 0 to 1'), to: num('Visibility at the end, 0 to 1') }, ['id', 'start', 'end', 'from', 'to'],
		({ id: who, start, end, from, to }) => call('set_keyframes', { id: who, keyframes: [{ frame: start, values: { ALPHA: from }, transition: 'easeinoutsine' }, { frame: end, values: { ALPHA: to } }] }));
	tool('add_marker', 'Adds a named marker to the timeline.', { frame: num('Frame'), name: str('Name'), color: num('Color from 0 to 8') }, ['frame', 'name'], (a) => call('marker', a));

	// ---------- Cameras ----------

	tool('camera_shots', 'Moves a camera through several places with smooth movement, always looking at what you choose. Use transition "instant" to cut to the next shot.', {
		camera: str('Id or name of the camera'),
		shots: { type: 'array', minItems: 1, items: { type: 'object', required: ['frame', 'position'], additionalProperties: false, properties: { frame: num('Frame'), position: vec('Place of the camera'), look_at: target, height, rotation: vec('Used when look_at is not given'), fov: num('Field of view in degrees, 45 is normal and smaller zooms in'), roll: num('Tilt to the side in degrees'), transition: ease } } },
	}, ['camera', 'shots'], async ({ camera, shots }) => keepFrame(async () => {
		const keyframes = [];
		let last;
		for (const shot of [...shots].sort((a, b) => a.frame - b.frame)) {
			const values = pos(shot.position);
			if (shot.look_at) {
				const angle = lookRotation(shot.position, await targetPoint(shot.look_at, shot.frame, shot.height));
				last = angle[2] = unwind(angle[2], last);
				Object.assign(values, rot(angle));
			} else if (shot.rotation) Object.assign(values, rot(shot.rotation));
			if (shot.roll !== undefined) values.ROT_Y = shot.roll;
			if (shot.fov !== undefined) values.CAM_FOV = shot.fov;
			keyframes.push({ frame: shot.frame, values, transition: shot.transition ?? 'easeinoutsine' });
		}
		return call('set_keyframes', { id: camera, keyframes });
	}));
	tool('camera_look_at', 'Turns a camera, spot light or other object toward a target.', { id, target, height, frame: num('Set a keyframe on this frame') }, ['id', 'target'],
		async ({ id: who, target: to, height: up, frame }) => keepFrame(async () => {
			const point = await targetPoint(to, frame, up);
			if (frame !== undefined) await call('timeline', { frame });
			const { object } = await call('get_object', { id: who });
			const values = rot(lookRotation(object.world_position ?? object.position, point));
			return frame === undefined ? call('update_object', { id: who, values }) : set(who, frame, values);
		}));
	tool('camera_orbit', 'Circles a camera around a target.', {
		camera: str('Id or name of the camera'), target, height, start: num('First frame'), end: num('Last frame'), distance: num('Distance to the target, 100 by default'),
		from_angle: num('0 films the back of a character that is not turned, 180 its face'), degrees: num('How far to circle, 360 by default, negative is the other way'), elevation: num('Degrees above the target, 15 by default'), end_distance: num('Distance at the end, to move closer or away'), transition: ease,
	}, ['camera', 'target', 'start', 'end'], async ({ camera, target: to, height: up, start, end, distance = 100, from_angle = 180, degrees = 360, elevation = 15, end_distance, transition = 'linear' }) => keepFrame(async () => {
		const values = { ...pos(await targetPoint(to, start, up)), CAM_ROTATE: true, CAM_ROTATE_ANGLE_Z: elevation, ROT_X: elevation, ROT_Y: 0 };
		const at = (angle, d) => ({ ...values, CAM_ROTATE_ANGLE_XY: angle, ROT_Z: angle, CAM_ROTATE_DISTANCE: d });
		return call('set_keyframes', { id: camera, keyframes: [
			{ frame: start, values: at(from_angle, distance), transition }, { frame: end, values: at(from_angle + degrees, end_distance ?? distance), transition },
		] });
	}));
	tool('camera_follow', 'Keeps a camera beside a moving object and looks at it.', {
		camera: str('Id or name of the camera'), target: str('Id or name of the moving object'), offset: vec('Place of the camera relative to the object, such as [0, 90, 40]'), start: num('First frame'), end: num('Last frame'), height, step: num('Frames between the keyframes, 6 by default'),
	}, ['camera', 'target', 'offset', 'start', 'end'], async ({ camera, target: to, offset, start, end, height: up, step = 6 }) => keepFrame(async () => {
		const keyframes = [];
		const every = Math.max(1, Math.round(step), Math.ceil((end - start) / 300));
		let last;
		for (let frame = start; ; frame = Math.min(end, frame + every)) {
			await call('timeline', { frame });
			const base = await targetPoint(to, undefined, 0);
			const place = add(base, offset);
			const angle = lookRotation(place, await targetPoint(to, undefined, up));
			last = angle[2] = unwind(angle[2], last);
			keyframes.push({ frame, values: { ...pos(place), ...rot(angle) }, transition: 'auto' });
			if (frame >= end) break;
		}
		return call('set_keyframes', { id: camera, keyframes });
	}));
	tool('camera_dolly_zoom', 'Moves a camera while the zoom keeps the target the same size, so the background stretches.', {
		camera: str('Id or name of the camera'), target, height, start: num('First frame'), end: num('Last frame'), from: vec('Place at the start'), to: vec('Place at the end'), fov: num('Field of view at the start, 45 by default'),
	}, ['camera', 'target', 'start', 'end', 'from', 'to'], async ({ camera, target: what, height: up, start, end, from, to, fov = 45 }) => keepFrame(async () => {
		const point = await targetPoint(what, start, up);
		const size = Math.hypot(...sub(point, from)) * Math.tan(rad(fov / 2));
		const keyframes = [];
		for (let i = 0; i <= 12; i++) {
			const t = i / 12;
			const soft = (1 - Math.cos(Math.PI * t)) / 2;
			const place = from.map((v, n) => v + (to[n] - v) * soft);
			const values = { ...pos(place), ...rot(lookRotation(place, point)), CAM_FOV: round(Math.min(170, 2 * deg(Math.atan(size / Math.max(1, Math.hypot(...sub(point, place))))))) };
			keyframes.push({ frame: Math.round(start + (end - start) * t), values, transition: 'linear' });
		}
		return call('set_keyframes', { id: camera, keyframes });
	}));
	tool('add_camera_effect', `Adds an effect to a camera. Values for each effect: ${Object.entries(EFFECTS).map(([n, v]) => `${n}: ${v}`).join('. ')}.`, {
		camera: str('Id or name of the camera'), effect: pick(EFFECTS), values: map('Values of the effect'), name: str('Name'),
	}, ['camera', 'effect'], ({ camera, effect, ...a }) => call('create_object', { ...a, type: 'camera_effect', asset: effect, parent: camera }));
	tool('camera_look', 'Adds a set of camera effects that give the film a mood.', { camera: str('Id or name of the camera'), look: pick(CAMERA_LOOKS) }, ['camera', 'look'], async ({ camera, look }) => {
		const effects = [];
		for (const [effect, values] of Object.entries(CAMERA_LOOKS[look])) effects.push((await call('create_object', { type: 'camera_effect', asset: effect, parent: camera, values })).object.id);
		return { ok: true, look, effects };
	});
	tool('camera_focus', 'Blurs everything except the target. The sharp distance is measured on the given frame.', {
		camera: str('Id or name of the camera'), target, height, frame: num('Frame to measure on'), range: num('Depth that stays sharp, 60 by default'), blur: num('0.015 is normal'),
	}, ['camera', 'target'], async ({ camera, target: to, height: up, frame, range = 60, blur = 0.015 }) => keepFrame(async () => {
		const point = await targetPoint(to, frame, up);
		const { object } = await call('get_object', { id: camera });
		const depth = round(Math.hypot(...sub(point, object.world_position ?? object.position)));
		return call('create_object', { type: 'camera_effect', asset: 'dof', parent: camera, values: { CAM_FX_DOF_DEPTH: depth, CAM_FX_DOF_RANGE: range, CAM_FX_DOF_FADE_SIZE: range, CAM_FX_DOF_BLUR_SIZE: blur } });
	}));
	tool('camera_shake', 'Shakes a camera for a while, for explosions, running or a hand-held look.', {
		camera: str('Id or name of the camera'), start: num('First frame'), end: num('Last frame'), strength: num('0.3 is hand-held, 1 is clear, 4 is an explosion'), speed: num('1 is normal'),
	}, ['camera', 'start', 'end'], async ({ camera, start, end, strength = 1, speed = 1 }) => {
		const level = (s) => ({ CAM_FX_SHAKE_STRENGTH_X: s, CAM_FX_SHAKE_STRENGTH_Y: s, CAM_FX_SHAKE_STRENGTH_Z: s });
		const { object } = await call('create_object', { type: 'camera_effect', asset: 'shake', parent: camera, values: { ...level(0), CAM_FX_SHAKE_SPEED_X: speed, CAM_FX_SHAKE_SPEED_Y: speed, CAM_FX_SHAKE_SPEED_Z: speed } });
		const soft = Math.max(1, Math.round((end - start) / 6));
		const keyframes = [{ frame: start, values: level(0), transition: 'easeoutsine' }, { frame: start + soft, values: level(strength), transition: 'easeinoutsine' }, { frame: end, values: level(0) }];
		return call('set_keyframes', { id: object.id, keyframes });
	});
	tool('camera_fade', 'Fades the picture of a camera in from a color, or out to it.', {
		camera: str('Id or name of the camera'), direction: { type: 'string', enum: ['in', 'out'] }, start: num('First frame'), end: num('Last frame'), color: str('Black by default'),
	}, ['camera', 'direction', 'start', 'end'], async ({ camera, direction, start, end, color = '#000000' }) => {
		const from = direction === 'in' ? 1 : 0;
		const { object } = await call('create_object', { type: 'camera_effect', asset: 'fade', parent: camera, values: { MIX_COLOR: color, MIX_PERCENT: from } });
		return call('set_keyframes', { id: object.id, keyframes: [{ frame: start, values: { MIX_COLOR: color, MIX_PERCENT: from }, transition: 'easeinoutsine' }, { frame: end, values: { MIX_PERCENT: 1 - from } }] });
	});

	// ---------- Light, sky and weather ----------

	tool('light_setup', 'Places lights around a subject. They are seen best with a dark sky, such as sky_preset night.', {
		setup: pick(LIGHTS), target, height, strength: num('1 is normal'), distance: num('1 is normal, 2 is twice as far'),
	}, ['setup', 'target'], async ({ setup, target: to, height: up, strength = 1, distance = 1 }) => {
		const point = await targetPoint(to, undefined, up);
		const lights = [];
		for (const [name, type, offset, values] of LIGHTS[setup]) {
			const position = add(point, offset.map((v) => v * distance));
			const light = await call('create_object', { type, name, position, rotation: type === 'spot_light' ? lookRotation(position, point) : undefined, values: { ...values, LIGHT_STRENGTH: values.LIGHT_STRENGTH * strength, LIGHT_RANGE: values.LIGHT_RANGE * Math.max(1, distance) } });
			await call('set_options', { target: 'object', id: light.object.id, options: { shadows: true } }); // Off by default in projects with many lights
			lights.push({ id: light.object.id, name });
		}
		return { ok: true, lights };
	});
	tool('light_flicker', 'Makes a light flicker like fire or a broken lamp.', { id, start: num('First frame'), end: num('Last frame'), kind: { type: 'string', enum: ['fire', 'broken'] }, strength: num('Normal strength of the light, 1.5 by default') }, ['id', 'start', 'end'],
		({ id: who, start, end, kind = 'fire', strength = 1.5 }) => {
			const keyframes = [];
			const step = Math.max(kind === 'fire' ? 4 : 3, Math.ceil((end - start) / 400));
			for (let frame = start, i = 1; frame <= end; frame += step, i++) {
				const wave = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1; // Same result every time
				const level = kind === 'fire' ? 0.8 + wave * 0.4 : wave > 0.7 ? 0.05 : 1;
				keyframes.push({ frame, values: { LIGHT_STRENGTH: round(strength * level) }, transition: kind === 'fire' ? 'easeinoutsine' : 'instant' });
			}
			return call('set_keyframes', { id: who, keyframes });
		});
	tool('sky_preset', 'Sets the time, light, clouds, ground and fog of the whole scene. Replaces an earlier preset completely.', { preset: pick(SKIES), values: map('Values to change on top of the preset, such as {"ENV_SKY_ROTATION": 40}') }, ['preset'],
		({ preset, values }) => call('environment', { values: { ...SKY_DEFAULTS, ...SKIES[preset], ...values } }));
	tool('day_cycle', 'Animates the time of day. Creates an environment object if there is none.', { start: num('First frame'), end: num('Last frame'), from: num('0 is noon, 90 is sunset, 180 is midnight, 270 is sunrise'), to: num('Time at the end, 360 more is a whole day') }, ['start', 'end', 'from', 'to'], async ({ start, end, from, to }) => {
		const { objects } = await call('scene');
		if (!objects.some((o) => o.type === 'environment' || o.type === 'background')) await call('create_object', { type: 'environment' });
		await call('environment', { frame: start, values: { ENV_SKY_TIME: from } });
		return call('environment', { frame: end, values: { ENV_SKY_TIME: to } });
	});
	function spawnKeyframes(start, end) {
		const keyframes = [];
		if (start !== undefined) {
			if (start > 0) keyframes.push({ frame: 0, values: { SPAWN: false } });
			keyframes.push({ frame: start, values: { SPAWN: true } });
		}
		if (end !== undefined) keyframes.push({ frame: end, values: { SPAWN: false } });
		return keyframes;
	}
	tool('add_particles', 'Adds a particle effect of the app, such as fire, smoke, an explosion, rain or snow. Its options can be changed with set_object_options, its types of particles with edit_particle_type, and SPAWN, FREEZE and CLEAR can be animated.', {
		effect: pick(PARTICLES), position: vec('Place of the effect. Rain and snow fall from this height, 250 by default'), name: str('Name'), start: num('Start spawning on this frame'), end: num('Stop spawning on this frame'), parent: str('Id or name of the object to attach it to'),
	}, ['effect'], async ({ effect, position, name, start, end, parent }) => {
		const res = await call('import_asset', { path: path.join(appDir, 'Particles', `${PARTICLES[effect]}.miparticles`) });
		const weather = effect === 'rain' || effect === 'snow';
		const place = position ?? [0, 0, weather ? 250 : 0];
		if (weather && place[2] < 50) place[2] += 250; // It falls down from here
		const spawner = res.objects[0];
		if (!spawner) throw new Error('The particle effect was loaded, but no object was created');
		await call('update_object', { id: spawner.id, name: name ?? effect.replaceAll('_', ' '), parent, values: pos(place) });
		const keyframes = spawnKeyframes(start, end);
		if (keyframes.length) await call('set_keyframes', { id: spawner.id, keyframes });
		return call('get_object', { id: spawner.id });
	});

	// ---------- Particle types ----------

	const AXES = ['angle', 'angle_israndom', 'angle_random_min', 'angle_random_max',
		...['spd', 'spd_add', 'spd_mul', 'rot', 'rot_spd', 'rot_spd_add', 'rot_spd_mul'].flatMap((n) => [n, `${n}_israndom`, `${n}_random_min`, `${n}_random_max`])];
	const axisGroup = (n) => ['rot_spd', 'rot', 'spd', 'angle'].find((g) => n === g || n.startsWith(`${g}_`));
	const PARTICLE_OPTIONS = `Options of a type of particle:
source: "template" (a particle of the game, chosen with sprite_template from list_assets kind particle), "sheet" (frames of a picture: sprite_tex, sprite_frame_width/height/start/end) or the id of an object to throw copies of it, such as blocks or items. spawn_rate: share of the amount, 0 to 1.
Sprite: sprite_template_still_frame, sprite_template_random_frame, sprite_template_reverse, sprite_animation_speed (frames per second), sprite_animation_onend (stop, loop, reverse), sprite_angle, sprite_angle_add.
Movement in units per second: angle (direction, [0, 0, 0] is up) with angle_speed, angle_speed_add, angle_speed_mul, and spd (straight along X, Y, Z), spd_add (added 60 times a second, [0, 0, -2] falls like in the game), spd_mul (0.5 slows down). Rotation for objects: rot, rot_spd, rot_spd_add, rot_spd_mul, rot_spawner_angle.
Look: scale, scale_add, alpha, alpha_add (-1 fades in a second), color, color_mix_enabled with color_mix and color_mix_time in seconds.
Other: text, name, spawn_region, bounding_box, bounce, bounce_factor, orbit.
Random: use {"min": 1, "max": 5} as the value of any number or list above, or two colors as {"min": "#FF0000", "max": "#FFFF00"}.`;

	// Turns short values into the options of the app
	function particleOptions(given = {}, now) {
		const options = {};
		for (const [name, value] of Object.entries(given)) {
			if (value && typeof value === 'object' && !Array.isArray(value)) {
				if (value.min === undefined || value.max === undefined) throw new Error(`${name} needs min and max`);
				const isColor = name === 'color' || name === 'color_mix';
				options[`${name}_israndom`] = true;
				options[`${name}_random_${isColor ? 'start' : 'min'}`] = value.min;
				options[`${name}_random_${isColor ? 'end' : 'max'}`] = value.max;
			} else {
				options[name] = value;
				// A plain value is exact
				if (['angle', 'angle_speed', 'angle_speed_add', 'angle_speed_mul', 'spd', 'spd_add', 'spd_mul', 'rot', 'rot_spd', 'rot_spd_add', 'rot_spd_mul', 'sprite_angle', 'sprite_angle_add', 'sprite_animation_speed', 'scale', 'scale_add', 'alpha', 'alpha_add', 'color', 'color_mix', 'color_mix_time'].includes(name) && given[`${name}_israndom`] === undefined) options[`${name}_israndom`] = false;
			}
		}
		if (('color_mix' in given || 'color_mix_time' in given) && !('color_mix_enabled' in given)) options.color_mix_enabled = true;

		// Without "extend" the app only uses X for every axis, so turn it on and keep what the other values did
		for (const name of Object.keys(options)) {
			if (!AXES.includes(name)) continue;
			if (!Array.isArray(options[name])) options[name] = [options[name], options[name], options[name]];
			const group = axisGroup(name);
			if (options[`${group}_extend`] !== undefined || now?.[`${group}_extend`]) continue;
			if (new Set(options[name]).size === 1) continue;
			options[`${group}_extend`] = true;
			for (const other of AXES) {
				if (axisGroup(other) !== group || other in options || !now) continue;
				const x = other.endsWith('_israndom') ? !!now[other][0] : now[other][0];
				options[other] = [x, x, x];
			}
		}
		return options;
	}
	// The app saves points as X, Z, Y
	const swap = (v) => [v[0], v[2], v[1]];
	async function readSpawner(who) {
		const { particles } = await call('particle_types', { id: who, action: 'list' });
		for (const type of particles.types) for (const name of AXES) type[name] = swap(type[name]);
		for (const name of Object.keys(particles)) if (/_(box_size|custom_start|custom_end)$/.test(name)) particles[name] = swap(particles[name]);
		return particles;
	}
	const shortType = (t) => ({ id: t.id, name: t.name, spawn_rate: t.spawn_rate });
	// A new type has these values until something else is set
	const NEW_TYPE = Object.fromEntries(AXES.map((n) => {
		const group = n.replace(/_(israndom|random_min|random_max)$/, '');
		const kind = n.slice(group.length + 1);
		const range = { angle: [0, 360], spd: [-20, 20], spd_add: [-1, 1], spd_mul: [0.75, 0.9], rot: [0, 360], rot_spd: [-180, 180], rot_spd_add: [-10, 10], rot_spd_mul: [0.75, 0.9] }[group];
		const v = kind === 'israndom' ? ['angle', 'rot', 'rot_spd'].includes(group) : kind === 'random_min' ? range[0] : kind === 'random_max' ? range[1] : group.endsWith('_mul') ? 1 : 0;
		return [n, [v, v, v]];
	}));

	async function particleType(who, action, type, options) {
		let now = NEW_TYPE;
		if (action === 'set' || action === 'duplicate') {
			const { types } = (await readSpawner(who));
			now = type === undefined && types.length === 1 ? types[0] : types.find((t) => t.id === type) ?? types.find((t) => t.name === type);
		}
		return call('particle_types', { id: who, action, type, options: options && particleOptions(options, now) });
	}

	tool('get_particle_types', 'Shows every setting of the types of particles in a spawner.', { id, type: str('Only this type, by id or name') }, ['id'], async ({ id: who, type }) => {
		const { types, ...spawner } = (await readSpawner(who));
		const shown = type === undefined ? types : types.filter((t) => t.id === type || t.name === type);
		if (!shown.length) throw new Error(`The spawner has no type of particle named ${type}`);
		return { spawner, types: shown };
	}, { readOnlyHint: true });
	tool('edit_particle_type', `Changes, adds, duplicates or removes a type of particle in a spawner. ${PARTICLE_OPTIONS}`, {
		id, action: { type: 'string', enum: ['set', 'add', 'duplicate', 'remove'], description: 'set by default' }, type: str('Id or name of the type. Not needed if the spawner has one type'), options: map('Options to change'),
	}, ['id'], async ({ id: who, action = 'set', type, options }) => {
		const res = await particleType(who, action, type, options);
		return { ok: true, type: res.type, types: res.particles.types.map(shortType) };
	});
	tool('create_particles', `Creates your own particle effect from nothing. ${PARTICLE_OPTIONS}`, {
		name: str('Name'), position: vec('Place of the effect'), types: { type: 'array', minItems: 1, maxItems: 16, items: { type: 'object' }, description: 'Options of each type of particle' },
		amount: num('Particles in a minute, 600 by default. With burst the number at once'), lifetime: num('Seconds each particle lives, 2 by default'), burst: bool('Spawn everything at once on the start frame instead of all the time'),
		start: num('Start spawning on this frame'), end: num('Stop spawning on this frame'), spawner: map('Other options of the spawner from list_options, such as {"particle_region_type": "box", "particle_region_box_size": [64, 64, 0]}'), parent: str('Id or name of the object to attach it to'),
	}, ['name', 'types'], async ({ name, position, types, amount = 600, lifetime = 2, burst = false, start, end, spawner = {}, parent }) => {
		const loaded = await call('import_asset', { path: path.join(appDir, 'Particles', `${PARTICLES.fire_small}.miparticles`) });
		const who = loaded.objects[0]?.id;
		if (!who) throw new Error('The particle spawner could not be created');
		await call('update_object', { id: who, name, parent, values: pos(position ?? [0, 0, 0]) });
		const old = (await readSpawner(who)).types;
		const added = [];
		for (const type of types) {
			const { spawn_rate: rate, ...options } = type; // Shares are set when every type exists
			added.push([(await particleType(who, 'add', undefined, options)).type, rate]);
		}
		for (const t of old) await call('particle_types', { id: who, action: 'remove', type: t.id });
		if (added.length > 1) for (const [type, rate] of added) if (rate !== undefined) await call('particle_types', { id: who, action: 'set', type, options: { spawn_rate: rate } });
		await call('set_options', { target: 'object', id: who, options: {
			particle_constant: !burst, particle_amount: amount, particle_region: 'particle_region_type' in spawner, particle_bounding_box_type: 'none', particle_destroy_at_animation_finish: false, particle_destroy_at_amount: false,
			particle_destroy_at_time: true, particle_destroy_seconds: lifetime, particle_destroy_seconds_israndom: false, ...spawner,
		} });
		const keyframes = spawnKeyframes(start, end);
		if (burst && start === undefined) keyframes.push({ frame: 0, values: { SPAWN: true } });
		if (keyframes.length) await call('set_keyframes', { id: who, keyframes });
		return call('get_object', { id: who });
	});

	tool('add_title', 'Adds a 3D text, also in Persian, that can appear with an animation.', {
		text: str('The text'), position: vec('Place of the text'), rotation: vec('The text is read from +Y without rotation'), scale: num('1 is normal'), color: str('Color, white by default'), glow: bool('Let the text glow'),
		animation: { type: 'string', enum: ['none', 'pop', 'fade', 'rise'] }, start: num('Frame to appear on'), face_camera: bool('Always turn to the camera'), three_d: bool('Give the letters depth, true by default'),
	}, ['text', 'position'], async ({ text, position, rotation, scale = 1, color = '#FFFFFF', glow, animation = 'none', start = 0, face_camera, three_d = true }) => {
		const size = (s) => ({ SCA_X: s, SCA_Y: s, SCA_Z: s });
		const { object } = await call('create_object', { type: 'text', text, name: text.slice(0, 40), position, rotation, scale: [scale, scale, scale], values: { RGB_MUL: color, ...(glow ? { EMISSIVE: 1, GLOW_COLOR: color } : {}) } });
		const options = { text_3d: three_d };
		if (glow) options.glow = true;
		if (face_camera !== undefined) options.text_face_camera = face_camera;
		await call('set_options', { target: 'object', id: object.id, options });
		const keyframes = {
			pop: [{ frame: start, values: size(0.001), transition: 'easeoutback' }, { frame: start + 14, values: size(scale) }],
			fade: [{ frame: start, values: { ALPHA: 0 }, transition: 'easeinoutsine' }, { frame: start + 20, values: { ALPHA: 1 } }],
			rise: [{ frame: start, values: { ALPHA: 0, POS_Z: position[2] - 12 }, transition: 'easeoutcubic' }, { frame: start + 20, values: { ALPHA: 1, POS_Z: position[2] } }],
		}[animation];
		if (keyframes) await call('set_keyframes', { id: object.id, keyframes });
		return call('get_object', { id: object.id });
	});
	tool('add_sound', 'Imports a sound or music file and plays it on a frame.', {
		path: str('Full path of an mp3, wav, ogg, flac or m4a file'), frame: num('Frame to start on'), volume: num('0 to 1'), pitch: num('0.5 to 2'), track: str('Id or name of an existing audio track'), name: str('Name of a new track'),
	}, ['path', 'frame'], async ({ path: file, frame, volume = 1, pitch = 1, track, name }) => {
		const before = new Set((await call('scene')).resources.map((r) => r.id));
		const res = await call('import_asset', { path: file });
		let sound = res.resources.find((r) => !before.has(r.id));
		if (!sound) sound = (await call('scene')).resources.find((r) => r.type === 'sound' && r.file === path.basename(file));
		if (!sound) throw new Error('The sound could not be imported');
		const to = track ?? (await call('create_object', { type: 'audio', name: name ?? path.parse(file).name })).object.id;
		await call('set_keyframes', { id: to, keyframes: [{ frame, values: { SOUND_OBJ: sound.id, SOUND_VOLUME: volume, SOUND_PITCH: pitch } }] });
		return { ok: true, track: to, sound: sound.id };
	});
}
