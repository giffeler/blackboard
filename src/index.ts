export { ChalkWriter, mergeOptions } from "./ChalkWriter";
export { HersheyFontProvider, normalizeHersheyFontData, parseJhfGlyph } from "./font/HersheyFontProvider";
export type { HersheyFontInput, HersheyGlyphInput } from "./font/HersheyFontProvider";
export { createHersheyTextFontData, HersheyTextFontProvider, parseHersheyTextPath } from "./font/HersheyTextFontProvider";
export type { HersheyTextFontRecord, HersheyTextGlyphRecord } from "./font/HersheyTextFontProvider";
export { defaultHersheyTextFontProvider } from "./font/defaultHersheyTextFontProvider";
export { hersheyScriptSimplexData } from "./font/hersheyScriptSimplexData";
export { StrokeFontProvider } from "./font/StrokeFontProvider";
export { demoFontData, demoFontProvider } from "./font/demoFont";
export { layoutText, layoutToStrokes } from "./layout/layoutText";
export { SeededRandom } from "./random/seededRandom";
export { createTimeline, StrokeScheduler } from "./animation/StrokeScheduler";
export { addConnectorStrokes } from "./strokes/connectGlyphs";
export { glyphsToStrokes } from "./strokes/glyphToStrokes";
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
  Stroke,
  StrokeFontData,
  TimelineEntry,
  UserChalkWriterOptions,
} from "./types";
