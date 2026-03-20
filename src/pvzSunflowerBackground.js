// src/pvzSunflowerBackground.js
// Renders a sunflower GIF centered on the canvas.
import asciiAnimation from './PVZ GIF/ascii-animation.gif'

let _img = null

export default function renderPvzSunflowerBackground(ctx, W, H, t) {
  if (!_img) {
    _img = new Image()
    _img.crossOrigin = 'anonymous'
    // Load the GIF from assets
    _img.src = asciiAnimation
    _img.onerror = function () {
      try {
        if (typeof document !== 'undefined' && _img && _img.parentNode) _img.parentNode.removeChild(_img)
      } catch {
        _img = null
      }
      _img = null
    }
    // Append a hidden but rendered image to the DOM so browsers keep animating GIF frames
    if (typeof document !== 'undefined' && document.body) {
      try {
        _img.style.position = 'absolute'
        _img.style.left = '-9999px'
        _img.style.opacity = '0'
        _img.style.pointerEvents = 'none'
        document.body.appendChild(_img)
      } catch {
        _img = null
        // ignore DOM append errors (e.g., server-side rendering)
      }
    }
    // NOTE: onerror handled above
  }

  ctx.save()

  // subtle backdrop to ensure readability
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  ctx.fillRect(0, 0, W, H)

  if (_img && _img.complete && (_img.naturalWidth || _img.width) && (_img.naturalHeight || _img.height)) {
    // scale to fit inside 60% of canvas while respecting aspect ratio
    const maxRatio = 0.6
    const imgW = _img.naturalWidth || _img.width
    const imgH = _img.naturalHeight || _img.height
    const scale = Math.min((W * maxRatio) / imgW, (H * maxRatio) / imgH, 1)
    const pulse = 1 + 0.02 * Math.sin(t * 2.0)
    const drawW = imgW * scale * pulse
    const drawH = imgH * scale * pulse
    const x = (W - drawW) / 2
    const y = (H - drawH) / 2

    try {
      ctx.drawImage(_img, x, y, drawW, drawH)
    } catch {
      _img = null
      // drawImage can throw if image not ready; ignore and continue
    }
  } else {
    // placeholder while GIF loads
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    const w = Math.min(240, W * 0.3)
    const h = Math.min(240, H * 0.3)
    ctx.fillRect((W - w) / 2, (H - h) / 2, w, h)
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'
    ctx.strokeRect((W - w) / 2, (H - h) / 2, w, h)
  }

  ctx.restore()
}
