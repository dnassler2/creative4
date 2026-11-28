# Triangle Collage Generator

A full-viewport generative art web app that creates geometric, paper-cut and risograph-inspired triangle collages on an HTML5 Canvas.

## What It Is

The app generates crisp, grid-aligned compositions of solid-colored triangles over a textured paper background. Every collage is built in normalized `[0..1]` coordinates and rendered on a HiDPI canvas (up to 2× device pixel ratio) with subtle drop shadows and a tileable paper-grain overlay.

Each generated piece combines:
- **7 curated color palettes**: *Bauhaus Primary*, *Risograph Coral*, *Mid-Century Ochre*, *Constructivist*, *Cobalt & Vermilion*, *Nordic Studio*, and *Forest & Clay*.
- **4 grid styles** on a randomized 5–9 × 4–7 grid:
  - `classicQuilt` — grid-aligned right triangles with occasional multi-cell blocks and split-cell diagonal pairs.
  - `chevronFlow` — alternating directional rhythms across rows and columns.
  - `quarterGrid` — cells subdivided into 2–4 quarter triangles meeting at the cell center.
  - `boldBlocks` — larger `2×2`, `2×1`, and `1×2` spanning triangles mixed with single-cell triangles.

## How It Behaves

- **Auto mode on by default**: When the page loads, Auto mode is active. The app displays a collage, smoothly zooms into 0–3 random grid cells in sequence, and then generates a fresh composition (occasionally varying the border width) on a meditative cadence.
- **Auto-hiding HUD & cursor**: After **2 seconds** without mouse movement, the floating control bar and the mouse cursor automatically disappear for an unobstructed view. Moving the mouse brings both back (unless you manually hid the HUD with `H`).
- **Interactive collage**: You can click and drag any triangle on the canvas to lift it above its neighbors and reposition it; on release, it snaps cleanly to the nearest grid cell within the border bounds.
- **Responsive**: Resizing the window re-renders the current artwork crisply at the new dimensions.

## Controls

You can control the app using the floating HUD toolbar in the bottom-right corner or with keyboard shortcuts:

| Control / Button | Shortcut | Action |
| --- | --- | --- |
| **Regenerate** | `R` | Generate a new collage and reset zoom |
| **`-`** | `-` or `↓` | Remove a triangle (minimum 1) |
| **`+`** | `+`, `=`, or `↑` | Add a grid-aligned triangle |
| **Border** slider | — | Adjust edge margin (`0%`–`15%`, default `6%`) live |
| **Zoom** | `Z` | Smoothly zoom (`2.1×`–`3.4×`) into a random grid cell |
| **Reset** *(when zoomed)* | `0` or `Esc` | Smoothly reset camera to full view |
| **Auto** | `A` | Toggle Auto mode on or off |
| **Save** | `S` | Download the current view as a PNG image |
| **`H`** | `H` | Manually hide or show the HUD controls and cursor |

## Running Locally

No build tools or dependencies are required. Open `index.html` directly in a modern web browser, or serve the folder with any static HTTP server:

```bash
python3 -m http.server
```
