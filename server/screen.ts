import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process"
import type { ScreenInfo, ServerMessage, VideoConfig } from "shared"

// frames sent but not yet acknowledged; past this the phone's connection is backed up, so it stops
// getting frames and resumes from a fresh keyframe once it has caught up, instead of playing the backlog late
const LAG_LIMIT = 20

type Viewer = { unacked: number; waitingKey: boolean }
type HelperEvent =
  | (Omit<ScreenInfo, "t"> & { t: "info" })
  | (Omit<VideoConfig, "t"> & { t: "config" })
  | { t: "error"; reason: "permission" | "failed"; message?: string }

export const startScreen = <V>(path: string, send: (viewer: V, msg: ServerMessage) => void, onAccess: (granted: boolean) => void) => {
  const viewers = new Map<V, Viewer>()
  let proc: ChildProcessWithoutNullStreams | null = null
  let display = 0
  let info: ScreenInfo | null = null
  let config: VideoConfig | null = null

  const requestKey = () => proc?.stdin.writable && proc.stdin.write("\n")

  const onEvent = (event: HelperEvent) => {
    if (event.t === "error") {
      if (event.message) console.error(`Screen capture: ${event.message}`)
      onAccess(event.reason !== "permission")
      return viewers.forEach((_, v) => send(v, { t: "screenError", reason: event.reason }))
    }
    if (event.t === "config") {
      config = { ...event, t: "videoConfig" }
      return viewers.forEach((_, v) => send(v, config!))
    }
    info = { ...event, t: "screenInfo" }
    display = event.index
    onAccess(true)
    viewers.forEach((_, v) => send(v, info!))
  }

  const onChunk = (key: boolean, data: string) =>
    viewers.forEach((state, viewer) => {
      if (state.waitingKey && !key) return
      if (state.unacked > LAG_LIMIT) {
        state.waitingKey = true
        return
      }
      state.waitingKey = false
      state.unacked++
      send(viewer, { t: "video", key, data })
    })

  const start = () => {
    const child = spawn(path, [String(display)])
    let buffer = Buffer.alloc(0)
    child.stdout.on("data", (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk])
      while (buffer.length >= 5 && buffer.length >= 5 + buffer.readUInt32BE(1)) {
        const end = 5 + buffer.readUInt32BE(1)
        if (buffer[0] === 0) onEvent(JSON.parse(buffer.subarray(5, end).toString()))
        else onChunk(buffer[5] === 1, buffer.subarray(6, end).toString("base64"))
        buffer = buffer.subarray(end)
      }
    })
    child.stderr.pipe(process.stderr)
    // a display being unplugged ends the stream; anyone still watching gets a fresh one
    child.on("exit", (code) => {
      if (proc !== child) return
      proc = null
      if (code !== 0 && viewers.size) setTimeout(() => viewers.size && !proc && start(), 1000)
    })
    proc = child
  }

  const stop = () => {
    const child = proc
    proc = null
    child?.kill()
    info = null
    config = null
  }

  return {
    watch: (viewer: V) => {
      viewers.set(viewer, { unacked: 0, waitingKey: true })
      if (!proc) return start()
      if (info) send(viewer, info)
      if (config) send(viewer, config)
      requestKey()
    },
    unwatch: (viewer: V) => {
      if (!viewers.delete(viewer) || viewers.size) return
      stop()
    },
    ack: (viewer: V) => {
      const state = viewers.get(viewer)
      if (!state) return
      state.unacked = Math.max(0, state.unacked - 1)
      if (state.waitingKey && state.unacked === 0) requestKey()
    },
    requestKey,
    next: () => {
      if (!info) return
      display = (info.index + 1) % info.count
      stop()
      viewers.forEach((state) => (state.waitingKey = true))
      if (viewers.size) start()
    },
    stop,
  }
}
