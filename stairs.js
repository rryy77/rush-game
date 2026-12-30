import * as T from 'three'
import { Batch } from './models.js'
import { smooth, laneWidth, kidLane, stairStart } from './race.js'

const flights = 4,
  steps = 20,
  tread = 0.48,
  riser = 0.15,
  landing = 1.6
const run = tread * steps,
  fall = riser * steps,
  span = run + landing
export const stairLength = flights * span - landing
const { sin, cos, PI } = Math

// The camera follows the pitch line. Feet and shadows sit on individual treads.
function height(d, stepped = false) {
  if (d <= 0) return flights * fall
  if (d >= stairLength) return 0
  const flight = Math.floor(d / span)
  const k = Math.min(steps, (d - flight * span) / tread)
  return (
    (flights - flight) * fall -
    (stepped ? Math.floor(k) + 0.5 : k) * riser +
    (stepped && k === steps ? 0.5 * riser : 0)
  )
}
export function stairEye(d) {
  return (height(d - 0.9) + 2 * height(d) + height(d + 0.9)) * 0.25
}
export const stairPitch = (d) => 0.315 * smooth((stairLength + 2 - d) / 6) * smooth((d + 5) / 5)

export function buildStairs(world, offset) {
  const accent = world.accent
  for (let n = 0; n < flights; n++) {
    const start = n * span
    const g = new T.Group()
    g.position.z = -offset
    world.scene.add(g)
    world.chunks.push({ object: g, z: -offset - start - run / 2 })
    const blocks = new Batch(g, world.unit, world.lit, 420)
    const neon = new Batch(g, world.unit, world.led, 50)
    const box = (x, y, d, w, h, l, color) => blocks.add(x, y, -d, w, h, l, color)
    const beam = (batch, x, y, a, b, w, h, color) => {
      const dy = height(b) - height(a)
      batch.add(
        x,
        (height(a) + height(b)) * 0.5 + y,
        -(a + b) * 0.5,
        w,
        h,
        Math.hypot(b - a, dy) + 0.012,
        color,
        Math.atan2(dy, b - a),
      )
    }
    const metal = 0x95adbf,
      dark = 0x223550
    for (let j = 0; j < steps; j++) {
      const d = start + (j + 0.5) * tread
      const y = height(d)
      box(0, y - 0.132, d, 6.05, 0.264, tread + 0.003, j % 2 ? 0x828fa6 : 0x8996ae)
      box(0, y + 0.003, d + 0.15, 5.92, 0.014, 0.084, 0x3f526b)
      box(0, y + 0.009, d + 0.206, 5.92, 0.013, 0.032, 0xe1ebfa)
      for (let i = -2.5; i <= 2.5; i++) box(i * laneWidth, y + 0.013, d, 0.034, 0.014, 0.32, 0xe4effe)
      for (const s of [-1, 1]) {
        box(s * 2.79, y + 0.016, d, 0.17, 0.014, 0.39, 0xffc720)
        box(s * 3.115, y + 1.81, d, 0.17, 4.36, tread - 0.006, j % 3 === 0 ? 0xc2cfdf : 0xd0dce5)
        if (j % 4 === 1) {
          box(s * 2.91, y + 0.47, d, 0.075, 0.96, 0.074, dark)
          box(s * 2.97, y + 0.89, d, 0.18, 0.065, 0.06, metal)
        }
      }
    }
    const end = start + run
    for (const [a, b] of [[start, end], ...(n < flights - 1 ? [[end, end + landing]] : [])]) {
      beam(blocks, 0, 3.98, a, b, 6.25, 0.18, 0x52647c)
      for (const s of [-1, 1]) {
        beam(blocks, s * 3, 2.25, a, b, 0.11, 0.36, accent)
        beam(blocks, s * 3, 2.005, a, b, 0.11, 0.059, dark)
        beam(blocks, s * 2.99, 0.23, a, b, 0.15, 0.31, dark)
        beam(blocks, s * 2.88, 1, a, b, 0.115, 0.112, metal)
        beam(blocks, s * 2.88, 1.06, a, b, 0.09, 0.031, 0xf5c048)
        beam(blocks, s * 2.89, 0.62, a, b, 0.06, 0.06, metal)
        beam(neon, s * 3, 1.69, a, b, 0.1, 0.035, 0xfff4dd)
        beam(blocks, s * 1.58, 3.8, a, b, 0.33, 0.14, dark)
        beam(neon, s * 1.58, 3.71, a, b, 0.216, 0.056, 0xe1ffff)
        beam(blocks, s * 0.35, 3.8, a, b, 0.068, 0.14, metal)
      }
    }
    for (let j = 0; j < 4; j++) {
      const d = start + (j * run) / 4
      box(0, height(d) + 3.84, d, 6.18, 0.18, 0.12, dark)
    }
    if (n < flights - 1) {
      const center = end + landing * 0.5,
        y = height(end)
      box(0, y - 0.113, center, 6.14, 0.226, landing, 0x93a3b4)
      for (const s of [-1, 1]) {
        box(s * 3.11, y + 1.84, center, 0.17, 4.2, landing, 0xdbe7ef)
        box(0, y + 0.008, center + s * 0.59, 5.98, 0.019, 0.17, 0xffcf1d)
      }
      for (let i = -2.5; i <= 2.5; i++) box(i * laneWidth, y + 0.012, center, 0.042, 0.014, 0.96, 0xffffff)
    }
    if (n === 0 || n === 2) {
      const d = end - 0.6,
        y = height(d) + 3.04
      box(0, y, d, 4.08, 0.86, 0.165, 0x0e1a30)
      for (const side of [-1, 1]) box(1.55 * side, y + 0.59, d, 0.05, 0.59, 0.05, metal)
      world.panel(g, 'stairs', 0, y, -d + 0.084, 3.98, 0.766)
    }
    blocks.update()
    neon.update()
  }
}

// Bright school caps, small backpacks and a short, skipping stride.
export function drawKids(crowd, row, race, eta) {
  const top = stairStart(race.stage)
  for (const kid of row.kids) {
    const lane = kidLane(kid, eta)
    const x = lane * laneWidth,
      z = -row.at - kid.speed * eta
    const floor = height(-z - top, true)
    const turn = kidLane(kid, eta - 0.05) - kidLane(kid, eta + 0.05)
    const angle = Math.atan(turn * 2.4)
    const pace = 16 * race.elapsed + kid.phase
    const swing = sin(pace),
      hop = Math.abs(cos(pace)) * 0.078
    const ca = cos(angle),
      sa = sin(angle)
    const part = (batch, dx, dy, dz, w, h, l, c, rx = 0, rz = 0) => {
      batch.add(x + dx * ca + dz * sa, floor + hop + dy, z + dz * ca - dx * sa, w, h, l, c, rx, angle, rz)
    }
    const box = (...v) => part(crowd.cubes, ...v)
    const ball = (...v) => part(crowd.spheres, ...v)
    const skin = 0xffbf93,
      navy = 0x252535,
      hair = 0x46312e,
      white = 0xfff6e0
    const coat = [0xff652e, 0x1bbaae, 0xf6558d, 0x3879f4][kid.style]
    const cap = 0xffca16
    crowd.shadows.add(x, floor + 0.029, z, 0.76, 0.41, 1, undefined, -PI / 2)
    box(0, 0.683, 0, 0.365, 0.407, 0.263, coat, 0.115)
    box(0, 0.669, -0.174, 0.334, 0.386, 0.165, 0x692638)
    box(0, 0.48, 0, 0.365, 0.165, 0.262, 0x35426c)
    box(0, 0.74, 0.132, 0.334, 0.057, 0.024, white)
    ball(0, 1.02, 0.046, 0.442, 0.441, 0.408, skin)
    ball(0, 1.103, -0.007, 0.478, 0.391, 0.452, hair)
    box(0, 1.012, -0.091, 0.39, 0.263, 0.227, hair)
    ball(0, 1.216, -0.006, 0.494, 0.272, 0.478, cap)
    ball(0, 1.197, 0.224, 0.439, 0.045, 0.244, cap)
    box(0, 1.26, 0.222, 0.08, 0.065, 0.016, white)
    box(0, 0.962, 0.245, 0.061, 0.039, 0.011, 0x993533)
    for (const side of [-1, 1]) {
      const shift = side * swing
      box(side * 0.084, 1.046, 0.237, 0.038, 0.051, 0.028, navy)
      ball(side * 0.21, 1.001, 0.022, 0.079, 0.121, 0.08, skin)
      box(side * 0.136, 0.723, 0.14, 0.041, 0.335, 0.035, 0x6a2939, 0.1, side * 0.08)
      box(side * 0.094, 0.255, shift * 0.104, 0.12, 0.391, 0.139, 0x334367, -shift * 0.618)
      box(side * 0.096, 0.078, 0.044 + shift * 0.213, 0.136, 0.127, 0.237, white)
      box(side * 0.096, 0.082, 0.159 + shift * 0.213, 0.13, 0.048, 0.024, coat)
      box(side * 0.243, 0.687, -shift * 0.113, 0.107, 0.35, 0.149, coat, 0.83 * shift, side * 0.33)
      ball(side * 0.293, 0.55, -shift * 0.217, 0.126, 0.124, 0.125, skin)
    }
  }
}
