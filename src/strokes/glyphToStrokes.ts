import type { LayoutGlyph, PositionedStroke } from "../types";

export function glyphsToStrokes(layout: LayoutGlyph[]): PositionedStroke[] {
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
        kind: "glyph",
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
