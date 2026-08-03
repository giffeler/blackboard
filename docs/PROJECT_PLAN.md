# Chalk Writer Project Plan

## 1. Project Summary

Build a reusable browser-side TypeScript library that animates text as if it is being written by hand with chalk on a blackboard. The library will render text from single-line stroke font data, preferably Hershey-style fonts, and animate individual strokes sequentially with natural timing variation, jitter, opacity variation, and subtle chalk texture.

The first version should be SVG-first, framework-independent, and small enough for a solo developer to build incrementally. Canvas rendering and richer chalk effects can be added later after the core layout, font, and timing model is stable.

## 2. Goals And Non-Goals

### Goals

- Provide a TypeScript library usable from plain browser JavaScript.
- Use Hershey-style single-line stroke fonts for the MVP.
- Keep the font source replaceable through a font provider abstraction.
- Convert text into ordered glyph strokes and animate them sequentially.
- Simulate human writing with variable speed, pauses, jitter, imperfect pressure, uneven opacity, and word/line delays.
- Support multiline text.
- Support configurable font size, line height, stroke width, color, speed, jitter, and pause ranges.
- Provide a small public API:

```ts
const writer = new ChalkWriter(element, options);
await writer.write("Hello world");
writer.clear();
```

- Avoid framework dependencies while keeping the API easy to wrap for React, Vue, and Svelte.
- Include a plain HTML demo page.
- Include deterministic tests for layout, glyph conversion, scheduling, and seeded jitter.

### Non-Goals

- No server-side rendering requirement for the animation itself.
- No complex text shaping, ligatures, RTL scripts, or full typography engine in the MVP.
- No rich text spans or mixed styles in the MVP.
- No Canvas renderer in the first prototype unless SVG proves insufficient.
- No framework-specific package in the MVP.
- No heavy rendering, animation, or physics dependencies.
- No full font conversion pipeline in the MVP.

## 3. Proposed Architecture

The library should be split into small modules with narrow responsibilities.

### Text Layout Module

Responsible for converting input text into positioned glyph placements.

- Splits text by lines using `\n`.
- Places glyphs based on font metrics, font size, line height, letter spacing, and word spacing.
- Handles missing glyphs with a fallback policy.
- Produces layout output that is independent of SVG or Canvas.

### Font/Glyph Provider Abstraction

Responsible for providing normalized glyph data.

```ts
interface FontProvider {
  getGlyph(char: string): Glyph | undefined;
  getMetrics(): FontMetrics;
}
```

The MVP can include a `HersheyFontProvider` that adapts HersheyTextJS-style JSON or equivalent Hershey font data into the internal glyph model.

### Glyph-To-Stroke Conversion

Responsible for turning positioned glyphs into renderable positioned strokes.

- Scales font-space points to CSS/SVG units.
- Applies glyph position offsets.
- Preserves stroke order from the source glyph.
- Optionally splits long strokes into smaller segments later for more organic animation.

### Stroke Scheduler / Animation Timeline

Responsible for deciding when and how each stroke animates.

- Schedules strokes sequentially.
- Computes duration from stroke length and configured speed.
- Adds per-stroke, per-character, per-word, and per-line pauses.
- Applies seeded randomness for deterministic variation.
- Supports cancellation when `clear()`, `cancel()`, or a new `write()` call happens.

### SVG Renderer For MVP

Responsible for rendering and animating strokes in the DOM.

- Creates an SVG element inside the target container.
- Creates one SVG path per stroke or stroke segment.
- Uses `stroke-dasharray` and `stroke-dashoffset` for drawing animation.
- Uses simple chalk styling: round caps, opacity variation, jittered coordinates, subtle gaps, and optional SVG filter noise.
- Provides `clear()` and `destroy()`.

### Optional Canvas Renderer

Canvas can be added after the MVP for richer chalk texture.

- Better texture, dust, pressure, and particle effects.
- Lower DOM cost for long text.
- More complex hit testing and lifecycle than SVG.

### Configuration Model

Configuration should be a single options object with practical defaults. Options should be mergeable per writer and per `write()` call.

### Demo Page

A plain HTML demo should exercise the public API and expose basic controls for text, size, speed, jitter, stroke width, color, and pauses.

## 4. Proposed File/Folder Structure

```txt
chalk-writer/
  package.json
  tsconfig.json
  vite.config.ts
  README.md

  docs/
    PROJECT_PLAN.md

  src/
    index.ts
    ChalkWriter.ts

    core/
      types.ts
      options.ts
      random.ts

    font/
      FontProvider.ts
      HersheyFontProvider.ts
      normalizeGlyph.ts
      fonts/
        hershey-simplex.json

    layout/
      layoutText.ts
      measureGlyph.ts

    strokes/
      glyphToStrokes.ts
      transformStroke.ts
      jitterStroke.ts
      pathData.ts

    animation/
      StrokeScheduler.ts
      timing.ts

    renderers/
      Renderer.ts
      SvgRenderer.ts

  demo/
    index.html
    main.ts
    styles.css

  tests/
    layout.test.ts
    glyphConversion.test.ts
    timing.test.ts
    seededRandom.test.ts
    svgRenderer.test.ts
```

Do not add `CanvasRenderer.ts` until work begins on the Canvas enhancement. Keeping it out of the MVP avoids unused abstractions.

## 5. Public API Design

### Primary API

```ts
import { ChalkWriter, HersheyFontProvider } from "chalk-writer";
import hersheySimplex from "chalk-writer/fonts/hershey-simplex.json";

const writer = new ChalkWriter(element, {
  fontProvider: new HersheyFontProvider(hersheySimplex),
  fontSize: 64,
  lineHeight: 1.25,
  strokeWidth: 3,
  color: "#f4f1df",
  speed: 1,
  jitter: 0.8,
  seed: 1234,
  pauses: {
    stroke: [10, 45],
    character: [20, 80],
    word: [120, 260],
    line: [300, 600],
  },
});

await writer.write("Hello world");
writer.clear();
```

### Class Shape

```ts
class ChalkWriter {
  constructor(container: HTMLElement, options?: ChalkWriterOptions);

  write(text: string, options?: Partial<ChalkWriterOptions>): Promise<WriteResult>;
  clear(): void;
  cancel(): void;
  destroy(): void;
  setOptions(options: Partial<ChalkWriterOptions>): void;
}

type WriteResult = "completed" | "cancelled";
```

Low-level layout conversion uses the single canonical `glyphsToStrokes(layout)` export.
`PositionedStroke` contains glyph-derived coordinates without unused connector fields, and
`RenderedStroke.element` is the single reveal-mask path used by the scheduler.

### Options

```ts
type ChalkWriterOptions = {
  renderer?: "svg";
  fontProvider?: FontProvider;

  fontSize?: number;
  lineHeight?: number;
  letterSpacing?: number;
  wordSpacing?: number;

  strokeWidth?: number;
  color?: string;
  opacityRange?: [number, number];

  speed?: number;
  jitter?: number;
  pressureVariation?: number;

  pauses?: {
    stroke?: [number, number];
    character?: [number, number];
    word?: [number, number];
    line?: [number, number];
  };

  seed?: number;
  respectReducedMotion?: boolean;
  autoResize?: boolean;
};
```

Finite seeds are truncated toward zero and normalized modulo `2^32`; seed `0` remains distinct.

### Font Types

```ts
type Point = {
  x: number;
  y: number;
};

type Stroke = {
  points: Point[];
};

type Glyph = {
  char: string;
  advanceWidth: number;
  strokes: Stroke[];
};

type FontMetrics = {
  unitsPerEm: number;
  ascender: number;
  descender: number;
};
```

## 6. MVP Scope

The MVP should include:

- TypeScript source and ESM build output.
- SVG renderer only.
- One included Hershey-style font or documented sample font.
- Replaceable `FontProvider`.
- Multiline text using `\n`.
- Basic text layout with font size, line height, letter spacing, and word spacing.
- Glyph-to-stroke conversion.
- Sequential stroke animation.
- Configurable speed, jitter, pauses, color, opacity, and stroke width.
- Seeded randomness for repeatable animation.
- Basic chalk effect using:
  - coordinate jitter
  - opacity variation
  - round line caps and joins
  - small stroke gaps or segmented paths
  - optional SVG noise/displacement filter
- `write()`, `clear()`, `cancel()`, `destroy()`, and `setOptions()`.
- Plain HTML demo.
- Unit tests for layout, conversion, timing, and deterministic randomness.

## 7. Later Enhancements

- Canvas renderer for richer texture and lower DOM cost.
- Chalk dust particles that appear during active writing.
- Pressure simulation along each stroke.
- Stroke subdivision based on curvature and length.
- Eraser animation.
- Auto-fit text to container.
- Word wrapping.
- Framework examples or thin adapters for React, Vue, and Svelte.
- More bundled Hershey fonts.
- Accessibility fallback text and ARIA guidance.
- Exported presets such as `subtle`, `classroom`, and `dusty`.
- ~~Reduced-motion mode.~~ Implemented through `respectReducedMotion` with a default of `true`.

## 8. Technical Decisions And Trade-Offs

### SVG-First MVP

SVG is the best MVP renderer because it has native path rendering, simple DOM inspection, easy scaling, and straightforward stroke drawing via dash offsets.

Trade-off: SVG chalk texture may look cleaner than real chalk. The MVP should use simple imperfections first and defer richer brush simulation to Canvas.

### Hershey-Style Stroke Fonts

Single-line fonts map naturally to writing animation because the source data already consists of strokes.

Trade-off: Hershey fonts have limited typographic sophistication. The provider abstraction keeps the door open for other stroke fonts later.

### One Path Per Stroke

Animating each stroke separately makes the result feel closer to handwriting than revealing one combined text outline.

Trade-off: Long text creates many SVG elements. The MVP should target short blackboard phrases and defer large text optimization.

### Seeded Randomness

All natural variation should flow through a seeded random generator.

Trade-off: Slightly more implementation discipline is required, but tests become stable and demos become reproducible.

### Simple Browser APIs

Use SVG, DOM APIs, `requestAnimationFrame`, and TypeScript. Avoid animation frameworks unless a specific need appears.

Trade-off: More local animation code, but fewer dependencies and easier integration into any frontend stack.

### Simple Layout

Support explicit multiline text first.

Trade-off: No automatic wrapping or advanced shaping in the MVP, but the layout code stays small and predictable.

## 9. Risks And Mitigations

| Risk                                      | Mitigation                                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Hershey data formats vary across sources. | Normalize all font data into one internal `Glyph` model.                                           |
| SVG output looks too clean.               | Add jitter, opacity variation, segmented strokes, round caps, and optional SVG filter noise.       |
| Animation feels robotic.                  | Add seeded speed variation, stroke pauses, word pauses, line pauses, and slight path jitter.       |
| Long text creates too many SVG nodes.     | Scope MVP to short phrases; add Canvas renderer or batching later.                                 |
| Layout complexity grows too quickly.      | Start with explicit `\n` multiline layout and defer wrapping/shaping.                              |
| Randomized tests become flaky.            | Require all randomness to use the seeded PRNG.                                                     |
| Missing glyphs break rendering.           | Use a fallback policy: skip, space, or replacement glyph, with a warning hook later.               |
| Perceived performance varies by browser.  | Keep the demo simple, test in current Chromium/WebKit/Firefox, and avoid heavy filters by default. |

## 10. Test Plan

### Unit Tests

Layout:

- Positions glyphs in expected order.
- Handles `\n` as line breaks.
- Applies `fontSize`, `lineHeight`, `letterSpacing`, and `wordSpacing`.
- Handles spaces and missing glyphs.

Glyph conversion:

- Normalizes Hershey-style input into internal glyph data.
- Preserves stroke order.
- Preserves pen-up breaks as separate strokes.
- Scales and offsets points correctly.

Timing:

- Computes stroke durations from stroke length and speed.
- Adds configured stroke, character, word, and line pauses.
- Produces monotonic sequential timeline entries.
- Cancels cleanly.

Seeded jitter:

- Same seed produces the same jitter and timing.
- Different seeds produce different variation.
- Jitter stays within configured bounds.
- Jitter does not mutate original stroke data.

SVG renderer:

- Creates an SVG root in the container.
- Creates expected path elements.
- Applies stroke color, width, caps, joins, and opacity.
- Clears rendered paths.

### Integration Tests

- `write()` resolves when the animation completes.
- `clear()` removes rendered content.
- `cancel()` stops an active animation.
- A second `write()` cancels or replaces the first write predictably.
- Demo smoke test renders text in a browser-like environment.

### Manual Visual Checks

- Strokes animate sequentially.
- Word and line pauses are visible.
- The chalk line is imperfect rather than a clean vector stroke.
- Multiline text has expected spacing.
- Repeated seeded runs look identical.

## 11. Incremental Milestones

### Milestone 1: Types And Font Normalization

- Add core TypeScript types.
- Add `FontProvider` interface.
- Add `HersheyFontProvider`.
- Normalize sample Hershey-style glyph data.
- Test glyph normalization.

### Milestone 2: Layout And Stroke Conversion

- Implement explicit multiline layout.
- Convert positioned glyphs to positioned strokes.
- Add scaling and spacing options.
- Test layout and conversion.

### Milestone 3: Static SVG Rendering

- Implement `SvgRenderer`.
- Render static strokes into an SVG.
- Apply basic chalk styling.
- Implement renderer `clear()` and `destroy()`.

### Milestone 4: Sequential Animation

- Implement stroke scheduler.
- Animate paths with dash offsets.
- Add speed variation and pause ranges.
- Add seeded random timing.
- Add cancellation.

### Milestone 5: Public API

- Implement `ChalkWriter`.
- Wire options, layout, conversion, renderer, and scheduler.
- Support `write()`, `clear()`, `cancel()`, `destroy()`, and `setOptions()`.

### Milestone 6: Demo And Packaging

- Add plain HTML demo.
- Add controls for common options.
- Configure TypeScript build and ESM export.
- Add README quick start.

### Milestone 7: Prototype Hardening

- Fill core unit tests.
- Add integration smoke tests.
- Tune defaults for convincing chalk writing.
- Check behavior in major browsers.

## 12. Acceptance Criteria For The First Working Prototype

The first working prototype is complete when:

- A plain HTML page can instantiate `new ChalkWriter(element, options)`.
- `await writer.write("Hello\nworld")` renders and animates multiline text.
- Text is produced from Hershey-style single-line glyph data through a replaceable provider.
- Strokes animate sequentially instead of revealing one combined blob.
- Font size, line height, stroke width, color, speed, jitter, and pause ranges are configurable.
- The animation visibly includes timing variation, small pauses, coordinate jitter, uneven opacity, and word/line pauses.
- The chalk effect has imperfect edges, subtle gaps, and a non-uniform appearance.
- `writer.clear()` removes rendered text.
- `writer.cancel()` stops an in-progress write without leaving broken animation state.
- Tests cover layout, glyph normalization/conversion, timing, and deterministic seeded jitter.
- The library builds from TypeScript and exports an ESM entry point.
- The prototype has no framework dependency and uses simple browser APIs.
