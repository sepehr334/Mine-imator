// Runs a list of tool calls through the MCP server, for testing without Claude.
// node call.mjs <app folder> <calls.json>   with [["tool", {args}], ...]
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [appDir, file] = process.argv.slice(2);
const calls = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const server = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'server.mjs')],
	{ env: { ...process.env, MINEIMATOR_DIR: appDir }, stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map();
createInterface({ input: server.stdout }).on('line', (l) => { const m = JSON.parse(l); waiting.get(m.id)?.(m); });
let next = 1;
const request = (method, params) => new Promise((resolve) => {
	waiting.set(next, resolve);
	server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: next++, method, params }) + '\n');
});

await request('initialize', { protocolVersion: '2025-06-18' });
console.log(`${(await request('tools/list')).result.tools.length} tools`);
let failed = 0;
for (const [name, args, expectError] of calls) {
	const start = Date.now();
	const { result } = await request('tools/call', { name, arguments: args });
	const good = Boolean(result.isError) === Boolean(expectError);
	if (!good) failed++;
	console.log(`${good ? 'ok  ' : 'FAIL'} ${name} ${Date.now() - start}ms ${result.content[0].text.slice(0, Number(process.env.SHOW ?? 420))}${result.content[1] ? ' [image]' : ''}`);
}
console.log(failed ? `${failed} unexpected` : 'all as expected');
server.stdin.end();
