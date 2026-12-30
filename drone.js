import * as T from 'three'
import { Batch } from './models.js'
import { clamp, smooth, laneWidth, lanes, outsideBlast } from './race.js'

const { PI, sin, cos } = Math
const black = 0x152138,
  orange = 0xff6b15,
  white = 0xe6edf4,
  gold = 0xffb815
function group(parent) {
  const n = new T.Group()
  parent.add(n)
  return n
}
function mesh(parent, geometry, material) {
  const part = new T.Mesh(geometry, material)
  parent.add(part)
  return part
}

export class Drone {
  constructor(world) {
    const root = (this.root = group(world.actors))
    const body = (this.body = group(root))
    const shell = new Batch(body, world.unit, world.lit, 32)
    const lights = (this.lights = new Batch(body, world.unit, world.led, 12))
    shell.add(0, 0, 0, 1, 0.27, 0.61, black)
    shell.add(0, 0.137, 0, 0.84, 0.105, 0.54, white)
    shell.add(0, 0.204, 0, 0.49, 0.054, 0.37, orange)
    shell.add(0, -0.071, 0.305, 0.52, 0.17, 0.078, 0x080f1c)
    lights.add(0, -0.066, 0.349, 0.302, 0.075, 0.025, 0xff4127)
    this.rotors = []
    const disc = new T.CircleGeometry(0.389, 24)
    const rotorShade = new T.MeshBasicMaterial({
      color: 0x0e2446,
      opacity: 0.29,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    })
    for (const s of [-1, 1]) {
      shell.add(s * 0.29, -0.214, 0, 0.069, 0.254, 0.469, black, 0, 0, s * 0.26)
      shell.add(s * 0.36, -0.342, 0, 0.109, 0.066, 0.74, orange)
      shell.add(s * 0.43, 0, 0.28, 0.151, 0.186, 0.127, orange)
      for (const f of [-1, 1]) {
        shell.add(0.637 * s, 0.026, 0.257 * f, 0.725, 0.107, 0.119, white, 0, -s * f * 0.55)
        shell.add(0.915 * s, 0.084, 0.455 * f, 0.203, 0.231, 0.198, black)
        lights.add(0.915 * s, 0.078, 0.455 * f, 0.215, 0.067, 0.211, s === 1 ? 0x24f9ff : 0xff4730)
        const hub = group(body)
        hub.position.set(0.915 * s, 0.231, 0.455 * f)
        mesh(hub, disc, rotorShade).rotation.x = -PI / 2
        const blades = new Batch(hub, world.unit, world.lit, 5)
        blades.add(0, 0, 0, 0.79, 0.038, 0.068, black)
        blades.add(0, 0, 0, 0.068, 0.038, 0.79, black)
        for (const p of [-1, 1]) blades.add(p * 0.35, 0, 0, 0.071, 0.043, 0.072, gold)
        blades.update()
        this.rotors.push(hub)
      }
    }
    shell.update()
    lights.update()
    const bomb = (this.bomb = group(root))
    const orb = mesh(
      bomb,
      new T.SphereGeometry(0.306, 18, 14),
      new T.MeshLambertMaterial({ color: 0x1d263c }),
    )
    orb.scale.y = 1.07
    const ring = new T.TorusGeometry(0.292, 0.03, 7, 24)
    const band = new T.MeshBasicMaterial({ color: 0xff6223 })
    for (const s of [-1, 1]) {
      const stripe = mesh(bomb, ring, band)
      stripe.rotation.x = PI / 2
      stripe.position.y = s * 0.109
    }
    const cap = new Batch(bomb, world.unit, world.lit, 3)
    cap.add(0, 0.309, 0, 0.216, 0.155, 0.206, black)
    cap.add(0, 0.386, 0, 0.138, 0.08, 0.131, gold)
    cap.update()
    this.fuse = mesh(bomb, new T.SphereGeometry(0.059, 10, 7), new T.MeshBasicMaterial({ color: 0xff561d }))
    this.fuse.position.set(0, 0, 0.297)
    const wash = new T.MeshBasicMaterial({
      color: 0xff2919,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
    this.zone = new Batch(root, world.unit, wash, 4)
    this.marks = new Batch(root, world.unit, world.led, 76)
    this.blast = mesh(
      root,
      new T.TorusGeometry(1, 0.051, 7, 36),
      new T.MeshBasicMaterial({ color: 0xffb724 }),
    )
    this.blast.rotation.x = PI / 2
  }
  update(row, eta, time) {
    this.root.visible = row?.kind === 'drone'
    if (!this.root.visible) return
    const lane = row.target
    const x = lane * laneWidth,
      z = -row.at - 0.38
    const side = lane > 0 ? -1 : 1
    const approach = smooth((eta - 0.82) / 0.42)
    const exit = smooth((0.66 - eta) / 0.61)
    this.body.position.set(
      x + side * (approach * 2 + exit * 3.85),
      2.713 + 0.066 * sin(time * 14) + exit * 0.28,
      z - 0.28 - approach * 3.6 + exit * 1.5,
    )
    this.body.rotation.set(
      0.087 * sin(11 * time),
      -0.39 * side * (approach - exit),
      side * (0.24 * approach - 0.48 * exit),
    )
    this.rotors.forEach((hub, i) => (hub.rotation.y = (i % 2 ? -1 : 1) * time * 68))
    const drop = clamp((0.79 - eta) / 0.63)
    const height = 2.15 - 1.83 * drop * drop
    this.bomb.visible = eta > 0.16
    this.bomb.position.set(
      eta > 0.79 ? this.body.position.x : x,
      height,
      z - 0.28 * (1 - drop) - 3.6 * approach,
    )
    this.bomb.rotation.z = 0.46 * sin(drop * 6)
    this.fuse.scale.setScalar(1.2 + 0.55 * sin(38 * time))
    this.marks.reset()
    this.zone.reset()
    this.zone.mesh.material.opacity = 0.28 + 0.17 * sin(30 * time)
    for (const l of lanes) {
      if (outsideBlast(row, l)) continue
      const cx = l * laneWidth
      this.zone.add(cx, 0.018, z, 0.99, 0.02, 2.28)
      for (const s of [-1, 1]) {
        this.marks.add(cx, 0.041, z + s * 1.1, 1, 0.024, 0.069, 0xff381b)
        this.marks.add(cx + s * 0.481, 0.044, z, 0.042, 0.023, 2.16, 0xff481c)
        this.marks.add(cx, 0.045, z, 0.088, 0.025, 1.175, 0xff9b23, 0, s * 0.61)
      }
    }
    const u = clamp((0.16 - eta) / 0.16)
    this.blast.visible = u > 0
    if (u > 0) {
      const center = (-row.safeLane * laneWidth) / 4
      const spread = x + (center - x) * smooth(u)
      this.blast.position.set(spread, 0.131, z)
      this.blast.scale.set(0.27 + u * (2 * laneWidth - 0.27), 0.23 + u * 0.94, 1.48)
      for (let i = 0; i < 28; i++) {
        const a = i * 2.4,
          rad = (0.16 + 0.95 * u) * (0.8 + 0.37 * sin(4 * i))
        this.marks.add(
          spread + cos(a) * rad * (1 + 0.53 * u),
          0.1 + (0.22 + (0.39 * (i % 3)) / 2) * sin(PI * u),
          z + 0.64 * sin(a) * rad,
          0.066,
          0.24 * (1 - u) + 0.044,
          0.062,
          i % 3 ? 0xff5f17 : 0xffdf54,
          0.71 * sin(a),
          0,
          -0.94 * cos(a),
        )
      }
    }
    this.marks.update()
    this.zone.update()
  }
}
