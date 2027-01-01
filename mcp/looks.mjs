// Shader styles, the look of a shader pack, and camera effects as clips on the timeline.
import path from 'node:path';
import { readFile, readdir, stat } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import { SHADER_RENDER } from './motion.mjs';

const round = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const AIR_OFF = { ENV_VOLUME: false };
const air = (DENSITY, SUN, AMBIENT, FALLOFF, COLOR, more = {}) => Object.fromEntries(Object.entries({ DENSITY, SUN, AMBIENT, FALLOFF, COLOR, SCATTERING: 0.6, NOISE: 0.35, NOISE_SIZE: 110, LIGHTS: 1, SPEED: 16, DISTANCE: 4000, HEIGHT: 0, ...more }).map(([k, v]) => [`ENV_VOLUME_${k}`, v]).concat([['ENV_VOLUME', true]]));
const fog = (color, distance, size) => ({ ENV_FOG_SHOW: true, ENV_FOG_CUSTOM_COLOR: true, ENV_FOG_COLOR: color, ENV_FOG_DISTANCE: distance, ENV_FOG_SIZE: size });
const sun = (time, strength, color, ambient, sky) => ({ ENV_SKY_TIME: time, ENV_SUNLIGHT_STRENGTH: strength, ENV_SUNLIGHT_COLOR: color, ENV_AMBIENT_COLOR: ambient, ENV_SKY_COLOR: sky });

const STYLES = {
	vibrant: { text: 'Bright day with strong colors and clear water', env: { ...sun(38, 7, '#FFEBCB', '#8FA9E6', '#4D8DF0'), ...fog('#B9D6F7', 11000, 10000), ...AIR_OFF }, render: { tonemapper: 'aces', exposure: 1.15, glow_radius: 1.1, glow_intensity: 0.9 }, fx: { bloom: { CAM_FX_BLOOM_THRESHOLD: 0.85, CAM_FX_BLOOM_INTENSITY: 0.3, CAM_FX_BLOOM_RADIUS: 1.4 }, color_correction: { CAM_FX_SATURATION: 1.18, CAM_FX_VIBRANCE: 0.1, CAM_FX_CONTRAST: 0.06 } } },
	golden_rays: { text: 'Low sun with visible rays and warm haze', env: { ...sun(66, 8.5, '#FFB066', '#6C78AE', '#7C9AD6'), ...fog('#E9B98A', 7000, 6600), ...air(0.07, 2.3, 0.15, 500, '#FFF1DC') }, render: { tonemapper: 'agx_punchy', exposure: 1.3 }, fx: { bloom: { CAM_FX_BLOOM_THRESHOLD: 0.8, CAM_FX_BLOOM_INTENSITY: 0.35, CAM_FX_BLOOM_RADIUS: 1.6 }, vignette: { CAM_FX_VIGNETTE_STRENGTH: 0.35, CAM_FX_VIGNETTE_SOFTNESS: 0.8 } } },
	soft_clear: { text: 'Quiet and natural with soft shadows', env: { ...sun(48, 5.5, '#FFF0DC', '#98A8C8', '#86AEE4'), ...fog('#C6D6E6', 9000, 8600), ...AIR_OFF }, render: { tonemapper: 'agx', exposure: 1.4, shadows_blur_size: 2.4 }, fx: { color_correction: { CAM_FX_CONTRAST: 0.08, CAM_FX_SATURATION: 1.05 } } },
	fantasy: { text: 'Purple and blue evening with much glow', env: { ...sun(76, 6, '#FF9AC8', '#6A5CC8', '#5B4FC0'), ...fog('#B48AE0', 4200, 4000), ...air(0.12, 1.6, 0.25, 300, '#E0B8FF') }, render: { tonemapper: 'hable', exposure: 1.4, glow_radius: 2, glow_intensity: 1.4, block_emissive: 4 }, fx: { bloom: { CAM_FX_BLOOM_THRESHOLD: 0.6, CAM_FX_BLOOM_INTENSITY: 0.6, CAM_FX_BLOOM_RADIUS: 2 }, color_correction: { CAM_FX_SATURATION: 1.2 } } },
	moonlight: { text: 'Blue night that can be read, with beams of lamps', env: { ENV_SKY_TIME: 150, ENV_SUNLIGHT_STRENGTH: 1, ENV_NIGHT_COLOR: '#2A3A66', ENV_AMBIENT_COLOR: '#3A4A78', ...fog('#16203A', 4200, 3900), ...air(0.1, 0.5, 0.08, 600, '#CFE0FF', { LIGHTS: 3 }) }, render: { tonemapper: 'agx_punchy', exposure: 1.7, block_emissive: 4 }, fx: { bloom: { CAM_FX_BLOOM_THRESHOLD: 0.7, CAM_FX_BLOOM_INTENSITY: 0.45, CAM_FX_BLOOM_RADIUS: 1.6 }, vignette: { CAM_FX_VIGNETTE_STRENGTH: 0.5, CAM_FX_VIGNETTE_SOFTNESS: 0.8 } } },
	overcast: { text: 'Grey sky, wet and flat light', env: { ...sun(30, 2, '#DDE4EC', '#8E9AA8', '#8D99A6'), ENV_SKY_CLOUDS_COLOR: '#B9C2CC', ...fog('#A7B2BD', 2600, 2400), ...air(0.18, 0.4, 0.6, 200, '#DCE4EA') }, render: { tonemapper: 'agx', exposure: 1.5 }, fx: { color_correction: { CAM_FX_SATURATION: 0.85, CAM_FX_CONTRAST: 0.08 } } },
	desert: { text: 'Hot yellow light with dust', env: { ...sun(42, 8.5, '#FFDFA6', '#B09A7C', '#8FB2DA'), ...fog('#E8CF9E', 3600, 3400), ...air(0.17, 1.1, 0.35, 220, '#E2BE8C', { NOISE: 0.7, SPEED: 40 }) }, render: { tonemapper: 'agx_punchy', exposure: 1.15 }, fx: { color_correction: { CAM_FX_SATURATION: 1.06, CAM_FX_CONTRAST: 0.08 } } },
	nether: { text: 'Red heat from below', env: { ENV_SKY_TIME: 180, ENV_SUNLIGHT_STRENGTH: 0, ENV_NIGHT_COLOR: '#4A1812', ENV_AMBIENT_COLOR: '#5A2418', ENV_SKY_COLOR: '#2A0806', ENV_SKY_CLOUDS_SHOW: false, ...fog('#3A0D08', 1600, 1500), ...air(0.25, 0, 0.35, 260, '#FF7A4A') }, render: { tonemapper: 'agx_punchy', exposure: 1.6, block_emissive: 5, glow_radius: 1.8, glow_intensity: 1.2 }, fx: { bloom: { CAM_FX_BLOOM_THRESHOLD: 0.6, CAM_FX_BLOOM_INTENSITY: 0.6, CAM_FX_BLOOM_RADIUS: 1.8 } } },
	under_water: { text: 'Blue-green water with light from above', env: { ...sun(15, 5, '#C8F4FF', '#2C7C9A', '#1B5E86'), ENV_SKY_CLOUDS_SHOW: false, ...fog('#1B6C8C', 1100, 1050), ...air(0.7, 1.8, 0.3, 0, '#4FB6D8', { NOISE: 0.25, NOISE_SIZE: 80 }) }, render: { tonemapper: 'agx', exposure: 1.5 }, fx: { distort: { CAM_FX_DISTORT_AMOUNT: 0.04 }, color_correction: { CAM_FX_SATURATION: 1.1 } } },
	horror_tape: { text: 'Old video tape at night', env: { ENV_SKY_TIME: 180, ENV_NIGHT_COLOR: '#1E2A34', ENV_AMBIENT_COLOR: '#26343C', ENV_SKY_CLOUDS_SHOW: false, ...fog('#0A0E12', 900, 850), ...air(0.14, 0.2, 0.06, 300, '#C0D0D0') }, render: { tonemapper: 'agx', exposure: 1.7 }, fx: { vhs: { CAM_FX_VHS_DISTORTION: 0.35, CAM_FX_VHS_NOISE: 0.4, CAM_FX_VHS_SCANLINES: 0.3, CAM_FX_VHS_CHROMA_SHIFT: 0.4 }, vignette: { CAM_FX_VIGNETTE_STRENGTH: 0.8 }, color_correction: { CAM_FX_SATURATION: 0.55, CAM_FX_CONTRAST: 0.14 } } },
	retro_game: { text: 'Large pixels and strong colors', env: { ...sun(35, 6, '#FFF0D0', '#8894C8', '#5A9AF0'), ENV_FOG_SHOW: false, ...AIR_OFF }, render: { tonemapper: 'none', exposure: 1 }, fx: { pixelate: { CAM_FX_PIXELATE_AMOUNT: 4 }, color_correction: { CAM_FX_SATURATION: 1.25, CAM_FX_CONTRAST: 0.1 } } },
};

// The values of an effect while nothing can be seen of it, and while it is clear
const CLIPS = {
	fade: { off: { MIX_PERCENT: 0 }, on: { MIX_COLOR: '#000000', MIX_PERCENT: 1 } },
	shake: { off: { CAM_FX_SHAKE_STRENGTH_X: 0, CAM_FX_SHAKE_STRENGTH_Y: 0, CAM_FX_SHAKE_STRENGTH_Z: 0 }, on: { CAM_FX_SHAKE_STRENGTH_X: 1, CAM_FX_SHAKE_STRENGTH_Y: 1, CAM_FX_SHAKE_STRENGTH_Z: 1 } },
	dof: { off: { CAM_FX_DOF_BLUR_SIZE: 0 }, on: { CAM_FX_DOF_BLUR_SIZE: 0.015 } },
	bloom: { off: { CAM_FX_BLOOM_INTENSITY: 0 }, on: { CAM_FX_BLOOM_INTENSITY: 0.8, CAM_FX_BLOOM_THRESHOLD: 0.6, CAM_FX_BLOOM_RADIUS: 1.6 } },
	lens_dirt: { off: { CAM_FX_LENS_DIRT_INTENSITY: 0 }, on: { CAM_FX_LENS_DIRT_INTENSITY: 0.7 } },
	grain: { off: { CAM_FX_GRAIN_STRENGTH: 0 }, on: { CAM_FX_GRAIN_STRENGTH: 0.15 } },
	vignette: { off: { CAM_FX_VIGNETTE_STRENGTH: 0 }, on: { CAM_FX_VIGNETTE_STRENGTH: 0.8 } },
	chromatic_aberration: { off: { CAM_FX_CA_BLUR_AMOUNT: 0 }, on: { CAM_FX_CA_BLUR_AMOUNT: 0.06 } },
	distort: { off: { CAM_FX_DISTORT_AMOUNT: 0 }, on: { CAM_FX_DISTORT_AMOUNT: 0.15 } },
	light_management: { off: { CAM_FX_EXPOSURE: 1 }, on: { CAM_FX_EXPOSURE: 2 } },
	color_correction: { off: { CAM_FX_SATURATION: 1, CAM_FX_CONTRAST: 0, CAM_FX_BRIGHTNESS: 0 }, on: { CAM_FX_SATURATION: 0 } },
	motion_blur: { off: { CAM_FX_MOTION_BLUR_STRENGTH: 0 }, on: { CAM_FX_MOTION_BLUR_STRENGTH: 1 } },
	vhs: { off: { CAM_FX_VHS_DISTORTION: 0, CAM_FX_VHS_NOISE: 0, CAM_FX_VHS_SCANLINES: 0, CAM_FX_VHS_CHROMA_SHIFT: 0 }, on: { CAM_FX_VHS_DISTORTION: 0.5, CAM_FX_VHS_NOISE: 0.5, CAM_FX_VHS_SCANLINES: 0.35, CAM_FX_VHS_CHROMA_SHIFT: 0.5 } },
	pixelate: { off: { CAM_FX_PIXELATE_AMOUNT: 1 }, on: { CAM_FX_PIXELATE_AMOUNT: 6 } },
};
// [effect, values, part of the clip that fades in, part that fades out]
const MOMENTS = {
	impact: { text: 'A hit: short shake, color fringes and a light flash', seconds: 0.5, parts: [['shake', { CAM_FX_SHAKE_STRENGTH_X: 3, CAM_FX_SHAKE_STRENGTH_Y: 3, CAM_FX_SHAKE_STRENGTH_Z: 3, CAM_FX_SHAKE_SPEED_X: 3, CAM_FX_SHAKE_SPEED_Y: 3, CAM_FX_SHAKE_SPEED_Z: 3 }, 0, 0.9], ['chromatic_aberration', { CAM_FX_CA_BLUR_AMOUNT: 0.08 }, 0, 0.8], ['light_management', { CAM_FX_EXPOSURE: 2.2 }, 0, 0.4]] },
	flash: { text: 'White flash, for lightning and magic', seconds: 0.4, parts: [['fade', { MIX_COLOR: '#FFFFFF', MIX_PERCENT: 0.9 }, 0.1, 0.9]] },
	glitch: { text: 'A broken signal', seconds: 0.6, parts: [['vhs', { CAM_FX_VHS_DISTORTION: 1, CAM_FX_VHS_NOISE: 0.8, CAM_FX_VHS_SCANLINES: 0.6, CAM_FX_VHS_CHROMA_SHIFT: 1 }, 0, 0], ['pixelate', { CAM_FX_PIXELATE_AMOUNT: 7 }, 0, 0.3]] },
	dream: { text: 'Soft glowing picture', seconds: 4, parts: [['bloom', { CAM_FX_BLOOM_THRESHOLD: 0.45, CAM_FX_BLOOM_INTENSITY: 1, CAM_FX_BLOOM_RADIUS: 2 }, 0.2, 0.2], ['vignette', { CAM_FX_VIGNETTE_STRENGTH: 0.6, CAM_FX_VIGNETTE_COLOR: '#FFFFFF', CAM_FX_VIGNETTE_SOFTNESS: 1 }, 0.2, 0.2]] },
	flashback: { text: 'Grey old picture', seconds: 4, parts: [['color_correction', { CAM_FX_SATURATION: 0.1, CAM_FX_CONTRAST: 0.15, CAM_FX_BRIGHTNESS: 0 }, 0.1, 0.1], ['grain', { CAM_FX_GRAIN_STRENGTH: 0.2, CAM_FX_GRAIN_SATURATION: 0 }, 0.1, 0.1], ['vignette', { CAM_FX_VIGNETTE_STRENGTH: 0.8 }, 0.1, 0.1]] },
	tension: { text: 'The picture closes in slowly', seconds: 5, parts: [['vignette', { CAM_FX_VIGNETTE_STRENGTH: 1, CAM_FX_VIGNETTE_RADIUS: 0.85 }, 0.9, 0.05], ['shake', { CAM_FX_SHAKE_STRENGTH_X: 0.4, CAM_FX_SHAKE_STRENGTH_Y: 0.4, CAM_FX_SHAKE_STRENGTH_Z: 0.4 }, 0.9, 0.05], ['color_correction', { CAM_FX_SATURATION: 0.6, CAM_FX_CONTRAST: 0.12, CAM_FX_BRIGHTNESS: 0 }, 0.9, 0.05]] },
	dizzy: { text: 'Everything swims, after a hit on the head', seconds: 4, parts: [['distort', { CAM_FX_DISTORT_AMOUNT: 0.2 }, 0.3, 0.3], ['chromatic_aberration', { CAM_FX_CA_BLUR_AMOUNT: 0.07 }, 0.3, 0.3]] },
	security_camera: { text: 'Video from a cheap camera', seconds: 5, parts: [['vhs', { CAM_FX_VHS_DISTORTION: 0.12, CAM_FX_VHS_NOISE: 0.35, CAM_FX_VHS_SCANLINES: 0.8, CAM_FX_VHS_CHROMA_SHIFT: 0.1 }, 0, 0], ['color_correction', { CAM_FX_SATURATION: 0.1, CAM_FX_CONTRAST: 0.1, CAM_FX_BRIGHTNESS: 0 }, 0, 0]] },
};
const MARK = ' clip';

// Text files of a folder or zip
async function readPack(file) {
	const want = (n) => /\.(glsl|properties|vsh|fsh|settings|txt)$/i.test(n) && /shaders\//i.test(n), out = [];
	if ((await stat(file)).isDirectory()) {
		const walk = async (d) => { for (const e of await readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) await walk(p); else if (want(p.replaceAll('\\', '/')) && out.length < 800) out.push([e.name, await readFile(p, 'utf8')]); } }; await walk(file); return out;
	}
	const b = await readFile(file); let end = b.length - 22; while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--; if (end < 0) throw new Error('This is not a zip file or a folder');
	let at = b.readUInt32LE(end + 16), total = 0;
	for (let i = b.readUInt16LE(end + 10); i > 0 && b.readUInt32LE(at) === 0x02014b50; i--) {
		const method = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), full = b.readUInt32LE(at + 24), nl = b.readUInt16LE(at + 28), skip = b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32), start = b.readUInt32LE(at + 42), name = b.toString('utf8', at + 46, at + 46 + nl); at += 46 + nl + skip;
		if (!want(name) || full > 2e6 || total > 4e7) continue; total += full;
		const from = start + 30 + b.readUInt16LE(start + 26) + b.readUInt16LE(start + 28), raw = b.subarray(from, from + size); out.push([path.basename(name), (method === 8 ? inflateRawSync(raw, { maxOutputLength: 2e6 }) : raw).toString('utf8')]);
	}
	return out;
}
// Settings a pack writes down, by the words in their names
function packSettings(files) {
	const all = new Map(), off = new Set();
	for (const [, text] of files) { for (const m of text.matchAll(/^[ \t]*(\/\/[ \t]*)?#define[ \t]+(\w+)(?:[ \t]+(-?[\d.]+))?[ \t]*(?:\/\/.*)?$/gm)) { const n = m[2].toLowerCase(); if (m[1]) { if (!all.has(n)) off.add(n); } else { off.delete(n); if (!all.has(n)) all.set(n, m[3] === undefined ? true : Number(m[3])); } } for (const m of text.matchAll(/^[ \t]*const[ \t]+(?:float|int|bool)[ \t]+(\w+)[ \t]*=[ \t]*([\d.]+|true|false)/gm)) { const n = m[1].toLowerCase(); if (!all.has(n)) all.set(n, m[2] === 'true' ? true : m[2] === 'false' ? false : Number(m[2])); } }
	const find = (re, test) => { for (const [n, v] of all) if (re.test(n) && test(v)) return v; };
	return { count: all.size, number: (re, lo, hi) => find(re, (v) => typeof v === 'number' && v >= lo && v <= hi), on: (re) => find(re, (v) => v === true || (typeof v === 'number' && v > 0)) !== undefined, off: (re) => [...off].some((n) => re.test(n)) };
}

export function registerLooks({ tool, call, str, num, bool, map }) {
	const pick = (o) => ({ type: 'string', enum: Object.keys(o), description: Object.entries(o).map(([k, v]) => (v.text ? `${k}: ${v.text}` : k)).join('. ') }), camera = str('Id or name of the camera');
	const addFx = async (cam, fx) => { const out = []; for (const [effect, values] of Object.entries(fx)) out.push((await call('create_object', { type: 'camera_effect', asset: effect, parent: cam, name: effect.replaceAll('_', ' '), values })).object.id); return out; };
	const apply = async ({ env, render, fx }, { cam, dir, samples = 32, wetness }) => {
		await call('environment', { values: { ENV_SUNLIGHT_SPECULAR_STRENGTH: 0.45, ENV_SKY_CLOUDS_SHOW: true, ENV_SKY_CLOUDS_COLOR: '#FFFFFF', ...env, ...(dir === undefined ? {} : { ENV_SKY_ROTATION: dir }) } });
		await call('set_options', { target: 'render', renderer: 'realistic', options: { ...SHADER_RENDER, samples, ...render } });
		if (wetness !== undefined) { const { objects } = await call('scene', {}); for (const o of objects.filter((v) => v.type === 'scenery')) await call('update_object', { id: o.id, values: { ROUGHNESS: round(1 - clamp(wetness, 0, 1)) } }); }
		return cam ? addFx(cam, fx ?? {}) : [];
	};

	tool('shader_style', 'Gives the whole project the look of a kind of shader pack in one step: sun, sky, air, water, bounced light, and effects on a camera. Render with renderer "realistic".', {
		style: pick(STYLES), camera: { ...camera, description: 'Camera that gets the glow and colors of the style' }, sun_direction: num('Turns the sun, in degrees'), wetness: num('How much blocks of sceneries reflect, from 0 to 1'), samples: num('Quality, 32 by default'),
	}, ['style'], async ({ style, camera: cam, sun_direction: dir, wetness, samples }) => {
		if (!STYLES[style]) throw new Error(`style must be one of: ${Object.keys(STYLES).join(', ')}`);
		return { ok: true, style, effects: await apply(STYLES[style], { cam, dir, samples, wetness }) };
	});

	tool('shaderpack_look', 'Reads the settings of a Minecraft shader pack (zip or folder) and builds a similar look with the renderer of this app: brightness, colors, glow, rays, fog, water, blur and dark corners. The shaders of the pack itself do not run here, so it is close and not the same.', {
		path: str('Full path of the zip or folder'), camera, samples: num('Quality, 32 by default'),
	}, ['path'], async ({ path: file, camera: cam, samples }) => {
		const files = await readPack(file); if (!files.length) throw new Error('No shaders folder was found in this pack');
		const s = packSettings(files), name = path.parse(file).name, base = structuredClone(/fantas|dream|magic/i.test(name) ? STYLES.fantasy : /vibrant|vivid|color/i.test(name) ? STYLES.vibrant : STYLES.soft_clear), found = {};
		const note = (k, v) => { if (v !== undefined) found[k] = v; return v; };
		const exposure = note('exposure', s.number(/^(.*_)?exposure(_?mult.*|_?strength|_?value)?$/, 0.2, 4)), saturation = note('saturation', s.number(/saturation/, 0.3, 2)), contrast = note('contrast', s.number(/contrast/, 0.5, 2)), vibrance = note('vibrance', s.number(/vibrance/, 0, 2)), bloomSize = note('bloom_strength', s.number(/bloom_?(strength|intensity|amount)/, 0, 10));
		const has = { bloom: s.on(/bloom/), rays: s.on(/volumetric|godray|light_?shaft|vl_/), dof: s.on(/^(dof|depth_?of_?field)/), vignette: s.on(/vignette/), blur: s.on(/motion_?blur/), fringe: s.on(/chromatic|aberration/), reflections: s.on(/reflection|ssr/), grain: s.on(/film_?grain/), aces: s.on(/aces/), agx: s.on(/agx/), uchimura: s.on(/uchimura|gran_?turismo/), lottes: s.on(/lottes/) };
		const fx = { color_correction: { CAM_FX_SATURATION: round(saturation ?? 1.08), CAM_FX_CONTRAST: round(contrast === undefined ? 0.08 : clamp(contrast - 1, -0.2, 0.3)), ...(vibrance === undefined ? {} : { CAM_FX_VIBRANCE: round(clamp(vibrance > 0.6 ? vibrance - 1 : vibrance, -0.3, 0.5)) }) } };
		if (has.bloom) fx.bloom = { CAM_FX_BLOOM_THRESHOLD: 0.78, CAM_FX_BLOOM_INTENSITY: round(clamp((bloomSize ?? 1) * 0.35, 0.1, 0.8)), CAM_FX_BLOOM_RADIUS: 1.6 }; if (has.vignette) fx.vignette = { CAM_FX_VIGNETTE_STRENGTH: 0.4, CAM_FX_VIGNETTE_SOFTNESS: 0.8 }; if (has.fringe) fx.chromatic_aberration = { CAM_FX_CA_BLUR_AMOUNT: 0.015 }; if (has.blur) fx.motion_blur = { CAM_FX_MOTION_BLUR_STRENGTH: 0.5 }; if (has.grain) fx.grain = { CAM_FX_GRAIN_STRENGTH: 0.05 };
		Object.assign(base.env, has.rays ? air(0.3, 1.1, 0.2, 500, '#FFF1DC') : AIR_OFF, has.rays ? { ENV_SKY_TIME: 60 } : {});
		Object.assign(base.render, { tonemapper: has.agx ? 'agx_punchy' : has.aces ? 'aces' : has.uchimura ? 'uchimura' : has.lottes ? 'lottes' : 'agx_punchy', exposure: round(clamp((exposure ?? 1) * 1.25, 0.6, 2.5)), reflections: has.reflections || !s.off(/reflection/) });
		const effects = await apply({ ...base, fx }, { cam, samples });
		return { ok: true, pack: name, settings_read: s.count, used: { ...found, ...Object.fromEntries(Object.entries(has).filter(([, v]) => v)) }, effects, note: `The look was built from the settings of the pack, its own shaders are not used${has.dof ? '. The pack uses depth of field, add it with camera_focus' : ''}` };
	});

	tool('camera_clip', `Puts a camera effect on a part of the timeline, as a clip that fades in and out. Use a ready moment or a single effect. Moments: ${Object.entries(MOMENTS).map(([k, v]) => `${k}: ${v.text}`).join('. ')}.`, {
		camera, moment: { type: 'string', enum: Object.keys(MOMENTS) }, effect: pick(CLIPS), start: num('First frame'), end: num('Last frame. Left out, a moment has its own length'), fade_in: num('Frames to appear'), fade_out: num('Frames to disappear'), strength: num('1 is normal'), values: map('Values of the single effect while it is fully visible'),
	}, ['camera', 'start'], async ({ camera: cam, moment, effect, start, end, fade_in: fin, fade_out: fout, strength = 1, values }) => {
		if (!moment === !effect) throw new Error('Give a moment or an effect'); const { project } = await call('status'), m = MOMENTS[moment]; if (moment && !m) throw new Error(`moment must be one of: ${Object.keys(MOMENTS).join(', ')}`); if (effect && !CLIPS[effect]) throw new Error(`effect must be one of: ${Object.keys(CLIPS).join(', ')}`);
		const last = end ?? Math.round(start + (m?.seconds ?? 2) * (project.tempo ?? 24)), len = last - start; if (len < 1) throw new Error('end must be after start');
		const made = [];
		for (const [fx, full, a, b] of m ? m.parts : [[effect, { ...CLIPS[effect].on, ...values }, 0.2, 0.2]]) {
			const off = CLIPS[fx].off, on = Object.fromEntries(Object.entries(full).map(([k, v]) => [k, off[k] !== undefined && typeof v === 'number' ? round(off[k] + (v - off[k]) * strength) : v])), i = Math.round(fin ?? len * a), o = Math.round(fout ?? len * b), steady = Object.fromEntries(Object.entries(on).filter(([k]) => off[k] === undefined));
			const keyframes = []; if (start > 0) keyframes.push({ frame: 0, values: { ...steady, ...off, VISIBLE: false }, transition: 'instant' });
			keyframes.push({ frame: start, values: { ...steady, ...(i ? off : on), VISIBLE: true }, transition: i ? 'easeoutquad' : 'linear' }); if (i) keyframes.push({ frame: start + i, values: { ...on }, transition: 'linear' }); const out = Math.max(start + i + 1, last - o);
			if (o && out < last) keyframes.push({ frame: out, values: { ...on }, transition: 'easeinoutsine' }); keyframes.push({ frame: last, values: { ...(o ? off : on), VISIBLE: false } });
			const { object } = await call('create_object', { type: 'camera_effect', asset: fx, parent: cam, name: `${(moment ?? fx).replaceAll('_', ' ')}${m ? ` ${fx.replaceAll('_', ' ')}` : ''}${MARK}`, values: { ...steady, ...off } }); await call('set_keyframes', { id: object.id, keyframes }); made.push({ id: object.id, effect: fx });
		}
		return { ok: true, start, end: last, clips: made };
	});
	tool('list_clips', 'Lists the effect clips of a camera with their first and last frame, or moves one of them on the timeline.', { camera, move: str('Id of a clip to move'), to: num('New first frame of that clip') }, ['camera'], async ({ camera: cam, move, to }) => {
		const { object } = await call('get_object', { id: cam }), { objects } = await call('scene', {}), clips = [];
		for (const o of objects.filter((v) => v.parent === object.id && v.name?.endsWith(MARK))) { const { object: c } = await call('get_object', { id: o.id }), k = c.keyframes.filter((f, i, l) => f > 0 || l.length < 3); clips.push({ id: o.id, name: o.name, start: k[0], end: k.at(-1) }); }
		if (move) { const clip = clips.find((c) => c.id === move); if (!clip || to === undefined) throw new Error('Give the id of a clip and the new frame'); await call('edit_keyframes', { id: move, mode: 'move', start: clip.start, end: clip.end, offset: Math.round(to - clip.start) }); clip.end += to - clip.start; clip.start = to; }
		return { ok: true, clips };
	});
}
