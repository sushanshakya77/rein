import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject, type TouchEvent, type TouchList } from "react"
import { Keyboard as KeyboardIcon, Maximize2, Minimize2, Monitor, RotateCcw, ZoomOut } from "lucide-react"
import type { ScreenInfo } from "shared"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useGestures } from "@/lib/useGestures"
import { useRemote } from "@/lib/remote"
import { useSettings } from "@/lib/useSettings"
import { useTip } from "@/lib/useTip"
import { useVisibleArea } from "@/lib/useVisibleArea"
import { TipLine } from "@/components/TipLine"

const DOUBLE_MS = 300
const DOUBLE_SLOP = 40
const LONG_MS = 500
const SLOP = 10
const PINCH_SLOP = 16
const MAX_ZOOM = 5
const INERTIA_DECAY = 0.92
const INERTIA_IDLE_MS = 80

type Point = { x: number; y: number }
type View = { scale: number; x: number; y: number }
type Gesture = {
  mode: "none" | "pan" | "drag" | "two" | "pinch" | "scroll"
  start: Point
  last: Point
  lastMoveAt: number
  dragArmed: boolean
  longFired: boolean
  spread: number
  base: View
  velocity: Point
}

const points = (touches: TouchList) => Array.from(touches, (t) => ({ x: t.clientX, y: t.clientY }))
const centroid = (touches: TouchList): Point => {
  const all = points(touches)
  return { x: all.reduce((s, p) => s + p.x, 0) / all.length, y: all.reduce((s, p) => s + p.y, 0) / all.length }
}
const spread = (touches: TouchList) => {
  const [a, b] = points(touches)
  return Math.hypot(a.x - b.x, a.y - b.y)
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const decodeBase64 = (text: string) => {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

type StreamError = "permission" | "failed" | "unsupported"

const useScreenStream = (canvas: RefObject<HTMLCanvasElement | null>) => {
  const { send, subscribe, status } = useRemote()
  const [info, setInfo] = useState<ScreenInfo | null>(null)
  const [error, setError] = useState<StreamError | null>(typeof VideoDecoder === "undefined" ? "unsupported" : null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (typeof VideoDecoder === "undefined") return
    let config: VideoDecoderConfig | null = null
    let decoder: VideoDecoder | null = null
    let needKey = true
    let timestamp = 0

    const draw = (frame: VideoFrame) => {
      const el = canvas.current
      if (el) {
        if (el.width !== frame.displayWidth || el.height !== frame.displayHeight) {
          el.width = frame.displayWidth
          el.height = frame.displayHeight
        }
        el.getContext("2d")!.drawImage(frame, 0, 0)
        setReady(true)
      }
      frame.close()
    }
    const configure = () => {
      if (decoder?.state !== "closed") decoder?.close()
      decoder = new VideoDecoder({ output: draw, error: () => (decoder = null) })
      decoder.configure(config!)
    }
    // a delta frame only makes sense on top of the frames before it, so after any gap the phone waits for a keyframe
    const requestKey = () => {
      if (!needKey) send({ t: "screenKey" })
      needKey = true
    }

    const unsubscribe = subscribe((msg) => {
      if (msg.t === "screenInfo") {
        setInfo(msg)
        setError(null)
      }
      if (msg.t === "screenError") setError(msg.reason)
      if (msg.t === "videoConfig") {
        config = { codec: msg.codec, description: decodeBase64(msg.description), optimizeForLatency: true }
        configure()
        needKey = true
      }
      if (msg.t !== "video") return
      // acknowledges receipt: the Mac measures how backed up this phone's connection is from these
      send({ t: "screenAck" })
      if (!config) return
      if (!decoder) {
        configure()
        return requestKey()
      }
      if (needKey && !msg.key) return
      // decoding can't keep up: jump to a fresh keyframe rather than show frames late
      if (!msg.key && decoder.decodeQueueSize > 6) return requestKey()
      needKey = false
      timestamp += 16_667
      decoder.decode(new EncodedVideoChunk({ type: msg.key ? "key" : "delta", timestamp, data: decodeBase64(msg.data) }))
    })
    return () => {
      unsubscribe()
      if (decoder?.state !== "closed") decoder?.close()
    }
  }, [canvas, send, subscribe])

  useEffect(() => {
    if (status !== "connected") return
    send({ t: "screenWatch", on: true })
    return () => send({ t: "screenWatch", on: false })
  }, [status, send])

  const retry = () => {
    setError(null)
    send({ t: "screenWatch", on: false })
    send({ t: "screenWatch", on: true })
  }

  return { info, error, ready, retry }
}

// Remote Desktop's touch conventions: tap clicks where you tap, long-press right-clicks, one finger pans
// the zoomed view, two fingers scroll the Mac, pinch zooms, and double-tap-and-hold drags
const useTouchControl = (surface: RefObject<HTMLDivElement | null>, layer: RefObject<HTMLDivElement | null>, canvas: RefObject<HTMLCanvasElement | null>, info: ScreenInfo | null) => {
  const remote = useRemote()
  const view = useRef<View>({ scale: 1, x: 0, y: 0 })
  const gesture = useRef<Gesture | null>(null)
  const lastTap = useRef({ at: 0, point: { x: 0, y: 0 } })
  const longTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const inertia = useRef(0)
  const [zoomed, setZoomed] = useState(false)

  const apply = (next: View) => {
    const box = surface.current?.getBoundingClientRect()
    if (!box || !layer.current) return
    const scale = clamp(next.scale, 1, MAX_ZOOM)
    view.current = { scale, x: clamp(next.x, box.width * (1 - scale), 0), y: clamp(next.y, box.height * (1 - scale), 0) }
    layer.current.style.transform = `translate(${view.current.x}px, ${view.current.y}px) scale(${scale})`
    setZoomed(scale > 1.01)
  }
  const resetView = () => apply({ scale: 1, x: 0, y: 0 })

  useEffect(resetView, [info?.display])
  useEffect(() => {
    const reclamp = () => apply(view.current)
    addEventListener("resize", reclamp)
    return () => removeEventListener("resize", reclamp)
  }, [])

  // a touch in the letterbox around the picture is outside the Mac's screen
  const toScreen = (p: Point) => {
    const rect = canvas.current!.getBoundingClientRect()
    const x = (p.x - rect.left) / rect.width
    const y = (p.y - rect.top) / rect.height
    return { x: clamp(x, 0, 1), y: clamp(y, 0, 1), inside: x >= 0 && x <= 1 && y >= 0 && y <= 1 }
  }
  const pointAt = (p: Point) => {
    if (!info) return false
    const target = toScreen(p)
    remote.send({ t: "point", display: info.display, x: target.x, y: target.y })
    return target.inside
  }
  const click = (p: Point, button: "left" | "right", count = 1) => {
    if (toScreen(p).inside && pointAt(p)) remote.send({ t: "click", button, count }, true)
  }
  // scroll so the content under the fingers moves with them, at the picture's scale
  const scrollFactor = () => (info && canvas.current ? info.width / canvas.current.getBoundingClientRect().width : 1)

  const startInertia = ({ x, y }: Point) => {
    const step = () => {
      x *= INERTIA_DECAY
      y *= INERTIA_DECAY
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) return
      remote.scroll(x, y)
      inertia.current = requestAnimationFrame(step)
    }
    inertia.current = requestAnimationFrame(step)
  }

  const onTouchStart = (e: TouchEvent) => {
    cancelAnimationFrame(inertia.current)
    const now = Date.now()
    if (e.touches.length === 1) {
      const p = centroid(e.touches)
      const g: Gesture = {
        mode: "none",
        start: p,
        last: p,
        lastMoveAt: now,
        dragArmed: now - lastTap.current.at < DOUBLE_MS && distance(p, lastTap.current.point) < DOUBLE_SLOP,
        longFired: false,
        spread: 0,
        base: view.current,
        velocity: { x: 0, y: 0 },
      }
      gesture.current = g
      longTimer.current = setTimeout(() => {
        if (g.mode !== "none" || g.dragArmed) return
        g.longFired = true
        click(p, "right")
      }, LONG_MS)
      return
    }
    clearTimeout(longTimer.current)
    const g = gesture.current
    if (g?.mode === "drag") remote.send({ t: "button", button: "left", down: false })
    const c = centroid(e.touches)
    gesture.current = { ...(g ?? { dragArmed: false, longFired: false, velocity: { x: 0, y: 0 } }), mode: "two", start: c, last: c, lastMoveAt: now, spread: spread(e.touches), base: view.current }
  }

  const onTouchMove = (e: TouchEvent) => {
    const g = gesture.current
    if (!g) return
    const c = centroid(e.touches)
    const dx = c.x - g.last.x
    const dy = c.y - g.last.y
    g.last = c
    g.lastMoveAt = Date.now()

    if (e.touches.length === 1 && (g.mode === "none" || g.mode === "pan" || g.mode === "drag")) {
      if (g.mode === "none" && distance(c, g.start) > SLOP) {
        clearTimeout(longTimer.current)
        g.mode = g.dragArmed ? "drag" : "pan"
        if (g.mode === "drag" && pointAt(g.start)) remote.send({ t: "button", button: "left", down: true }, true)
      }
      if (g.mode === "pan") apply({ ...view.current, x: view.current.x + dx, y: view.current.y + dy })
      if (g.mode === "drag") pointAt(c)
      return
    }
    if (e.touches.length !== 2) return

    if (g.mode === "two") {
      if (Math.abs(spread(e.touches) - g.spread) > PINCH_SLOP) {
        g.mode = "pinch"
        g.spread = spread(e.touches)
        g.start = c
        g.base = view.current
      } else if (distance(c, g.start) > SLOP) {
        g.mode = "scroll"
        pointAt(c)
      }
    }
    if (g.mode === "pinch") {
      const box = surface.current!.getBoundingClientRect()
      const scale = clamp(g.base.scale * (spread(e.touches) / g.spread), 1, MAX_ZOOM)
      const ratio = scale / g.base.scale
      // keep the spot that was under the fingers under them, following the fingers as they move
      apply({
        scale,
        x: c.x - box.left - (g.start.x - box.left - g.base.x) * ratio,
        y: c.y - box.top - (g.start.y - box.top - g.base.y) * ratio,
      })
    }
    if (g.mode === "scroll") {
      const k = scrollFactor()
      g.velocity = { x: g.velocity.x * 0.2 + dx * k * 0.8, y: g.velocity.y * 0.2 + dy * k * 0.8 }
      remote.scroll(dx * k, dy * k)
    }
  }

  const onTouchEnd = (e: TouchEvent) => {
    const g = gesture.current
    if (!g) return
    if (e.touches.length > 0) {
      g.last = centroid(e.touches)
      return
    }
    clearTimeout(longTimer.current)
    gesture.current = null
    const now = Date.now()
    if (g.mode === "drag") return remote.send({ t: "button", button: "left", down: false })
    if (g.mode === "scroll" && now - g.lastMoveAt < INERTIA_IDLE_MS) return startInertia(g.velocity)
    if (g.mode !== "none" || g.longFired) return
    const count = g.dragArmed ? 2 : 1
    click(g.start, "left", count)
    lastTap.current = { at: count === 2 ? 0 : now, point: g.start }
  }

  return { handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: onTouchEnd }, zoomed, resetView }
}

const Status = ({ error, onRetry }: { error: StreamError | null; onRetry: () => void }) => (
  <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-24">
    <div className="pointer-events-auto flex max-w-320 flex-col items-center gap-12 text-center text-[#fff]">
      {!error && (
        <>
          <Spinner className="size-24" />
          <p className="text-compact text-[#fff]/70">Starting screen…</p>
        </>
      )}
      {error === "permission" && (
        <>
          <p className="text-body-bold">Allow Screen Recording</p>
          <p className="text-compact text-[#fff]/70">On your Mac, click the Rein menu bar icon → Grant, turn on Rein, then try again.</p>
        </>
      )}
      {error === "failed" && <p className="text-body-bold">Couldn't capture the screen</p>}
      {error === "unsupported" && (
        <>
          <p className="text-body-bold">Can't play the screen here</p>
          <p className="text-compact text-[#fff]/70">Screen view needs iOS 16.4 or later.</p>
        </>
      )}
      {error && error !== "unsupported" && <Button variant="secondary" onClick={onRetry}><RotateCcw /> Try again</Button>}
    </div>
  </div>
)

// inline it fills the Control tab; full screen keeps the same canvas (no restart of the stream) and adds a
// trackpad below the picture in portrait, or gives the picture the whole phone in landscape
export const ScreenView = ({ typing, onKeyboard, keyBar }: { typing: boolean; onKeyboard: () => void; keyBar: ReactNode }) => {
  const remote = useRemote()
  const { leftHanded } = useSettings()
  const surface = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stream = useScreenStream(canvas)
  const touch = useTouchControl(surface, layer, canvas, stream.info)
  const trackpad = useGestures()
  const area = useVisibleArea()
  const [full, setFull] = useState(false)
  const tip = useTip("screen")

  const toggleFull = () => {
    setFull((f) => !f)
    requestAnimationFrame(touch.resetView)
  }

  return (
    <div
      className={
        full
          ? "fixed inset-x-0 top-0 z-50 flex h-full flex-col bg-[#000] pt-[env(safe-area-inset-top)] pb-[max(12px,env(safe-area-inset-bottom))] landscape:block landscape:p-0"
          : "relative min-h-0 flex-1 overflow-hidden rounded-24 bg-[#000]"
      }
      style={full && area.covered ? { top: area.top, height: area.height } : undefined}
    >
      <div
        className={full ? "relative max-h-[60%] w-full shrink-0 aspect-(--ratio) landscape:absolute landscape:inset-0 landscape:max-h-none landscape:aspect-auto" : "absolute inset-0"}
        style={{ "--ratio": stream.info ? `${stream.info.width} / ${stream.info.height}` : "16 / 10" } as CSSProperties}
      >
        {/* preventing the mousedown iOS synthesizes after a tap keeps the phone keyboard open while clicking */}
        <div ref={surface} className="absolute inset-0 touch-none overflow-hidden" onMouseDown={(e) => e.preventDefault()} onTouchEndCapture={tip.dismiss} {...touch.handlers}>
          <div ref={layer} className="absolute inset-0 flex origin-top-left items-center justify-center">
            <canvas ref={canvas} className={`max-h-full max-w-full ${stream.ready ? "" : "invisible"}`} />
          </div>
        </div>
        {(!stream.ready || stream.error) && <Status error={stream.error} onRetry={stream.retry} />}
        {tip.show && stream.ready && (
          <TipLine onDismiss={tip.dismiss} className="pointer-events-auto absolute inset-x-8 top-8 bg-[#000]/70 text-[#fff]">
            Tap to click right there · long-press to right-click · pinch to zoom · two fingers scroll
          </TipLine>
        )}
      </div>

      {/* bottom corner: the part of a Mac screen that's least often needed, and in reach of a thumb */}
      <div
        className={
          full
            ? `flex shrink-0 gap-8 px-12 py-8 landscape:absolute landscape:bottom-[max(12px,env(safe-area-inset-bottom))] landscape:p-0 ${leftHanded ? "flex-row-reverse landscape:right-[max(12px,env(safe-area-inset-right))]" : "landscape:left-[max(12px,env(safe-area-inset-left))]"}`
            : `absolute bottom-8 flex gap-8 ${leftHanded ? "right-8 flex-row-reverse" : "left-8"}`
        }
        onMouseDown={(e) => e.preventDefault()}
      >
        <Button variant="glass" size="icon" aria-label={full ? "Exit full screen" : "Full screen"} onClick={toggleFull}>
          {full ? <Minimize2 /> : <Maximize2 />}
        </Button>
        {full && (
          <Button variant="glass" size="icon" aria-label={typing ? "Hide keyboard" : "Type on the Mac"} onClick={onKeyboard}>
            <KeyboardIcon />
          </Button>
        )}
        {stream.info && stream.info.count > 1 && (
          <Button variant="glass" size="sm" aria-label="Next display" onClick={() => remote.send({ t: "screenNext" }, true)}>
            <Monitor /> {stream.info.index + 1}/{stream.info.count}
          </Button>
        )}
        {touch.zoomed && <Button variant="glass" size="icon" aria-label="Fit screen" onClick={touch.resetView}><ZoomOut /></Button>}
      </div>
      {full && typing && <div className="shrink-0 px-12 pb-8 landscape:hidden">{keyBar}</div>}
      {full && (
        <div
          {...trackpad}
          onMouseDown={(e) => e.preventDefault()}
          className="mx-12 flex min-h-0 flex-1 touch-none select-none flex-col items-center justify-center gap-4 rounded-24 bg-[#fff]/8 text-center landscape:hidden"
        >
          <p className="text-compact-bold text-[#fff]/50">Trackpad</p>
          <p className="text-caption text-[#fff]/35">Move · tap · two-finger scroll</p>
        </div>
      )}
    </div>
  )
}
