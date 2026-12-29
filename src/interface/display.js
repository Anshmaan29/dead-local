// iPhone Safari can decline document fullscreen and screen.lock(). In portrait
// rotate the entire playfield and map all pointers to the same coordinate space.
export const touch = matchMedia('(pointer:coarse)')
const stage = document.getElementById('playfield')
export function landscape() {
  const rotate = touch.matches && innerWidth < innerHeight
  stage.classList.toggle('sideways', rotate)
}
export function point(x, y) {
  return stage.classList.contains('sideways')
    ? { x: y, y: innerWidth - x }
    : { x, y }
}
export async function fullscreen() {
  if (!touch.matches) return
  const root = document.documentElement
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      const request = root.requestFullscreen || root.webkitRequestFullscreen
      if (request) await request.call(root)
    }
  } catch {}
  try {
    await window.screen.orientation?.lock?.('landscape')
  } catch {}
  landscape()
}
landscape()
addEventListener('resize', landscape)
document.addEventListener('fullscreenchange', landscape)
document.addEventListener('webkitfullscreenchange', landscape)

// Block Safari's native tap zoom and magnification only on the active game.
// Menu scrolling, form focus and pinch zoom outside play are left alone.
for (const type of [
  'touchstart',
  'touchmove',
  'touchend',
  'gesturestart',
  'gesturechange',
  'gestureend',
  'dblclick',
]) {
  stage.addEventListener(
    type,
    (e) => {
      if (!stage.classList.contains('playing')) return
      if (
        e.target.closest('canvas,#fire,#pad,#ads') ||
        type.startsWith('gesture') ||
        type === 'dblclick'
      ) {
        if (e.cancelable) e.preventDefault()
      }
    },
    { passive: false },
  )
}
