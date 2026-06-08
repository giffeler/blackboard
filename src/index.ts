export { ChalkWriter, mergeOptions } from "./ChalkWriter";
export { StrokeFontProvider } from "./font/StrokeFontProvider";
export type { FontProvider } from "./font/StrokeFontProvider";
export { demoFontData, demoFontProvider } from "./font/demoFont";
export { layoutText, layoutToStrokes } from "./layout/layoutText";
export { SeededRandom } from "./random/seededRandom";
export { createTimeline, StrokeScheduler } from "./animation/StrokeScheduler";
export type {
  ChalkWriterOptions,
  FontMetrics,
  Glyph,
  LayoutGlyph,
  PauseOptions,
  Point,
  PositionedStroke,
  RenderedStroke,
  Stroke,
  StrokeFontData,
  TimelineEntry,
  UserChalkWriterOptions,
} from "./types";
