export const stages = [
  {
    name: '朝日町',
    distance: 180,
    speed: 9,
    limit: 27,
    color: 0x00bda9,
    waves: 20,
    barriers: 5,
    events: [],
    extraTime: 0,
    crowdGap: 0.84,
    sight: 1.35,
    secondGap: 0.3,
  },
  {
    name: '青葉台',
    distance: 252,
    speed: 10.5,
    limit: 31,
    color: 0x1aa9e3,
    waves: 28,
    barriers: 8,
    events: ['runner', 'sign', 'runner', 'sign'],
    extraTime: 0.125,
    runnerLock: 0.46,
    crowdGap: 0.72,
    sight: 1.18,
    secondGap: 0.12,
  },
  {
    name: '中央駅',
    distance: 324,
    speed: 12,
    limit: 34,
    color: 0xff8522,
    waves: 36,
    barriers: 10,
    events: ['car', 'runner', 'sign', 'car', 'runner', 'sign'],
    extraTime: 0.09,
    runnerLock: 0.42,
    crowdGap: 0.64,
    sight: 1.04,
    secondGap: 0.04,
  },
  {
    name: '桜坂',
    distance: 341,
    speed: 11,
    limit: 38,
    color: 0xf35b8d,
    waves: 37,
    barriers: 9,
    stairs: true,
    events: ['car', 'runner', 'sign', 'car', 'runner', 'sign'],
    extraTime: 0.12,
    runnerLock: 0.44,
    crowdGap: 0.67,
    sight: 1.18,
    secondGap: 0.17,
  },
  {
    name: '新都心',
    distance: 396,
    speed: 12,
    limit: 40,
    color: 0x9664ff,
    waves: 39,
    barriers: 10,
    stairs: true,
    events: ['car', 'runner', 'sign', 'car', 'runner', 'drone', 'drone', 'drone'],
    extraTime: 0.12,
    runnerLock: 0.42,
    crowdGap: 0.65,
    sight: 1.16,
    secondGap: 0.13,
  },
  {
    name: '深川',
    distance: 576,
    speed: 12,
    limit: 55,
    entrance: 4,
    detour: true,
    color: 0xf44b3c,
    waves: 48,
    barriers: 12,
    stairs: true,
    events: ['car', 'runner', 'sign', 'car', 'drone', 'drone', 'drone', 'collapse', 'collapse', 'collapse'],
    extraTime: 0.12,
    runnerLock: 0.42,
    crowdGap: 0.65,
    sight: 1.16,
    secondGap: 0.13,
  },
]
// The station section follows the same rules and pace as Fukagawa.
const bayRoadSeconds = 17
const station = stages[5]
stages.push({
  ...station,
  name: '湾岸',
  color: 0x00d4ec,
  roadLength: bayRoadSeconds * station.speed,
  distance: station.distance + bayRoadSeconds * station.speed,
  limit: station.limit + bayRoadSeconds,
})
export const pitLength = 3.36
export const hitLimit = 4
// World distance to the top step, shared by the course, camera and children.
export const stairStart = (stage) => (stage.roadLength ?? 0) + (stage.entrance ?? 0) * stage.speed
const crossingTimes = [1.56, 2.61, 3.66, 4.71]
export const lanes = [-2, -1, 0, 1, 2]
export const laneWidth = 1.06
export const duration = 0.83
export const clamp = (x) => Math.max(0, Math.min(1, x))
export const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))

// A player who took any previous opening can reach another within two swipes.
// Keep successive openings different, including when a barrier came between them.
const openings = lanes.flatMap((a) => [[a], ...lanes.filter((b) => b > a + 1).map((b) => [a, b])])
const reachable = (set, previous) =>
  set.every((lane) => !previous.includes(lane)) &&
  previous.every((from) => set.some((to) => Math.abs(from - to) <= 2))
function chooseLanes(previous, stage, random, afterBlast = false) {
  // Allow every landing, whether the player jumped or moved to the safe edge.
  let allowed = openings.filter(
    (set) =>
      reachable(set, previous) &&
      (!afterBlast || lanes.every((from) => set.some((to) => Math.abs(from - to) <= 2))),
  )
  if (stage.stairs && random() < 0.65) {
    const close = allowed.filter((set) =>
      previous.every((from) => set.some((to) => Math.abs(from - to) === 1)),
    )
    if (close.length) allowed = close
  }
  const count = random() < stage.secondGap ? 2 : 1
  const preferred = allowed.filter((set) => set.length === count)
  const candidates = preferred.length ? preferred : allowed
  return candidates[Math.floor(random() * candidates.length)]
}

export const isTurn = (kind) => kind === 'escape' || kind === 'return'
const incidents = ['car', 'sign', 'runner', 'drone', 'kids', 'collapse']
export const isIncident = (kind) => incidents.includes(kind)
const actions = {
  jump: 'jump',
  crouch: 'crouch',
  car: 'jump',
  sign: 'crouch',
  drone: 'jump',
  collapse: 'jump',
  gate: 'jump',
}
export const requiredAction = (kind) => actions[kind]

// Two normal commuters flank a three-lane pocket. The sprinter can reverse
// direction inside that pocket, but commits before reaching the player.
function makeRunner(previous, stage, random) {
  const choices = []
  for (const mid of [-1, 0, 1]) {
    const pocket = [mid - 1, mid, mid + 1]
    for (const lane of pocket) {
      const open = pocket.filter((l) => l !== lane)
      if (reachable(open, previous)) choices.push({ mid, lane, open })
    }
  }
  const { mid, lane, open } = choices[Math.floor(random() * choices.length)]
  const dir = lane === mid ? (random() < 0.5 ? 1 : -1) : Math.sign(mid - lane)
  const runner = {
    lane,
    start: mid - dir * (0.34 + random() * 0.65),
    feint: mid + dir * (0.44 + random() * 0.56),
    turn: 0.38 + random() * 0.22,
    lock: stage.runnerLock,
    speed: 4 + random() * 1.7,
  }
  return { open, runner }
}
export function runnerLane(row, remaining) {
  const { start, feint, turn, lane, lock } = row.runner
  if (remaining <= lock) return lane
  const progress = clamp((row.approach - remaining) / (row.approach - lock))
  return progress < turn
    ? start + (feint - start) * smooth(progress / turn)
    : feint + (lane - feint) * smooth((progress - turn) / (1 - turn))
}
// On the stairs, kids run across the lane markings and settle on a path
// before contact. The final lane drives both animation and collision.
function schoolGroup(open, random) {
  return lanes
    .filter((l) => !open.includes(l))
    .map((lane, i) => {
      const side = lane === 0 ? (random() < 0.5 ? 1 : -1) : Math.sign(lane)
      return {
        lane,
        from: lane - side * (1.05 + random() * 1.05),
        lock: 0.64 + random() * 0.055,
        speed: 1.8 + random() * 1.6,
        phase: random() * 6,
        style: (i + Math.floor(random() * 2)) % 4,
      }
    })
}
export function kidLane(kid, eta) {
  if (eta <= kid.lock) return kid.lane
  return kid.lane + (kid.from - kid.lane) * smooth((eta - kid.lock) / 0.37)
}
export const outsideBlast = (row, lane) => row.safeLane === lane

// Reserve extra approach time for slow reveals without taking it from pedestrians.
const lead = { drone: 0.38, collapse: 0.46 }
const take = (list, random) => list.splice(Math.floor(random() * list.length), 1)[0]

// Each set of three drops covers left, middle and right in a new order.
// The player's lane has no effect on the target or the warning on the floor.
function droneTargets(random) {
  return [random() < 0.5 ? -2 : -1, 0, random() < 0.5 ? 1 : 2]
}

function schedule(stage, random) {
  const { barriers, crowdGap, events } = stage
  const stairs = stage.stairs ? crossingTimes : []
  const waves = stage.waves - stairs.length - (stage.entrance ? 2 : 0) - (stage.detour ? 2 : 0)
  const groups = Array(barriers + 1).fill(2)
  const extras = waves - barriers - 2 * groups.length
  const slots = groups.flatMap((_, i) => [i, i])
  if (extras < 0 || extras > slots.length) throw new RangeError('Invalid crowd size')
  for (let n = 0; n < extras; n++) {
    const [group] = slots.splice(Math.floor(random() * slots.length), 1)
    groups[group]++
  }
  const kinds = []
  const first = Math.floor(random() * 2)
  const bars = Array.from({ length: barriers - events.length }, (_, i) =>
    (i + first) % 2 ? 'jump' : 'crouch',
  )
  const specials = events.filter((kind) => !lead[kind])
  // Space long events across the platform. Show the first break in the floor
  // within the first two slots, then vary the order in later sections.
  const reserved = new Map()
  for (const kind of ['collapse', 'drone']) {
    const count = events.filter((event) => event === kind).length
    for (let i = 0; i < count; i++) {
      let start = Math.floor((i * barriers) / count)
      let end = Math.floor(((i + 1) * barriers) / count)
      if (kind === 'collapse' && i === 0) end = Math.min(2, end)
      // The first drone flies over the street. Keep the other pits underground.
      if (stage.detour && kind === 'drone' && i === 0) start = 2
      const available = []
      for (let slot = start; slot < end; slot++) if (!reserved.has(slot)) available.push(slot)
      if (!available.length) throw new RangeError('No room for incident')
      reserved.set(take(available, random), kind)
    }
  }
  let early = false
  for (const [group, length] of groups.entries()) {
    if (group) {
      const force = specials.length && !early && group === 2
      const special =
        force || (specials.length && random() < specials.length / (bars.length + specials.length))
      const kind = reserved.get(group - 1) ?? take(special ? specials : bars, random)
      if (isIncident(kind)) early = true
      kinds.push(kind)
    }
    for (let i = 0; i < length; i++) kinds.push('person')
  }
  // Reserve the start and finish, then give the spare time to the barriers.
  const road = (stage.roadLength ?? 0) / stage.speed
  const entry = stairStart(stage) / stage.speed
  const firstTime = stage.stairs ? 5.74 + entry : 1.9
  const turnTime = 3
  const span = stage.distance / stage.speed - firstTime - 1.25 - (stage.detour ? 2 * turnTime : 0)
  const consecutive = waves - 1 - 2 * barriers
  const extra = stage.extraTime
  const reserve = events.reduce((sum, kind) => sum + extra + (lead[kind] ?? 0), 0)
  const barGap = (span - consecutive * crowdGap - reserve) / (2 * barriers)
  // A pair can be closer than its nominal gap by up to twice the per-row jitter.
  const jitter = 0.02
  if (Math.min(barGap, crowdGap) - 2 * jitter < 0.6) throw new RangeError('Insufficient reaction time')
  let time = firstTime
  const result = []
  if (entry) result.push({ kind: 'icoca', time: road + 1.5 }, { kind: 'gate', time: entry - 0.8 })
  for (const t of stairs) result.push({ kind: 'kids', time: entry + t })
  let barrier = 0,
    outside = false
  kinds.forEach((kind, i) => {
    if (i > 0)
      time +=
        kind === 'person' && kinds[i - 1] === 'person'
          ? crowdGap
          : barGap + (isIncident(kind) ? extra : 0) + (lead[kind] ?? 0)
    // Jitter absolute contact times so spacing varies without accumulating drift.
    result.push({ kind, time: time + (random() * 2 - 1) * jitter, outside })
    if (!stage.detour || kind === 'person') return
    barrier++
    if ((kind === 'collapse' && barrier <= 2) || barrier === 4) {
      // Leave time to reach the edge, then cross the wall before revealing the next row.
      result.push({ kind: outside ? 'return' : 'escape', time: time + 1.8, outside })
      time += turnTime
      outside = !outside
    }
  })
  return result
}

function obstacles(stage, random) {
  let previous = [0]
  let lastTime = 0
  let afterBlast = false
  let targets = []
  return schedule(stage, random).map(({ kind, time, outside = false }) => {
    const at = time * stage.speed
    const approach = time - lastTime
    lastTime = time
    let layout = { open: [] }
    if (kind === 'drone') {
      if (!targets.length) targets = droneTargets(random)
      layout.target = take(targets, random)
      // Keep all five drop points possible, but leave exactly one edge clear.
      layout.safeLane = layout.target === 0 ? (random() < 0.5 ? -2 : 2) : -2 * Math.sign(layout.target)
    }
    if (kind === 'kids' || kind === 'gate' || kind === 'icoca') {
      const exits = lanes.filter((lane) => reachable([lane], previous))
      layout.open = [exits[Math.floor(random() * exits.length)]]
    }
    if (kind === 'kids') layout.kids = schoolGroup(layout.open, random)
    if (isTurn(kind)) layout.open = [kind === 'escape' ? -2 : 2]
    if (kind === 'runner') layout = makeRunner(previous, stage, random)
    if (kind === 'person') layout.open = chooseLanes(previous, stage, random, afterBlast)
    const { open } = layout
    afterBlast = kind === 'drone'
    if (open.length) previous = open
    const walkers =
      kind === 'person' || kind === 'runner'
        ? lanes
            .filter((l) => !open.includes(l) && l !== layout.runner?.lane)
            .map((lane) => {
              const seed = Math.floor(random() * 10000)
              const speed = 1.4 + random() * 0.85
              return { lane, seed, speed, startZ: -at - speed * time }
            })
        : []
    return { kind, at, approach, outside, walkers, ...layout, passed: false, hit: false }
  })
}

export function visibleWave(r) {
  if (onRoad(r)) return null
  const next = r.rows[r.next]
  if (next && (next.kind === 'icoca' || next.kind === 'gate' || isTurn(next.kind))) return next
  const sight = lead[next?.kind] || next?.kids ? 1.35 : r.stage.sight
  return next && next.at - r.distance <= sight * r.stage.speed ? next : null
}
// Bounds are in metres along the road. The same bounds place the vehicles,
// drive the approaching trucks, and determine whether a foot has support.
export const onRoad = (r) => r.distance < (r.stage.roadLength ?? 0)
const gap = 3.12
// Times relative to crossing the blast. The roof marker appears before takeoff.
export const ufoTiming = { warning: 1.58, release: 1.13, ignition: 0.36 }

function makeRoad(stage, random, cardLane) {
  if (!stage.roadLength) return []
  const trucks = [2, 5, 8].map((n) => n + Math.floor(random() * 2))
  const roofs = []
  let left = random() < 0.5 ? -1 : 0
  const count = 12
  const firstEnd = 1.72 * stage.speed
  for (let i = 0; i < count; i++) {
    if (i) {
      const starts = [-2, -1, 0, 1].filter(
        (l) =>
          l !== left &&
          Math.abs(l - left) <= 2 &&
          (i < count - 1 || [l, l + 1].every((x) => Math.abs(cardLane - x) <= 2)),
      )
      // Two lane shifts break up long runs along one side of the street.
      const shifts = starts.filter((l) => Math.abs(l - left) === (i % 3 === 0 ? 2 : 1))
      const choices = shifts.length ? shifts : starts
      left = choices[Math.floor(random() * choices.length)]
    }
    const truck = trucks.includes(i)
    roofs.push({
      start: i ? roofs[i - 1].end + gap : -4,
      end: firstEnd + ((stage.roadLength - gap - firstEnd) * i) / (count - 1),
      lanes: [left, left + 1],
      truck,
      height: truck ? 0.65 : 0,
      paint: Math.floor(random() * 6),
    })
  }
  // One breather halfway across. Target the overlapping lane more often, so
  // just steering to the nearest part of a vehicle won't dodge every blast.
  for (let i = 1; i < count; i++) {
    if (i === count / 2) continue
    const roof = roofs[i]
    const previous = roofs[i - 1].lanes
    const near = roof.lanes[0] > previous[0] ? 0 : 1
    const canReachFar = previous.every((from) => Math.abs(roof.lanes[1 - near] - from) <= 2)
    const aim = canReachFar && random() < 0.68 ? near : 1 - near
    roof.bomb = { lane: roof.lanes[aim], at: roof.start + 0.49 * stage.speed }
  }
  return roofs
}

// Oncoming trucks brake just as the front of the cab reaches the landing
// point. The queue behind them follows at the same spacing.
export function roofOffset(roofs, index, distance) {
  let offset = 0
  for (let i = 0; i <= index; i++) {
    const roof = roofs[i]
    if (roof.truck) offset += 9 * smooth((roof.start - distance) / 18)
  }
  return offset
}
export function roofAt(roofs, distance) {
  return roofs.find((roof, i) => {
    const local = distance - roofOffset(roofs, i, distance)
    return local >= roof.start && local <= roof.end
  })
}

function collision(r, obstacle) {
  obstacle.hit = true
  r.faults++
  r.stun = 0.45
  r.remaining -= 2
}

function checkFooting(r, dt) {
  const jumping = r.action === 'jump'
  if (jumping && r.phase < 1) {
    r.offSide = 0
    return
  }
  // A frame may end past the edge. Check the instant of landing too.
  if (jumping) {
    const landing = r.distance - (r.phase - 1) * duration * r.stage.speed
    if (landing < r.stage.roadLength && !roofAt(r.roofs, landing)?.lanes.includes(r.lane)) {
      r.result = 'fall'
      return
    }
  }
  if (!onRoad(r)) return
  const roof = roofAt(r.roofs, r.distance)
  if (!roof) {
    r.result = 'fall'
    return
  }
  // Allow a nearly simultaneous sideways swipe followed by a jump.
  r.offSide = roof.lanes.includes(r.lane) ? 0 : r.offSide + dt
  if (r.offSide > 0.17) r.result = 'fall'
}

// A locked gate never advances to the stairs. Rewind only the approach,
// preserving the collision and its two-second penalty.
export function retryGate(r) {
  if (r.result !== 'blocked') return false
  r.distance = r.stage.roadLength ?? 0
  r.elapsed = r.distance / r.stage.speed
  r.remaining = r.stage.limit - r.elapsed - 2 * r.faults
  r.lane = r.x = r.from = r.phase = r.next = r.stun = r.offSide = 0
  r.shift = 1
  r.action = r.result = ''
  r.hasCard = false
  for (const row of r.rows.slice(0, 2)) row.passed = row.hit = false
  return true
}
export function newRace(index, random = Math.random) {
  const stage = stages[index]
  const rows = obstacles(stage, random)
  return {
    stage,
    index,
    rows,
    roofs: makeRoad(stage, random, rows[0].open[0]),
    offSide: 0,
    fallTime: 0,
    hasCard: false,
    lane: 0,
    x: 0,
    from: 0,
    shift: 1,
    action: '',
    phase: 0,
    distance: 0,
    remaining: stage.limit,
    elapsed: 0,
    faults: 0,
    stun: 0,
    next: 0,
    result: '',
  }
}

// Player runs towards -Z. Each commuter walks towards +Z at their own speed.
export const walkerZ = (walker, t) => walker.startZ + walker.speed * t

export function act(r, action) {
  if (r.result) return false
  if (action === 'left' || action === 'right') {
    const target = r.lane + (action === 'left' ? -1 : 1)
    if (!lanes.includes(target)) return false
    // Commit as soon as the input is recognized. Only the first-person camera interpolates.
    r.lane = target
    r.from = r.x
    r.shift = 0
  } else {
    if (action !== 'jump' && action !== 'crouch') return false
    if (r.action && (onRoad(r) || r.phase < 0.92)) return false
    r.action = action
    r.phase = 0
  }
  return true
}
export function tick(r, dt) {
  if (r.result) return
  dt = Math.min(dt, (r.stage.distance - r.distance) / r.stage.speed, r.remaining)
  r.elapsed += dt
  r.remaining -= dt
  r.stun = Math.max(0, r.stun - dt)
  const previousDistance = r.distance
  r.distance += dt * r.stage.speed
  if (r.stage.distance - r.distance < 1e-8) r.distance = r.stage.distance
  r.shift = clamp(r.shift + dt / 0.158)
  r.x = r.from + (r.lane * laneWidth - r.from) * smooth(r.shift)
  if (r.action) r.phase += dt / duration
  if (r.roofs.length && previousDistance < r.stage.roadLength) {
    checkFooting(r, dt)
    if (r.result === 'fall') return
    // The rising plume reaches above jump height. Score once as we cross it,
    // including a late jump that is still in the air over the new roof.
    for (const { bomb } of r.roofs) {
      if (bomb && previousDistance < bomb.at && r.distance >= bomb.at) {
        bomb.passed = true
        if (r.lane === bomb.lane) collision(r, bomb)
      }
    }
  }
  const row = r.rows[r.next]
  if (row && r.distance >= row.at) {
    row.passed = true
    r.next++
    const contactPhase = r.phase - (r.distance - row.at) / (duration * r.stage.speed)
    // Cross both edges of the missing floor in one jump. Score a miss only
    // once, at the centre, just like one collision with another obstacle.
    const margin = row.kind === 'collapse' ? pitLength / (2 * r.stage.speed * duration) : 0
    const linedUp = row.open.includes(r.lane)
    const timed =
      r.action === requiredAction(row.kind) &&
      contactPhase >= Math.max(margin, 0.095) &&
      contactPhase <= Math.min(1 - margin, 0.9)
    let safe
    if (row.kind === 'icoca') {
      // A missed card and the closed gate are one obstacle, charged only at the gate.
      r.hasCard = linedUp
      safe = true
    } else if (row.kind === 'gate') {
      safe = r.hasCard && linedUp && timed
      if (safe) r.hasCard = false
      else r.result = 'blocked'
    } else if (row.open.length) safe = linedUp
    else safe = timed || (row.kind === 'drone' && outsideBlast(row, r.lane))
    if (!safe) collision(r, row)
  }
  if (r.phase >= 1) {
    r.action = ''
    r.phase = 0
  }
  if (r.faults >= hitLimit) {
    r.remaining = Math.max(0, r.remaining)
    r.result = 'out'
  } else if (r.remaining <= 0) {
    r.remaining = 0
    r.result = 'miss'
  } else if (r.distance >= r.stage.distance) r.result = 'board'
}
