import { newRace } from './race.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const browser = await chromium.launch({
  executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e))
  // Give the test runner a reproducible course without exposing any in-game prompts.
  const fixed = () => {
    Math.random = () => 0.43
  }
  if (process.argv[2]) {
    await page.addInitScript(fixed)
    await page.goto(process.argv[2])
  } else {
    await page.context().setOffline(true)
    await page.evaluate(fixed)
    await page.setContent(readFileSync('morning-rush.html', 'utf8'))
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForSelector('#world canvas')
  if (process.env.CAPTURE) {
    await page.waitForTimeout(750)
    await page.screenshot({ path: process.env.CAPTURE + '-home.png' })
  }
  assert.equal(await page.locator('#controls, #hud button, [id^="btn-"]').count(), 0)
  await page.tap('#sound')
  await page.tap('#selectStage')
  await page.tap('#options button:nth-child(2)')
  await page.waitForFunction(() => document.getElementById('stage').textContent === 'STAGE 02')
  await page.tap('#pauseBtn')
  await page.tap('#options button:last-child')
  await page.tap('#help')
  assert.match(await page.innerText('#info'), /下にスワイプでしゃがむ/)
  await page.tap('#options button:first-child')
  await page.waitForFunction(() => !document.getElementById('hud').hidden)
  await page.keyboard.press('Escape')
  assert.equal(await page.textContent('#heading'), '一時停止')
  await page.tap('#options button:first-child')
  let index = 0
  for (const [width, height] of [
    [390, 844],
    [360, 800],
    [665, 380],
    [375, 812],
    [360, 780],
    [390, 844],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(
      () => !document.getElementById('hud').hidden && document.getElementById('overlay').hidden,
    )
    const race = newRace(index++, () => 0.43)
    if (index === 6) assert.match(await page.innerText('#eventNotice'), /ICOCA/)
    if (index === 7) assert.match(await page.innerText('#eventNotice'), /屋根/)
    await page.evaluate(({ stage, rows, roofs }) => {
      let roof = 0
      let takeoff = null
      let next = 0
      let lane = 0
      const world = document.querySelector('#world canvas')
      const directions = { left: [-65, 0], right: [65, 0], jump: [0, -65], crouch: [0, 65] }
      function swipe(action) {
        const [dx, dy] = directions[action]
        for (const [type, f] of [
          ['pointerdown', 0],
          ['pointermove', 0.6],
          ['pointerup', 1],
        ]) {
          world.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              pointerId: 2,
              isPrimary: true,
              pointerType: 'touch',
              clientX: innerWidth / 2 + f * dx,
              clientY: innerHeight / 2 + f * dy,
            }),
          )
        }
      }
      const onTick = () => {
        const row = rows[next]
        if (!row) return
        const meters = Number(document.getElementById('meters').textContent.split(' ')[1])
        const distance = stage.distance - meters
        if (roof < roofs.length) {
          if (takeoff === null) {
            if (roofs[roof].end - distance > stage.speed * 0.32) return
            swipe('jump')
            takeoff = distance
            return
          }
          if (distance - takeoff < stage.speed * 0.12) return
          const dest = roofs[roof + 1]
          const open = dest?.lanes.filter((l) => l !== dest.bomb?.lane) ?? [0]
          if (!open.includes(lane)) {
            const direction = lane < open[0] ? 1 : -1
            swipe(direction === 1 ? 'right' : 'left')
            lane += direction
            return
          }
          roof++
          takeoff = null
          return
        }
        const seconds = (row.at - distance) / stage.speed
        // The next pair can be only 0.60s apart. Wait for the prior crossing.
        const lead = { escape: 1.4, return: 1.4, gate: 1.2, icoca: 1, person: 0.4 }
        if (seconds > (row.runner?.lock ?? lead[row.kind] ?? 0.52)) return
        if (row.open.length) {
          const best = row.open.reduce((a, b) => (Math.abs(a - lane) < Math.abs(b - lane) ? a : b))
          if (best !== lane) {
            swipe(best < lane ? 'left' : 'right')
            lane += Math.sign(best - lane)
            return
          }
          if (row.kind === 'gate') {
            if (seconds > 0.47) return
            swipe('jump')
          }
        } else swipe({ car: 'jump', sign: 'crouch', drone: 'jump', collapse: 'jump' }[row.kind] ?? row.kind)
        next++
      }
      const observer = new MutationObserver(onTick)
      observer.observe(document.getElementById('meters'), { childList: true })
      window.observer = observer
    }, race)
    if (index === 1 && process.env.CAPTURE) {
      await page.waitForFunction(() => document.getElementById('meters').textContent.includes('170 m'))
      await page.screenshot({ path: process.env.CAPTURE + '-game.png' })
    }
    assert.equal(await page.locator('#cue, .hint, #lanes .open, #lanes .blocked').count(), 0)
    await page.waitForFunction(() => !document.getElementById('overlay').hidden, null, { timeout: 360000 })
    await page.evaluate(() => window.observer.disconnect())
    console.log(await page.innerText('#panel'))
    assert.equal(await page.innerText('#heading'), '乗車成功！')
    assert.match(await page.innerText('#info'), /0 回/)
    if ((await page.innerText('#eyebrow')) !== 'ALL CLEAR') await page.tap('#options button:first-child')
  }
  assert.equal(await page.innerText('#eyebrow'), 'ALL CLEAR')
  await page.tap('#options button:last-child')
  await page.tap('#selectStage')
  await page.tap('#options button:nth-child(7)')
  await page.waitForFunction(
    () => document.getElementById('heading').textContent === 'マグマに落下！',
    null,
    {
      timeout: 75000,
    },
  )
  assert.equal(await page.innerText('#hits'), '0 / 4')
  await page.tap('#options button:last-child')
  await page.tap('#selectStage')
  await page.tap('#options button:nth-child(6)')
  await page.waitForFunction(() => document.getElementById('eyebrow').textContent === 'GATE CLOSED', null, {
    timeout: 75000,
  })
  assert.match(await page.innerText('#heading'), /ICOCA/)
  await page.tap('#options button:first-child')
  assert.match(await page.innerText('#eventNotice'), /拾え/)
  assert.equal(await page.innerText('#hits'), '1 / 4')
  await page.tap('#pauseBtn')
  await page.tap('#options button:last-child')
  await page.tap('#start')
  await page.waitForFunction(() => !document.getElementById('overlay').hidden, null, { timeout: 120000 })
  assert.equal(await page.innerText('#eyebrow'), 'GAME OVER')
  assert.match(await page.innerText('#info'), /4 回/)
  assert.equal(await page.innerText('#hits'), '4 / 4')
  await page.tap('#options button:first-child')
  await page.waitForFunction(() => !document.getElementById('countdown').hidden)
  assert.equal(await page.innerText('#hits'), '0 / 4')
  assert.deepEqual(errors, [])
  console.log('Browser checks passed.')
} finally {
  await browser.close()
}
