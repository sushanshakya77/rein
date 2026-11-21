import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { platform } from "@/lib/platform"
import { updateSettings, useSettings, type Settings as SettingsType } from "@/lib/useSettings"

export const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-16 py-12">
    <div className="flex shrink-0 flex-col">
      <span className="text-body-bold">{label}</span>
      {hint && <span className="max-w-200 text-caption text-text-tertiary">{hint}</span>}
    </div>
    {children}
  </div>
)

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col">
    <p className="text-compact-bold text-text-secondary">{title}</p>
    <div className="flex flex-col divide-y divide-border-tertiary">{children}</div>
  </section>
)

type NumberField = "pointerSpeed" | "scrollSpeed" | "gyroSpeed" | "terminalFontSize"

const NumberSlider = ({ field, min, max, step = 0.1 }: { field: NumberField; min: number; max: number; step?: number }) => {
  const settings = useSettings()
  return <Slider className="max-w-160" min={min} max={max} step={step} value={settings[field]} onValueChange={(v) => updateSettings({ [field]: v as number })} />
}

type ChoiceField = "theme" | "volumeButtons" | "launchTab" | "density"

export const Choice = <K extends ChoiceField>({ field, options }: { field: K; options: [SettingsType[K], string][] }) => {
  const settings = useSettings()
  return (
    <ToggleGroup value={[settings[field]]} onValueChange={(v) => v[0] && updateSettings({ [field]: v[0] } as Partial<SettingsType>)}>
      {options.map(([value, label]) => <ToggleGroupItem key={value} value={value}>{label}</ToggleGroupItem>)}
    </ToggleGroup>
  )
}

export const SettingsPage = () => {
  const settings = useSettings()

  return (
    <div className="flex flex-col gap-24 pb-16">
      <Section title="Pointer">
        <Row label="Pointer speed"><NumberSlider field="pointerSpeed" min={0.4} max={3} /></Row>
        <Row label="Scroll speed"><NumberSlider field="scrollSpeed" min={0.3} max={3} /></Row>
        <Row label="Natural scrolling" hint="Content follows your fingers">
          <Switch checked={settings.naturalScroll} onCheckedChange={(v) => updateSettings({ naturalScroll: v })} />
        </Row>
        <Row label="Gyro speed"><NumberSlider field="gyroSpeed" min={0.3} max={3} /></Row>
      </Section>
      <Section title="Typing">
        <Row label="Keyboard buffer" hint="Send on Return; better for CJK, predictions and dictation">
          <Switch checked={settings.keyboardBuffer} onCheckedChange={(v) => updateSettings({ keyboardBuffer: v })} />
        </Row>
        <Row label="Terminal text size"><NumberSlider field="terminalFontSize" min={9} max={18} step={1} /></Row>
      </Section>
      <Section title="Phone">
        <Row label="Appearance">
          <Choice field="theme" options={[["system", "Auto"], ["light", "Light"], ["dark", "Dark"]]} />
        </Row>
        <Row label="Haptics">
          <Switch checked={settings.haptics} onCheckedChange={(v) => updateSettings({ haptics: v })} />
        </Row>
        {platform.onVolumeButton && (
          <Row label="Volume buttons" hint="What the iPhone's side buttons do">
            <Choice field="volumeButtons" options={[["volume", "Volume"], ["slides", "Slides"], ["off", "Off"]]} />
          </Row>
        )}
        <Row label="Tips" hint="Show the one-time hints again">
          <Button variant="secondary" size="sm" disabled={!settings.tipsSeen.length} onClick={() => updateSettings({ tipsSeen: [] })}>Reset tips</Button>
        </Row>
      </Section>
    </div>
  )
}
