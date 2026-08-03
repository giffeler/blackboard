export { ChalkWriter, mergeOptions } from "./ChalkWriter.js";
export {
  HersheyFontProvider,
  normalizeHersheyFontData,
  parseJhfGlyph,
} from "./font/HersheyFontProvider.js";
export type { HersheyFontInput, HersheyGlyphInput } from "./font/HersheyFontProvider.js";
export {
  createHersheyTextFontData,
  HersheyTextFontProvider,
  parseHersheyTextPath,
} from "./font/HersheyTextFontProvider.js";
export type {
  HersheyTextFontRecord,
  HersheyTextGlyphRecord,
} from "./font/HersheyTextFontProvider.js";
export { defaultHersheyTextFontProvider } from "./font/defaultHersheyTextFontProvider.js";
export { hersheyScriptSimplexData } from "./font/hersheyScriptSimplexData.js";
export { StrokeFontProvider } from "./font/StrokeFontProvider.js";
export { demoFontData, demoFontProvider } from "./font/demoFont.js";
export { layoutText, layoutToStrokes } from "./layout/layoutText.js";
export { SeededRandom } from "./random/seededRandom.js";
export { createTimeline, StrokeScheduler } from "./animation/StrokeScheduler.js";
export { glyphsToStrokes } from "./strokes/glyphToStrokes.js";
export type {
  ChalkWriterOptions,
  FontMetrics,
  FontProvider,
  Glyph,
  LayoutGlyph,
  PauseOptions,
  Point,
  PositionedStroke,
  RenderedStroke,
  ResizeMode,
  Stroke,
  StrokeFontData,
  TimelineEntry,
  UserChalkWriterOptions,
  WriteResult,
} from "./types.js";
