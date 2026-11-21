import { useState, type ComponentType } from "react"
import { ChevronLeft, ChevronRight, CircleHelp, Settings2, SlidersHorizontal, Smartphone, type LucideIcon } from "lucide-react"
import { PORTS } from "shared"
import { renderSVG } from "uqr"
import { Button } from "@/components/ui/button"
import { useRemote } from "@/lib/remote"
import { useSettings } from "@/lib/useSettings"
import { TAB_IDS, TABS } from "@/tabs"
import { Customize } from "./Customize"
import { Help } from "./Help"
import { SettingsPage } from "./Settings"

const AnotherPhone = () => {
  const remote = useRemote()
  const url = `http://${remote.mac?.ip}:${PORTS.http}/setup#code=${remote.mac?.code}`
  return (
    <div className="flex flex-col items-center gap-16 pb-16 text-center">
      <div className="w-full max-w-240 rounded-24 bg-[#fff] p-12" dangerouslySetInnerHTML={{ __html: renderSVG(url, { border: 1 }) }} />
      <p className="text-body">Scan this with the other phone's camera.</p>
      <p className="text-compact text-text-tertiary">
        It walks that phone through the one-time setup and pairs it with {remote.host}. The same code is in Rein's menu on your Mac, under Connect a phone…
      </p>
    </div>
  )
}

type Page = { title: string; icon: LucideIcon; view: ComponentType }

const PAGES: Record<string, Page> = {
  customize: { title: "Customize", icon: SlidersHorizontal, view: Customize },
  settings: { title: "Settings", icon: Settings2, view: SettingsPage },
  help: { title: "Gestures & help", icon: CircleHelp, view: Help },
  phone: { title: "Connect another phone", icon: Smartphone, view: AnotherPhone },
}

export const More = () => {
  const { tabs } = useSettings()
  const [open, setOpen] = useState<string | null>(null)
  // tabs taken out of the bar stay one tap away here
  const hidden = TAB_IDS.filter((id) => id !== "control" && !tabs.includes(id))
  const pages: Record<string, Page> = {
    ...Object.fromEntries(hidden.map((id) => [id, { title: TABS[id].label, icon: TABS[id].icon, view: TABS[id].view }])),
    ...PAGES,
  }
  const page = open && pages[open]

  if (page) {
    const View = page.view
    return (
      <div className="flex h-full flex-col gap-8">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" className="-ml-8 px-8" onClick={() => setOpen(null)}><ChevronLeft /> More</Button>
          <h2 className="truncate text-body-bold">{page.title}</h2>
        </div>
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-0 overflow-y-auto"><View /></div>
        </div>
      </div>
    )
  }

  const Group = ({ title, ids }: { title: string; ids: string[] }) => (
    <section className="flex flex-col gap-6">
      <p className="text-compact-bold text-text-secondary">{title}</p>
      <div className="flex flex-col divide-y divide-border-tertiary overflow-hidden rounded-20 bg-background-secondary">
        {ids.map((id) => {
          const { title: label, icon: Icon } = pages[id]
          return (
            <button key={id} type="button" className="flex items-center gap-12 px-16 py-14 text-left text-body-bold active:bg-background-tertiary compact:py-10" onClick={() => setOpen(id)}>
              <Icon className="size-20 text-text-secondary" />
              <span className="flex-1">{label}</span>
              <ChevronRight className="size-16 text-text-tertiary" />
            </button>
          )
        })}
      </div>
    </section>
  )

  return (
    <div className="flex flex-col gap-20 pb-16">
      {hidden.length > 0 && <Group title="Tools" ids={hidden} />}
      <Group title="Rein" ids={Object.keys(PAGES)} />
    </div>
  )
}
