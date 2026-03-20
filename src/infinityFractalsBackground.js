// Optimized ASCII-based Mandelbrot fractal animation with infinite fractal zoom

export default function renderInfinityFractalsBackground(ctx, W, H, t, analyser, density = 1, duration = 180) {
  // Extended ASCII charset - many more symbols for depth representation
  const charset = [
    ' ', '.', '`', "'", ',', '-', '_', ':', ';', '!', 
    '|', '/', '\\', '(', ')', '[', ']', '{', '}', '~',
    '^', '+', '*', '=', '#', '@', '%', '&', '$', '?'
  ]

  // Get audio data for animation modulation
  let audioBoost = 0
  if (analyser) {
    try {
      const td = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(td)
      let s = 0
      const len = Math.min(2048, td.length)
      for (let i = 0; i < len; i++) s += td[i] * td[i]
      audioBoost = Math.min(1, Math.sqrt(s / len) * 3.0)
    } catch {
      audioBoost = 0
    }
  }

  // Clear background
  ctx.save()
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)

  // Infinite exponential zoom with periodic reset scaled to track duration
  const cycleDuration = Math.max(30, duration / 4) // divide track into 4 cycles minimum 30s each
  const cycleTime = t % cycleDuration
  const zoom = Math.pow(1.3, cycleTime * 0.8) // faster zoom to center
  
  // Navigate through fractal boundary regions with nested self-similarity
  // Focus on spiral region (seahorse valley) - uzumaki vortex effect
  const cycleOffset = Math.floor(t / cycleDuration)
  const spiralPhase = cycleTime * 0.12 // rapid spiral rotation
  // Aggressive spiral convergence - radius collapses rapidly toward center
  const spiralRadius = Math.max(0.0001, 0.5 / Math.pow(2.0, cycleTime * 0.8))
  
  // Multiple spiral-focused starting points in Mandelbrot's seahorse valley
  const startPoints = [
    { x: -0.748, y: 0.0995 },   // Primary seahorse valley
    { x: -0.7481, y: 0.10088 }, // Deeper spiral
    { x: -0.74749, y: 0.10088 } // Another spiral region
  ]
  const startPoint = startPoints[cycleOffset % startPoints.length]
  
  // Spiral vortex that continuously collapses to center - uzumaki effect
  // Position trails inward toward the center point
  const centerX = startPoint.x + Math.cos(spiralPhase * 1.8) * spiralRadius
  const centerY = startPoint.y + Math.sin(spiralPhase * 1.8) * spiralRadius

  // Mandelbrot viewing window - scales with zoom
  const viewWidth = 4.0 / zoom
  const viewHeight = (4.0 / zoom) * (H / W)

  const minX = centerX - viewWidth / 2
  const minY = centerY - viewHeight / 2

  // Character grid sizing
  const fontSize = Math.max(8, Math.floor(10 * density))
  const charWidth = fontSize * 0.6
  const charHeight = fontSize

  ctx.font = `${fontSize}px monospace`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'

  // Iterations scale with zoom to reveal infinite detail - smoother scaling
  const maxIterations = Math.floor(60 + Math.log2(zoom) * 30)

  // Render fractals as ASCII grid
  for (let gy = 0; gy < H; gy += charHeight) {
    for (let gx = 0; gx < W; gx += charWidth) {
      // Map character grid position to complex plane
      const pixelX = gx + charWidth / 2
      const pixelY = gy + charHeight / 2
      
      const u = minX + (pixelX / W) * viewWidth
      const v = minY + (pixelY / H) * viewHeight

      // Mandelbrot calculation
      let x = 0
      let y = 0
      let iterations = 0
      const cReal = u
      const cImag = v

      while (iterations < maxIterations) {
        const xsq = x * x
        const ysq = y * y
        
        if (xsq + ysq > 4.0) break
        
        const xTemp = xsq - ysq + cReal
        y = 2 * x * y + cImag
        x = xTemp
        iterations++
      }

      // Map iterations to character density with smooth coloring
      let value = iterations / maxIterations
      
      // Smooth coloring algorithm - reveals infinite fractal detail
      if (iterations < maxIterations) {
        const zn = Math.sqrt(x * x + y * y)
        if (zn > 0.01) {
          const smooth = iterations - Math.log2(Math.log2(Math.max(zn, 1.01)))
          value = Math.max(0, smooth / maxIterations)
        }
      }

      value = Math.max(0, Math.min(1, value))
      
      // Audio modulation
      value = Math.pow(value, 0.75 + audioBoost * 0.15)

      // Select character from extended charset with smooth gradient
      const charIdx = Math.floor(value * (charset.length - 1))
      const ch = charset[Math.max(0, Math.min(charset.length - 1, charIdx))]

      // Greyscale coloring
      const brightness = Math.floor(40 + value * 200)
      const alpha = 0.3 + value * 0.7

      ctx.fillStyle = `rgba(${brightness},${brightness},${brightness},${alpha})`
      
      if (ch !== ' ') {
        ctx.fillText(ch, pixelX, pixelY)
      }
    }
  }

  // Audio glow
  if (audioBoost > 0.15) {
    ctx.globalCompositeOperation = 'lighter'
    const glowSize = 120 + audioBoost * 200
    const grad = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, glowSize)
    const glow = Math.floor(100 * audioBoost)
    grad.addColorStop(0, `rgba(${glow},${glow},${glow},${audioBoost * 0.08})`)
    grad.addColorStop(1, `rgba(0,0,0,0)`)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
  }

  ctx.restore()
}
