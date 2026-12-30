import * as T from 'three'
import { Batch } from './models.js'
import { laneWidth, roofOffset, smooth } from './race.js'
import { stairEye } from './stairs.js'
import { gradient, paint, rect, text } from './textures.js'
import { tower } from './detour.js'

const { sin, cos, PI } = Math
const asphalt = 0x343245,
  tire = 0x121629,
  chrome = 0xbac8cf,
  dark = 0x1b2943
const gold = 0xffc21a,
  white = 0xf6faf7,
  deck = 2.05
const colors = [0x12bcbe, 0xfc522b, 0xf1f5ff, 0x2085f1, 0xffaf15, 0xc73474]
const day = new T.Color(0xffdec1)
const roofCenter = (roof) => (roof.lanes[0] + 0.5) * laneWidth
function group(parent) {
  const node = new T.Group()
  parent.add(node)
  return node
}
function signs(world) {
  const t = world.textures
  t.roadGlass = paint(480, 940, tower)
  t.wangan = paint(960, 196, (c, w, h) => {
    rect(c, '#102a44', 0, 0, w, h)
    rect(c, '#01aec3', 12, 12, 171, h - 24)
    text(c, 'M', 98, 148, 134, '#fff')
    text(c, '湾岸駅', 220, 109, 96, 'white', 'left')
    text(c, 'WANGAN  STATION', 221, 165, 38, '#92e4fc', 'left')
    rect(c, '#ffce24', 666, 12, 282, h - 24)
    text(c, '改札 ↑', 808, 123, 70, '#102038')
  })
  t.highway = paint(880, 218, (c, w, h) => {
    rect(c, '#fff', 0, 0, w, h, 16)
    rect(c, '#1259a1', 7, 7, w - 14, h - 14, 12)
    text(c, '湾岸駅', 34, 113, 91, '#fff', 'left')
    text(c, 'Wangan Sta.', 36, 178, 47, '#d3f8ff', 'left')
    text(c, '↑', 462, 160, 145, '#fff')
    rect(c, '#fff', 586, 25, 5, h - 50)
    text(c, '臨海通り', 724, 98, 50, 'white')
    text(c, 'RINKAI  AVE.', 724, 152, 29, '#e4f8ff')
  })
  t.cargo = paint(560, 188, (c, w, h) => {
    rect(c, '#143354', 0, 0, w, h)
    rect(c, '#ffc123', 0, 0, 40, h)
    text(c, '湾岸急送', 295, 106, 86, 'white')
    text(c, 'EXPRESS    /    07', 298, 159, 34, '#ffc83b')
  })
  t.windshield = paint(440, 172, (c, w, h) => {
    rect(c, gradient(c, 0, h, '#7bc9ea', '#274a6f', '#182c47'), 0, 0, w, h)
    for (let x = -180; x < 500; x += 118) {
      c.fillStyle = '#ffffff1e'
      c.beginPath()
      c.moveTo(x, 0)
      c.lineTo(x + 44, 0)
      c.lineTo(x + 166, h)
      c.lineTo(x + 122, h)
      c.fill()
    }
    rect(c, '#0d1728', 0, 0, w, 8)
  })
}
// The vans in each queue are jammed bumper to bumper. A truck takes the
// entire span of a queue, with its cab and box at the same roof height.
function traffic(world, parent, roof, i) {
  const g = group(parent)
  const shell = new Batch(g, world.unit, world.lit, 260)
  const led = new Batch(g, world.unit, world.led, 72)
  const wheels = new Batch(g, new T.CylinderGeometry(0.5, 0.5, 1, 14), world.lit, 56)
  const length = roof.end - roof.start
  const truck = roof.truck
  const count = truck ? 1 : Math.round(length / 6.28)
  const size = length / count
  const h = deck + roof.height
  for (let n = 0; n < count; n++) {
    const front = -n * size
    const cab = truck ? 3.17 : size
    const body = truck ? 0xee4325 : colors[(roof.paint + n + 2 * i) % colors.length]
    const box = (x, y, z, w, dy, d, c, rx = 0, ry = 0, rz = 0) =>
      shell.add(x, y, front - z, w, dy, d, c, rx, ry, rz)
    const lamp = (x, y, z, w, dy, d, c) => led.add(x, y, front - z, w, dy, d, c)
    // Recessed windshield, divided grille, lights, mirrors and axles.
    box(0, 0.48, size / 2, 1.91, 0.5, size - 0.12, tire)
    box(0, 0.85, cab / 2, 2.085, 0.98, cab - 0.056, body)
    box(0, h - 0.52, cab / 2 + 0.08, 2, 1, cab - 0.25, body)
    box(0, 0.445, 0.07, 2.1, 0.174, 0.16, chrome)
    box(0, 0.79, 0.032, 1.14, 0.436, 0.061, dark)
    for (let k = 0; k < 4; k++) box(0, 0.64 + 0.084 * k, -0.01, 1.03, 0.02, 0.035, chrome)
    box(0, 0.45, -0.039, 0.406, 0.185, 0.03, white)
    box(0, 1.058, 0.053, 2.066, 0.069, 0.14, body)
    world.panel(g, 'windshield', 0, (1.11 + h - 0.15) / 2, front - 0.046, 1.883, h - 1.26, -0.102)
    box(0, h - 0.094, 0.102, 2.07, 0.186, 0.242, body)
    for (const side of [-1, 1]) {
      box(side * 0.797, 0.823, 0.009, 0.438, 0.235, 0.097, dark)
      lamp(side * 0.785, 0.847, -0.054, 0.362, 0.12, 0.034, 0xfffddb)
      lamp(side * 0.964, 0.708, -0.057, 0.097, 0.055, 0.03, 0xffb300)
      box(side * 1.07, 1.38, 0.48, 0.226, 0.15, 0.09, dark)
      box(side * 1.183, 1.47, 0.5, 0.127, 0.271, 0.145, body)
      box(side * 1.006, h - 0.545, cab / 2, 0.032, 0.661, cab - 0.56, 0x263e5f)
      box(side * 1.048, 0.772, cab / 2, 0.032, 0.097, cab - 0.062, white)
      for (let p = 1.2; p < cab - 0.5; p += 1.36) box(side * 1.025, h - 0.545, p, 0.048, 0.701, 0.091, body)
      for (const a of truck ? [1.14, 3.55, size - 2.24, size - 1.25] : [1, size - 1]) {
        wheels.add(side * 0.942, 0.446, front - a, 0.897, 0.268, 0.897, tire, 0, 0, PI / 2)
        wheels.add(side * 1.083, 0.446, front - a, 0.488, 0.028, 0.488, chrome, 0, 0, PI / 2)
        wheels.add(side * 1.1, 0.446, front - a, 0.202, 0.034, 0.202, dark, 0, 0, PI / 2)
      }
    }
    if (truck) {
      const mid = (cab + size) / 2
      box(0, 1.62, mid, 2.11, 2.06, size - cab - 0.08, 0x8497aa)
      for (const side of [-1, 1]) {
        for (let z = cab + 0.13; z < size; z += 0.31) box(side * 1.057, 1.65, z, 0.043, 1.9, 0.049, chrome)
        world.panel(g, 'cargo', side * 1.086, 1.6, front - mid, 4.2, 1.41, 0, (side * PI) / 2)
        lamp(side * 0.83, h - 0.1, 0.014, 0.195, 0.086, 0.06, gold)
      }
      world.panel(g, 'cargo', 0, h - 0.187, front + 0.032, 1.21, 0.385)
    }
    // Painted roof rails line up with two adjacent slots on the five-lane HUD.
    box(0, h - 0.055, size / 2, laneWidth * 2, 0.11, size - 0.025, truck ? 0x316682 : body)
    for (const side of [-1, 1]) {
      box(side * 0.99, h + 0.032, size / 2, 0.063, 0.071, size - 0.026, dark)
      lamp(side * 0.987, h + 0.074, size / 2, 0.046, 0.014, size - 0.047, 0x9dfff6)
      for (let p = 1; p <= 3; p++)
        box(side * p * 0.213, h + 0.007, size / 2, 0.038, 0.019, size - 0.7, truck ? 0x4287a0 : body)
    }
    for (let p = 0.28; p < size; p += 1.02) box(0, h + 0.019, p, 0.035, 0.016, 0.396, white)
    if (!truck) {
      box(0, h + 0.016, 1.18, 1.408, 0.028, 1.17, dark)
      box(0, h + 0.034, 1.18, 1.315, 0.019, 1.056, 0x365779)
      for (const x of [-0.38, -0.25, 0.38]) box(x, h + 0.05, 1.18, 0.049, 0.009, 1.056, 0x587697, 0, 0.28)
      for (const side of [-1, 1]) {
        box(0.841 * side, h + 0.071, size * 0.49, 0.044, 0.057, size - 1.4, chrome)
        for (const z of [0.83, size - 0.9]) box(0.841 * side, h + 0.039, z, 0.067, 0.082, 0.16, dark)
      }
    }
  }
  // A continuous takeoff zone marks the last part of each roof.
  // A dark backing keeps the chevrons legible on yellow and white vehicles.
  shell.add(0, h + 0.038, -length + 1.75, 1.496, 0.051, 3.46, dark)
  shell.add(0, h + 0.055, -length + 0.27, 2.03, 0.058, 0.54, tire)
  for (let j = -4; j <= 4; j++)
    led.add(j * 0.218, h + 0.092, -length + 0.27, 0.106, 0.014, 0.532, gold, 0, 0.36)
  for (const s of [-1, 1]) {
    led.add(s * 0.954, h + 0.09, -length + 3.3, 0.12, 0.046, 6.6, gold)
    for (let k = 0; k < 3; k++)
      led.add(s * 0.307, h + 0.088, -length + 1.21 + 0.77 * k, 0.726, 0.039, 0.173, gold, 0, -s * 0.59)
  }
  shell.update()
  led.update()
  wheels.update()
  return g
}

function avenue(world, parent, length) {
  const city = group(parent)
  const b = new Batch(city, world.unit, world.lit, 120)
  const lights = new Batch(city, world.unit, world.led, 32)
  const sky = paint(4, 512, (c, w, h) =>
    rect(c, gradient(c, 0, h, '#298adc', '#88def9', '#ffe0ae'), 0, 0, w, h),
  )
  sky.side = T.BackSide
  sky.fog = false
  sky.map.repeat.y = 2.27
  sky.map.offset.y = -1.14
  const dome = new T.Mesh(new T.SphereGeometry(107, 32, 18), sky)
  city.add(dome)
  const sun = new T.Mesh(
    new T.SphereGeometry(5.6, 22, 14),
    new T.MeshBasicMaterial({ color: 0xfff6cf, fog: false }),
  )
  dome.add(sun)
  sun.position.set(-12, 22, -86)
  b.add(0, -0.14, -length / 2, 13.4, 0.27, length + 16, asphalt)
  // Station facade above the transfer from the final vehicle.
  const z = -length
  b.add(0, deck + 6.68, z - 3, 22, 4.34, 6, 0xd6e1de)
  b.add(0, deck + 4.45, z - 0.31, 22, 0.36, 2.6, dark)
  b.add(0, deck + 4.36, z + 0.997, 22, 0.087, 0.07, 0x1fdadb)
  b.add(0, deck - 1.03, z - 1.21, 8, 2.043, 2.41, 0x53647b)
  b.add(0, deck - 0.16, z, 7.7, 0.27, 0.14, gold)
  for (const s of [-1, 1]) {
    b.add(s * 7.35, deck + 0.82, z - 1, 7, 7.1, 2, 0x435979)
    world.panel(city, 'roadGlass', s * 7.35, deck + 0.83, z + 0.01, 6.74, 6.4)
    b.add(s * 3.76, deck + 1.84, z + 0.15, 0.51, 4.91, 0.63, chrome)
    lights.add(s * 3.76, deck + 1.84, z + 0.49, 0.26, 4.89, 0.04, 0x75fff2)
    for (let k = 0; k < 5; k++)
      b.add(s * (5.18 + 1.174 * k), deck + 6.36, z + 0.02, 1.013, 2.33, 0.068, 0x587998)
  }
  world.panel(city, 'wangan', 0, deck + 5.89, z + 0.12, 8.5, 1.738)
  for (let j = 0; j < 3; j++) {
    const d = -32 - j * 69
    const x = j === 1 ? 1.62 : -0.91
    b.add(0, 8.02, d, 13.7, 0.26, 0.186, chrome)
    b.add(x, 7.63, d, 5.83, 1.52, 0.212, dark)
    world.panel(city, 'highway', x, 7.63, d + 0.111, 5.77, 1.43)
    for (const s of [-1, 1]) {
      b.add(6.28 * s, 4.1, d, 0.187, 8.21, 0.18, chrome)
      b.add(4.82 * s, 7.43, d, 1.57, 0.61, 0.41, dark)
      for (let k = -1; k < 2; k++)
        lights.add(4.82 * s + 0.43 * k, 7.44, d + 0.226, 0.296, 0.29, 0.05, k === 1 ? 0xff4521 : 0x344456)
    }
  }
  b.update()
  lights.update()
  for (let i = 0; i < 14; i++) {
    const z = -8 - i * 16
    const chunk = group(city)
    world.chunks.push({ z, object: chunk })
    const blocks = new Batch(chunk, world.unit, world.lit, 110)
    const box = (x, y, d, w, h, l, c) => blocks.add(x, y, z + d, w, h, l, c)
    for (const s of [-1, 1]) {
      box(6.66 * s, 0.076, 0, 0.73, 0.19, 16, chrome)
      box(6.25 * s, 0.56, 0, 0.093, 0.36, 16, 0x8a94af)
      box(6.25 * s, 0.83, 0, 0.104, 0.095, 16, chrome)
      box(5.96 * s, 0.013, 0, 0.152, 0.015, 16, gold)
      for (let k = -6; k <= 6; k += 4) {
        box(6.25 * s, 0.46, k, 0.1, 0.91, 0.13, chrome)
        for (const lane of [1.6, 4]) box(s * lane, 0.008, k, 0.12, 0.014, 2.29, white)
      }
      const h = 9 + 19 * Math.abs(cos(19 * i + 4 * s)),
        x = s * (10.45 + Math.abs(sin(i * 8)) * 2.2)
      box(x, h / 2, 0, 6, h, 15.47, 0x516a87)
      world.panel(chunk, 'roadGlass', x - 3.02 * s, h / 2, z, 15.2, h - 0.8, 0, (-s * PI) / 2)
      world.panel(chunk, 'roadGlass', x, h / 2, z + 7.75, 5.85, h - 0.71)
      box(x, h + 0.52, 0, 2.87, 1.12, 3.6, chrome)
      box(x, h + 2.13, 0, 0.102, 3.37, 0.095, dark)
      box(x - 3.1 * s, 3.03, 0, 0.51, 1.063, 15.8, [0xe35933, 0xffb331, 0x288ea1][i % 3])
      box(s * 6.73, 3.26, 1, 0.118, 6.63, 0.144, dark)
      box(s * 5.95, 6.58, 1, 1.63, 0.094, 0.13, dark)
      box(s * 5.44, 6.52, 1, 0.76, 0.087, 0.32, white)
    }
    blocks.update()
  }
  return dome
}

// Shared batches let dozens of creatures reach up from between the vehicles.
class Horde {
  constructor(world, g) {
    this.bulk = new Batch(g, new T.DodecahedronGeometry(0.5, 0), world.lit, 540)
    this.spikes = new Batch(g, new T.ConeGeometry(0.5, 1, 6), world.lit, 830)
    this.light = new Batch(g, world.unit, world.led, 400)
    this.shade = new Batch(g, new T.CircleGeometry(0.5, 10), world.crowd.shadows.mesh.material, 96)
  }
  update(r, occupied) {
    const bulk = this.bulk,
      fang = this.spikes,
      led = this.light
    const parts = [bulk, fang, led, this.shade]
    for (const b of parts) b.reset()
    // Four offset rows across the asphalt. Leave each vehicle's footprint clear.
    const first = Math.floor(r.distance / 3.2) - 1
    for (let n = first; n < first + 15; n++) {
      for (let j = -2; j <= 2; j++) {
        const seed = n * 1.337 + j * 4.65
        const d = n * 3.2 + sin(seed) * 1.19
        if (d > r.stage.roadLength - 0.65) continue
        const x = j * 2.27 + 0.48 * cos(seed * 5)
        if (occupied.some((v) => Math.abs(x - v.x) < 1.77 && d > v.start - 0.55 && d < v.end + 0.55)) continue
        const t = seed * 9 + r.elapsed * 6,
          z = -d
        const y = 1.18 + 0.17 * sin(t) + 0.21 * sin(seed * 2.41)
        const hide = n % 2 ? 0x423259 : 0x50294b
        const bone = 0xffc76b
        this.shade.add(x, 0.029, z, 1.68, 1.96, 1, undefined, -PI / 2)
        bulk.add(x, 0.49, z - 0.21, 1.41, 1.29, 1.18, hide)
        bulk.add(x, y, z, 1.37, 1.14, 1.27, 0x201b39)
        bulk.add(x, y + 0.036, z + 0.24, 1.18, 0.87, 1.18, hide, -0.69)
        bulk.add(x, y + 0.094, z + 0.54, 0.94, 0.6, 0.81, 0x1b0b26, -0.66)
        for (const s of [-1, 1]) {
          fang.add(x + s * 0.52, y + 0.574, z - 0.084, 0.25, 0.65, 0.273, bone, -0.47, 0, -s * 0.52)
          led.add(x + s * 0.229, y + 0.407, z + 0.587, 0.311, 0.127, 0.164, 0xff4510, -0.66, 0, 0.38 * s)
          for (let k = 1; k <= 2; k++) {
            fang.add(
              x + s * (0.165 * k - 0.066),
              y + 0.219,
              z + 0.819,
              0.133,
              0.247,
              0.13,
              0xffefbc,
              PI - 0.71,
            )
          }
          const arm = y - 0.31 + s * cos(t) * 0.32
          bulk.add(x + s * 0.704, arm, z + 0.05, 0.396, 1.37, 0.45, hide, 0.4, 0, -s * 0.25)
          bulk.add(x + s * 0.814, arm + 0.593, z + 0.36, 0.44, 0.48, 0.42, 0x251838)
          fang.add(x + s * 0.818, arm + 0.855, z + 0.44, 0.224, 0.478, 0.26, bone, 0.65, 0, s * 0.38)
        }
      }
    }
    for (const b of parts) b.update()
  }
}

export class Road {
  constructor(world, race) {
    const g = (this.root = group(world.scene))
    g.position.y = stairEye(-2) - deck
    signs(world)
    this.dome = avenue(world, g, race.stage.roadLength)
    this.convoys = race.roofs.map((roof, i) => traffic(world, g, roof, i))
    this.horde = new Horde(world, g)
  }
  update(world, r) {
    const d = r.distance
    const left = r.stage.roadLength - d
    this.root.visible = left > -4
    if (!this.root.visible) return null
    const outdoor = smooth((left + 2) / 10)
    world.scene.fog.color.lerp(day, outdoor)
    world.scene.fog.far += 25 * outdoor
    world.scene.fog.near = 5.5 + 6 * outdoor
    this.dome.position.z = -d
    const occupied = []
    let height = 0
    r.roofs.forEach((roof, i) => {
      const shift = roofOffset(r.roofs, i, d)
      const start = roof.start + shift,
        end = roof.end + shift
      const g = this.convoys[i]
      g.visible = d >= start - 65 && d < end + 6
      if (!g.visible) return
      const x = roofCenter(roof)
      g.position.set(x, 0, -start)
      occupied.push({ x, start, end })
      if (roof.truck)
        height += roof.height * smooth((d - roof.start + 4) / 6) * smooth((roof.end + 4 - d) / 6)
    })
    this.horde.update(r, occupied)
    return { height, pitch: 0.29 * smooth((left + 1) / 8) }
  }
}
