import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const localeDirectory = fileURLToPath(new URL('../src/i18n/locales/', import.meta.url));

export async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (cause) {
    throw new Error(`Cannot read JSON at ${path}: ${cause.message}`, { cause });
  }
}

export async function readCatalogs(directory) {
  const catalogs = new Map();
  for (const file of (await readdir(directory)).filter(file => file.endsWith('.json')).sort()) {
    const path = join(directory, file);
    catalogs.set(file.slice(0, -5), await readJson(path));
  }
  if (!catalogs.size) throw new Error(`No resources in ${directory}`);
  return catalogs;
}

export function protectedTokens(text, location) {
  const tokens = text.match(/\{\{[^{}]+\}\}|<[^<>]+>/g) ?? [];
  const remainder = text.replace(/\{\{[^{}]+\}\}|<[^<>]+>/g, '');
  if (/[{}]/.test(remainder)) throw new Error(`Unbalanced interpolation at ${location}`);
  return tokens;
}

export function mapCatalog(value, path, mapText) {
  if (typeof value === 'string' && value.trim()) return mapText(value, path);
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Object.keys(value).length) {
    throw new Error(`Expected nonempty resource at ${path}`);
  }
  return Object.fromEntries(Object.entries(value).map(([key, child]) =>
    [key, mapCatalog(child, path.endsWith(':') ? path + key : path + '.' + key, mapText)]));
}

export function flattenCatalog(catalog, namespace) {
  const leaves = new Map();
  mapCatalog(catalog, namespace + ':', (text, key) => {
    leaves.set(key, text);
    return text;
  });
  return leaves;
}

export function verifyCatalogs(source, target, locale) {
  const expected = new Map();
  for (const [namespace, catalog] of source) {
    for (const [key, text] of flattenCatalog(catalog, namespace)) {
      expected.set(key, text);
      if (key.endsWith('_other')) {
        for (const plural of new Intl.PluralRules(locale).resolvedOptions().pluralCategories) {
          expected.set(key.slice(0, -5) + plural, text);
        }
      }
    }
  }
  const actual = new Map();
  for (const [namespace, catalog] of target) {
    for (const [key, text] of flattenCatalog(catalog, namespace)) actual.set(key, text);
  }
  for (const key of new Set([...expected.keys(), ...actual.keys()])) {
    const location = locale + '/' + key;
    if (!actual.has(key)) throw new Error(`Missing key at ${location}`);
    if (!expected.has(key)) throw new Error(`Unexpected key at ${location}`);
    const placeholders = text => [...new Set(protectedTokens(text, location))].sort();
    if (JSON.stringify(placeholders(actual.get(key))) !== JSON.stringify(placeholders(expected.get(key)))) {
      throw new Error(`Placeholder mismatch at ${location}`);
    }
  }
}
