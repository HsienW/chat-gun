// @vitest-environment node
import { mkdtemp, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { SUPPORTED_LOCALES } from '../src/i18n/locale-config';
import { localeDirectory, readCatalogs, readJson, verifyCatalogs } from './locale-catalog.mjs';
import { generateLocale } from './generate-zh-cn-locale.mjs';

const fixture = name => new URL('./fixtures/' + name, import.meta.url);
const directories = [];
afterEach(async () => {
  await Promise.all(directories.splice(0).map(path => rm(path, { recursive: true, force: true })));
});

it('validates every shipped raw catalog relative to this module', async () => {
  const source = await readCatalogs(join(localeDirectory, 'zh-TW'));
  for (const { code } of SUPPORTED_LOCALES) {
    verifyCatalogs(source, await readCatalogs(join(localeDirectory, code)), code);
  }
});

const itemCount = new Map([['cart', { items_other: '{{count}} 件' }]]);
it.each([
  ['renamed-placeholder.json', 'Placeholder mismatch'],
  ['missing-one.json', 'Missing key'],
])('identifies the broken resource in %s', async (name, message) => {
  const target = new Map([['cart', await readJson(fixture(name))]]);
  expect(() => verifyCatalogs(itemCount, target, 'en')).toThrow(new RegExp(message + ' at en/cart:items_'));
});

it('names the file with unclosed JSON', async () => {
  await expect(readJson(fixture('unclosed-json.txt'))).rejects.toThrow('unclosed-json.txt');
});

async function setup() {
  const directory = await mkdtemp(join(tmpdir(), 'chat-gun-locale-'));
  directories.push(directory);
  await mkdir(join(directory, 'zh-TW'));
  await mkdir(join(directory, 'zh-CN'));
  await writeFile(join(directory, 'zh-CN.overrides.json'), '{}');
  await writeFile(join(directory, 'zh-TW/common.json'), JSON.stringify({ message: '<strong>選擇{{語言}}</strong>' }));
  await writeFile(join(directory, 'zh-TW/settings.json'), JSON.stringify({ locale: '語言' }));
  return directory;
}

it('generates protected tokens and reports drifting keys without changing files', async () => {
  const directory = await setup();
  await generateLocale({ directory });
  const expected = join(directory, 'zh-CN/common.json');
  expect((await readJson(expected)).message).toBe('<strong>选择{{語言}}</strong>');
  await generateLocale({ directory, check: true });
  await writeFile(expected, '{"message":"changed"}');
  await expect(generateLocale({ directory, check: true })).rejects.toThrow('common:message');
  expect(await readJson(expected)).toEqual({ message: 'changed' });
});

it('rejects bad input, overrides and modified tokens before publishing anything', async () => {
  const directory = await setup();
  const overrides = join(directory, 'zh-CN.overrides.json');
  await writeFile(overrides, '{"common:missing":"missing"}');
  await expect(generateLocale({ directory })).rejects.toThrow('common:missing');
  await writeFile(overrides, '{"common:message":"{{renamed}}"}');
  await expect(generateLocale({ directory })).rejects.toThrow('common:message');
  await writeFile(join(directory, 'zh-TW/settings.json'), await readFile(fixture('unclosed-json.txt')));
  await expect(generateLocale({ directory })).rejects.toThrow('settings.json');
  expect(await readdir(join(directory, 'zh-CN'))).toEqual([]);
});

it.each([true, false])('rolls back a partial publish with prior output %s', async existing => {
  const directory = await setup();
  const output = join(directory, 'zh-CN');
  if (existing) await writeFile(join(output, 'common.json'), '{"previous":"kept"}');
  const publish = async (from, to) => {
    if (to.endsWith('settings.json')) throw new Error('Injected rename failure');
    await rename(from, to);
  };
  await expect(generateLocale({ directory, publish })).rejects.toThrow('Injected rename failure');
  expect(await readdir(output)).toEqual(existing ? ['common.json'] : []);
  if (existing) expect(await readJson(join(output, 'common.json'))).toEqual({ previous: 'kept' });
});
