import type { ChalkWriterOptions, PositionedStroke, RenderedStroke, TimelineEntry } from "../types";
import { SeededRandom } from "../random/seededRandom";
import { measurePolyline } from "../render/SvgChalkRenderer";

export function createTimeline(
  strokes: PositionedStroke[],
  options: ChalkWriterOptions,
  random: SeededRandom,
): TimelineEntry[] {
  return strokes.map((stroke, index) => {
    const length = measurePolyline(stroke.points);
    const speedScale = random.range(0.78, 1.25);
    const connectorScale = stroke.kind === "connector" ? 0.55 : 1;
    const duration = Math.max(18, (length / Math.max(1, options.speed)) * 1000 * speedScale * connectorScale);
    const next = strokes[index + 1];

    return {
      stroke,
      duration,
      pauseAfter: getPauseAfter(stroke, next, options, random),
      opacity: random.range(options.opacityRange[0], options.opacityRange[1]),
    };
  });
}

export class StrokeScheduler {
  private frameId = 0;
  private timeoutId = 0;
  private runId = 0;
  private cancelled = false;
  private resolveCurrent: (() => void) | undefined;

  play(renderedStrokes: RenderedStroke[], timeline: TimelineEntry[]): Promise<void> {
    this.cancel();
    this.cancelled = false;
    this.runId += 1;
    const runId = this.runId;

    const renderedById = new Map(renderedStrokes.map((rendered) => [rendered.stroke.id, rendered]));

    return new Promise((resolve) => {
      const finish = () => {
        if (this.resolveCurrent === finish) {
          this.resolveCurrent = undefined;
        }
        resolve();
      };
      this.resolveCurrent = finish;

      const playEntry = (index: number) => {
        if (this.cancelled || runId !== this.runId || index >= timeline.length) {
          finish();
          return;
        }

        const entry = timeline[index];
        const rendered = renderedById.get(entry.stroke.id);
        if (!rendered) {
          playEntry(index + 1);
          return;
        }

        animatePaths(rendered.elements, rendered.length, entry.duration, () => {
          if (this.cancelled || runId !== this.runId) {
            finish();
            return;
          }

          this.timeoutId = window.setTimeout(() => playEntry(index + 1), entry.pauseAfter);
        }, (frameId) => {
          this.frameId = frameId;
        });
      };

      playEntry(0);
    });
  }

  cancel(): void {
    this.cancelled = true;
    this.runId += 1;
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = 0;
    }
    this.resolveCurrent?.();
    this.resolveCurrent = undefined;
  }
}

function getPauseAfter(
  stroke: PositionedStroke,
  next: PositionedStroke | undefined,
  options: ChalkWriterOptions,
  random: SeededRandom,
): number {
  if (!next) {
    return 0;
  }

  if (stroke.kind === "connector" || next.kind === "connector") {
    return random.range(4, 18);
  }

  if (next.lineIndex !== stroke.lineIndex) {
    return random.pickRange(options.pauses.line);
  }

  if (next.charIndex !== stroke.charIndex) {
    if (/\s/.test(stroke.char) || next.charIndex - stroke.charIndex > 1) {
      return random.pickRange(options.pauses.word);
    }

    return random.pickRange(options.pauses.character);
  }

  return random.pickRange(options.pauses.stroke);
}

function animatePaths(
  paths: SVGPathElement[],
  length: number,
  duration: number,
  done: () => void,
  onFrame: (frameId: number) => void,
): void {
  const start = performance.now();

  const tick = (now: number) => {
    const elapsed = now - start;
    const progress = Math.min(1, elapsed / duration);
    const eased = easeInOut(progress);
    const dashOffset = `${length * (1 - eased)}`;

    for (const path of paths) {
      path.setAttribute("stroke-dashoffset", dashOffset);
      path.style.strokeDashoffset = dashOffset;
    }

    if (progress >= 1) {
      for (const path of paths) {
        path.setAttribute("stroke-dashoffset", "0");
        path.style.strokeDashoffset = "0";
      }
      done();
      return;
    }

    onFrame(requestAnimationFrame(tick));
  };

  onFrame(requestAnimationFrame(tick));
}

function easeInOut(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
}
