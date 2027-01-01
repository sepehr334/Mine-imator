// Light and smoke in the air, pictures for lights, flipbook effects, movement from sound, and a render queue.
import path from 'node:path';
import os from 'node:os';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lookRotation } from './studio.mjs';
import { readPng, writePng, cropPng, LIGHT_PICTURES, drawLightPicture } from './pictures.mjs';

const round = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const EFFECTS_DIR = process.env.MINEIMATOR_EFFECTS ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'effects');

const AIR = {
	sunbeams: { text: 'Rays of a low sun between buildings and trees', values: { DENSITY: 0.1, SUN: 2, AMBIENT: 0.15, SCATTERING: 0.65, FALLOFF: 500, NOISE: 0.3, NOISE_SIZE: 120, COLOR: '#FFF1DC' } },
	morning_mist: { text: 'Soft mist over the ground', values: { DENSITY: 0.35, SUN: 1, AMBIENT: 0.5, SCATTERING: 0.5, FALLOFF: 70, NOISE: 0.6, NOISE_SIZE: 90, COLOR: '#E8F0F8' } },
	night_beams: { text: 'Dark air in which lamps and spot lights have visible beams', values: { DENSITY: 0.12, SUN: 0.5, AMBIENT: 0.08, LIGHTS: 3, SCATTERING: 0.45, FALLOFF: 600, NOISE: 0.35, NOISE_SIZE: 70, COLOR: '#FFFFFF' } },
	dust: { text: 'Dry dust that drifts', values: { DENSITY: 0.25, SUN: 1.2, AMBIENT: 0.35, SCATTERING: 0.55, FALLOFF: 220, NOISE: 0.75, NOISE_SIZE: 60, SPEED: 40, COLOR: '#E2BE8C' } },
	thick_fog: { text: 'Heavy fog that hides the distance', values: { DENSITY: 1, SUN: 0.5, AMBIENT: 0.8, SCATTERING: 0.3, FALLOFF: 400, NOISE: 0.35, NOISE_SIZE: 160, COLOR: '#DCE4EA' } },
	under_water: { text: 'Blue water with light from above', values: { DENSITY: 0.7, SUN: 1.8, AMBIENT: 0.35, SCATTERING: 0.5, FALLOFF: 0, NOISE: 0.25, NOISE_SIZE: 80, COLOR: '#4FB6D8' } },
	off: { text: 'Clear air', values: {} },
};

// depth: how much can be seen through the middle, 3 is almost solid. light: own brightness, because shade does not make smoke black in the air
const MEDIUMS = {
	smoke: { text: 'Dark smoke that rises', color: '#6E6A66', depth: 5, soft: 0.25, noise: 1, detail: 0.35, rise: 14, turbulence: 2, light: 0.12 },
	steam: { text: 'White steam', color: '#FFFFFF', depth: 2, soft: 0.4, noise: 1, detail: 0.3, rise: 18, turbulence: 3, light: 0.35 },
	cloud: { text: 'A thick white cloud', color: '#FFFFFF', depth: 8, soft: 0.2, noise: 1, detail: 0.4, rise: 0, drift: 3, turbulence: 0, light: 0.4 },
	fog: { text: 'A bank of thin fog', color: '#E8EEF4', depth: 1, soft: 0.5, noise: 0.7, detail: 0.6, rise: 0, drift: 4, turbulence: 0, light: 0.35 },
	fire_glow: { text: 'Glowing hot gas', color: '#FF7A1E', depth: 3, soft: 0.35, noise: 1, detail: 0.3, rise: 30, turbulence: 4, light: 3 },
	magic: { text: 'Glowing magic mist', color: '#8A5BFF', depth: 2, soft: 0.45, noise: 1, detail: 0.3, rise: 6, turbulence: 5, light: 2 },
	dust_cloud: { text: 'Dust after a hit or a fall', color: '#B79B78', depth: 3.5, soft: 0.35, noise: 1, detail: 0.35, rise: 4, turbulence: 1, light: 0.25 },
	pixel_smoke: { text: 'Smoke made of small cubes, as in the game', color: '#8C8884', depth: 5, soft: 0.1, noise: 1, detail: 0.35, rise: 10, turbulence: 0, light: 0.2, voxel: 2 },
};
const list = (o) => Object.entries(o).map(([k, v]) => `${k}: ${v.text}`).join('. ');

// Sheets of an effect library, described by effects.json next to the pictures
function library() {
	try { return JSON.parse(readFileSync(path.join(EFFECTS_DIR, 'effects.json'), 'utf8')); } catch { return {}; }
}

// Other sound formats are changed to wav by Windows itself
const TO_WAV = `param($from,$to)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime];[void][Windows.Media.Transcoding.MediaTranscoder,Windows.Media,ContentType=WindowsRuntime];[void][Windows.Media.MediaProperties.MediaEncodingProfile,Windows.Media,ContentType=WindowsRuntime]
$m=[WindowsRuntimeSystemExtensions].GetMethods()|Where-Object{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1}
$op=$m|Where-Object{$_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'}|Select-Object -First 1
$act=$m|Where-Object{$_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress\`1'}|Select-Object -First 1
function Wait-Op($o,$t){$k=$op.MakeGenericMethod($t).Invoke($null,@($o));$k.Wait();$k.Result}
$in=Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($from)) ([Windows.Storage.StorageFile])
$dir=Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync([IO.Path]::GetDirectoryName($to))) ([Windows.Storage.StorageFolder])
$out=Wait-Op ($dir.CreateFileAsync([IO.Path]::GetFileName($to),[Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
$p=[Windows.Media.MediaProperties.MediaEncodingProfile]::CreateWav([Windows.Media.MediaProperties.AudioEncodingQuality]::Low)
$r=Wait-Op ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($in,$out,$p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if(-not $r.CanTranscode){throw $r.FailureReason}
$act.MakeGenericMethod([double]).Invoke($null,@($r.TranscodeAsync())).Wait()`;

async function readSound(file) {
	if (!existsSync(file)) throw new Error(`No sound was found at ${file}`);
	let folder, wav = file;
	try {
		if (path.extname(file).toLowerCase() !== '.wav') {
			if (process.platform !== 'win32') throw new Error('Only wav files can be read on this system');
			folder = await mkdtemp(path.join(os.tmpdir(), 'sound-')); wav = path.join(folder, 'sound.wav');
			const script = path.join(folder, 'wav.ps1'); await writeFile(script, TO_WAV);
			await new Promise((done, fail) => execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, path.resolve(file), wav], { timeout: 120_000 }, (e) => (e || !existsSync(wav) ? fail(new Error('This sound could not be read, save it as a wav file first')) : done())));
		}
		const b = await readFile(wav); let at = 12, rate = 0, channels = 1, bits = 16, format = 1, data;
		if (b.toString('latin1', 0, 4) !== 'RIFF') throw new Error('This is not a wav file');
		while (at + 8 <= b.length) { const type = b.toString('latin1', at, at + 4), size = b.readUInt32LE(at + 4); if (type === 'fmt ') { format = b.readUInt16LE(at + 8); channels = b.readUInt16LE(at + 10); rate = b.readUInt32LE(at + 12); bits = b.readUInt16LE(at + 22); } if (type === 'data') { data = b.subarray(at + 8, Math.min(b.length, at + 8 + size)); break; } at += 8 + size + (size & 1); }
		if (!data || !rate) throw new Error('This wav file has no sound');
		const bytes = bits / 8, get = bits === 8 ? (o) => (data[o] - 128) / 128 : bits === 16 ? (o) => data.readInt16LE(o) / 32768 : bits === 24 ? (o) => data.readIntLE(o, 3) / 8388608 : format === 3 ? (o) => data.readFloatLE(o) : (o) => data.readInt32LE(o) / 2147483648;
		const total = Math.floor(data.length / (bytes * channels)), samples = new Float32Array(total);
		for (let i = 0; i < total; i++) samples[i] = get(i * bytes * channels);
		return { rate, samples };
	} finally { if (folder) await rm(folder, { recursive: true, force: true }); }
}

// Loudness of a part of the sound for every frame, from 0 to 1
function levels({ rate, samples }, band, fps, from, count) {
	const low = (hz) => 1 - Math.exp((-2 * Math.PI * hz) / rate), [lo, hi] = { all: [0, 0], bass: [0, 150], voice: [250, 3000], treble: [4000, 0] }[band];
	const sums = new Float64Array(count), sizes = new Float64Array(count); let a = 0, a2 = 0, b = 0;
	for (let i = 0; i < samples.length; i++) {
		let v = samples[i];
		if (hi) { a += (v - a) * low(hi); a2 += (a - a2) * low(hi); v = a2; }
		if (lo) { b += (v - b) * low(lo); v -= b; }
		const f = Math.floor((i / rate) * fps - from); if (f >= 0 && f < count) { sums[f] += v * v; sizes[f]++; }
	}
	const level = Array.from(sums, (s, i) => (sizes[i] ? Math.sqrt(s / sizes[i]) : 0)), top = [...level].sort((x, y) => x - y)[Math.floor(count * 0.97)] || 1;
	return level.map((v) => clamp(v / top, 0, 1));
}

export function registerVolume({ tool, call, str, num, bool, map, id, appDir }) {
	const point = { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, target = { anyOf: [{ type: 'string' }, point], description: 'Id or name of an object, or a point [x, y, z]' };
	const color = str('Color such as #FFC58A'), pick = (o) => ({ type: 'string', enum: Object.keys(o), description: list(o) });
	const place = async (t) => { if (Array.isArray(t)) return t; const { object: o } = await call('get_object', { id: t }); return o.type === 'character' || o.type === 'char' ? [o.world_position[0], o.world_position[1], o.world_position[2] + 18] : o.world_position; };
	const importPicture = async (file) => { const { resources } = await call('import_asset', { path: file, kind: 'texture' }); if (!resources?.[0]) throw new Error(`${path.basename(file)} could not be imported`); return resources[0].id; };
	const temporary = async (run) => { const folder = await mkdtemp(path.join(os.tmpdir(), 'mine-imator-')); try { return await run(folder); } finally { await rm(folder, { recursive: true, force: true }); } };

	tool('volumetric_light', 'Lets the air catch light, as in a film: rays of the sun, visible beams of lamps, mist and dust with real shadows in them. Seen with the renderers standard and realistic. The sun gives rays only where something stands in its way, and it looks strongest when the camera looks toward it.', {
		air: pick(AIR), density: num('1 is the density of the chosen air, 2 is twice as thick'), sun: num('Strength of the rays of the sun, 1 is normal'), lights: num('Strength of the beams of lamps, 1 is normal'), color,
		ground: num('Height at which the mist is thickest, 0 by default'), frame: num('Set it as a keyframe on this frame. Needs an object of the type environment'), quality: num('Steps, 32 by default. 64 or more for thin sharp rays'), values: map('Other values that start with ENV_VOLUME_'),
	}, ['air'], async ({ air, density = 1, sun = 1, lights = 1, color: tint, ground = 0, frame, quality, values }) => {
		if (!AIR[air]) throw new Error(`air must be one of: ${Object.keys(AIR).join(', ')}`);
		const set = { ENV_VOLUME: air !== 'off' };
		if (air !== 'off') {
			for (const [k, v] of Object.entries({ SPEED: 16, DISTANCE: 4000, ...AIR[air].values })) set[`ENV_VOLUME_${k}`] = v;
			set.ENV_VOLUME_DENSITY = round(set.ENV_VOLUME_DENSITY * density); set.ENV_VOLUME_SUN = round(set.ENV_VOLUME_SUN * sun); set.ENV_VOLUME_LIGHTS = lights; set.ENV_VOLUME_HEIGHT = ground;
			if (tint) set.ENV_VOLUME_COLOR = tint;
		}
		const res = await call('environment', { values: { ...set, ...values }, ...(frame === undefined ? {} : { frame }) });
		if (quality) await call('set_options', { target: 'environment', options: { volume_quality: clamp(quality, 8, 128) } });
		return res;
	});

	tool('add_volume', 'Adds real smoke, steam, a cloud, fog or glowing mist inside a shape. The sun and lamps light it and objects can stand inside. Animate FOG_VOLUME_DENSITY for the amount, FOG_VOLUME_COLOR for the color and the position or scale for movement. Its noise and wind are modifiers of the object, change them with add_modifier.', {
		kind: pick(MEDIUMS), position: { ...point, description: 'Center' }, size: { anyOf: [{ type: 'number' }, point], description: 'Size in units, or [x, y, z]. 64 by default' }, shape: { type: 'string', enum: ['sphere', 'cube', 'cylinder', 'cone'] }, color, density: num('1 is normal'), light: num('Own brightness, 1 is normal'), name: str('Name'), parent: str('Id or name of the object to attach it to'),
		start: num('Appears from this frame'), full: num('Is complete on this frame'), end: num('Starts to fade on this frame'), gone: num('Has disappeared on this frame'), grow: num('Size at the start as a part of the full size, for an explosion or a puff. 0.3 for example'), along_path: str('Id of a path object. The smoke is only near this path, as thick as its points'), wind: { ...point, description: 'Movement in units per second, instead of the normal one' }, seed: num('Another number gives another form'),
	}, ['kind', 'position'], async ({ kind, position, size = 64, shape = 'sphere', color: tint, density = 1, light = 1, name, parent, start, full, end, gone, grow, along_path: route, wind, seed = 0 }) => {
		const m = MEDIUMS[kind]; if (!m) throw new Error(`kind must be one of: ${Object.keys(MEDIUMS).join(', ')}`);
		const units = Array.isArray(size) ? size : [size, size, size], scale = units.map((v) => v / 16), small = Math.min(...units), thick = round((m.depth * density) / small), shown = tint ?? m.color;
		const { object } = await call('create_object', { type: shape, name: name ?? kind.replaceAll('_', ' '), position, scale, parent, values: { FOG_VOLUME_ENABLED: true, FOG_VOLUME_DENSITY: thick, FOG_VOLUME_EDGE: round(small * m.soft), FOG_VOLUME_COLOR: shown, FOG_VOLUME_ANISOTROPY: 0.2 } }), who = object.id;
		await call('set_options', { target: 'object', id: who, options: { shadows: false } });
		const modifier = (type, values) => call('add_modifier', { id: who, modifier: type, values });
		await modifier('fog_noise', { FOG_NOISE_STRENGTH: m.noise, FOG_NOISE_SCALE: round(1 / Math.max(6, small * m.detail)), FOG_NOISE_SEED: seed, FOG_RAMP_LOW_POSITION: 0.35, FOG_RAMP_HIGH_POSITION: 0.72 });
		if (m.light * light > 0) await modifier('fog_emissive', { FOG_EMISSIVE_COLOR: shown, FOG_EMISSIVE_STRENGTH: round(m.light * light), FOG_EMISSIVE_THRESHOLD: 0.3, FOG_EMISSIVE_SOFTNESS: 0.3 });
		const blow = wind ?? [m.drift ?? 0, 0, m.rise], speed = Math.hypot(...blow); if (speed > 0) await modifier('fog_wind', { FOG_WIND_ENABLED: true, FOG_WIND_SPEED: round(speed / 60), FOG_WIND_DIRECTION_X: round(blow[0] / speed), FOG_WIND_DIRECTION_Y: round(blow[1] / speed), FOG_WIND_DIRECTION_Z: round(blow[2] / speed), FOG_WIND_TURBULENCE: m.turbulence });
		if (m.voxel) await modifier('fog_voxel', { FOG_VOXEL_SIZE: m.voxel }); if (route) await modifier('fog_density_path', { FOG_DENSITY_PATH: route });
		const { environment } = await call('get_settings'); if (!(environment?.sunlight_volume_strength > 0)) await call('environment', { values: { ENV_SUNLIGHT_VOLUME_STRENGTH: 0.4 } });
		const keyframes = [], from = (k) => ({ SCA_X: round(scale[0] * k), SCA_Y: round(scale[1] * k), SCA_Z: round(scale[2] * k) });
		if (start !== undefined) keyframes.push({ frame: start, values: { FOG_VOLUME_DENSITY: 0, ...(grow === undefined ? {} : from(grow)) }, transition: 'easeoutquad' }, { frame: full ?? start + 15, values: { FOG_VOLUME_DENSITY: thick, ...(grow === undefined ? {} : from(1)) }, transition: 'linear' });
		if (end !== undefined || gone !== undefined) keyframes.push({ frame: end ?? gone - 20, values: { FOG_VOLUME_DENSITY: thick }, transition: 'easeinoutsine' }, { frame: gone ?? end + 20, values: { FOG_VOLUME_DENSITY: 0 } });
		if (keyframes.length) await call('set_keyframes', { id: who, keyframes });
		return { ok: true, object: { id: who, name: object.name }, density: thick };
	});

	tool('light_beam', `Adds a spot light with a visible beam, which can project a picture like a film projector. The beam needs air, so use volumetric_light first (night_beams fits). Pictures: ${list(LIGHT_PICTURES)}. Any PNG file works too, also one from a folder of light textures.`, {
		position: { ...point, description: 'Place of the lamp' }, target, color, strength: num('1.5 by default'), angle: num('Width of the beam in degrees, 40 by default'), range: num('Length, far enough for the target by default'), beam: num('Strength of the beam in the air, 1 is normal. 0 hides it'), sharpness: num('Edge of the circle, 0 is soft and 1 is hard'),
		picture: str('Name of a picture, the path of a PNG file or the id of an imported texture or video'), picture_repeat: num('Repeats of the picture, 1 fills the beam once'), picture_move: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: 'Movement of the picture per second, [1, 0] is its whole width' }, seconds: num('How long the picture moves, 10 by default'), name: str('Name'), parent: str('Id or name of the object to attach it to'),
	}, ['position', 'target'], async ({ position, target: to, color: tint = '#FFFFFF', strength = 1.5, angle = 40, range, beam = 1, sharpness = 0.5, picture, picture_repeat: repeat = 1, picture_move: move, seconds = 10, name = 'Light beam', parent }) => {
		const aim = await place(to), far = Math.hypot(...aim.map((v, i) => v - position[i])), values = { LIGHT_COLOR: tint, LIGHT_STRENGTH: strength, LIGHT_RANGE: round(range ?? far * 1.8 + 64), LIGHT_SPOT_RADIUS: angle, LIGHT_SPOT_SHARPNESS: picture ? Math.max(sharpness, 0.85) : sharpness, LIGHT_VOLUME_STRENGTH: beam };
		if (picture) values.TEXTURE_OBJ = LIGHT_PICTURES[picture] ? await temporary(async (folder) => { const file = path.join(folder, `light_${picture}.png`); await writeFile(file, drawLightPicture(picture)); return importPicture(file); }) : existsSync(picture) ? await importPicture(picture) : picture;
		if (picture) values.LIGHT_SPOT_GOBO_H_REPEAT = values.LIGHT_SPOT_GOBO_V_REPEAT = repeat;
		const { object } = await call('create_object', { type: 'spot_light', name, position, rotation: lookRotation(position, aim), parent, values }); await call('set_options', { target: 'object', id: object.id, options: { shadows: true } });
		if (picture && move) { const { project } = await call('status'), last = Math.round(seconds * (project.tempo ?? 24)); await call('set_keyframes', { id: object.id, keyframes: [{ frame: 0, values: { LIGHT_SPOT_GOBO_H_OFFSET: 0, LIGHT_SPOT_GOBO_V_OFFSET: 0 }, transition: 'linear' }, { frame: last, values: { LIGHT_SPOT_GOBO_H_OFFSET: round(move[0] * seconds), LIGHT_SPOT_GOBO_V_OFFSET: round(move[1] * seconds) } }] }); }
		return { ok: true, object: { id: object.id, name: object.name }, ...(values.TEXTURE_OBJ ? { picture: values.TEXTURE_OBJ } : {}) };
	});

	tool('area_light', 'Adds a light from a flat surface, such as a window, a screen or a soft box. Large surfaces give soft light on faces. Seen with the renderers standard and realistic.', {
		position: { ...point, description: 'Middle of the surface' }, target, width: num('Width in units, 32 by default'), height: num('Height in units, 32 by default'), color, strength: num('1.5 by default'), range: num('Length, far enough for the target by default'), name: str('Name'), parent: str('Id or name of the object to attach it to'),
	}, ['position', 'target'], async ({ position, target: to, width = 32, height = 32, color: tint = '#FFFFFF', strength = 1.5, range, name = 'Area light', parent }) => {
		const aim = await place(to), far = Math.hypot(...aim.map((v, i) => v - position[i])), { object } = await call('create_object', { type: 'area_light', name, position, rotation: lookRotation(position, aim), parent, values: { LIGHT_COLOR: tint, LIGHT_STRENGTH: strength, LIGHT_RANGE: round(range ?? far * 1.8 + 64), LIGHT_AREA_SIZE_X: width, LIGHT_AREA_SIZE_Z: height } });
		await call('set_options', { target: 'object', id: object.id, options: { shadows: true } }); return { ok: true, object: { id: object.id, name: object.name } };
	});

	tool('god_rays', 'Adds rays around the sun in the picture of the camera, when the sun is in view or close to it. Quick, and it fits with every renderer. volumetric_light gives rays with real shadows in the room instead.', { strength: num('1 is normal, 0 turns them off'), density: num('Length of the rays from 0 to 1, 0.8 by default'), frame: num('Set it as a keyframe on this frame. Needs an object of the type environment') }, [], ({ strength = 1, density = 0.8, frame }) => call('environment', { values: { ENV_GODRAY_SHOW: strength > 0, ENV_GODRAY_STRENGTH: strength, ENV_GODRAY_DENSITY: clamp(density, 0, 1) }, ...(frame === undefined ? {} : { frame }) }));

	tool('add_video', 'Plays a video on a flat surface, such as a screen or a portal, with its sound.', {
		path: str('Full path of an mp4, mov, mkv, webm or avi file'), position: { ...point, description: 'Center' }, width: num('Width in units, 64 by default'), ratio: num('Width divided by height, 1.7778 by default'), rotation: { ...point, description: 'Degrees. Without rotation it stands upright and is read from +Y' }, start: num('First frame'), loop: bool('Start again at the end'), volume: num('0 to 1'), glow: num('Brightness of the screen, 1 by default'), name: str('Name'), parent: str('Id or name of the object to attach it to'),
	}, ['path', 'position'], async ({ path: file, position, width = 64, ratio = 16 / 9, rotation = [0, 0, 0], start = 0, loop = false, volume = 1, glow = 1, name, parent }) => {
		const texture = await importPicture(file), { object } = await call('create_object', { type: 'surface', name: name ?? path.parse(file).name, position, rotation, scale: [width / 16, 1, width / ratio / 16], parent, values: { TEXTURE_OBJ: texture, EMISSIVE: glow } });
		await call('set_options', { target: 'object', id: object.id, options: { video_start: start, video_loop: loop, video_volume: clamp(volume, 0, 1) } }); return { ok: true, object: { id: object.id, name: object.name }, video: texture };
	});

	tool('adjust_lights', 'Changes many lights together, such as all lamps of a room: their strength, color or beams, also over time.', {
		group: str('Id or name of a folder or object whose lights change. All lights without it'), strength: num('Multiplies the strength, 0.5 is half'), color: { ...color, description: 'New color' }, beams: num('Strength of the beams in the air'), shadows: bool('Turn shadows on or off'), start: num('Animate the change from this frame'), end: num('Until this frame'),
	}, [], async ({ group, strength, color: tint, beams, shadows, start, end }) => {
		const { objects } = await call('scene', {}), root = group && (await call('get_object', { id: group })).object.id, parents = new Map(objects.map((o) => [o.id, o.parent])), under = (o) => { for (let i = o.id; i; i = parents.get(i)) if (i === root) return true; return false; }, lights = objects.filter((o) => /light$/.test(o.type) && (!root || under(o))); if (!lights.length) throw new Error('No lights were found');
		for (const l of lights) { const { values: v } = await call('get_object', { id: l.id }), values = { ...(strength === undefined ? {} : { LIGHT_STRENGTH: round((v.LIGHT_STRENGTH ?? 1) * strength) }), ...(tint ? { LIGHT_COLOR: tint } : {}), ...(beams === undefined ? {} : { LIGHT_VOLUME_STRENGTH: beams }) }; if (Object.keys(values).length) { if (start === undefined) await call(l.keyframes?.length ? 'set_keyframes' : 'update_object', l.keyframes?.length ? { id: l.id, keyframes: l.keyframes.map((frame) => ({ frame, values })) } : { id: l.id, values }); else await call('set_keyframes', { id: l.id, keyframes: [{ frame: start, values: {}, transition: 'easeinoutsine' }, { frame: end ?? start + 24, values }] }); } if (shadows !== undefined) await call('set_options', { target: 'object', id: l.id, options: { shadows } }); }
		return { ok: true, changed: lights.map((l) => l.name) };
	});

	// ---------- Modifiers ----------

	const TARGETS = { position: 'POS_TARGET', rotation: 'ROT_TARGET', scale: 'SCALE_TARGET', look_at: 'LOOK_AT_TARGET' };
	const KINDS = { path: 'PATH_', ik: 'IK_', bend_ik: 'BEND_IK_', look_at: 'LOOK_AT_ (LOOK_AT_TARGET, LOOK_AT_BLEND)', copy_pos: 'POS_TARGET, COPY_POS_', copy_rot: 'ROT_TARGET, COPY_ROT_', copy_scale: 'SCALE_TARGET, COPY_SCALE_', copy_bend: 'COPY_BEND_', limit_pos: 'LIMIT_POS_ (MIN_ENABLED_X, MIN_X, MAX_ENABLED_X, MAX_X)', limit_rot: 'LIMIT_ROT_', limit_bend: 'LIMIT_BEND_', limit_scale: 'LIMIT_SCALE_', frameskip: 'MODIFIER_FRAMESKIP_VALUE, for movement in steps like stop motion', shake: 'MODIFIER_SHAKE_ (SPEED, INTENSITY, POSITION, ROTATION)', fog_noise: 'FOG_NOISE_, FOG_RAMP_', fog_color_ramp: 'FOG_COLOR_RAMP_', fog_emissive: 'FOG_EMISSIVE_', fog_wind: 'FOG_WIND_', fog_density_path: 'FOG_DENSITY_PATH', fog_voxel: 'FOG_VOXEL_', fog_top_cutoff: 'FOG_TOP_CUTOFF' };
	tool('add_modifier', `Adds a modifier to an object or body part, or changes one it has. A modifier is an object below it in the timeline and can be animated itself with set_keyframes. Values for each modifier: ${Object.entries(KINDS).map(([k, v]) => `${k}: ${v}`).join('. ')}.`, { id, part: str('Body part'), modifier: { type: 'string', enum: Object.keys(KINDS) }, values: map('Values of this modifier. Targets are ids of objects') }, ['id', 'modifier'], (a) => call('add_modifier', a));
	tool('copy_movement', 'Lets an object follow another one: take over its place, turn or size, or keep looking at it, also for a part of the time. It stays connected when the other object is animated later.', {
		id, part: str('Body part that follows'), target: str('Id or name of the object to follow'), follow: { type: 'array', minItems: 1, items: { type: 'string', enum: ['position', 'rotation', 'scale', 'look_at'] } }, offset: { ...point, description: 'Distance from the target for the position, or added degrees for the rotation alone' }, blend: num('0 is not at all and 1 is completely'), start: num('Connects on this frame'), end: num('Lets go on this frame'), soften: num('Frames to connect and let go, 1 by default'),
	}, ['id', 'target', 'follow'], async ({ id: who, part, target: to, follow, offset, blend = 1, start, end, soften = 1 }) => {
		const goal = (await call('get_object', { id: to })).object.id, made = [], K = { position: ['copy_pos', 'COPY_POS'], rotation: ['copy_rot', 'COPY_ROT'], scale: ['copy_scale', 'COPY_SCALE'], look_at: ['look_at', 'LOOK_AT'] };
		for (const f of follow) { const [type, key] = K[f], shift = offset && ((f === 'position') || (f === 'rotation' && !follow.includes('position'))) ? Object.fromEntries(['X', 'Y', 'Z'].map((a, i) => [`${key}_OFFSET_${a}`, offset[i]])) : {}, timed = start !== undefined || end !== undefined, { object } = await call('add_modifier', { id: who, part, modifier: type, values: { [TARGETS[f]]: goal, [`${key}_BLEND`]: start > 0 ? 0 : blend, ...shift } }); made.push(object.id);
			if (timed) { const s = Math.max(1, Math.round(soften)), all = { [TARGETS[f]]: goal, ...shift }, keyframes = []; if (start > 0) keyframes.push({ frame: 0, values: { ...all, [`${key}_BLEND`]: 0 }, transition: 'instant' }, { frame: start, values: { ...all, [`${key}_BLEND`]: 0 }, transition: 'easeinoutsine' }, { frame: start + s, values: { ...all, [`${key}_BLEND`]: blend }, transition: 'linear' }); else keyframes.push({ frame: 0, values: { ...all, [`${key}_BLEND`]: blend }, transition: 'linear' }); if (end !== undefined) keyframes.push({ frame: end, values: { ...all, [`${key}_BLEND`]: blend }, transition: 'easeinoutsine' }, { frame: end + s, values: { ...all, [`${key}_BLEND`]: 0 } }); await call('set_keyframes', { id: object.id, keyframes }); } }
		return { ok: true, modifiers: made };
	});
	// ---------- Flipbooks ----------

	tool('list_effects', `Lists the drawn effects of the local library: sword swipes, hits, lightning, explosions and sparks. They are played with play_effect. The library is a folder of pictures with many frames and a file effects.json.`, { search: str('Part of a name or description') }, [], async ({ search = '' }) => {
		const effects = Object.entries(library()).map(([name, e]) => ({ name, text: e.text, frames: e.frames })).filter((e) => `${e.name} ${e.text}`.toLowerCase().includes(search.toLowerCase()));
		return { ok: true, effects, ...(effects.length ? {} : { note: `Nothing was found in ${EFFECTS_DIR}` }) };
	}, { readOnlyHint: true });
	tool('play_effect', 'Plays a drawn effect once, such as a sword swipe, a hit, lightning or an explosion, from the library of list_effects or any sheet of frames. It is a flat glowing picture: turn a swipe into the plane in which the weapon moves, and let round hits face the camera.', {
		effect: str('Name from list_effects, or the path of a PNG sheet'), position: { ...point, description: 'Center' }, frame: num('First frame'), size: num('Width in units, 64 by default'), seconds: num('Length, 0.5 by default'), rotation: { ...point, description: 'Degrees. Without rotation the picture stands upright and is seen from the front and back' }, face_camera: bool('Always turn to the camera'), color, glow: num('Brightness, 1 by default'), flip: bool('Mirror it, for a swipe to the other side'),
		columns: num('Frames in a row, for your own sheet'), rows: num('Rows, for your own sheet'), frames: num('Number of frames, for your own sheet'), parent: str('Id or name of the object to attach it to'), name: str('Name'),
	}, ['effect', 'position', 'frame'], async ({ effect, position, frame, size = 64, seconds = 0.5, rotation = [0, 0, 0], face_camera: face = false, color: tint = '#FFFFFF', glow = 1, flip = false, columns, rows, frames, parent, name }) => {
		const known = library()[effect], file = known ? path.join(EFFECTS_DIR, known.file) : effect;
		if (!existsSync(file)) throw new Error(`There is no effect ${effect}. See list_effects`);
		const cols = columns ?? known?.columns, lines = rows ?? known?.rows; if (!cols || !lines) throw new Error('Give the columns and rows of this sheet');
		const sheet = readPng(await readFile(file)), w = Math.floor(sheet.width / cols), h = Math.floor(sheet.height / lines), total = frames ?? known?.frames ?? cols * lines;
		const { project } = await call('status'), tempo = project.tempo ?? 24, length = Math.max(2, Math.round(seconds * tempo)), shown = Math.min(length, total, 30);
		// Cut out the used part of the sheet, and keep the frames small
		const cells = Array.from({ length: shown }, (_, i) => Math.min(total - 1, Math.floor(((i + 0.5) / shown) * total))), shrink = Math.max(1, Math.ceil(Math.max(w, h) / 512));
		const ids = await temporary(async (folder) => {
			const out = [];
			for (const [i, cell] of cells.entries()) {
				let image = cropPng(sheet, (cell % cols) * w, Math.floor(cell / cols) * h, w, h);
				if (shrink > 1) { const nw = Math.floor(w / shrink), nh = Math.floor(h / shrink), data = Buffer.alloc(nw * nh * 4); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { let a = 0, r = 0, g = 0, b = 0; for (let v = 0; v < shrink; v++) for (let u = 0; u < shrink; u++) { const o = ((y * shrink + v) * w + x * shrink + u) * 4, k = image.data[o + 3]; a += k; r += image.data[o] * k; g += image.data[o + 1] * k; b += image.data[o + 2] * k; } const o = (y * nw + x) * 4; data[o] = a ? r / a : 0; data[o + 1] = a ? g / a : 0; data[o + 2] = a ? b / a : 0; data[o + 3] = a / (shrink * shrink); } image = { width: nw, height: nh, data }; }
				const one = path.join(folder, `${(known ? effect : path.parse(file).name).replace(/[^\w-]+/g, '_')}_${frame}_${i}.png`); await writeFile(one, writePng(image)); out.push(await importPicture(one));
			}
			return out;
		});
		const scale = [size / 16, 1, (size * h) / w / 16];
		const { object } = await call('create_object', { type: 'surface', name: name ?? effect.replaceAll('_', ' ').slice(-40), position, rotation, scale: [flip ? -scale[0] : scale[0], 1, scale[2]], parent, values: { RGB_MUL: tint, EMISSIVE: glow, TEXTURE_OBJ: ids[0] } });
		await call('set_options', { target: 'object', id: object.id, options: { shadows: false, backfaces: true, ...(face ? { shape_face_camera: true } : {}) } });
		const keyframes = ids.map((t, i) => ({ frame: frame + Math.round((i * length) / shown), values: { TEXTURE_OBJ: t, VISIBLE: true }, transition: 'instant' }));
		if (frame > 0) keyframes.unshift({ frame: 0, values: { TEXTURE_OBJ: ids[0], VISIBLE: false }, transition: 'instant' });
		keyframes.push({ frame: frame + length, values: { TEXTURE_OBJ: ids.at(-1), VISIBLE: false }, transition: 'instant' });
		await call('set_keyframes', { id: object.id, keyframes });
		return { ok: true, object: { id: object.id, name: object.name }, first: frame, last: frame + length, pictures: ids.length };
	});

	// ---------- Sound ----------

	tool('sound_reactive', 'Moves a value of an object, light, camera or the environment with the loudness of a sound, so a light pulses with the bass or a mouth opens with a voice. Also tells the frames of the beats, for cuts and hits. Reads wav, mp3, m4a and wma.', {
		sound: str('Full path of the sound file'), id: { ...id, description: 'Id or name of the object that moves. Leave it out to only find the beats' }, part: str('Body part'), value: str('Value to move, such as LIGHT_STRENGTH, SCA_Z or ROT_X'), low: num('Value in silence'), high: num('Value at the loudest'), band: { type: 'string', enum: ['all', 'bass', 'voice', 'treble'] },
		start: num('Frame on which the sound starts, 0 by default'), length: num('Frames to use, the whole sound by default'), smooth: num('0 is nervous and 1 is slow, 0.5 by default'), step: num('Frames between keyframes, 2 by default'),
	}, ['sound'], async ({ sound, id: who, part, value, low = 0, high = 1, band = 'all', start = 0, length, smooth = 0.5, step = 2 }) => {
		if (who && !value) throw new Error('Give the value that moves'); if (!['all', 'bass', 'voice', 'treble'].includes(band)) throw new Error('band must be all, bass, voice or treble');
		const { project } = await call('status'), fps = project.tempo ?? 24, data = await readSound(sound), whole = Math.ceil((data.samples.length / data.rate) * fps), count = Math.max(1, Math.min(length ?? whole, whole));
		const level = levels(data, band, fps, 0, count), fast = band === 'all' ? levels(data, 'bass', fps, 0, count) : level, beats = [];
		for (let i = 1; i < count - 1; i++) { const near = fast.slice(Math.max(0, i - Math.round(fps * 0.5)), i + Math.round(fps * 0.5)), mean = near.reduce((a, b) => a + b, 0) / near.length; if (fast[i] > mean * 1.35 && fast[i] > 0.3 && fast[i] >= fast[i - 1] && fast[i] > fast[i + 1] && i - (beats.at(-1) ?? -99) > fps * 0.2) beats.push(i); }
		if (who) {
			const keyframes = [], jump = Math.max(1, Math.round(step), Math.ceil(count / 1500)); let now = 0;
			for (let i = 0; i < count; i += jump) { const top = Math.max(...level.slice(i, i + jump)); now = top > now ? now + (top - now) * (1 - smooth * 0.4) : now + (top - now) * (1 - smooth * 0.85); keyframes.push({ frame: start + i, values: { [value]: round(low + (high - low) * now) }, transition: 'linear' }); }
			keyframes.push({ frame: start + count, values: { [value]: low } });
			for (let i = 0; i < keyframes.length; i += 300) await call('set_keyframes', { id: who, part, keyframes: keyframes.slice(i, i + 300) });
		}
		return { ok: true, frames: count, beats: beats.slice(0, 300).map((b) => b + start) };
	});

	// ---------- Queue ----------

	const queue = []; let timer;
	const next = async () => {
		try {
			const { render } = await call('status'), running = queue.find((j) => j.state === 'rendering');
			if (running && render && !render.finished) { running.progress = render.progress; return; }
			if (running) { running.state = existsSync(running.file) ? 'finished' : 'failed'; delete running.progress; }
			if (!running && render && !render.finished) return; // Something else is being rendered
			const job = queue.find((j) => j.state === 'waiting');
			if (!job) { clearInterval(timer); timer = undefined; return; }
			try { await mkdir(path.dirname(job.args.path), { recursive: true }); const res = await call(/\.(png|jpg)$/i.test(job.args.path) ? 'render_image' : 'render_movie', job.args); job.file = res.file ?? job.args.path; job.state = 'rendering'; } catch (e) { job.state = 'failed'; job.error = e.message; }
		} catch { /* The app is busy, try again later */ }
	};
	tool('render_queue', 'Renders several shots one after the other in the background, for example every camera of a film or the same shot in two qualities. Without jobs it shows the progress. The project and the app must stay open.', {
		jobs: { type: 'array', items: { type: 'object', required: ['path'], description: 'The same arguments as render_movie, or render_image with frame for a PNG', properties: { path: str('Full path of the new file'), camera: str('Camera'), renderer: str('standard or realistic'), start: num('First frame'), end: num('Last frame'), frame: num('Frame of a picture'), width: num('Width'), height: num('Height'), fps: num('Frames per second'), audio: bool('Include sounds') } } }, clear: bool('Forget the jobs that have not started'),
	}, [], async ({ jobs = [], clear }) => {
		if (clear) for (let i = queue.length - 1; i >= 0; i--) if (queue[i].state !== 'rendering') queue.splice(i, 1);
		for (const args of jobs) queue.push({ state: 'waiting', args, file: args.path });
		if (queue.some((j) => j.state !== 'finished' && j.state !== 'failed')) { await next(); timer ??= setInterval(next, 4000); timer.unref?.(); }
		return { ok: true, jobs: queue.map(({ state, file, progress, error }) => ({ state, file, progress, error })) };
	});
}