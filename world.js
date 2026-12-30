import * as T from 'three'
import { makeTextures } from './textures.js'
import { Batch, Crowd, makeHands, moveHands } from './models.js'
import { stairLength, stairEye, stairPitch, buildStairs } from './stairs.js'
import { Collapse, floorPanel } from './collapse.js'
import { Road } from './road.js'
import { Entrance } from './entrance.js'
import { Detour, streetX } from './detour.js'
import { Incidents } from './incidents.js'
import { clamp, laneWidth, smooth, walkerZ, visibleWave } from './race.js'

const steel = 0x55637a,
  dark = 0x293550,
  light = 0xdde3e8,
  yellow = 0xffcd14
const { PI, sin, cos } = Math
export class Platform {
  constructor(element) {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')
    if (!gl) throw new Error('WebGL 2 required')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    this.software =
      info && /SwiftShader|llvmpipe|Software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    this.renderer = new T.WebGLRenderer({
      antialias: !this.software,
      powerPreference: 'high-performance',
      alpha: false,
    })
    element.appendChild(this.renderer.domElement)
    this.camera = new T.PerspectiveCamera(68, 1, 0.025, 180)
    this.camera.rotation.order = 'YXZ'
    this.resize()
  }
  resize() {
    const aspect = innerWidth / innerHeight
    this.camera.aspect = aspect
    // Keep the adjacent lane in view even on tall phones.
    const minHorizontal = T.MathUtils.degToRad(46)
    const minVertical = 2 * Math.atan(Math.tan(minHorizontal / 2) / aspect)
    const fov = Math.max(64 / Math.pow(aspect, 0.21), T.MathUtils.radToDeg(minVertical))
    this.camera.fov = T.MathUtils.clamp(fov, 54, 93)
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        1.75,
        Math.sqrt((this.software ? 305000 : 2080000) / (innerWidth * innerHeight)),
      ),
    )
    this.renderer.setSize(innerWidth, innerHeight)
  }
  dispose() {
    const resources = new Set()
    this.scene.traverse((node) => {
      if (node.isInstancedMesh) resources.add(node)
      if (node.geometry) resources.add(node.geometry)
      if (node.material) {
        resources.add(node.material)
        if (node.material.map) resources.add(node.material.map)
      }
    })
    resources.forEach((r) => r.dispose())
    this.camera.clear()
  }
  build(race) {
    if (this.scene) this.dispose()
    const { stage, index } = race
    this.scene = new T.Scene()
    this.scene.background = new T.Color(0x354b66)
    this.scene.fog = new T.Fog(0x405571, 5.5, 21)
    this.scene.add(this.camera)
    const key = new T.DirectionalLight(0xfff5e4, 1.95)
    key.position.set(3, 7, 4)
    const rim = new T.DirectionalLight(0x98ddff, 1.23)
    rim.position.set(-4, 3, -6)
    this.scene.add(key, rim, new T.HemisphereLight(0xe8f6ff, 0xacbad9, 2.04))
    this.lit = new T.MeshLambertMaterial()
    this.led = new T.MeshBasicMaterial({ color: 0xefffff })
    this.actors = new T.Group()
    this.scene.add(this.actors)
    this.crowd = new Crowd(this.actors, this.lit)
    this.hands = makeHands(this.camera, this.lit)
    this.plane = new T.PlaneGeometry()
    this.unit = new T.BoxGeometry()
    this.textures = makeTextures(stage, index)
    if (this.software) Object.values(this.textures).forEach((m) => (m.map.anisotropy = 1))
    this.chunks = []
    this.goal = -stage.distance - 4
    this.gates = []
    this.accent = stage.color
    this.pits = race.rows.filter((row) => row.kind === 'collapse').map((row) => new Collapse(this, row))
    this.stairStart = (stage.entrance ?? 0) * stage.speed + (stage.roadLength ?? 0)
    this.road = stage.roadLength ? new Road(this, race) : null
    this.entrance = stage.entrance ? new Entrance(this, race, this.stairStart) : null
    this.detour = stage.detour ? new Detour(this, race) : null
    if (stage.stairs) buildStairs(this, this.stairStart)
    const platformStart = stage.stairs ? -this.stairStart - stairLength - 6.4 : 8
    for (let z = platformStart, i = 0; z > this.goal - 65; z -= 12.8, i++) {
      this.station(z, i)
    }
    this.carriage(stage.color)
    this.barriers(race.rows)
    this.incidents = stage.events.length ? new Incidents(this, stage.events) : null
    // Train body, the last three metres open into a real carriage.
    for (let j = -8; this.goal + 6.4 * j < 13; j++) {
      if (j === 0) continue
      const z = this.goal + 6.4 * j
      const group = new T.Group()
      this.scene.add(group)
      this.chunks.push({ z, object: group })
      this.panel(group, 'train', 3.94, 1.525, z, 6.4, 3.05, 0, -PI / 2)
      const train = new Batch(group, this.unit, this.lit, 30)
      train.add(4.1, 3.08, z, 0.34, 0.11, 6.4, 0xb4c0ce)
      train.add(4.7, 3.155, z, 1.05, 0.11, 6.4, light)
      train.add(5.1, 3.33, z, 1.32, 0.27, 3.4, 0x94a1b2)
      train.add(3.93, 0.078, z, 0.09, 0.076, 6.4, steel)
      train.add(3.93, 2.8, z, 0.054, 0.055, 6.4, 0xf9eed0)
      for (const side of [-1, 1]) train.add(3.933, 1.39, z + side * 1.092, 0.033, 2.43, 0.038, 0x6b727d)
      train.update()
    }
  }
  panel(parent, key, x, y, z, w, h, rx = 0, ry = 0) {
    const m = new T.Mesh(this.plane, this.textures[key])
    m.scale.set(w, h, 1)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, 0)
    parent.add(m)
    return m
  }
  station(z, i) {
    const group = new T.Group()
    this.chunks.push({ z, object: group })
    this.scene.add(group)
    const batch = new Batch(group, this.unit, this.lit, 200)
    const lights = new Batch(group, this.unit, this.led, 8)
    const box = (x, y, d, w, h, l, c, rz = 0) => batch.add(x, y, z + d, w, h, l, c, 0, 0, rz)
    for (let q of [-3.2, 3.2]) {
      floorPanel(this, group, z + q)
      // Tiled underground passage with illuminated ceiling strips.
      const opening = this.detour?.opening(z + q, 3.2)
      if (opening) opening.sections.push(z + q)
      else {
        if (this.detour) {
          box(-4.61, 1.86, q, 0.18, 3.73, 6.4, 0x9db9c8)
          box(-4.72, 2.73, q, 0.06, 0.31, 6.4, this.accent)
          for (const dx of [-1.5, 1.5]) {
            box(-4.72, 1.55, q + dx, 0.05, 1.62, 2.62, steel)
            box(-4.75, 1.55, q + dx, 0.04, 1.44, 2.48, 0x3a6286)
            box(-4.78, 1.55, q + dx, 0.04, 1.43, 0.064, light)
          }
        }
        this.panel(group, 'wall', -4.5, 1.86, z + q, 6.4, 3.72, 0, PI / 2)
        box(-4.46, 0.11, q, 0.12, 0.22, 6.4, steel)
        box(-3.36, 1.83, q, 0.54, 3.66, 0.57, 0xc8d4df)
        box(-3.36, 0.16, q, 0.595, 0.32, 0.61, dark)
        box(-3.36, 2.46, q, 0.55, 0.33, 0.59, this.accent)
        box(-3.36, 2.2, q, 0.55, 0.07, 0.59, steel)
        box(-3.36, 3.5, q, 0.74, 0.34, 0.8, steel)
      }
      box(-0.22, 3.66, q, 8.63, 0.18, 0.24, 0x44546c)
      for (const x of [-2.68, -1.04, 1.04, 2.68]) {
        box(x, 3.54, q, 0.32, 0.11, 5.9, dark)
        box(x, 3.466, q, 0.253, 0.045, 5.73, 0xe2ffff)
        lights.add(x, 3.43, z + q, 0.185, 0.034, 5.71)
      }
      for (const side of [-1, 1]) {
        box(side * 0.46, 3.62, q, 0.035, 0.1, 6.4, 0x41536a)
        for (let a = 0; a < 5; a++) box(side * (1.64 + a * 0.075), 3.61, q, 0.046, 0.056, 6.38, 0x172338)
      }
    }
    box(1.15, 3.795, 0, 11.5, 0.21, 12.8, 0x637388)
    box(-0.14, 3.695, 0, 1.18, 0.08, 12.8, 0x9faebb)
    box(3.47, 3.34, 0, 0.23, 0.72, 12.8, 0x253850)
    box(3.34, 3.15, 0, 0.04, 0.082, 12.8, this.accent)
    box(4.1, 3.29, 0, 1.3, 0.58, 12.8, 0x121d31)
    const clear = this.detour?.opening(z, 6.4)
    if (!clear) {
      box(-4.31, 1.56, 0, 0.18, 1.13, 2.62, dark)
      this.panel(group, 'sign', -4.21, 1.56, z, 2.55, 1.08, 0, PI / 2)
    }
    const isBoard = i % 2 === 0
    const x = isBoard ? -0.24 : -1.75,
      width = isBoard ? 3.82 : 2.2
    const depth = -1.1
    box(x, 2.89, depth, width + 0.095, 0.805, 0.14, 0x0b1524)
    this.panel(group, isBoard ? 'platform' : 'departures', x, 2.89, z + depth + 0.071, width, 0.724)
    for (const side of [-1, 1]) box(x + side * width * 0.37, 3.432, depth, 0.038, 0.48, 0.041, steel)
    if (!clear && i % 2) {
      box(-3.78, 1.04, 1.72, 1.32, 2.08, 0.76, 0xe5edfe)
      this.panel(group, 'vending', -3.78, 1.04, z + 2.11, 1.32, 2.08)
      box(-3.113, 1.33, 1.72, 0.03, 0.28, 0.71, this.accent)
    } else if (!clear) {
      box(-3.86, 0.54, 1.34, 0.71, 0.14, 2.38, this.accent)
      for (const k of [-1, 1]) box(-3.86, 0.24, 1.34 + k * 0.82, 0.44, 0.5, 0.12, dark)
    }
    lights.update()
    batch.update()
  }
  barriers(rows) {
    rows.forEach((row) => {
      if (row.kind !== 'jump' && row.kind !== 'crouch') return
      const group = new T.Group()
      this.actors.add(group)
      this.gates.push({ group, row })
      const b = new Batch(group, this.unit, this.lit, 20)
      const jump = row.kind === 'jump',
        c = jump ? yellow : 0xf23832
      const y = jump ? 0.52 : 1.46,
        z = -row.at
      for (const s of [-1, 1]) {
        b.add(s * 2.72, 0.064, z, 0.42, 0.128, 0.65, dark)
        b.add(s * 2.72, y / 2, z, 0.117, y, 0.14, steel)
        b.add(s * 2.72, y + 0.226, z, 0.189, 0.244, 0.18, c)
      }
      b.add(0, y, z, 5.62, 0.61, 0.117, dark)
      b.add(0, y + 0.266, z, 5.61, 0.06, 0.142, c)
      this.panel(group, row.kind, 0, y, z + 0.061, 5.6, 0.56)
      if (!jump) b.add(0, y - 0.297, z, 5.64, 0.045, 0.14, c)
      b.update()
    })
  }
  carriage(color) {
    const z = this.goal
    const body = new Batch(this.scene, this.unit, this.lit, 200)
    const box = (x, y, d, w, h, l, c) => body.add(x, y, z + d, w, h, l, c)
    box(5.4, 0.012, 0, 3.16, 0.058, 6.4, 0x74788b)
    box(5.4, 2.85, 0, 3, 0.35, 6.4, light)
    box(5.4, 2.66, 0, 0.38, 0.04, 6.4, 0xffffec)
    box(6.88, 1.46, 0, 0.1, 2.85, 6.4, 0xf9e6d7)
    box(6.818, 1.48, 0, 0.04, 1.15, 1.9, 0x395780)
    box(3.96, 2.74, 0, 0.06, 0.67, 6.4, light)
    box(3.91, 2.9, 0, 0.06, 0.11, 6.4, color)
    for (const s of [-1, 1]) {
      box(3.98, 1.21, s * 2.08, 0.1, 2.46, 2.25, light)
      box(3.92, 0.84, s * 2.08, 0.04, 0.28, 2.25, color)
      box(3.91, 1.77, s * 2.13, 0.044, 1.28, 1.82, dark)
      box(3.88, 1.77, s * 2.13, 0.033, 1.21, 1.75, 0x466696)
      box(3.91, 1.22, s * 0.956, 0.22, 2.44, 0.078, steel)
      box(3.8, 1.22, s * 0.952, 0.055, 2.42, 0.069, yellow)
      box(5.17, 2.29, s * 1.2, 1.9, 0.065, 0.068, steel)
    }
    for (let i = -4; i <= 4; i++) {
      box(5.38, 2.28, i * 0.45, 0.067, 0.05, 0.47, steel)
      box(5.38, 2.145, i * 0.45, 0.029, 0.242, 0.04, 0xfbf5e1)
      box(5.38, 2.015, i * 0.45, 0.032, 0.039, 0.193, white)
      for (let j of [-1, 1]) box(5.38, 2.08, i * 0.45 + 0.084 * j, 0.032, 0.12, 0.029, white)
    }
    box(3.85, 2.628, 0, 0.114, 0.48, 2.12, dark)
    this.panel(this.scene, 'goal', 3.79, 2.628, z, 2.06, 0.455, 0, -PI / 2)
    body.update()
  }
  render(r, board, demo = false) {
    const camera = this.camera,
      d = r.distance,
      z = -d
    const wave = demo ? null : visibleWave(r)
    this.entrance?.update(r)
    const route = this.detour?.update(this, r)
    const street = this.road?.update(this, r)
    const fall = smooth(r.fallTime / 0.48)
    this.actors.position.x = wave?.outside ? streetX : 0
    let edge = 0,
      stumble = 0
    for (const pit of this.pits) {
      edge += pit.update(wave, r)
      if (pit.row.hit) {
        const age = (r.distance - pit.row.at) / r.stage.speed
        stumble = Math.max(stumble, sin(PI * clamp(age / 0.29)))
      }
    }
    const jump = r.action === 'jump' ? sin(r.phase * PI) : 0
    // Lower the eye level quickly, keep the horizon steady under the bar,
    // and rise automatically near the end of the action.
    const crouch = r.action === 'crouch' ? smooth(Math.min(r.phase, 1 - r.phase) / 0.13) : 0
    const turn = smooth(board / 1.03),
      enter = smooth((board - 0.16) / 1.09)
    const step = sin(d * 1.54 + board * 9) * (1 - enter) * (1 - 0.65 * crouch)
    const shake = r.stun * sin(60 * r.elapsed) * 0.18
    camera.position.set(
      (route?.x ?? 0) + r.x * (1 - enter) + 4.56 * enter + 0.041 * step,
      (r.stage.stairs ? stairEye(d - this.stairStart) : 0) +
        1.54 +
        (street?.height ?? 0) -
        1.95 * fall -
        0.54 * stumble +
        0.035 * step * step +
        0.94 * jump -
        0.82 * crouch +
        shake,
      z - 4 * sin((clamp(board / 1.08) * PI) / 2),
    )
    const lean = Math.max(-laneWidth, Math.min(laneWidth, r.x - r.lane * laneWidth))
    camera.rotation.set(
      -(r.stage.stairs ? stairPitch(d - this.stairStart) : 0) -
        0.014 -
        (street?.pitch ?? 0) -
        0.33 * fall -
        0.145 * edge -
        0.083 * stumble -
        0.042 * jump +
        0.006 * step +
        shake,
      (route?.yaw ?? 0) - (turn * PI) / 2,
      -lean * 0.072 - 0.013 * step + shake + fall * 0.18,
    )

    moveHands(this.hands, camera, step, jump, crouch, enter)
    for (const chunk of this.chunks) chunk.object.visible = chunk.z < z + 11 && chunk.z > z - 61
    for (const { group, row } of this.gates) group.visible = row === wave
    this.crowd.reset()
    const person = (w, p) => {
      const x = w.lane * laneWidth
      if (p < z - 37 || p > z + 1) return
      this.crowd.person(x, p, w.seed, (r.elapsed * w.speed) / 1.54, false, 0, z - p > 17)
    }
    if (demo) {
      // Loop actual walking models through the scene behind the menu.
      for (let i = 0; i < 14; i++) {
        const lane = [-1, 1, 0, -2, 2][i % 5]
        const speed = 1.25 + 0.08 * (i % 4)
        const gap = [3.6, 4.6, 8.7, 6.7, 9.4][i % 5] + Math.floor(i / 5) * 10
        person({ lane, speed, seed: i + 10 }, z + 1 - ((gap + 1 + 30 - ((r.elapsed * speed) % 30)) % 30))
      }
    } else if (wave?.walkers.length) {
      for (const w of wave.walkers) person(w, walkerZ(w, r.elapsed))
    }
    this.incidents?.update(wave, r)
    if (z - this.goal < 31) {
      for (let i = -3; i <= 3; i++) {
        for (let j = 0; j < 2; j++) {
          this.crowd.person(
            5.72 + j * 0.68,
            this.goal + i * 0.616 + 0.21 * j,
            20 + i + 7 * j,
            0,
            true,
            -PI / 2 + 0.93 * sin(i * 3 + j * 2),
            z - this.goal > 10,
          )
        }
        if (i) this.crowd.person(4.84, this.goal + 0.692 * i, 50 + i, 0, true, PI / 2 + i * 0.6)
      }
    }
    this.crowd.update()
    this.renderer.render(this.scene, camera)
  }
}
const white = 0xfff9e9
