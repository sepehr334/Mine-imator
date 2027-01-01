// Reads and writes PNG pictures without packages, and draws the pictures that lights can project.
import { inflateSync, deflateSync, crc32 as zlibCrc } from 'node:zlib';

const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { if (zlibCrc) return zlibCrc(b); let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

export function readPng(file) {
	if (file.readUInt32BE(0) !== 0x89504e47) throw new Error('This is not a PNG picture');
	let at = 8, head, palette, alpha; const data = [];
	while (at < file.length) {
		const size = file.readUInt32BE(at), type = file.toString('latin1', at + 4, at + 8), body = file.subarray(at + 8, at + 8 + size);
		if (type === 'IHDR') head = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], color: body[9], interlace: body[12] };
		if (type === 'PLTE') palette = body; if (type === 'tRNS') alpha = body; if (type === 'IDAT') data.push(body); if (type === 'IEND') break;
		at += size + 12;
	}
	const { width, height, depth, color, interlace } = head;
	if (interlace || (depth !== 8 && depth !== 16 && color !== 3)) throw new Error('This kind of PNG is not supported, save it again as a normal 8 bit PNG');
	const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[color], bytes = depth / 8, bpp = Math.max(1, channels * bytes), stride = Math.ceil((width * channels * depth) / 8);
	const raw = inflateSync(Buffer.concat(data)), rows = Buffer.alloc(stride * height), out = Buffer.alloc(width * height * 4);
	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)], from = y * (stride + 1) + 1, to = y * stride;
		for (let x = 0; x < stride; x++) {
			const a = x >= bpp ? rows[to + x - bpp] : 0, b = y ? rows[to + x - stride] : 0, c = x >= bpp && y ? rows[to + x - stride - bpp] : 0;
			let add = 0;
			if (filter === 1) add = a; else if (filter === 2) add = b; else if (filter === 3) add = (a + b) >> 1;
			else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
			rows[to + x] = raw[from + x] + add;
		}
		for (let x = 0; x < width; x++) {
			const o = (y * width + x) * 4;
			if (color === 3) {
				const i = depth === 8 ? rows[to + x] : (rows[to + ((x * depth) >> 3)] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1);
				out[o] = palette[i * 3]; out[o + 1] = palette[i * 3 + 1]; out[o + 2] = palette[i * 3 + 2]; out[o + 3] = alpha?.[i] ?? 255;
			} else {
				const v = (n) => rows[to + (x * channels + n) * bytes];
				if (channels < 3) { out[o] = out[o + 1] = out[o + 2] = v(0); out[o + 3] = channels === 2 ? v(1) : 255; }
				else { out[o] = v(0); out[o + 1] = v(1); out[o + 2] = v(2); out[o + 3] = channels === 4 ? v(3) : 255; }
			}
		}
	}
	return { width, height, data: out };
}

export function writePng({ width, height, data }) {
	const raw = Buffer.alloc((width * 4 + 1) * height);
	for (let y = 0; y < height; y++) data.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
	const chunk = (type, body) => { const b = Buffer.concat([Buffer.from(type, 'latin1'), body]), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(body.length); sum.writeUInt32BE(crc(b) >>> 0); return Buffer.concat([size, b, sum]); };
	const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 6;
	return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

export function cropPng(image, left, top, width, height) {
	const data = Buffer.alloc(width * height * 4);
	for (let y = 0; y < height; y++) if (top + y < image.height) image.data.copy(data, y * width * 4, ((top + y) * image.width + left) * 4, ((top + y) * image.width + Math.min(image.width, left + width)) * 4);
	return { width, height, data };
}

// ---------- Pictures for lights, x and y go from -1 to 1 ----------

const clamp = (v) => Math.min(1, Math.max(0, v)), edge = (v, soft = 0.02) => clamp(v / soft + 0.5), hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const box = (x, y, cx, cy, w, h, soft) => edge(w - Math.abs(x - cx), soft) * edge(h - Math.abs(y - cy), soft);
export const LIGHT_PICTURES = {
	window: { text: 'A window with four panes', draw: (x, y) => Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(x, y, a * 0.25, b * 0.31, 0.22, 0.28, 0.02))) },
	tall_window: { text: 'A high church window with an arch', draw: (x, y) => { const inside = y < -0.25 ? edge(0.42 - Math.hypot(x, y + 0.25)) : edge(0.42 - Math.abs(x)) * edge(0.8 - y); return inside * edge(Math.abs(x) - 0.03) * edge(Math.abs(((y + 1.5) % 0.34) - 0.17) * -1 + 0.145); } },
	blinds: { text: 'Stripes of window blinds', draw: (x, y) => edge(0.75 - Math.abs(x)) * edge(0.055 - Math.abs(((y + 4) % 0.2) - 0.1), 0.03) },
	bars: { text: 'Bars of a prison or a fence', draw: (x) => edge(Math.abs(((x + 4) % 0.28) - 0.14) * -1 + 0.1, 0.03) },
	leaves: { text: 'Sunlight through the leaves of a tree', draw: (x, y) => { let shade = 0; for (let i = 0; i < 130; i++) { const cx = hash(i, 1) * 2.4 - 1.2, cy = hash(i, 2) * 2.4 - 1.2, a = hash(i, 3) * Math.PI, dx = x - cx, dy = y - cy, u = dx * Math.cos(a) + dy * Math.sin(a), v = dy * Math.cos(a) - dx * Math.sin(a); shade = Math.max(shade, edge(1 - Math.hypot(u / (0.1 + hash(i, 4) * 0.09), v / 0.06), 0.5)); } return 1 - shade * 0.95; } },
	stars: { text: 'Small stars, like a night lamp', draw: (x, y) => { let light = 0; for (let i = 0; i < 46; i++) { const a = hash(i, 5) * 6.283, r = Math.sqrt(hash(i, 6)) * 0.92, dx = x - Math.cos(a) * r, dy = y - Math.sin(a) * r, t = Math.atan2(dy, dx) + hash(i, 7) * 6, size = 0.03 + hash(i, 8) * 0.04; light = Math.max(light, edge(size * (0.65 + 0.35 * Math.cos(t * 5)) - Math.hypot(dx, dy), 0.012)); } return light; } },
	water: { text: 'Moving light under water, nice with a slow spin', draw: (x, y) => { let p = [x * 3, y * 3], sum = 0; for (let i = 1; i < 6; i++) { p = [p[0] + Math.sin(p[1] * 1.3 + i * 1.7) * 0.6, p[1] + Math.cos(p[0] * 1.3 + i * 2.3) * 0.6]; sum += Math.pow(1 - Math.abs(Math.sin(p[0] + p[1] * 0.7)), 4); } return clamp(sum * 0.5); } },
	rays: { text: 'Separate rays from the middle, for beams that turn', draw: (x, y) => { const a = Math.atan2(y, x); return edge(Math.cos(a * 9) * 0.3, 0.12) * edge(Math.hypot(x, y) - 0.06); } },
	grid: { text: 'A metal grid', draw: (x, y) => edge(0.095 - Math.max(Math.abs(((x + 4) % 0.25) - 0.125), Math.abs(((y + 4) % 0.25) - 0.125)), 0.03) },
	ring: { text: 'A round ring, for a magic circle', draw: (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x); return Math.max(edge(0.03 - Math.abs(r - 0.85)), edge(0.02 - Math.abs(r - 0.62)), edge(0.015 - Math.abs(Math.cos(a * 3) * r * 0.5 + 0) ) * edge(0.62 - r), edge(Math.cos(a * 16) * 0.1, 0.05) * edge(0.05 - Math.abs(r - 0.74))); } },
};

export function drawLightPicture(name, size = 512) {
	const data = Buffer.alloc(size * size * 4), { draw } = LIGHT_PICTURES[name];
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = Math.round(255 * clamp(draw(((x + 0.5) / size) * 2 - 1, ((y + 0.5) / size) * 2 - 1))), o = (y * size + x) * 4; data[o] = data[o + 1] = data[o + 2] = v; data[o + 3] = 255; }
	return writePng({ width: size, height: size, data });
}