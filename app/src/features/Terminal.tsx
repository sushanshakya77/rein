import { useEffect, useRef, useState, type ReactNode } from "react"
import { FitAddon } from "@xterm/addon-fit"
import { Terminal as XTerm } from "@xterm/xterm"
import "@xterm/xterm/css/xterm.css"
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Keyboard as KeyboardIcon, RotateCcw } from "lucide-react"
import { TipLine } from "@/components/TipLine"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import { useRemote } from "@/lib/remote"
import { useVisibleArea } from "@/lib/useVisibleArea"
import { ACCENTS } from "@/lib/accents"
import { getSettings, updateSettings, useSettings } from "@/lib/useSettings"
import { useTip } from "@/lib/useTip"

const THEME = { background: "#141414", foreground: "#F5F5F2", cursor: "#FF5A1F", cursorAccent: "#141414", selectionBackground: "#F5F5F240" }
const FONT_SIZES = { min: 9, max: 18 }

// full-screen programs (vim, less) switch the arrows to their "application" encoding
const arrow = (term: XTerm, code: string) => (term.modes.applicationCursorKeysMode ? `\x1bO${code}` : `\x1b[${code}`)

const KEYS: { label: ReactNode; data: (term: XTerm) => string }[] = [
  { label: <ArrowUp />, data: (t) => arrow(t, "A") },
  { label: <ArrowDown />, data: (t) => arrow(t, "B") },
  { label: <ArrowLeft />, data: (t) => arrow(t, "D") },
  { label: <ArrowRight />, data: (t) => arrow(t, "C") },
  { label: "^C", data: () => "\x03" },
  { label: "^D", data: () => "\x04" },
  { label: "^L", data: () => "\x0c" },
  { label: "^R", data: () => "\x12" },
  { label: "^Z", data: () => "\x1a" },
  ...["|", "~", "/", "-"].map((char) => ({ label: char, data: () => char })),
]

// iOS Smart Punctuation turns quotes and "--" into typographic ones that no shell understands
const plain = (data: string) => data.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/—/g, "--")

// with ctrl latched, the next character becomes its control code (c → ^C)
const control = (data: string) => {
  const code = data.toUpperCase().charCodeAt(0)
  return data.length === 1 && code >= 64 && code <= 95 ? String.fromCharCode(code - 64) : data
}

export const Terminal = () => {
  const { send, subscribe, status, assistant } = useRemote()
  const remoteControl = useTip("remoteControl")
  const { terminalFontSize } = useSettings()
  const host = useRef<HTMLDivElement>(null)
  const xterm = useRef<{ term: XTerm; fit: FitAddon } | null>(null)
  const ctrlLatched = useRef(false)
  const [ctrl, setCtrl] = useState(false)
  const [focused, setFocused] = useState(false)
  const [ended, setEnded] = useState(false)
  const area = useVisibleArea()
  const pinned = focused && area.covered

  useEffect(() => {
    const { terminalFontSize: fontSize, accent } = getSettings()
    const theme = { ...THEME, cursor: ACCENTS[accent]?.hex || THEME.cursor }
    const term = new XTerm({ fontFamily: "ui-monospace, Menlo, monospace", fontSize, theme, cursorBlink: true, scrollback: 5000 })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(host.current!)
    fit.fit()
    xterm.current = { term, fit }
    // replayed output can contain queries (cursor position, device attributes) that xterm answers;
    // those answers are stale and must not reach the shell as typed input
    let replaying = false

    const unsubscribe = subscribe((msg) => {
      if (msg.t === "term" && msg.replay) {
        replaying = true
        setEnded(false)
        term.reset()
        term.write(msg.data, () => (replaying = false))
      } else if (msg.t === "term") {
        term.write(msg.data)
      } else if (msg.t === "termExit") {
        setEnded(true)
        term.write("\r\n\x1b[2m[session ended]\x1b[0m\r\n")
      }
    })

    term.onData((data) => {
      if (replaying) return
      const latched = ctrlLatched.current
      ctrlLatched.current = false
      setCtrl(false)
      send({ t: "termInput", data: latched ? control(data) : plain(data) })
    })
    term.onResize(({ cols, rows }) => send({ t: "termResize", cols, rows }))
    term.textarea?.addEventListener("focus", () => setFocused(true))
    term.textarea?.addEventListener("blur", () => setFocused(false))

    const observer = new ResizeObserver(() => fit.fit())
    observer.observe(host.current!)
    return () => {
      observer.disconnect()
      unsubscribe()
      term.dispose()
      xterm.current = null
    }
  }, [send, subscribe])

  useEffect(() => {
    if (!xterm.current) return
    xterm.current.term.options.fontSize = terminalFontSize
    xterm.current.fit.fit()
  }, [terminalFontSize])

  const open = () => {
    const term = xterm.current?.term
    if (term) send({ t: "termOpen", cols: term.cols, rows: term.rows })
  }
  useEffect(() => {
    if (status === "connected") open()
  }, [status])

  const press = (data: (term: XTerm) => string) => xterm.current && send({ t: "termInput", data: data(xterm.current.term) }, true)
  const latchCtrl = (pressed: boolean) => {
    ctrlLatched.current = pressed
    setCtrl(pressed)
  }
  const zoom = (step: number) =>
    updateSettings({ terminalFontSize: Math.min(FONT_SIZES.max, Math.max(FONT_SIZES.min, terminalFontSize + step)) })
  const toggleKeyboard = () => (focused ? xterm.current?.term.blur() : xterm.current?.term.focus())
  // Claude Code's own phone app is a better place for it than a terminal; this hands the session over
  const startRemoteControl = () => {
    send({ t: "termInput", data: "claude remote-control\r" }, true)
    remoteControl.dismiss()
  }

  return (
    <div
      className={pinned ? "fixed inset-x-0 z-50 flex flex-col gap-8 bg-background-primary px-8 pt-[calc(env(safe-area-inset-top)+8px)] pb-8" : "flex h-full flex-col gap-8"}
      style={pinned ? { top: area.top, height: area.height } : undefined}
    >
      {assistant.claudeCode && remoteControl.show && !pinned && (
        <TipLine onDismiss={remoteControl.dismiss}>
          Using Claude Code? <button type="button" className="font-bold underline" onClick={startRemoteControl}>Start Remote Control</button>, then carry on in the Claude app under Code.
        </TipLine>
      )}
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-16 bg-[#141414] p-8 ring-1 ring-border-tertiary">
        <div ref={host} className="size-full" />
        {ended && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#000]/50">
            <Button variant="secondary" onClick={open}><RotateCcw /> New session</Button>
          </div>
        )}
      </div>
      {/* keeps focus in the terminal, so tapping a key doesn't close the phone keyboard */}
      <div className="flex items-center gap-6" onMouseDown={(e) => e.preventDefault()}>
        <div className="flex min-w-0 flex-1 gap-6 overflow-x-auto [scrollbar-width:none]">
          <Button variant="secondary" size="sm" className="rounded-12 px-10" onClick={() => press(() => "\x1b")}>esc</Button>
          <Button variant="secondary" size="sm" className="rounded-12 px-10" onClick={() => press(() => "\t")}>tab</Button>
          <Toggle variant="outline" size="sm" className="rounded-12 px-10" pressed={ctrl} onPressedChange={latchCtrl}>ctrl</Toggle>
          {KEYS.map(({ label, data }, i) => (
            <Button key={i} variant="secondary" size="sm" className="min-w-36 rounded-12 px-8 font-mono [&_svg]:size-16" onClick={() => press(data)}>
              {label}
            </Button>
          ))}
          <Button variant="outline" size="sm" className="rounded-12 px-10" onClick={() => zoom(-1)}>A−</Button>
          <Button variant="outline" size="sm" className="rounded-12 px-10" onClick={() => zoom(1)}>A+</Button>
        </div>
        <Button variant="secondary" size="icon" className="rounded-12" aria-label={focused ? "Hide keyboard" : "Show keyboard"} onClick={toggleKeyboard}>
          {focused ? <ChevronDown /> : <KeyboardIcon />}
        </Button>
      </div>
    </div>
  )
}
