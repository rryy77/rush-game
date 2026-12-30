import * as T from 'three'
import { drawKids } from './stairs.js'
import { Drone } from './drone.js'
import { Batch } from './models.js'
import { laneWidth, runnerLane, clamp } from './race.js'

const { PI, sin, cos } = Math
const red = 0xf62619,
  lacquer = 0xb7121c,
  rubber = 0x13182a,
  chrome = 0xcedde8
const glass = 0x193555,
  trim = 0x394861
function group(parent) {
  const node = new T.Group()
  parent.add(node)
  return node
}

// Cross-sections of the body and glasshouse, from the rear bumper to the nose.
function shell(parent, profiles, color) {
  const vertices = [],
    faces = []
  for (const [x, bottom, top, width, roof] of profiles) {
    const i = vertices.length / 3
    vertices.push(x, bottom, -width, x, bottom, width, x, top, roof, x, top, -roof)
    if (i)
      for (let j = 0; j < 4; j++) {
        const a = i + j,
          b = i + ((j + 1) % 4)
        faces.push(a - 4, a, b, a - 4, b, b - 4)
      }
  }
  const i = vertices.length / 3 - 4
  faces.push(0, 1, 2, 0, 2, 3, i, i + 2, i + 1, i, i + 3, i + 2)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(faces)
  const body = geo.toNonIndexed()
  body.computeVertexNormals()
  parent.add(new T.Mesh(body, new T.MeshLambertMaterial({ color })))
}

function coupe(world) {
  const car = group(world.actors)
  const body = new Batch(car, world.unit, world.lit, 64)
  const lamps = new Batch(car, world.unit, world.led, 10)
  shell(
    car,
    [
      [-2.48, 0.23, 0.71, 0.79, 0.79],
      [-2.15, 0.17, 0.89, 0.9, 0.86],
      [-1.48, 0.17, 0.88, 0.92, 0.87],
      [1.47, 0.17, 0.81, 0.92, 0.89],
      [2.32, 0.22, 0.66, 0.87, 0.83],
      [2.52, 0.28, 0.54, 0.78, 0.75],
    ],
    red,
  )
  shell(
    car,
    [
      [-1.75, 0.84, 0.86, 0.85, 0.84],
      [-0.92, 0.82, 1.31, 0.86, 0.71],
      [0.26, 0.8, 1.31, 0.87, 0.71],
      [1.21, 0.79, 0.82, 0.86, 0.855],
    ],
    glass,
  )
  body.add(-0.34, 1.32, 0, 1.27, 0.067, 1.48, red)
  body.add(0, 0.19, 0, 4.91, 0.118, 1.79, rubber)
  body.add(2.52, 0.39, 0, 0.032, 0.2, 1.12, rubber)
  body.add(2.546, 0.371, 0, 0.036, 0.145, 0.45, chrome)
  for (const side of [-1, 1]) {
    body.add(-1.33, 1.085, side * 0.79, 1.02, 0.092, 0.12, red, 0.3 * side, 0, 0.5)
    body.add(0.73, 1.075, side * 0.794, 1.14, 0.075, 0.099, red, -0.28 * side, 0, -0.48)
    body.add(-0.52, 1.07, side * 0.803, 0.092, 0.53, 0.045, rubber, -side * 0.29, 0, -0.08)
    body.add(-0.07, 0.821, side * 0.877, 2.49, 0.043, 0.049, rubber, 0, 0, -0.019)
    body.add(-0.05, 0.37, side * 0.925, 2.43, 0.112, 0.022, lacquer)
    body.add(-0.05, 0.425, side * 0.94, 2.42, 0.028, 0.021, chrome)
    body.add(-0.58, 0.71, side * 0.91, 0.235, 0.049, 0.028, chrome)
    body.add(0.84, 0.896, side * 0.937, 0.19, 0.089, 0.247, rubber)
    body.add(0.86, 0.935, side * 0.99, 0.19, 0.095, 0.167, red)
    body.add(2.28, 0.578, side * 0.775, 0.397, 0.16, 0.209, rubber, 0, 0.26 * side, -0.18)
    lamps.add(2.3, 0.58, side * 0.81, 0.359, 0.097, 0.194, 0xfff5bd, 0, 0.28 * side, -0.2)
    lamps.add(2.46, 0.587, side * 0.62, 0.076, 0.092, 0.375, 0xfffadd, 0, 0.09 * side, -0.46)
    body.add(-2.32, 0.585, side * 0.82, 0.31, 0.18, 0.16, 0x650d20)
    lamps.add(-2.348, 0.63, side * 0.896, 0.26, 0.06, 0.057, 0xff3d25)
    body.add(-2.21, 0.96, side * 0.6, 0.065, 0.22, 0.055, rubber)
  }
  body.add(-2.24, 1.08, 0, 0.28, 0.078, 1.93, red, 0, 0, -0.1)
  body.update()
  lamps.update()
  const tire = new T.CylinderGeometry(0.355, 0.355, 0.22, 22)
  const hub = new T.CylinderGeometry(0.239, 0.239, 0.235, 18)
  const tirePaint = new T.MeshLambertMaterial({ color: rubber })
  const hubPaint = new T.MeshLambertMaterial({ color: trim })
  const wheels = []
  for (const x of [-1.62, 1.62])
    for (const side of [-1, 1]) {
      const wheel = group(car)
      wheel.position.set(x, 0.357, side * 0.845)
      for (const mesh of [new T.Mesh(tire, tirePaint), new T.Mesh(hub, hubPaint)]) {
        mesh.rotation.x = PI / 2
        wheel.add(mesh)
      }
      const rim = new Batch(wheel, world.unit, world.lit, 8)
      for (let j = 0; j < 6; j++) {
        const a = (j * PI) / 3
        rim.add(0.139 * cos(a), 0.139 * sin(a), side * 0.125, 0.19, 0.05, 0.023, chrome, 0, 0, a + 0.17)
      }
      rim.add(0, 0, side * 0.132, 0.124, 0.124, 0.032, chrome)
      rim.add(0, 0, side * 0.155, 0.07, 0.07, 0.02, rubber)
      rim.update()
      wheels.push(wheel)
    }
  return { car, wheels }
}

export class Incidents {
  constructor(world, events) {
    this.crowd = world.crowd
    if (events.includes('car')) Object.assign(this, coupe(world))
    if (events.includes('drone')) this.drone = new Drone(world)
    const sign = (this.sign = group(world.actors))
    const border = new Batch(sign, world.unit, world.lit, 28)
    border.add(0, 0, 0, 5.42, 1.135, 0.19, rubber)
    border.add(0, 0, 0.097, 5.31, 1.017, 0.018, trim)
    world.panel(sign, 'timetable', 0, 0, 0.114, 5.24, 0.958)
    for (const side of [-1, 1]) {
      border.add(0, side * 0.554, 0.077, 5.45, 0.044, 0.092, chrome)
      border.add(side * 2.69, 0, 0.111, 0.045, 1.085, 0.055, chrome)
      border.add(side * 1.97, 0.58, 0, 0.18, 0.152, 0.128, trim)
    }
    border.add(0, -0.505, 0.124, 5.32, 0.06, 0.055, 0xff4631)
    border.update()
    this.glints = new Batch(world.actors, world.unit, world.led, 64)
  }
  update(row, race) {
    if (this.car) this.car.visible = row?.kind === 'car'
    this.sign.visible = row?.kind === 'sign'
    this.glints.reset()
    const eta = row ? (row.at - race.distance) / race.stage.speed : 0
    this.drone?.update(row, eta, race.elapsed)
    if (row) {
      const t = row.approach - eta
      if (row.kids) drawKids(this.crowd, row, race, eta)
      if (this.car?.visible) this.drive(row, eta, t)
      if (this.sign.visible) this.drop(row, t)
      if (row.runner) this.sprint(row, eta, race.elapsed)
    }
    this.glints.update()
  }
  drive(row, eta, t) {
    // The car slides in sideways, braking as its bumper sweeps across lane five.
    const x = -eta * (1.55 + 10.3 * eta ** 3)
    const z = -row.at - 0.13 - eta * 5.3
    this.car.position.set(x, 0.008 * sin(42 * t), z)
    this.car.rotation.set(0.026 * sin(14 * t), -0.29 * clamp(eta * 2), 0.014 * sin(11 * t))
    for (const wheel of this.wheels) wheel.rotation.z = -x / 0.355
    this.crowd.shadows.add(x, 0.018, z, 5.85, 2.35, 1, undefined, -PI / 2, 0, this.car.rotation.y)
    for (let j = 0; j < 12; j++) {
      const age = (t * 2.4 + j * 0.31) % 1
      const size = 0.11 + age * 0.44
      this.crowd.spheres.add(
        x - 1.8 - age * 1.8,
        0.09 + age * 0.36,
        z + 0.79 + sin(j) * 0.16 - age * 0.53,
        size,
        size * 0.78,
        size,
        j % 2 ? 0xaab4c5 : 0xc3cbd8,
      )
    }
    for (let j = 0; j < 8; j++) {
      const u = (j * 0.41 + t * 4) % 1
      this.glints.add(
        x - 1.77 - u * 1.56,
        0.074 + u * 0.32 * sin(j),
        z + 0.93 - u * 0.42,
        0.23,
        0.024,
        0.022,
        0xffb12d,
        0,
        -0.2,
        -0.1,
      )
    }
  }
  drop(row, t) {
    const fall = 0.48
    const u = clamp(t / fall)
    const bounce = Math.max(0, t - fall)
    const side = row.at % 2 < 1 ? 1 : -1
    const angle = side * (0.11 * sin(u * PI) + 0.061 * cos(24 * bounce) * u)
    const y = 3.017 - 1.4 * u * u + 0.148 * Math.abs(sin(19 * bounce)) * Math.exp(-4 * bounce)
    const z = -row.at - 0.12
    this.sign.position.set(0, y, z)
    this.sign.rotation.set(0.09 * sin(14 * t), 0.016 * sin(13 * t), angle)
    for (const s of [-1, 1]) {
      const end = y + 0.6 + s * 1.97 * sin(angle)
      this.crowd.cubes.add(s * 1.97, (end + 3.73) / 2, z, 0.036, Math.max(0.02, 3.73 - end), 0.042, rubber)
      this.crowd.cubes.add(s * 1.97, 3.61, z, 0.3, 0.13, 0.27, trim)
      // Bursts of hot fragments at the broken brackets and at the cable stop.
      for (let i = 0; i < 18; i++) {
        const age = t - i * 0.009 - (i > 9 ? 0.34 : 0)
        if (age < 0 || age > 0.49) continue
        const v = cos(11 * i) * 3
        const h = (i > 9 ? 2.25 : 3.5) - 5.8 * age * age - age * (1 + sin(i))
        this.glints.add(
          1.97 * s + v * age,
          h,
          z + 0.2 + age * (1 + sin(i * 8)),
          0.018,
          0.078 + 0.032 * sin(i),
          0.018,
          i % 3 ? 0xffbc27 : 0xfff0af,
          0,
          0,
          Math.atan2(v, 1 + age * 11),
        )
      }
    }
    this.crowd.shadows.add(0, 0.018, z, 6.4, 0.47 + 0.56 * u, 1, undefined, -PI / 2)
  }
  sprint(row, eta, time) {
    const x = runnerLane(row, eta) * laneWidth
    const z = -row.at - eta * row.runner.speed
    const turn = runnerLane(row, eta - 0.025) - runnerLane(row, eta + 0.025)
    this.crowd.person(x, z, 8, time * 2.95, false, 0.75 * turn, false, true)
    // Loose pages follow the runner's previous positions through each swerve.
    for (let i = 0; i < 10; i++) {
      const age = (time * 1.27 + i * 0.19) % 1
      const px = runnerLane(row, eta + 0.28 * age) * laneWidth - 0.28 + age * sin(i * 21) * 0.83
      const py = 0.65 + 1.55 * age + 0.32 * sin(age * 7 + i)
      this.crowd.cubes.add(
        px,
        py,
        z - 0.3 - 2.2 * age,
        0.18,
        0.24,
        0.008,
        i % 4 ? 0xfff9e6 : 0xffdf81,
        age * 12 + i,
        i + age * 6,
        age * 4,
      )
    }
  }
}
