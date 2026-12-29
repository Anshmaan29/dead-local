# DEAD LOCAL visual assets

| Asset | Source and rights | Processing |
| --- | --- | --- |
| `public/models/commuter-head.glb` | MakeHuman Team base geometry. Data Collection AB, Joel Palmius, and Jonas Hauquier. [Source mesh at a8bc2d5](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj) and [CC0 1.0 declaration](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md). CC0 allows modification, redistribution and commercial use. | Head-only indexed mesh, vertex clustering, area-weighted normals and locally authored vertex colors. Legacy head asset. The live cast now uses the full-body rig below. |
| `public/models/commuter.glb` | Same pinned CC0 MakeHuman mesh, including clothing helpers, eyes and teeth. [Default rig](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/rigs/default.mhskel) and [weights](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/rigs/default_weights.mhw), CC0, Data Collection AB, Joel Palmius and Jonas Hauquier. | Reduced to 18 joints with remapped weights, custom clothing and face colors, eight locally authored animation clips and Draco compression. |
| Costume styling, hair, motion, player hands and fictional weapons | Original project art authored for DEAD LOCAL. | Weighted meshes for clothing, distance-driven foot placement, reused materials and state-driven animation. |
| Carriages, luggage, fittings, track, skyline, signs, wet materials and rain | Original project art authored for DEAD LOCAL. The two project concept images supplied the art direction. [Dadar spelling reference](https://www.dsource.in/sites/default/files/case-study/designing-signage-system-mumbai-suburban-railway/introduction/file/Designing-a-Signage-System-for-Mumbai-Suburban-Railway_Report.pdf#page=7) and [Central Railway route reference](https://rb.indianrailways.gov.in/uploads/directorate/civil_engg/pdf/2022/CR%20CSTM%20Mumbai%20Divn%20Map%202022.pdf#page=1). | Locally drawn Marathi and English sign textures. Batched coach and track meshes, instanced handholds, analytic wet-floor reflections, and contact decals. The skyline is a fictional composite. |
| `public/harbour.jpg` | Original ImageGen artwork for this project. | Distant sky and water backdrop, sampled for the wet roof reflections. The train and moving bridge use real-time geometry. |
| Browser visual benchmarks | [Last Light](https://yclen.github.io/last-light/), [Longwave](https://ghostgmyt.github.io/longwave/), and [Standing Rain](https://rezait00.github.io/agent-demos/prompts/standing-rain/generations/opus-5.6-claude-code-team/standing-rain.html). | Last Light and Standing Rain informed lighting, weather and composition. Longwave reached its startup screen in the test browser. The shipped scene uses independent assets. |

Rebuild the full rig with the three MakeHuman files linked above. The last command rebuilds the legacy head.

```sh
npm ci --prefix tools/arsenal
node tools/arsenal/commuter.mjs base.obj default.mhskel default_weights.mhw
python3 src/graphics/build-head.py /path/to/base.obj public/models/commuter-head.glb
```

Tripo Studio and Higgsfield contributed no shipped assets. Project images stayed local. No paid jobs ran.

## Night Shift

The exterior lighting probe uses [Shanghai Bund](https://polyhaven.com/a/shanghai_bund). The steel surfaces use [Metal Plate](https://polyhaven.com/a/metal_plate) and [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02). Poly Haven publishes these assets under [CC0](https://polyhaven.com/license).

The original procedural arm and weapon rigs in `weaponFallback.js` also serve as editable source for the higher-detail model. Run `npm ci --prefix tools/arsenal` and `node tools/arsenal/build.mjs` from the project root after installing the main dependencies. The exporter bakes joint groups, glove padding, stitching and weapon details into `public/models/arsenal.glb` with Draco geometry and embedded KTX2 normal and packed occlusion, roughness and metalness maps. The normal map describes surface detail shared across steel parts. The game animates the named nodes in code.

The bundled [Google Draco](https://github.com/google/draco) and [Basis Universal](https://github.com/BinomialLLC/basis_universal) WebAssembly decoders and JavaScript wrappers are distributed with Three.js. See [Apache License 2.0](../../public/licenses/decoders.txt).
