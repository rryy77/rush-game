import * as T from 'three'
import { Batch } from './models.js'
import { isTurn, laneWidth, smooth } from './race.js'
import { paint, rect, text, gradient } from './textures.js'
import { Monster } from './monster.js'

const { PI, sin, cos } = Math
export const streetX = -8
const wallX = -4.5
const charcoal = 0x243650,
  metal = 0xb4cad6,
  amber = 0xffc217,
  brick = 0xc0ced8
const tunnel = new T.Color(0x405571),
  daylight = new T.Color(0xb5e1f4)
function pavement(c, w, h) {
  rect(c, '#6a7480', 0, 0, w, h)
  for (let y = 0; y < h; y += 48)
    for (let x = -48; x < w; x += 96) {
      rect(c, 'hsl(24,18%,' + (57 + 4 * sin(x + y)) + '%)', x + (y % 96 ? 48 : 0), y, 94, 46)
    }
  for (let i = -2.5; i <= 2.5; i++) {
    const x = w / 2 + (laneWidth * i * w) / 7
    rect(c, '#433f4b5e', x - 6, 0, 12, h)
    rect(c, Math.abs(i) === 2.5 ? '#ffcb25' : '#faf9ee', x - 3, 0, 6, h)
    for (let y = 0; y < h; y += 96) rect(c, '#fffdf4', x - 5, y, 10, 37)
  }
  for (let i = 0; i < 3; i++) {
    const left = i * 0.5 * w
    c.fillStyle = '#202e4824'
    c.beginPath()
    c.moveTo(left, 0)
    c.lineTo(left + 82, 0)
    c.lineTo(left - w * 0.4 + 82, h)
    c.lineTo(left - w * 0.4, h)
    c.fill()
  }
}
export function tower(c, w, h) {
  rect(c, gradient(c, 0, h, '#7597b2', '#52677e'), 0, 0, w, h)
  for (let x = 0; x < w; x += 80)
    for (let y = 0; y < h; y += 94) {
      rect(
        c,
        gradient(c, y, 71, '#284769', sin(x * 2 + y) > 0.69 ? '#ffe4ac' : '#80b7d7'),
        x + 6,
        y + 7,
        68,
        73,
      )
      rect(c, '#fffc', x, y, w, 3)
      rect(c, '#ffffff88', x, y, 3, 94)
      rect(c, '#e6faff46', x + 33, y + 8, 2, 68)
    }
}
function city(world, first, last) {
  const g = new T.Group()
  world.scene.add(g)
  g.position.x = streetX
  world.textures.paving = paint(840, 768, pavement)
  world.textures.glass = paint(480, 940, tower)
  world.textures.market = paint(680, 136, (c, w, h) => {
    rect(c, '#066558', 0, 0, w, h)
    text(c, world.road ? '湾岸駅   WANGAN' : '深川駅   FUKAGAWA', 340, 92, 55, '#fff')
    rect(c, '#ffd438', 0, 112, w, 10)
  })
  const skyline = new Batch(g, world.unit, world.lit, 240)
  const clouds = new Batch(g, new T.SphereGeometry(0.5, 10, 7), new T.MeshBasicMaterial(), 100)
  for (let j = 0; j < 15; j++) {
    const x = sin(j * 17) * 25
    const z = -first - 26 - j * 12
    for (let k = -2; k <= 2; k++)
      clouds.add(x + 3.56 * k, 15 + 3 * cos(j), z, 7, 5 - 1.43 * Math.abs(k), 4, 0xfff7e7)
  }
  clouds.update()
  // A row of office buildings beyond the end of the elevated pedestrian deck.
  for (let i = -5; i <= 0; i++) {
    const height = 11 + 6 * cos(5 * i) + 2 * sin(i)
    const z = -last - 27 - 6 * cos(i * 2.4)
    skyline.add(i * 5.8, height / 2 - 3, z, 5.7, height + 6, 7, 0x87a8bf)
    world.panel(g, 'glass', i * 5.8, height / 2, z + 3.51, 5.56, height)
    skyline.add(i * 5.8, height + 0.48, z, 2.63, 0.96, 2.4, 0x637b92)
    skyline.add(i * 5.8, height + 1.55, z, 0.093, 2.23, 0.088, metal)
  }
  skyline.update()
  const length = 12.8
  for (let i = 0, z = -first + 14; z > -last - 32; z -= length, i++) {
    const chunk = new T.Group()
    g.add(chunk)
    world.chunks.push({ z, object: chunk })
    const b = new Batch(chunk, world.unit, world.lit, 135)
    const leaf = new Batch(chunk, new T.DodecahedronGeometry(0.5, 0), world.lit, 28)
    const post = (x, y, d, w, h, l, color, rx = 0, ry = 0, rz = 0) =>
      b.add(x, y, z + d, w, h, l, color, rx, ry, rz)
    for (const s of [-1, 1]) {
      world.panel(chunk, 'paving', 0, 0.009, z + 3.2 * s, 7, 6.4, -PI / 2)
      post(-3.56, 0.59, s * 3.2, 0.09, 1.14, 0.1, charcoal)
      // Planters and trees along the open side of the deck.
      const d = s * 3.2
      post(-4.21, 0.12, d, 1.33, 0.43, 2.91, 0xd1c4aa)
      post(-4.22, 1.54, d, 0.28, 2.79, 0.31, 0x644336)
      for (let k = 0; k < 6; k++) {
        leaf.add(
          -4.38 + 0.65 * cos(3 * k + i),
          2.81 + 0.255 * k,
          z + d + 0.813 * sin(k * 2),
          2.15,
          2.38,
          2.24,
          [0x297461, 0x4c9250, 0x87bc51][k % 3],
          k,
          2 * k,
        )
      }
      post(3.65, 4.17, d, 0.9, 0.27, 6.4, charcoal)
      post(3.35, 3.96, d, 0.09, 0.14, 6.4, 0xffedcc)
      world.panel(chunk, 'glass', 3.62, 6.02, z + d, 6.37, 3.42, 0, -PI / 2)
      post(3.72, 6.03, d, 0.17, 3.54, 6.38, 0x526c8a)
      post(3.54, 7.73, d, 0.65, 0.24, 6.4, metal)
    }
    post(0, -0.29, 0, 7.2, 0.55, length, 0x7f8b9e)
    for (const y of [0.33, 0.86, 1.13]) post(-3.52, y, 0, 0.069, 0.06, length, metal)
    for (let k = 0; k < 16; k++) post(-3.52, 0.62, -6.4 + k * 0.8, 0.054, 1.09, 0.054, charcoal)
    post(-3.2, 2.16, 0, 0.109, 4.32, 0.109, charcoal)
    post(-2.73, 4.28, 0, 1.04, 0.128, 0.174, charcoal)
    post(-2.43, 4.19, 0, 0.654, 0.087, 0.31, 0xffffdb)
    post(-3.08, 2.62, 0, 0.48, 1.25, 0.052, i % 2 ? 0xff7741 : 0x00958c)
    for (let j = -1; j <= 1; j++) post(-3.08, 2.62 + 0.29 * j, 0.032, 0.215, 0.12, 0.022, 0xfff7db)
    const x = -10.5 - 2.1 * cos(i * 7),
      h = 11 + 7 * sin(i * 4.4)
    post(x, h / 2 - 4, 0, 5.57, h + 8, 11.8, 0x91a8c3)
    world.panel(chunk, 'glass', x + 2.8, h / 2 - 2, z, 11.72, h + 4, 0, PI / 2)
    world.panel(chunk, 'glass', x, h / 2 - 2, z + 5.92, 5.51, h + 4)
    post(x, h + 0.48, 0, 2.54, 0.96, 4.31, charcoal)
    post(x, h + 2, 0, 0.094, 3.42, 0.092, metal)
    if (i % 2) world.panel(chunk, 'market', 3.58, 5.1, z, 5.75, 1.15, 0, -PI / 2)
    b.update()
    leaf.update()
  }
  return g
}

// Only remove fixed tiles where the side route crosses the physical station wall.
// Break the replacement panels into slabs, with a delay that spreads out from impact.
class Breach {
  constructor(world, row) {
    this.row = row
    this.side = row.kind === 'escape' ? -1 : 1
    this.z = -row.at
    this.sections = []
    this.root = new T.Group()
    world.scene.add(this.root)
    this.blocks = new Batch(this.root, world.unit, world.lit, 280)
    this.flash = new Batch(this.root, world.unit, world.led, 140)
    this.markers = new Batch(this.root, world.unit, world.led, 64)
    const b = new Batch(this.root, world.unit, world.lit, 76)
    const x = row.outside ? streetX : 0
    // Four blocked lanes and one painted path through the rubble.
    if (row.outside) {
      const cx = x - 0.53,
        z = this.z - 0.7
      b.add(cx, 0.74, z, 4.23, 1.43, 0.38, charcoal)
      for (const s of [-1, 1]) {
        b.add(cx, 0.74 + 0.53 * s, z + 0.215, 4.23, 0.19, 0.052, amber)
        b.add(cx + 1.72 * s, 1.56, z, 0.18, 0.31, 0.17, 0xff5224)
      }
      for (let j = -2; j <= 2; j++)
        for (const s of [-1, 1])
          b.add(cx + j * 0.77, 0.74 + s * 0.175, z + 0.236, 0.17, 0.52, 0.023, amber, 0, 0, 0.78 * s)
    }
    for (let i = 0; i < 4; i++) {
      const cx = x + (i - 1.5) * laneWidth - 0.53 * this.side
      for (const s of [-1, 1])
        this.markers.add(cx, 0.034, this.z + 0.61, 0.115, 0.028, 1.26, 0xff4d2c, 0, s * 0.6)
    }
    for (let i = 0; i < 6; i++) {
      const cx = x + this.side * (2.12 + i * 0.61)
      for (const s of [-1, 1])
        this.markers.add(
          cx,
          0.035,
          this.z + 2 - i * 1.41 + s * 0.217,
          0.124,
          0.027,
          0.61,
          0xffdb31,
          0,
          -s * this.side * 0.78,
        )
    }
    b.update()
    this.markers.update()
  }
  intersects(z, half) {
    return z + half > this.z - 14 && z - half < this.z + 2.6
  }
  update(r) {
    const eta = (this.row.at - r.distance) / r.stage.speed
    this.root.visible = eta < 4 && eta > -1.75
    if (!this.root.visible) return
    const active = r.rows[r.next] === this.row || this.row.passed
    this.markers.mesh.visible = active
    const b = this.blocks,
      sparks = this.flash
    b.reset()
    sparks.reset()
    for (const section of this.sections) {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 6; j++) {
          const z = section + (i - 1.5) * 1.6
          const y = (j + 0.5) * 0.62
          const seed = z * 3.2 + j * 13.6
          const u = active
            ? Math.max(
                0,
                1.74 - eta - Math.abs(z - this.z + 4) * 0.045 - 0.086 * Math.abs(j - 2.5) - 0.1 * cos(seed),
              )
            : 0
          if (u > 1.17) continue
          const x = wallX + this.side * (1.26 + sin(seed) * 2.22) * u
          const dy = y + u * (2.76 + 2.13 * cos(seed * 3)) - 8.9 * u * u
          const dz = z + u * 2 * sin(seed)
          b.add(
            x,
            dy,
            dz,
            0.169,
            0.618,
            1.595,
            j === 3 ? 0xd03a32 : j === 0 ? charcoal : brick,
            u * 4 * sin(seed),
            u * 2,
            u * 4 * cos(seed),
          )
          if (u > 0 && u < 0.48) {
            sparks.add(x - this.side * 0.134, dy, dz, 0.04, 0.076, 0.39, 0xffcb63, u * 8 + seed, u * 5, 0)
            b.add(
              x + 1.37 * u * cos(seed),
              dy + u * 1.4,
              dz - 2.43 * u,
              0.143,
              0.21,
              0.24,
              metal,
              u * 14,
              seed,
              u * 8,
            )
          }
        }
    }
    b.update()
    sparks.update()
  }
}

export class Detour {
  constructor(world, race) {
    this.turns = race.rows.filter((row) => isTurn(row.kind)).map((row) => new Breach(world, row))
    this.monster = new Monster(world)
    this.city = city(world, this.turns[0].row.at, this.turns[1].row.at)
    const sky = paint(4, 512, (c, w, h) =>
      rect(c, gradient(c, 0, h, '#0982e9', '#60c5fa', '#ffefd5'), 0, 0, w, h),
    )
    const dome = (this.sky = new T.Mesh(new T.SphereGeometry(105, 32, 22), sky))
    sky.side = T.BackSide
    sky.fog = false
    sky.map.repeat.y = 2.1
    sky.map.offset.y = -1.03
    world.scene.add(dome)
  }
  opening(z, half) {
    return this.turns.find((t) => t.intersects(z, half))
  }
  update(world, r) {
    const d = r.distance
    const [left, right] = this.turns
    const a = d - left.row.at,
      b = d - right.row.at
    this.city.visible = a > -42 && b < 22
    this.sky.visible = a > -6 && b < 10
    this.sky.position.z = -d
    for (const t of this.turns) t.update(r)
    this.monster.update(left.row, r)
    const amount = smooth(a / 12) - smooth(b / 12)
    const blend = smooth((a + 1) / 9) - smooth((b + 1) / 9)
    world.scene.fog.color.copy(tunnel).lerp(daylight, blend)
    world.scene.fog.far = 21 + blend * 43 + 31 * smooth((world.stairStart - d) / 14)
    const bend = (delta, edge) => smooth((delta + (r.lane === edge ? 7 : 3)) / 6) * smooth((14 - delta) / 9)
    return { x: amount * streetX, yaw: 0.62 * (bend(a, -2) - bend(b, 2)) }
  }
}
