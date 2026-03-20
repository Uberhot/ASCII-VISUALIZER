// Spinning ASCII sphere with transient glitch "code parts"

export function renderSphereBackground(ctx, W, H, t, analyser, density = 1) {
  // charset used for sphere and glitch scrambling
  const charset = [' ', '.', ':', '-', '=', '+', '*', '#', '%', '@']

  // module-level ephemeral state (keeps across frames while module loaded)
  if (!renderSphereBackground._state) {
    renderSphereBackground._state = { parts: [] }
  }
  const state = renderSphereBackground._state

  // clear / background
  ctx.save()
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)

  // Sphere params
  const R = Math.min(W, H) * 0.35
  const cx = W * 0.5
  const cy = H * 0.5
  const rot = t * 0.6 // rotation speed

  // sampling based on density
  const latSteps = Math.max(12, Math.floor(20 * density))
  const lonSteps = Math.max(24, Math.floor(40 * density))

  // lightweight audio boost if analyser provided
  let audioBoost = 0
  if (analyser) {
    try {
      const td = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(td)
      let s = 0
      for (let i = 0; i < td.length; i++) s += td[i] * td[i]
      audioBoost = Math.sqrt(s / td.length) * 2.0
    } catch {
      audioBoost = 0
    }
  }

  // light direction
  const lx = 0.4, ly = 0.7, lz = 0.2
  const llen = Math.sqrt(lx*lx + ly*ly + lz*lz)

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'

  // draw sphere as ascii chars
  for (let lati = 0; lati < latSteps; lati++) {
    const v = lati / (latSteps - 1)
    const theta = (v - 0.5) * Math.PI
    const cosTheta = Math.cos(theta)
    const sinTheta = Math.sin(theta)

    for (let loni = 0; loni < lonSteps; loni++) {
      const u = loni / lonSteps
      const phi = u * Math.PI * 2

      // base sphere point
      let x = cosTheta * Math.cos(phi)
      let y = sinTheta
      let z = cosTheta * Math.sin(phi)

      // rotate around Y
      const cr = Math.cos(rot)
      const sr = Math.sin(rot)
      const xr = cr * x + sr * z
      const zr = -sr * x + cr * z
      const yr = y

      // lighting
      const dot = (xr * lx + yr * ly + zr * lz) / llen
      const brightness = Math.max(0, Math.min(1, 0.15 + 0.85 * dot + audioBoost * 0.06))

      // depth-based scale
      const scale = 0.5 + 0.5 * (zr + 1) * 0.5

      // screen pos
      const sx = cx + xr * R
      const sy = cy + yr * R * 0.9

      // char selection + draw
      const idx = Math.floor(brightness * (charset.length - 1))
      const ch = charset[Math.max(0, Math.min(charset.length - 1, idx))]

      const fontSize = Math.max(8, Math.round((10 + 6 * density) * scale))
      ctx.font = `${fontSize}px monospace`

      const g = 90 + Math.round(140 * brightness)
      ctx.fillStyle = `rgba(0,${g},0,${0.25 + brightness * 0.7})`
      ctx.fillText(ch, sx, sy)
    }
  }

  // --- glitch code parts management ---
  // sample multi-line code snippets (complete code parts)
  const codeSamples = [
    `import random
import time

def main():
    """Main function to run the simple game."""

    # Game setup
    player_name = input("Enter your name: ")
    player_health = 100
    enemy_health = 80

    print(f"\\nWelcome, {player_name} to the battle!")

    # Battle loop
    while player_health > 0 and enemy_health > 0:
        # Player's turn
        print("\\nYour health:", player_health)
        print("Enemy health:", enemy_health)
        action = input("Choose your action (attack/defend): ").lower()

        if action == "attack":
            damage = random.randint(10, 20)
            enemy_health -= damage
            print(f"You attack and deal {damage} damage!")
            if enemy_health <= 0:
                break
            # Enemy's turn
            enemy_damage = random.randint(5, 15)
            player_health -= enemy_damage
            print(f"The enemy attacks and deals {enemy_damage} damage!")
            if player_health <= 0:
                break
        else:
            print("Invalid action.")

    # Game over
    if player_health <= 0:
        print("\\nYou have been defeated!")
    else:
        print("\\nYou have won the battle!")

if __name__ == "__main__":
    main()`,

    `; hello.asm - Simple hello world program in x86-64 assembly

section .data
    msg db "Hello, world!", 0  ; String to print, null-terminated

section .text
    global _start

_start:
    ; Write "Hello, world!" to stdout
    mov rax, 1          ; sys_write syscall number
    mov rdi, 1          ; file descriptor 1 (stdout)
    mov rsi, msg        ; pointer to the string
    mov rdx, 13          ; Length of the string (including null terminator)
    syscall

    ; Exit the program
    mov rax, 60         ; sys_exit syscall number
    xor rdi, rdi        ; Exit code 0
    syscall`
  ]

  // spawn one code part every ~20 seconds (parts live ~10s)
  if (typeof state.lastSpawn !== 'number') state.lastSpawn = -9999
  const spawnInterval = 20.0
  if (t - state.lastSpawn >= spawnInterval) {
    state.lastSpawn = t
    const text = codeSamples[Math.floor(Math.random() * codeSamples.length)]
    state.parts.push({
      x: Math.random() * (W * 0.8) + W * 0.1,
      y: Math.random() * (H * 0.8) + H * 0.1,
      start: t + 0.05,
      duration: 10.0, // ~10 seconds visible
      text,
      lastScrambleT: 0
    })
  }
 
  // draw active parts and remove expired
  const nowParts = []
  for (let p of state.parts) {
    const age = t - p.start
    if (age < 0) { nowParts.push(p); continue } // not started yet
    if (age > p.duration) continue // expired
 
    // scramble every 0.08s for glitch effect
    if (t - (p.lastScrambleT || 0) > 0.08) {
      p.lastScrambleT = t
      // create a scrambled version with some chars replaced, but preserve newlines
      const chars = p.text.split('')
      for (let i = 0; i < chars.length; i++) {
        if (chars[i] === '\n') continue
        if (Math.random() < 0.22) chars[i] = charset[Math.floor(Math.random() * charset.length)]
      }
      p.scrambled = chars.join('')
    }
 
    // fade-in/out alpha
    const fade = Math.min(1, Math.max(0, age < 0.6 ? age/0.6 : (p.duration - age < 0.6 ? (p.duration - age)/0.6 : 1)))
    const display = p.scrambled || p.text
 
    // draw small code box: shadow + main
    const fontSize = Math.max(12, Math.round(12 * density))
    ctx.font = `${fontSize}px monospace`
    ctx.textBaseline = 'top'
    ctx.textAlign = 'left'
 
    // small background rectangle for readability
    const padding = 6
    const lineSpacing = Math.round(fontSize * 0.18)
    const lines = display.split('\n')
    // measure widest line
    let maxW = 0
    for (let ln of lines) {
      const m = ctx.measureText(ln)
      if (m.width > maxW) maxW = m.width
    }
    const wBox = maxW + padding * 2
    const hBox = lines.length * fontSize + (lines.length - 1) * lineSpacing + padding * 2
    const bx = Math.max(6, Math.min(W - wBox - 6, p.x))
    const by = Math.max(6, Math.min(H - hBox - 6, p.y))
 
    ctx.fillStyle = `rgba(0,0,0,${0.5 * fade})`
    ctx.fillRect(bx, by, wBox, hBox)

    // faint translucent border to separate the box from background
    ctx.strokeStyle = `rgba(0,120,0,${0.06 * fade})`
    ctx.lineWidth = 1
    ctx.strokeRect(bx + 0.5, by + 0.5, wBox - 1, hBox - 1)

    // shadow (draw each line slightly offset) - dimmer
    ctx.fillStyle = `rgba(0,30,0,${0.12 * fade})`
    for (let i = 0; i < lines.length; i++) {
      const ly = by + padding + i * (fontSize + lineSpacing)
      ctx.fillText(lines[i], bx + padding + 1, ly + 1)
    }
 
    // main text (glitch-green) - more translucent and less saturated
    ctx.fillStyle = `rgba(0,${120 + Math.round(40 * fade)},0,${0.60 * fade})`
    for (let i = 0; i < lines.length; i++) {
      const ly = by + padding + i * (fontSize + lineSpacing)
      ctx.fillText(lines[i], bx + padding, ly)
    }
 
    // occasional small vertical flicker line
    if (Math.random() < 0.08) {
      // subtler, dimmer flicker
      ctx.fillStyle = `rgba(120,220,120,${0.04 * fade})`
      ctx.fillRect(bx + Math.random() * wBox, by + Math.random() * hBox, 1, 1 + Math.random() * 3)
    }
 
    nowParts.push(p)
  }
  state.parts = nowParts
 
  // subtle vignette
  const vg = ctx.createRadialGradient(cx, cy, Math.min(W,H)*0.2, cx, cy, Math.max(W,H)*0.9)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.36)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, W, H)
 
  ctx.restore()
}
