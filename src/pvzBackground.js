// PVZ ASCII background (port of the Rust terminal animation)
export default function renderPvzBackground(ctx, W, H, t, charDensity = 1) {
  const WIDTH = 70
  const HEIGHT = 5

  if (!renderPvzBackground._state) {
    renderPvzBackground._state = {
      peas: [],
      zombies: [],
      shooters: Array.from({ length: HEIGHT }, (_, i) => i),
      shooterCooldowns: new Array(HEIGHT).fill(0),
      mower: new Array(HEIGHT).fill({ used: false, x: -1 }),
      tick: 0,
    }
  }
  const state = renderPvzBackground._state

  // discrete tick (~80ms)
  const tick = Math.floor(t / 0.08)
  while (state.tick < tick) {
    state.tick += 1

    // random spawn chance per tick (some bursts sometimes)
    if (Math.random() < 0.12) {
      const row = Math.floor(Math.random() * HEIGHT)
      // choose type (regular or conehead)
      const r = Math.random()
      const type = r < 0.16 ? 'cone' : 'regular'
      const hp = type === 'cone' ? 9 : 5
      state.zombies.push({ x: WIDTH - 6, y: row, hp, frame: false, type })
    }

    // occasional small wave
    if (Math.random() < 0.02) {
      const count = 1 + Math.floor(Math.random() * 2)
      for (let i = 0; i < count; i++) {
        const row = Math.floor(Math.random() * HEIGHT)
        state.zombies.push({ x: WIDTH - 6, y: row, hp: 5, frame: false, type: 'regular' })
      }
    }

    // shooters: cooldown handling; shoot only when any zombie in row
    for (let r = 0; r < HEIGHT; r++) {
      if (state.shooterCooldowns[r] > 0) state.shooterCooldowns[r] -= 1
      const hasZombie = state.zombies.some(z => z.y === r)
      if (hasZombie && state.shooterCooldowns[r] <= 0) {
        state.peas.push({ x: 7, y: r })
        state.shooterCooldowns[r] = 6 // reload time
      }
    }

    // move peas
    for (const p of state.peas) p.x += 1

    // collisions: peas hit first zombie in same cell
    for (const p of state.peas) {
      for (const z of state.zombies) {
        if (p.x === z.x && p.y === z.y) {
          z.hp -= 1
          p.x = WIDTH + 10
          break
        }
      }
    }

    // move zombies: speed depends on type
    for (const z of state.zombies) {
      const speedTick = z.type === 'cone' ? 6 : 4
      if (state.tick % speedTick === 0) z.x -= 1
      z.frame = !z.frame
    }

    // lawnmower check: if zombie reaches house (x <= 1) and mower unused, trigger mower
    for (let r = 0; r < HEIGHT; r++) {
      const mz = state.mower[r]
      if (!mz.used) {
        const hit = state.zombies.find(z => z.y === r && z.x <= 1)
        if (hit) {
          // activate mower: mark used and set mower x to 0 so it moves right clearing zombies
          state.mower[r] = { used: true, x: 0 }
        }
      }
    }

    // move active mowers and clear zombies in their path
    for (let r = 0; r < HEIGHT; r++) {
      const m = state.mower[r]
      if (m && m.used && m.x >= 0) {
        m.x += 3 // mower speed
        // remove zombies left of mower.x
        state.zombies = state.zombies.filter(z => !(z.y === r && z.x <= m.x))
        if (m.x > WIDTH) state.mower[r] = { used: true, x: -1 }
      }
    }

    // cleanup
    state.zombies = state.zombies.filter(z => z.hp > 0 && z.x >= 0)
    state.peas = state.peas.filter(p => p.x < WIDTH)
  }

  // DRAW
  const cols = WIDTH
  const rows = HEIGHT
  const buffer = Array.from({ length: rows }, () => Array(cols).fill(' '))

  // draw lawn: house H at left, lawn stripes and lane separators
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (x === 0) { buffer[y][x] = 'H'; continue }
      if (x === 1 && state.mower[y] && state.mower[y].used && state.mower[y].x >= 0) {
        buffer[y][x] = ' ' // mower will be drawn separately
        continue
      }
      if (x > 0 && x < cols - 1 && x % 2 === 0) { buffer[y][x] = '.'; continue }
    }
  }

  // place peashooters (simple ASCII 3-char sprite)
  for (let r = 0; r < HEIGHT; r++) {
    const sx = 4
    buffer[r][sx] = '('
    if (sx + 1 < cols) buffer[r][sx + 1] = 'P'
    if (sx + 2 < cols) buffer[r][sx + 2] = ')'
  }

  // place peas (single char)
  for (const p of state.peas) {
    if (p.y >= 0 && p.y < rows && p.x >= 0 && p.x < cols) buffer[p.y][p.x] = '-' 
  }

  // place zombies with small ASCII bodies
  for (const z of state.zombies) {
    const y = z.y
    const x = z.x
    if (y >= 0 && y < rows && x >= 0 && x < cols) {
      const head = z.frame ? 'Z' : 'z'
      const body = z.type === 'cone' ? 'C' : 'c'
      buffer[y][x] = head
      if (x - 1 >= 0) buffer[y][x - 1] = body
      if (x - 2 >= 0) buffer[y][x - 2] = '['
    }
  }

  // place mowers
  for (let r = 0; r < HEIGHT; r++) {
    const m = state.mower[r]
    if (m && m.used && m.x >= 0 && m.x < cols) {
      const mx = Math.min(cols - 1, Math.floor(m.x))
      buffer[r][mx] = 'M'
    } else if (m && !m.used) {
      buffer[r][1] = '>' // mower parked
    }
  }

  // render to canvas
  ctx.save()
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, W, H)

  const cellW = W / cols
  const cellH = H / rows
  const fontSize = Math.max(10, Math.round(12 * charDensity))
  ctx.font = `${fontSize}px monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // (top border removed — background is plain black for PVZ animation)

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = buffer[r][c]
      const x = c * cellW + cellW * 0.5
      const y = r * cellH + cellH * 0.5
      if (ch === '.') ctx.fillStyle = 'rgba(120,180,100,0.6)'
      else if (ch === 'H') ctx.fillStyle = 'rgba(220,200,120,0.95)'
      else if (ch === 'P' || ch === '(' || ch === ')') ctx.fillStyle = 'rgba(120,220,140,0.98)'
      else if (ch === '-' ) ctx.fillStyle = 'rgba(200,255,200,0.95)'
      else if (ch === 'Z' || ch === 'z') ctx.fillStyle = 'rgba(200,160,160,0.95)'
      else if (ch === 'c' || ch === 'C' || ch === '[') ctx.fillStyle = 'rgba(180,140,130,0.9)'
      else if (ch === 'M' || ch === '>') ctx.fillStyle = 'rgba(240,200,80,0.98)'
      else ctx.fillStyle = 'rgba(180,220,180,0.9)'
      ctx.fillText(ch, x, y)
    }
  }

  // (bottom border removed — background is plain black for PVZ animation)

  ctx.restore()
}
