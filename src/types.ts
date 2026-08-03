export type Point = {
  x: number;
  y: number;
};

export type Stroke = {
  points: Point[];
};

export type Glyph = {
  char: string;
  advanceWidth: number;
  strokes: Stroke[];
};

export type FontMetrics = {
  unitsPerEm: number;
  ascender: number;
  descender: number;
};

export type StrokeFontData = {
  metrics: FontMetrics;
  glyphs: Record<string, Omit<Glyph, "char">>;
};

export interface FontProvider {
  getGlyph(char: string): Glyph | undefined;
  getMetrics(): FontMetrics;
}

export type PauseOptions = {
  stroke: [number, number];
  character: [number, number];
  word: [number, number];
  line: [number, number];
};

export type ResizeMode = "scale" | "relayout";
export type WriteResult = "completed" | "cancelled";

export type ChalkWriterOptions = {
  fontProvider: FontProvider;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  strokeWidth: number;
  color: string;
  opacityRange: [number, number];
  speed: number;
  jitter: number;
  pressureVariation: number;
  pauses: PauseOptions;
  resizeMode: ResizeMode;
  resizeDebounceMs: number;
  seed?: number;
};

export type UserChalkWriterOptions = Partial<
  Omit<ChalkWriterOptions, "pauses" | "fontProvider">
> & {
  fontProvider?: FontProvider;
  pauses?: Partial<PauseOptions>;
};

export type LayoutGlyph = {
  char: string;
  glyph: Glyph;
  x: number;
  y: number;
  scale: number;
  lineIndex: number;
  charIndex: number;
  isWordBreak: boolean;
  isLineEnd: boolean;
};

export type PositionedStroke = {
  id: number;
  char: string;
  lineIndex: number;
  charIndex: number;
  strokeIndex: number;
  kind: "glyph" | "connector";
  points: Point[];
  subStrokes?: Point[][];
};

export type RenderedStroke = {
  stroke: PositionedStroke;
  element: SVGPathElement;
  elements: SVGPathElement[];
  length: number;
  drawLength?: number;
};

export type TimelineEntry = {
  stroke: PositionedStroke;
  duration: number;
  pauseAfter: number;
};
