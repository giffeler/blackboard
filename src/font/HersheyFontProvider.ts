import type { FontMetrics, Point, Stroke, StrokeFontData } from "../types";
import { StrokeFontProvider } from "./StrokeFontProvider";

type TuplePoint = readonly [number, number];
type HersheyPoint = Point | TuplePoint;
type HersheyStroke = readonly HersheyPoint[];
type HersheyGlyphObject = {
  advanceWidth?: number;
  jhf?: string;
  left?: number;
  right?: number;
  value?: string;
  width?: number;
  strokes?: readonly HersheyStroke[];
};

export type HersheyGlyphInput =
  | string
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
  if (typeof glyph === "string") {
    return parseJhfGlyph(glyph).advanceWidth;
  }

  if (isGlyphObject(glyph)) {
    if (glyph.jhf ?? glyph.value) {
      return parseJhfGlyph(glyph.jhf ?? glyph.value ?? "").advanceWidth;
    }

    return glyph.advanceWidth ?? glyph.width ?? inferAdvanceWidth(glyph.strokes ?? []);
  }

  return inferAdvanceWidth(glyph);
}

function getStrokes(glyph: HersheyGlyphInput): Stroke[] {
  if (typeof glyph === "string") {
    return parseJhfGlyph(glyph).strokes;
  }

  if (isGlyphObject(glyph) && (glyph.jhf ?? glyph.value)) {
    return parseJhfGlyph(glyph.jhf ?? glyph.value ?? "").strokes;
  }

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
  return typeof glyph !== "string" && !Array.isArray(glyph);
}

function isTuplePoint(point: HersheyPoint): point is TuplePoint {
  return Array.isArray(point);
}

export function parseJhfGlyph(source: string): { advanceWidth: number; strokes: Stroke[] } {
  const glyph = source.replace(/\s*\n\s*/g, "");
  if (glyph.length < 10) {
    throw new Error("Invalid JHF glyph: expected at least 10 characters.");
  }

  const left = decodeCoord(glyph[8]);
  const right = decodeCoord(glyph[9]);
  const vertices = glyph.slice(10);
  const strokes: Stroke[] = [];
  let current: Point[] = [];

  for (let index = 0; index + 1 < vertices.length; index += 2) {
    const xChar = vertices[index];
    const yChar = vertices[index + 1];

    if (xChar === " " && yChar === "R") {
      if (current.length >= 2) {
        strokes.push({ points: current });
      }
      current = [];
      continue;
    }

    current.push({
      x: decodeCoord(xChar) - left,
      y: decodeCoord(yChar),
    });
  }

  if (current.length >= 2) {
    strokes.push({ points: current });
  }

  return {
    advanceWidth: Math.max(1, right - left),
    strokes,
  };
}

function decodeCoord(char: string): number {
  return char.charCodeAt(0) - "R".charCodeAt(0);
}
