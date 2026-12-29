# Dead Local · Landscape combat verification

Run `npm test` and `npm run build`, then start the Vite development server and open `/tests/performance.html?all`. This page runs eight scenes in sequence with a fixed 60 Hz simulation and adaptive rendering. Each sample covers eight seconds after three seconds of warmup. Each scripted shot performs a real raycast, then supplies a deterministic hit. The fixture omits menus, touch handling, music and HUD updates.

## Chrome on Apple M4

These are desktop GPU measurements at different viewport sizes. Physical phones, sustained thermals, low-end Android browsers and iOS Safari still need device testing.

| Scene | Viewport | Preset | Mean FPS | p95 frame | Max frame | Draw calls | Resolution scale |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Escape | 1280 × 720 | High | 60.0 | 16.7 ms | 16.8 ms | 216 | 1.00 |
| Escape | 844 × 390 | Low | 60.0 | 16.8 ms | 16.8 ms | 124 | 0.95 |
| Roof | 1280 × 720 | High | 60.0 | 16.7 ms | 16.8 ms | 136 | 1.00 |
| Coach | 1280 × 720 | High | 57.6 | 16.8 ms | 33.4 ms | 233 | 1.00 |
| Roof | 844 × 390 | Low | 60.0 | 16.8 ms | 16.8 ms | 80 | 1.00 |
| Coach | 844 × 390 | Low | 56.8 | 33.3 ms | 33.4 ms | 149 | 0.90 |
| Roof | 390 × 844 | Low | 60.0 | 16.7 ms | 16.8 ms | 80 | 1.00 |
| Coach | 390 × 844 | Low | 57.0 | 33.3 ms | 33.4 ms | 149 | 1.00 |

These samples used headless Chrome with ANGLE Metal. The Escape fixtures move the player forward and shoot while crossing the train. The table was captured before the final touch aim tuning. A subsequent suite run timed out.

## Gameplay checks

The escape tests exercise both jumps, three locks, rear attacks, combo expiry, skeletal animation data, a full simulated run and the 90-second deadline. Graphics probes hit all three locks with actual mesh rays and reached the cab. In a 390 × 844 WebKit touch context, eight rapid fire taps left visual viewport scale at 1 and releasing ADS cleared its pressed state.

The automated tests cover the campaign, checkpoint restore, six endless stops, quick rescue, gun timing, the interactive opening, shell drops, traps, shield counters, emergency braking, runner dodges, the Conductor, train passes and the two optional shortcuts. The scripted full campaign cleared all eight stages in 261 simulation seconds. Human play time varies.

Chrome touch emulation exercised concurrent sprint and drag firing, swipe without firing, release, mirrored controls, ADS, pause and alternate modes. Desktop checks included locked mouse look and holding both mouse buttons to fire while zoomed. The scene probe verified all three fuses, the plate and the compressed weapon loader. A second touch playthrough after aim tuning crossed both gaps and stopped the train in 25 seconds.
