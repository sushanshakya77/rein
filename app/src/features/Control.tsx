import { useRef, useState } from "react"
import { ChevronDown, Keyboard as KeyboardIcon, Lock, Monitor, MousePointer2, Orbit } from "lucide-react"
import { motion } from "motion/react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs"
import { Toggle } from "@/components/ui/toggle"
import { useToast } from "@/components/ui/toast"
import { useRemote } from "@/lib/remote"
import { useGestures } from "@/lib/useGestures"
import { useGyro } from "@/lib/useGyro"
import { useLiveTyping } from "@/lib/useLiveTyping"
import { updateSettings, useSettings } from "@/lib/useSettings"
import { useTip } from "@/lib/useTip"
import { useVisibleArea } from "@/lib/useVisibleArea"
import { TipLine } from "@/components/TipLine"
import { KeyBar, KeyboardExtras, useKeyboardKeys } from "./Keyboard"
import { ScreenView } from "./Screen"

const LOCK_MS = 500

// taps on the controls must not take focus from the typing field, or the phone keyboard closes
const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault()

// holding Left for half a second latches it down so drags can span several swipes
const useLeftButton = () => {
  const remote = useRemote()
  const [locked, setLocked] = useState(false)
  const lockedRef = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const fired = useRef(false)

  const setLock = (next: boolean) => {
    lockedRef.current = next
    setLocked(next)
    remote.send({ t: "button", button: "left", down: next }, true)
  }

  return {
    locked,
    onPointerDown: () => {
      fired.current = false
      timer.current = setTimeout(() => {
        fired.current = true
        setLock(!lockedRef.current)
      }, LOCK_MS)
    },
    onPointerUp: () => {
      clearTimeout(timer.current)
      if (fired.current) return
      if (lockedRef.current) return setLock(false)
      remote.send({ t: "click", button: "left" }, true)
    },
    onPointerCancel: () => clearTimeout(timer.current),
  }
}

const Chip = ({ icon: Icon, children }: { icon: typeof Lock; children: string }) => (
  <span className="flex items-center gap-4 rounded-full bg-background-tertiary px-10 py-4"><Icon className="size-12" /> {children}</span>
)

const Trackpad = ({ locked, gyro }: { locked: boolean; gyro: boolean }) => {
  const gestures = useGestures()
  const { trackpadHints } = useSettings()
  return (
    <div
      {...gestures}
      onMouseDown={keepFocus}
      className="relative flex min-h-0 flex-1 touch-none select-none flex-col items-center justify-center gap-8 rounded-24 bg-glass-background-control px-24 text-center text-text-tertiary shadow-glass-control"
    >
      {trackpadHints && (
        <>
          <p className="text-body">Move · tap · two-finger scroll</p>
          <p className="text-caption">Double-tap and hold to drag · long-press or two-finger tap to right-click</p>
        </>
      )}
      {(locked || gyro) && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="absolute top-12 flex gap-8 text-caption-bold text-text-secondary">
          {locked && <Chip icon={Lock}>Button held</Chip>}
          {gyro && <Chip icon={Orbit}>Gyro on</Chip>}
        </motion.div>
      )}
    </div>
  )
}

const ClickRow = ({ left, gyro, onGyro }: { left: ReturnType<typeof useLeftButton>; gyro: boolean; onGyro: () => void }) => {
  const remote = useRemote()
  const { clickButtons, gyroButton } = useSettings()
  if (!clickButtons && !gyroButton) return null
  const gyroToggle = gyroButton && (
    <Toggle variant="outline" className={`h-full rounded-20 ${clickButtons ? "w-64" : "w-full"}`} pressed={gyro} onPressedChange={onGyro} aria-label="Gyro mouse">
      <Orbit className="size-24" /> {!clickButtons && "Gyro mouse"}
    </Toggle>
  )
  if (!clickButtons) return <div className="h-56" onMouseDown={keepFocus}>{gyroToggle}</div>
  return (
    <div className={`grid h-64 gap-8 ${gyroButton ? "grid-cols-[1fr_auto_1fr]" : "grid-cols-2"}`} onMouseDown={keepFocus}>
      <Button
        variant="secondary"
        className={`h-full rounded-20 ${left.locked ? "bg-background-inverse text-text-inverse" : ""}`}
        onPointerDown={left.onPointerDown}
        onPointerUp={left.onPointerUp}
        onPointerCancel={left.onPointerCancel}
      >
        Left
      </Button>
      {gyroToggle}
      <Button variant="secondary" className="h-full rounded-20" onClick={() => remote.send({ t: "click", button: "right" }, true)}>Right</Button>
    </div>
  )
}

export const Control = () => {
  const { controlMode, leftHanded } = useSettings()
  const toast = useToast()
  const keys = useKeyboardKeys()
  const left = useLeftButton()
  const gyro = useGyro()
  const typingProps = useLiveTyping(keys.typed, keys.remove)
  const [typing, setTyping] = useState(false)
  const [extras, setExtras] = useState(false)
  const area = useVisibleArea()
  const tip = useTip("control")

  const toggleKeyboard = () => {
    tip.dismiss()
    return typing ? typingProps.ref.current?.blur() : typingProps.ref.current?.focus()
  }
  const toggleGyro = () =>
    gyro.toggle().catch(() => toast.add({ title: "Motion unavailable", description: "Allow motion access to use the gyro mouse." }))

  const keyboardButton = (
    <Button variant="secondary" size="icon" className="shrink-0" aria-label={typing ? "Hide keyboard" : "Type on the Mac"} onClick={toggleKeyboard}>
      {typing ? <ChevronDown /> : <KeyboardIcon />}
    </Button>
  )
  const keyBar = (
    <>
      {extras && <div onMouseDown={keepFocus}><KeyboardExtras keys={keys} /></div>}
      <KeyBar keys={keys} moreOpen={extras} onMore={() => setExtras((open) => !open)} end={keyboardButton} />
    </>
  )

  return (
    // while typing, Control takes over the part of the screen the keyboard leaves: Safari covers the page
    // (visualViewport shrinks) and Capacitor resizes it, and both give the visible area here
    <div
      className={typing ? "fixed inset-x-0 z-40 flex flex-col gap-8 bg-background-primary px-12 pt-[calc(env(safe-area-inset-top)+8px)] pb-8" : "flex h-full flex-col gap-8"}
      style={typing ? { top: area.top, height: area.height } : undefined}
    >
      <div className={`flex items-center gap-8 ${leftHanded ? "flex-row-reverse" : ""}`} onMouseDown={keepFocus}>
        <Tabs
          variant="segmented"
          value={controlMode}
          onValueChange={(mode) => {
            tip.dismiss()
            updateSettings({ controlMode: mode })
          }}
          className="flex-1"
        >
          <TabsList className="w-full">
            <TabsTab value="trackpad" className="flex-1 gap-6 [&_svg]:size-16"><MousePointer2 /> Trackpad</TabsTab>
            <TabsTab value="screen" className="flex-1 gap-6 [&_svg]:size-16"><Monitor /> Screen</TabsTab>
          </TabsList>
        </Tabs>
        {!typing && keyboardButton}
      </div>

      {tip.show && !typing && (
        <TipLine onDismiss={tip.dismiss}>Tap ⌨ to type on your Mac, or switch to Screen to see it. More › Gestures & help has the rest.</TipLine>
      )}
      {controlMode === "screen" ? (
        <ScreenView typing={typing} onKeyboard={toggleKeyboard} keyBar={keyBar} />
      ) : (
        <Trackpad locked={left.locked} gyro={gyro.on} />
      )}
      {typing ? keyBar : controlMode === "trackpad" && <ClickRow left={left} gyro={gyro.on} onGyro={toggleGyro} />}

      <textarea
        {...typingProps}
        onFocus={() => {
          typingProps.onFocus()
          setTyping(true)
        }}
        onBlur={() => {
          setTyping(false)
          setExtras(false)
        }}
        className="pointer-events-none absolute top-0 left-0 size-1 opacity-0"
      />
    </div>
  )
}
