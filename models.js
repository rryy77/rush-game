import * as T from 'three'

// Dynamic batches keep the entire crowd to a handful of draw calls.
const dummy = new T.Object3D()
const color = new T.Color()
export class Batch {
  constructor(scene, geometry, material, capacity) {
    this.mesh = new T.InstancedMesh(geometry, material, capacity)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    scene.add(this.mesh)
  }
  add(x, y, z, w, h, d, tint, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz)
    dummy.updateMatrix()
    const index = this.mesh.count++
    this.mesh.setMatrixAt(index, dummy.matrix)
    if (tint !== undefined) this.mesh.setColorAt(index, color.set(tint))
  }
  reset() {
    this.mesh.count = 0
  }
  update() {
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}
const navy = 0x29314d,
  black = 0x242034,
  white = 0xfffaf0
const outfits = [navy, 0xf6e3c7, 0x485370, 0x70adbe, 0x343445, 0xcc8981, 0x647392, white]
const hairs = [0x24212e, 0x573834, 0x2b2532, 0x302031, 0x3d3032, 0x78493f]
const ties = [0xb53539, 0x33365c, 0x5283b8, 0x742d44]
export class Crowd {
  constructor(scene, lit) {
    this.cubes = new Batch(scene, new T.BoxGeometry(), lit, 5000)
    this.round = new Batch(scene, new T.CylinderGeometry(0.5, 0.46, 1, 9), lit, 1400)
    this.spheres = new Batch(scene, new T.SphereGeometry(0.5, 10, 7), lit, 1000)
    const shadow = new T.MeshBasicMaterial({
      color: 0x303b67,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
    this.shadows = new Batch(scene, new T.CircleGeometry(0.5, 14), shadow, 450)
    this.all = [this.cubes, this.round, this.spheres, this.shadows]
  }
  reset() {
    this.all.forEach((b) => b.reset())
  }
  update() {
    this.all.forEach((b) => b.update())
  }
  person(x, z, seed, time, standing = false, angle = 0, simple = false, sprint = false) {
    const f = seed % 2 === 1,
      coat = outfits[seed % 8],
      hair = hairs[seed % 6],
      tie = ties[(seed >> 1) % 4]
    const skin = seed % 3 === 0 ? 0xeaa57d : 0xffc79b
    const pants = f ? 0x343047 : seed % 4 === 0 ? 0x252d46 : 0x384363
    const phase = seed * 4.35 + time * 6.1,
      walk = standing ? 0 : Math.sin(phase) * (sprint ? 1.57 : 1)
    const bob = standing ? 0 : Math.abs(Math.cos(phase)) * (sprint ? 0.09 : 0.037)
    const scale = (f ? 0.95 : 1.02) + 0.04 * Math.sin(seed * 73)
    const ca = Math.cos(angle),
      sa = Math.sin(angle)
    const part = (batch, a, b, c, w, h, d, col, rx = 0, rz = 0) => {
      if (sprint) {
        a += angle * 0.31 * b
        c += Math.max(0, b - 0.8) * 0.22
        rx += b > 0.8 ? 0.18 : 0
        rz -= angle * 0.28
      }
      batch.add(
        x + scale * (ca * a + sa * c),
        (b + bob) * scale,
        z + scale * (ca * c - sa * a),
        w * scale,
        h * scale,
        d * scale,
        col,
        rx,
        angle,
        rz,
      )
    }
    const box = (...p) => part(this.cubes, ...p)
    const round = (...p) => part(this.round, ...p)
    const ball = (...p) => part(this.spheres, ...p)
    if (x < 3.8) {
      this.shadows.add(x, 0.013, z, 0.82, 0.48, 1, undefined, -Math.PI / 2)
      this.shadows.add(x + 0.04, 0.012, z + 0.06, 0.88, 0.69, 1, undefined, -Math.PI / 2, 0, -0.46)
    }
    for (const s of [-1, 1]) {
      const move = walk * s
      box(0.108 * s, 0.416, 0.157 * move, 0.158, 0.787, 0.187, f ? 0x55404a : pants, -move * 0.414)
      box(0.11 * s, 0.069, 0.32 * move + 0.052, 0.166, 0.132, 0.295, 0x251f29)
      if (sprint && s === 1) {
        box(0.305, 1.157, -0.08 * move, 0.15, 0.35, 0.18, coat, move * 0.61, 0.37)
        box(0.365, 1.132, 0.108 - 0.153 * move, 0.135, 0.151, 0.353, coat, -0.66)
        ball(0.365, 1.247, 0.277 - 0.153 * move, 0.165, 0.175, 0.168, skin)
        continue
      }
      box(0.266 * s, 1.062, -0.111 * move, 0.13, 0.556, 0.176, coat, move * 0.389, s * 0.105)
      if (!simple) {
        box(0.297 * s, 0.793, -0.217 * move, 0.115, 0.058, 0.151, white, move * 0.389)
        ball(0.3 * s, 0.716, -0.235 * move, 0.127, 0.16, 0.158, skin)
      }
    }
    box(0, 1.044, 0, 0.426, 0.55, 0.26, coat)
    ball(0, 1.29, 0, 0.638, 0.185, 0.269, coat)
    if (f) round(0, 0.717, 0, 0.53, 0.43, 0.386, pants)
    box(0, 1.385, 0, 0.143, 0.164, 0.153, skin)
    ball(0, 1.565, 0.016, 0.355, 0.393, 0.338, skin)
    ball(0, 1.661, -0.022, 0.407, 0.286, 0.39, hair)
    box(0, 1.562, -0.102, 0.345, 0.244, 0.19, hair)
    if (f) ball(0, 1.498, -0.124, 0.404, 0.49, 0.241, hair)
    if (simple) return
    // A side part, ears and facial features
    ball(-0.09, 1.697, 0.105, 0.249, 0.12, 0.179, hair, 0, 0.54)
    ball(0.087, 1.695, 0.113, 0.226, 0.107, 0.147, hair, 0, -0.55)
    for (const s of [-1, 1]) {
      ball(s * 0.17, 1.539, 0.01, 0.059, 0.094, 0.053, skin)
      ball(s * 0.163, 1.627, 0.064, 0.05, f ? 0.252 : 0.137, 0.123, hair)
      box(s * 0.073, 1.563, 0.174, 0.034, 0.045, 0.021, black)
      box(s * 0.071, 1.606, 0.173, 0.068, 0.012, 0.018, hair, 0, (sprint ? 0.38 : 0.08) * s)
      if (seed % 5 === 0) {
        box(s * 0.081, 1.584, 0.192, 0.14, 0.016, 0.017, black)
        box(s * 0.081, 1.524, 0.192, 0.14, 0.01, 0.017, black)
        for (let dx of [-0.066, 0.066]) box(s * 0.081 + dx, 1.555, 0.192, 0.011, 0.068, 0.013, black)
      }
      if (!f) {
        box(s * 0.061, 1.259, 0.134, 0.085, 0.195, 0.016, white, 0, -s * 0.38)
        box(s * 0.107, 1.19, 0.142, 0.047, 0.288, 0.02, pants, 0, -s * 0.45)
      }
    }
    box(0, 1.468, 0.163, 0.067, sprint ? 0.067 : 0.011, 0.017, 0x833c3b)
    if (sprint) {
      const scarlet = 0xff2624
      round(0, 1.67, -0.003, 0.462, 0.075, 0.46, scarlet)
      for (const s of [-1, 1]) {
        box(0.245, 1.67 + s * 0.06, -0.24, 0.069, 0.045, 0.44, scarlet, s * 0.36, -0.08)
      }
      box(0, 1.314, 0.162, 0.086, 0.07, 0.032, scarlet)
      box(-0.104, 1.228, 0.215, 0.092, 0.294, 0.029, scarlet, -0.51, -0.88)
      box(-0.334, 1.148 + 0.069 * walk, 0.204, 0.317, 0.088, 0.032, scarlet, 0.17, -walk * 0.28)
    } else if (!f) {
      box(0, 1.168, 0.141, 0.057, 0.281, 0.024, tie)
      box(0, 1.313, 0.149, 0.076, 0.064, 0.026, tie)
      for (let j = 0; j < 2; j++) box(0.036, 1.01 - j * 0.094, 0.14, 0.027, 0.027, 0.011, black)
    } else {
      box(0, 0.924, 0.012, 0.436, 0.04, 0.263, 0x604040)
      box(0, 0.926, 0.149, 0.058, 0.032, 0.012, 0xffd679)
      ball(0, 1.335, 0.087, 0.175, 0.07, 0.058, skin)
    }
    // Business bag and handle
    const bag = f ? 0xa75e39 : 0x342c34
    box(-0.322, 0.477, 0.235 * walk, 0.144, 0.289, 0.425, bag)
    box(-0.322, 0.702, 0.235 * walk, 0.034, 0.034, 0.219, bag)
    for (const s of [-1, 1]) box(-0.322, 0.654, 0.235 * walk + s * 0.093, 0.034, 0.114, 0.029, bag)
    box(-0.322, 0.514, 0.235 * walk + 0.216, 0.045, 0.039, 0.014, 0xffce7b)
  }
}

export function makeHands(camera, lit) {
  const root = new T.Group()
  camera.add(root)
  const cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(0.5, 10, 7),
    tube = new T.CylinderGeometry(0.5, 0.48, 1, 12)
  for (const side of [-1, 1]) {
    const group = new T.Group()
    root.add(group)
    const add = (geometry, x, y, z, w, h, d, tint, rx = 0, rz = 0) => {
      const part = new T.Mesh(geometry, lit.clone())
      part.material.color.set(tint)
      part.position.set(x * side, y, z)
      part.rotation.set(rx, 0, rz * side)
      part.scale.set(w, h, d)
      group.add(part)
    }
    const skin = 0xe89f72
    add(tube, 0, -0.141, 0.122, 0.16, 0.31, 0.163, 0x243255, -0.79)
    add(tube, 0, -0.055, 0.037, 0.14, 0.051, 0.136, white, -0.79)
    add(tube, 0, -0.022, 0.008, 0.109, 0.093, 0.115, skin, -0.79)
    add(sphere, 0, 0.042, -0.046, 0.142, 0.149, 0.161, skin)
    for (let i = 0; i < 4; i++) {
      const x = 0.052 - 0.032 * i
      add(sphere, x, 0.071 - 0.006 * Math.abs(2 - i), -0.08, 0.052, 0.099, 0.093, 0xffb984)
      add(sphere, x, 0.031, -0.114, 0.049, 0.069, 0.07, 0xe69865)
    }
    add(sphere, -0.059, 0.034, -0.056, 0.061, 0.095, 0.135, 0xf4ad78, 0.62, -0.16)
    if (side === -1) {
      add(tube, 0, -0.019, 0.009, 0.128, 0.043, 0.137, black, -0.79)
      add(tube, 0, 0.026, 0.06, 0.079, 0.019, 0.079, 0xa6b3c9, 0.82)
      add(tube, 0, 0.034, 0.068, 0.067, 0.006, 0.067, white, 0.82)
      add(cube, 0, 0.041, 0.069, 0.004, 0.005, 0.026, black, 0.82)
      add(cube, 0.009, 0.037, 0.072, 0.019, 0.005, 0.004, black, 0.82)
    }
  }
  return root
}
export function moveHands(group, camera, step, jump, crouch, fade) {
  const hh = Math.tan((camera.fov * Math.PI) / 360) * 0.51,
    hw = hh * camera.aspect
  const s = Math.min(1.13, hw * 2.08, hh * 3.5)
  group.visible = fade < 1
  group.children.forEach((hand, i) => {
    const side = i * 2 - 1,
      beat = side * step
    hand.scale.setScalar(s)
    const portrait = camera.aspect < 0.96
    hand.position.set(
      side * (hw * (portrait ? 0.78 : 0.69) - 0.034 * s * beat),
      -hh * ((portrait ? 0.695 : 0.94) + 0.65 * fade) + s * (0.052 * beat + 0.055 * jump - 0.044 * crouch),
      -0.51 - 0.019 * beat,
    )
    hand.rotation.set(0.08 * beat, -0.39 * side, side * (0.73 + 0.08 * beat - 0.28 * crouch))
  })
}
