import { StrokeScheduler, createTimeline } from "./animation/StrokeScheduler";
import { defaultHersheyTextFontProvider } from "./font/defaultHersheyTextFontProvider";
import { layoutText } from "./layout/layoutText";
import { SeededRandom } from "./random/seededRandom";
import { SvgChalkRenderer } from "./render/SvgChalkRenderer";
import { addConnectorStrokes } from "./strokes/connectGlyphs";
import { glyphsToStrokes } from "./strokes/glyphToStrokes";
import type { ChalkWriterOptions, UserChalkWriterOptions } from "./types";

const defaultOptions: ChalkWriterOptions = {
  fontProvider: defaultHersheyTextFontProvider,
  fontSize: 48,
  lineHeight: 1.3,
  letterSpacing: 4,
  wordSpacing: 14,
  strokeWidth: 4,
  color: "#f2f2e8",
  opacityRange: [0.45, 0.78],
  speed: 80,
  jitter: 0.9,
  pressureVariation: 0.28,
  pauses: {
    stroke: [8, 35],
    character: [20, 75],
    word: [120, 260],
    line: [280, 560],
  },
};

export class ChalkWriter {
  private options: ChalkWriterOptions;
  private readonly renderer: SvgChalkRenderer;
  private readonly scheduler = new StrokeScheduler();

  constructor(container: HTMLElement, options: UserChalkWriterOptions = {}) {
    this.options = mergeOptions(defaultOptions, options);
    this.renderer = new SvgChalkRenderer(container);
  }

  write(text: string, options: UserChalkWriterOptions = {}): Promise<void> {
    this.cancel();
    this.clear();

    const nextOptions = mergeOptions(this.options, options);
    const renderRandom = new SeededRandom(nextOptions.seed);
    const timingRandom = new SeededRandom(nextOptions.seed);
    const layout = layoutText(text, nextOptions);
    const strokes = addConnectorStrokes(glyphsToStrokes(layout));
    const rendered = this.renderer.render(strokes, nextOptions, renderRandom);
    const timeline = createTimeline(strokes, nextOptions, timingRandom);

    return this.scheduler.play(rendered, timeline);
  }

  clear(): void {
    this.scheduler.cancel();
    this.renderer.clear();
  }

  cancel(): void {
    this.scheduler.cancel();
  }

  destroy(): void {
    this.cancel();
    this.renderer.destroy();
  }

  setOptions(options: UserChalkWriterOptions): void {
    this.options = mergeOptions(this.options, options);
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
