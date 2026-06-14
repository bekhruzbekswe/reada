/**
 * Lightweight namespaced logging, on in dev (`__DEV__`) only so production stays quiet.
 * Output shows in the Metro/Expo terminal and the device JS console:
 *   [reada:gutendex] GET https://…
 * Use `log` for steps and `warn` for recoverable failures (e.g. a backend timing out).
 */
export function log(scope: string, ...args: unknown[]): void {
  if (__DEV__) console.log(`[reada:${scope}]`, ...args);
}

export function warn(scope: string, ...args: unknown[]): void {
  if (__DEV__) console.warn(`[reada:${scope}]`, ...args);
}
