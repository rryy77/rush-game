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
  isTurn,
  outsideBlast,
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
      assert.equal(visibleWave(race), stage.entrance ? race.rows[0] : null)
      let last = 0
      let previousKind = ''
      let lastGate = -Infinity
      let streak = 0
      let people = 0
      let exits = [0]
      const isSpecial = (kind) => isTurn(kind) || kind === 'icoca' || kind === 'gate'
      const platform = race.rows.filter(({ kind, kids }) => !kids && !isSpecial(kind))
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
      assert.equal(race.rows.length - platform.length, i === 5 ? 8 : i >= 3 ? 4 : 0)
      if (i >= 3)
        assert.ok(
          race.rows.slice(stage.entrance ? 2 : 0, stage.entrance ? 6 : 4).every((row) => row.kind === 'kids'),
        )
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
        const special = isSpecial(row.kind)
        if (special) {
          assert.ok(interval >= 1.5)
          assert.equal(row.open.length, 1)
          assert.equal(row.walkers.length, 0)
        } else if (row.kids) {
          assert.ok(interval >= 1)
          assert.equal(row.kids.length, 4)
          assert.equal(row.open.length, 1)
          assert.equal(new Set(row.kids.map((k) => k.lane)).size, 4)
          assert.equal(row.kids.length + row.open.length, 5)
          for (const kid of row.kids) {
            assert.ok(!row.open.includes(kid.lane))
            assert.equal(kidLane(kid, 0.64), kid.lane)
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
        assert.equal(visibleWave(race), special ? row : null)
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
        if (!special && row.kind !== 'person' && row.kind !== 'runner' && !row.kids) continue
        assert.ok(row.open.length >= 1)
        if (!isTurn(row.kind)) {
          for (const lane of exits) {
            assert.ok(row.open.some((next) => Math.abs(next - lane) <= 2))
            assert.ok(!row.open.includes(lane))
          }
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
            row.at - race.distance <
              stage.speed *
                (row.runner?.lock ??
                  (isTurn(row.kind) ? 1.31 : row.kind === 'gate' ? 1.08 : row.kids ? 0.63 : 0.65))
          ) {
            const target = row.open.reduce((a, b) =>
              Math.abs(a - race.lane) < Math.abs(b - race.lane) ? a : b,
            )
            assert.ok(act(race, target > race.lane ? 'right' : 'left'))
            wait = race.elapsed + 0.17
          } else if (
            (!row.open.length || row.kind === 'gate') &&
            !race.action &&
            row.at - race.distance < stage.speed * 0.51
          ) {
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
        const miss = race.faults < 3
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
      for (const row of rows) {
        assert.equal(Math.abs(row.safeLane), 2)
        assert.equal(lanes.filter((l) => outsideBlast(row, l)).length, 1)
        assert.equal(outsideBlast(row, row.target), false)
      }
    }
    assert.deepEqual(
      [...targets].sort((a, b) => a - b),
      lanes,
    )
    assert.ok(patterns.size >= 12)
    for (const safeLane of [-2, 2])
      for (const finish of lanes) {
        const r = newRace(stage, rng(75))
        r.next = r.rows.findIndex((row) => row.kind === 'drone')
        const row = r.rows[r.next]
        row.safeLane = safeLane
        const target = (row.target = -safeLane)
        r.distance = row.at - 1.1 * r.stage.speed
        r.lane = -target
        tick(r, 0.02)
        while (r.lane !== finish) act(r, r.lane < finish ? 'right' : 'left')
        while (!row.passed) tick(r, 0.02)
        assert.equal(row.target, target)
        assert.equal(r.faults, finish === safeLane ? 0 : 1)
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

test('Stage 6 routes through the ticket hall, stairs, broken left wall, city and broken right wall', () => {
  const cards = new Set(),
    gates = new Set()
  for (let seed = 0; seed < 240; seed++) {
    const { rows, stage } = newRace(5, rng(seed))
    const [card, gate] = rows
    assert.equal(card.kind, 'icoca')
    assert.equal(gate.kind, 'gate')
    assert.notEqual(card.open[0], gate.open[0])
    cards.add(card.open[0])
    gates.add(gate.open[0])
    const top = stage.entrance * stage.speed
    assert.ok(gate.at < top && rows[2].at > top)
    const left = rows.findIndex((x) => x.kind === 'escape'),
      right = rows.findIndex((x) => x.kind === 'return')
    assert.equal(left, rows.findIndex((x) => x.kind === 'collapse') + 1)
    assert.ok(right > left)
    assert.deepEqual(rows[left].open, [-2])
    assert.deepEqual(rows[right].open, [2])
    const street = rows.slice(left + 1, right)
    assert.ok(street.filter((x) => x.kind === 'person').length >= 4)
    assert.ok(street.some((x) => x.kind === 'drone'))
    assert.ok(rows.slice(right + 1).some((x) => x.kind === 'collapse'))
    for (const [i, row] of rows.entries()) {
      assert.equal(row.outside, i > left && i <= right)
      if (row.kind === 'collapse') assert.ok(!row.outside)
      if (isTurn(row.kind)) {
        assert.ok(row.approach > 1.7)
        assert.ok(rows[i + 1].approach > 1.8)
      }
    }
  }
  assert.equal(cards.size, 4)
  assert.equal(gates.size, 5)
})

test('Only a card, the lit gate and a well-timed jump clear the gate without a hit', () => {
  for (const pick of [false, true])
    for (const atGate of [false, true])
      for (const jump of [false, true]) {
        const race = newRace(5, rng(99))
        const [card, gate] = race.rows
        const move = (target) => {
          while (race.lane !== target) assert.ok(act(race, race.lane < target ? 'right' : 'left'))
        }
        if (pick) move(card.open[0])
        while (!card.passed) tick(race, 0.02)
        assert.equal(race.hasCard, pick)
        assert.equal(race.faults, 0)
        move(atGate ? gate.open[0] : card.open[0])
        while (gate.at - race.distance > 0.42 * race.stage.speed) tick(race, 0.02)
        if (jump) act(race, 'jump')
        while (!gate.passed) tick(race, 0.02)
        assert.equal(race.faults, pick && atGate && jump ? 0 : 1)
        assert.equal(race.hasCard, false)
      }
})

test('The monster and the work barrier each need their own edge lane, even when jumping', () => {
  for (const kind of ['escape', 'return'])
    for (const lane of lanes) {
      const r = newRace(5, rng(4))
      r.next = r.rows.findIndex((x) => x.kind === kind)
      const row = r.rows[r.next]
      r.distance = row.at - r.stage.speed * 0.35
      r.lane = lane
      act(r, 'jump')
      while (!row.passed) tick(r, 0.03)
      assert.equal(r.faults, Number(lane !== (kind === 'escape' ? -2 : 2)))
      assert.equal(r.rows[r.next].outside, kind === 'escape')
    }
})
