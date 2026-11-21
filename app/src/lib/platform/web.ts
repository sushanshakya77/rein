import { PORTS } from "shared"
import type { Platform } from "./types"

type MotionPermission = { requestPermission?: () => Promise<"granted" | "denied"> }

// served by the Mac over HTTPS the socket is same-origin; under `vite dev` it is plain ws to the Mac
const socketUrl = (ip: string) =>
  location.protocol === "https:" ? `wss://${location.host}/ws` : `ws://${ip || location.hostname}:${PORTS.http}/ws`

const startMotion: Platform["startMotion"] = async (handler) => {
  const permission = (DeviceMotionEvent as unknown as MotionPermission).requestPermission
  if (permission && (await permission()) !== "granted") throw new Error("Motion permission denied")
  const listener = (e: DeviceMotionEvent) => {
    const rate = e.rotationRate
    if (rate) handler({ yaw: rate.alpha ?? 0, pitch: rate.beta ?? 0 })
  }
  addEventListener("devicemotion", listener)
  return () => removeEventListener("devicemotion", listener)
}

const keepAwake = () => {
  const request = () => navigator.wakeLock?.request("screen").catch(() => {})
  request()
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && request())
}

export const web: Platform = {
  native: false,
  socketUrl,
  connect: (url, { onOpen, onMessage, onClose }) => {
    const ws = new WebSocket(url)
    ws.onopen = onOpen
    ws.onmessage = (e) => onMessage(String(e.data))
    ws.onclose = (e) => onClose(e.code)
    return { send: (data) => ws.readyState === WebSocket.OPEN && ws.send(data), close: () => ws.close() }
  },
  startMotion,
  haptic: () => navigator.vibrate?.(8),
  copy: (text) => navigator.clipboard.writeText(text),
  keepAwake,
}
