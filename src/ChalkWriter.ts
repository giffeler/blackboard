import { StrokeScheduler, createTimeline } from "./animation/StrokeScheduler";
import { defaultHersheyTextFontProvider } from "./font/defaultHersheyTextFontProvider";
import { layoutText } from "./layout/layoutText";
import { SeededRandom } from "./random/seededRandom";
import { SvgChalkRenderer } from "./render/SvgChalkRenderer";
import { glyphsToStrokes } from "./strokes/glyphToStrokes";
import type { ChalkWriterOptions, UserChalkWriterOptions } from "./types";

const defaultOptions: ChalkWriterOptions = {
  fontProvider: defaultHersheyTextFontProvider,
  fontSize: 48,
  lineHeight: 1.3,
  letterSpacing: 0,
  wordSpacing: 7,
  strokeWidth: 4,
  color: "#f2f2e8",
  opacityRange: [0.45, 0.78],
  speed: 80,
  jitter: 0.9,
  pressureVariation: 0.28,
  resizeMode: "scale",
  resizeDebounceMs: 120,
  pauses: {
    stroke: [0, 12],
    character: [0, 24],
    word: [100, 220],
    line: [240, 500],
  },
};

export class ChalkWriter {
  private options: ChalkWriterOptions;
  private readonly renderer: SvgChalkRenderer;
  private readonly scheduler = new StrokeScheduler();
  private readonly resizeObserver: ResizeObserver | undefined;
  private resizeTimeoutId = 0;
  private resizePending = false;
  private isWriting = false;
  private lastText: string | undefined;
  private activeOptions: ChalkWriterOptions | undefined;
  private baseViewport: ViewportSize | undefined;

  constructor(private readonly container: HTMLElement, options: UserChalkWriterOptions = {}) {
    this.options = mergeOptions(defaultOptions, options);
    this.renderer = new SvgChalkRenderer(container);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }
  }

  async write(text: string, options: UserChalkWriterOptions = {}): Promise<void> {
    this.cancel();
    this.clear();

    const nextOptions = mergeOptions(this.options, options);
    this.lastText = text;
    this.activeOptions = nextOptions;
    this.baseViewport = measureViewport(this.container);
    this.isWriting = true;

    try {
      const { rendered, strokes } = renderText(this.renderer, text, nextOptions);
      const timeline = createTimeline(strokes, nextOptions, new SeededRandom(nextOptions.seed));
      await this.scheduler.play(rendered, timeline);
    } finally {
      this.isWriting = false;
    }

    if (this.resizePending) {
      this.resizePending = false;
      this.scheduleRelayout();
    }
  }

  clear(): void {
    this.scheduler.cancel();
    this.clearResizeTimeout();
    this.resizePending = false;
    this.lastText = undefined;
    this.activeOptions = undefined;
    this.baseViewport = undefined;
    this.renderer.clear();
  }

  cancel(): void {
    this.scheduler.cancel();
  }

  destroy(): void {
    this.cancel();
    this.clearResizeTimeout();
    this.resizeObserver?.disconnect();
    this.renderer.destroy();
  }

  setOptions(options: UserChalkWriterOptions): void {
    this.options = mergeOptions(this.options, options);
  }

  private handleResize(): void {
    if (this.activeOptions?.resizeMode !== "relayout" || !this.lastText || !this.baseViewport) {
      return;
    }

    if (this.isWriting) {
      this.resizePending = true;
      return;
    }

    this.scheduleRelayout();
  }

  private scheduleRelayout(): void {
    if (this.activeOptions?.resizeMode !== "relayout" || !this.lastText || !this.baseViewport) {
      return;
    }

    this.clearResizeTimeout();
    this.resizeTimeoutId = window.setTimeout(() => {
      this.resizeTimeoutId = 0;
      this.relayout();
    }, this.activeOptions.resizeDebounceMs);
  }

  private relayout(): void {
    if (!this.activeOptions || !this.lastText || !this.baseViewport) {
      return;
    }

    const scale = getRelayoutScale(this.baseViewport, measureViewport(this.container));
    const relayoutOptions = scaleOptions(this.activeOptions, scale);
    const { rendered } = renderText(this.renderer, this.lastText, relayoutOptions);
    revealRendered(rendered);
  }

  private clearResizeTimeout(): void {
    if (this.resizeTimeoutId) {
      clearTimeout(this.resizeTimeoutId);
      this.resizeTimeoutId = 0;
    }
  }
}

export function mergeOptions(
  base: ChalkWriterOptions,
  override: UserChalkWriterOptions,
): ChalkWriterOptions {
  return {
    ...base,
    ...override,
    pauses: {
      ...base.pauses,
      ...override.pauses,
    },
    fontProvider: override.fontProvider ?? base.fontProvider,
  };
}

type ViewportSize = {
  width: number;
  height: number;
};

function renderText(
  renderer: SvgChalkRenderer,
  text: string,
  options: ChalkWriterOptions,
) {
  const renderRandom = new SeededRandom(options.seed);
  const layout = layoutText(text, options);
  const strokes = glyphsToStrokes(layout);
  return {
    rendered: renderer.render(strokes, options, renderRandom),
    strokes,
  };
}

function revealRendered(rendered: ReturnType<typeof renderText>["rendered"]): void {
  for (const renderedStroke of rendered) {
    for (const element of renderedStroke.elements) {
      element.setAttribute("stroke-dashoffset", "0");
      element.style.strokeDashoffset = "0";
    }
  }
}

function measureViewport(element: HTMLElement): ViewportSize {
  const box = element.getBoundingClientRect();
  return {
    width: getPositiveSize(box.width, 800),
    height: getPositiveSize(box.height, 400),
  };
}

function getRelayoutScale(base: ViewportSize, current: ViewportSize): number {
  return Math.max(0.1, Math.min(current.width / base.width, current.height / base.height));
}

function scaleOptions(options: ChalkWriterOptions, scale: number): ChalkWriterOptions {
  return {
    ...options,
    fontSize: options.fontSize * scale,
    letterSpacing: options.letterSpacing * scale,
    wordSpacing: options.wordSpacing * scale,
    strokeWidth: options.strokeWidth * scale,
    jitter: options.jitter * scale,
  };
}

function getPositiveSize(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}
