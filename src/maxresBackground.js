export default function renderMaxResBackground(ctx, W, H, t, analyser, density = 1, bgImage = null) {
  // compute a simple RMS from analyser (if present)
  let rms = 0
  if (analyser) {
    const td = new Float32Array(analyser.fftSize)
    try {
      analyser.getFloatTimeDomainData(td)
    } catch {
      rms = 0
    }
    let s = 0
    for (let i = 0; i < td.length; i++) s += td[i] * td[i]
    rms = Math.sqrt(s / td.length)
  }

  // normalize audio to a usable 0..1 range and add a slow pulsing component
  const audioDrive = Math.min(1, rms * 6)
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.8)
  const feel = 0.25 + Math.min(1, audioDrive * 0.9 + pulse * 0.6)

  // base clear
  ctx.save()
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)

  // dynamic radial gradient "sun" glow (left-lower quadrant)
  const gx = W * 0.28
  const gy = H * 0.6
  const gRadius = Math.max(W, H) * (0.45 + 0.08 * density + 0.12 * feel)
  const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gRadius)
  grad.addColorStop(0, `rgba(${220 + Math.floor(35*audioDrive)},${100 + Math.floor(80*pulse)},${60 + Math.floor(140*pulse)},${0.95})`)
  grad.addColorStop(0.35, `rgba(${180 + Math.floor(60*pulse)},${80 + Math.floor(120*audioDrive)},${210 - Math.floor(40*pulse)},${0.45})`)
  grad.addColorStop(1, `rgba(10,6,18,${0.85 - 0.3 * audioDrive})`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // soft horizontal haze bands (color washes)
  ctx.globalCompositeOperation = 'lighter'
  const bands = 3 + Math.floor(2 * density)
  for (let i = 0; i < bands; i++) {
    const bandY = H * (0.12 + i * 0.18)
    const bandHeight = H * (0.12 + 0.06 * i)
    const hueShift = Math.sin(t * 0.3 + i) * 20
    ctx.fillStyle = `rgba(${120 + i*40 + hueShift},${40 + i*30 + 60*pulse},${180 - i*30 + 80*audioDrive},${0.07 + 0.05*i + 0.15*audioDrive})`
    ctx.fillRect(-W*0.1, bandY - bandHeight*0.5, W * 1.2, bandHeight)
  }

  // moving streaks (light rays) — audio amplified
  const streakCount = 6 + Math.floor(6 * density)
  for (let s = 0; s < streakCount; s++) {
    const ang = -0.6 + (s / streakCount) * 1.4 + 0.15 * Math.sin(t * (0.3 + s * 0.07))
    const len = Math.max(W, H) * (0.6 + 0.5 * Math.abs(Math.sin(t * 0.2 + s)))
    const cx = gx + Math.cos(ang) * len * 0.2
    const cy = gy + Math.sin(ang) * len * 0.2
    const w = 60 * (0.6 + 0.6 * audioDrive) * (1 + 0.2 * Math.sin(t + s))
    const gradS = ctx.createLinearGradient(cx - Math.cos(ang)*len, cy - Math.sin(ang)*len, cx + Math.cos(ang)*len, cy + Math.sin(ang)*len)
    gradS.addColorStop(0, `rgba(255,220,180,${0.02 + 0.03*audioDrive})`)
    gradS.addColorStop(0.5, `rgba(255,160,80,${0.06 + 0.12*audioDrive})`)
    gradS.addColorStop(1, `rgba(200,80,220,${0.01 + 0.02*audioDrive})`)
    ctx.fillStyle = gradS
    ctx.beginPath()
    ctx.ellipse(cx, cy, len, w, ang, 0, Math.PI*2)
    ctx.fill()
  }

  // silhouette mountains (several layered shapes with parallax)
  ctx.globalCompositeOperation = 'source-over'
  const layers = 3 + Math.floor(2 * density)
  for (let layer = 0; layer < layers; layer++) {
    const depth = (layer + 1) / layers
    const baseY = H * (0.55 + 0.22 * layer / layers)
    const amplitude = 40 + 220 * (1 - depth) * (1 + 0.3 * audioDrive)
    const roughness = 0.0025 + 0.0015 * layer
    const points = 10 + Math.floor(12 * density)
    ctx.beginPath()
    ctx.moveTo(0, H)
    for (let i = 0; i <= points; i++) {
      const x = (i / points) * W
      const phase = i * (0.5 + layer * 0.15) + t * (0.08 + 0.06 * layer)
      const y = baseY - Math.abs(Math.sin(phase * (1 + roughness * i)))*amplitude*(0.6 + 0.6*depth)
      ctx.lineTo(x, y)
    }
    ctx.lineTo(W, H)
    ctx.closePath()
    const shade = Math.floor(8 + layer * 28 + audioDrive * 80)
    ctx.fillStyle = `rgba(${shade},${Math.floor(shade*0.8)},${Math.floor(shade*1.2)},${0.95 - 0.18*layer})`
    ctx.fill()
  }

  // stars: subtle, twinkle with audio
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const starCount = 60 + Math.floor(80 * density)
  for (let i = 0; i < starCount; i++) {
    const sx = Math.random() * W * 0.95 + 0.025 * W
    const sy = Math.random() * H * 0.45 + 0.02 * H
    const size = (Math.random() < 0.02 ? 2.5 : 0.9 + Math.random()*1.8) * (1 + 3*audioDrive)
    const a = 0.05 + 0.08 * Math.random() + 0.25 * audioDrive * Math.random()
    ctx.fillStyle = `rgba(255,255,255,${a})`
    ctx.fillRect(sx, sy, size, size)
  }
  ctx.restore()

  // optional overlay image (if provided), drawn with low opacity to blend into scene
  if (bgImage && bgImage.width && bgImage.height) {
    ctx.save()
    ctx.globalAlpha = 0.08 + 0.08 * audioDrive
    // cover but keep aspect
    const imgRatio = bgImage.width / bgImage.height
    const canvasRatio = W / H
    let iw = W, ih = H
    if (imgRatio > canvasRatio) {
      ih = H
      iw = ih * imgRatio
    } else {
      iw = W
      ih = iw / imgRatio
    }
    ctx.drawImage(bgImage, (W - iw) / 2, (H - ih) / 2, iw, ih)
    ctx.restore()
  }

  // faint scanlines / film grain for retro look
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  ctx.fillStyle = 'rgba(0,0,0,0.03)'
  for (let y = 0; y < H; y += 2) {
    ctx.fillRect(0, y, W, 1)
  }
  ctx.restore()

  // subtle vignette
  ctx.save()
  const vign = ctx.createRadialGradient(W/2, H/2, Math.min(W,H)/2.5, W/2, H/2, Math.max(W,H)/1.1)
  vign.addColorStop(0, 'rgba(0,0,0,0)')
  vign.addColorStop(1, 'rgba(0,0,0,0.45)')
  ctx.fillStyle = vign
  ctx.fillRect(0,0,W,H)
  ctx.restore()

  ctx.restore()
}
