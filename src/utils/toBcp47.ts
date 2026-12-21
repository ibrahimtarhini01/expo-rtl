/**
 * `ar_EG` → `ar-EG`. `Intl` throws on the underscore form that Android, iOS and
 * many translation tools use.
 * @internal
 */
export function toBcp47(locale: string): string {
  return locale.replace(/_/g, "-");
}
