import type { ReactNode } from "react"
import { Ellipsis, Minus, MousePointer2, Plus, RotateCcw } from "lucide-react"
import { SortableList } from "@/components/SortableList"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { ACCENTS } from "@/lib/accents"
import { LAYOUT_DEFAULTS, updateSettings, useSettings, type RemoteId, type Settings } from "@/lib/useSettings"
import { MAX_MIDDLE_TABS, TAB_IDS, TABS } from "@/tabs"
import { ACCESSORY_KEYS } from "./Keyboard"
import { REMOTES } from "./Panels"
import { Choice, Row, Section } from "./Settings"

// what's chosen is a draggable list, what isn't sits below as chips to add back
const PickList = <T extends string>({ chosen, all, label, onChange, max }: { chosen: T[]; all: T[]; label: (id: T) => ReactNode; onChange: (ids: T[]) => void; max?: number }) => {
  const rest = all.filter((id) => !chosen.includes(id))
  const full = max !== undefined && chosen.length >= max
  return (
    <div className="flex flex-col gap-8 py-8">
      <SortableList
        items={chosen}
        onReorder={onChange}
        render={(id) => (
          <>
            <Button variant="ghost" size="icon" className="-ml-8 shrink-0" aria-label="Remove" onClick={() => onChange(chosen.filter((c) => c !== id))}>
              <Minus />
            </Button>
            <span className="flex min-w-0 items-center gap-8 truncate text-body-bold [&_svg]:size-18">{label(id)}</span>
          </>
        )}
      />
      {rest.length > 0 && (
        <div className="flex flex-wrap gap-6">
          {rest.map((id) => (
            <Button key={id} variant="outline" size="sm" className="[&_svg]:size-16" disabled={full} onClick={() => onChange([...chosen, id])}>
              <Plus /> {label(id)}
            </Button>
          ))}
        </div>
      )}
      {full && <p className="text-caption text-text-tertiary">The bar is full; remove one to add another.</p>}
    </div>
  )
}

const FixedRow = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-10 rounded-16 px-12 py-10 text-compact text-text-tertiary [&_svg]:size-18">{children}</div>
)

const Toggle = ({ field, label, hint }: { field: keyof Settings; label: string; hint?: string }) => {
  const settings = useSettings()
  return (
    <Row label={label} hint={hint}>
      <Switch checked={settings[field] as boolean} onCheckedChange={(v) => updateSettings({ [field]: v })} />
    </Row>
  )
}

export const Customize = () => {
  const settings = useSettings()
  const tabLabel = (id: (typeof TAB_IDS)[number]) => {
    const Icon = TABS[id].icon
    return <><Icon /> {TABS[id].label}</>
  }

  return (
    <div className="flex flex-col gap-24 pb-16">
      <Section title="Tab bar">
        <div className="flex flex-col py-4">
          <FixedRow><MousePointer2 /> Control is always first</FixedRow>
          <PickList chosen={settings.tabs} all={TAB_IDS.filter((id) => id !== "control")} label={tabLabel} max={MAX_MIDDLE_TABS} onChange={(tabs) => updateSettings({ tabs })} />
          <FixedRow><Ellipsis /> More is always last and holds everything else</FixedRow>
        </div>
        <Row label="Open Rein on">
          <Choice field="launchTab" options={[["last", "Last used"], ["control", "Control"]]} />
        </Row>
      </Section>

      <Section title="Remotes">
        <PickList chosen={settings.remotes} all={Object.keys(REMOTES) as RemoteId[]} label={(id) => REMOTES[id].label} onChange={(remotes) => updateSettings({ remotes })} />
      </Section>

      <Section title="Control">
        <Toggle field="clickButtons" label="Left & Right buttons" />
        <Toggle field="gyroButton" label="Gyro button" />
        <Toggle field="trackpadHints" label="Trackpad hints" />
        <div className="flex flex-col py-8">
          <span className="text-body-bold">Keys above the keyboard</span>
          <PickList
            chosen={settings.accessoryKeys}
            all={Object.keys(ACCESSORY_KEYS)}
            label={(id) => <>{ACCESSORY_KEYS[id].label} <span className="text-caption text-text-tertiary">{ACCESSORY_KEYS[id].name}</span></>}
            onChange={(accessoryKeys) => updateSettings({ accessoryKeys })}
          />
        </div>
      </Section>

      <Section title="Look & feel">
        <Row label="Accent">
          <div className="flex gap-6">
            {Object.entries(ACCENTS).map(([name, { label, hex }]) => (
              <button
                key={name}
                type="button"
                aria-label={label}
                aria-pressed={settings.accent === name}
                className={`size-28 rounded-full ring-offset-2 ring-offset-background-primary ${settings.accent === name ? "ring-2 ring-text-primary" : ""}`}
                style={{ background: hex || "linear-gradient(135deg, #141414 50%, #F5F5F2 50%)" }}
                onClick={() => updateSettings({ accent: name })}
              />
            ))}
          </div>
        </Row>
        <Row label="Density">
          <Choice field="density" options={[["comfortable", "Roomy"], ["compact", "Compact"]]} />
        </Row>
        <Toggle field="leftHanded" label="Left-handed" hint="Puts the controls you reach for on the left" />
        <Toggle field="headerVolume" label="Volume in the header" hint="Otherwise it's in Remotes › Media" />
      </Section>

      <Button variant="secondary" onClick={() => updateSettings(LAYOUT_DEFAULTS)}><RotateCcw /> Reset layout</Button>
    </div>
  )
}
