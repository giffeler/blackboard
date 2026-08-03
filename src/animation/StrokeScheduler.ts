import type {
  ChalkWriterOptions,
  PositionedStroke,
  RenderedStroke,
  TimelineEntry,
  WriteResult,
} from "../types.js";
import { measurePolyline } from "../geometry/polyline.js";
import { SeededRandom } from "../random/seededRandom.js";

export function createTimeline(
  strokes: PositionedStroke[],
  options: ChalkWriterOptions,
  random: SeededRandom,
  renderedStrokes: RenderedStroke[] = [],
): TimelineEntry[] {
  const renderedById = new Map(renderedStrokes.map((rendered) => [rendered.stroke.id, rendered]));

  return strokes.map((stroke, index) => {
    const length = renderedById.get(stroke.id)?.drawLength ?? measurePolyline(stroke.points);
    const speedScale = random.range(0.78, 1.25);
    const duration = Math.max(14, (length / Math.max(1, options.speed)) * 1000 * speedScale);
    const next = strokes[index + 1];

    return {
      stroke,
      duration,
      pauseAfter: getPauseAfter(stroke, next, length, options, random),
    };
  });
}

export class StrokeScheduler {
  private frameId = 0;
  private runId = 0;
  private cancelled = false;
  private resolveCurrent: ((result: WriteResult) => void) | undefined;

  play(renderedStrokes: RenderedStroke[], timeline: TimelineEntry[]): Promise<WriteResult> {
    this.cancel();
    this.cancelled = false;
    this.runId += 1;
    const runId = this.runId;

    const renderedById = new Map(renderedStrokes.map((rendered) => [rendered.stroke.id, rendered]));
    const schedule = createPlaybackSchedule(timeline, renderedById);

    return new Promise((resolve) => {
      const finish = (result: WriteResult) => {
        if (this.resolveCurrent === finish) {
          this.resolveCurrent = undefined;
        }
        resolve(result);
      };
      this.resolveCurrent = finish;

      const lastItem = schedule[schedule.length - 1];
      if (!lastItem) {
        finish("completed");
        return;
      }

      for (const item of schedule) {
        setDashOffset(item.rendered.element, item.rendered.length);
      }

      const startedAt = performance.now();
      const totalDuration = lastItem.end;
      const playbackState: PlaybackState = { startedCount: 0, finishedCount: 0 };

      const tick = (now: number) => {
        if (this.cancelled || runId !== this.runId) {
          finish("cancelled");
          return;
        }

        const elapsed = now - startedAt;
        updateSchedule(schedule, elapsed, playbackState);

        if (elapsed >= totalDuration) {
          finish("completed");
          return;
        }

        this.frameId = requestAnimationFrame(tick);
      };

      this.frameId = requestAnimationFrame(tick);
    });
  }

  cancel(): void {
    this.cancelled = true;
    this.runId += 1;
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
    this.resolveCurrent?.("cancelled");
    this.resolveCurrent = undefined;
  }
}

type PlaybackScheduleItem = {
  entry: TimelineEntry;
  rendered: RenderedStroke;
  start: number;
  end: number;
};

type PlaybackState = {
  startedCount: number;
  finishedCount: number;
};

function createPlaybackSchedule(
  timeline: TimelineEntry[],
  renderedById: Map<number, RenderedStroke>,
): PlaybackScheduleItem[] {
  const schedule: PlaybackScheduleItem[] = [];
  let start = 0;

  for (const [index, entry] of timeline.entries()) {
    const rendered = renderedById.get(entry.stroke.id);
    if (!rendered) {
      continue;
    }

    const duration = Math.max(1, entry.duration);
    const end = start + duration;
    schedule.push({ entry, rendered, start, end });
    start = end + Math.max(0, entry.pauseAfter) - getCharacterOverlap(entry, timeline[index + 1]);
  }

  return schedule;
}

function getCharacterOverlap(entry: TimelineEntry, next: TimelineEntry | undefined): number {
  if (!next || entry.pauseAfter > 0) {
    return 0;
  }

  if (next.stroke.lineIndex !== entry.stroke.lineIndex) {
    return 0;
  }

  if (next.stroke.charIndex !== entry.stroke.charIndex + 1) {
    return 0;
  }

  if (/\s/.test(entry.stroke.char) || /\s/.test(next.stroke.char)) {
    return 0;
  }

  return Math.min(32, entry.duration * 0.18, next.duration * 0.18);
}

function updateSchedule(
  schedule: PlaybackScheduleItem[],
  elapsed: number,
  state: PlaybackState,
): void {
  while (state.startedCount < schedule.length) {
    const item = schedule[state.startedCount];
    if (!item || elapsed < item.start) {
      break;
    }

    state.startedCount += 1;
  }

  while (state.finishedCount < state.startedCount) {
    const item = schedule[state.finishedCount];
    if (!item || elapsed < item.end) {
      break;
    }

    setDashOffset(item.rendered.element, getRevealPadding(item.rendered));
    state.finishedCount += 1;
  }

  for (let index = state.finishedCount; index < state.startedCount; index += 1) {
    const item = schedule[index];
    if (!item) {
      break;
    }

    const progress = (elapsed - item.start) / item.entry.duration;
    const eased = easeWriting(clamp(progress, 0, 1));
    const drawLength = item.rendered.drawLength ?? item.rendered.length;
    setDashOffset(item.rendered.element, item.rendered.length - drawLength * eased);
  }
}

function getRevealPadding(rendered: RenderedStroke): number {
  return rendered.drawLength === undefined ? 0 : rendered.length - rendered.drawLength;
}

function setDashOffset(path: SVGPathElement, offset: number): void {
  path.setAttribute("stroke-dashoffset", `${offset}`);
}

function getPauseAfter(
  stroke: PositionedStroke,
  next: PositionedStroke | undefined,
  strokeLength: number,
  options: ChalkWriterOptions,
  random: SeededRandom,
): number {
  if (!next) {
    return 0;
  }

  if (next.lineIndex !== stroke.lineIndex) {
    return random.pickRange(options.pauses.line);
  }

  if (next.charIndex !== stroke.charIndex) {
    if (/\s/.test(stroke.char) || next.charIndex - stroke.charIndex > 1) {
      return random.pickRange(options.pauses.word);
    }

    return getCharacterPause(stroke, next, strokeLength, options, random);
  }

  return getStrokePause(strokeLength, options, random);
}

function getStrokePause(
  strokeLength: number,
  options: ChalkWriterOptions,
  random: SeededRandom,
): number {
  if (strokeLength < 7) {
    return 0;
  }

  const pause = random.pickRange(options.pauses.stroke);
  if (strokeLength < 16) {
    return pause * 0.35;
  }

  return pause;
}

function getCharacterPause(
  stroke: PositionedStroke,
  next: PositionedStroke,
  strokeLength: number,
  options: ChalkWriterOptions,
  random: SeededRandom,
): number {
  if (options.pauses.character[0] <= 0 && options.pauses.character[1] <= 0) {
    return 0;
  }

  const distance = distanceBetween(lastPoint(stroke), firstPoint(next));

  if (strokeLength < 7 || distance < 4) {
    return random.range(0, Math.min(5, options.pauses.character[1]));
  }

  const pause = random.pickRange(options.pauses.character);
  const distanceFactor = clamp(distance / 18, 0.25, 1.35);
  return pause * distanceFactor;
}

function easeWriting(value: number): number {
  return value * (0.92 + 0.08 * value);
}

function firstPoint(stroke: PositionedStroke) {
  return stroke.points[0] ?? { x: 0, y: 0 };
}

function lastPoint(stroke: PositionedStroke) {
  return stroke.points[stroke.points.length - 1] ?? { x: 0, y: 0 };
}

function distanceBetween(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
