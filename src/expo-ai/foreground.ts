import { AppState } from "react-native";

/** How many times in a row a call is retried after the app left the foreground. @internal */
export const MAX_BACKGROUND_RETRIES = 5;

/** @internal */
export function errorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : undefined;
}

/**
 * Resolves once the app is in the foreground. expo-ai rejects model calls with
 * `ERR_APP_BACKGROUND` while it isn't.
 * @internal
 */
export function waitForForeground(): Promise<void> {
  return new Promise((resolve) => {
    // The native "went to background" error can arrive before AppState changes.
    setTimeout(() => {
      const state = AppState.currentState;
      if (state !== "background" && state !== "inactive") return resolve();
      const subscription = AppState.addEventListener("change", (next) => {
        if (next !== "active") return;
        subscription.remove();
        resolve();
      });
    }, 300);
  });
}

/**
 * Runs `call`, and runs it again when the app comes back after it failed with
 * `ERR_APP_BACKGROUND`, a few times at most.
 * @internal
 */
export async function inForeground<T>(call: () => Promise<T>): Promise<T> {
  for (let retries = 0; ; retries++) {
    try {
      return await call();
    } catch (error) {
      if (errorCode(error) !== "ERR_APP_BACKGROUND" || retries >= MAX_BACKGROUND_RETRIES) throw error;
      await waitForForeground();
    }
  }
}
