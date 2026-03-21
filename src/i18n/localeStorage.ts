const STORAGE_KEY = "@expo-rtl/locale";

function getAsyncStorage(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require("@react-native-async-storage/async-storage").default;
  } catch {
    return null;
  }
}

/** Reads the persisted locale from AsyncStorage. Returns null if unavailable. */
export async function loadPersistedLocale(): Promise<string | null> {
  const storage = getAsyncStorage();
  if (!storage) return null;
  try {
    return await storage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Saves the locale to AsyncStorage. Silently fails if unavailable. */
export async function persistLocale(locale: string): Promise<void> {
  const storage = getAsyncStorage();
  if (!storage) return;
  try {
    await storage.setItem(STORAGE_KEY, locale);
  } catch {
    // Best-effort — persistence is optional
  }
}
