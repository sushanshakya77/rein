import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { CLOSE, type ChatSummary, type Command, type CustomButton, type Engine, type ServerMessage } from "shared"
import { platform } from "./platform"
import { getSettings } from "./useSettings"

export type SavedMac = { ip: string; name: string; code: string }
export type Status = "connecting" | "connected" | "reconnecting" | "unreachable" | "rejected" | "locked" | "codeChanged"
type Volume = { level: number | null; muted: boolean }
type Apps = { running: string[]; installed: string[] }
type AssistantInfo = { engines: Engine[]; onDeviceIssue?: string; claudeCode: boolean }

const STORAGE = "rm.mac"
// first-connection attempts before the phone says the Mac can't be reached (it keeps trying meanwhile)
const UNREACHABLE_AFTER = 3
const CLOSE_STATUS: Record<number, Status> = { [CLOSE.rejected]: "rejected", [CLOSE.locked]: "locked", [CLOSE.codeChanged]: "codeChanged" }

// the PWA is served by the Mac itself, so the Mac is the page origin and the QR puts the code in the hash
const initialMac = (): SavedMac | null => {
  const saved: SavedMac | null = JSON.parse(localStorage.getItem(STORAGE) ?? "null")
  const code = new URLSearchParams(location.hash.slice(1)).get("code")
  if (!code || location.protocol !== "https:") return saved
  history.replaceState(null, "", location.pathname)
  const mac = { ip: location.hostname, name: saved?.name ?? location.hostname, code }
  localStorage.setItem(STORAGE, JSON.stringify(mac))
  return mac
}

const deviceName = () => (/iPhone/.test(navigator.userAgent) ? "iPhone" : /iPad/.test(navigator.userAgent) ? "iPad" : /Android/.test(navigator.userAgent) ? "Android" : "Browser")

const useRemoteConnection = () => {
  const [mac, setMac] = useState(initialMac)
  const [status, setStatus] = useState<Status>("connecting")
  const [host, setHost] = useState<string | null>(null)
  const [accessibility, setAccessibility] = useState(true)
  const [volume, setVolume] = useState<Volume | null>(null)
  const [clipboard, setClipboard] = useState("")
  const [apps, setApps] = useState<Apps>({ running: [], installed: [] })
  const [buttons, setButtons] = useState<CustomButton[]>([])
  const [shortcuts, setShortcuts] = useState<string[] | null>(null)
  const [assistant, setAssistant] = useState<AssistantInfo>({ engines: [], claudeCode: false })
  const [chats, setChats] = useState<ChatSummary[]>([])
  const socket = useRef<{ send: (data: string) => void } | null>(null)
  const pending = useRef({ move: { dx: 0, dy: 0 }, scroll: { dx: 0, dy: 0 }, frame: 0 })
  const listeners = useRef(new Set<(msg: ServerMessage) => void>())
  const everConnected = useRef(false)
  const [attempt, setAttempt] = useState(0)

  const onMessage = (data: string) => {
    const msg: ServerMessage = JSON.parse(data)
    // the server only sends state once it has accepted the code, so this, not the socket opening, means connected
    if (msg.t === "state") {
      everConnected.current = true
      setStatus("connected")
      setHost(msg.host)
      setAccessibility(msg.accessibility)
    }
    if (msg.t === "volume") setVolume({ level: msg.level, muted: msg.muted })
    if (msg.t === "clipboard") setClipboard(msg.text)
    if (msg.t === "apps") setApps({ running: msg.running, installed: msg.installed })
    if (msg.t === "buttons") setButtons(msg.buttons)
    if (msg.t === "shortcuts") setShortcuts(msg.names)
    if (msg.t === "assistantInfo") setAssistant({ engines: msg.engines, onDeviceIssue: msg.onDeviceIssue, claudeCode: msg.claudeCode })
    if (msg.t === "assistantChats") setChats(msg.chats)
    if (msg.t === "assistantStatus") {
      setChats((list) => list.map((chat) => (chat.id === msg.chat ? { ...chat, status: msg.status, updated: Date.now() } : chat)))
      // the approval may be for a chat on another tab, or with the phone in a pocket
      if (msg.status === "needsYou" && getSettings().haptics) platform.haptic()
    }
    listeners.current.forEach((listener) => listener(msg))
  }

  useEffect(() => {
    if (!mac) return
    let stopped = false
    let retry: ReturnType<typeof setTimeout>
    let current: ReturnType<typeof platform.connect> | null = null
    let failures = 0

    const open = () => {
      current = platform.connect(platform.socketUrl(mac.ip), {
        onOpen: () => {
          current?.send(JSON.stringify({ t: "hello", code: mac.code, name: deviceName() } satisfies Command))
          socket.current = current
        },
        onMessage: (data) => {
          failures = 0
          onMessage(data)
        },
        onClose: (code) => {
          socket.current = null
          if (stopped) return
          if (CLOSE_STATUS[code]) return setStatus(CLOSE_STATUS[code])
          failures++
          if (everConnected.current) setStatus("reconnecting")
          else if (failures >= UNREACHABLE_AFTER) setStatus("unreachable")
          retry = setTimeout(open, Math.min(1000 * failures, 5000))
        },
      })
    }
    setStatus(everConnected.current ? "reconnecting" : "connecting")
    open()
    return () => {
      stopped = true
      clearTimeout(retry)
      current?.close()
    }
  }, [mac, attempt])

  const send = useCallback((cmd: Command, haptic = false) => {
    if (haptic && getSettings().haptics) platform.haptic()
    socket.current?.send(JSON.stringify(cmd))
  }, [])

  // touchmove fires faster than the screen refreshes, so pointer and scroll deltas go out once per frame
  const flush = () => {
    const p = pending.current
    p.frame = 0
    if (p.move.dx || p.move.dy) send({ t: "move", ...p.move })
    if (p.scroll.dx || p.scroll.dy) send({ t: "scroll", ...p.scroll })
    p.move = { dx: 0, dy: 0 }
    p.scroll = { dx: 0, dy: 0 }
  }
  const queue = useCallback((kind: "move" | "scroll", dx: number, dy: number) => {
    const p = pending.current
    p[kind].dx += dx
    p[kind].dy += dy
    p.frame ||= requestAnimationFrame(flush)
  }, [])

  // for streams like terminal output that shouldn't pass through React state
  const subscribe = useCallback((listener: (msg: ServerMessage) => void) => {
    listeners.current.add(listener)
    return () => {
      listeners.current.delete(listener)
    }
  }, [])

  const pair = (next: SavedMac) => {
    localStorage.setItem(STORAGE, JSON.stringify(next))
    everConnected.current = false
    setMac(next)
    setAttempt((a) => a + 1)
  }
  const forget = () => {
    localStorage.removeItem(STORAGE)
    setMac(null)
  }

  return {
    mac,
    status,
    host: host ?? mac?.name ?? "",
    accessibility,
    volume,
    clipboard,
    apps,
    buttons,
    shortcuts,
    assistant,
    chats,
    send,
    subscribe,
    move: useCallback((dx: number, dy: number) => queue("move", dx, dy), [queue]),
    scroll: useCallback((dx: number, dy: number) => queue("scroll", dx, dy), [queue]),
    pair,
    forget,
    retry: () => setAttempt((a) => a + 1),
  }
}

export type Remote = ReturnType<typeof useRemoteConnection>

const RemoteContext = createContext<Remote | null>(null)

export const RemoteProvider = ({ children }: { children: ReactNode }) => (
  <RemoteContext value={useRemoteConnection()}>{children}</RemoteContext>
)

export const useRemote = () => useContext(RemoteContext)!
