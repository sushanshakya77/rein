import { useRef, type TouchEvent, type TouchList } from "react"
import { useRemote } from "./remote"
import { getSettings } from "./useSettings"

const TAP_MS = 250
const DOUBLE_MS = 300
const LONG_MS = 500
const SLOP = 8
const SCROLL_SLOP = 12
const PINCH_STEP = 0.3
const INERTIA_DECAY = 0.92
const INERTIA_IDLE_MS = 80

type Point = { x: number; y: number }

type Gesture = {
  start: number
  last: Point
  lastMoveAt: number
  travel: number
  fingers: number
  mode: "none" | "drag" | "scroll" | "pinch"
  dragArmed: boolean
  longFired: boolean
  pinchBase: number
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

// faster swipes move the cursor further per pixel, like macOS pointer acceleration
const accelerate = (delta: number, speed: number) => delta * getSettings().pointerSpeed * (0.8 + Math.min(speed, 30) * 0.08)

export const useGestures = () => {
  const remote = useRemote()
  const gesture = useRef<Gesture | null>(null)
  const lastTapEnd = useRef(0)
  const longTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const inertia = useRef(0)

  const click = (button: "left" | "right", count = 1) => remote.send({ t: "click", button, count }, true)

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

  const onLongPress = () => {
    const g = gesture.current
    if (!g || g.fingers !== 1 || g.travel >= SLOP || g.mode !== "none") return
    g.longFired = true
    click("right")
  }

  const onTouchStart = (e: TouchEvent) => {
    cancelAnimationFrame(inertia.current)
    const now = Date.now()
    const g = gesture.current
    if (!g) {
      gesture.current = {
        start: now,
        last: centroid(e.touches),
        lastMoveAt: now,
        travel: 0,
        fingers: e.touches.length,
        mode: "none",
        dragArmed: now - lastTapEnd.current < DOUBLE_MS,
        longFired: false,
        pinchBase: 0,
        velocity: { x: 0, y: 0 },
      }
      longTimer.current = setTimeout(onLongPress, LONG_MS)
    } else {
      g.fingers = Math.max(g.fingers, e.touches.length)
      g.last = centroid(e.touches)
      clearTimeout(longTimer.current)
    }
    const current = gesture.current!
    if (e.touches.length === 2) current.pinchBase = spread(e.touches)
    if (e.touches.length === 3 && current.mode !== "drag") {
      current.mode = "drag"
      remote.send({ t: "button", button: "left", down: true }, true)
    }
  }

  const scrollBy = (g: Gesture, dx: number, dy: number) => {
    const { scrollSpeed, naturalScroll } = getSettings()
    const k = scrollSpeed * 1.5 * (naturalScroll ? 1 : -1)
    g.mode = "scroll"
    g.velocity = { x: g.velocity.x * 0.2 + dx * k * 0.8, y: g.velocity.y * 0.2 + dy * k * 0.8 }
    remote.scroll(dx * k, dy * k)
  }

  const pinch = (g: Gesture, touches: TouchList) => {
    const distance = spread(touches)
    const ratio = distance / g.pinchBase
    if (Math.abs(ratio - 1) < PINCH_STEP) return false
    g.mode = "pinch"
    g.pinchBase = distance
    remote.send({ t: "key", key: ratio > 1 ? "=" : "-", mods: ["cmd"] }, true)
    return true
  }

  const onTouchMove = (e: TouchEvent) => {
    const g = gesture.current
    if (!g) return
    const c = centroid(e.touches)
    const dx = c.x - g.last.x
    const dy = c.y - g.last.y
    g.last = c
    g.lastMoveAt = Date.now()
    g.travel += Math.abs(dx) + Math.abs(dy)
    if (g.travel > SLOP) clearTimeout(longTimer.current)

    if (g.mode === "drag" || (e.touches.length === 1 && g.fingers === 1)) {
      if (g.mode === "none" && g.dragArmed && g.travel > SLOP) {
        g.mode = "drag"
        remote.send({ t: "button", button: "left", down: true }, true)
      }
      const speed = Math.hypot(dx, dy)
      return remote.move(accelerate(dx, speed), accelerate(dy, speed))
    }
    if (e.touches.length !== 2) return
    if (g.mode !== "scroll" && pinch(g, e.touches)) return
    if (g.mode !== "pinch" && (g.mode === "scroll" || g.travel > SCROLL_SLOP)) scrollBy(g, dx, dy)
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
    const tap = g.mode === "none" && !g.longFired && g.travel < SLOP && now - g.start < TAP_MS

    if (g.mode === "drag") return remote.send({ t: "button", button: "left", down: false })
    if (g.mode === "scroll" && now - g.lastMoveAt < INERTIA_IDLE_MS) return startInertia(g.velocity)
    if (!tap) return
    if (g.fingers === 2) return click("right")
    if (g.fingers !== 1) return
    const count = g.dragArmed ? 2 : 1
    click("left", count)
    lastTapEnd.current = count === 2 ? 0 : now
  }

  return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: onTouchEnd }
}
