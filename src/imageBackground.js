export default function renderImageBackground(ctx, W, H, t, analyser, density = 1, image = null) {
  if (!image) {
    ctx.save()
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(0,32,0,0.08)'
    for (let y = 0; y < H; y += 20) ctx.fillRect(0, y, W, 1)
    ctx.font = `${12 * density}px monospace`
    ctx.fillStyle = 'rgba(0,160,0,0.06)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let y = 0; y < H; y += 48) {
      for (let x = 0; x < W; x += 48) {
        ctx.fillText('.', x + 24, y + 24)
      }
    }
    ctx.restore()
    return
  }

  ctx.save()
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)

  const iw = image.naturalWidth || image.width
  const ih = image.naturalHeight || image.height
  const scale = Math.max(W / iw, H / ih)
  const sw = iw * scale
  const sh = ih * scale
  const sx = (W - sw) * 0.5
  const sy = (H - sh) * 0.5

  const panX = Math.sin(t * 0.35) * (Math.min(40, W * 0.02))
  const panY = Math.cos(t * 0.28) * (Math.min(30, H * 0.02))
  ctx.globalAlpha = 0.98
  ctx.drawImage(image, sx + panX, sy + panY, sw, sh)

  const hueShift = Math.sin(t * 0.6) * 40
  ctx.fillStyle = `hsla(${120 + hueShift}, 35%, 50%, 0.05)`
  ctx.fillRect(0, 0, W, H)

  let rms = 0
  if (analyser) {
    try {
      const td = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(td)
      let s = 0
      for (let i = 0; i < td.length; i++) s += td[i] * td[i]
      rms = Math.sqrt(s / td.length)
    } catch {
      rms = 0
    }
  }

  const basePixel = Math.max(3, Math.round(6 - density * 2))
  const pixel = Math.max(2, Math.round(basePixel * (1 + rms * 8)))

  const offW = Math.max(2, Math.floor(W / pixel))
  const offH = Math.max(2, Math.floor(H / pixel))
  const off = document.createElement('canvas')
  off.width = offW
  off.height = offH
  const octx = off.getContext('2d')
  octx.drawImage(image, (sx + panX) * (offW / W), (sy + panY) * (offH / H), sw * (offW / W), sh * (offH / H))

  ctx.imageSmoothingEnabled = false
  ctx.globalAlpha = 0.9
  ctx.drawImage(off, 0, 0, W, H)
  ctx.globalAlpha = 1

  try {
    const imgd = octx.getImageData(0, 0, offW, offH).data
    const charset = [' ', '.', ':', '-', '=', '+', '*', '#', '%', '@']
    ctx.save()
    const fontSize = Math.max(10, Math.round(12 * density))
    ctx.font = `${fontSize}px monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const cellW = W / Math.max(8, Math.floor(W / (10 * density)))
    const cellH = H / Math.max(6, Math.floor(H / (14 * density)))
    const cols = Math.floor(W / cellW)
    const rows = Math.floor(H / cellH)
    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        const ix = Math.floor((rx / cols) * offW)
        const iy = Math.floor((ry / rows) * offH)
        const idx = (iy * offW + ix) * 4
        const r = imgd[idx], g = imgd[idx + 1], b = imgd[idx + 2]
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
        const ci = Math.max(0, Math.min(charset.length - 1, Math.floor(lum * (charset.length - 1))))
        const ch = charset[ci]
        const x = rx * cellW + cellW * 0.5
        const y = ry * cellH + cellH * 0.5
        const alpha = 0.12 + Math.pow(lum, 1.2) * 0.7
        const tint = `rgba(${Math.floor(r*0.7)}, ${Math.floor(g*1.0)}, ${Math.floor(b*0.6)}, ${alpha})`
        ctx.fillStyle = tint
        ctx.fillText(ch, x, y)
      }
    }
    ctx.restore()
  } catch {
    // ignore getImageData failures in some contexts
  }

  ctx.save()
  const grad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) / 6, W / 2, H / 2, Math.max(W, H) / 1.2)
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(1, 'rgba(0,0,0,0.25)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgba(0,0,0,0.05)'
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1)
  ctx.restore()

  ctx.restore()
}

export function renderErrorCascadeBackground(ctx, W, H, t, analyser = null, density = 1, image = null) {
  // audio-reactive RMS (safe fallback to 0)
  let rms = 0
  if (analyser) {
    try {
      const td = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(td)
      let s = 0
      for (let i = 0; i < td.length; i++) s += td[i] * td[i]
      rms = Math.sqrt(s / td.length)
    } catch {
      rms = 0
    }
  }

  // intensity from RMS (0..1)
  const intensity = Math.min(1, rms * 8)

  // base number of windows depends on density + audio
  const baseCount = 6 + Math.floor(4 * density)
  const extra = Math.floor(intensity * 12)
  const count = Math.max(4, baseCount + extra)

  // background
  ctx.save()
  ctx.fillStyle = '#1a1a1a'
  ctx.fillRect(0, 0, W, H)

  // optional subtle tiled image behind windows (if provided)
  if (image) {
    const iw = image.naturalWidth || image.width
    const ih = image.naturalHeight || image.height
    const scale = Math.max(W / iw, H / ih)
    const sw = iw * scale
    const sh = ih * scale
    const sx = (W - sw) * 0.5 + Math.sin(t * 0.3) * (W * 0.02)
    const sy = (H - sh) * 0.5 + Math.cos(t * 0.25) * (H * 0.02)
    ctx.globalAlpha = 0.12
    ctx.drawImage(image, sx, sy, sw, sh)
    ctx.globalAlpha = 1
  }

  // draw cascade of dialog boxes
  for (let i = 0; i < count; i++) {
    // animation phase + audio jitter
    const phase = t * (0.6 + 0.1 * (i % 3)) + i * 0.35
    const jitterX = (Math.sin(phase * 1.2 + i) * 0.5 + Math.random() * 0.4 - 0.2) * (20 + 60 * intensity)
    const jitterY = (Math.cos(phase * 0.9 + i * 0.7) * 0.5 + Math.random() * 0.4 - 0.2) * (12 + 40 * intensity)

    // cascade layout: stagger from center to edges
    const centerOffset = (i / Math.max(1, count - 1))
    const x = Math.round((W * 0.15) + centerOffset * (W * 0.72) + jitterX - i * 8)
    const y = Math.round((H * 0.10) + centerOffset * (H * 0.70) + jitterY - i * 6)

    const boxW = Math.round(220 + (Math.sin(phase * 0.7 + i) * 18))
    const boxH = 110

    // shadow
    ctx.save()
    ctx.globalAlpha = 0.12 + 0.06 * intensity
    ctx.fillStyle = '#000'
    ctx.fillRect(x + 8, y + 8, boxW, boxH)
    ctx.restore()

    // main window
    ctx.save()
    ctx.globalAlpha = 0.98
    ctx.fillStyle = '#e8e8e8'
    ctx.strokeStyle = '#666'
    ctx.lineWidth = 1.5
    roundRect(ctx, x, y, boxW, boxH, 4, true, true)

    // title bar (retro blue)
    ctx.fillStyle = '#103aa0'
    roundRect(ctx, x + 2, y + 2, boxW - 4, 20, 2, true, false)
    ctx.fillStyle = '#fff'
    ctx.font = `12px monospace`
    ctx.textBaseline = 'middle'
    ctx.fillText('C500', x + 8, y + 12)

    // red icon circle with white X
    ctx.beginPath()
    ctx.fillStyle = '#d32f2f'
    ctx.arc(x + 36, y + 60, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.font = `bold 12px monospace`
    ctx.fillText('×', x + 29, y + 64) // simple X

    // message
    ctx.fillStyle = '#111'
    ctx.font = `12px monospace`
    ctx.textAlign = 'left'
    ctx.fillText('Unknown error 31', x + 60, y + 58)

    // OK button
    const btnW = 62; const btnH = 22
    const bx = x + Math.round((boxW - btnW) / 2)
    const by = y + boxH - btnH - 12
    ctx.fillStyle = '#d9d9d9'
    roundRect(ctx, bx, by, btnW, btnH, 3, true, true)
    ctx.fillStyle = '#000'
    ctx.font = `12px monospace`
    ctx.textAlign = 'center'
    ctx.fillText('OK', bx + btnW / 2, by + btnH / 2 + 1)

    ctx.restore()
  }

  // subtle overlay: scanlines and vignette
  ctx.save()
  ctx.globalAlpha = 0.06
  ctx.fillStyle = '#000'
  for (let yy = 0; yy < H; yy += 2) ctx.fillRect(0, yy, W, 1)
  ctx.globalAlpha = 1
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) / 6, W / 2, H / 2, Math.max(W, H) / 1.2)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.32)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  ctx.restore()
}

// small helper: rounded rect
function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  if (typeof r === 'undefined') r = 5
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
  if (fill) ctx.fill()
  if (stroke) ctx.stroke()
}
