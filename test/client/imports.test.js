// Garante que todo import relativo do front aponta para um arquivo que existe
// (pega arquivos que ficaram fora do git ou do pacote de deploy).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client');

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return jsFiles(full);
    return e.name.endsWith('.js') ? [full] : [];
  });
}

test('todos os imports relativos do client existem', () => {
  const missing = [];
  for (const file of jsFiles(path.join(CLIENT, 'src'))) {
    const source = fs.readFileSync(file, 'utf8');
    for (const [, spec] of source.matchAll(/(?:import|export)[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const target = path.resolve(path.dirname(file), spec);
      if (!fs.existsSync(target)) missing.push(`${path.relative(CLIENT, file)} -> ${spec}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('index.html aponta para arquivos que existem', () => {
  const html = fs.readFileSync(path.join(CLIENT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]);
  assert.ok(refs.includes('src/main.js'));
  for (const ref of refs) assert.ok(fs.existsSync(path.join(CLIENT, ref)), ref);
});
