import { useEffect, useRef, useState, type ReactNode } from "react"
import { Volume1, Volume2, VolumeX } from "lucide-react"
import type { MediaKey } from "shared"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { Slider } from "@/components/ui/slider"
import { platform } from "@/lib/platform"
import { useRemote } from "@/lib/remote"
import { useSettings } from "@/lib/useSettings"

const REPEAT_DELAY = 400
const REPEAT_EVERY = 150
const SLIDER_THROTTLE = 100

const useHoldRepeat = (action: () => void) => {
  const timers = useRef<{ delay?: ReturnType<typeof setTimeout>; repeat?: ReturnType<typeof setInterval> }>({})
  const stop = () => {
    clearTimeout(timers.current.delay)
    clearInterval(timers.current.repeat)
  }
  const start = () => {
    stop()
    action()
    timers.current.delay = setTimeout(() => (timers.current.repeat = setInterval(action, REPEAT_EVERY)), REPEAT_DELAY)
  }
  useEffect(() => stop, [])
  return { onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop }
}

const RockerButton = ({ mediaKey, children, label }: { mediaKey: MediaKey; children: ReactNode; label: string }) => {
  const remote = useRemote()
  const hold = useHoldRepeat(() => remote.send({ t: "media", key: mediaKey }, true))
  return (
    <Button variant="ghost" size="icon" aria-label={label} className="[&_svg]:size-20" {...hold}>
      {children}
    </Button>
  )
}

export const VolumeSlider = () => {
  const remote = useRemote()
  const [dragging, setDragging] = useState<number | null>(null)
  const lastSent = useRef(0)
  const level = remote.volume?.level

  if (level == null) return <p className="text-compact text-text-tertiary">This output device doesn't support volume control.</p>

  const change = (value: number) => {
    setDragging(value)
    if (Date.now() - lastSent.current < SLIDER_THROTTLE) return
    lastSent.current = Date.now()
    remote.send({ t: "setVolume", level: value })
  }
  const commit = (value: number) => {
    remote.send({ t: "setVolume", level: value }, true)
    setDragging(null)
  }

  return (
    <div className="flex items-center gap-12">
      <Volume1 className="size-20 shrink-0 text-text-tertiary" />
      <Slider
        value={dragging ?? level}
        onValueChange={(v) => change(v as number)}
        onValueCommitted={(v) => commit(v as number)}
        aria-label="Mac volume"
      />
      <Volume2 className="size-20 shrink-0 text-text-tertiary" />
    </div>
  )
}

export const VolumeRocker = () => {
  const remote = useRemote()
  const muted = remote.volume?.muted
  const level = remote.volume?.level

  return (
    <div className="flex items-center rounded-full bg-glass-background-control p-2 shadow-glass-control">
      <RockerButton mediaKey="volDown" label="Volume down"><Volume1 /></RockerButton>
      <Drawer>
        <DrawerTrigger
          render={
            <button className="flex h-36 min-w-48 items-center justify-center gap-4 rounded-full text-compact-bold tabular-nums active:scale-95" aria-label="Volume" />
          }
        >
          {muted ? <VolumeX className="size-16 text-text-negative" /> : level == null ? "—" : `${level}%`}
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Mac volume</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-24 px-24">
            <VolumeSlider />
            <Button variant={muted ? "primary" : "secondary"} onClick={() => remote.send({ t: "media", key: "mute" }, true)}>
              <VolumeX /> {muted ? "Unmute" : "Mute"}
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
      <RockerButton mediaKey="volUp" label="Volume up"><Volume2 /></RockerButton>
    </div>
  )
}

// physical volume buttons only reach us in the native app; the PWA has no access to them
export const useVolumeButtons = () => {
  const remote = useRemote()
  const { volumeButtons } = useSettings()
  useEffect(() => {
    if (!platform.onVolumeButton || volumeButtons === "off") return
    return platform.onVolumeButton((direction) => {
      if (volumeButtons === "slides") return remote.send({ t: "key", key: direction === "up" ? "right" : "left" }, true)
      remote.send({ t: "media", key: direction === "up" ? "volUp" : "volDown" }, true)
    })
  }, [volumeButtons, remote.send])
}
