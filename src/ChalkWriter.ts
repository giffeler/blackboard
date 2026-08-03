import { StrokeScheduler, createTimeline } from "./animation/StrokeScheduler.js";
import { layoutText } from "./layout/layoutText.js";
import { SeededRandom } from "./random/seededRandom.js";
import { SvgChalkRenderer } from "./render/SvgChalkRenderer.js";
import { glyphsToStrokes } from "./strokes/glyphToStrokes.js";
import type {
  ChalkWriterOptions,
  FontProvider,
  PauseOptions,
  UserChalkWriterOptions,
  WriteResult,
} from "./types.js";

const unresolvedDefaultFontProvider: FontProvider = {
  getGlyph() {
    throw new Error("The default font must be resolved before layout.");
  },
  getMetrics() {
    throw new Error("The default font must be resolved before layout.");
  },
};
let defaultFontProviderPromise: Promise<FontProvider> | undefined;

const defaultOptions: ChalkWriterOptions = {
  fontProvider: unresolvedDefaultFontProvider,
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
  respectReducedMotion: true,
  pauses: {
    stroke: [0, 12],
    character: [0, 0],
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
  private writeGeneration = 0;
  private destroyed = false;

  constructor(
    private readonly container: HTMLElement,
    options: UserChalkWriterOptions = {},
  ) {
    this.options = mergeOptions(defaultOptions, options);
    this.renderer = new SvgChalkRenderer(container);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }
  }

  async write(text: string, options: UserChalkWriterOptions = {}): Promise<WriteResult> {
    this.assertNotDestroyed();
    this.clear();

    const generation = this.writeGeneration;
    const mergedOptions = mergeOptions(this.options, options);
    const nextOptions =
      mergedOptions.fontProvider === unresolvedDefaultFontProvider
        ? await withDefaultFontProvider(mergedOptions)
        : mergedOptions;

    if (generation !== this.writeGeneration) {
      return "cancelled";
    }

    this.lastText = text;
    this.activeOptions = nextOptions;
    this.baseViewport = measureViewport(this.container);
    this.isWriting = true;

    try {
      const { rendered, strokes } = renderText(this.renderer, text, nextOptions);

      if (prefersReducedMotion(nextOptions)) {
        revealRendered(rendered);
        return "completed";
      }

      const timeline = createTimeline(
        strokes,
        nextOptions,
        new SeededRandom(nextOptions.seed),
        rendered,
      );
      return await this.scheduler.play(rendered, timeline);
    } finally {
      if (generation === this.writeGeneration) {
        this.isWriting = false;
        if (this.resizePending) {
          this.resizePending = false;
          this.scheduleRelayout();
        }
      }
    }
  }

  clear(): void {
    if (this.destroyed) {
      return;
    }

    this.writeGeneration += 1;
    this.scheduler.cancel();
    this.clearResizeTimeout();
    this.resizePending = false;
    this.isWriting = false;
    this.lastText = undefined;
    this.activeOptions = undefined;
    this.baseViewport = undefined;
    this.renderer.clear();
  }

  cancel(): void {
    if (this.destroyed) {
      return;
    }

    this.writeGeneration += 1;
    this.scheduler.cancel();
    this.isWriting = false;

    if (this.resizePending) {
      this.resizePending = false;
      this.scheduleRelayout();
    }
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.clear();
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.renderer.destroy();
  }

  setOptions(options: UserChalkWriterOptions): void {
    this.assertNotDestroyed();
    this.options = mergeOptions(this.options, options);
  }

  private assertNotDestroyed(): void {
    if (this.destroyed) {
      throw new Error("Cannot use a ChalkWriter after destroy().");
    }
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

async function withDefaultFontProvider(options: ChalkWriterOptions): Promise<ChalkWriterOptions> {
  defaultFontProviderPromise ??= import("./font/defaultHersheyTextFontProvider.js").then(
    ({ defaultHersheyTextFontProvider }) => defaultHersheyTextFontProvider,
  );

  return {
    ...options,
    fontProvider: await defaultFontProviderPromise,
  };
}

export function mergeOptions(
  base: ChalkWriterOptions,
  override: UserChalkWriterOptions,
): ChalkWriterOptions {
  const options: ChalkWriterOptions = {
    ...base,
    ...override,
    opacityRange: cloneRange(override.opacityRange ?? base.opacityRange),
    pauses: {
      stroke: cloneRange(override.pauses?.stroke ?? base.pauses.stroke),
      character: cloneRange(override.pauses?.character ?? base.pauses.character),
      word: cloneRange(override.pauses?.word ?? base.pauses.word),
      line: cloneRange(override.pauses?.line ?? base.pauses.line),
    },
    fontProvider: override.fontProvider ?? base.fontProvider,
  };

  validateOptions(options);
  return options;
}

type ViewportSize = {
  width: number;
  height: number;
};

function renderText(renderer: SvgChalkRenderer, text: string, options: ChalkWriterOptions) {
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
    const drawLength = renderedStroke.drawLength ?? renderedStroke.length;
    renderedStroke.element.setAttribute(
      "stroke-dashoffset",
      String(renderedStroke.length - drawLength),
    );
  }
}

function prefersReducedMotion(options: ChalkWriterOptions): boolean {
  if (
    !options.respectReducedMotion ||
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }

  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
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

function cloneRange(range: [number, number]): [number, number] {
  return [range[0], range[1]];
}

function validateOptions(options: ChalkWriterOptions): void {
  assertPositive("fontSize", options.fontSize);
  assertPositive("lineHeight", options.lineHeight);
  assertFinite("letterSpacing", options.letterSpacing);
  assertFinite("wordSpacing", options.wordSpacing);
  assertPositive("strokeWidth", options.strokeWidth);
  assertPositive("speed", options.speed);
  assertNonNegative("jitter", options.jitter);
  assertRangeValue("pressureVariation", options.pressureVariation, 0, 1);
  assertNonNegative("resizeDebounceMs", options.resizeDebounceMs);
  validateRange("opacityRange", options.opacityRange, 0, 1);
  validatePauseRanges(options.pauses);

  if (typeof options.color !== "string" || options.color.trim() === "") {
    throw new TypeError("color must be a non-empty string.");
  }

  if (options.resizeMode !== "scale" && options.resizeMode !== "relayout") {
    throw new TypeError('resizeMode must be either "scale" or "relayout".');
  }

  if (typeof options.respectReducedMotion !== "boolean") {
    throw new TypeError("respectReducedMotion must be a boolean.");
  }

  if (
    !options.fontProvider ||
    typeof options.fontProvider.getGlyph !== "function" ||
    typeof options.fontProvider.getMetrics !== "function"
  ) {
    throw new TypeError("fontProvider must implement getGlyph() and getMetrics().");
  }

  if (options.seed !== undefined) {
    assertFinite("seed", options.seed);
  }
}

function validatePauseRanges(pauses: PauseOptions): void {
  validateRange("pauses.stroke", pauses.stroke, 0);
  validateRange("pauses.character", pauses.character, 0);
  validateRange("pauses.word", pauses.word, 0);
  validateRange("pauses.line", pauses.line, 0);
}

function validateRange(
  name: string,
  range: [number, number],
  minimum: number,
  maximum?: number,
): void {
  if (!Array.isArray(range) || range.length !== 2) {
    throw new TypeError(`${name} must contain exactly two numbers.`);
  }

  assertRangeValue(`${name}[0]`, range[0], minimum, maximum);
  assertRangeValue(`${name}[1]`, range[1], minimum, maximum);

  if (range[0] > range[1]) {
    throw new RangeError(`${name}[0] must not be greater than ${name}[1].`);
  }
}

function assertPositive(name: string, value: number): void {
  assertFinite(name, value);
  if (value <= 0) {
    throw new RangeError(`${name} must be greater than 0.`);
  }
}

function assertNonNegative(name: string, value: number): void {
  assertRangeValue(name, value, 0);
}

function assertFinite(name: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
}

function assertRangeValue(name: string, value: number, minimum: number, maximum?: number): void {
  assertFinite(name, value);

  if (value < minimum || (maximum !== undefined && value > maximum)) {
    const upperBound = maximum === undefined ? "" : ` and at most ${maximum}`;
    throw new RangeError(`${name} must be at least ${minimum}${upperBound}.`);
  }
}
