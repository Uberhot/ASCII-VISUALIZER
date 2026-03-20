# ASCII-VISUALIZER

ASCII-VISUALIZER is a React + Vite music visualizer with a liquid-glass interface, ASCII-driven scenes, live audio preview, and WebM export.

It lets you load a track, customize the visual style, preview the animation in real time, and render the result to video directly in the browser.

## Features

- 4 visualizer modes: `Glass Bars`, `ASCII Bars`, `Orbit Halo`, and `ASCII Drift`
- 30 built-in backgrounds, including liquid-glass scenes and ASCII-style scenes
- Startup splash with animated ASCII eye and logo
- Black glass UI with live gradient recoloring
- Track metadata controls for artist and song name
- HUD visibility toggles for progress, mode/scene, name/artist, and track bar
- Immersive mode that hides all UI except the visualizer
- Timeline scrubbing and live preview playback
- WebM export with canvas video plus audio
- Optional custom image upload for image-based scenes

## Stack

- React 19
- Vite 7
- HTML5 Canvas
- Web Audio API
- MediaRecorder API

## Getting Started

### Install

```bash
npm install
```

### Start the dev server

```bash
npm run dev
```

### Build for production

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

### Lint

```bash
npm run lint
```

## How to Use

1. Start the app with `npm run dev`.
2. Upload an audio file in the `Track` section.
3. Set the artist and song title if needed.
4. Choose a visualizer mode and background scene.
5. Adjust FPS, export resolution, ASCII density, and UI gradient.
6. Use `Preview` to watch the scene live.
7. Use `Render` to record a WebM export.
8. Click `Download WebM` when rendering finishes.

## Main Controls

- `Hide All UI`: switches to visualizer-only mode
- `Hide Track Bar`: hides the track progress rail inside the canvas
- `Hide Mode Window`: hides the mode/scene HUD panel
- `Hide Progress Window`: hides the render/progress HUD panel
- `Hide Name Window`: hides the track and artist HUD panel
- `UI Gradient`: recolors the app chrome and HUD glass

## Project Structure

```text
src/
  App.jsx                Main app UI, audio flow, render/export controls
  App.css                Liquid-glass styling, intro splash, UI animations
  renderEngine.js        Canvas renderer, visualizer modes, HUD drawing, scenes
  imageBackground.js     Image-based background helper
  maxresBackground.js    MaxRes-style background helper
  sphereBackground.js    Sphere background helper
  pvzBackground.js       PVZ scene helper
  pvzSunflowerBackground.js
  infinityFractalsBackground.js
```

## Notes

- WebM export depends on browser support for `MediaRecorder` and `canvas.captureStream()`.
- If export is unavailable in the current browser, live preview still works.
- Some scenes allow image upload to replace the default background art.

## Scripts

- `npm run dev` - run the Vite development server
- `npm run build` - create a production build
- `npm run preview` - preview the production build locally
- `npm run lint` - run ESLint
