# Dead Local · Night Shift verification

The in-app browser ran `/tests/performance.html?all` on the Mac. Each sample covers eight seconds of movement and scripted combat after three seconds of warmup. The fixture runs the game at a fixed 60 Hz, performs a mesh raycast per shot and supplies scripted hits for repeatable timing. It excludes the menu, HUD, audio and cold start. The last column is the adaptive resolution multiplier on top of the preset pixel limit.

| Scene | CSS viewport | Quality | Mean FPS | p95 frame interval | Mean draw calls | Final scale |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Roof | 1280 × 720 | High | 60.0 | 17.2 ms | 160 | 1.00 |
| Coach | 1280 × 720 | High | 60.0 | 17.1 ms | 273 | 1.00 |
| Roof | 390 × 844 | Low | 60.0 | 17.2 ms | 96 | 1.00 |
| Coach | 390 × 844 | Low | 60.0 | 17.2 ms | 171 | 0.85 |

Chrome DevTools reported failure to create a WebGL context. Chrome GPU diagnostics listed WebGL as disabled and GPU access disabled in settings. Browser settings were left untouched. These are desktop browser measurements. Physical mobile hardware, sustained thermal performance, all chapters at peak load and Chrome frame pacing remain unverified.

All four target probes in `/tests/graphics.html` passed. The weapon status showed Draco / KTX2. The Flash scene showed the muzzle flash and local illumination on the closest attacker. The built game loaded the models, both decoders, the opening cue and the rooftop cue. The Delhi selection and custom call sign appeared in the coach. The intro advanced to playable combat and a second run tested skip and pause at phone dimensions.

All nine audio excerpts decoded with FFmpeg. Automated tests include the full campaign with scripted aim, checkpoint recovery, quick rescue, the opening timeline, movement, supplies, the new hazards, endless progression and the model format. The complete campaign simulation took 266 seconds. Human completion time will vary.
