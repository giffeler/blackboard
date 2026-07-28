import type { LayoutGlyph, PositionedStroke } from "../types.js";

export function glyphsToStrokes(layout: LayoutGlyph[]): PositionedStroke[] {
  const strokes: PositionedStroke[] = [];
  let id = 0;

  for (const item of layout) {
    const subStrokes = item.glyph.strokes
      .filter((stroke) => stroke.points.length >= 2)
      .map((stroke) =>
        stroke.points.map((point) => {
          if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
            throw new TypeError(`Glyph "${item.char}" contains a non-finite stroke coordinate.`);
          }

          return {
            x: item.x + point.x * item.scale,
            y: item.y + point.y * item.scale,
          };
        }),
      );

    if (subStrokes.length === 0) {
      continue;
    }

    strokes.push({
      id,
      char: item.char,
      lineIndex: item.lineIndex,
      charIndex: item.charIndex,
      strokeIndex: 0,
      kind: "glyph",
      points: connectSubStrokes(subStrokes),
      subStrokes: subStrokes.length > 1 ? subStrokes : undefined,
    });

    id += 1;
  }

  return strokes;
}

function connectSubStrokes(subStrokes: Array<Array<{ x: number; y: number }>>) {
  return subStrokes.flatMap((stroke) => stroke);
}
