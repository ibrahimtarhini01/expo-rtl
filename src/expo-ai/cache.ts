/**
 * What has been translated so far for one locale and one version of the base
 * translations. Written after every model request, so an interrupted job resumes.
 * @internal
 */
export interface CacheRecord {
  /** True once every string has been translated or given up on */
  done: boolean;
  /** Translated strings by entry id */
  strings: Record<string, string>;
  /** Ids of strings the model could not translate; not asked for again */
  dropped: string[];
}

// Bump when the prompt or the record shape changes, so old translations are redone.
const VERSION = "v3";

/** @internal */
export function cacheKey(locale: string, baseHash: string): string {
  return `expo-rtl:ai:${VERSION}:${locale}:${baseHash}`;
}

function getAsyncStorage(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require("@react-native-async-storage/async-storage").default;
  } catch {
    return null;
  }
}

/** Returns null if there is no record, it is unreadable, or AsyncStorage is unavailable. @internal */
export async function readCache(key: string): Promise<CacheRecord | null> {
  const storage = getAsyncStorage();
  if (!storage) return null;
  try {
    const raw = await storage.getItem(key);
    if (!raw) return null;
    const { done, strings, dropped } = JSON.parse(raw);
    if (!strings || typeof strings !== "object" || !Array.isArray(dropped)) return null;
    if (!Object.values(strings).every((value) => typeof value === "string")) return null;
    return { done: done === true, strings, dropped };
  } catch {
    return null;
  }
}

/** Best-effort: a failed write only means the strings are translated again later. @internal */
export async function writeCache(key: string, record: CacheRecord): Promise<void> {
  const storage = getAsyncStorage();
  if (!storage) return;
  try {
    await storage.setItem(key, JSON.stringify(record));
  } catch {
    // Ignored, see above
  }
}
