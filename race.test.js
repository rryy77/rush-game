import { test } from 'node:test'
import { swipeDirection } from './swipe.js'
import assert from 'node:assert/strict'
import {
  act,
  lanes,
  walkerZ,
  laneWidth,
  newRace,
  stages,
  tick,
  visibleWave,
  runnerLane,
  isIncident,
  kidLane,
  requiredAction,
  duration,
  pitLength,
} from './race.js'

function rng(seed) {
  let state = seed
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
}
for (const [i, stage] of stages.entries()) {
  test(stage.name + ' has varied, reachable layouts and shows only the nearest obstacle', () => {
    const patterns = new Set()
    const minBarrierGap = [0.88, 0.73, 0.64, 0.73, 0.7, 0.68][i]
    const minCrowdGap = [0.8, 0.68, 0.6, 0.63, 0.61, 0.61][i]
    for (let seed = 0; seed < 250; seed++) {
      const race = newRace(i, rng(seed + 3298))
      assert.equal(visibleWave(race), null)
      let last = 0
      let previousKind = ''
      let lastGate = -Infinity
      let streak = 0
      let people = 0
      let exits = [0]
      const platform = race.rows.filter((row) => !row.kids)
      const events = platform.filter((row) => isIncident(row.kind))
      assert.deepEqual(events.map((row) => row.kind).sort(), [...stage.events].sort())
      assert.equal(events.filter((row) => row.kind === 'car').length, i >= 2 ? 2 : 0)
      assert.equal(events.filter((row) => row.kind === 'drone').length, i >= 4 ? 3 : 0)
      const gaps = events.filter((row) => row.kind === 'collapse')
      assert.equal(gaps.length, i === 5 ? 3 : 0)
      if (i === 5) {
        assert.ok(
          platform
            .filter((r) => r.kind !== 'person')
            .slice(0, 2)
            .some((r) => r.kind === 'collapse'),
        )
        for (const gap of gaps) assert.ok(gap.approach > 1.25)
      }
      assert.equal(race.rows.length - platform.length, i >= 3 ? 4 : 0)
      if (i >= 3) assert.ok(race.rows.slice(0, 4).every((row) => row.kind === 'kids'))
      if (i) {
        assert.ok(
          platform
            .filter((row) => row.kind !== 'person')
            .slice(0, 2)
            .some((row) => isIncident(row.kind)),
        )
        for (const kind of ['jump', 'crouch', 'sign', 'runner'])
          assert.ok(platform.some((row) => row.kind === kind))
      }
      patterns.add(race.rows.map((row) => row.kind + row.open.join('')).join('/'))
      for (const row of race.rows) {
        const interval = (row.at - last) / stage.speed
        if (row.kids) {
          assert.ok(interval >= 1)
          assert.equal(row.kids.length + row.open.length, 5)
          for (const kid of row.kids) {
            assert.ok(!row.open.includes(kid.lane))
            assert.equal(kidLane(kid, 0.53), kid.lane)
            assert.equal(kidLane(kid, 0), kid.lane)
            assert.ok(Math.abs(kidLane(kid, 1.03) - kid.lane) > 0.8)
          }
        } else if (row.kind === 'person') {
          if (previousKind === 'drone')
            for (const from of lanes) assert.ok(row.open.some((to) => Math.abs(to - from) <= 2))
          people++
          streak++
          if (previousKind === 'person') {
            assert.ok(Math.abs(interval - stage.crowdGap) <= 0.040001)
            assert.ok(interval >= minCrowdGap - 1e-8)
          } else assert.ok(interval >= minBarrierGap)
        } else {
          assert.ok(interval >= minBarrierGap)
          assert.ok(streak >= 2 && streak <= 4)
          assert.ok((row.at - lastGate) / stage.speed > 1.6)
          lastGate = row.at
          streak = 0
        }
        previousKind = row.kind
        last = row.at
        race.distance = row.at - stage.speed * 1.36
        assert.equal(visibleWave(race), null)
        race.distance = row.at - stage.speed * 0.35
        assert.equal(visibleWave(race), row)
        race.next++
        if (row.runner) {
          const { start, lane, feint, turn, lock } = row.runner
          assert.ok(Math.abs(runnerLane(row, row.approach) - start) < 1e-8)
          assert.ok(Math.abs(runnerLane(row, row.approach - (row.approach - lock) * turn) - feint) < 1e-8)
          assert.ok((start - feint) * (lane - feint) > 0)
          for (const remaining of [lock, lock / 2, 0]) assert.equal(runnerLane(row, remaining), lane)
          assert.ok(!row.open.includes(lane))
          assert.ok(!row.walkers.some((w) => w.lane === lane))
          assert.equal(row.walkers.length, 2)
          assert.equal(row.open.length, 2)
        }
        if (row.kind !== 'person' && row.kind !== 'runner' && !row.kids) continue
        assert.ok(row.open.length >= 1)
        for (const lane of exits) {
          assert.ok(row.open.some((next) => Math.abs(next - lane) <= 2))
          assert.ok(!row.open.includes(lane))
        }
        exits = row.open
        for (const w of row.walkers) {
          const t = row.at / stage.speed
          assert.ok(walkerZ(w, t) > walkerZ(w, t - 1))
          assert.ok(Math.abs(walkerZ(w, t) + row.at) < 1e-8)
        }
      }
      assert.ok(streak >= 2 && streak <= 4)
      assert.equal(people, [15, 20, 26, 24, 25, 28][i])
      assert.equal(race.rows.length, stage.waves)
      assert.ok(last < stage.distance - stage.speed * 1.2)
    }
    assert.equal(patterns.size, 250)
  })
  test(stage.name + ' can be completed by reacting to each visible wave at 10–120 fps', () => {
    for (const fps of [10, 30, 60, 120]) {
      for (let seed = 0; seed < 32; seed++) {
        const race = newRace(i, rng(seed + 1538))
        let wait = 0
        while (!race.result) {
          tick(race, 1 / fps)
          const row = visibleWave(race)
          if (!row) continue
          if (
            row.open.length &&
            !row.open.includes(race.lane) &&
            race.elapsed > wait &&
            row.at - race.distance < stage.speed * (row.runner?.lock ?? (row.kids ? 0.54 : 0.65))
          ) {
            const target = row.open.reduce((a, b) =>
              Math.abs(a - race.lane) < Math.abs(b - race.lane) ? a : b,
            )
            assert.ok(act(race, target > race.lane ? 'right' : 'left'))
            wait = race.elapsed + 0.17
          } else if (!row.open.length && !race.action && row.at - race.distance < stage.speed * 0.51) {
            assert.ok(act(race, requiredAction(row.kind)))
          }
        }
        assert.equal(race.faults, 0)
        assert.equal(race.result, 'board')
        assert.equal(race.next, stage.waves)
      }
    }
  })
  test('Fourth hit stops ' + stage.name + ' immediately, even with time left', () => {
    const race = newRace(i)
    while (!race.result) tick(race, 1 / 60)
    assert.equal(race.faults, 4)
    assert.equal(race.result, 'out')
    assert.ok(race.remaining > 0)
    assert.ok(race.rows[race.next - 1].hit)
    const finalDistance = race.distance
    tick(race, 0.1)
    assert.equal(race.distance, finalDistance)
    assert.equal(act(race, 'left'), false)
    assert.equal(newRace(i).faults, 0)
  })
  test('Three hits still allow boarding at ' + stage.name, () => {
    const race = newRace(i, rng(200))
    let acted = -1
    while (!race.result) {
      const row = visibleWave(race)
      if (row && acted !== race.next && row.at - race.distance < stage.speed * 0.4) {
        acted = race.next
        const miss = race.next < 3
        if (row.open.length) {
          const target = miss ? lanes.find((l) => !row.open.includes(l)) : row.open[0]
          while (race.lane !== target) assert.ok(act(race, target > race.lane ? 'right' : 'left'))
        } else if (!miss) assert.ok(act(race, requiredAction(row.kind)))
      }
      tick(race, 1 / 60)
    }
    assert.equal(race.faults, 3)
    assert.equal(race.result, 'board')
    assert.ok(Math.abs(race.remaining - 1) < 1e-7)
  })
}
test('Swipe on the dominant axis, ignoring taps and allowing ambiguous diagonals to settle', () => {
  for (const threshold of [18, 19.5, 26]) {
    assert.equal(swipeDirection(0, 0, threshold, true), null)
    assert.equal(swipeDirection(threshold - 1, -6, threshold, true), null)
    assert.equal(swipeDirection(-threshold, 3, threshold), 'left')
    assert.equal(swipeDirection(threshold, -5, threshold), 'right')
    assert.equal(swipeDirection(6, -threshold, threshold), 'jump')
    assert.equal(swipeDirection(-2, threshold, threshold), 'crouch')
    assert.equal(swipeDirection(threshold, threshold - 1, threshold), null)
    assert.equal(swipeDirection(threshold, threshold - 1, threshold, true), 'right')
    assert.equal(swipeDirection(-threshold, threshold * 1.5, threshold), 'crouch')
  }
})

test('Crouching and jumping allow a lane change, then end automatically', () => {
  for (const action of ['jump', 'crouch']) {
    const race = newRace(0)
    assert.ok(act(race, action))
    tick(race, duration / 2)
    assert.ok(act(race, 'left'))
    assert.equal(race.action, action)
    assert.equal(race.lane, -1)
    tick(race, duration / 2)
    assert.equal(race.action, '')
    assert.ok(act(race, action))
  }
})

test('One swipe per lane, bounded to five lanes', () => {
  const race = newRace(0)
  for (const sign of [-1, 1]) {
    const dir = sign < 0 ? 'left' : 'right'
    for (let i = 1; i <= 2; i++) {
      assert.ok(act(race, dir))
      tick(race, 0.2)
      assert.equal(race.x, sign * i * laneWidth)
    }
    assert.equal(act(race, dir), false)
    for (let i = 0; i < 2; i++) act(race, sign < 0 ? 'right' : 'left')
    tick(race, 0.2)
    assert.equal(race.x, 0)
  }
})
test('Use the selected lane even while the camera moves and deduct once per collision', () => {
  const sample = newRace(2, rng(19))
  for (const [n, row] of sample.rows.entries()) {
    if (!row.open.length) continue
    for (const lane of lanes) {
      const race = newRace(2, rng(19))
      race.next = n
      race.distance = row.at - 0.01
      while (race.lane !== lane) act(race, lane > 0 ? 'right' : 'left')
      tick(race, 0.01)
      tick(race, 0.02)
      assert.equal(race.faults, row.open.includes(lane) ? 0 : 1)
      assert.ok(Math.abs(race.remaining - (race.stage.limit - 0.03 - 2 * race.faults)) < 1e-8)
    }
  }
})
test('Barriers require the appropriate action within the timing window', () => {
  for (const [kind, required] of [
    ['jump', 'jump'],
    ['crouch', 'crouch'],
    ['car', 'jump'],
    ['sign', 'crouch'],
    ['drone', 'jump'],
    ['collapse', 'jump'],
  ]) {
    for (const [action, seconds, hit] of [
      [required, 0.4, 0],
      [required, 0.8, 1],
      [required, 0.025, 1],
      [required === 'jump' ? 'crouch' : 'jump', 0.4, 1],
      ['right', 0.4, 1],
    ]) {
      const race = newRace(5)
      race.next = race.rows.findIndex((row) => row.kind === kind)
      race.distance = race.rows[race.next].at - race.stage.speed * seconds
      if (kind === 'drone') race.rows[race.next].target = 0
      act(race, action)
      for (let i = 0; i < seconds * 60 + 1; i++) tick(race, 1 / 60)
      assert.equal(race.faults, hit)
    }
  }
})

test('Drones cover left, centre and right once each, in random order, independent of player movement', () => {
  for (const stage of [4, 5]) {
    const patterns = new Set()
    const targets = new Set()
    for (let seed = 1; seed <= 120; seed++) {
      const rows = newRace(stage, rng(seed)).rows.filter((r) => r.kind === 'drone')
      const drops = rows.map((r) => r.target)
      assert.deepEqual(drops.map(Math.sign).sort(), [-1, 0, 1])
      patterns.add(drops.join())
      for (const drop of drops) targets.add(drop)
    }
    assert.deepEqual(
      [...targets].sort((a, b) => a - b),
      lanes,
    )
    assert.ok(patterns.size >= 12)
    for (const target of lanes)
      for (const finish of lanes) {
        const r = newRace(stage, rng(75))
        r.next = r.rows.findIndex((row) => row.kind === 'drone')
        const row = r.rows[r.next]
        row.target = target
        r.distance = row.at - 1.1 * r.stage.speed
        r.lane = -target
        tick(r, 0.02)
        while (r.lane !== finish) act(r, r.lane < finish ? 'right' : 'left')
        while (!row.passed) tick(r, 0.02)
        assert.equal(row.target, target)
        assert.equal(r.faults, Math.abs(target - finish) <= 1 ? 1 : 0)
      }
  }
})

test('Jump must span both lips of a collapse. Missing costs one hit and play continues.', () => {
  const edge = pitLength / (2 * stages[5].speed)
  for (const lane of lanes) {
    for (const seconds of [
      0,
      edge - 0.01,
      edge + 0.01,
      0.4,
      duration - edge - 0.01,
      duration - edge + 0.01,
    ]) {
      const r = newRace(5, rng(22))
      r.next = r.rows.findIndex((row) => row.kind === 'collapse')
      const row = r.rows[r.next]
      r.distance = row.at - seconds * r.stage.speed
      r.lane = lane
      if (seconds) act(r, 'jump')
      while (r.distance < row.at + pitLength) tick(r, 1 / 60)
      const missed = seconds < edge || seconds > duration - edge
      assert.equal(row.hit, missed)
      assert.equal(r.faults, Number(missed))
      assert.equal(r.result, '')
      assert.ok(Math.abs(r.remaining - (r.stage.limit - r.elapsed - 2 * r.faults)) < 1e-7)
    }
  }
})
