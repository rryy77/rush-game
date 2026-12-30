import * as T from 'three'
import { laneWidth } from './race.js'

export function paint(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  draw(ctx, w, h)
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return new T.MeshBasicMaterial({ map: texture })
}
export function rect(c, color, x, y, w, h, r = 0) {
  c.fillStyle = color
  if (!r) c.fillRect(x, y, w, h)
  else {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
}
export function text(c, value, x, y, size, color, align = 'center') {
  c.font = '900 ' + size + 'px MP,sans-serif'
  c.fillStyle = color
  c.textAlign = align
  c.fillText(value, x, y)
}
export function gradient(c, y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
function floor(c, w, h) {
  const step = w / 12
  rect(c, '#6b7586', 0, 0, w, h)
  for (let x = 0; x < 12; x++)
    for (let y = 0; y < 8; y++) {
      const shade = Math.random() * 7
      rect(c, 'hsl(212,14%,' + (58 + shade) + '%)', x * step, y * step, step - 1.4, step - 1.4)
      rect(c, '#fff4', x * step, y * step, step, 1)
    }
  for (let i = 0; i < 35000; i++) {
    rect(
      c,
      Math.random() < 0.5 ? '#8d827415' : '#fffeeb44',
      Math.random() * w,
      Math.random() * h,
      Math.random() * 3,
      1.6,
    )
  }
  // Ribbed tiles, tactile paving and platform edge
  rect(c, '#98989d', w - 128, 0, 128, h)
  for (let x = w - 125; x < w; x += 8) rect(c, '#55586a', x, 0, 2, h)
  for (let y = 0; y < h; y += 64) {
    rect(c, '#b47713', w - 192, y, 64, 64)
    rect(c, '#ffca28', w - 191, y + 1, 62, 62)
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++) {
        rect(c, '#ba7d28', w - 188 + 12 * i, y + 5 + 12 * j, 9, 9, 5)
        rect(c, '#ffea64', w - 189 + 12 * i, y + 4 + 12 * j, 8, 8, 5)
      }
  }
  rect(c, '#fff', w - 104, 0, 6, h)
  // Painted lane boundaries use the same spacing as the collision grid.
  for (let i = -2.5; i <= 2.5; i++) {
    const x = ((5.7 + laneWidth * i) * w) / 9.6
    rect(c, '#334a6144', x - 7, 0, 14, h)
    rect(c, '#edfaff', x - 3, 0, 6, h)
    for (let d = 0; d < h; d += 128) rect(c, '#fcffff', x - 5, d, 10, 50)
  }
  for (let x of [310, 592, 912, 1232, 1480]) {
    const size = 135
    const g = c.createLinearGradient(x - size, 0, x + size, 0)
    for (const [stop, col] of [
      [0, '#d9ffff00'],
      [0.42, '#d9ffff27'],
      [0.5, '#edffff64'],
      [0.58, '#d9ffff27'],
      [1, '#d9ffff00'],
    ])
      g.addColorStop(stop, col)
    rect(c, g, x - size, 0, size * 2, h)
  }
  rect(c, gradient(c, 0, h, '#0a16351f', '#c8e8ff19', '#0a16351f'), 0, 0, w, h)
  const edge = c.createLinearGradient(0, 0, w, 0)
  ;['#051f3d82', '#08224709', '#ffffff06', '#08224709', '#142d4d47'].forEach((col, i) =>
    edge.addColorStop(i / 4, col),
  )
  rect(c, edge, 0, 0, w, h)
}
function tiles(c, w, h, color) {
  rect(c, '#6e8192', 0, 0, w, h)
  for (let y = 0; y < h; y += 48)
    for (let x = 0; x < w; x += 96) {
      rect(c, y < 96 ? '#576785' : '#c7d7de', x, y, 94, 46)
      rect(c, '#ffffff85', x, y, 94, 2)
    }
  rect(c, color, 0, 212, w, 42)
  rect(c, '#31435e', 0, 262, w, 12)
  rect(c, gradient(c, 0, h, '#131f3cd4', '#24416a00', '#ffffff31', '#08152f88'), 0, 0, w, h)
}
function overhead(c, w, h, color) {
  rect(c, '#0c1829', 0, 0, w, h)
  rect(c, color, 0, 0, 154, h)
  text(c, '2', 77, 127, 125, '#ffffff')
  text(c, '地下鉄　中央線', 188, 72, 52, '#ffffff', 'left')
  text(c, 'Chuo Line    /    Tokyo', 189, 127, 32, '#acd4ea', 'left')
  rect(c, '#ffd71c', 630, 0, 238, h)
  text(c, '出口 ↑', 750, 107, 55, '#0b1525')
}
function departures(c, w, h) {
  rect(c, '#0d1322', 0, 0, w, h)
  rect(c, '#263a4e', 0, 0, w, 46)
  text(c, '発車案内    DEPARTURES', 25, 35, 28, '#efefea', 'left')
  text(c, '08:15   各停   東京', 25, 98, 44, '#ffbb41', 'left')
  text(c, '08:19   急行   中央', 25, 150, 39, '#4affb7', 'left')
  for (let i = 0; i < h; i += 5) rect(c, '#09111a55', 0, i, w, 1)
}
function timetable(c, w, h) {
  rect(c, '#0a101d', 0, 0, w, h)
  rect(c, '#2d3c50', 0, 0, w, 50)
  text(c, '発車案内   DEPARTURES', 24, 38, 33, '#f1f6ff', 'left')
  text(c, '2 番線　中央線', w - 24, 37, 30, '#f1f6ff', 'right')
  for (const i of [0, 1]) {
    const y = 113 + 73 * i
    const led = i ? '#61ffc7' : '#ffbf3c'
    text(c, i ? '08:19' : '08:15', 26, y, 58, led, 'left')
    rect(c, i ? '#ca3025' : '#2271b3', 213, y - 48, 137, 55, 4)
    text(c, i ? '急行' : '各停', 281, y - 4, 43, '#ffffff')
    text(c, i ? '中央' : '東京', 390, y, 55, led, 'left')
    text(c, i ? 'Chuo' : 'Tokyo', 550, y - 1, 37, led, 'left')
    text(c, i ? '8両' : '10両', 755, y, 45, led)
    text(c, i ? '次 発' : '先 発', 945, y, 47, led)
  }
  for (let i = 50; i < h; i += 5) rect(c, '#07101f66', 0, i, w, 1)
}
function train(c, w, h, color) {
  const metal = gradient(c, 0, h, '#818a9a', '#fafafa', '#aeb8c9', '#fffeeb', '#b9c5da', '#a2adbe')
  rect(c, metal, 0, 0, w, h)
  for (let i = 0; i < 700; i++)
    rect(c, '#fff2', Math.random() * w, Math.random() * h, (Math.random() * w) / 2, 0.9)
  rect(c, '#444559', 0, 0, w, 10)
  rect(c, color, 0, 27, w, 16)
  rect(c, color, 0, 352, w, 46)
  rect(c, '#eff2db', 0, 397, w, 4)
  rect(c, '#666c7c', 0, 494, w, 18)
  for (let j of [345, 512]) {
    rect(c, '#323848', j - 5, 70, 175, 430, 9)
    rect(c, metal, j, 76, 164, 413, 7)
    rect(c, color, j, 352, 164, 46)
    rect(c, '#d8d7d4', j + 8, 466, 148, 12)
  }
  function windowPane(x, y, width, height) {
    rect(c, '#fff', x - 5, y - 2, width + 10, height + 9, 18)
    rect(c, '#454d62', x - 5, y - 5, width + 10, height + 10, 17)
    rect(c, gradient(c, y, height, '#182437', '#37516f', '#78899c', '#314262'), x, y, width, height, 14)
    c.save()
    c.beginPath()
    c.roundRect(x, y, width, height, 14)
    c.clip()
    rect(c, '#dde9ef', x, y + 6, width, 6)
    for (let j = 25; j < width; j += 48) {
      const top = y + height * 0.38 + Math.random() * 36
      const shadow = Math.random() > 0.5 ? '#263047' : '#38455f'
      rect(c, shadow, x + j - 20, top, 41, 55, 21)
      rect(c, shadow, x + j - 38, top + 51, 74, 100, 24)
    }
    rect(c, '#fffbdb', x, y + 20, width, 4)
    for (let j = 22; j < width; j += 70) {
      rect(c, '#eee9d1', x + j, y + 20, 3, 16)
      c.beginPath()
      c.arc(x + j + 2, y + 44, 8, 0, Math.PI * 2)
      c.strokeStyle = '#eee9d1'
      c.lineWidth = 3
      c.stroke()
    }
    c.transform(1, 0, -0.49, 1, 0, 0)
    rect(c, '#ffffff31', x + width * 0.48 + 68, y, 48, height)
    rect(c, '#ffffff40', x + width * 0.48 + 124, y, 10, height)
    c.restore()
  }
  for (let x of [19, 713]) {
    windowPane(x, 109, 292, 211)
    rect(c, '#333e51', x, 166, 292, 7)
    rect(c, '#f3e9d0', x, 167, 292, 2)
  }
  for (let x of [369, 534]) {
    windowPane(x, 115, 121, 191)
    rect(c, '#eaeced', x + 32, 257, 56, 22, 4)
    rect(c, color, x + 34, 259, 52, 6)
    rect(c, '#233044', x + 44, 271, 32, 3)
  }
  rect(c, '#131e33', 729, 55, 180, 39, 5)
  text(c, '各駅停車  東京', 818, 83, 21, '#ffcc74')
  rect(c, '#304163', 277, 50, 34, 34, 4)
  text(c, '2', 294, 76, 23, '#fff')
  rect(c, '#fff', 0, 46, 4, 443)
}
function sign(c, w, h, stage) {
  rect(c, '#102038', 0, 0, w, h)
  rect(c, '#fdfbec', 5, 5, w - 10, h - 10)
  rect(c, '#101b33', 5, 148, w - 10, 65)
  rect(c, '#' + stage.color.toString(16).padStart(6, '0'), 5, 145, w - 10, 13)
  text(c, stage.name, 256, 100, 77, '#182231')
  text(
    c,
    ['Asahicho', 'Aobadai', 'Chuo', 'Sakurazaka', 'Shintoshin', 'Fukagawa', 'Wangan'][stage.index],
    256,
    133,
    29,
    '#152040',
  )
  text(c, '← 南口', 29, 196, 28, '#fff', 'left')
  text(c, '東京 →', 480, 196, 28, '#fff', 'right')
}
function gate(c, w, h, low) {
  const a = low ? '#ffd31f' : '#ff3935',
    b = low ? '#171e30' : '#fff6e1'
  rect(c, a, 0, 0, w, h)
  c.save()
  c.transform(1, 0, -0.5, 1, 0, 0)
  for (let x = 0; x < w + 128; x += 80) rect(c, b, x, 0, 40, h)
  c.restore()
  // Metal clamps and reflectors on the striped bars.
  for (const x of [54, 512, 970]) {
    rect(c, '#273040', x - 20, 0, 40, h)
    rect(c, '#a7b7ca', x - 15, 0, 30, h)
    rect(c, '#f9f9eb', x - 11, 34, 22, 60, 3)
    for (const y of [12, h - 20]) rect(c, '#455268', x - 5, y, 10, 10, 5)
  }
  rect(c, '#fff9', 0, 0, w, 5)
  rect(c, '#0004', 0, h - 6, w, 6)
}
function vending(c, w, h) {
  rect(c, '#f9f9fb', 0, 0, w, h)
  rect(c, '#102648', 16, 19, w - 32, 341)
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 9; j++) {
      const x = 23 + 38 * j,
        y = 38 + 110 * i
      rect(c, ['#fa543c', '#7bddff', '#54c189', '#394387', '#ffc940'][(i + j) % 5], x, y, 28, 63, 7)
      rect(c, '#fff9', x + 4, y + 14, 5, 38)
      rect(c, '#fff', x + 2, y + 20, 24, 20)
      rect(c, '#d6f9ff', x + 6, y - 6, 16, 8)
      rect(c, '#fdbd62', x, y + 83, 26, 8, 4)
    }
    rect(c, '#d3f7ff', 16, 102 + 110 * i, w - 32, 14)
  }
  rect(c, '#1591ce', 0, 374, w, 110)
  text(c, 'FRESH', 123, 452, 45, '#fff')
  rect(c, '#2a3443', 236, 393, 125, 75)
  rect(c, '#8ffd8b', 254, 409, 38, 17)
  rect(c, '#2e3341', 54, 503, 276, 88, 13)
}
export function makeTextures(stage, index) {
  const color = '#' + stage.color.toString(16).padStart(6, '0')
  const t = {
    floor: paint(1536, 1024, floor),
    train: paint(1024, 512, (c, w, h) => train(c, w, h, color)),
    sign: paint(512, 218, (c, w, h) => sign(c, w, h, { ...stage, index })),
    wall: paint(960, 576, (c, w, h) => tiles(c, w, h, color)),
    platform: paint(868, 160, (c, w, h) => overhead(c, w, h, color)),
    departures: paint(510, 176, departures),
    jump: paint(1024, 128, (c, w, h) => gate(c, w, h, true)),
    crouch: paint(1024, 128, (c, w, h) => gate(c, w, h, false)),
    vending: paint(384, 620, vending),
    goal: paint(512, 113, (c, w, h) => {
      rect(c, '#ffda12', 0, 0, w, h)
      text(c, '乗車口  →', 256, 83, 75, '#071838')
    }),
  }
  if (stage.stairs)
    t.stairs = paint(900, 176, (c, w, h) => {
      rect(c, '#101d33', 0, 0, w, h)
      rect(c, color, 0, 0, 155, h)
      text(c, '2', 77, 139, 139, '#ffffff')
      text(c, '中央線　ホーム', 184, 82, 60, '#ffffff', 'left')
      text(c, 'Chuo Line    Platform', 187, 144, 41, '#bacde2', 'left')
      rect(c, '#ffdc29', 715, 0, 185, h)
      text(c, '↓', 808, 129, 119, '#102338')
    })
  if (stage.events.length) t.timetable = paint(1040, 208, timetable)
  return t
}
