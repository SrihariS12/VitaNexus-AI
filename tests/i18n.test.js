import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { kn } from '../client/i18n.js';

const directory = fileURLToPath(new URL('../client/', import.meta.url));
const files = readdirSync(directory)
  .filter((name) => /\.(jsx|js)$/.test(name))
  .filter((name) => !['i18n.js', 'messages.js', 'brand.js'].includes(name));

// Keys whose display is deliberately identical in both languages: units,
// acronyms, brand names and protocol labels.
const allowSame = new Set([
  'English & ಕನ್ನಡ', 'PDF', 'ICS', 'Vitals', 'bpm', 'SpO₂', 'CODE',
  'Latest simulated reading · 09:42', 'Oxygen saturation 90% · Simulated · 09:42',
]);

function literalKeys() {
  const found = new Map();
  for (const file of files) {
    const source = readFileSync(join(directory, file), 'utf8');
    for (const pattern of [/\bt\(\s*'([^']+)'/g, /\bt\(\s*"([^"]+)"/g]) {
      for (const match of source.matchAll(pattern)) {
        const key = match[1];
        if (!key.includes('{') && !/^\s*$/.test(key)) found.set(key, file);
      }
    }
  }
  return found;
}

test('every literal translation key has a Kannada entry', () => {
  const missing = [...literalKeys()].filter(([key]) => !Object.hasOwn(kn, key) && !allowSame.has(key));
  assert.deepEqual(missing, [], 'Missing Kannada keys:\n' + missing.map(([key, file]) => `${file}: ${key}`).join('\n'));
});

test('Kannada dictionary values are non-empty strings', () => {
  for (const [key, value] of Object.entries(kn)) {
    assert.equal(typeof value, 'string', key);
    assert.ok(value.trim().length > 0, `Empty translation for ${key}`);
  }
});

test('Kannada translations use Kannada script where prose is expected', () => {
  for (const [key, value] of Object.entries(kn)) {
    if (allowSame.has(key) || /^[\d\s·%°.,/–-]+$/.test(key)) continue;
    if (/^[A-Z][a-z]+ [A-Z]/.test(key) && !/[a-z]{4,}/.test(value)) continue;
    assert.match(value, /[ಀ-೿]/, `No Kannada script in: ${key}`);
  }
});
