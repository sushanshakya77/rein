import { useEffect, useState, type ComponentType, type ReactNode } from "react"
import {
  AppWindow, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpToLine, ChevronLeft, ChevronRight, ChevronsDown, ChevronsUp, Expand,
  FastForward, LayoutGrid, Link, Lock, LogOut, Maximize, Monitor, MonitorOff, Moon, Play, Plus, Power, Presentation, Redo2, RefreshCw,
  Repeat, Rewind, Search, SkipBack, SkipForward, Square, Sun, SunDim, X, ZoomIn, ZoomOut, type LucideIcon,
} from "lucide-react"
import type { Command, PowerAction } from "shared"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { AppIcon } from "@/components/AppIcon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs"
import { useRemote } from "@/lib/remote"
import { updateSettings, useSettings, type RemoteId } from "@/lib/useSettings"
import { useRecent } from "@/lib/useRecent"
import { VolumeSlider } from "./Volume"

type Action = { label: string; icon: LucideIcon; cmd: Command }

const cmdKey = (key: string, ...mods: ("cmd" | "alt" | "ctrl" | "shift")[]): Command => ({ t: "key", key, mods })

const MEDIA: Action[] = [
  { label: "Previous", icon: SkipBack, cmd: { t: "media", key: "prev" } },
  { label: "Play / Pause", icon: Play, cmd: { t: "media", key: "play" } },
  { label: "Next", icon: SkipForward, cmd: { t: "media", key: "next" } },
  { label: "Rewind", icon: Rewind, cmd: cmdKey("left") },
  { label: "Fullscreen", icon: Maximize, cmd: cmdKey("f") },
  { label: "Skip ahead", icon: FastForward, cmd: cmdKey("right") },
  { label: "Dimmer", icon: SunDim, cmd: { t: "media", key: "brightDown" } },
  { label: "Space", icon: Square, cmd: cmdKey("space") },
  { label: "Brighter", icon: Sun, cmd: { t: "media", key: "brightUp" } },
]

const BROWSER: Action[] = [
  { label: "Back", icon: ArrowLeft, cmd: cmdKey("[", "cmd") },
  { label: "Reload", icon: RefreshCw, cmd: cmdKey("r", "cmd") },
  { label: "Forward", icon: ArrowRight, cmd: cmdKey("]", "cmd") },
  { label: "Prev tab", icon: ChevronLeft, cmd: cmdKey("tab", "ctrl", "shift") },
  { label: "Address bar", icon: Link, cmd: cmdKey("l", "cmd") },
  { label: "Next tab", icon: ChevronRight, cmd: cmdKey("tab", "ctrl") },
  { label: "New tab", icon: Plus, cmd: cmdKey("t", "cmd") },
  { label: "Close tab", icon: X, cmd: cmdKey("w", "cmd") },
  { label: "Reopen tab", icon: Redo2, cmd: cmdKey("t", "cmd", "shift") },
  { label: "Zoom out", icon: ZoomOut, cmd: cmdKey("-", "cmd") },
  { label: "Find", icon: Search, cmd: cmdKey("f", "cmd") },
  { label: "Zoom in", icon: ZoomIn, cmd: cmdKey("=", "cmd") },
]

const SCROLLING: Action[] = [
  { label: "Top", icon: ArrowUpToLine, cmd: cmdKey("up", "cmd") },
  { label: "Page up", icon: ChevronsUp, cmd: cmdKey("pageUp") },
  { label: "Page down", icon: ChevronsDown, cmd: cmdKey("pageDown") },
  { label: "Bottom", icon: ArrowDownToLine, cmd: cmdKey("down", "cmd") },
]

const SLIDES: Action[] = [
  { label: "Start", icon: Presentation, cmd: cmdKey("p", "cmd", "alt") },
  { label: "Black screen", icon: MonitorOff, cmd: cmdKey("b") },
  { label: "End", icon: X, cmd: cmdKey("escape") },
]

const APP_ACTIONS: Action[] = [
  { label: "Mission Control", icon: LayoutGrid, cmd: { t: "missionControl" } },
  { label: "Show desktop", icon: Monitor, cmd: { t: "showDesktop" } },
  { label: "Switch app", icon: Repeat, cmd: cmdKey("tab", "cmd") },
]

const POWER: { action: PowerAction; label: string; icon: LucideIcon; confirm?: string }[] = [
  { action: "sleep", label: "Sleep", icon: Moon },
  { action: "displayOff", label: "Display off", icon: MonitorOff },
  { action: "lock", label: "Lock screen", icon: Lock },
  { action: "logout", label: "Log out", icon: LogOut, confirm: "Apps will be asked to quit and you'll be logged out." },
  { action: "restart", label: "Restart", icon: RefreshCw, confirm: "Your Mac will restart." },
  { action: "shutdown", label: "Shut down", icon: Power, confirm: "Your Mac will shut down. You'll need to turn it on by hand." },
]

export const padClass = "h-auto flex-col gap-6 rounded-20 py-14 text-caption-bold compact:py-8 [&_svg]:size-24"

const Pad = ({ action, big }: { action: Action; big?: boolean }) => {
  const remote = useRemote()
  const Icon = action.icon
  return (
    <Button variant="secondary" className={`${padClass} ${big ? "py-32 compact:py-20 [&_svg]:size-40" : ""}`} onClick={() => remote.send(action.cmd, true)}>
      <Icon />
      {action.label}
    </Button>
  )
}

const Grid = ({ actions, columns = 3, children }: { actions: Action[]; columns?: 3 | 4; children?: ReactNode }) => (
  <div className="flex flex-col gap-12">
    <div className={`grid gap-8 ${columns === 4 ? "grid-cols-4" : "grid-cols-3"}`}>{actions.map((a) => <Pad key={a.label} action={a} />)}</div>
    {children}
  </div>
)

const MediaPanel = () => {
  const { headerVolume } = useSettings()
  return <Grid actions={MEDIA}>{!headerVolume && <VolumeSlider />}</Grid>
}

const SlidesPanel = () => (
  <div className="flex flex-col gap-8">
    <div className="grid grid-cols-2 gap-8">
      <Pad big action={{ label: "Previous", icon: ArrowLeft, cmd: cmdKey("left") }} />
      <Pad big action={{ label: "Next", icon: ArrowRight, cmd: cmdKey("right") }} />
    </div>
    <Grid actions={SLIDES} />
    <p className="text-caption text-text-tertiary">In the iPhone app, the volume buttons can change slides too (Settings › Volume buttons).</p>
  </div>
)

const BrowserPanel = () => <Grid actions={BROWSER}><Grid actions={SCROLLING} columns={4} /></Grid>

export const REMOTES: Record<RemoteId, { label: string; view: ComponentType }> = {
  media: { label: "Media", view: MediaPanel },
  slides: { label: "Slides", view: SlidesPanel },
  browser: { label: "Browser", view: BrowserPanel },
}

export const Remotes = () => {
  const { remotes, remote } = useSettings()
  if (!remotes.length) return <p className="py-24 text-center text-compact text-text-tertiary">All remotes are hidden. Turn them back on in More › Customize.</p>
  const current = remotes.includes(remote) ? remote : remotes[0]
  const View = REMOTES[current].view
  return (
    <Tabs variant="segmented" value={current} onValueChange={(value) => updateSettings({ remote: value })} className="h-full">
      {remotes.length > 1 && (
        <TabsList className="w-full shrink-0">
          {remotes.map((id) => <TabsTab key={id} value={id} className="flex-1">{REMOTES[id].label}</TabsTab>)}
        </TabsList>
      )}
      <TabsPanel value={current} className="min-h-0 flex-1 overflow-y-auto pb-16"><View /></TabsPanel>
    </Tabs>
  )
}

export const AppsPanel = () => {
  const remote = useRemote()
  const recent = useRecent()
  const [query, setQuery] = useState("")
  useEffect(() => remote.send({ t: "apps" }), [remote.send])
  const matches = query ? remote.apps.installed.filter((a) => a.toLowerCase().includes(query.toLowerCase())).slice(0, 12) : []
  const open = (app: string) => recent.run({ kind: "app", id: app })

  return (
    <div className="flex flex-col gap-12">
      <Grid actions={APP_ACTIONS} />
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Open an app…" />
      {matches.map((app) => (
        <Button key={app} variant="ghost" className="justify-start" onClick={() => (open(app), setQuery(""))}>
          <AppIcon app={app} fallback={<AppWindow />} className="size-24" /> {app}
        </Button>
      ))}
      <p className="text-compact-bold text-text-secondary">Running</p>
      <div className="flex flex-col gap-4">
        {remote.apps.running.map((app) => (
          <div key={app} className="flex items-center gap-8">
            <Button variant="secondary" className="flex-1 justify-start" onClick={() => open(app)}>
              <AppIcon app={app} fallback={<Expand />} className="size-24" /> {app}
            </Button>
            <Button variant="ghost" size="icon-md" aria-label={`Quit ${app}`} onClick={() => (remote.send({ t: "quit", app }, true), setTimeout(() => remote.send({ t: "apps" }), 800))}>
              <X />
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}

export const PowerPanel = () => {
  const remote = useRemote()
  const send = (action: PowerAction) => remote.send({ t: "power", action }, true)
  const powerClass = "h-auto flex-col gap-6 rounded-20 py-20 text-caption-bold compact:py-12 [&_svg]:size-24"
  return (
    <div className="grid grid-cols-2 gap-8">
      {POWER.map(({ action, label, icon: Icon, confirm }) =>
        confirm ? (
          <AlertDialog key={action}>
            <AlertDialogTrigger render={<Button variant="secondary" className={powerClass} />}>
              <Icon /> {label}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{label}?</AlertDialogTitle>
                <AlertDialogDescription>{confirm}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => send(action)}>{label}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <Button key={action} variant="secondary" className={powerClass} onClick={() => send(action)}>
            <Icon /> {label}
          </Button>
        ),
      )}
    </div>
  )
}
