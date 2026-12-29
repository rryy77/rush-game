import * as T from 'three'
import { Batch } from './models.js'
import { clamp, pitLength, smooth, laneWidth } from './race.js'

const { PI, sin, cos } = Math
const half = pitLength / 2
const width = 5 * laneWidth
const concrete = [0x909bad, 0x9ca6bb, 0x8793aa, 0xa1acbb]
const amber = 0xffb815
const steel = 0x34455d

// Slice only the floor panels intersecting a shaft. The removable part has
// the same world-space texture coordinates as the surrounding station floor.
export function floorPanel(world, parent, z) {
  const a = z - 3.2,
    b = z + 3.2
  const hole = world.pits.find((pit) => pit.z - half < b && pit.z + half > a)
  if (!hole) return world.panel(parent, 'floor', -0.9, 0, z, 9.6, 6.4, -PI / 2)
  const cut = (group, x0, x1, z0, z1) => {
    if (z1 - z0 < 0.000001) return
    const geo = new T.PlaneGeometry(x1 - x0, z1 - z0)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i) ? x1 : x0
      const depth = uv.getY(i) ? z0 : z1
      uv.setXY(i, (x + 5.7) / 9.6, (b - depth) / 6.4)
    }
    const tile = new T.Mesh(geo, world.textures.floor)
    tile.rotation.x = -PI / 2
    tile.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2)
    group.add(tile)
  }
  const far = Math.max(a, hole.z - half),
    near = Math.min(b, hole.z + half)
  cut(parent, -5.7, 3.9, a, far)
  cut(parent, -5.7, 3.9, near, b)
  cut(parent, -5.7, -width / 2, far, near)
  cut(parent, width / 2, 3.9, far, near)
  cut(hole.lid, -width / 2, width / 2, far, near)
}

export class Collapse {
  constructor(world, row) {
    this.row = row
    this.z = -row.at
    this.lid = new T.Group()
    const root = (this.root = new T.Group())
    root.position.z = this.z
    world.scene.add(this.lid, root)
    const frame = new Batch(root, world.unit, world.lit, 106)
    const lights = new Batch(root, world.unit, world.led, 66)
    frame.add(0, -6, 0, width, 0.1, pitLength, 0x060815)
    for (const s of [-1, 1]) {
      // Cut concrete lip, exposed reinforcement and low utility lights.
      frame.add(0, -3.08, s * (half + 0.08), width, 5.95, 0.17, 0x151d30)
      frame.add(0, -0.14, s * (half + 0.08), width, 0.28, 0.16, steel)
      frame.add(s * (width / 2 + 0.05), -3, 0, 0.11, 6, pitLength, 0x182135)
      frame.add(0, 0.009, s * (half + 0.14), width, 0.02, 0.29, 0x1c2639)
      for (let i = -8; i <= 8; i++) {
        lights.add(i * 0.3, 0.023, s * (half + 0.14), 0.14, 0.012, 0.32, amber, 0, -0.48)
        frame.add(
          i * 0.3,
          -0.16,
          s * (half - 0.117),
          0.036,
          0.044,
          0.24 + 0.075 * cos(i * 8),
          0x7e716b,
          0.22 * sin(i),
          0.18 * cos(i),
        )
      }
      for (let i = 0; i < 3; i++) {
        frame.add(0, -0.47 - i * 1.53, s * (half - 0.061), width, 0.13, 0.18, 0x394a5f)
        lights.add(
          0,
          -0.44 - i * 1.53,
          s * (half - 0.166),
          width,
          0.062,
          0.034,
          i === 0 ? 0xff6323 : 0xc9331a,
        )
        frame.add(
          s * (width / 2 - 0.07),
          -0.84 - i * 0.39,
          0,
          0.138,
          0.12,
          pitLength,
          i === 1 ? 0xb14728 : steel,
        )
      }
      for (const f of [-1, 1]) {
        const x = s * (width / 2 + 0.065),
          z = f * (half + 0.075)
        frame.add(x, 0.129, z, 0.18, 0.258, 0.18, steel)
        lights.add(x, 0.31, z, 0.136, 0.15, 0.136, 0xff4924)
      }
    }
    frame.update()
    lights.update()
    this.pieces = new Batch(root, world.unit, world.lit, 94)
    this.cracks = new Batch(root, world.unit, world.led, 80)
  }

  update(wave, r) {
    const eta = (this.row.at - r.distance) / r.stage.speed
    const opened = this.row === wave || this.row.passed
    this.lid.visible = !opened && eta < 5.4
    this.root.visible = opened && eta > -0.65
    if (!this.root.visible) return 0
    const t = 1.32 - eta
    const pieces = this.pieces,
      cracks = this.cracks
    pieces.reset()
    cracks.reset()
    // The middle breaks first. Each slab falls and tumbles independently.
    for (let i = 0; i < 15; i++) {
      const lane = (i % 5) - 2,
        band = Math.floor(i / 5) - 1
      const seed = this.z * 0.53 + i * 7.46
      const age = Math.max(0, t - 0.32 - 0.079 * Math.abs(lane) - 0.078 * (1 + sin(seed)))
      const shake = sin(t * 52 + seed) * 0.024 * (1 - smooth(age * 8))
      const x = lane * laneWidth + 0.21 * age * sin(seed)
      const z = (band * pitLength) / 3 + 0.17 * age * cos(seed)
      const y = -0.11 + shake - 9.8 * age * age
      const rx = age * 2.4 * cos(seed * 3),
        rz = age * 2.7 * sin(seed)
      pieces.add(x, y, z, laneWidth - 0.026, 0.22, pitLength / 3 - 0.028, concrete[i % 4], rx, age * 0.5, rz)
      if (age < 0.12) {
        const glow = 0xff6d21
        cracks.add(x, y + 0.119, z - 0.54, laneWidth, 0.012, 0.047, glow)
        cracks.add(x + 0.518, y + 0.117, z, 0.04, 0.012, 1.1, glow)
        for (let j = 0; j < 3; j++) {
          const dir = (j % 2 ? -1 : 1) * (i % 2 ? -1 : 1)
          cracks.add(
            x + (j - 1) * 0.337,
            y + 0.122,
            z + 0.05 * sin(seed),
            0.425,
            0.018,
            0.038,
            0x222432,
            0,
            dir * 0.62,
          )
        }
      }
    }
    for (let i = 0; i < 48; i++) {
      const age = t - 0.36 - (i % 9) * 0.046
      if (age <= 0 || age > 0.67) continue
      const x = 2.47 * sin(10.7 * i) + 0.28 * age * cos(i)
      const z = half * cos(i * 2.5)
      const y = age * (1 + 1.7 * Math.abs(sin(i))) - 7 * age * age
      const size = 0.036 + 0.078 * Math.abs(sin(i * 2))
      pieces.add(x, y, z, size, size * 0.78, size, concrete[i % 4], i + age * 8, age * 4, i)
    }
    pieces.update()
    cracks.update()
    // Tilt down slightly over the opening, then level off for the next wave.
    return smooth(t / 0.32) * smooth((eta + 0.2) / 0.52)
  }
}
