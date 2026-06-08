import type { ChalkWriterOptions, LayoutGlyph, PositionedStroke } from "../types";

export function layoutText(text: string, options: ChalkWriterOptions): LayoutGlyph[] {
  const metrics = options.fontProvider.getMetrics();
  const scale = options.fontSize / metrics.unitsPerEm;
  const lineHeight = options.fontSize * options.lineHeight;
  const glyphs: LayoutGlyph[] = [];

  let x = 0;
  let y = 0;
  let lineIndex = 0;
  let charIndex = 0;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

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

export function layoutToStrokes(layout: LayoutGlyph[]): PositionedStroke[] {
  const strokes: PositionedStroke[] = [];
  let id = 0;

  for (const item of layout) {
    item.glyph.strokes.forEach((stroke, strokeIndex) => {
      if (stroke.points.length < 2) {
        return;
      }

      strokes.push({
        id,
        char: item.char,
        lineIndex: item.lineIndex,
        charIndex: item.charIndex,
        strokeIndex,
        points: stroke.points.map((point) => ({
          x: item.x + point.x * item.scale,
          y: item.y + point.y * item.scale,
        })),
      });
      id += 1;
    });
  }

  return strokes;
}

function markPreviousLineEnd(glyphs: LayoutGlyph[]): void {
  if (glyphs.length > 0) {
    glyphs[glyphs.length - 1].isLineEnd = true;
  }
}
