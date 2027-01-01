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
	sunbeams: { text: 'Rays of a low sun between buildings and trees', values: { DENSITY: 0.3, SUN: 1.2, AMBIENT: 0.2, SCATTERING: 0.65, FALLOFF: 500, NOISE: 0.3, NOISE_SIZE: 120, COLOR: '#FFF1DC' } },
	morning_mist: { text: 'Soft mist over the ground', values: { DENSITY: 0.9, SUN: 0.8, AMBIENT: 0.5, SCATTERING: 0.5, FALLOFF: 70, NOISE: 0.6, NOISE_SIZE: 90, COLOR: '#E8F0F8' } },
	night_beams: { text: 'Dark air in which lamps and spot lights have visible beams', values: { DENSITY: 0.45, SUN: 0.5, AMBIENT: 0.12, SCATTERING: 0.45, FALLOFF: 600, NOISE: 0.35, NOISE_SIZE: 70, COLOR: '#FFFFFF' } },
	dust: { text: 'Dry dust that drifts', values: { DENSITY: 0.8, SUN: 1, AMBIENT: 0.35, SCATTERING: 0.55, FALLOFF: 220, NOISE: 0.75, NOISE_SIZE: 60, SPEED: 40, COLOR: '#E2BE8C' } },
	thick_fog: { text: 'Heavy fog that hides the distance', values: { DENSITY: 2.5, SUN: 0.5, AMBIENT: 0.8, SCATTERING: 0.3, FALLOFF: 400, NOISE: 0.35, NOISE_SIZE: 160, COLOR: '#DCE4EA' } },
	under_water: { text: 'Blue water with light from above', values: { DENSITY: 2, SUN: 1.4, AMBIENT: 0.35, SCATTERING: 0.5, FALLOFF: 0, NOISE: 0.25, NOISE_SIZE: 80, COLOR: '#4FB6D8' } },
	off: { text: 'Clear air', values: {} },
};

const MEDIUMS = {
	smoke: { text: 'Dark smoke that rises', color: '#4A4846', options: { volume_density: 1.6, volume_softness: 0.7, volume_noise: 0.85, volume_noise_size: 11, volume_speed: 14, volume_emission: 0 } },
	steam: { text: 'White steam', color: '#FFFFFF', options: { volume_density: 0.7, volume_softness: 0.85, volume_noise: 0.8, volume_noise_size: 9, volume_speed: 18, volume_emission: 0 } },
	cloud: { text: 'A thick white cloud', color: '#FFFFFF', options: { volume_density: 2.2, volume_softness: 0.55, volume_noise: 0.75, volume_noise_size: 16, volume_speed: 2, volume_emission: 0 } },
	fog: { text: 'A bank of thin fog', color: '#E8EEF4', options: { volume_density: 0.25, volume_softness: 0.9, volume_noise: 0.6, volume_noise_size: 30, volume_speed: 3, volume_emission: 0 } },
	fire_glow: { text: 'Glowing hot gas', color: '#FF7A1E', options: { volume_density: 1.2, volume_softness: 0.8, volume_noise: 0.9, volume_noise_size: 8, volume_speed: 30, volume_emission: 3 } },
	magic: { text: 'Glowing magic mist', color: '#8A5BFF', options: { volume_density: 0.8, volume_softness: 0.9, volume_noise: 0.85, volume_noise_size: 9, volume_speed: 8, volume_emission: 2 } },
	dust_cloud: { text: 'Dust after a hit or a fall', color: '#B79B78', options: { volume_density: 1, volume_softness: 0.8, volume_noise: 0.9, volume_noise_size: 9, volume_speed: 6, volume_emission: 0 } },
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

	tool('add_volume', 'Adds real smoke, steam, a cloud, fog or glowing mist inside a shape. Light and shadow fall into it and objects can stand inside. Up to 8 are drawn at once. Animate ALPHA for the density, RGB_MUL for the color and the position or scale for movement.', {
		kind: pick(MEDIUMS), position: { ...point, description: 'Center' }, size: { anyOf: [{ type: 'number' }, point], description: 'Size in units, or [x, y, z]. 64 by default' }, shape: { type: 'string', enum: ['sphere', 'cube', 'cylinder', 'cone'] }, color, density: num('1 is normal'), name: str('Name'), parent: str('Id or name of the object to attach it to'),
		start: num('Appears from this frame'), full: num('Is complete on this frame'), end: num('Starts to fade on this frame'), gone: num('Has disappeared on this frame'), grow: num('Size at the start as a part of the full size, for an explosion or a puff. 0.3 for example'), options: map('Other options, see list_options with target "object" and volume_'),
	}, ['kind', 'position'], async ({ kind, position, size = 64, shape = 'sphere', color: tint, density = 1, name, parent, start, full, end, gone, grow, options }) => {
		const m = MEDIUMS[kind]; if (!m) throw new Error(`kind must be one of: ${Object.keys(MEDIUMS).join(', ')}`);
		const scale = (Array.isArray(size) ? size : [size, size, size]).map((v) => v / 16);
		const { object } = await call('create_object', { type: shape, name: name ?? kind.replaceAll('_', ' '), position, scale, parent, values: { RGB_MUL: tint ?? m.color } });
		const amount = Math.max(...scale) * 16;
		// Larger shapes need less smoke for the same look
		await call('set_options', { target: 'object', id: object.id, options: { volume: true, shadows: false, ...m.options, volume_density: round(clamp(m.options.volume_density * density * Math.pow(64 / amount, 0.8), 0, 100)), volume_noise_size: round(m.options.volume_noise_size * Math.pow(amount / 64, 0.8)), ...options } });
		const keyframes = [], from = (k) => ({ SCA_X: round(scale[0] * k), SCA_Y: round(scale[1] * k), SCA_Z: round(scale[2] * k) });
		if (start !== undefined) keyframes.push({ frame: start, values: { ALPHA: 0, ...(grow === undefined ? {} : from(grow)) }, transition: 'easeoutquad' }, { frame: full ?? start + 15, values: { ALPHA: 1, ...(grow === undefined ? {} : from(1)) }, transition: 'linear' });
		if (end !== undefined || gone !== undefined) keyframes.push({ frame: end ?? gone - 20, values: { ALPHA: 1 }, transition: 'easeinoutsine' }, { frame: gone ?? end + 20, values: { ALPHA: 0 } });
		if (keyframes.length) await call('set_keyframes', { id: object.id, keyframes });
		return { ok: true, object: { id: object.id, name: object.name } };
	});

	tool('light_beam', `Adds a spot light with a visible beam, which can project a picture like a film projector. The beam needs air, so use volumetric_light first (night_beams fits). Pictures: ${list(LIGHT_PICTURES)}. Any PNG file works too, also one from a folder of light textures.`, {
		position: { ...point, description: 'Place of the lamp' }, target, color, strength: num('1.5 by default'), angle: num('Width of the beam in degrees, 40 by default'), range: num('Length, far enough for the target by default'), beam: num('Strength of the beam in the air, 1 is normal. 0 hides it'), sharpness: num('Edge of the circle, 0 is soft and 1 is hard'),
		picture: str('Name of a picture, the path of a PNG file or the id of an imported texture'), picture_size: num('1 fills the beam'), picture_rotation: num('Degrees'), picture_spin: num('Degrees per second'), name: str('Name'), parent: str('Id or name of the object to attach it to'),
	}, ['position', 'target'], async ({ position, target: to, color: tint = '#FFFFFF', strength = 1.5, angle = 40, range, beam = 1, sharpness = 0.5, picture, picture_size: size = 1, picture_rotation: turn = 0, picture_spin: spin = 0, name = 'Light beam', parent }) => {
		const aim = await place(to), far = Math.hypot(...aim.map((v, i) => v - position[i]));
		const { object } = await call('create_object', { type: 'spot_light', name, position, rotation: lookRotation(position, aim), parent, values: { LIGHT_COLOR: tint, LIGHT_STRENGTH: strength, LIGHT_RANGE: round(range ?? far * 1.8 + 64), LIGHT_SPOT_RADIUS: angle, LIGHT_SPOT_SHARPNESS: picture ? Math.max(sharpness, 0.85) : sharpness } });
		const options = { shadows: true, light_volume: beam };
		if (picture) {
			const found = LIGHT_PICTURES[picture] ? await temporary(async (folder) => { const file = path.join(folder, `light_${picture}.png`); await writeFile(file, drawLightPicture(picture)); return importPicture(file); }) : existsSync(picture) ? await importPicture(picture) : picture;
			Object.assign(options, { light_texture: found, light_texture_scale: size, light_texture_rotation: turn, light_texture_speed: spin });
		}
		await call('set_options', { target: 'object', id: object.id, options });
		return { ok: true, object: { id: object.id, name: object.name }, ...(options.light_texture ? { picture: options.light_texture } : {}) };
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