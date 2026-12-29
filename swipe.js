// Resolve the dominant axis early so a player can dodge before lifting a finger.
// Wait a little longer on a diagonal to avoid acting on the first few pixels.
export function swipeDirection(dx, dy, threshold, finished = false) {
  const x = Math.abs(dx)
  const y = Math.abs(dy)
  const distance = Math.max(x, y)
  if (distance < threshold) return null
  if (!finished && distance < 2 * threshold && distance < 1.2 * Math.min(x, y)) return null
  if (x > y) return dx < 0 ? 'left' : 'right'
  return dy < 0 ? 'jump' : 'crouch'
}

export function bindSwipes(surface, running, act) {
  let start
  function reset() {
    start = null
  }
  function cancel(event) {
    if (event.pointerId === start?.id) reset()
  }
  function track(event) {
    if (!start || event.pointerId !== start.id) return
    if (!running()) return reset()
    const finished = event.type === 'pointerup'
    const direction = swipeDirection(
      event.clientX - start.x,
      event.clientY - start.y,
      start.threshold,
      finished,
    )
    if (direction || finished) reset()
    if (direction) act(direction)
  }
  surface.addEventListener('pointerdown', (event) => {
    if (!running() || !event.isPrimary || event.button !== 0) return
    const size = Math.min(surface.clientWidth, surface.clientHeight)
    start = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      threshold: Math.max(18, Math.min(26, size * 0.05)),
    }
    if (event.isTrusted) surface.setPointerCapture(event.pointerId)
  })
  surface.addEventListener('pointermove', track)
  surface.addEventListener('pointerup', track)
  surface.addEventListener('pointercancel', cancel)
  surface.addEventListener('lostpointercapture', cancel)
  window.addEventListener('blur', reset)
  return reset
}
