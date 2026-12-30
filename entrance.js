import * as T from 'three'
import { Batch } from './models.js'
import { lanes, laneWidth, smooth } from './race.js'
import { stairEye } from './stairs.js'
import { paint, rect, text, gradient } from './textures.js'

const { PI, sin, cos } = Math
const navy = 0x13273f,
  metal = 0xadbccd,
  mint = 0x24ffb4,
  aqua = 0x45faff
function ticket(c, w, h) {
  rect(c, '#f2fffe', 0, 0, w, h)
  rect(c, gradient(c, 0, h, '#1acce6', '#0798ce', '#0368af'), 7, 7, w - 14, h - 14, 20)
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    c.arc(395, 492, 268 - i * 12, 0, Math.PI * 2)
    c.lineWidth = 6
    c.strokeStyle = '#7ff3ff'
    c.stroke()
  }
  rect(c, '#0d3266', 24, 25, 99, 44, 7)
  text(c, 'IC', 72, 60, 37, 'white')
  text(c, 'ICOCA', w / 2, 196, 110, '#fff')
  text(c, 'METRO   /   IC PASS', 32, 275, 23, '#ecffff', 'left')
}
function gateSign(c, w, h) {
  rect(c, '#111e31', 0, 0, w, h)
  rect(c, '#02d8ac', 0, 0, 150, h)
  text(c, 'IC', 75, 112, 90, '#0c1e37')
  text(c, '中央改札', 191, 76, 65, 'white', 'left')
  text(c, 'Central Gate', 193, 129, 36, '#b0d6e5', 'left')
  rect(c, '#ffcf15', 662, 0, 218, h)
  text(c, '入場 ↑', 767, 105, 52, '#101c37')
}

export class Entrance {
  constructor(world, race, end) {
    const [card, gate] = race.rows
    this.card = card
    this.gate = gate
    this.stairStart = end
    world.textures.card = paint(512, 316, ticket)
    world.textures.card.fog = false
    world.textures.checkpoint = paint(880, 160, gateSign)
    const hall = (this.hall = new T.Group())
    hall.position.y = stairEye(-2)
    world.scene.add(hall)
    const frame = new Batch(hall, world.unit, world.lit, 260)
    const lights = new Batch(hall, world.unit, world.led, 80)
    const start = race.stage.roadLength ?? -3.2
    const length = end - start
    const mid = length / 2 - end
    frame.add(0, 4.54, mid, 9.6, 0.18, length, 0x627186)
    // Trim the last tile so the hall cannot cover the final road gap.
    for (let n = 0; n < Math.ceil(length / 6.4); n++) {
      const tile = Math.min(6.4, length - n * 6.4)
      const z = -end + n * 6.4 + tile / 2
      world.panel(hall, 'floor', -0.9, 0, z, 9.6, tile, -PI / 2)
      frame.add(0, 4.36, z, 8, 0.22, 0.22, navy)
      for (const side of [-1, 1]) {
        world.panel(hall, 'wall', side * 3.83, 2.22, z, tile, 4.44, 0, (-side * PI) / 2)
        frame.add(side * 3.42, 2.21, z, 0.42, 4.42, 0.69, 0xa1b3c0)
        frame.add(side * 3.42, 2.94, z, 0.44, 0.46, 0.71, world.accent)
        frame.add(side * 3.42, 0.39, z, 0.44, 0.78, 0.71, navy)
        frame.add(side * 1.6, 4.2, z, 0.46, 0.12, tile - 0.09, navy)
        lights.add(side * 1.6, 4.13, z, 0.33, 0.046, tile - 0.43)
        if (n % 2)
          world.panel(
            hall,
            side < 0 ? 'sign' : 'departures',
            side * 3.8,
            1.72,
            z + 2.05,
            2.81,
            1.23,
            0,
            (-side * PI) / 2,
          )
      }
    }
    for (const z of [-gate.at, -card.at + 7]) {
      frame.add(0, 3.29, z, 5.35, 1.04, 0.16, navy)
      world.panel(hall, 'checkpoint', 0, 3.29, z + 0.09, 5.23, 0.95)
      for (const side of [-1, 1]) frame.add(side * 1.96, 4, z, 0.06, 0.81, 0.06, metal)
    }
    // Six stainless steel reader housings bound five individual passages.
    const z = -gate.at
    for (let i = -2.5; i <= 2.5; i++) {
      const x = i * laneWidth
      frame.add(x, 0.53, z, 0.33, 1.06, 2.15, metal)
      frame.add(x, 0.13, z, 0.34, 0.26, 2.18, navy)
      frame.add(x, 1.03, z, 0.35, 0.16, 2.23, navy)
      frame.add(x, 0.86, z + 1.09, 0.31, 0.18, 0.09, navy)
      frame.add(x, 0.54, z + 1.085, 0.32, 0.12, 0.05, 0x00888c)
      frame.add(x, 1.12, z + 0.74, 0.24, 0.03, 0.34, 0x2ba2df)
      frame.add(x, 0.85, z + 1.15, 0.18, 0.025, 0.018, 0x81f0ff)
    }
    for (const lane of lanes) {
      const x = lane * laneWidth
      if (lane === gate.open[0]) continue
      frame.add(x, 0.64, z, 0.75, 0.82, 0.12, 0x882737)
      frame.add(x, 0.7, z + 0.073, 0.62, 0.58, 0.04, navy)
      for (const s of [-1, 1]) frame.add(x, 0.7, z + 0.1, 0.49, 0.087, 0.026, 0xff5350, 0, 0, (s * PI) / 4)
    }
    const pass = (this.pass = new T.Group())
    hall.add(pass)
    pass.position.set(gate.open[0] * laneWidth, 0, z)
    const lit = new Batch(pass, world.unit, world.led, 26)
    const rim = new Batch(pass, world.unit, world.lit, 8)
    rim.add(0, 0.54, 0, 0.75, 0.73, 0.16, 0x00645c)
    for (const s of [-1, 1]) {
      lit.add(s * 0.385, 0.62, 0.21, 0.048, 1.19, 0.14, mint)
      lit.add(s * 0.38, 0.017, 2.35, 0.054, 0.018, 4.42, mint)
      for (let j = 1; j <= 4; j++) lit.add(s * 0.118, 0.026, 1.21 * j, 0.08, 0.016, 0.37, mint, 0, s * 0.82)
    }
    lit.add(0, 0.9, 0.094, 0.75, 0.073, 0.068, mint)
    lit.update()
    rim.update()
    const arrow = (this.arrow = new T.Group())
    pass.add(arrow)
    const glow = new Batch(arrow, world.unit, world.led, 6)
    for (const s of [-1, 1]) glow.add(s * 0.158, 0.146, 0, 0.179, 0.57, 0.18, mint, 0, 0, s * 0.78)
    glow.add(0, -0.065, 0, 0.19, 0.599, 0.18, mint)
    glow.update()
    frame.update()
    lights.update()

    const pickup = (this.pickup = new T.Group())
    hall.add(pickup)
    pickup.position.set(card.open[0] * laneWidth, 0, -card.at)
    const tag = (this.tag = new T.Group())
    pickup.add(tag)
    world.panel(tag, 'card', 0, 0, 0.022, 0.98, 0.609)
    const trim = new Batch(tag, world.unit, world.led, 2)
    trim.add(0, 0, 0, 0.996, 0.624, 0.036, 0xecffff)
    trim.update()
    const ring = new T.Mesh(
      new T.TorusGeometry(0.446, 0.035, 8, 40),
      new T.MeshBasicMaterial({ color: aqua }),
    )
    ring.rotation.x = PI / 2
    ring.position.y = 0.06
    pickup.add(ring)
    this.spark = new Batch(pickup, world.unit, world.led, 24)
  }
  update(r) {
    this.hall.visible = r.distance < this.stairStart
    if (!this.hall.visible) return
    this.pickup.visible = !this.card.passed
    const t = r.elapsed
    this.tag.position.y = 0.48 + 0.083 * sin(6 * t)
    this.tag.rotation.set(-0.34, 0.33 * sin(3 * t), -0.11)
    this.spark.reset()
    for (let j = 0; j < 16; j++) {
      const a = j * 2.4 + t * 1.6
      const y = (0.31 * j + t) % 1.4
      const w = 0.046 * (1.45 - y)
      this.spark.add(0.458 * cos(a), y, 0.43 * sin(a), w, 2 * w, w, j % 2 ? aqua : 0xffffff)
    }
    this.spark.update()
    this.arrow.position.set(0, 1.58 + 0.085 * sin(9 * t), 0.02)
    this.pass.position.y =
      this.gate.passed && !this.gate.hit ? -smooth((r.distance - this.gate.at) / 1.6) * 1.5 : 0
    this.arrow.visible = !this.gate.passed
  }
}
