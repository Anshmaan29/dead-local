# Dead Local · Landscape combat verification

Run `npm test` and `npm run build`, then start the Vite development server and open `/tests/performance.html?all`. This page runs six scenes in sequence with a fixed 60 Hz simulation and adaptive rendering. Each sample covers eight seconds after three seconds of warmup. Each scripted shot performs a real raycast, then supplies a deterministic hit. The fixture omits menus, touch handling, music and HUD updates.

## Chrome on Apple M4

These are desktop GPU measurements at different viewport sizes. Physical phones, sustained thermals, low-end Android browsers and iOS Safari still need device testing.

| Scene | Viewport | Preset | Mean FPS | p95 frame | Max frame | Draw calls | Resolution scale |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Roof | 1280 × 720 | High | 60.0 | 16.7 ms | 16.8 ms | 158 | 1.00 |
| Coach | 1280 × 720 | High | 60.0 | 16.7 ms | 16.8 ms | 291 | 1.00 |
| Roof | 844 × 390 | Low | 60.0 | 16.7 ms | 16.8 ms | 93 | 1.00 |
| Coach | 844 × 390 | Low | 60.0 | 16.8 ms | 16.8 ms | 182 | 1.00 |
| Roof | 390 × 844 | Low | 60.0 | 16.7 ms | 16.8 ms | 93 | 1.00 |
| Coach | 390 × 844 | Low | 60.0 | 16.7 ms | 16.8 ms | 180 | 0.95 |

The table shows the isolated rerun in a temporary headless Chrome profile with ANGLE Metal enabled. An earlier run with concurrent build and test work averaged 54.6 FPS on the desktop roof and 35.9 FPS inside the desktop coach. Its phone viewports averaged 60 FPS. The desktop stalls did not recur during the isolated run. The cause remains unconfirmed.

## Gameplay checks

The automated tests cover the campaign, checkpoint restore, six endless stops, quick rescue, gun timing, the interactive opening, shell drops, traps, shield counters, emergency braking, runner dodges, the Conductor, train passes and the two optional shortcuts. The scripted full campaign cleared all eight stages in 261 simulation seconds. Human play time varies.

Chrome touch emulation exercised concurrent sprint and drag firing, swipe without firing, release, mirrored controls, ADS, pause and alternate modes. Desktop checks included locked mouse look and holding both mouse buttons to fire while zoomed. The scene probe verified all three fuses, the plate and the compressed weapon loader.
