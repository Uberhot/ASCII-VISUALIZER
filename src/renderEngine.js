import { renderSphereBackground } from './sphereBackground'
import renderImageBackground from './imageBackground'
import renderMaxResBackground from './maxresBackground'
import renderInfinityFractalsBackground from './infinityFractalsBackground'
import renderPvzBackground from './pvzBackground'
import renderPvzSunflowerBackground from './pvzSunflowerBackground'

const TAU = Math.PI * 2
const ASCII_CHARSET = [' ', '.', ':', '-', '=', '+', '*', '#', '%', '@']
const HUD_FONT = "'Segoe UI Variable', 'SF Pro Display', 'Helvetica Neue', sans-serif"
const MONO_FONT = "'SFMono-Regular', 'JetBrains Mono', 'Consolas', monospace"

export const MODE_OPTIONS = [
  { value: 'glass_bars', label: 'Glass Bars' },
  { value: 'ascii_bars', label: 'ASCII Bars' },
  { value: 'orbit_halo', label: 'Orbit Halo' },
  { value: 'ascii_drift', label: 'ASCII Drift' },
]

export const BACKGROUND_OPTIONS = [
  { value: 'liquid_glass', label: 'Liquid Glass' },
  { value: 'liquid_prism', label: 'Liquid Prism' },
  { value: 'liquid_bloom', label: 'Liquid Bloom' },
  { value: 'liquid_tunnel', label: 'Liquid Tunnel' },
  { value: 'glass_petals', label: 'Glass Petals' },
  { value: 'chrome_waves', label: 'Chrome Waves' },
  { value: 'flux', label: 'Flux Ribbons' },
  { value: 'maxres', label: 'MaxRes Aura' },
  { value: 'sphere', label: 'ASCII Sphere' },
  { value: 'image', label: 'Image Mosaic' },
  { value: 'pyramid', label: 'Prism Pyramid' },
  { value: 'slammer', label: 'Glass Slammer' },
  { value: 'pvz', label: 'PVZ Lane' },
  { value: 'pvz_sunflower', label: 'PVZ Sunflower' },
  { value: 'dropping_liquid', label: 'Droplet' },
  { value: 'liquid_pool', label: 'Liquid Pool' },
  { value: 'dancing_liquid', label: 'Dancing Liquid' },
  { value: 'particle_field', label: 'Particle Field' },
  { value: 'spiral_tunnel', label: 'Spiral Tunnel' },
  { value: 'aurora', label: 'Aurora Curtains' },
  { value: 'comet_trails', label: 'Comet Trails' },
  { value: 'radar', label: 'Radar Sweep' },
  { value: 'vortex', label: 'Vortex Rings' },
  { value: 'nebula', label: 'Nebula Swirl' },
  { value: 'infinity_fractals', label: 'Infinity Fractals' },
  { value: 'codex_ascii', label: 'Codex ASCII' },
  { value: 'ascii_matrix', label: 'ASCII Matrix' },
  { value: 'ascii_city', label: 'ASCII City' },
  { value: 'ascii_constellation', label: 'ASCII Constellation' },
  { value: 'ascii_pulsefield', label: 'ASCII Pulsefield' },
]

export const RESOLUTION_OPTIONS = [
  { value: '1280x720', label: '1280 x 720' },
  { value: '1920x1080', label: '1920 x 1080' },
  { value: '3840x2160', label: '3840 x 2160' },
]

const backgroundLabels = Object.fromEntries(
  BACKGROUND_OPTIONS.map((option) => [option.value, option.label]),
)

const modeLabels = Object.fromEntries(
  MODE_OPTIONS.map((option) => [option.value, option.label]),
)

export function getBackgroundLabel(value) {
  return backgroundLabels[value] || 'Liquid Glass'
}

export function getModeLabel(value) {
  return modeLabels[value] || 'Glass Bars'
}

export function parseResolution(value) {
  const [width, height] = String(value || '1920x1080')
    .split('x')
    .map((part) => Number.parseInt(part, 10))

  return {
    width: Number.isFinite(width) ? width : 1920,
    height: Number.isFinite(height) ? height : 1080,
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function pseudoRandom(seed) {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123
  return value - Math.floor(value)
}

function lerp(a, b, amount) {
  return a + (b - a) * amount
}

function hexToRgb(hex) {
  const normalized = String(hex || '#8dd3ff').replace('#', '')
  const full = normalized.length === 3
    ? normalized
        .split('')
        .map((part) => part + part)
        .join('')
    : normalized.padEnd(6, '0').slice(0, 6)

  const value = Number.parseInt(full, 16)
  return [
    (value >> 16) & 255,
    (value >> 8) & 255,
    value & 255,
  ]
}

function mixRgb(a, b, amount) {
  return [
    Math.round(lerp(a[0], b[0], amount)),
    Math.round(lerp(a[1], b[1], amount)),
    Math.round(lerp(a[2], b[2], amount)),
  ]
}

function rgba(rgb, alpha) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`
}

function buildTheme(theme) {
  const start = hexToRgb(theme?.start || '#8dd3ff')
  const end = hexToRgb(theme?.end || '#2f78ff')
  return {
    start,
    end,
    mid: mixRgb(start, end, 0.5),
    soft: mixRgb(start, [255, 255, 255], 0.38),
    text: mixRgb([255, 255, 255], start, 0.18),
    muted: mixRgb(start, [210, 228, 255], 0.4),
  }
}

const sceneState = {
  asciiBars: { values: [], peaks: [], lastT: 0 },
}

function bandAverage(data, startRatio, endRatio) {
  if (!data || data.length === 0) return 0

  const start = Math.floor(clamp(startRatio, 0, 1) * (data.length - 1))
  const end = Math.max(
    start + 1,
    Math.floor(clamp(endRatio, 0, 1) * data.length),
  )

  let sum = 0
  for (let index = start; index < end; index += 1) {
    sum += data[index]
  }

  return sum / Math.max(1, end - start) / 255
}

function sampleFrequency(data, ratio) {
  if (!data || data.length === 0) return 0
  const index = Math.floor(clamp(ratio, 0, 1) * (data.length - 1))
  return data[index] / 255
}

function buildMetrics(metrics) {
  const frequencyData = metrics?.frequencyData || new Uint8Array(0)
  const rms = clamp(metrics?.rms || 0, 0, 1)
  const bass = clamp(metrics?.bass ?? bandAverage(frequencyData, 0, 0.08), 0, 1)
  const mid = clamp(metrics?.mid ?? bandAverage(frequencyData, 0.08, 0.28), 0, 1)
  const treble = clamp(metrics?.treble ?? bandAverage(frequencyData, 0.28, 0.85), 0, 1)
  const average = clamp(
    metrics?.average ?? bandAverage(frequencyData, 0, 0.65),
    0,
    1,
  )
  const peak = clamp(metrics?.peak || 0, 0, 1)

  return { frequencyData, rms, bass, mid, treble, average, peak }
}

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width * 0.5, height * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function fillRoundedRect(ctx, x, y, width, height, radius) {
  roundedRectPath(ctx, x, y, width, height, radius)
  ctx.fill()
}

function strokeRoundedRect(ctx, x, y, width, height, radius) {
  roundedRectPath(ctx, x, y, width, height, radius)
  ctx.stroke()
}

function drawGlassPanel(ctx, x, y, width, height, alpha = 0.16, theme = buildTheme()) {
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height)
  gradient.addColorStop(0, rgba(theme.soft, alpha * 0.9))
  gradient.addColorStop(0.35, rgba(theme.start, alpha * 0.58))
  gradient.addColorStop(1, rgba(theme.end, alpha * 0.68))

  ctx.save()
  ctx.shadowColor = rgba(theme.start, 0.24)
  ctx.shadowBlur = 26
  ctx.fillStyle = gradient
  fillRoundedRect(ctx, x, y, width, height, 24)
  ctx.shadowBlur = 0
  ctx.strokeStyle = rgba(theme.soft, 0.22)
  ctx.lineWidth = 1
  strokeRoundedRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, 24)

  const highlight = ctx.createLinearGradient(x, y, x, y + height)
  highlight.addColorStop(0, rgba(theme.soft, 0.34))
  highlight.addColorStop(0.45, rgba(theme.soft, 0.08))
  highlight.addColorStop(1, rgba(theme.soft, 0))
  ctx.fillStyle = highlight
  fillRoundedRect(ctx, x + 1, y + 1, width - 2, height * 0.52, 23)
  ctx.restore()
}

function drawBaseBackdrop(ctx, width, height) {
  const gradient = ctx.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, '#02050d')
  gradient.addColorStop(0.45, '#050912')
  gradient.addColorStop(1, '#010206')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
}

function drawSoftOrb(ctx, x, y, radius, hue, alpha) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
  gradient.addColorStop(0, `hsla(${hue}, 95%, 70%, ${alpha})`)
  gradient.addColorStop(0.4, `hsla(${hue + 18}, 88%, 54%, ${alpha * 0.42})`)
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()
}

function drawLiquidGlassBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  const radius = Math.max(width, height)
  drawSoftOrb(
    ctx,
    width * (0.18 + Math.sin(time * 0.22) * 0.04),
    height * (0.22 + Math.cos(time * 0.19) * 0.03),
    radius * 0.34,
    214,
    0.56 + metrics.bass * 0.18,
  )
  drawSoftOrb(
    ctx,
    width * (0.72 + Math.cos(time * 0.18) * 0.05),
    height * (0.24 + Math.sin(time * 0.25) * 0.04),
    radius * 0.28,
    198,
    0.34 + metrics.mid * 0.2,
  )
  drawSoftOrb(
    ctx,
    width * (0.54 + Math.sin(time * 0.11) * 0.04),
    height * (0.74 + Math.cos(time * 0.16) * 0.06),
    radius * 0.3,
    225,
    0.28 + metrics.rms * 0.18,
  )
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(180, 220, 255, 0.15)'
  ctx.lineWidth = 1.2
  for (let index = 0; index < 7; index += 1) {
    const startX = width * (0.08 + index * 0.12)
    const waveY = height * (0.2 + index * 0.08)
    ctx.beginPath()
    ctx.moveTo(-width * 0.1, waveY)
    ctx.bezierCurveTo(
      startX,
      waveY - 50 - metrics.bass * 80,
      width * 0.68,
      waveY + 60 + Math.sin(time + index) * 30,
      width * 1.1,
      waveY - 22,
    )
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  const gloss = ctx.createLinearGradient(0, 0, 0, height)
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.14)')
  gloss.addColorStop(0.26, 'rgba(255, 255, 255, 0.02)')
  gloss.addColorStop(1, 'rgba(0, 0, 0, 0.18)')
  ctx.fillStyle = gloss
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}

function drawLiquidPrismBackground(ctx, width, height, time, metrics) {
  drawLiquidGlassBackground(ctx, width, height, time, metrics)

  const cx = width * 0.5
  const cy = height * 0.5
  const layers = 5

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let layer = 0; layer < layers; layer += 1) {
    const radius = Math.min(width, height) * (0.12 + layer * 0.075)
    const rotation = time * (0.18 + layer * 0.06)
    const points = 6
    const gradient = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.08)')
    gradient.addColorStop(0.35, `rgba(111, 196, 255, ${0.18 + metrics.mid * 0.12})`)
    gradient.addColorStop(1, `rgba(34, 89, 255, ${0.12 + layer * 0.02})`)
    ctx.fillStyle = gradient
    ctx.beginPath()
    for (let point = 0; point < points; point += 1) {
      const angle = rotation + (point / points) * TAU
      const x = cx + Math.cos(angle) * radius
      const y = cy + Math.sin(angle) * radius * 0.75
      if (point === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(220, 241, 255, 0.16)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
}

function drawLiquidBloomBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)
  const cx = width * 0.5
  const cy = height * 0.52
  const petals = 18
  const radius = Math.min(width, height) * 0.22

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let index = 0; index < petals; index += 1) {
    const angle = (index / petals) * TAU + time * 0.18
    const length = radius * (1.2 + Math.sin(time * 1.2 + index) * 0.22 + metrics.bass * 0.45)
    const petalX = cx + Math.cos(angle) * radius * 0.16
    const petalY = cy + Math.sin(angle) * radius * 0.12
    const gradient = ctx.createRadialGradient(petalX, petalY, 0, petalX, petalY, length)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.22)')
    gradient.addColorStop(0.35, `rgba(125, 210, 255, ${0.16 + metrics.average * 0.16})`)
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.ellipse(petalX, petalY, length, length * 0.28, angle, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawLiquidTunnelBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)
  const cx = width * 0.5
  const cy = height * 0.5
  const rings = 14

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let ring = 0; ring < rings; ring += 1) {
    const ratio = ring / rings
    const radius = Math.min(width, height) * (0.08 + ratio * 0.5)
    const wobble = 1 + Math.sin(time * 1.4 + ring) * 0.08 + metrics.rms * 0.2
    ctx.strokeStyle = `rgba(154, 220, 255, ${0.08 + (1 - ratio) * 0.22})`
    ctx.lineWidth = 2 + (1 - ratio) * 3
    ctx.beginPath()
    ctx.ellipse(
      cx + Math.sin(time * 0.4 + ring) * 10,
      cy + Math.cos(time * 0.35 + ring) * 8,
      radius * wobble,
      radius * 0.58 * wobble,
      time * 0.08 + ring * 0.05,
      0,
      TAU,
    )
    ctx.stroke()
  }
  ctx.restore()
}

function drawGlassPetalsBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)
  const petals = 24

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let index = 0; index < petals; index += 1) {
    const seed = index * 3.17
    const x = width * (0.08 + pseudoRandom(seed) * 0.84)
    const y =
      ((height * (0.12 + pseudoRandom(seed + 1.7) * 0.8) + time * (20 + pseudoRandom(seed + 2.3) * 22)) %
        (height + 160)) -
      80
    const angle = pseudoRandom(seed + 4.6) * TAU + time * 0.16
    const size = 18 + pseudoRandom(seed + 5.4) * 40 + metrics.mid * 26
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.18)')
    gradient.addColorStop(0.5, `rgba(119, 203, 255, ${0.14 + pseudoRandom(seed + 6.2) * 0.1})`)
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.ellipse(x, y, size, size * 0.36, angle, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawChromeWavesBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  ctx.save()
  for (let layer = 0; layer < 7; layer += 1) {
    const y = height * (0.18 + layer * 0.11)
    const amplitude = 16 + layer * 8 + metrics.bass * 36
    const gradient = ctx.createLinearGradient(0, y - amplitude, width, y + amplitude)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.06)')
    gradient.addColorStop(0.45, `rgba(134, 211, 255, ${0.12 + layer * 0.025})`)
    gradient.addColorStop(1, `rgba(37, 91, 255, ${0.1 + layer * 0.015})`)
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x <= width; x += 20) {
      const wave =
        Math.sin(x * 0.012 + time * (1.2 + layer * 0.08) + layer) * amplitude +
        Math.cos(x * 0.006 + time * 0.8) * amplitude * 0.35
      ctx.lineTo(x, y + wave)
    }
    ctx.lineTo(width, height)
    ctx.lineTo(0, height)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawFluxBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let band = 0; band < 6; band += 1) {
    const baseX = width * (0.08 + band * 0.16)
    const sway = Math.sin(time * (0.5 + band * 0.07) + band) * width * 0.06
    const ribbonWidth = width * (0.08 + metrics.rms * 0.02)
    const gradient = ctx.createLinearGradient(baseX, 0, baseX + ribbonWidth, height)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.05)')
    gradient.addColorStop(0.3, `rgba(84, 158, 255, ${0.22 + metrics.mid * 0.18})`)
    gradient.addColorStop(1, 'rgba(11, 27, 75, 0.02)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(baseX + sway, -40)
    ctx.bezierCurveTo(
      baseX - 80,
      height * 0.25,
      baseX + 140,
      height * 0.62,
      baseX + sway * 0.4,
      height + 40,
    )
    ctx.lineTo(baseX + sway + ribbonWidth, height + 40)
    ctx.bezierCurveTo(
      baseX + 180,
      height * 0.7,
      baseX + 40,
      height * 0.2,
      baseX + ribbonWidth,
      -40,
    )
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawDroppingLiquidBackground(ctx, width, height, time, metrics) {
  drawLiquidGlassBackground(ctx, width, height, time, metrics)

  const poolY = height * 0.76
  const pulse = 1 + metrics.bass * 1.8

  ctx.save()
  ctx.fillStyle = 'rgba(10, 23, 53, 0.82)'
  ctx.fillRect(0, poolY, width, height - poolY)
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(146, 211, 255, 0.62)'
  ctx.lineWidth = 3
  for (let ripple = 0; ripple < 4; ripple += 1) {
    const progress = (time * 0.75 + ripple * 0.22) % 1
    const rippleWidth = width * (0.12 + progress * 0.42) * pulse
    const alpha = (1 - progress) * 0.34
    ctx.strokeStyle = `rgba(149, 220, 255, ${alpha})`
    ctx.beginPath()
    ctx.ellipse(width * 0.5, poolY + 10, rippleWidth, 16 + ripple * 8, 0, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  const dropTravel = (time * (0.95 + metrics.mid * 0.5)) % 1
  const dropY = lerp(height * 0.14, poolY - 14, dropTravel)
  const dropX = width * (0.5 + Math.sin(time * 0.9) * 0.05)
  const radius = 12 + metrics.bass * 18
  const gradient = ctx.createRadialGradient(dropX, dropY, 0, dropX, dropY, radius)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.96)')
  gradient.addColorStop(0.35, 'rgba(126, 209, 255, 0.92)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(dropX, dropY, radius, 0, TAU)
  ctx.fill()

  if (dropTravel > 0.9) {
    const splashAlpha = (dropTravel - 0.9) / 0.1
    for (let index = 0; index < 8; index += 1) {
      const angle = ((index / 8) * Math.PI) - Math.PI
      const offset = 22 + splashAlpha * 36
      ctx.strokeStyle = `rgba(196, 237, 255, ${0.45 - splashAlpha * 0.3})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(dropX, poolY)
      ctx.lineTo(
        dropX + Math.cos(angle) * offset,
        poolY - 12 + Math.sin(angle) * offset * 0.2,
      )
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawLiquidPoolBackground(ctx, width, height, time, metrics) {
  drawLiquidGlassBackground(ctx, width, height, time, metrics)

  ctx.save()
  for (let layer = 0; layer < 7; layer += 1) {
    const y = height * (0.32 + layer * 0.08)
    const waveHeight = 26 + layer * 6 + metrics.bass * 24
    const gradient = ctx.createLinearGradient(0, y - waveHeight, 0, y + waveHeight)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.06)')
    gradient.addColorStop(0.5, `rgba(84, 154, 255, ${0.14 + layer * 0.03})`)
    gradient.addColorStop(1, 'rgba(4, 12, 35, 0.04)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x <= width; x += 24) {
      const wave =
        Math.sin((x / width) * TAU * (1.2 + layer * 0.18) + time * (0.85 + layer * 0.08)) *
        waveHeight
      ctx.lineTo(x, y + wave)
    }
    ctx.lineTo(width, height)
    ctx.lineTo(0, height)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawDancingLiquidBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  const cx = width * 0.5
  const cy = height * 0.52
  const baseRadius = Math.min(width, height) * 0.18

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let layer = 0; layer < 3; layer += 1) {
    const radius = baseRadius * (1 + layer * 0.38)
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.5)
    gradient.addColorStop(0, `rgba(158, 223, 255, ${0.14 + layer * 0.04})`)
    gradient.addColorStop(0.5, `rgba(57, 119, 243, ${0.2 - layer * 0.02})`)
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(cx, cy, radius * 1.35, 0, TAU)
    ctx.fill()
  }
  ctx.restore()

  ctx.save()
  const pointCount = Math.max(80, Math.floor(160 * metrics.average + 100))
  for (let index = 0; index < pointCount; index += 1) {
    const ratio = index / pointCount
    const angle = ratio * TAU + time * 0.65
    const wobble =
      1 +
      Math.sin(angle * 3 + time * 1.8) * 0.12 +
      sampleFrequency(metrics.frequencyData, ratio) * (0.8 + metrics.bass * 1.2)
    const radius = baseRadius * wobble + Math.sin(time * 1.2 + index) * 16
    const x = cx + Math.cos(angle) * radius
    const y = cy + Math.sin(angle) * radius * 0.82
    const alpha = 0.25 + sampleFrequency(metrics.frequencyData, ratio) * 0.7
    ctx.fillStyle = `rgba(180, 229, 255, ${alpha})`
    ctx.beginPath()
    ctx.arc(x, y, 2 + metrics.mid * 4, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawParticleFieldBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  const count = Math.floor(150 + metrics.rms * 220)
  for (let index = 0; index < count; index += 1) {
    const seed = index * 1.618
    const orbit = pseudoRandom(seed + 1.1)
    const speed = 0.06 + pseudoRandom(seed + 3.7) * 0.22
    const angle = pseudoRandom(seed + 8.2) * TAU + time * speed
    const radius = Math.pow(orbit, 0.7) * Math.max(width, height) * 0.58
    const x = width * 0.5 + Math.cos(angle) * radius
    const y = height * 0.5 + Math.sin(angle) * radius * 0.72
    const size = 0.8 + pseudoRandom(seed + 12.4) * (2.8 + metrics.peak * 4)
    const alpha = 0.12 + pseudoRandom(seed + 15.9) * 0.35 + metrics.mid * 0.24
    ctx.fillStyle = `rgba(177, 224, 255, ${alpha})`
    ctx.beginPath()
    ctx.arc(x, y, size, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawSpiralTunnelBackground(ctx, width, height, time, metrics, density) {
  drawBaseBackdrop(ctx, width, height)

  const cx = width * 0.5
  const cy = height * 0.5
  const turns = 22
  const points = Math.floor(680 * density)

  ctx.save()
  ctx.fillStyle = 'rgba(173, 225, 255, 0.72)'
  ctx.font = `${Math.max(10, Math.round(12 * density))}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let index = 0; index < points; index += 1) {
    const ratio = index / points
    const spiral = turns * TAU * ratio + time * 0.55
    const amplitude = sampleFrequency(metrics.frequencyData, ratio)
    const radius =
      Math.pow(1 - ratio, 1.6) * Math.min(width, height) * 0.48 +
      amplitude * 44
    const x = cx + Math.cos(spiral) * radius
    const y = cy + Math.sin(spiral) * radius * 0.72
    const alpha = 0.08 + (1 - ratio) * 0.35 + amplitude * 0.42
    ctx.fillStyle = `rgba(177, 228, 255, ${alpha})`
    ctx.fillText(ASCII_CHARSET[Math.floor(clamp(amplitude * 9, 0, 9))], x, y)
  }
  ctx.restore()
}

function drawAuroraBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let band = 0; band < 5; band += 1) {
    const baseX = width * (0.08 + band * 0.2)
    const amplitude = 40 + band * 18 + metrics.bass * 80
    const gradient = ctx.createLinearGradient(baseX, 0, baseX, height)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.03)')
    gradient.addColorStop(0.2, `rgba(115, 196, 255, ${0.12 + metrics.mid * 0.08})`)
    gradient.addColorStop(0.6, `rgba(31, 94, 214, ${0.18 + band * 0.03})`)
    gradient.addColorStop(1, 'rgba(4, 12, 34, 0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(baseX, -30)
    for (let y = -30; y <= height + 30; y += 24) {
      const offset = Math.sin(y * 0.007 + time * (0.8 + band * 0.15) + band) * amplitude
      ctx.lineTo(baseX + offset, y)
    }
    ctx.lineTo(baseX + 160, height + 30)
    ctx.lineTo(baseX + 160, -30)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawCometTrailsBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  const count = 12
  for (let index = 0; index < count; index += 1) {
    const seed = index * 4.3
    const progress = (time * (0.1 + pseudoRandom(seed) * 0.12) + pseudoRandom(seed + 1.4)) % 1
    const x = lerp(-width * 0.15, width * 1.1, progress)
    const y =
      height * (0.12 + pseudoRandom(seed + 2.2) * 0.76) +
      Math.sin(time * 0.9 + index) * 24
    const length = 120 + pseudoRandom(seed + 3.1) * 180
    const gradient = ctx.createLinearGradient(x - length, y, x, y)
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)')
    gradient.addColorStop(0.65, `rgba(94, 177, 255, ${0.1 + metrics.rms * 0.2})`)
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0.9)')
    ctx.strokeStyle = gradient
    ctx.lineWidth = 2 + pseudoRandom(seed + 4.5) * 3
    ctx.beginPath()
    ctx.moveTo(x - length, y + length * 0.16)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  ctx.restore()
}

function drawRadarBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  const cx = width * 0.5
  const cy = height * 0.5
  const radius = Math.min(width, height) * 0.34

  ctx.save()
  ctx.strokeStyle = 'rgba(128, 205, 255, 0.18)'
  ctx.lineWidth = 1.2
  for (let ring = 1; ring <= 5; ring += 1) {
    ctx.beginPath()
    ctx.arc(cx, cy, (radius / 5) * ring, 0, TAU)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(cx - radius, cy)
  ctx.lineTo(cx + radius, cy)
  ctx.moveTo(cx, cy - radius)
  ctx.lineTo(cx, cy + radius)
  ctx.stroke()
  ctx.restore()

  ctx.save()
  const sweep = time * 0.9
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
  gradient.addColorStop(0, `rgba(168, 225, 255, ${0.24 + metrics.bass * 0.16})`)
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.arc(cx, cy, radius, sweep - 0.28, sweep + 0.05)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  ctx.save()
  const blips = 24
  for (let index = 0; index < blips; index += 1) {
    const seed = index * 7.13
    const angle = pseudoRandom(seed) * TAU
    const distance = radius * Math.pow(pseudoRandom(seed + 2.1), 0.8)
    const x = cx + Math.cos(angle) * distance
    const y = cy + Math.sin(angle) * distance
    const pulse = 0.4 + 0.6 * Math.sin(time * 1.6 + index)
    ctx.fillStyle = `rgba(186, 232, 255, ${0.08 + pulse * 0.26 + metrics.mid * 0.18})`
    ctx.beginPath()
    ctx.arc(x, y, 2 + pseudoRandom(seed + 3.8) * 3, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawVortexBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  const cx = width * 0.5
  const cy = height * 0.52
  ctx.save()
  ctx.lineWidth = 2
  ctx.globalCompositeOperation = 'screen'
  for (let ring = 0; ring < 14; ring += 1) {
    const ratio = ring / 14
    const radius = Math.min(width, height) * (0.12 + ratio * 0.36)
    const rotation = time * (0.2 + ratio * 0.5)
    const gradient = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.1)')
    gradient.addColorStop(0.45, `rgba(89, 170, 255, ${0.26 + (1 - ratio) * 0.18})`)
    gradient.addColorStop(1, 'rgba(10, 25, 70, 0.08)')
    ctx.strokeStyle = gradient
    ctx.beginPath()
    for (let step = 0; step <= 70; step += 1) {
      const theta = (step / 70) * TAU + rotation
      const mod = 1 + Math.sin(theta * 3 + time * 1.2 + ring) * (0.06 + metrics.rms * 0.22)
      const x = cx + Math.cos(theta) * radius * mod
      const y = cy + Math.sin(theta) * radius * mod * 0.72
      if (step === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.restore()
}

function drawNebulaBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  const clouds = 9
  for (let index = 0; index < clouds; index += 1) {
    const seed = index * 2.7
    const x =
      width * (0.16 + pseudoRandom(seed) * 0.68) +
      Math.sin(time * (0.12 + index * 0.02) + index) * 30
    const y =
      height * (0.14 + pseudoRandom(seed + 1.9) * 0.72) +
      Math.cos(time * (0.1 + index * 0.03) + index) * 28
    const radius = Math.max(width, height) * (0.08 + pseudoRandom(seed + 4.2) * 0.14)
    drawSoftOrb(ctx, x, y, radius, 210 + index * 3, 0.12 + metrics.average * 0.18)
  }
  const count = Math.floor(90 + metrics.rms * 120)
  for (let index = 0; index < count; index += 1) {
    const seed = index * 1.37
    const orbit = pseudoRandom(seed + 3.1)
    const angle = pseudoRandom(seed + 6.7) * TAU + time * (0.04 + pseudoRandom(seed + 2) * 0.12)
    const radius = Math.pow(orbit, 0.7) * Math.max(width, height) * 0.46
    const x = width * 0.5 + Math.cos(angle) * radius
    const y = height * 0.5 + Math.sin(angle) * radius * 0.74
    const alpha = 0.1 + pseudoRandom(seed + 9.8) * 0.3
    ctx.fillStyle = `rgba(186, 228, 255, ${alpha})`
    ctx.beginPath()
    ctx.arc(x, y, 1 + pseudoRandom(seed + 12.5) * 2.5, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawPyramidBackground(ctx, width, height, time, metrics) {
  drawBaseBackdrop(ctx, width, height)

  const cx = width * 0.5
  const cy = height * 0.56
  const size = Math.min(width, height) * 0.2
  const spin = time * 0.7

  const apex = { x: cx, y: cy - size * 1.2 }
  const left = {
    x: cx - Math.cos(spin) * size * 1.2,
    y: cy + Math.sin(spin) * size * 0.28,
  }
  const right = {
    x: cx + Math.cos(spin) * size * 1.2,
    y: cy - Math.sin(spin) * size * 0.28,
  }
  const back = {
    x: cx + Math.sin(spin) * size * 0.34,
    y: cy + size * 0.62,
  }

  ctx.save()
  ctx.lineWidth = 2.4 + metrics.mid * 3
  ctx.strokeStyle = 'rgba(162, 223, 255, 0.9)'
  ctx.shadowColor = 'rgba(103, 188, 255, 0.42)'
  ctx.shadowBlur = 24
  ctx.beginPath()
  ctx.moveTo(apex.x, apex.y)
  ctx.lineTo(left.x, left.y)
  ctx.lineTo(back.x, back.y)
  ctx.lineTo(right.x, right.y)
  ctx.closePath()
  ctx.moveTo(apex.x, apex.y)
  ctx.lineTo(back.x, back.y)
  ctx.stroke()
  ctx.restore()

  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)'
  ctx.beginPath()
  ctx.moveTo(apex.x, apex.y)
  ctx.lineTo(left.x, left.y)
  ctx.lineTo(back.x, back.y)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(apex.x, apex.y)
  ctx.lineTo(right.x, right.y)
  ctx.lineTo(back.x, back.y)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawSlammerBackground(ctx, width, height, time, metrics, density) {
  drawBaseBackdrop(ctx, width, height)

  const cols = 54
  const rows = 20
  const cellW = width / cols
  const cellH = height / rows
  const pressProgress = (Math.sin(time * 1.4) + 1) * 0.5
  const pressRow = Math.round(3 + pressProgress * 7)
  const buffer = Array.from({ length: rows }, () => new Array(cols).fill(' '))

  for (let x = 0; x < cols; x += 1) {
    buffer[rows - 3][x] = '='
  }

  for (let x = 16; x < 38; x += 1) {
    buffer[pressRow][x] = '-'
    buffer[pressRow + 4][x] = '-'
  }

  for (let y = pressRow; y <= pressRow + 4; y += 1) {
    buffer[y][16] = '|'
    buffer[y][37] = '|'
  }

  const glowRow = rows - 5
  const pulseWidth = 5 + Math.round(metrics.bass * 10)
  for (let x = 24 - pulseWidth; x <= 24 + pulseWidth; x += 1) {
    if (x > 0 && x < cols - 1) buffer[glowRow][x] = '~'
  }

  const fontSize = Math.max(10, Math.round(11 * density))
  ctx.save()
  ctx.font = `${fontSize}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const char = buffer[row][col]
      if (char === ' ') continue
      const x = col * cellW + cellW * 0.5
      const y = row * cellH + cellH * 0.5
      const alpha =
        char === '~'
          ? 0.34 + metrics.bass * 0.5
          : 0.24 + Math.sin(time * 1.3 + row * 0.3) * 0.08
      ctx.fillStyle = `rgba(173, 224, 255, ${alpha})`
      ctx.fillText(char, x, y)
    }
  }
  ctx.restore()
}

function drawStageScrim(ctx, width, height, metrics) {
  ctx.save()
  const topGradient = ctx.createLinearGradient(0, 0, 0, height * 0.44)
  topGradient.addColorStop(0, 'rgba(1, 3, 8, 0.48)')
  topGradient.addColorStop(1, 'rgba(1, 3, 8, 0)')
  ctx.fillStyle = topGradient
  ctx.fillRect(0, 0, width, height * 0.44)

  const bottomGradient = ctx.createLinearGradient(0, height, 0, height * 0.5)
  bottomGradient.addColorStop(0, `rgba(0, 0, 0, ${0.72 - metrics.average * 0.18})`)
  bottomGradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = bottomGradient
  ctx.fillRect(0, height * 0.5, width, height * 0.5)
  ctx.restore()
}

function drawGlassBars(ctx, width, height, metrics, density) {
  const data = metrics.frequencyData
  const count = Math.max(28, Math.floor(52 * density))
  const inset = width * 0.08
  const plotWidth = width - inset * 2
  const baseline = height * 0.78
  const maxHeight = height * 0.34
  const step = plotWidth / count
  const barWidth = step * 0.58

  ctx.save()
  for (let index = 0; index < count; index += 1) {
    const ratio = index / Math.max(1, count - 1)
    const amplitude = sampleFrequency(data, ratio)
    const boosted = Math.pow(amplitude, 0.8)
    const heightValue = maxHeight * (0.08 + boosted * (0.7 + metrics.bass))
    const x = inset + step * index + (step - barWidth) * 0.5
    const y = baseline - heightValue

    const gradient = ctx.createLinearGradient(x, y, x, baseline)
    gradient.addColorStop(0, `rgba(255, 255, 255, ${0.9 - ratio * 0.22})`)
    gradient.addColorStop(0.34, `rgba(126, 202, 255, ${0.85 - ratio * 0.12})`)
    gradient.addColorStop(1, 'rgba(18, 47, 117, 0.18)')
    ctx.fillStyle = gradient
    fillRoundedRect(ctx, x, y, barWidth, heightValue, Math.min(barWidth * 0.5, 14))

    ctx.fillStyle = `rgba(255, 255, 255, ${0.18 + boosted * 0.28})`
    fillRoundedRect(ctx, x + 1, y + 1, Math.max(1, barWidth - 2), Math.min(8, heightValue * 0.18), Math.min(barWidth * 0.5, 12))

    ctx.fillStyle = `rgba(124, 196, 255, ${0.06 + boosted * 0.12})`
    fillRoundedRect(
      ctx,
      x,
      baseline + 12,
      barWidth,
      heightValue * 0.34,
      Math.min(barWidth * 0.5, 14),
    )
  }

  ctx.strokeStyle = 'rgba(177, 225, 255, 0.24)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  for (let index = 0; index < count; index += 1) {
    const ratio = index / Math.max(1, count - 1)
    const amplitude = sampleFrequency(data, ratio)
    const x = inset + step * index + step * 0.5
    const y = baseline - maxHeight * amplitude * 0.72 - Math.sin(ratio * TAU * 3) * 8
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
}

function drawOrbitHalo(ctx, width, height, time, metrics) {
  const cx = width * 0.5
  const cy = height * 0.5
  const data = metrics.frequencyData
  const baseRadius = Math.min(width, height) * 0.19
  const pointCount = 160

  ctx.save()
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseRadius * 1.9)
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.08)')
  glow.addColorStop(0.35, `rgba(107, 190, 255, ${0.16 + metrics.bass * 0.16})`)
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(cx, cy, baseRadius * 1.75, 0, TAU)
  ctx.fill()

  ctx.lineWidth = 3 + metrics.mid * 3
  ctx.strokeStyle = 'rgba(176, 228, 255, 0.92)'
  ctx.shadowColor = 'rgba(108, 192, 255, 0.5)'
  ctx.shadowBlur = 26
  ctx.beginPath()
  for (let index = 0; index <= pointCount; index += 1) {
    const ratio = index / pointCount
    const angle = ratio * TAU + time * 0.58
    const amplitude = sampleFrequency(data, ratio)
    const radius =
      baseRadius +
      amplitude * (90 + metrics.bass * 120) +
      Math.sin(angle * 4 + time * 1.7) * (12 + metrics.rms * 20)
    const x = cx + Math.cos(angle) * radius
    const y = cy + Math.sin(angle) * radius * 0.82
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()

  ctx.save()
  for (let shard = 0; shard < 18; shard += 1) {
    const ratio = shard / 18
    const angle = ratio * TAU - time * 0.44
    const radius = baseRadius * 1.5 + Math.sin(time * 1.2 + shard) * 22
    const x = cx + Math.cos(angle) * radius
    const y = cy + Math.sin(angle) * radius * 0.8
    const length = 18 + sampleFrequency(data, ratio) * 42
    ctx.strokeStyle = `rgba(200, 239, 255, ${0.18 + sampleFrequency(data, ratio) * 0.55})`
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length * 0.8)
    ctx.stroke()
  }
  ctx.restore()
}

function drawAsciiDrift(ctx, width, height, time, metrics, density) {
  const fontSize = Math.max(11, Math.round(12 * density))
  const cellW = fontSize * 0.92
  const cellH = fontSize * 1.18
  const cols = Math.floor(width / cellW)
  const rows = Math.floor(height / cellH)

  ctx.save()
  ctx.font = `${fontSize}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const ratio = ((col / cols) * 0.7 + (row / rows) * 0.3) % 1
      const amplitude = sampleFrequency(metrics.frequencyData, ratio)
      const wave =
        0.5 +
        0.5 *
          Math.sin(
            time * 1.4 +
              col * 0.22 +
              row * 0.18 +
              metrics.bass * 8,
          )
      const intensity = clamp(amplitude * 0.85 + wave * 0.28 + metrics.rms * 0.36, 0, 1)
      if (intensity < 0.14) continue

      const char = ASCII_CHARSET[Math.floor(intensity * (ASCII_CHARSET.length - 1))]
      const x = col * cellW + cellW * 0.5 + Math.sin(time + row * 0.18) * 6
      const y = row * cellH + cellH * 0.5 + Math.cos(time * 0.8 + col * 0.16) * 4
      ctx.fillStyle = `rgba(183, 229, 255, ${0.08 + intensity * 0.66})`
      ctx.fillText(char, x, y)
    }
  }

  ctx.restore()
}

function drawCodexAsciiBackground(ctx, width, height, time, metrics, density) {
  drawBaseBackdrop(ctx, width, height)
  const columns = Math.max(22, Math.floor(width / Math.max(14, 16 / density)))
  const rows = Math.max(14, Math.floor(height / Math.max(14, 16 / density)))
  const cellW = width / columns
  const cellH = height / rows
  const lexicon = ['<', '/', '>', '{', '}', '[', ']', ';', '=', '+', '*', 'C', 'O', 'D', 'E', 'X']

  ctx.save()
  ctx.font = `${Math.max(11, Math.round(12 * density))}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const seed = row * 31 + col * 17
      const stream = (time * (5 + (col % 7)) + seed * 0.3) % (rows + 8)
      const activeRow = Math.floor(stream) - 4
      const distance = Math.abs(row - activeRow)
      if (distance > 6) continue
      const ratio = col / Math.max(1, columns - 1)
      const amplitude = sampleFrequency(metrics.frequencyData, ratio)
      const glow = clamp(1 - distance / 6 + amplitude * 0.65, 0, 1)
      const glyph = lexicon[Math.floor(pseudoRandom(seed + activeRow) * lexicon.length)]
      const x = col * cellW + cellW * 0.5
      const y = row * cellH + cellH * 0.5
      ctx.fillStyle = `rgba(182, 231, 255, ${0.08 + glow * 0.62})`
      ctx.fillText(glyph, x, y)
    }
  }
  ctx.restore()
}

function drawAsciiMatrixBackground(ctx, width, height, time, metrics, density) {
  drawBaseBackdrop(ctx, width, height)
  const columns = Math.max(28, Math.floor(width / Math.max(10, 12 / density)))
  const rows = Math.max(16, Math.floor(height / Math.max(12, 14 / density)))
  const cellW = width / columns
  const cellH = height / rows

  ctx.save()
  ctx.font = `${Math.max(11, Math.round(12 * density))}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let col = 0; col < columns; col += 1) {
    const stream = (time * (7 + (col % 5)) + col * 1.9) % (rows + 10)
    const head = Math.floor(stream) - 5
    for (let row = 0; row < rows; row += 1) {
      const distance = head - row
      if (distance < -8 || distance > 1) continue
      const amplitude = sampleFrequency(metrics.frequencyData, col / columns)
      const glow = clamp(1 - Math.abs(distance) / 8 + amplitude * 0.5, 0, 1)
      const glyph = ASCII_CHARSET[(row + col) % ASCII_CHARSET.length]
      const x = col * cellW + cellW * 0.5
      const y = row * cellH + cellH * 0.5
      ctx.fillStyle = `rgba(160, 225, 255, ${0.05 + glow * 0.45})`
      ctx.fillText(glyph, x, y)
    }
  }
  ctx.restore()
}

function drawAsciiCityBackground(ctx, width, height, time, metrics, density) {
  drawBaseBackdrop(ctx, width, height)
  const buildings = Math.max(18, Math.floor(26 * density))
  const buildingWidth = width / buildings
  const baseline = height * 0.84

  ctx.save()
  ctx.font = `${Math.max(10, Math.round(11 * density))}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let index = 0; index < buildings; index += 1) {
    const amplitude = sampleFrequency(metrics.frequencyData, index / buildings)
    const heightUnits = Math.max(5, Math.round(6 + amplitude * 18 + metrics.bass * 6))
    for (let unit = 0; unit < heightUnits; unit += 1) {
      const x = index * buildingWidth + buildingWidth * 0.5
      const y = baseline - unit * 14
      const glyph = unit === heightUnits - 1 ? '^' : (unit + index) % 3 === 0 ? '#' : '|'
      ctx.fillStyle = `rgba(187, 230, 255, ${0.14 + amplitude * 0.52})`
      ctx.fillText(glyph, x, y)
      if (glyph !== '^' && unit % 2 === 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.08 + amplitude * 0.2})`
        ctx.fillText('.', x - 5, y)
        ctx.fillText('.', x + 5, y)
      }
    }
  }
  ctx.restore()
}

function drawAsciiConstellationBackground(ctx, width, height, time, metrics, density) {
  drawBaseBackdrop(ctx, width, height)
  const points = Math.max(24, Math.floor(44 * density))
  const nodes = []

  for (let index = 0; index < points; index += 1) {
    const seed = index * 5.91
    const x = width * (0.08 + pseudoRandom(seed) * 0.84)
    const y = height * (0.08 + pseudoRandom(seed + 1.8) * 0.84)
    nodes.push({ x, y, alpha: 0.12 + pseudoRandom(seed + 2.3) * 0.24 })
  }

  ctx.save()
  ctx.strokeStyle = 'rgba(168, 223, 255, 0.14)'
  ctx.lineWidth = 1
  for (let index = 0; index < nodes.length - 1; index += 1) {
    const next = nodes[(index + Math.floor(time * 2) + 3) % nodes.length]
    const current = nodes[index]
    const distance = Math.hypot(next.x - current.x, next.y - current.y)
    if (distance > width * 0.22) continue
    ctx.beginPath()
    ctx.moveTo(current.x, current.y)
    ctx.lineTo(next.x, next.y)
    ctx.stroke()
  }

  ctx.font = `${Math.max(10, Math.round(11 * density))}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index]
    const amplitude = sampleFrequency(metrics.frequencyData, index / nodes.length)
    const glyph = ASCII_CHARSET[(index + Math.floor(time * 5)) % ASCII_CHARSET.length]
    ctx.fillStyle = `rgba(206, 239, 255, ${node.alpha + amplitude * 0.5})`
    ctx.fillText(glyph, node.x, node.y)
  }
  ctx.restore()
}

function drawAsciiPulsefieldBackground(ctx, width, height, time, metrics, density) {
  drawBaseBackdrop(ctx, width, height)
  const cols = Math.max(24, Math.floor(width / Math.max(14, 16 / density)))
  const rows = Math.max(14, Math.floor(height / Math.max(18, 20 / density)))
  const cellW = width / cols
  const cellH = height / rows

  ctx.save()
  ctx.font = `${Math.max(10, Math.round(12 * density))}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const ratio = ((col / cols) + (row / rows) * 0.6) % 1
      const amplitude = sampleFrequency(metrics.frequencyData, ratio)
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + row * 0.28 + col * 0.21)
      const intensity = clamp(amplitude * 0.8 + pulse * 0.35 + metrics.rms * 0.2, 0, 1)
      const glyph = ASCII_CHARSET[Math.floor(intensity * (ASCII_CHARSET.length - 1))]
      const x = col * cellW + cellW * 0.5
      const y = row * cellH + cellH * 0.5
      ctx.fillStyle = `rgba(186, 228, 255, ${0.08 + intensity * 0.5})`
      ctx.fillText(glyph, x, y)
    }
  }
  ctx.restore()
}

function drawAsciiBarsHud(ctx, width, time, metrics, density, theme) {
  const x = 28
  const y = 122
  const panelWidth = Math.min(width * 0.58, 560)
  const panelHeight = 150
  const columns = Math.max(26, Math.floor(34 * density))
  const rows = 8
  const usableWidth = panelWidth - 38
  const usableHeight = panelHeight - 44
  const step = usableWidth / columns
  const cellHeight = usableHeight / rows
  const state = sceneState.asciiBars
  const dt = Math.max(0.016, time - (state.lastT || time))
  state.lastT = time

  drawGlassPanel(ctx, x, y, panelWidth, panelHeight, 0.13, theme)

  ctx.save()
  ctx.fillStyle = rgba(theme.muted, 0.82)
  ctx.font = `600 11px ${HUD_FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText('ASCII BARS', x + 18, y + 14)

  ctx.font = `${Math.max(10, Math.round(11 * density))}px ${MONO_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let column = 0; column < columns; column += 1) {
    const ratio = column / Math.max(1, columns - 1)
    const amplitude = sampleFrequency(metrics.frequencyData, ratio)
    const target = clamp(Math.pow(amplitude, 0.82) * (1.05 + metrics.bass * 0.28), 0, 1)
    const current = state.values[column] ?? 0
    const eased = target > current
      ? lerp(current, target, 1 - Math.exp(-dt * 18))
      : lerp(current, target, 1 - Math.exp(-dt * 7))
    state.values[column] = eased

    const peak = state.peaks[column] ?? eased
    state.peaks[column] = eased >= peak
      ? eased
      : Math.max(eased, peak - dt * 0.55)

    const filledRows = Math.max(1, Math.round(eased * rows))
    const peakRow = rows - Math.max(1, Math.round(state.peaks[column] * rows))
    const baseX = x + 18 + step * column + step * 0.5

    for (let row = 0; row < rows; row += 1) {
      const active = row >= rows - filledRows
      const isPeak = row === peakRow
      const charRatio = active
        ? clamp(eased + (rows - row) * 0.08, 0, 1)
        : 0.08 + Math.sin(time * 1.8 + column * 0.18 + row) * 0.03
      const char = isPeak ? '_' : ASCII_CHARSET[Math.floor(clamp(charRatio, 0, 1) * (ASCII_CHARSET.length - 1))]
      const baseY = y + 36 + row * cellHeight + cellHeight * 0.5
      ctx.fillStyle = isPeak
        ? rgba(theme.soft, 0.9)
        : active
          ? rgba(theme.soft, 0.22 + eased * 0.72)
          : rgba(theme.start, 0.12)
      ctx.fillText(char, baseX, baseY)
    }
  }

  ctx.restore()
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const minutes = Math.floor(seconds / 60)
  const remainder = Math.floor(seconds % 60)
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

function _fitTextLegacy(ctx, text, maxWidth) {
  if (!text) return ''
  if (ctx.measureText(text).width <= maxWidth) return text

  let result = text
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1)
  }

  return `${result}…`
}

function _drawProgressRailLegacy(ctx, width, height, currentTime, duration) {
  const x = 32
  const y = height - 44
  const railWidth = width - 64
  const progress = duration > 0 ? clamp(currentTime / duration, 0, 1) : 0

  drawGlassPanel(ctx, x, y, railWidth, 16, 0.12)

  ctx.save()
  const fill = ctx.createLinearGradient(x, y, x + railWidth, y)
  fill.addColorStop(0, 'rgba(255, 255, 255, 0.72)')
  fill.addColorStop(0.4, 'rgba(132, 205, 255, 0.9)')
  fill.addColorStop(1, 'rgba(36, 96, 214, 0.9)')
  ctx.fillStyle = fill
  fillRoundedRect(ctx, x + 2, y + 2, Math.max(8, (railWidth - 4) * progress), 12, 12)
  ctx.restore()
}

function _drawHudLegacy(ctx, width, height, time, mode, background, artistName, songName, trackName, currentTime, duration) {
  const title = songName || trackName || 'ASCII Visualizer'
  const subtitle = artistName || 'Unknown Artist'
  const rightWidth = 220
  const leftWidth = Math.min(width * 0.48, 420)

  drawGlassPanel(ctx, 28, 28, leftWidth, 82, 0.15)
  drawGlassPanel(ctx, width - rightWidth - 28, 28, rightWidth, 82, 0.13)

  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
  ctx.font = `600 28px ${HUD_FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(_fitTextLegacy(ctx, title, leftWidth - 36), 46, 44)

  ctx.font = `500 14px ${HUD_FONT}`
  ctx.fillStyle = 'rgba(212, 234, 255, 0.8)'
  ctx.fillText(_fitTextLegacy(ctx, subtitle, leftWidth - 36), 46, 78)

  ctx.font = `600 18px ${HUD_FONT}`
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.fillText(formatTime(currentTime), width - rightWidth - 8, 44)

  ctx.font = `500 13px ${HUD_FONT}`
  ctx.fillStyle = 'rgba(206, 230, 255, 0.76)'
  ctx.fillText(formatTime(duration), width - rightWidth - 8, 72)
  ctx.restore()

  const bottomWidth = Math.min(360, width * 0.38)
  drawGlassPanel(ctx, 28, height - 118, bottomWidth, 58, 0.12)
  ctx.save()
  ctx.fillStyle = 'rgba(219, 236, 255, 0.78)'
  ctx.font = `500 12px ${HUD_FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(`Mode  ${getModeLabel(mode)}`, 46, height - 102)
  ctx.fillText(`Scene  ${getBackgroundLabel(background)}`, 46, height - 80)
  ctx.restore()

  ctx.save()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(width - 64, 64, 16, 0, TAU)
  ctx.stroke()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
  ctx.beginPath()
  ctx.arc(
    width - 64 + Math.cos(time * 0.9) * 8,
    64 + Math.sin(time * 0.9) * 8,
    4,
    0,
    TAU,
  )
  ctx.fill()
  ctx.restore()
}

function fitTextSafe(ctx, text, maxWidth) {
  if (!text) return ''
  if (ctx.measureText(text).width <= maxWidth) return text

  let result = text
  while (result.length > 1 && ctx.measureText(`${result}...`).width > maxWidth) {
    result = result.slice(0, -1)
  }

  return `${result}...`
}

function drawProgressRailThemed(ctx, width, height, currentTime, duration, theme) {
  const x = 32
  const y = height - 44
  const railWidth = width - 64
  const progress = duration > 0 ? clamp(currentTime / duration, 0, 1) : 0

  drawGlassPanel(ctx, x, y, railWidth, 16, 0.12, theme)

  ctx.save()
  const fill = ctx.createLinearGradient(x, y, x + railWidth, y)
  fill.addColorStop(0, rgba(theme.soft, 0.72))
  fill.addColorStop(0.4, rgba(theme.start, 0.9))
  fill.addColorStop(1, rgba(theme.end, 0.9))
  ctx.fillStyle = fill
  fillRoundedRect(ctx, x + 2, y + 2, Math.max(8, (railWidth - 4) * progress), 12, 12)
  ctx.restore()
}

function drawHudThemed(
  ctx,
  width,
  height,
  time,
  mode,
  background,
  artistName,
  songName,
  trackName,
  currentTime,
  duration,
  theme,
  ui,
) {
  const title = songName || trackName || 'ASCII Visualizer'
  const subtitle = artistName || 'Unknown Artist'
  const rightWidth = 220
  const leftWidth = Math.min(width * 0.48, 420)

  if (ui.showNameArtist) {
    drawGlassPanel(ctx, 28, 28, leftWidth, 82, 0.15, theme)
    ctx.save()
    ctx.fillStyle = rgba(theme.text, 0.95)
    ctx.font = `600 28px ${HUD_FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(fitTextSafe(ctx, title, leftWidth - 36), 46, 44)
    ctx.font = `500 14px ${HUD_FONT}`
    ctx.fillStyle = rgba(theme.muted, 0.9)
    ctx.fillText(fitTextSafe(ctx, subtitle, leftWidth - 36), 46, 78)
    ctx.restore()
  }

  if (ui.showProgressWindow) {
    drawGlassPanel(ctx, width - rightWidth - 28, 28, rightWidth, 82, 0.13, theme)
    ctx.save()
    ctx.font = `600 18px ${HUD_FONT}`
    ctx.fillStyle = rgba(theme.text, 0.94)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(formatTime(currentTime), width - rightWidth - 8, 44)
    ctx.font = `500 13px ${HUD_FONT}`
    ctx.fillStyle = rgba(theme.muted, 0.82)
    ctx.fillText(formatTime(duration), width - rightWidth - 8, 72)
    ctx.restore()
  }

  if (ui.showModeScene) {
    const bottomWidth = Math.min(360, width * 0.38)
    drawGlassPanel(ctx, 28, height - 118, bottomWidth, 58, 0.12, theme)
    ctx.save()
    ctx.fillStyle = rgba(theme.muted, 0.84)
    ctx.font = `500 12px ${HUD_FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(`Mode  ${getModeLabel(mode)}`, 46, height - 102)
    ctx.fillText(`Scene  ${getBackgroundLabel(background)}`, 46, height - 80)
    ctx.restore()
  }

  ctx.save()
  ctx.strokeStyle = rgba(theme.soft, 0.18)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(width - 64, 64, 16, 0, TAU)
  ctx.stroke()
  ctx.fillStyle = rgba(theme.soft, 0.55)
  ctx.beginPath()
  ctx.arc(
    width - 64 + Math.cos(time * 0.9) * 8,
    64 + Math.sin(time * 0.9) * 8,
    4,
    0,
    TAU,
  )
  ctx.fill()
  ctx.restore()
}

function drawBackground(ctx, width, height, time, background, analyser, metrics, density, bgImage, duration) {
  if (background === 'sphere') {
    renderSphereBackground(ctx, width, height, time, analyser, density)
    return
  }

  if (background === 'image') {
    renderImageBackground(ctx, width, height, time, analyser, density, bgImage)
    return
  }

  if (background === 'maxres') {
    renderMaxResBackground(ctx, width, height, time, analyser, density, bgImage)
    return
  }

  if (background === 'pvz') {
    renderPvzBackground(ctx, width, height, time, density)
    return
  }

  if (background === 'pvz_sunflower') {
    renderPvzSunflowerBackground(ctx, width, height, time)
    return
  }

  if (background === 'infinity_fractals') {
    renderInfinityFractalsBackground(ctx, width, height, time, analyser, density, duration || 180)
    return
  }

  if (background === 'flux') {
    drawFluxBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'liquid_prism') {
    drawLiquidPrismBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'liquid_bloom') {
    drawLiquidBloomBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'liquid_tunnel') {
    drawLiquidTunnelBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'glass_petals') {
    drawGlassPetalsBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'chrome_waves') {
    drawChromeWavesBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'pyramid') {
    drawPyramidBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'slammer') {
    drawSlammerBackground(ctx, width, height, time, metrics, density)
    return
  }

  if (background === 'dropping_liquid') {
    drawDroppingLiquidBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'liquid_pool') {
    drawLiquidPoolBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'dancing_liquid') {
    drawDancingLiquidBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'particle_field') {
    drawParticleFieldBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'spiral_tunnel') {
    drawSpiralTunnelBackground(ctx, width, height, time, metrics, density)
    return
  }

  if (background === 'aurora') {
    drawAuroraBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'comet_trails') {
    drawCometTrailsBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'radar') {
    drawRadarBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'vortex') {
    drawVortexBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'nebula') {
    drawNebulaBackground(ctx, width, height, time, metrics)
    return
  }

  if (background === 'codex_ascii') {
    drawCodexAsciiBackground(ctx, width, height, time, metrics, density)
    return
  }

  if (background === 'ascii_matrix') {
    drawAsciiMatrixBackground(ctx, width, height, time, metrics, density)
    return
  }

  if (background === 'ascii_city') {
    drawAsciiCityBackground(ctx, width, height, time, metrics, density)
    return
  }

  if (background === 'ascii_constellation') {
    drawAsciiConstellationBackground(ctx, width, height, time, metrics, density)
    return
  }

  if (background === 'ascii_pulsefield') {
    drawAsciiPulsefieldBackground(ctx, width, height, time, metrics, density)
    return
  }

  drawLiquidGlassBackground(ctx, width, height, time, metrics)
}

export function drawVisualizerScene({
  ctx,
  width,
  height,
  time,
  mode,
  background,
  density,
  analyser,
  metrics,
  artistName,
  songName,
  trackName,
  currentTime,
  duration,
  bgImage,
  theme,
  ui,
}) {
  const audioMetrics = buildMetrics(metrics)
  const palette = buildTheme(theme)
  const chrome = {
    showTrackProgress: ui?.showTrackProgress !== false,
    showModeScene: ui?.showModeScene !== false,
    showProgressWindow: ui?.showProgressWindow !== false,
    showNameArtist: ui?.showNameArtist !== false,
  }

  ctx.clearRect(0, 0, width, height)
  drawBackground(
    ctx,
    width,
    height,
    time,
    background,
    analyser,
    audioMetrics,
    density,
    bgImage,
    duration,
  )
  drawStageScrim(ctx, width, height, audioMetrics)

  if (mode === 'ascii_bars') {
    drawAsciiBarsHud(ctx, width, time, audioMetrics, density, palette)
  } else if (mode === 'orbit_halo') {
    drawOrbitHalo(ctx, width, height, time, audioMetrics)
  } else if (mode === 'ascii_drift') {
    drawAsciiDrift(ctx, width, height, time, audioMetrics, density)
  } else {
    drawGlassBars(ctx, width, height, audioMetrics, density)
  }

  if (chrome.showTrackProgress) {
    drawProgressRailThemed(ctx, width, height, currentTime, duration, palette)
  }
  drawHudThemed(
    ctx,
    width,
    height,
    time,
    mode,
    background,
    artistName,
    songName,
    trackName,
    currentTime,
    duration,
    palette,
    chrome,
  )
}
