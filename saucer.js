import * as T from 'three'
import { Batch } from './models.js'
import { clamp, laneWidth, roofOffset, smooth, ufoTiming } from './race.js'

const { sin, cos, PI } = Math
const mint = 0x94fa52,
  eyes = 0x160e31,
  aqua = 0x4cfcff,
  gold = 0xffde47
const red = 0xff164d,
  pink = 0xff2aac
const { warning, release, ignition } = ufoTiming
const group = (parent) => {
  const g = new T.Group()
  parent.add(g)
  return g
}

function ship(world, craft) {
  const hull = new Batch(craft, new T.CylinderGeometry(0.5, 0.5, 1, 40), world.lit, 8)
  const sphere = new T.SphereGeometry(0.5, 20, 14)
  const round = new Batch(craft, sphere, world.lit, 36)
  const glow = new Batch(craft, sphere, world.led, 16)
  const belt = group(craft)
  const ports = new Batch(belt, sphere, world.led, 30)
  round.add(0, 0, 0, 3.94, 0.9, 3.94, 0x967be7)
  round.add(0, -0.18, 0, 3.37, 0.83, 3.37, 0x352166)
  hull.add(0, -0.018, 0, 3.88, 0.24, 3.88, 0x231949)
  hull.add(0, -0.146, 0, 3.82, 0.041, 3.82, 0x9b54eb)
  hull.add(0, 0.119, 0, 3.84, 0.065, 3.84, 0xdad8ff)
  hull.add(0, 0.343, 0, 2.16, 0.15, 2.16, 0x5530a2)
  hull.add(0, 0.427, 0, 1.93, 0.075, 1.93, 0x211235)
  hull.add(0, -0.47, 0, 2.05, 0.21, 2.05, 0x171437)
  glow.add(0, -0.524, 0, 1.86, 0.316, 1.86, aqua)
  glow.add(0, -0.624, 0, 1.26, 0.177, 1.26, 0xfbffff)
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12
    ports.add(sin(a) * 1.936, -0.022, cos(a) * 1.936, 0.264, 0.127, 0.086, i % 3 ? aqua : pink, 0, a)
  }
  // The pilot sits in an open cockpit, with the throwing hand outside the rim.
  round.add(0, 0.664, 0.1, 0.94, 0.88, 0.82, 0x5224ae)
  round.add(0, 0.782, 0.16, 0.83, 0.28, 0.86, 0xf2efff)
  round.add(0, 1.242, 0.19, 1.47, 1.155, 1.11, mint)
  round.add(0, 1.005, 0.24, 1.125, 0.86, 0.978, mint)
  round.add(0, 0.946, 0.728, 0.231, 0.083, 0.065, eyes, 0, 0, 0.14)
  for (const s of [-1, 1]) {
    round.add(s * 0.326, 1.242, 0.666, 0.36, 0.518, 0.209, eyes, -0.1, 0.4 * s, -s * 0.57)
    glow.add(s * 0.312 - 0.044, 1.328, 0.764, 0.091, 0.12, 0.046, 0xffffff)
    round.add(s * 0.645, 1.089, 0.136, 0.244, 0.24, 0.3, 0x5dc538)
    round.add(s * 0.476, 1.781, 0.175, 0.082, 0.677, 0.079, 0x40a652, 0, 0, -s * 0.58)
    glow.add(s * 0.656, 2.049, 0.175, 0.196, 0.196, 0.196, gold)
    round.add(s * 0.514, 1.054, 0.548, 0.139, 0.065, 0.088, 0xff8895)
  }
  for (const batch of [hull, round, glow, ports]) batch.update()
  return belt
}

function projectile(world, parent) {
  const orb = group(parent)
  const shell = new Batch(orb, new T.SphereGeometry(0.5, 18, 12), world.lit, 5)
  shell.add(0, 0, 0, 0.736, 0.747, 0.736, 0x1c1938)
  shell.add(0, 0.144, 0, 0.688, 0.094, 0.688, red)
  shell.add(0, -0.144, 0, 0.688, 0.094, 0.688, red)
  const marks = new Batch(orb, world.unit, world.led, 10)
  marks.add(0, 0.352, 0, 0.23, 0.166, 0.22, eyes)
  marks.add(0, 0.468, 0, 0.048, 0.163, 0.051, gold, 0, 0, -0.44)
  for (const s of [-1, 1]) {
    marks.add(0, 0, 0.364, 0.065, 0.386, 0.018, 0xfff3fa, 0, 0, s * 0.78)
    marks.add(0.036, 0.553, 0, 0.058, 0.249, 0.068, 0xffeb5a, 0, 0, s * 0.78)
  }
  marks.update()
  shell.update()
  return orb
}

export class Saucer {
  constructor(world, parent, deck) {
    this.deck = deck
    this.root = group(parent)
    this.craft = group(this.root)
    this.belt = ship(world, this.craft)
    this.arms = new Batch(this.craft, new T.SphereGeometry(0.5, 12, 9), world.lit, 14)
    this.bomb = projectile(world, this.root)
    this.hand = new T.Vector3()
    this.idle = new T.Vector3()
    this.origin = new T.Vector3()
    this.trail = new Batch(this.root, new T.IcosahedronGeometry(0.5, 1), world.led, 36)
    this.marks = new Batch(this.root, world.unit, world.led, 48)
    this.rings = new Batch(this.root, new T.TorusGeometry(0.5, 0.034, 6, 32), world.led, 8)
    this.flames = new Batch(this.root, new T.DodecahedronGeometry(0.5, 0), world.led, 16)
  }

  update(r, height) {
    const t = r.elapsed
    // The ship peels away on the last throw. Its payload and the warning
    // still belong to the street until the final explosion has subsided.
    const lastEta = (r.roofs.at(-1).bomb.at - r.distance) / r.stage.speed
    this.root.visible = lastEta >= -0.12
    if (!this.root.visible) return
    const exit = smooth((release - lastEta) / 0.74)
    const approach = 1 - smooth(t / 0.87)
    const craft = this.craft
    craft.visible = exit < 1
    craft.position.set(
      1.37 * sin(2.37 * t) + 0.34 * r.x + 3 * approach - 5 * exit,
      this.deck + 2.64 + 0.16 * sin(t * 5) + 0.59 * height + 10.4 * approach + 9.2 * exit,
      -r.distance - 10.1 - 0.65 * cos(2.1 * t) - 6 * approach,
    )
    craft.rotation.set(0.046 + 0.044 * cos(5 * t), (r.x - craft.position.x) * 0.077, -0.119 * cos(2.37 * t))
    this.belt.rotation.y = t * 1.8
    const parts = [this.arms, this.trail, this.marks, this.rings, this.flames]
    for (const b of parts) b.reset()
    this.bomb.visible = false
    let throwing = 0
    for (let i = 1; i < r.roofs.length; i++) {
      const roof = r.roofs[i]
      if (!roof.bomb) continue
      const { lane, at } = roof.bomb
      const eta = (at - r.distance) / r.stage.speed
      if (eta > warning || eta < -0.12) continue
      const x = lane * laneWidth
      const y = this.deck + roof.height + 0.122
      const z = -at - roofOffset(r.roofs, i, r.distance)
      if (eta > 0) this.target(x, y, z, eta)
      if (eta <= ignition) {
        this.explode(x, y, z, (ignition - eta) / (ignition + 0.12))
        continue
      }
      throwing = i % 2 ? 1 : -1
      const lift = smooth((warning - eta) / 0.28)
      const swing = smooth((release + 0.12 - eta) / 0.29)
      const windup = lift * (1 - 1.22 * swing) * (1 - smooth((release - eta - 0.2) / 0.26))
      // Hold the ball above the palm, then keep its release point fixed
      // in the street as the pilot banks and the player changes lanes.
      this.hand.set(throwing * (1.02 + 0.19 * lift), 0.68 + windup * 0.63, 0.74 + swing * 0.47)
      if (eta >= release || this.lastBomb !== roof.bomb) {
        this.origin.copy(this.hand)
        this.origin.y += 0.416
        this.origin.applyQuaternion(craft.quaternion).add(craft.position)
        this.lastBomb = roof.bomb
      }
      this.toss(x, y, z, clamp((release - eta) / (release - ignition)), t)
    }
    for (const s of [-1, 1]) {
      const { x, y, z } =
        s === throwing ? this.hand : this.idle.set(s * 0.79, 0.61 + 0.042 * sin(12 * t), 0.669)
      const dx = x - s * 0.34,
        dy = y - 0.688,
        dz = z - 0.22
      this.arms.add(
        (x + s * 0.34) / 2,
        (y + 0.688) / 2,
        (z + 0.22) / 2,
        0.189,
        Math.hypot(dx, dy, dz) + 0.112,
        0.189,
        mint,
        Math.atan2(dz, dy),
        0,
        -Math.atan2(dx, Math.hypot(dy, dz)),
      )
      this.arms.add(x, y, z, 0.332, 0.277, 0.322, mint)
      for (let j = -1; j <= 1; j++)
        this.arms.add(x + j * 0.109, y + 0.066, z + 0.1, 0.098, 0.204, 0.108, mint, 0, 0, -j * 0.41)
    }
    for (const b of parts) b.update()
  }

  target(x, y, z, eta) {
    const pulse = 0.5 + 0.5 * sin(eta * 19)
    // Mark the affected half directly on the roof. A raised X remains
    // visible over the front edge even while a truck is still braking.
    this.marks.add(x, y, z + 1.25, 0.964, 0.026, 8, 0x8c0934)
    for (const s of [-1, 1]) {
      this.marks.add(x + s * 0.45, y + 0.031, z + 1.25, 0.07, 0.056, 8, 0xff284e)
      this.marks.add(x, y + 0.058, z + 3.65, 0.123, 0.03, 2.59, 0xffdaea, 0, s * 0.298)
    }
    const h = (0.97 + 0.093 * pulse) * smooth((eta - 0.51) / 0.21)
    if (h > 0) {
      this.rings.add(x, y + h, z + 2.23, 1.09, 1.09, 1, red)
      for (const s of [-1, 1]) {
        this.marks.add(x, y + h, z + 2.23, 0.21, 1.04, 0.095, 0x7b0634, 0, 0, (s * PI) / 4)
        this.marks.add(x, y + h, z + 2.29, 0.108, 0.92, 0.033, 0xfff2e6, 0, 0, (s * PI) / 4)
      }
    }
    this.rings.add(x, y + 0.047, z, 0.73 + 0.17 * pulse, 1.76, 1.2, gold, -PI / 2)
  }

  toss(x, y, z, p, t) {
    const start = this.origin
    this.bomb.visible = true
    this.bomb.rotation.z = 0.41 * sin(t * 13)
    for (let i = 0; i < 10; i++) {
      const a = p - i * 0.016
      if (a < 0) break
      const px = start.x + (x - start.x) * a
      const py = start.y + (y + 0.34 - start.y) * a + 4.29 * a * (1 - a)
      const pz = start.z + (z - start.z) * a
      if (!i) this.bomb.position.set(px, py, pz)
      else {
        const w = (10 - i) * 0.029
        this.trail.add(px + 0.09 * sin(i * 12 + t * 17), py, pz - 0.27, w, w, w, i % 2 ? pink : gold)
      }
    }
  }

  explode(x, y, z, p) {
    const wave = smooth(p / 0.55)
    const size = sin(p * PI)
    this.rings.add(x, y + 0.16, z, wave, 3.3 * wave, 1.73, 0xfff8ac, -PI / 2)
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4
      const w = (0.58 + 0.2 * sin(i)) * size
      this.flames.add(
        x + 0.25 * sin(a) * wave,
        y + (0.31 + i * 0.11) * size,
        z + 0.47 * cos(a),
        w,
        1.38 * w,
        w,
        i < 3 ? 0xfffbd3 : i < 6 ? 0xffac18 : 0xff4033,
        p * 3,
        a,
      )
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39
      this.trail.add(
        x + cos(a) * 0.7 * p,
        y + size * (0.71 + 0.73 * sin(i * 4) ** 2),
        z + sin(a) * p,
        0.05,
        0.216,
        0.049,
        i % 2 ? gold : red,
        0,
        0,
        -cos(a) * p,
      )
    }
  }
}
