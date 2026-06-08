# Chalk Writer

A small TypeScript browser library prototype that writes text stroke by stroke like chalk on a blackboard.

## Status

This is an MVP implementation. It uses an SVG renderer and a small bundled Hershey-style demo font. The font provider is replaceable, so a full Hershey dataset can be added later without changing the public API.

## Install

```sh
npm install
```

## Usage

```ts
import { ChalkWriter } from "chalk-writer";

const element = document.querySelector("#board") as HTMLElement;

const writer = new ChalkWriter(element, {
  fontSize: 48,
  lineHeight: 1.3,
  strokeWidth: 3,
  color: "#f2f2e8",
  speed: 80,
  jitter: 0.6,
  seed: 1234,
});

await writer.write("Hello world\nwritten in chalk.");
writer.clear();
```

## Scripts

```sh
npm run build
npm test
npm run demo
```

`npm run demo` starts a Vite dev server for the plain HTML demo.

## MVP Limitations

- The bundled font is a compact demo stroke font, not a full Hershey dataset.
- Lowercase letters currently reuse uppercase glyph shapes.
- The renderer is SVG-only.
- Text layout supports explicit line breaks, but not automatic word wrapping or complex text shaping.
- Chalk texture is intentionally lightweight and uses jitter, opacity variation, pressure variation, and a small SVG displacement filter.
