// A film look: strong contrast, glow, haze and depth of field.
import { SHADER_RENDER } from './motion.mjs';
const round = (n) => Math.round(n * 1000) / 1000, sub = (a, b) => a.map((v, i) => v - b[i]);
const FILMS = {
	golden_mist: { env: { ENV_SKY_TIME: 66, ENV_SUNLIGHT_STRENGTH: 9, ENV_SUNLIGHT_COLOR: '#FFA85C', ENV_AMBIENT_COLOR: '#4A5580', ENV_SKY_COLOR: '#8FA3C8', ENV_SKY_CLOUDS_COLOR: '#FFD9B0', ENV_FOG_COLOR: '#E2A878' }, exposure: 1.25, text: 'Low warm sun, orange air and dark cool shadows' },
	cold_morning: { env: { ENV_SKY_TIME: -66, ENV_SUNLIGHT_STRENGTH: 6, ENV_SUNLIGHT_COLOR: '#FFE3C2', ENV_AMBIENT_COLOR: '#4C6088', ENV_SKY_COLOR: '#9DB4CC', ENV_SKY_CLOUDS_COLOR: '#E6EEF6', ENV_FOG_COLOR: '#A9BBCB' }, exposure: 1.25, text: 'Pale sun and blue mist' },
	moody: { env: { ENV_SKY_TIME: 58, ENV_SUNLIGHT_STRENGTH: 5, ENV_SUNLIGHT_COLOR: '#FFDDB0', ENV_AMBIENT_COLOR: '#2C3448', ENV_SKY_COLOR: '#5F6E84', ENV_SKY_CLOUDS_COLOR: '#8A94A2', ENV_FOG_COLOR: '#6C7684' }, exposure: 1.3, text: 'Dark and heavy with one clear source of light' },
};

export function registerFilm({ tool, call, str, num, bool }) {
	const point = { anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }] }, color = str('Color such as #FFC58A');
	const pick = (o) => ({ type: 'string', enum: Object.keys(o), description: Object.entries(o).map(([k, v]) => `${k}: ${v.text}`).join('. ') });
	const place = async (t) => (Array.isArray(t) ? t : (await call('get_object', { id: t })).object.world_position);
	tool('film_look', 'Gives the scene and a camera the look of a shader or film picture in one step: one strong light against dark cool shadows, glow around bright places, depth of field on the subject, dark corners and light that bounces. Render with renderer "realistic".', {
		camera: str('Id or name of the camera'), subject: { ...point, description: 'What stays sharp' }, film: pick(FILMS), frame: num('Frame on which the distance of the subject is measured'), sun_direction: num('ENV_SKY_ROTATION, turns the sun. The sun behind or beside the subject looks best: 0 is a sun from +Y, 90 from +X'), blur: num('Depth of field, 1 is normal and 0 is none'), haze: num('Haze in the distance, 1 is normal and 0 is none'), samples: num('Quality, 32 by default'),
	}, ['camera', 'film'], async ({ camera, subject, film, frame, sun_direction: dir, blur = 1, haze = 1, samples = 32 }) => {
		const f = FILMS[film]; if (!f) throw new Error(`film must be one of: ${Object.keys(FILMS).join(', ')}`); const { project } = await call('status'); if (frame !== undefined) await call('timeline', { frame });
		try {
			await call('environment', { values: { ...f.env, ENV_SUNLIGHT_SPECULAR_STRENGTH: 0.45, ENV_SKY_SUN_SCALE: 1.5, ENV_FOG_SHOW: haze > 0, ENV_FOG_CUSTOM_COLOR: true, ENV_FOG_DISTANCE: round(4200 / Math.max(haze, 0.1)), ENV_FOG_SIZE: round(4100 / Math.max(haze, 0.1)), ...(dir === undefined ? {} : { ENV_SKY_ROTATION: dir }) } });
			await call('set_options', { target: 'render', renderer: 'realistic', options: { ...SHADER_RENDER, samples, tonemapper: 'agx_punchy', exposure: f.exposure } });
			const effects = [], fx = async (asset, values) => effects.push((await call('create_object', { type: 'camera_effect', asset, parent: camera, values })).object.id);
			await fx('bloom', { CAM_FX_BLOOM_THRESHOLD: 0.78, CAM_FX_BLOOM_INTENSITY: 0.35, CAM_FX_BLOOM_RADIUS: 1.6 }); await fx('vignette', { CAM_FX_VIGNETTE_STRENGTH: 0.45, CAM_FX_VIGNETTE_RADIUS: 1, CAM_FX_VIGNETTE_SOFTNESS: 0.8 }); await fx('color_correction', { CAM_FX_CONTRAST: 0.1, CAM_FX_SATURATION: 1.06 });
			if (subject !== undefined && blur > 0) { const d = Math.hypot(...sub(await place(subject), (await call('get_object', { id: camera })).object.world_position)); await fx('dof', { CAM_FX_DOF_DEPTH: round(d), CAM_FX_DOF_RANGE: round(Math.max(20, d * 0.16)), CAM_FX_DOF_FADE_SIZE: round(d * 1.3), CAM_FX_DOF_BLUR_SIZE: round(0.014 * blur) }); }
			return { ok: true, film, effects, tip: 'The sharp distance does not follow a moving camera: set CAM_FX_DOF_DEPTH again when it moves' };
		} finally { await call('timeline', { frame: project.frame }); }
	});
}