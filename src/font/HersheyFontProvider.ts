import type { FontMetrics, Point, Stroke, StrokeFontData } from "../types.js";
import { StrokeFontProvider } from "./StrokeFontProvider.js";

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

export type HersheyGlyphInput = string | readonly HersheyStroke[] | HersheyGlyphObject;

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

    if (glyph.advanceWidth !== undefined) {
      return normalizeAdvanceWidth(glyph.advanceWidth);
    }

    if (glyph.width !== undefined) {
      return normalizeAdvanceWidth(glyph.width);
    }

    if (glyph.left !== undefined && glyph.right !== undefined) {
      return normalizeAdvanceWidth(glyph.right - glyph.left);
    }

    return inferAdvanceWidth(glyph.strokes ?? []);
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

  const strokes: readonly HersheyStroke[] = isGlyphObject(glyph) ? (glyph.strokes ?? []) : glyph;
  return strokes
    .map((stroke) => ({
      points: stroke.map(toPoint),
    }))
    .filter((stroke) => stroke.points.length >= 2);
}

function inferAdvanceWidth(strokes: readonly HersheyStroke[]): number {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;

  for (const stroke of strokes) {
    for (const point of stroke) {
      const x = isTuplePoint(point) ? point[0] : point.x;
      if (!Number.isFinite(x)) {
        throw new TypeError("Hershey glyph coordinates must be finite numbers.");
      }
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    return 1;
  }

  return Math.max(1, maxX - minX);
}

function toPoint(point: HersheyPoint): Point {
  const normalized = isTuplePoint(point) ? { x: point[0], y: point[1] } : point;

  if (!Number.isFinite(normalized.x) || !Number.isFinite(normalized.y)) {
    throw new TypeError("Hershey glyph coordinates must be finite numbers.");
  }

  return { x: normalized.x, y: normalized.y };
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

  const left = decodeCoord(glyph.charAt(8));
  const right = decodeCoord(glyph.charAt(9));
  const vertices = glyph.slice(10);
  const strokes: Stroke[] = [];
  let current: Point[] = [];

  for (let index = 0; index + 1 < vertices.length; index += 2) {
    const xChar = vertices.charAt(index);
    const yChar = vertices.charAt(index + 1);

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

function normalizeAdvanceWidth(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError("Hershey glyph advance width must be a positive finite number.");
  }

  return value;
}
