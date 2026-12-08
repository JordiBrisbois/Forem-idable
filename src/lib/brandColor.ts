const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
// rgb()/rgba()/hsl()/hsla() with comma- or space-separated channels, optional
// alpha after a slash. Only digits, dots, percent, spaces, commas and a slash,
// so nothing can escape the `:root{--primary: …}` declaration.
const FUNCTIONAL_COLOR =
  /^(?:rgb|rgba|hsl|hsla)\(\s*[0-9.%]+\s*(?:[,\s/]+\s*[0-9.%]+\s*){2,3}\)$/i;

/**
 * Returns the colour only when it matches an exact CSS colour grammar, or an
 * empty string otherwise. Used before interpolating an operator-supplied
 * `APP_BRAND_COLOR` into a `<style>` block, so a malformed value can never
 * inject arbitrary CSS.
 */
export function sanitizeBrandColor(value: string | undefined | null): string {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return "";
  return HEX_COLOR.test(trimmed) || FUNCTIONAL_COLOR.test(trimmed) ? trimmed : "";
}
