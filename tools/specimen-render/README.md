# Specimen render (hero posters)

`scene.html` is the reference three.js scene for the hero specimen. It contains:
- a resin block (`MeshPhysicalMaterial`, transmission + attenuation);
- a procedural ashwagandha root;
- bubbles and dust;
- the lime scanner band;
- a lab-table ground with a grid and contour lines that refract through the resin.

Its renders are the landing hero's LCP posters (light + dark), and they're the look the live R3F hero (P87–P88) must match.

Render (needs Node + a Chromium with WebGL; SwiftShader works):
```
cd tools/specimen-render
npm i three@0.170.0
python -m http.server 8765        # then open http://localhost:8765/scene.html?theme=light&v=hero
# or headless: python shoot.py    (Playwright; writes hero-light.png, hero-dark.png, plain-*.png)
```
Query params: `theme=light|dark`, `v=hero|plain` (scanner band on/off), `cam=hero|top|side`, `rot` (y rotation), `seed` (root shape), `w`, `h`.
`window.__anchors` exposes the screen positions of the root tip, the scanner band top and the block corner, for placing DOM readouts and leader lines.
