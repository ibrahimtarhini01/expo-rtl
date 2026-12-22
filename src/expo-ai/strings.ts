import { getPluralRules, type PluralRules } from "../i18n/pluralRules";
import type { TranslationMap, TranslationValue } from "../i18n/types";

/**
 * One string of the target locale's translation map.
 * @internal
 */
export interface Entry {
  /** Stable identifier, used in the cache */
  id: string;
  path: string[];
  /** Text in the base language */
  text: string;
  /** Placeholders a valid translation must contain */
  required: string[];
  /** Placeholders a valid translation may contain */
  allowed: string[];
  /** Extra guidance for the model (plural forms) */
  description?: string;
}

const PLURAL_KEY = /^(.+)_(zero|one|two|few|many|other)$/;

// These categories often spell the number out ("two items" is one word in Arabic).
const COUNT_OPTIONAL = new Set(["zero", "one", "two"]);

/** Same pattern as `interpolate()` uses at runtime. */
function placeholdersOf(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(/\{\{(\w+)\}\}/g)) names.add(match[1]);
  return Array.from(names);
}

/** The whole numbers from 0 to 200 that the locale puts in `category`. */
function numbersIn(rules: PluralRules, category: string): number[] {
  const numbers: number[] = [];
  for (let n = 0; n <= 200; n++) {
    if (rules.select(n) === category) numbers.push(n);
  }
  return numbers;
}

function describePlural(category: string, numbers: number[]): string {
  return numbers.length > 0
    ? `Plural form "${category}": the wording used when the number is ${numbers.slice(0, 4).join(", ")}.`
    : `Plural form "${category}".`;
}

function pluralEntry(
  path: string[],
  text: string,
  category: string,
  otherText: string,
  rules: PluralRules
): Entry {
  const categories: readonly string[] = rules.categories;
  const numbers = categories.includes(category) ? numbersIn(rules, category) : null;
  const inText = placeholdersOf(text);
  const inOther = placeholdersOf(otherText);

  // "one" is also 0 in French and 21 in Russian: a source like "1 item" would
  // show that 1 for those numbers, so such a form is translated from `_other`.
  const needsCount =
    numbers != null && numbers.length > 1 && !inText.includes("count") && inOther.includes("count");
  const source = needsCount ? otherText : text;
  const own = needsCount ? inOther : inText;
  // A form used for a single number can spell it out ("two items" is one word in Arabic).
  const countOptional = numbers ? numbers.length === 1 : COUNT_OPTIONAL.has(category);

  const entry: Entry = {
    id: JSON.stringify(path),
    path,
    text: source,
    required: countOptional ? own.filter((name) => name !== "count") : own,
    allowed: Array.from(new Set([...inText, ...inOther])),
  };
  if (numbers) entry.description = describePlural(category, numbers);
  return entry;
}

/**
 * Flattens the base translations into the strings the target locale needs.
 * A plural family (`key_one` + `key_other`) gains the categories the target
 * language has and the base language doesn't, with `key_other` as their source.
 * @internal
 */
export function buildEntries(base: TranslationMap, locale: string): Entry[] {
  // The same rules `t()` picks a form with, so every form added here can be shown
  const rules = getPluralRules(locale);
  const entries: Entry[] = [];

  const walk = (map: TranslationMap, parent: string[]) => {
    const families = new Map<string, string>();
    for (const [key, value] of Object.entries(map)) {
      const stem = typeof value === "string" ? PLURAL_KEY.exec(key)?.[1] : undefined;
      if (stem == null) continue;
      const other = map[`${stem}_other`];
      if (typeof other === "string" && typeof map[`${stem}_one`] === "string") {
        families.set(stem, other);
      }
    }

    for (const [key, value] of Object.entries(map)) {
      const path = [...parent, key];
      if (typeof value !== "string") {
        if (value != null && typeof value === "object") walk(value, path);
        continue;
      }
      const match = PLURAL_KEY.exec(key);
      const other = match ? families.get(match[1]) : undefined;
      if (match && other != null) {
        entries.push(pluralEntry(path, value, match[2], other, rules));
      } else {
        const names = placeholdersOf(value);
        entries.push({ id: JSON.stringify(path), path, text: value, required: names, allowed: names });
      }
    }

    for (const [stem, other] of families) {
      for (const category of rules.categories) {
        const key = `${stem}_${category}`;
        if (key in map) continue;
        entries.push(pluralEntry([...parent, key], other, category, other, rules));
      }
    }
  };

  walk(base, []);
  return entries;
}

/** Braces that aren't part of a `{{placeholder}}`. */
const hasStrayBraces = (text: string) => /[{}]/.test(text.replace(/\{\{\w+\}\}/g, ""));
const isQuoted = (text: string) => /^\s*"[^]*"\s*$/.test(text);

/**
 * True when `value` can be shown in place of the entry's source text. Braces and
 * quotes the source doesn't have are the model's JSON, leaking into the string.
 * @internal
 */
export function isValidTranslation(value: unknown, entry: Entry): value is string {
  if (typeof value !== "string" || value.trim() === "") return false;
  if (hasStrayBraces(value) && !hasStrayBraces(entry.text)) return false;
  if (isQuoted(value) && !isQuoted(entry.text)) return false;
  const found = placeholdersOf(value);
  return (
    found.every((name) => entry.allowed.includes(name)) &&
    entry.required.every((name) => found.includes(name))
  );
}

/**
 * True when the model returned most of a request's phrases unchanged. Only texts
 * of two words or more count, placeholders aside: "Total" or "Menu" is often the
 * same word in the other language. A few unchanged ones are fine too, such as names.
 * @internal
 */
export function isMostlyCopied(entries: Entry[], values: unknown[]): boolean {
  let phrases = 0;
  let copied = 0;
  entries.forEach((entry, i) => {
    const words = entry.text.replace(/\{\{\w+\}\}/g, " ").trim().split(/\s+/);
    if (words.length < 2) return;
    phrases++;
    if (values[i] === entry.text) copied++;
  });
  return copied > phrases / 2;
}

/**
 * Rebuilds a nested translation map from translated strings (keyed by entry id).
 * Entries without a translation are left out, so `t()` falls back to the base
 * language. Blank source strings need no translation and are copied.
 * @internal
 */
export function buildMap(entries: Entry[], strings: Record<string, string>): TranslationMap {
  const root: TranslationMap = {};
  for (const entry of entries) {
    const text = entry.text.trim() === "" ? entry.text : strings[entry.id];
    if (typeof text !== "string") continue;
    let node: TranslationMap = root;
    for (const part of entry.path.slice(0, -1)) {
      const next: TranslationValue = node[part] ?? (node[part] = {});
      node = next as TranslationMap;
    }
    node[entry.path[entry.path.length - 1]] = text;
  }
  return root;
}

/**
 * Splits entries into model requests of at most `maxItems` strings and roughly
 * `maxChars` characters. A single string longer than `maxChars` gets its own chunk.
 * @internal
 */
export function chunkEntries(entries: Entry[], maxItems: number, maxChars: number): Entry[][] {
  const chunks: Entry[][] = [];
  let current: Entry[] = [];
  let chars = 0;
  for (const entry of entries) {
    if (current.length > 0 && (current.length >= maxItems || chars + entry.text.length > maxChars)) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(entry);
    chars += entry.text.length;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

/**
 * Short djb2 hash of the base translations. Editing them invalidates the cache.
 * @internal
 */
export function hashTranslations(map: TranslationMap): string {
  const text = JSON.stringify(map);
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(36);
}
