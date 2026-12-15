# Home 3D preview

This component reads level 1 from `shared/levels.ts`; it does not modify game state.
`Home3D.tsx` contains the lightweight frame and SVG fallback. The WebGL scene is
loaded with `React.lazy` when the frame is near the viewport and the browser is idle.

## Install

After the application's normal setup, install this directory's locked dependencies:

```sh
npm ci --prefix client/src/components/home3d
npm run dev
```

The manifest and lockfile live here to keep all new files inside `home3d` and avoid
editing the existing application manifests. `.npmrc` prevents npm from installing
a second React runtime through peer dependencies; React and React DOM resolve from
the existing client installation. React 18 types are pinned to match the host app.
Run the additional install command on a fresh checkout and in CI before building.
The existing Tailwind source glob also scans this nested dependency directory and
may print a build-time performance warning; no Tailwind configuration was changed.

## Rendering budget

- Walls, coins and gems each use one instanced mesh. Rounded walls share geometry
  with vertex-colored lighter tops.
- Orthographic camera at 55 degrees, with a slow, bounded orbit.
- One directional shadow map at 1024 square, using soft PCF shadows.
- Device pixel ratio capped at 1.5; no multisampling or normal-buffer pass.
- Half-resolution bloom extraction, with only pickups above the HDR threshold.
- Animation mutates refs and instance matrices instead of setting React state.
- Rendering stops when paused, outside the viewport, in a hidden tab, or when
  reduced motion is requested. Reduced motion retains a static 3D scene.
- An SVG of the same level remains available while loading or without WebGL2.

## Validation

```sh
npm run typecheck
npm run build --prefix client
```

Browser checks on Intel UHD Graphics through Chromium/ANGLE Direct3D11 at the
1.5 pixel-ratio cap measured 60.0 rendered FPS, 30 draw calls per frame and 16.9 ms
95th-percentile frame intervals over a 35-second production-build sample (a full
chase loop). This is a local measurement,
not a guarantee for every integrated GPU or driver. Desktop and mobile checks
reported no browser console warnings or errors; pause and reduced motion stopped
draw calls, and the mobile page had no horizontal overflow. Offscreen rendering
also stopped, animation resumed after pause, and navigating away and back remounted
the preview successfully. All 80 route steps were verified as adjacent open tiles,
including the loop seam. Blocking the lazy chunk left the username form usable;
disabling WebGL2 retained the SVG fallback.
