// W3C standard layout. Axes are normalized after a dead zone for stick drift.
export const stick = (value) =>
  Math.sign(value) * Math.max(0, (Math.abs(value) - 0.17) / 0.83) ** 1.45
export function createController() {
  let previous = [],
    controller
  function poll() {
    let next
    try {
      next = Array.from(navigator.getGamepads?.() || []).find(
        (p) => p?.mapping === 'standard',
      )
    } catch {
      /* Embedded browsers can restrict gamepad access. */
    }
    const disconnected = controller && !next
    controller = next
    const down = next?.buttons.map((b) => b.pressed) || []
    const pressed = down.map((v, i) => v && !previous[i])
    previous = down
    const axes = next?.axes.map(stick) || [0, 0, 0, 0]
    return { connected: !!next, disconnected, pressed, down, axes }
  }
  function shake(event, payload) {
    const motor = controller?.vibrationActuator
    if (!motor?.playEffect) return
    const pulse =
      event === 'shot'
        ? payload === 'shotgun'
          ? [125, 0.55, 0.9]
          : [60, 0.1, 0.42]
        : event === 'hurt'
          ? [205, 0.73, 0.24]
          : event === 'brake'
            ? [440, 0.63, 0.46]
            : null
    if (!pulse) return
    const [duration, strongMagnitude, weakMagnitude] = pulse
    motor
      .playEffect('dual-rumble', { duration, strongMagnitude, weakMagnitude })
      .catch(() => {})
  }
  return { poll, shake }
}
