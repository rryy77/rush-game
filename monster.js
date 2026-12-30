import * as T from 'three'
import { Batch } from './models.js'
import { smooth } from './race.js'

const { sin, cos, PI } = Math
const hide = 0x332b4f,
  shell = 0x473c69,
  dark = 0x160f2b,
  claw = 0xffecba,
  amber = 0xff641e
// A horned, heavy runner. Its head tracks the approach while the shoulders
// and feet alternate. The empty lane runs along its left flank.
export class Monster {
  constructor(world) {
    const body = (this.body = new T.Group())
    world.scene.add(body)
    this.armor = new Batch(body, world.unit, world.lit, 72)
    this.joints = new Batch(body, new T.SphereGeometry(0.5, 10, 8), world.lit, 32)
    this.spikes = new Batch(body, new T.ConeGeometry(0.5, 1, 7), world.lit, 55)
    this.fire = new Batch(body, world.unit, world.led, 42)
    this.shadow = new Batch(body, new T.CircleGeometry(0.5, 24), world.crowd.shadows.mesh.material, 1)
    this.shadow.add(0, 0.025, 0, 4.13, 1.92, 1, undefined, -PI / 2)
    this.shadow.update()
  }
  update(row, r) {
    const eta = (row.at - r.distance) / r.stage.speed
    const active = r.rows[r.next] === row || row.passed
    this.body.visible = active && eta > -0.15
    if (!this.body.visible) return
    const t = 12 * r.elapsed
    const stride = sin(t)
    const lift = 0.13 * Math.abs(cos(t))
    const h = lift + 1.56
    const lunge = smooth((0.76 - eta) / 0.63)
    this.body.position.set(0.55 + 0.07 * stride, 0, -row.at - eta * 4.9 - 0.76)
    this.body.rotation.y = -0.1 + 0.055 * stride
    const batches = [this.armor, this.joints, this.spikes, this.fire]
    for (const b of batches) b.reset()
    const block = (...args) => this.armor.add(...args)
    const ball = (...args) => this.joints.add(...args)
    const tip = (...args) => this.spikes.add(...args)
    const light = (...args) => this.fire.add(...args)
    ball(0, h - 0.28, -0.21, 1.59, 1.46, 1.06, hide, 0.36)
    ball(0, h + 0.26, 0, 2.29, 1.27, 1.29, shell, 0.39)
    const head = h + 0.52 - 0.13 * lunge,
      z = 0.54 + 0.23 * lunge
    ball(0, head + 0.15, z, 1.45, 1.18, 1.08, hide, 0.13)
    ball(0, head + 0.08, z + 0.28, 1.32, 0.84, 0.74, dark)
    const jaw = 0.23 * lunge + 0.024 * stride
    ball(0, head - 0.235 - jaw / 2, z + 0.38, 1.03, 0.46 + jaw, 0.62, 0x2b081c)
    ball(0, head - 0.448 - jaw, z + 0.31, 1.04, 0.254, 0.593, shell)
    light(0, head + 0.398, z + 0.49, 0.082, 0.32, 0.047, amber)
    for (let i = -3; i <= 3; i++) {
      tip(i * 0.116, head - 0.172 + 0.009 * i * i, z + 0.717, 0.108, 0.175, 0.11, claw, PI)
      tip(i * 0.113, head - 0.342 - jaw, z + 0.662, 0.092, 0.134, 0.096, claw)
    }
    for (const s of [-1, 1]) {
      // Brows, swept horns, eyes and outer tusks.
      tip(s * 0.683, head + 0.622, z - 0.086, 0.38, 0.821, 0.42, claw, -0.48, 0, -s * 0.494)
      block(s * 0.339, head + 0.315, z + 0.487, 0.699, 0.242, 0.29, shell, 0, 0, s * 0.38)
      light(s * 0.296, head + 0.119, z + 0.626, 0.412, 0.11, 0.048, 0xff390e, 0, 0, s * 0.36)
      light(s * 0.244, head + 0.091, z + 0.659, 0.115, 0.112, 0.034, 0xffff9a)
      tip(s * 0.433, head - 0.195, z + 0.641, 0.168, 0.36, 0.185, claw, PI, 0, -s * 0.18)
      for (let i = 0; i < 3; i++) {
        block(s * (0.75 - 0.115 * i), h + 0.34 - i * 0.234, 0.436, 0.56, 0.17, 0.19, hide, 0, 0, 0.46 * s)
        light(s * (0.78 - 0.11 * i), h + 0.364 - i * 0.235, 0.54, 0.37, 0.04, 0.034, amber, 0, 0, 0.46 * s)
        tip(
          s * (0.95 + i * 0.244),
          h + 0.934 - 0.113 * i,
          -0.08,
          0.33,
          0.59,
          0.3,
          shell,
          -0.54,
          0,
          -s * (0.58 + 0.22 * i),
        )
      }
      const swing = s * stride
      const reach = lunge * 0.73 + swing * 0.48
      ball(1.25 * s, h + 0.265, 0.034 + swing * 0.152, 0.964, 0.986, 1.027, shell)
      ball(1.48 * s, h - 0.111, reach * 0.48, 0.706, 0.894, 0.73, hide, -reach)
      ball(1.61 * s, h - 0.47 + 0.22 * lunge, 0.347 + reach, 0.789, 0.84, 0.972, shell, -0.21 - reach)
      block(1.62 * s, h - 0.54 + 0.22 * lunge, 0.54 + reach, 0.704, 0.185, 0.59, dark)
      for (let i = -1; i <= 1; i++) {
        tip(
          1.61 * s + i * 0.232,
          h - 0.759 + 0.24 * lunge,
          0.72 + reach,
          0.163,
          0.55,
          0.193,
          claw,
          2.28 - lunge * 0.54,
        )
        light(1.61 * s + i * 0.217, h - 0.373 + 0.22 * lunge, 0.803 + reach, 0.055, 0.143, 0.072, amber)
      }
      const knee = 0.724 + 0.283 * Math.max(0, -swing)
      const foot = 0.161 + 0.42 * Math.max(0, s * cos(t))
      ball(s * 0.542, knee + 0.166, -0.11 - 0.28 * swing, 0.695, 0.92, 0.797, hide, swing * 0.67)
      block(s * 0.62, knee - 0.097, -0.204 - swing * 0.48, 0.548, 0.746, 0.604, shell, -0.17)
      ball(s * 0.62, foot, -0.121 - swing * 0.553, 0.765, 0.438, 1.082, dark)
      for (let i = -1; i <= 1; i++)
        tip(s * 0.62 + i * 0.188, foot, 0.363 - swing * 0.553, 0.161, 0.361, 0.196, claw, 1.8)
    }
    for (const b of batches) b.update()
  }
}
