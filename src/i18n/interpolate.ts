/**
 * Replaces `{{key}}` placeholders in a template string with values from params.
 *
 * @example
 * interpolate("Hello {{name}}", { name: "Ali" })  // "Hello Ali"
 * interpolate("{{count}} items", { count: 5 })     // "5 items"
 */
export function interpolate(
  template: string,
  params: Record<string, string | number>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const value = params[key];
    return value != null ? String(value) : `{{${key}}}`;
  });
}
