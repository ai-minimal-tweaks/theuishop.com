# The UI Shop (theuishop.com)

A library of animated UI components for websites. Preview each one live, change its settings, and
export the code as React, HTML/CSS, Tailwind, JSON or a ZIP. Import components
from Claude Code, Figma Make, React, HTML/CSS or JSON.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (runs scripts/gen-sources.mjs first)
npm run lint && npm run typecheck
```

## Architecture

| Area | Where | Notes |
| --- | --- | --- |
| Universal Component Schema (v1.0) | `src/lib/schema.ts` | Zod-validated definition: metadata, source, props/controls, preview, dependencies, export formats, render mode, original source. |
| Built-in registry | `src/lib/registry/definitions.ts` | 36 components across 8 categories, 31 code-backed, 5 declarative. |
| Trusted implementations | `src/showcase/*.tsx`, `src/lib/registry/implementations.tsx` | Self-contained React components, code-split with `next/dynamic`. `scripts/gen-sources.mjs` snapshots their source so React export ships the exact code that renders. |
| Declarative renderer | `src/lib/declarative/` | Renders JSON trees from fixed primitives; `{{prop}}` bindings, whitelisted styles, https-only assets. |
| Control engine | `src/components/playground/ControlsPanel.tsx`, `ControlField.tsx` | Slider, number, colour, toggle, select, segmented, text, textarea, spacing, typography — generated from the schema. |
| Playground | `src/components/playground/` | Three panels: controls · live preview (viewports, resize, backgrounds, fullscreen, replay) · export. |
| Export engine | `src/lib/export/` | JSON, React, HTML/CSS, Tailwind, ZIP. `availableFormats()` only lists exporters that actually work. |
| Import & conversion | `src/lib/import/`, `src/components/create/ImportWizard.tsx` | 7-step wizard; React prop inference, CSS-variable mapping, Figma Make asset detection, security checks. |
| Sandbox | `src/lib/sandbox/srcdoc.ts`, `src/components/library/SandboxFrame.tsx` | Imported code runs only in `sandbox="allow-scripts"` iframes (opaque origin) with a strict CSP. |
| Local persistence | `src/lib/store.ts` | Bag (to download), saved (hearted), recent, user components and per-component configs in localStorage. |
| The people | `src/components/people` | Eight original characters drawn as vector line art. `rig.ts` holds the poses, `gait.ts` the walk (feet are planted and the body follows), `cast.ts` who they are, `Person.ts` draws one, and `<Troupe>` puts them on any edge. |
| Design-tool hover | `src/components/ui/Inspector.tsx` | Add `data-pick="Name"` to anything to give it the gliding selection frame and real size. |
| Hero ribbon | `src/components/home/Ribbon.tsx` | Pictures flying along a path as the hero scrolls, in plain WebGL. `PATH` holds the route. Its last picture becomes the first card of the next section: `baton.ts` passes it to `Deck.tsx`. |
| Books | `src/lib/books/`, `src/components/book/` | A book is a list of pages in plain data. `paint.ts` prints them, `scene.ts` is the 3D binding and the path a turning page follows, `paper.ts` bends, folds and lights the sheets, `living.ts` moves the pages that are only pictures (each has a `live` score, as in `shortcut-live.ts`), `BookReader.tsx` the controls and `Contents.tsx` the section previews. A page can also be a picture (`image`), as in `shortcut.ts`, whose photographed pages are in `public/books/shortcut/` and belong to Figma. Lives at `/artefacts/book/…`. |
| Page numbers | `src/components/ui/Pager.tsx` | `<Pager>` is previous, number, next for anything with pages; press the number to type one. `<PageNumber>` is the number alone. |
| About page | `src/components/about/` | `Halftone.tsx` prints a portrait in dots that swell into the photo. Portraits are cut-outs in `public/people/`. |
| Home deck | `src/components/home/Deck.tsx` | The cards that travel down the home page. A list of beats says where every card sits at each point of the scroll. |
| Home sections | `src/components/home/` | `HomePage.tsx` loads first; `Downstairs.tsx` and `Basement.tsx` are fetched as the reader gets near them. |
| Search | `src/components/shell/CommandPalette.tsx` | Grows out of the button marked `data-search-trigger` and shrinks back into it. |
| Footer sign | `src/components/shell/Sign.tsx`, `SignLife.tsx`, `radio.ts` | The name at the bottom of each page. GSAP and the music, which the browser generates, load only when it is nearly in view. |

## Brand

- Colours and surfaces are tokens in `src/app/globals.css`. Add `on-ink` to any dark surface and every token inside flips to its readable dark value.
- The logo geometry lives once, in `MARK` (`src/components/shell/Logo.tsx`), and drives the nav mark. `public/icon.svg` is the static favicon.
- Files and browser data from when the site was called Figma Assets still load: see `SourcePlatform` in `src/lib/schema.ts` and `LEGACY_KEY` in `src/lib/store.ts`.

## Typeface

The site asks for **Helvetica Now Display** first. It is a licensed Monotype typeface, so its files are not in this repo. Until they are added, Apple devices show Helvetica Neue and everyone else gets Inter Tight.

Once you have a web licence, put the `.woff2` files in `src/fonts` and declare them at the top of `src/app/globals.css`. Nothing else needs to change:

```css
@font-face {
  font-family: "Helvetica Now Display";
  src: url("../fonts/HelveticaNowDisplay-Medium.woff2") format("woff2");
  font-weight: 500;
  font-display: swap;
}
```

The design uses weights 400, 500 and 700.
