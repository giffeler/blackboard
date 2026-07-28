import type { ChalkWriterOptions, LayoutGlyph } from "../types.js";
export { glyphsToStrokes as layoutToStrokes } from "../strokes/glyphToStrokes.js";

export function layoutText(text: string, options: ChalkWriterOptions): LayoutGlyph[] {
  const metrics = options.fontProvider.getMetrics();
  validateMetrics(metrics);
  const scale = options.fontSize / metrics.unitsPerEm;
  const lineHeight = options.fontSize * options.lineHeight;
  const glyphs: LayoutGlyph[] = [];

  let x = 0;
  let y = 0;
  let lineIndex = 0;
  let charIndex = 0;

  for (const char of text) {
    if (char === "\n") {
      markPreviousLineEnd(glyphs);
      x = 0;
      y += lineHeight;
      lineIndex += 1;
      charIndex = 0;
      continue;
    }

    const glyph = options.fontProvider.getGlyph(char);
    if (!glyph) {
      x += options.fontSize * 0.5 + options.letterSpacing;
      charIndex += 1;
      continue;
    }
    if (!Number.isFinite(glyph.advanceWidth) || glyph.advanceWidth < 0) {
      throw new RangeError(`Glyph "${char}" must have a non-negative finite advance width.`);
    }

    const isWordBreak = /\s/.test(char);
    glyphs.push({
      char,
      glyph,
      x,
      y,
      scale,
      lineIndex,
      charIndex,
      isWordBreak,
      isLineEnd: false,
    });

    const extraSpacing = isWordBreak ? options.wordSpacing : options.letterSpacing;
    x += glyph.advanceWidth * scale + extraSpacing;
    charIndex += 1;
  }

  markPreviousLineEnd(glyphs);
  return glyphs;
}

function markPreviousLineEnd(glyphs: LayoutGlyph[]): void {
  if (glyphs.length > 0) {
    glyphs[glyphs.length - 1].isLineEnd = true;
  }
}

function validateMetrics(metrics: ReturnType<ChalkWriterOptions["fontProvider"]["getMetrics"]>): void {
  if (!Number.isFinite(metrics.unitsPerEm) || metrics.unitsPerEm <= 0) {
    throw new RangeError("Font unitsPerEm must be a positive finite number.");
  }

  if (!Number.isFinite(metrics.ascender) || !Number.isFinite(metrics.descender)) {
    throw new TypeError("Font ascender and descender must be finite numbers.");
  }
}
