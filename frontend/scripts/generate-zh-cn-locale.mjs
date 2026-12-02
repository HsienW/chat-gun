import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Converter } from 'opencc-js';
import { flattenCatalog, localeDirectory, mapCatalog, protectedTokens, readCatalogs, readJson } from './locale-catalog.mjs';

const sourceLocale = 'zh-TW';
const targetLocale = 'zh-CN';

function convertText(text, convert) {
  return text.split(/(\{\{[^{}]+\}\}|<[^<>]+>)/g)
    .map((part, index) => index % 2 ? part : convert(part)).join('');
}

export async function generateLocale({
  directory = localeDirectory, check = false, convert = Converter({ from: 'tw', to: 'cn' }),
  publish = rename,
} = {}) {
  const source = await readCatalogs(join(directory, sourceLocale));
  const overridesPath = join(directory, targetLocale + '.overrides.json');
  const overrides = await readJson(overridesPath);
  if (!overrides || Array.isArray(overrides) || typeof overrides !== 'object') throw new Error('Invalid ' + overridesPath);
  const unused = new Set(Object.keys(overrides));
  const target = join(directory, targetLocale);
  const outputs = new Map();
  for (const [namespace, catalog] of source) {
    const translated = mapCatalog(catalog, namespace + ':', (text, key) => {
      const tokens = protectedTokens(text, key);
      const value = unused.delete(key) ? overrides[key] : convertText(text, convert);
      if (typeof value !== 'string' || !value.trim() ||
          JSON.stringify(protectedTokens(value, key)) !== JSON.stringify(tokens)) {
        throw new Error('Invalid translation or modified tokens at ' + key);
      }
      return value;
    });
    outputs.set(namespace, translated);
  }
  if (unused.size) throw new Error('Unknown override keys: ' + [...unused].join(', '));

  if (check) {
    const existing = await readCatalogs(target);
    const differences = [];
    for (const namespace of new Set([...outputs.keys(), ...existing.keys()])) {
      const before = existing.has(namespace) ? flattenCatalog(existing.get(namespace), namespace) : new Map();
      const after = outputs.has(namespace) ? flattenCatalog(outputs.get(namespace), namespace) : new Map();
      for (const key of new Set([...before.keys(), ...after.keys()])) {
        if (before.get(key) !== after.get(key)) differences.push(key);
      }
    }
    if (differences.length) throw new Error('Locale drift: ' + differences.join(', '));
    return;
  }

  await mkdir(target, { recursive: true });
  const staging = await mkdtemp(join(target, '.generate-'));
  const published = [];
  const originals = new Map();
  try {
    for (const [namespace, catalog] of outputs) {
      const name = namespace + '.json';
      const temporary = join(staging, name);
      await writeFile(temporary, JSON.stringify(catalog, null, 2) + '\n', { flag: 'wx' });
      await readJson(temporary);
      try {
        originals.set(name, await readFile(join(target, name)));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    for (const namespace of outputs.keys()) {
      const name = namespace + '.json';
      await publish(join(staging, name), join(target, name));
      published.push(name);
    }
  } catch (error) {
    for (const name of published.reverse()) {
      if (originals.has(name)) {
        const temporary = join(staging, name);
        await writeFile(temporary, originals.get(name));
        await rename(temporary, join(target, name));
      } else {
        await rm(join(target, name));
      }
    }
    throw error;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateLocale({ check: process.argv.includes('--check') });
}
