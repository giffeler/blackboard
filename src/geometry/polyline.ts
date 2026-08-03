import type { Point } from "../types.js";

export type PolylineBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export function measurePolyline(points: Point[]): number {
  let length = 0;

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    length += Math.hypot(current.x - previous.x, current.y - previous.y);
  }

  return length;
}

export function samplePolyline(points: Point[], spacing: number): Point[] {
  const samples: Point[] = [];
  let carried = 0;

  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const segmentLength = Math.hypot(end.x - start.x, end.y - start.y);
    let distance = spacing - carried;

    while (distance < segmentLength) {
      const ratio = distance / segmentLength;
      samples.push({
        x: start.x + (end.x - start.x) * ratio,
        y: start.y + (end.y - start.y) * ratio,
      });
      distance += spacing;
    }

    carried = segmentLength - (distance - spacing);
  }

  return samples;
}

export function getPolylineBounds(points: Point[]): PolylineBounds | undefined {
  const first = points[0];

  if (!first) {
    return undefined;
  }

  const bounds: PolylineBounds = {
    minX: first.x,
    minY: first.y,
    maxX: first.x,
    maxY: first.y,
  };

  for (const point of points.slice(1)) {
    bounds.minX = Math.min(bounds.minX, point.x);
    bounds.minY = Math.min(bounds.minY, point.y);
    bounds.maxX = Math.max(bounds.maxX, point.x);
    bounds.maxY = Math.max(bounds.maxY, point.y);
  }

  return bounds;
}
