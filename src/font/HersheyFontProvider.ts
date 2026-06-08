import type { FontMetrics, Point, Stroke, StrokeFontData } from "../types";
import { StrokeFontProvider } from "./StrokeFontProvider";

type TuplePoint = readonly [number, number];
type HersheyPoint = Point | TuplePoint;
type HersheyStroke = readonly HersheyPoint[];
type HersheyGlyphObject = {
  advanceWidth?: number;
  width?: number;
  strokes?: readonly HersheyStroke[];
};

export type HersheyGlyphInput =
  | readonly HersheyStroke[]
  | HersheyGlyphObject;

export type HersheyFontInput = {
  metrics?: Partial<FontMetrics>;
  glyphs: Record<string, HersheyGlyphInput>;
};

const defaultMetrics: FontMetrics = {
  unitsPerEm: 10,
  ascender: 8,
  descender: 2,
};

export class HersheyFontProvider extends StrokeFontProvider {
  constructor(input: HersheyFontInput) {
    super(normalizeHersheyFontData(input));
  }
}

export function normalizeHersheyFontData(input: HersheyFontInput): StrokeFontData {
  return {
    metrics: {
      ...defaultMetrics,
      ...input.metrics,
    },
    glyphs: Object.fromEntries(
      Object.entries(input.glyphs).map(([char, glyph]) => [
        char,
        {
          advanceWidth: getAdvanceWidth(glyph),
          strokes: getStrokes(glyph),
        },
      ]),
    ),
  };
}

function getAdvanceWidth(glyph: HersheyGlyphInput): number {
  if (isGlyphObject(glyph)) {
    return glyph.advanceWidth ?? glyph.width ?? inferAdvanceWidth(glyph.strokes ?? []);
  }

  return inferAdvanceWidth(glyph);
}

function getStrokes(glyph: HersheyGlyphInput): Stroke[] {
  const strokes: readonly HersheyStroke[] = isGlyphObject(glyph) ? glyph.strokes ?? [] : glyph;
  return strokes
    .map((stroke) => ({
      points: stroke.map(toPoint),
    }))
    .filter((stroke) => stroke.points.length >= 2);
}

function inferAdvanceWidth(strokes: readonly HersheyStroke[]): number {
  let maxX = 0;

  for (const stroke of strokes) {
    for (const point of stroke) {
      maxX = Math.max(maxX, isTuplePoint(point) ? point[0] : point.x);
    }
  }

  return Math.max(1, maxX);
}

function toPoint(point: HersheyPoint): Point {
  if (isTuplePoint(point)) {
    return { x: point[0], y: point[1] };
  }

  return { x: point.x, y: point.y };
}

function isGlyphObject(glyph: HersheyGlyphInput): glyph is HersheyGlyphObject {
  return !Array.isArray(glyph);
}

function isTuplePoint(point: HersheyPoint): point is TuplePoint {
  return Array.isArray(point);
}
