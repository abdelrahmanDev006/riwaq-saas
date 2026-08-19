/**
 * Safely serializes data for use inside <script type="application/ld+json"> tags.
 * Escapes '<' to '\u003c' to prevent XSS breakout via closing </script> tags in user input.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
