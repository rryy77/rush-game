// Short synthesized sound effects. Audio is unlocked by the first button press.
let ctx, noise, master
export let enabled = true
export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const values = noise.getChannelData(0)
    for (let i = 0; i < values.length; i++) values[i] = 2 * Math.random() - 1
  }
  if (ctx.state === 'suspended') ctx.resume()
}
export function toggle() {
  enabled = !enabled
  if (master) master.gain.value = enabled ? 1 : 0
  if (enabled) sound('button')
}
function effect(start, end, length, volume, type = 'sine', delay = 0) {
  const t = ctx.currentTime + delay
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(volume, t + length * 0.09)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  g.connect(master)
  let src, frequency
  if (type === 'noise') {
    src = ctx.createBufferSource()
    src.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    src.connect(filter).connect(g)
    frequency = filter.frequency
  } else {
    src = ctx.createOscillator()
    src.type = type
    frequency = src.frequency
    src.connect(g)
  }
  frequency.setValueAtTime(start, t)
  frequency.exponentialRampToValueAtTime(end, t + length)
  src.start(t)
  src.stop(t + length)
}
export function sound(id) {
  if (!enabled || !ctx) return
  switch (id) {
    case 'button':
      effect(580, 1050, 0.125, 0.095)
      break
    case 'count':
      effect(720, 720, 0.16, 0.095)
      break
    case 'go':
      effect(1260, 1260, 0.42, 0.1)
      break
    case 'step':
      effect(130, 55, 0.1, 0.065)
      effect(1600, 150, 0.1, 0.054, 'noise')
      break
    case 'jump':
      effect(240, 720, 0.38, 0.075, 'triangle')
      effect(400, 2200, 0.4, 0.09, 'noise')
      break
    case 'crouch':
      effect(1450, 120, 0.65, 0.32, 'noise')
      break
    case 'truck':
      effect(95, 74, 0.86, 0.08, 'sawtooth')
      effect(187, 174, 0.37, 0.063, 'square')
      effect(230, 217, 0.37, 0.05, 'square')
      effect(75, 1150, 0.85, 0.17, 'noise')
      break
    case 'fall':
      effect(355, 33, 0.53, 0.154, 'triangle')
      effect(1400, 64, 0.84, 0.27, 'noise')
      break
    case 'car':
      for (const hz of [388, 485]) {
        effect(hz, hz * 0.97, 0.48, 0.055, 'sawtooth')
        effect(hz, hz * 0.8, 0.39, 0.04, 'sawtooth', 0.23)
      }
      effect(75, 151, 0.8, 0.09, 'sawtooth')
      effect(2400, 4700, 0.5, 0.13, 'noise', 0.2)
      break
    case 'sign':
      effect(2000, 260, 0.23, 0.24, 'noise')
      for (const hz of [1024, 1715, 2598]) {
        effect(hz, hz * 0.75, 0.32, 0.059, 'sine')
        effect(hz * 0.5, hz * 0.49, 0.28, 0.06, 'sine', 0.42)
      }
      effect(3200, 112, 0.24, 0.28, 'noise', 0.42)
      break
    case 'kids':
      for (let j = 0; j < 5; j++) {
        effect(330, 110, 0.082, 0.042, 'triangle', 0.14 * j)
        effect(2600, 800, 0.084, 0.045, 'noise', 0.14 * j)
      }
      break
    case 'icoca':
      effect(970, 1810, 0.18, 0.082)
      effect(2160, 2250, 0.14, 0.046, 'sine', 0.07)
      break
    case 'gate':
      effect(2050, 2070, 0.12, 0.052)
      effect(2050, 2070, 0.12, 0.052, 'sine', 0.13)
      break
    case 'escape':
    case 'return':
      effect(180, 48, 1.14, 0.24, 'noise')
      if (id === 'escape') {
        effect(64, 129, 0.55, 0.075, 'sawtooth', 0.18)
        effect(126, 32, 1.06, 0.071, 'sawtooth', 0.6)
      }
      for (let j = 0; j < 9; j++) effect(1850, 90, 0.34, 0.14, 'noise', 0.07 * j)
      break
    case 'collapse':
      effect(2550, 290, 0.25, 0.19, 'noise')
      effect(115, 34, 0.86, 0.11, 'triangle', 0.29)
      for (let j = 0; j < 6; j++) {
        effect(2400 - 225 * j, 100, 0.36, 0.22, 'noise', 0.28 + j * 0.06)
      }
      break
    case 'drone':
      effect(158, 273, 0.78, 0.056, 'sawtooth')
      effect(163, 284, 0.78, 0.044, 'sawtooth')
      effect(1450, 190, 0.68, 0.071, 'sine', 0.38)
      break
    case 'burst':
      effect(130, 31, 0.38, 0.17, 'triangle')
      effect(3900, 110, 0.46, 0.36, 'noise')
      break
    case 'runner':
      for (let i = 0; i < 6; i++) {
        effect(220, 75, 0.099, 0.065 + 0.012 * i, 'triangle', i * 0.111)
        effect(3250, 420, 0.098, 0.11 + 0.021 * i, 'noise', i * 0.111)
      }
      break
    case 'hit':
      effect(160, 33, 0.4, 0.13, 'sawtooth')
      effect(2900, 120, 0.45, 0.36, 'noise')
      break
    case 'miss':
      effect(320, 90, 0.78, 0.12, 'triangle')
      break
    case 'board':
      effect(1170, 1170, 0.65, 0.085)
      effect(880, 880, 0.8, 0.095, 'sine', 0.24)
      effect(1300, 200, 0.85, 0.07, 'noise', 0.5)
      break
    default:
      effect(2300, 270, 0.25, 0.15, 'noise')
  }
}
