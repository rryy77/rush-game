import './style.css'
import { bindSwipes } from './swipe.js'
import {
  lanes,
  stages,
  newRace,
  act,
  tick,
  retryGate,
  onRoad,
  ufoTiming,
  isIncident,
  isTurn,
  visibleWave,
  hitLimit,
} from './race.js'
import { sound, unlock, toggle, enabled } from './fx.js'

const el = (id) => document.getElementById(id)
const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>'
const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'crouch', ArrowUp: 'jump', Space: 'jump' }
let race,
  world,
  mode = 'home',
  last = 0,
  countdown = 0,
  boarding = 0,
  step = 0,
  lastNumber
const laneIndicators = lanes.map(() => {
  const cell = document.createElement('span')
  el('lanes').append(cell)
  return cell
})
let demo,
  lastDemo = 0,
  sceneModule
async function showStation() {
  try {
    const [{ Platform }] = await Promise.all([loadScene(), document.fonts.ready])
    if (mode !== 'home' && mode !== 'help') return
    world ??= new Platform(el('world'))
    demo = newRace(0)
    demo.distance = 0
    boarding = 0
    world.build(demo)
    world.render(demo, 0, true)
  } catch (error) {
    console.error(error)
  }
}
const loadScene = () => (sceneModule ??= import('./world.js'))
const stageNumber = () => String(race.index + 1).padStart(2, '0')
function action(id) {
  if (mode !== 'run' || !act(race, id)) return
  sound(id)
}
// The HUD passes swipes through to the world. Menus and navigation stay separate.
const resetSwipe = bindSwipes(el('world'), () => mode === 'run', action)

function modal(english, title, html, buttons) {
  resetSwipe()
  el('overlay').hidden = false
  el('eyebrow').textContent = english
  el('heading').textContent = title
  el('info').innerHTML = html
  el('options').replaceChildren()
  buttons.forEach(([label, fn], i) => {
    const b = document.createElement('button')
    if (mode === 'select' && i < stages.length) b.className = 'station'
    else if (!i) b.className = 'primary'
    b.innerHTML = '<span>' + label + '</span>'
    b.onclick = () => {
      sound('button')
      fn()
    }
    el('options').append(b)
  })
  el('options').firstChild.focus({ preventScroll: true })
}
function home() {
  mode = 'home'
  showStation()
  el('home').hidden = false
  el('hud').hidden = el('pauseBtn').hidden = el('overlay').hidden = true
  el('start').disabled = false
}
function help() {
  mode = 'help'
  const lesson = (icons, title, info) =>
    '<div class="lesson"><span>' +
    icons.map(icon).join('') +
    '</span><div>' +
    title +
    '<small>' +
    info +
    '</small></div></div>'
  modal(
    'HOW TO PLAY',
    '遊び方',
    '<p>発車までに満員電車に乗ろう！<br>走り出したら画面をスワイプ。</p>' +
      lesson(['left', 'right'], '左右にスワイプ', '1回で1レーン移動。通勤客や子どもをよける') +
      lesson(['jump'], '上にスワイプでジャンプ', '黄色い柵・車・爆風・崩れる床を飛び越える') +
      lesson(['crouch'], '下にスワイプでしゃがむ', '赤いバーや落ちた発車案内板をくぐる') +
      '<p>▲が現在地。赤い爆発範囲は横移動でも回避可。<br>衝突で2秒減り、各ステージ4回目でアウト。</p>',
    [
      ['スタート', () => start(0)],
      ['タイトルに戻る', home],
    ],
  )
}
async function start(index) {
  mode = 'load'
  el('start').disabled = true
  el('overlay').hidden = true
  el('start').querySelector('span').textContent = '準備中'
  try {
    const { Platform } = await loadScene()
    world ??= new Platform(el('world'))
    race = newRace(index)
    world.build(race)
    demo = null
    boarding = 0
    step = 0
    el('home').hidden = true
    el('hud').hidden = el('pauseBtn').hidden = false
    el('hud').classList.toggle('entry', Boolean(race.stage.entrance))
    el('stage').textContent = 'STAGE ' + stageNumber()
    el('intro').textContent =
      'STAGE ' + stageNumber() + '　' + race.stage.name + '　' + race.stage.limit + '秒'
    world.render(race, 0)
    ready(2.4)
  } catch (error) {
    console.error(error)
    mode = 'error'
    modal('ERROR', '起動できません', 'WebGL 2を有効にして、もう一度お試しください。', [
      ['タイトルに戻る', home],
    ])
  } finally {
    el('start').querySelector('span').textContent = 'スタート'
  }
}
function ready(seconds) {
  mode = 'ready'
  countdown = seconds
  lastNumber = null
  last = performance.now()
  el('overlay').hidden = true
  el('countdown').hidden = false
  el('intro').hidden = false
  updateHud()
  if (document.hidden) pause()
}
function pause() {
  if (mode !== 'run' && mode !== 'ready') return
  mode = 'pause'
  modal('PAUSE', '一時停止', 'STAGE ' + stageNumber() + '　' + race.stage.name, [
    ['再開', () => ready(1.6)],
    ['リトライ', () => start(race.index)],
    ['タイトルに戻る', home],
  ])
}
function gateBlocked() {
  mode = 'result'
  const msg = race.hasCard
    ? '緑に光る改札のレーンで<br>ジャンプしよう。'
    : '青いICOCAと同じレーンを走って<br>カードを拾おう。'
  modal(
    'GATE CLOSED',
    race.hasCard ? '改札でストップ！' : 'ICOCA がない！',
    '<p>' + msg + '</p><div class="score">衝突回数<b>' + race.faults + ' / ' + hitLimit + '</b></div>',
    [
      [
        '改札から再挑戦',
        () => {
          if (!retryGate(race)) return
          step = race.distance
          world.render(race, 0)
          ready(1.6)
        },
      ],
      ['タイトルに戻る', home],
    ],
  )
}
function result(won) {
  mode = 'result'
  const final = race.index === stages.length - 1
  const buttons = won && !final ? [['次のステージ', () => start(race.index + 1)]] : []
  buttons.push(won && final ? ['最初から遊ぶ', () => start(0)] : ['リトライ', () => start(race.index)], [
    'タイトルに戻る',
    home,
  ])
  const out = race.result === 'out'
  const fell = race.result === 'fall'
  const msg = won
    ? final
      ? '全ステージ制覇！ 今日も出勤成功！'
      : '発車に間に合いました！'
    : fell
      ? '屋根の黄色い矢印でジャンプ！<br>赤い×を避けて次の車に着地しよう。'
      : out
        ? '4回ぶつかりました。'
        : '電車が発車しました。'
  modal(
    won ? (final ? 'ALL CLEAR' : 'STAGE CLEAR') : out || fell ? 'GAME OVER' : 'TIME UP',
    won ? '乗車成功！' : fell ? 'マグマに落下！' : out ? '衝突でアウト！' : '乗り遅れた…',
    '<p>STAGE ' +
      stageNumber() +
      '　' +
      race.stage.name +
      '<br>' +
      msg +
      '</p>' +
      '<div class="score">' +
      (won ? '残り時間' : 'あと') +
      '<b>' +
      (won ? race.remaining.toFixed(2) + ' 秒' : Math.ceil(race.stage.distance - race.distance) + ' m') +
      '</b></div>' +
      '<div class="score">衝突回数<b>' +
      race.faults +
      ' 回</b></div>',
    buttons,
  )
}
function eventNotice() {
  if (!race.stage.entrance || mode === 'board' || mode === 'result') return ''
  if (onRoad(race)) {
    return mode === 'ready' ? '屋根の端でジャンプ！ 赤い×を避けろ' : ''
  }
  const next = race.rows[race.next]
  const previous = race.rows[race.next - 1]
  switch (next?.kind) {
    case 'icoca':
      return 'ICOCA を拾え！'
    case 'gate':
      return race.hasCard ? 'ICOCA 取得！　光る改札をジャンプ' : 'ICOCA を取り逃した！'
    case 'escape':
      return '怪物接近！　左端から脱出'
    case 'return':
      return '通行止め！　右端から駅へ'
  }
  if (previous && race.distance - previous.at < 10) {
    if (previous.kind === 'gate') return previous.hit ? '改札エラー' : '改札通過！'
    if (previous.kind === 'escape') return '駅前通り'
    if (previous.kind === 'return') return race.stage.name + '駅　中央線ホーム'
  }
  return ''
}
function updateHud() {
  el('hud').classList.toggle('road', onRoad(race))
  const notice = eventNotice()
  const event = el('eventNotice')
  event.hidden = !notice
  if (event.textContent !== notice) event.textContent = notice
  event.classList.toggle('alert', isTurn(race.rows[race.next]?.kind))
  el('lanes').hidden = mode === 'board' || mode === 'result'
  for (const [i, cell] of laneIndicators.entries()) {
    const lane = lanes[i]
    const cls = lane === race.lane ? 'current' : ''
    if (cell.className !== cls) cell.className = cls
  }
  el('hits').textContent = race.faults + ' / ' + hitLimit
  el('hits').parentNode.classList.toggle('danger', race.faults >= hitLimit - 1)
  el('time').textContent = (Math.ceil(race.remaining * 10 - 1e-8) / 10).toFixed(1)
  el('time').parentNode.classList.toggle('urgent', race.remaining <= 5)
  el('meters').textContent = 'あと ' + Math.ceil(race.stage.distance - race.distance) + ' m'
  el('progress').style.width = (race.distance / race.stage.distance) * 100 + '%'
  el('flash').style.opacity = race.stun * 2
  el('callout').hidden = race.stun <= 0
  el('callout').textContent = '−2 秒'
  if (mode === 'ready' || mode === 'run') {
    const n = Math.max(0, Math.ceil(countdown / 0.8))
    if (lastNumber !== n) {
      sound(n ? 'count' : 'go')
      lastNumber = n
      el('count').textContent = n || 'GO!'
      el('intro').hidden = !n
    }
    el('countdown').hidden = countdown < -0.45
  }
}
function frame(now) {
  requestAnimationFrame(frame)
  if (mode === 'home' && demo && now - lastDemo >= 50) {
    demo.elapsed += Math.min(0.15, (now - lastDemo) / 1000)
    lastDemo = now
    world.render(demo, 0, true)
  }
  if (!['ready', 'run', 'board', 'fall'].includes(mode)) return
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  if (mode === 'ready' || mode === 'run') {
    countdown -= dt
    if (countdown <= 0) mode = 'run'
  }
  if (mode === 'run') {
    const before = race.faults
    const previous = race.rows[race.next]
    const lastDistance = race.distance
    tick(race, dt)
    if (onRoad(race)) {
      for (const { bomb } of race.roofs) {
        if (!bomb) continue
        const crossed = (lead) => {
          const at = bomb.at - lead * race.stage.speed
          return lastDistance < at && race.distance >= at
        }
        if (crossed(ufoTiming.release)) sound('throw')
        if (crossed(ufoTiming.ignition)) sound('burst')
      }
    }
    const row = visibleWave(race)
    if (
      previous?.passed &&
      !previous.hit &&
      (previous.kind === 'gate' || (previous.kind === 'icoca' && race.hasCard))
    )
      sound(previous.kind)
    if (row && (isIncident(row.kind) || isTurn(row.kind)) && !row.heard) {
      sound(row.kind)
      row.heard = true
    }
    if (row?.kind === 'drone' && !row.exploded && row.at - race.distance <= race.stage.speed * 0.16) {
      row.exploded = true
      sound('burst')
    }
    if (before !== race.faults) sound('hit')
    if (race.distance >= step) {
      if (!race.action) sound('step')
      step = race.distance + 1.95
    }
    if (race.result === 'fall') {
      sound('fall')
      mode = 'fall'
      resetSwipe()
    } else if (race.result === 'blocked') {
      gateBlocked()
    } else if (race.result === 'miss' || race.result === 'out') {
      sound('miss')
      result(false)
    } else if (race.result === 'board') {
      mode = 'board'
      resetSwipe()
    }
  } else if (mode === 'fall') {
    race.fallTime += dt
    if (race.fallTime >= 0.56) result(false)
  } else if (mode === 'board') {
    boarding += dt
    if (boarding >= 1.05 && boarding - dt < 1.05) sound('board')
    if (boarding >= 1.9) result(true)
  }
  updateHud()
  world.render(race, boarding)
}
requestAnimationFrame(frame)
document.addEventListener('pointerdown', unlock, { once: true })
el('start').onclick = () => {
  unlock()
  sound('button')
  start(0)
}
el('help').onclick = () => {
  unlock()
  sound('button')
  help()
}
el('selectStage').onclick = () => {
  unlock()
  sound('button')
  mode = 'select'
  const themes = [
    '朝のホーム',
    '落下する案内板',
    '車の突入',
    '階段ダッシュ',
    '爆風とドローン',
    '改札と怪物の襲撃',
    'マグマとUFOの襲撃',
  ]
  modal('STAGE SELECT', 'ステージ選択', '', [
    ...stages.map((stage, i) => [
      '<b style="color:#' +
        stage.color.toString(16).padStart(6, '0') +
        '">0' +
        (i + 1) +
        '</b> ' +
        stage.name +
        '<small>' +
        themes[i] +
        '</small>',
      () => start(i),
    ]),
    ['タイトルに戻る', home],
  ])
}
el('pauseBtn').onclick = pause
el('sound').onclick = () => {
  unlock()
  toggle()
  el('sound').innerHTML = icon(enabled ? 'speaker' : 'mute')
  el('sound').setAttribute('aria-pressed', String(enabled))
}
el('sound').setAttribute('aria-pressed', 'true')
el('full').hidden = !document.fullscreenEnabled
el('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    el('full').hidden = true
  }
}
document.onfullscreenchange = () => {
  el('full').innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand')
}
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Escape') {
    if (mode === 'pause') ready(1.6)
    else if (mode === 'help' || mode === 'select') home()
    else pause()
  } else if (mode === 'run' && keys[e.code]) {
    e.preventDefault()
    action(keys[e.code])
  } else if (e.code === 'Tab' && !el('overlay').hidden) {
    e.preventDefault()
    const buttons = [...el('options').children]
    buttons[
      (buttons.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length
    ].focus()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('resize', () => {
  resetSwipe()
  if (world) {
    world.resize()
    if (demo) world.render(demo, 0, true)
    else if (race) world.render(race, boarding)
  }
})
showStation()
