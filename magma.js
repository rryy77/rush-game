import * as T from 'three'
import { Batch } from './models.js'

// Local coordinates keep the molten surface anchored to the street, even
// on a moving truck. Warp the cooling crust independently of the waves.
const vertexShader = `
  uniform float time;
  varying vec2 p;
  varying float depth;
  void main() {
    p = position.xy;
    vec3 v = position;
    v.z += 0.09 * sin(p.y * 2.9 + time * 2.4) * cos(p.x * 2.1 - time)
          + 0.035 * sin(p.x * 4.7 + p.y + time * 4.3);
    vec4 eye = modelViewMatrix * vec4(v, 1.);
    depth = -eye.z;
    gl_Position = projectionMatrix * eye;
  }
`
const fragmentShader = `
  uniform float time;
  varying vec2 p;
  varying float depth;
  float hash(vec2 x) {
    vec3 q = fract(x.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 v) {
    vec2 a = floor(v), f = fract(v);
    f = f*f*(3. - 2.*f);
    return mix(mix(hash(a), hash(a + vec2(1,0)), f.x),
               mix(hash(a + vec2(0,1)), hash(a + vec2(1,1)), f.x), f.y);
  }
  void main() {
    float t = time * .36;
    vec2 q = p * vec2(1.03, .84) + vec2(0., t);
    q += .96 * vec2(noise(q + t), noise(q - t));
    float grit = noise(q * 11. + t);
    float flow = .61 * noise(q) + .26 * noise(q * 2.7 - t) + .13 * noise(q * 6. + t);
    float crust = abs(flow - .49) + .045 * (grit - .5);
    vec3 col = mix(vec3(1.,.97,.52), vec3(1.,.53,.025), smoothstep(.0,.05,crust));
    col = mix(col, vec3(.96,.135,.012), smoothstep(.035,.106,crust));
    col = mix(col, vec3(.53,.036,.055), smoothstep(.093,.138,crust));
    col = mix(col, vec3(.14,.052,.13) + .08*grit, smoothstep(.135,.167,crust));
    col = mix(col, vec3(1.,.55,.32), smoothstep(12.,53.,depth));
    gl_FragColor = vec4(col,1.);
  }
`

export class Magma {
  constructor(world, parent, length) {
    const time = (this.time = { value: 0 })
    const surface = new T.Mesh(
      new T.PlaneGeometry(13.4, length + 8, 34, Math.ceil(length * 2.8)),
      new T.ShaderMaterial({ uniforms: { time }, vertexShader, fragmentShader }),
    )
    surface.rotation.x = -Math.PI / 2
    surface.position.set(0, 0.26, 4 - length / 2)
    parent.add(surface)
    this.sparks = new Batch(parent, new T.OctahedronGeometry(0.5), world.led, 150)
    this.bubbles = new Batch(parent, new T.IcosahedronGeometry(0.5, 1), world.led, 70)
  }
  update(r) {
    const clock = r.elapsed + r.fallTime
    this.time.value = clock
    this.sparks.reset()
    this.bubbles.reset()
    const first = Math.floor(r.distance * 3) - 5
    for (let i = first; i < first + 126; i++) {
      const z = -i / 3
      if (-z > r.stage.roadLength - 0.6) continue
      const x = 6.11 * Math.sin(i * 7.41)
      const p = (clock * (0.97 + 0.32 * Math.sin(i)) + 1.741 * i + 10) % 1
      const size = 0.035 + 0.05 * (1 - p)
      this.sparks.add(
        x + p * 0.39,
        0.35 + p * (1.77 + Math.cos(i * 2)),
        z,
        size,
        size * 1.95,
        size,
        i % 3 ? 0xff9224 : 0xfff371,
        p,
        i,
        -0.32,
      )
      if (i % 2) {
        const w = 0.23 + 0.19 * Math.cos(21 * i)
        this.bubbles.add(x, 0.26, z, w, w * Math.sin(p * Math.PI), w, i % 3 ? 0xff680c : 0xffbe22)
      }
    }
    this.sparks.update()
    this.bubbles.update()
  }
}
