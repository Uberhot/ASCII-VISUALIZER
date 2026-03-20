import { useEffect, useRef, useState } from 'react'
import './App.css'
import {
  BACKGROUND_OPTIONS,
  MODE_OPTIONS,
  RESOLUTION_OPTIONS,
  drawVisualizerScene,
  getBackgroundLabel,
  getModeLabel,
  parseResolution,
} from './renderEngine'

const EMPTY_METRICS = {
  frequencyData: new Uint8Array(0),
  rms: 0,
  bass: 0,
  mid: 0,
  treble: 0,
  average: 0,
  peak: 0,
}

const UI_GRADIENT_PRESETS = [
  { name: 'Blue', start: '#8dd3ff', end: '#2f78ff' },
  { name: 'Ice', start: '#b7f2ff', end: '#4cc9ff' },
  { name: 'Mint', start: '#8ff7d1', end: '#1ba8b2' },
  { name: 'Amber', start: '#ffd39a', end: '#ff8f3f' },
  { name: 'Rose', start: '#ffb7d9', end: '#ff5ca8' },
]

const INTRO_EYE_FRAMES = [
  String.raw`
             ..,,;;;;;;,,,,
       .,;'';;,..,;;;,,,,,.''';;,..
    ,,''                    '';;;;,;''
   ;'    ,;@@;'  ,@@;, @@, ';;;@@;,;';.
  ''  ,;@@@@@'  ;@@@@; ''    ;;@@@@@;;;;
     ;;@@@@@;    '''     .,,;;;@@@@@@@;;;
    ;;@@@@@@;           , ';;;@@@@@@@@;;;.
     '';@@@@@,.  ,   .   ',;;;@@@@@@;;;;;;
        .   '';;;;;;;;;,;;;;@@@@@;;' ,.:;'
          ''..,,     ''''    '  .,;'
               ''''''::''''''''
`,

  String.raw`
             ..,,;;;;;;,,,,
       .,;'';;,..,;;;,,,,,.''';;,..
    ,,''                    '';;;;,;''
   ;'   ;';.
  ''  ,
        .   '';;;;;;;;;;;;;;,;;;@@@;;' ,.:;'
          ''..,,          ''    '  .,;'
               ''''''::''''''''
`,

  String.raw`
             ..,,;;;;;;,,,,
       .,;'';;,..,;;;,,,,,.''';;,..
    ,,''                    '';;;;,;''
   ;'    ,;@@;'  ,@@;, @@, ';;;@@;,;';.
  ''  ,;@@@@@'  ;@@@@; ''    ;;@@@@@;;;;
     ;;@@@@@;    '''     .,,;;;@@@@@@@;;;
    ;;@@@@@@;           , ';;;@@@@@@@@;;;.
     '';@@@@@,.  ,   .   ',;;;@@@@@@;;;;;;
        .   '';;;;;;;;;,;;;;@@@@@;;' ,.:;'
          ''..,,     ''''    '  .,;'
               ''''''::''''''''
`,

]

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function averageByteRange(data, startRatio, endRatio) {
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

function stripExtension(name) {
  return String(name || '').replace(/\.[^/.]+$/, '')
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const minutes = Math.floor(seconds / 60)
  const remainder = Math.floor(seconds % 60)
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

function getMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''

  const preferred = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ]

  return preferred.find((type) => MediaRecorder.isTypeSupported(type)) || ''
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
    Math.round(a[0] + (b[0] - a[0]) * amount),
    Math.round(a[1] + (b[1] - a[1]) * amount),
    Math.round(a[2] + (b[2] - a[2]) * amount),
  ]
}

function toRgbString(rgb) {
  return `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`
}

function ToggleButton({ active, onClick, labelOn, labelOff }) {
  return (
    <button
      type="button"
      className={`toggle-action${active ? '' : ' is-off'}`}
      onClick={onClick}
    >
      {active ? labelOn : labelOff}
    </button>
  )
}

export default function App() {
  const canvasRef = useRef(null)
  const audioRef = useRef(null)
  const previewRafRef = useRef(0)
  const renderRafRef = useRef(0)
  const previewTimingRef = useRef({ last: 0 })
  const renderTimingRef = useRef({ last: 0 })
  const stateRef = useRef({
    mode: 'glass_bars',
    background: 'liquid_glass',
    fps: 30,
    charDensity: 1.7,
    artistName: 'sw1tch',
    songName: '',
    bgImage: null,
    audioFileName: '',
    duration: 0,
    uiGradientStart: '#8dd3ff',
    uiGradientEnd: '#2f78ff',
    canvasUi: {
      showTrackProgress: true,
      showModeScene: true,
      showProgressWindow: true,
      showNameArtist: true,
    },
  })
  const drawFrameRef = useRef(() => {})
  const audioBuffersRef = useRef({ frequencyData: null, timeData: null })
  const audioCtxRef = useRef(null)
  const analyserRef = useRef(null)
  const sourceRef = useRef(null)
  const captureDestRef = useRef(null)
  const audioGraphConnectedRef = useRef(false)
  const renderingRef = useRef(false)
  const fileUrlRef = useRef(null)
  const bgImageUrlRef = useRef(null)
  const downloadUrlRef = useRef(null)
  const renderCleanupRef = useRef(null)

  const [fileUrl, setFileUrl] = useState(null)
  const [audioFileName, setAudioFileName] = useState('')
  const [mode, setMode] = useState('glass_bars')
  const [background, setBackground] = useState('liquid_glass')
  const [fps, setFps] = useState(30)
  const [charDensity, setCharDensity] = useState(1.7)
  const [renderResolution, setRenderResolution] = useState('1920x1080')
  const [artistName, setArtistName] = useState('sw1tch')
  const [songName, setSongName] = useState('')
  const [bgImage, setBgImage] = useState(null)
  const [downloadUrl, setDownloadUrl] = useState(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [status, setStatus] = useState('idle')
  const [statusNote, setStatusNote] = useState('Upload a track to preview or export.')
  const [renderProgress, setRenderProgress] = useState(0)
  const [isRendering, setIsRendering] = useState(false)
  const [immersiveMode, setImmersiveMode] = useState(false)
  const [showTrackProgress, setShowTrackProgress] = useState(true)
  const [showModeScene, setShowModeScene] = useState(true)
  const [showProgressWindow, setShowProgressWindow] = useState(true)
  const [showNameArtist, setShowNameArtist] = useState(true)
  const [uiGradientStart, setUiGradientStart] = useState('#8dd3ff')
  const [uiGradientEnd, setUiGradientEnd] = useState('#2f78ff')
  const [showIntro, setShowIntro] = useState(true)
  const [introClosing, setIntroClosing] = useState(false)
  const [introEyeFrame, setIntroEyeFrame] = useState(0)
  const [contentVisible, setContentVisible] = useState(false)

  const resolution = parseResolution(renderResolution)
  const canUploadBackgroundImage = background === 'image' || background === 'maxres'
  const renderSupported =
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    Boolean(HTMLCanvasElement.prototype.captureStream)

  const statusLabel =
    {
      idle: 'Idle',
      loaded: 'Ready',
      previewing: 'Previewing',
      rendering: 'Rendering',
      complete: 'Complete',
      error: 'Error',
    }[status] || 'Ready'

  const startRgb = hexToRgb(uiGradientStart)
  const endRgb = hexToRgb(uiGradientEnd)
  const midRgb = mixRgb(startRgb, endRgb, 0.5)
  const shellStyle = {
    '--ui-start': uiGradientStart,
    '--ui-end': uiGradientEnd,
    '--ui-start-rgb': toRgbString(startRgb),
    '--ui-end-rgb': toRgbString(endRgb),
    '--ui-mid-rgb': toRgbString(midRgb),
  }

  function revokeDownloadUrl() {
    if (downloadUrlRef.current) {
      URL.revokeObjectURL(downloadUrlRef.current)
      downloadUrlRef.current = null
    }
    setDownloadUrl(null)
  }

  function stopPreviewLoop() {
    if (previewRafRef.current) {
      cancelAnimationFrame(previewRafRef.current)
      previewRafRef.current = 0
    }
    previewTimingRef.current.last = 0
  }

  function cleanupRenderSession() {
    if (renderCleanupRef.current) {
      renderCleanupRef.current()
      renderCleanupRef.current = null
    }
  }

  function collectAudioMetrics() {
    const analyser = analyserRef.current
    if (!analyser) return EMPTY_METRICS

    const buffers = audioBuffersRef.current
    if (!buffers.frequencyData || buffers.frequencyData.length !== analyser.frequencyBinCount) {
      buffers.frequencyData = new Uint8Array(analyser.frequencyBinCount)
    }
    if (!buffers.timeData || buffers.timeData.length !== analyser.fftSize) {
      buffers.timeData = new Float32Array(analyser.fftSize)
    }

    analyser.getByteFrequencyData(buffers.frequencyData)
    analyser.getFloatTimeDomainData(buffers.timeData)

    let squared = 0
    let peak = 0
    for (let index = 0; index < buffers.timeData.length; index += 1) {
      const sample = buffers.timeData[index]
      const absolute = Math.abs(sample)
      squared += sample * sample
      if (absolute > peak) peak = absolute
    }

    return {
      frequencyData: buffers.frequencyData,
      rms: Math.sqrt(squared / Math.max(1, buffers.timeData.length)),
      bass: averageByteRange(buffers.frequencyData, 0, 0.08),
      mid: averageByteRange(buffers.frequencyData, 0.08, 0.28),
      treble: averageByteRange(buffers.frequencyData, 0.28, 0.85),
      average: averageByteRange(buffers.frequencyData, 0, 0.65),
      peak,
    }
  }

  useEffect(() => {
    const nextCanvasUi = immersiveMode
      ? {
          showTrackProgress: false,
          showModeScene: false,
          showProgressWindow: false,
          showNameArtist: false,
        }
      : {
          showTrackProgress,
          showModeScene,
          showProgressWindow,
          showNameArtist,
        }

    stateRef.current = {
      mode,
      background,
      fps,
      charDensity,
      artistName,
      songName,
      bgImage,
      audioFileName,
      duration,
      uiGradientStart,
      uiGradientEnd,
      canvasUi: nextCanvasUi,
    }

    drawFrameRef.current = (timeValue = 0) => {
      const canvas = canvasRef.current
      if (!canvas) return

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const state = stateRef.current
      drawVisualizerScene({
        ctx,
        width: canvas.width,
        height: canvas.height,
        time: timeValue,
        mode: state.mode,
        background: state.background,
        density: state.charDensity,
        analyser: analyserRef.current,
        metrics: collectAudioMetrics(),
        artistName: state.artistName,
        songName: state.songName,
        trackName: stripExtension(state.audioFileName),
        currentTime: audioRef.current?.currentTime ?? timeValue,
        duration: state.duration,
        bgImage: state.bgImage,
        theme: {
          start: state.uiGradientStart,
          end: state.uiGradientEnd,
        },
        ui: state.canvasUi,
      })
    }
  }, [
    mode,
    background,
    fps,
    charDensity,
    artistName,
    songName,
    bgImage,
    audioFileName,
    duration,
    uiGradientStart,
    uiGradientEnd,
    immersiveMode,
    showTrackProgress,
    showModeScene,
    showProgressWindow,
    showNameArtist,
  ])

  async function ensureAudioPipeline() {
    const audioElement = audioRef.current
    if (!audioElement) throw new Error('Audio element is unavailable.')

    if (!audioCtxRef.current) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext
      if (!AudioContextCtor) {
        throw new Error('Web Audio API is not available in this browser.')
      }
      audioCtxRef.current = new AudioContextCtor()
    }

    const audioContext = audioCtxRef.current
    if (!analyserRef.current) {
      analyserRef.current = audioContext.createAnalyser()
      analyserRef.current.fftSize = 2048
      analyserRef.current.smoothingTimeConstant = 0.78
    }

    if (!sourceRef.current) {
      sourceRef.current = audioContext.createMediaElementSource(audioElement)
    }

    if (!captureDestRef.current) {
      captureDestRef.current = audioContext.createMediaStreamDestination()
    }

    if (!audioGraphConnectedRef.current) {
      sourceRef.current.connect(analyserRef.current)
      analyserRef.current.connect(audioContext.destination)
      analyserRef.current.connect(captureDestRef.current)
      audioGraphConnectedRef.current = true
    }
  }

  async function resumeAudioContext() {
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume()
    }
  }

  function startPreviewLoop() {
    if (previewRafRef.current || renderingRef.current) return

    previewTimingRef.current.last = 0
    const tick = (now) => {
      const frameInterval =
        1000 / clamp(Number(stateRef.current.fps) || 30, 15, 60)

      if (!previewTimingRef.current.last || now - previewTimingRef.current.last >= frameInterval) {
        previewTimingRef.current.last = now
        drawFrameRef.current(audioRef.current?.currentTime || now * 0.001)
      }
      previewRafRef.current = requestAnimationFrame(tick)
    }

    previewRafRef.current = requestAnimationFrame(tick)
  }

  async function handlePreview() {
    if (!fileUrl || renderingRef.current) return

    try {
      await ensureAudioPipeline()
      await resumeAudioContext()
      const audioElement = audioRef.current
      if (!audioElement) return
      if (duration > 0 && audioElement.currentTime >= duration - 0.05) {
        audioElement.currentTime = 0
      }
      await audioElement.play()
    } catch (error) {
      setStatus('error')
      setStatusNote(error instanceof Error ? error.message : 'Preview could not start.')
    }
  }

  function handlePause() {
    if (!audioRef.current || renderingRef.current) return
    audioRef.current.pause()
  }

  async function handleRender() {
    if (!fileUrl || !renderSupported || renderingRef.current) return

    const canvas = canvasRef.current
    const audioElement = audioRef.current
    if (!canvas || !audioElement) return

    try {
      await ensureAudioPipeline()
      await resumeAudioContext()
    } catch (error) {
      setStatus('error')
      setStatusNote(error instanceof Error ? error.message : 'Audio setup failed.')
      return
    }

    const mimeType = getMimeType()
    if (!mimeType) {
      setStatus('error')
      setStatusNote('This browser cannot export WebM video from MediaRecorder.')
      return
    }

    revokeDownloadUrl()
    stopPreviewLoop()
    cleanupRenderSession()

    renderingRef.current = true
    setIsRendering(true)
    audioElement.pause()
    audioElement.currentTime = 0
    setCurrentTime(0)
    setRenderProgress(0)
    setStatus('rendering')
    setStatusNote('Recording canvas and audio to WebM.')
    drawFrameRef.current(0)

    const recordingFps = clamp(Number(fps) || 30, 15, 60)
    const canvasStream = canvas.captureStream(recordingFps)
    const combinedStream = new MediaStream()
    canvasStream.getVideoTracks().forEach((track) => combinedStream.addTrack(track))
    captureDestRef.current.stream.getAudioTracks().forEach((track) => {
      combinedStream.addTrack(track.clone())
    })

    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: 18_000_000,
    })
    const chunks = []

    const onEnded = () => {
      if (recorder.state !== 'inactive') recorder.stop()
    }

    renderTimingRef.current.last = 0
    const renderTick = (now) => {
      const frameInterval = 1000 / recordingFps
      if (!renderTimingRef.current.last || now - renderTimingRef.current.last >= frameInterval) {
        renderTimingRef.current.last = now
        drawFrameRef.current(audioElement.currentTime || now * 0.001)
        const nextProgress =
          duration > 0
            ? Math.min(100, Math.round((audioElement.currentTime / duration) * 100))
            : 0
        setRenderProgress(nextProgress)
      }
      renderRafRef.current = requestAnimationFrame(renderTick)
    }

    renderCleanupRef.current = () => {
      if (renderRafRef.current) {
        cancelAnimationFrame(renderRafRef.current)
        renderRafRef.current = 0
      }
      renderTimingRef.current.last = 0
      audioElement.removeEventListener('ended', onEnded)
      canvasStream.getTracks().forEach((track) => track.stop())
      combinedStream.getTracks().forEach((track) => track.stop())
      renderingRef.current = false
      setIsRendering(false)
    }

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data)
      }
    }

    recorder.onerror = () => {
      cleanupRenderSession()
      setStatus('error')
      setStatusNote('Rendering failed before the WebM file could be finalized.')
    }

    recorder.onstop = () => {
      cleanupRenderSession()
      if (!chunks.length) {
        setStatus('error')
        setStatusNote('Render completed without video data.')
        drawFrameRef.current(audioElement.currentTime || 0)
        return
      }

      const outputUrl = URL.createObjectURL(new Blob(chunks, { type: mimeType }))
      downloadUrlRef.current = outputUrl
      setDownloadUrl(outputUrl)
      setRenderProgress(100)
      setStatus('complete')
      setStatusNote('Render complete. Download the WebM when you are ready.')
      drawFrameRef.current(duration || audioElement.currentTime || 0)
    }

    audioElement.addEventListener('ended', onEnded)
    recorder.start(Math.max(100, Math.round(1000 / recordingFps)))
    renderRafRef.current = requestAnimationFrame(renderTick)

    try {
      await audioElement.play()
    } catch (error) {
      if (recorder.state !== 'inactive') recorder.stop()
      setStatus('error')
      setStatusNote(error instanceof Error ? error.message : 'Playback failed during render.')
    }
  }

  function handleDownload() {
    if (!downloadUrl) return
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = `${stripExtension(audioFileName || 'visualizer') || 'visualizer'}.webm`
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  function handleSeek(event) {
    const nextTime = Number(event.target.value)
    if (!audioRef.current || !Number.isFinite(nextTime)) return
    audioRef.current.currentTime = nextTime
    setCurrentTime(nextTime)
    if (audioRef.current.paused) {
      drawFrameRef.current(nextTime)
    }
  }

  function handleAudioFileChange(event) {
    const file = event.target.files?.[0]
    if (!file || renderingRef.current) return

    stopPreviewLoop()
    cleanupRenderSession()
    revokeDownloadUrl()

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }

    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current)
    const nextUrl = URL.createObjectURL(file)
    fileUrlRef.current = nextUrl

    setFileUrl(nextUrl)
    setAudioFileName(file.name)
    setCurrentTime(0)
    setDuration(0)
    setRenderProgress(0)
    setStatus('loaded')
    setStatusNote('Track loaded. Preview it live or render a WebM export.')
    if (!songName) setSongName(stripExtension(file.name))
  }

  function handleBackgroundImageChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    if (bgImageUrlRef.current) URL.revokeObjectURL(bgImageUrlRef.current)
    const nextUrl = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      bgImageUrlRef.current = nextUrl
      setBgImage(image)
      setStatusNote('Background image loaded into the current scene.')
      drawFrameRef.current(audioRef.current?.currentTime || 0)
    }

    image.onerror = () => {
      URL.revokeObjectURL(nextUrl)
      setStatus('error')
      setStatusNote('The selected background image could not be loaded.')
    }

    image.src = nextUrl
  }

  function applyGradientPreset(preset) {
    setUiGradientStart(preset.start)
    setUiGradientEnd(preset.end)
  }

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setIntroEyeFrame(1), 520),
      window.setTimeout(() => setIntroEyeFrame(2), 680),
      window.setTimeout(() => setIntroEyeFrame(1), 850),
      window.setTimeout(() => setIntroEyeFrame(0), 980),
      window.setTimeout(() => setIntroEyeFrame(1), 1240),
      window.setTimeout(() => setIntroEyeFrame(2), 1380),
      window.setTimeout(() => setIntroEyeFrame(1), 1520),
      window.setTimeout(() => setIntroEyeFrame(0), 1660),
      window.setTimeout(() => setIntroClosing(true), 2140),
      window.setTimeout(() => setContentVisible(true), 2280),
      window.setTimeout(() => setShowIntro(false), 2720),
    ]

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.width = resolution.width
    canvas.height = resolution.height
    drawFrameRef.current(audioRef.current?.currentTime || 0)
  }, [resolution.height, resolution.width])

  useEffect(() => {
    drawFrameRef.current(audioRef.current?.currentTime || 0)
  }, [
    mode,
    background,
    charDensity,
    artistName,
    songName,
    bgImage,
    immersiveMode,
    showTrackProgress,
    showModeScene,
    showProgressWindow,
    showNameArtist,
    uiGradientStart,
    uiGradientEnd,
  ])

  useEffect(() => {
    const audioElement = audioRef.current
    if (!audioElement) return

    const handleLoadedMetadata = () => {
      const nextDuration = Number.isFinite(audioElement.duration) ? audioElement.duration : 0
      setDuration(nextDuration)
      setCurrentTime(audioElement.currentTime || 0)
      drawFrameRef.current(audioElement.currentTime || 0)
    }

    const handleTimeUpdate = () => {
      setCurrentTime(audioElement.currentTime || 0)
    }

    const handlePlay = async () => {
      if (renderingRef.current) return
      try {
        await ensureAudioPipeline()
        await resumeAudioContext()
      } catch (error) {
        setStatus('error')
        setStatusNote(error instanceof Error ? error.message : 'Audio playback failed.')
        return
      }
      setStatus('previewing')
      setStatusNote('Preview is running on the canvas.')
      startPreviewLoop()
    }

    const handlePauseEvent = () => {
      if (renderingRef.current) return
      stopPreviewLoop()
      setStatus(fileUrl ? 'loaded' : 'idle')
      setStatusNote(fileUrl ? 'Preview paused. Ready when you are.' : 'Upload a track to preview or export.')
      drawFrameRef.current(audioElement.currentTime || 0)
    }

    const handleEnded = () => {
      if (renderingRef.current) return
      stopPreviewLoop()
      setStatus(fileUrl ? 'loaded' : 'idle')
      setStatusNote(fileUrl ? 'Track finished. You can replay or render it now.' : 'Upload a track to preview or export.')
      drawFrameRef.current(audioElement.duration || 0)
    }

    const handleSeeked = () => {
      drawFrameRef.current(audioElement.currentTime || 0)
    }

    audioElement.addEventListener('loadedmetadata', handleLoadedMetadata)
    audioElement.addEventListener('timeupdate', handleTimeUpdate)
    audioElement.addEventListener('play', handlePlay)
    audioElement.addEventListener('pause', handlePauseEvent)
    audioElement.addEventListener('ended', handleEnded)
    audioElement.addEventListener('seeked', handleSeeked)

    return () => {
      audioElement.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audioElement.removeEventListener('timeupdate', handleTimeUpdate)
      audioElement.removeEventListener('play', handlePlay)
      audioElement.removeEventListener('pause', handlePauseEvent)
      audioElement.removeEventListener('ended', handleEnded)
      audioElement.removeEventListener('seeked', handleSeeked)
    }
  }, [fileUrl])

  useEffect(() => {
    return () => {
      stopPreviewLoop()
      cleanupRenderSession()
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current)
      if (bgImageUrlRef.current) URL.revokeObjectURL(bgImageUrlRef.current)
      if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current)
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {})
      }
    }
  }, [])

  return (
    <div
      className={`app-shell${immersiveMode ? ' immersive-shell' : ''}`}
      style={shellStyle}
    >
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="ambient ambient-three" />

      {showIntro && (
        <div className={`intro-splash${introClosing ? ' is-leaving' : ''}`}>
          <div className="intro-splash__panel">
            <div className="intro-splash__glow" />
            <div className="intro-logo">ASCII-VISUALIZER</div>
            <pre className="intro-eye">{INTRO_EYE_FRAMES[introEyeFrame]}</pre>
          </div>
        </div>
      )}

      {immersiveMode && (
        <button
          type="button"
          className={`immersive-toggle${contentVisible ? ' is-visible' : ''}`}
          onClick={() => setImmersiveMode(false)}
        >
          Show UI
        </button>
      )}

      <main
        className={`app-grid ui-reveal${immersiveMode ? ' immersive-grid' : ''}${contentVisible ? ' is-visible' : ''}`}
      >
        <section className={`glass-card stage-card${immersiveMode ? ' immersive-stage' : ''}`}>
          {!immersiveMode && (
            <div className="stage-head">
              <h1>ASCII Visualizer</h1>
              <div className="badge-row">
                <span className="pill">{getModeLabel(mode)}</span>
                <span className="pill">{getBackgroundLabel(background)}</span>
              </div>
            </div>
          )}

          <div className="canvas-shell">
            <canvas
              ref={canvasRef}
              className="visualizer-canvas"
              style={{ '--canvas-aspect': `${resolution.width} / ${resolution.height}` }}
            />
            {!fileUrl && !immersiveMode && (
              <div className="canvas-empty">
                <strong>Load a track.</strong>
                <span>Preview, render, and tune the scene from the panel.</span>
              </div>
            )}
          </div>

          {!immersiveMode && (
            <div className="stage-meta">
              <div>
                <span className="meta-label">Track</span>
                <span className="meta-value">{audioFileName || 'No file selected'}</span>
              </div>
              <div>
                <span className="meta-label">Timeline</span>
                <span className="meta-value">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>
              <div>
                <span className="meta-label">Export</span>
                <span className="meta-value">{renderResolution}</span>
              </div>
            </div>
          )}
        </section>

        {!immersiveMode && (
          <aside className="glass-card control-card">
            <div className="control-head">
              <h2>Controls</h2>
              <span className={`status-pill status-${status}`}>{statusLabel}</span>
            </div>

            <div className="metric-grid">
              <div className="metric-tile">
                <span>FPS</span>
                <strong>{fps}</strong>
              </div>
              <div className="metric-tile">
                <span>Density</span>
                <strong>{charDensity.toFixed(1)}</strong>
              </div>
              <div className="metric-tile">
                <span>Export</span>
                <strong>{renderResolution}</strong>
              </div>
            </div>

            <div className="panel-section">
              <div className="section-head">
                <h3>Track</h3>
                <p>{statusNote}</p>
              </div>

              <label className="field">
                <span>Audio file</span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioFileChange}
                  disabled={isRendering}
                />
              </label>

              <label className="field">
                <span>Artist</span>
                <input
                  type="text"
                  value={artistName}
                  onChange={(event) => setArtistName(event.target.value)}
                  placeholder="Artist name"
                />
              </label>

              <label className="field">
                <span>Song</span>
                <input
                  type="text"
                  value={songName}
                  onChange={(event) => setSongName(event.target.value)}
                  placeholder="Song title"
                />
              </label>
            </div>

            <div className="panel-section">
              <div className="section-head">
                <h3>Visuals</h3>
                <p>Modes, backgrounds, and density update live.</p>
              </div>

              <div className="field-grid">
                <label className="field">
                  <span>Visualization</span>
                  <select value={mode} onChange={(event) => setMode(event.target.value)}>
                    {MODE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Background</span>
                  <select value={background} onChange={(event) => setBackground(event.target.value)}>
                    {BACKGROUND_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="field-grid">
                <label className="field">
                  <span>Resolution</span>
                  <select
                    value={renderResolution}
                    onChange={(event) => setRenderResolution(event.target.value)}
                  >
                    {RESOLUTION_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>FPS</span>
                  <input
                    type="number"
                    min={15}
                    max={60}
                    value={fps}
                    onChange={(event) => setFps(clamp(Number(event.target.value) || 30, 15, 60))}
                  />
                </label>
              </div>

              <label className="field">
                <span>ASCII density</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.1}
                  value={charDensity}
                  onChange={(event) => setCharDensity(Number(event.target.value))}
                />
              </label>

              {canUploadBackgroundImage && (
                <label className="field">
                  <span>Scene image</span>
                  <input type="file" accept="image/*" onChange={handleBackgroundImageChange} />
                </label>
              )}
            </div>

            <div className="panel-section">
              <div className="section-head">
                <h3>Canvas UI</h3>
                <p>Hide individual HUD windows or switch to visualizer-only mode.</p>
              </div>

              <div className="toggle-grid">
                <ToggleButton
                  active={!immersiveMode}
                  onClick={() => setImmersiveMode((value) => !value)}
                  labelOn="Hide All UI"
                  labelOff="Show All UI"
                />
                <ToggleButton
                  active={showTrackProgress}
                  onClick={() => setShowTrackProgress((value) => !value)}
                  labelOn="Hide Track Bar"
                  labelOff="Show Track Bar"
                />
                <ToggleButton
                  active={showModeScene}
                  onClick={() => setShowModeScene((value) => !value)}
                  labelOn="Hide Mode Window"
                  labelOff="Show Mode Window"
                />
                <ToggleButton
                  active={showProgressWindow}
                  onClick={() => setShowProgressWindow((value) => !value)}
                  labelOn="Hide Progress Window"
                  labelOff="Show Progress Window"
                />
                <ToggleButton
                  active={showNameArtist}
                  onClick={() => setShowNameArtist((value) => !value)}
                  labelOn="Hide Name Window"
                  labelOff="Show Name Window"
                />
              </div>

              <div className="section-head">
                <h3>UI Gradient</h3>
                <p>Recolor the app chrome and the canvas HUD glass.</p>
              </div>

              <div className="preset-grid">
                {UI_GRADIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    className="preset-action"
                    onClick={() => applyGradientPreset(preset)}
                  >
                    <span
                      className="preset-swatch"
                      style={{ background: `linear-gradient(135deg, ${preset.start}, ${preset.end})` }}
                    />
                    {preset.name}
                  </button>
                ))}
              </div>

              <div className="field-grid color-grid">
                <label className="field">
                  <span>Gradient start</span>
                  <input
                    type="color"
                    value={uiGradientStart}
                    onChange={(event) => setUiGradientStart(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Gradient end</span>
                  <input
                    type="color"
                    value={uiGradientEnd}
                    onChange={(event) => setUiGradientEnd(event.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="panel-section">
              <div className="section-head">
                <h3>Transport</h3>
                <p>Preview from the playhead or export a WebM render.</p>
              </div>

              <label className="field">
                <span>Timeline</span>
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.01}
                  value={Math.min(currentTime, duration || 0)}
                  onChange={handleSeek}
                  disabled={!fileUrl || !duration}
                />
              </label>

              <div className="transport-row">
                <button
                  type="button"
                  className="action action-primary"
                  onClick={handlePreview}
                  disabled={!fileUrl || isRendering}
                >
                  Preview
                </button>
                <button
                  type="button"
                  className="action action-secondary"
                  onClick={handlePause}
                  disabled={!fileUrl || isRendering}
                >
                  Pause
                </button>
                <button
                  type="button"
                  className="action action-secondary"
                  onClick={handleRender}
                  disabled={!fileUrl || !renderSupported || isRendering}
                >
                  Render
                </button>
              </div>

              <button
                type="button"
                className="action action-ghost"
                onClick={handleDownload}
                disabled={!downloadUrl}
              >
                Download WebM
              </button>

              {!renderSupported && (
                <p className="support-note">
                  This browser can preview the visualizer, but WebM export is unavailable here.
                </p>
              )}
            </div>

            <div className="panel-section progress-section">
              <div className="progress-copy">
                <span>Render progress</span>
                <strong>{renderProgress}%</strong>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${renderProgress}%` }} />
              </div>
            </div>
          </aside>
        )}
      </main>

      <audio ref={audioRef} src={fileUrl || undefined} preload="metadata" hidden />
    </div>
  )
}
