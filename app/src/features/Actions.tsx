import { useEffect, useRef, useState } from "react"
import {
  AppWindow, Bell, Bookmark, Calendar, Camera, Clock, Code, Coffee, Command, Download, ExternalLink, FileText, Folder, Gamepad2, GitBranch,
  Globe, Heart, Lightbulb, Lock, Mail, MessageSquare, Mic, Moon, Music, Play, Plus, Rocket, SquareTerminal, Star, Sun, Trash2, Type,
  Video, Zap, type LucideIcon,
} from "lucide-react"
import type { ButtonAction, CustomButton, Modifier } from "shared"
import { AppIcon } from "@/components/AppIcon"
import { SortableList } from "@/components/SortableList"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useRecent } from "@/lib/useRecent"
import { useRemote } from "@/lib/remote"
import { updateSettings, useSettings, type RecentItem } from "@/lib/useSettings"
import { useTip } from "@/lib/useTip"
import { MODIFIERS } from "./Keyboard"
import { AppsPanel, padClass } from "./Panels"

const LONG_MS = 500

type Kind = ButtonAction["kind"]

const KINDS: { kind: Kind; label: string; icon: LucideIcon }[] = [
  { kind: "keys", label: "Keys", icon: Command },
  { kind: "text", label: "Text", icon: Type },
  { kind: "open", label: "Open", icon: ExternalLink },
  { kind: "shell", label: "Shell", icon: SquareTerminal },
]

const ICONS: Record<string, LucideIcon> = {
  zap: Zap, star: Star, heart: Heart, rocket: Rocket, play: Play, music: Music, video: Video, camera: Camera,
  mic: Mic, mail: Mail, message: MessageSquare, globe: Globe, folder: Folder, file: FileText, code: Code, git: GitBranch,
  terminal: SquareTerminal, coffee: Coffee, moon: Moon, sun: Sun, lock: Lock, bell: Bell, bookmark: Bookmark, calendar: Calendar,
  clock: Clock, download: Download, gamepad: Gamepad2, idea: Lightbulb,
}

// tile tints; yea-ui clears Tailwind's palette, so these are plain values
const COLORS: Record<string, string> = {
  orange: "#FF5A1F", amber: "#F5A524", green: "#22C55E", teal: "#14B8A6", blue: "#3B82F6", purple: "#A855F7", pink: "#EC4899",
}

const buttonIcon = (button: CustomButton) => (button.icon && ICONS[button.icon]) || KINDS.find((k) => k.kind === button.action.kind)!.icon

// the names the Mac helper knows, matched without regard to case, plus a few common aliases
const NAMED_KEYS = [
  "return", "tab", "space", "delete", "escape", "forwardDelete", "home", "end", "pageUp", "pageDown", "left", "right", "up", "down",
  ...Array.from({ length: 12 }, (_, i) => `f${i + 1}`),
]
const ALIASES: Record<string, string> = { enter: "return", esc: "escape", backspace: "delete" }

const keyName = (input: string) => {
  const key = input.trim()
  if (key.length === 1) return key
  const lower = ALIASES[key.toLowerCase()] ?? key.toLowerCase()
  return NAMED_KEYS.find((name) => name.toLowerCase() === lower) ?? null
}

type Draft = { label: string; kind: Kind; key: string; mods: Modifier[]; text: string; target: string; command: string; icon?: string; color?: string }

const toDraft = ({ label, icon, color, action }: CustomButton): Draft => ({ label, icon, color, key: "", mods: [], text: "", target: "", command: "", ...action })

const toAction = (d: Draft): ButtonAction | null => {
  if (d.kind === "keys") {
    const key = keyName(d.key)
    return key ? { kind: "keys", key, mods: d.mods } : null
  }
  if (d.kind === "text") return d.text ? { kind: "text", text: d.text } : null
  if (d.kind === "open") return d.target.trim() ? { kind: "open", target: d.target.trim() } : null
  return d.command.trim() ? { kind: "shell", command: d.command } : null
}

const FIELD_HINT: Record<Kind, string> = {
  keys: "A letter, number or symbol, or: return, tab, space, delete, escape, arrows (up, down…), home, end, pageUp, pageDown, f1–f12.",
  text: "Typed on the Mac wherever the cursor is. Add a new line to press Return.",
  open: "A link (https://…, obsidian://…), a file or folder (~/Downloads), or an app name (Safari).",
  shell: "Runs in your login shell in your home folder; output shows when it's done. Stopped after a minute.",
}

const Editor = ({ button, onDone }: { button: CustomButton; onDone: () => void }) => {
  const remote = useRemote()
  const [draft, setDraft] = useState(() => toDraft(button))
  const exists = remote.buttons.some((b) => b.id === button.id)
  const action = toAction(draft)
  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))

  const save = () => {
    if (!action || !draft.label.trim()) return
    remote.send({ t: "saveButton", button: { id: button.id, label: draft.label.trim(), action, icon: draft.icon, color: draft.color } }, true)
    onDone()
  }
  const remove = () => {
    remote.send({ t: "deleteButton", id: button.id }, true)
    onDone()
  }

  return (
    <form className="flex flex-col gap-16 px-24 pb-16" onSubmit={(e) => (e.preventDefault(), save())}>
      <Input value={draft.label} onChange={(e) => update({ label: e.target.value })} placeholder="Button name" />
      <ToggleGroup className="w-full" value={[draft.kind]} onValueChange={(v) => v[0] && update({ kind: v[0] as Kind })}>
        {KINDS.map(({ kind, label }) => <ToggleGroupItem key={kind} value={kind} className="flex-1">{label}</ToggleGroupItem>)}
      </ToggleGroup>

      {draft.kind === "keys" && (
        <div className="flex gap-6">
          {MODIFIERS.map(([mod, symbol]) => (
            <Toggle
              key={mod}
              variant="outline"
              className="rounded-16 px-0 text-feature-bold"
              pressed={draft.mods.includes(mod)}
              onPressedChange={(on) => update({ mods: on ? [...draft.mods, mod] : draft.mods.filter((m) => m !== mod) })}
            >
              {symbol}
            </Toggle>
          ))}
          <Input className="flex-1" value={draft.key} onChange={(e) => update({ key: e.target.value })} placeholder="Key" autoCapitalize="off" autoCorrect="off" />
        </div>
      )}
      {draft.kind === "text" && <Textarea value={draft.text} onChange={(e) => update({ text: e.target.value })} placeholder="Text to type" />}
      {draft.kind === "open" && (
        <Input value={draft.target} onChange={(e) => update({ target: e.target.value })} placeholder="Link, file or app" autoCapitalize="off" autoCorrect="off" />
      )}
      {draft.kind === "shell" && (
        <Textarea
          value={draft.command}
          onChange={(e) => update({ command: e.target.value })}
          placeholder="e.g. open -a Xcode && caffeinate -u -t 1"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="font-mono"
        />
      )}
      <p className="-mt-8 text-caption text-text-tertiary">{FIELD_HINT[draft.kind]}</p>

      <div className="flex flex-col gap-8">
        <p className="text-compact-bold text-text-secondary">Icon</p>
        <div className="grid grid-cols-7 gap-4">
          {Object.entries(ICONS).map(([name, Icon]) => (
            <Toggle key={name} size="sm" className="rounded-12 px-0" aria-label={name} pressed={draft.icon === name} onPressedChange={(on) => update({ icon: on ? name : undefined })}>
              <Icon className="size-18" />
            </Toggle>
          ))}
        </div>
        <p className="text-compact-bold text-text-secondary">Color</p>
        <div className="flex gap-8">
          {Object.entries(COLORS).map(([name, hex]) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              aria-pressed={draft.color === name}
              className={`size-28 rounded-full ring-offset-2 ring-offset-background-primary ${draft.color === name ? "ring-2 ring-text-primary" : ""}`}
              style={{ backgroundColor: hex }}
              onClick={() => update({ color: draft.color === name ? undefined : name })}
            />
          ))}
        </div>
      </div>

      <div className="flex gap-8">
        {exists && <Button type="button" variant="negative" size="icon-md" aria-label="Delete button" onClick={remove}><Trash2 /></Button>}
        <Button type="submit" className="flex-1" disabled={!action || !draft.label.trim()}>Save</Button>
      </div>
    </form>
  )
}

// a tap runs the button, holding it opens the editor
const Tile = ({ button, onEdit }: { button: CustomButton; onEdit: () => void }) => {
  const recent = useRecent()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const held = useRef(false)
  const Icon = buttonIcon(button)
  const color = button.color && COLORS[button.color]
  const cancel = () => clearTimeout(timer.current)

  return (
    <Button
      variant="secondary"
      className={`${padClass} px-8 text-center whitespace-normal [-webkit-touch-callout:none]`}
      style={color ? { backgroundColor: `${color}26`, color } : undefined}
      onPointerDown={() => {
        held.current = false
        timer.current = setTimeout(() => {
          held.current = true
          onEdit()
        }, LONG_MS)
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => !held.current && recent.run({ kind: "button", id: button.id })}
    >
      <Icon />
      <span className="line-clamp-2 text-text-primary">{button.label}</span>
    </Button>
  )
}

const newButton = (): CustomButton => ({ id: crypto.randomUUID(), label: "", action: { kind: "keys", key: "", mods: ["cmd"] } })

// reordering is a list rather than the grid: drag gestures here work along one axis
const Arrange = ({ onDone }: { onDone: () => void }) => {
  const remote = useRemote()
  const [ids, setIds] = useState(() => remote.buttons.map((b) => b.id))
  const byId = new Map(remote.buttons.map((b) => [b.id, b]))
  const done = () => {
    remote.send({ t: "reorderButtons", ids }, true)
    onDone()
  }
  return (
    <div className="flex flex-col gap-12">
      <SortableList
        items={ids.filter((id) => byId.has(id))}
        onReorder={setIds}
        render={(id) => {
          const button = byId.get(id)!
          const Icon = buttonIcon(button)
          return (
            <>
              <Icon className="size-20 shrink-0" style={button.color ? { color: COLORS[button.color] } : undefined} />
              <span className="truncate text-body-bold">{button.label}</span>
            </>
          )
        }}
      />
      <Button onClick={done}>Done</Button>
    </div>
  )
}

const ButtonsPanel = () => {
  const remote = useRemote()
  const tip = useTip("hold-to-edit")
  const [editing, setEditing] = useState<CustomButton | null>(null)
  const [arranging, setArranging] = useState(false)

  if (arranging) return <Arrange onDone={() => setArranging(false)} />

  return (
    <div className="flex flex-col gap-12">
      <div className="grid grid-cols-3 gap-8">
        {remote.buttons.map((button) => (
          <Tile
            key={button.id}
            button={button}
            onEdit={() => {
              tip.dismiss()
              setEditing(button)
            }}
          />
        ))}
        <Button variant="outline" className={`${padClass} min-h-80 text-text-secondary`} onClick={() => setEditing(newButton())}>
          <Plus /> New button
        </Button>
      </div>
      <div className="flex items-center justify-between gap-8">
        <p className="text-caption text-text-tertiary">
          {!remote.buttons.length
            ? "Make a button for a key combo, text you type often, a link or app, or a shell command."
            : tip.show
              ? "Hold a button to edit it."
              : ""}
        </p>
        {remote.buttons.length > 1 && <Button variant="ghost" size="sm" onClick={() => setArranging(true)}>Arrange</Button>}
      </div>

      <Drawer open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{editing && remote.buttons.some((b) => b.id === editing.id) ? "Edit button" : "New button"}</DrawerTitle>
          </DrawerHeader>
          {editing && <Editor key={editing.id} button={editing} onDone={() => setEditing(null)} />}
        </DrawerContent>
      </Drawer>
    </div>
  )
}

const ShortcutsPanel = () => {
  const remote = useRemote()
  const recent = useRecent()
  useEffect(() => remote.send({ t: "shortcuts" }), [remote.send])

  if (!remote.shortcuts) return <Spinner className="mx-auto size-20" />
  if (!remote.shortcuts.length) return <p className="text-caption text-text-tertiary">No shortcuts on this Mac yet. Make some in the Shortcuts app.</p>
  return (
    <div className="flex flex-col gap-4">
      {remote.shortcuts.map((name) => (
        <Button key={name} variant="secondary" className="justify-start" onClick={() => recent.run({ kind: "shortcut", id: name })}>
          <Zap /> <span className="truncate">{name}</span>
        </Button>
      ))}
    </div>
  )
}

const RecentRow = () => {
  const remote = useRemote()
  const recent = useRecent()
  const label = (item: RecentItem) => (item.kind === "button" ? remote.buttons.find((b) => b.id === item.id)?.label : item.id)
  const items = recent.recent.filter((item) => label(item))
  if (!items.length) return null
  return (
    <div className="flex shrink-0 flex-col gap-6">
      <p className="text-caption-bold text-text-tertiary">Recent</p>
      <div className="-mx-16 flex gap-6 overflow-x-auto px-16 [scrollbar-width:none]">
        {items.map((item) => {
          const button = item.kind === "button" ? remote.buttons.find((b) => b.id === item.id) : null
          const Icon = button ? buttonIcon(button) : item.kind === "shortcut" ? Zap : AppWindow
          return (
            <Button key={`${item.kind}:${item.id}`} variant="secondary" size="sm" className="max-w-160 shrink-0" onClick={() => recent.run(item)}>
              {item.kind === "app" ? <AppIcon app={item.id} fallback={<Icon />} className="size-20" /> : <Icon />} <span className="truncate">{label(item)}</span>
            </Button>
          )
        })}
      </div>
    </div>
  )
}

const VIEWS = { buttons: "Buttons", shortcuts: "Shortcuts", apps: "Apps" } as const

export const ActionsTab = () => {
  const { actionsView } = useSettings()
  return (
    <div className="flex h-full flex-col gap-12">
      <RecentRow />
      <Tabs variant="segmented" value={actionsView} onValueChange={(view) => updateSettings({ actionsView: view })}>
        <TabsList className="w-full shrink-0">
          {Object.entries(VIEWS).map(([id, label]) => <TabsTab key={id} value={id} className="flex-1">{label}</TabsTab>)}
        </TabsList>
      </Tabs>
      <div className="min-h-0 flex-1 overflow-y-auto pb-16">
        {actionsView === "buttons" && <ButtonsPanel />}
        {actionsView === "shortcuts" && <ShortcutsPanel />}
        {actionsView === "apps" && <AppsPanel />}
      </div>
    </div>
  )
}

// shell commands and Shortcuts report back here even if the tab has been left meanwhile
export const useActionResults = () => {
  const { subscribe } = useRemote()
  const toast = useToast()
  useEffect(
    () =>
      subscribe((msg) => {
        if (msg.t !== "actionResult") return
        toast.add({ title: msg.ok ? msg.label : `${msg.label} failed`, description: msg.output || (msg.ok ? "Done" : undefined) })
      }),
    [subscribe, toast],
  )
}
