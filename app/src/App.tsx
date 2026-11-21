import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { Ellipsis, ShieldAlert, WifiOff } from "lucide-react"
import { ReinMark } from "@/components/Logo"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerClose, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs"
import { applyAccent } from "@/lib/accents"
import { platform } from "@/lib/platform"
import { useRemote, type Status } from "@/lib/remote"
import { getSettings, updateSettings, useSettings, type TabId } from "@/lib/useSettings"
import { useActionResults } from "./features/Actions"
import { Connect } from "./features/Connect"
import { InstallTip } from "./features/InstallTip"
import { More } from "./features/More"
import { useVolumeButtons, VolumeRocker } from "./features/Volume"
import { TABS } from "./tabs"

type Destination = TabId | "more"

const STATUS_TEXT: Partial<Record<Status, string>> = { connected: "Connected", connecting: "Connecting…", reconnecting: "Reconnecting…" }

const useTheme = () => {
  const { theme, accent, density } = useSettings()
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches)
      document.documentElement.classList.toggle("dark", dark)
      platform.setDark?.(dark)
    }
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [theme])
  useEffect(() => applyAccent(accent), [accent])
  useEffect(() => {
    document.documentElement.dataset.density = density
  }, [density])
}

const AccessibilityNote = () => (
  <div className="flex items-center gap-10 rounded-16 bg-background-tertiary p-12 text-compact">
    <ShieldAlert className="size-20 shrink-0 text-text-warning" />
    <span>Your Mac needs to allow Rein to control it. On the Mac, click Rein in the menu bar → Fix….</span>
  </div>
)

const Header = () => {
  const remote = useRemote()
  const { headerVolume } = useSettings()
  const connected = remote.status === "connected"
  return (
    <header className="flex items-center justify-between gap-8">
      <Drawer>
        <DrawerTrigger render={<button type="button" className="flex min-w-0 items-center gap-10 text-left active:opacity-70" aria-label="Connection details" />}>
          <div className="relative shrink-0">
            <ReinMark className="size-32" />
            <motion.span
              animate={{ scale: connected ? 1 : [1, 1.4, 1] }}
              transition={{ repeat: connected ? 0 : Infinity, duration: 1.2 }}
              className={`absolute -right-2 -bottom-2 size-12 rounded-full ring-2 ring-background-primary ${connected ? "bg-green-50" : "bg-yellow-50"}`}
            />
          </div>
          <div className="min-w-0">
            <p className="text-caption text-text-tertiary">{STATUS_TEXT[remote.status]}</p>
            <p className="truncate text-body-bold">{remote.host}</p>
          </div>
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{remote.host}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-16 px-24 pb-16">
            <p className="text-center text-compact text-text-secondary">{STATUS_TEXT[remote.status]} · {remote.mac?.ip}</p>
            {!remote.accessibility && <AccessibilityNote />}
            <p className="text-caption text-text-tertiary">To pair another phone, open More › Connect another phone.</p>
            <DrawerClose render={<Button variant="negative" onClick={remote.forget} />}>Forget this Mac</DrawerClose>
          </div>
        </DrawerContent>
      </Drawer>
      {headerVolume && <VolumeRocker />}
    </header>
  )
}

const Remote = () => {
  const remote = useRemote()
  const { tabs } = useSettings()
  const [tab, setTab] = useState<Destination>(() => {
    const { launchTab, lastTab } = getSettings()
    return launchTab === "last" ? lastTab : launchTab
  })
  const visible: Destination[] = ["control", ...tabs, "more"]
  const active = visible.includes(tab) ? tab : "control"
  const View = active === "more" ? More : TABS[active].view
  const needsYou = remote.chats.some((chat) => chat.status === "needsYou")
  useVolumeButtons()
  useActionResults()

  const select = (next: Destination) => {
    setTab(next)
    updateSettings({ lastTab: next })
  }

  return (
    <main className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-12 px-16 pt-[calc(env(safe-area-inset-top)+12px)] pb-12">
        <Header />
        {!remote.accessibility && <AccessibilityNote />}
        <InstallTip />
        <section className="relative min-h-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 overflow-y-auto"
            >
              <View />
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
      {/* edge-to-edge bar on the screen's bottom edge; the home-indicator space is padding inside the bar,
          so it never floats above an empty strip whether or not iOS already reserves that area */}
      <nav className="border-t border-border-tertiary bg-background-primary px-8 pt-6 pb-[max(8px,env(safe-area-inset-bottom))]">
        <Tabs variant="segmented" value={active} onValueChange={(next) => select(next as Destination)}>
          <TabsList className="h-auto w-full rounded-none bg-transparent p-0 [&>[data-slot=tabs-indicator]]:top-0 [&>[data-slot=tabs-indicator]]:h-48 [&>[data-slot=tabs-indicator]]:bg-(--accent)/10 [&>[data-slot=tabs-indicator]]:shadow-none compact:[&>[data-slot=tabs-indicator]]:h-40">
            {visible.map((id) => {
              const { label, icon: Icon } = id === "more" ? { label: "More", icon: Ellipsis } : TABS[id]
              return (
                <TabsTab key={id} value={id} className="relative h-48 flex-1 flex-col gap-2 text-caption-bold data-active:text-(--accent) compact:h-40">
                  <Icon className="size-20" />
                  {label}
                  {id === "assistant" && needsYou && <span className="absolute top-6 left-[calc(50%+8px)] size-8 rounded-full bg-(--accent)" aria-label="Needs you" />}
                </TabsTab>
              )
            })}
          </TabsList>
        </Tabs>
      </nav>
    </main>
  )
}

const Unreachable = () => {
  const remote = useRemote()
  return (
    <main className="mx-auto flex h-full max-w-420 flex-col justify-center gap-24 p-24">
      <div className="flex flex-col items-center gap-12 text-center">
        <WifiOff className="size-40 text-text-tertiary" />
        <h1 className="text-feature-bold">Can't reach {remote.host}</h1>
        <p className="text-body text-text-secondary">Rein keeps trying in the background. Check that:</p>
      </div>
      <ul className="flex flex-col gap-8 rounded-20 bg-background-secondary p-16 text-compact">
        <li>• Rein is running on the Mac; its dial icon is in the menu bar</li>
        <li>• this phone and the Mac are on the same Wi-Fi</li>
        <li>• the Mac is awake</li>
      </ul>
      <div className="flex flex-col gap-8">
        <Button size="lg" onClick={remote.retry}>Try again now</Button>
        <Button variant="ghost" onClick={remote.forget}>Use a different Mac</Button>
      </div>
    </main>
  )
}

const SIGNED_OUT: Status[] = ["rejected", "locked", "codeChanged"]

export const App = () => {
  const remote = useRemote()
  useTheme()
  useEffect(() => platform.keepAwake(), [])
  if (!remote.mac || SIGNED_OUT.includes(remote.status)) return <Connect />
  if (remote.status === "unreachable") return <Unreachable />
  return <Remote />
}
