import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const staging = join(root, '.build');
const output = join(root, 'dist');
const client = join(output, 'client');
const compiler = fileURLToPath(import.meta.resolve('typescript/bin/tsc'));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
};

function collect(directory, assets) {
  for (const entry of readdirSync(directory, {withFileTypes: true})) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      collect(path, assets);
      continue;
    }
    const type = types[extname(path)];
    if (!type) throw new Error('Unsupported site asset: ' + path);
    const binary = type.startsWith('image/') || type.startsWith('video/');
    const bytes = readFileSync(path);
    const assetPath = '/' + relative(client, path).replaceAll('\\', '/');
    assets[assetPath] = {type, binary, size: bytes.length, data: bytes.toString(binary ? 'base64' : 'utf8')};
  }
}

const manifest = readFileSync(join(root, '.openai', 'hosting.json'), 'utf8');
const config = JSON.parse(manifest);
if (!config.project_id || config.static) throw new Error('Expected a Worker hosting manifest.');

rmSync(staging, {recursive: true, force: true});
execFileSync(process.execPath, [compiler, '--project', join(root, 'tsconfig.json')], {cwd: root, stdio: 'inherit'});
rmSync(client, {recursive: true, force: true});
cpSync(join(root, 'site'), client, {recursive: true});
cpSync(join(staging, 'src'), client, {recursive: true});

const assets = {};
collect(client, assets);
const worker = readFileSync(join(staging, 'worker', 'serve.js'), 'utf8');
mkdirSync(join(output, 'server'), {recursive: true});
mkdirSync(join(output, '.openai'), {recursive: true});
writeFileSync(join(output, 'server', 'index.js'), worker + '\nexport default makeWorker(' + JSON.stringify(assets) + ');\n');
writeFileSync(join(output, '.openai', 'hosting.json'), manifest);
