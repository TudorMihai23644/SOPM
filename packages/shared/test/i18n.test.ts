import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as shared from '../src';
import { ACHIEVEMENTS } from '../src/achievements';
import { focusMonster } from '../src/focus';
import { DICTIONARIES, formatMessage, translate } from '../src/i18n';
import { RAID_BOSSES } from '../src/raid';
import { RAID_LOOT, SHOP_ITEMS } from '../src/shop';

const ROOT = join(__dirname, '..', '..', '..');
/** Un literal între ghilimele simple sau duble, cu ghilimele escapate în interior. */
const LITERAL = String.raw`(['"])((?:\\.|(?!\1).)*)\1`;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : files(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function unquote(quote: string, body: string): string {
  return quote === '"' ? (JSON.parse(`"${body}"`) as string) : body.replace(/\\(.)/g, '$1');
}

function collect(text: string, prefix: string, into: Set<string>): void {
  for (const m of text.matchAll(new RegExp(prefix + LITERAL, 'g'))) into.add(unquote(m[1], m[2]));
}

/** Cheile t('…') din aplicații (web și mobil). */
function appKeys(): Set<string> {
  const keys = new Set<string>();
  const sources = [join(ROOT, 'apps', 'web', 'src'), join(ROOT, 'apps', 'mobile', 'app'), join(ROOT, 'apps', 'mobile', 'src')];
  for (const file of sources.flatMap(files)) collect(readFileSync(file, 'utf8'), String.raw`(?<![\w.])t\(\s*`, keys);
  return keys;
}

/** Textele din pachetul comun afișate în aplicații: etichete, catalog, mesaje de validare. */
function sharedKeys(): Set<string> {
  const keys = new Set<string>();
  for (const [name, value] of Object.entries(shared)) {
    if (/_LABELS$/.test(name) && name !== 'LOCALE_LABELS') Object.values(value as Record<string, string>).forEach((v) => keys.add(v));
  }
  for (const item of [...ACHIEVEMENTS, ...SHOP_ITEMS, ...RAID_LOOT]) {
    keys.add(item.name);
    keys.add(item.description);
  }
  RAID_BOSSES.forEach((b) => keys.add(b.name));
  (['EASY', 'MEDIUM', 'HARD'] as const).forEach((d) => keys.add(focusMonster(d).name));
  for (const file of files(join(ROOT, 'packages', 'shared', 'src'))) {
    if (/i18n/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    collect(text, String.raw`error: `, keys);
    collect(text, String.raw`\btr\(\s*`, keys);
  }
  return keys;
}

/** Mesajele de eroare fixe ale serverului (AppError), afișate prin t(message). */
function serverKeys(): Set<string> {
  const keys = new Set<string>();
  for (const file of files(join(ROOT, 'apps', 'api', 'src'))) {
    collect(readFileSync(file, 'utf8'), String.raw`new AppError\([^,]+,\s*'[A-Z_]+',\s*`, keys);
  }
  return keys;
}

describe('localizarea RO/EN', () => {
  it('fiecare text afișat are traducere în engleză', () => {
    const all = new Set([...appKeys(), ...sharedKeys(), ...serverKeys()]);
    const missing = [...all].filter((key) => !(key in DICTIONARIES.en)).sort();
    expect(missing).toEqual([]);
  });

  it('traducerile păstrează aceleași variabile {0}, {1}…', () => {
    const placeholders = (s: string) => (s.match(/\{\d+\}/g) ?? []).sort().join();
    const wrong = Object.entries(DICTIONARIES.en).filter(([ro, en]) => placeholders(ro) !== placeholders(en));
    expect(wrong).toEqual([]);
  });

  it('traduce și completează variabilele', () => {
    expect(translate('ro', 'Nivelul {0}', 3)).toBe('Nivelul 3');
    expect(translate('en', 'Nivelul {0}', 3)).toBe('Level 3');
    expect(translate('en', 'Text fără traducere')).toBe('Text fără traducere');
    expect(formatMessage('{0} din {1}', [2])).toBe('2 din {1}');
  });
});
