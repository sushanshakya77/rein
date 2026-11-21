import { useState, type ReactNode } from "react"
import Markdown from "react-markdown"
import {
  Ban, Check, ChevronDown, CircleAlert, CircleX, ClipboardList, ClipboardPaste, Command, Folder, Globe, Keyboard, Layers, LayoutGrid,
  Monitor, MousePointerClick, MoveVertical, Music, Power, ScrollText, Volume2, X, Zap, type LucideIcon,
} from "lucide-react"
import type { Answer, AssistantItem } from "shared"
import { AppIcon } from "@/components/AppIcon"
import { EngineIcon } from "@/components/EngineIcon"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

type ToolItem = AssistantItem & { kind: "tool" }
type Input = Record<string, unknown>

const MEDIA_LABELS: Record<string, string> = {
  play: "Play or pause", next: "Next track", prev: "Previous track", volUp: "Turn the volume up", volDown: "Turn the volume down",
  mute: "Mute", brightUp: "Brighten the screen", brightDown: "Dim the screen",
}
const POWER_LABELS: Record<string, string> = { sleep: "Put the Mac to sleep", lock: "Lock the Mac", displayOff: "Turn the display off" }

const LABELS: Record<string, (input: Input) => string> = {
  screenshot: () => "Look at the screen",
  click: (i) => `${i.double ? "Double-click" : i.button === "right" ? "Right-click" : "Click"} on the screen`,
  scroll: (i) => `Scroll ${i.direction}`,
  type_text: (i) => `Type “${i.text}”`,
  press_keys: (i) => `Press ${i.combo}`,
  media: (i) => MEDIA_LABELS[String(i.key)] ?? `Press ${i.key}`,
  set_volume: (i) => `Set the volume to ${i.level}`,
  open: (i) => `Open ${i.target}`,
  quit_app: (i) => `Quit ${i.app}`,
  list_apps: (i) => (i.which === "installed" ? "Check installed apps" : "Check running apps"),
  clipboard_read: () => "Read the clipboard",
  clipboard_write: () => "Copy text to the clipboard",
  shortcuts_list: () => "Check your Shortcuts",
  run_shortcut: (i) => `Run the “${i.name}” shortcut`,
  buttons_list: () => "Check your buttons",
  button_save: (i) => `Make a “${i.label}” button`,
  button_run: (i) => `Press the “${i.label}” button`,
  power: (i) => POWER_LABELS[String(i.action)] ?? "Power",
  run_applescript: () => "Run an AppleScript",
}

const KIND_LABELS: Record<string, string> = { keys: "Presses", text: "Types", open: "Opens", shell: "Runs" }

type ToolStyle = { icon: LucideIcon; color: string; app?: string }

// a colored tile per tool; those that stand for a Mac app show that app's real icon instead
const TOOL_STYLES: Record<string, ToolStyle> = {
  screenshot: { icon: Monitor, color: "#8B5CF6", app: "Screenshot" },
  click: { icon: MousePointerClick, color: "#3B82F6" },
  scroll: { icon: MoveVertical, color: "#3B82F6" },
  type_text: { icon: Keyboard, color: "#14B8A6" },
  press_keys: { icon: Command, color: "#14B8A6" },
  media: { icon: Music, color: "#EC4899" },
  set_volume: { icon: Volume2, color: "#F59E0B" },
  open: { icon: Globe, color: "#22C55E" },
  quit_app: { icon: CircleX, color: "#EF4444" },
  list_apps: { icon: LayoutGrid, color: "#6366F1" },
  clipboard_read: { icon: ClipboardList, color: "#0EA5E9" },
  clipboard_write: { icon: ClipboardPaste, color: "#0EA5E9" },
  shortcuts_list: { icon: Layers, color: "#F43F5E", app: "Shortcuts" },
  run_shortcut: { icon: Layers, color: "#F43F5E", app: "Shortcuts" },
  buttons_list: { icon: Zap, color: "#FF5A1F" },
  button_save: { icon: Zap, color: "#FF5A1F" },
  button_run: { icon: Zap, color: "#FF5A1F" },
  power: { icon: Power, color: "#64748B" },
  run_applescript: { icon: ScrollText, color: "#A855F7", app: "Script Editor" },
}
const FOLDER_STYLE: ToolStyle = { icon: Folder, color: "#0EA5E9" }
const OTHER_STYLE: ToolStyle = { icon: Zap, color: "#64748B" }

const isUrl = (target: string) => /^[a-z][\w+.-]*:/i.test(target)
const isPath = (target: string) => /^[/~]/.test(target)
// "open" takes an app name, a URL or a path; only the first has an app icon
const appName = (target: unknown) => {
  const text = String(target ?? "")
  return text && !isUrl(text) && !isPath(text) ? text : null
}

const appFor = (item: ToolItem) => {
  if (item.name === "open") return appName(item.input.target)
  if (item.name === "quit_app") return appName(item.input.app)
  if (item.name === "button_save" && item.input.kind === "open") return appName(item.input.value)
  return TOOL_STYLES[item.name]?.app ?? null
}

const styleFor = (item: ToolItem) =>
  item.name === "open" && isPath(String(item.input.target)) ? FOLDER_STYLE : (TOOL_STYLES[item.name] ?? OTHER_STYLE)

const ToolIcon = ({ item }: { item: ToolItem }) => {
  const { icon: Icon, color } = styleFor(item)
  const tile = (
    <span className="inline-flex size-24 shrink-0 items-center justify-center rounded-8" style={{ background: color }}>
      <Icon className="size-14 text-[#fff]" />
    </span>
  )
  const app = appFor(item)
  return app ? <AppIcon app={app} fallback={tile} className="size-24" /> : tile
}

const label = (item: ToolItem) => LABELS[item.name]?.(item.input) ?? item.name

// what the user should see before approving: the exact text, script or button that would be used
const details = (item: ToolItem): ReactNode => {
  const { input } = item
  if (item.name === "button_save")
    return (
      <div className="flex items-center gap-10 rounded-12 bg-background-tertiary p-10">
        <span className="rounded-8 bg-background-inverse px-10 py-6 text-compact-bold text-text-inverse">{String(input.label)}</span>
        <span className="min-w-0 text-caption text-text-secondary">{KIND_LABELS[String(input.kind)]} <code className="font-mono break-all">{String(input.value)}</code></span>
      </div>
    )
  if (item.name === "run_applescript") return <pre className="overflow-x-auto rounded-12 bg-background-tertiary p-10 font-mono text-caption whitespace-pre-wrap">{String(input.script)}</pre>
  if (item.name === "type_text" || item.name === "clipboard_write") return <p className="rounded-12 bg-background-tertiary p-10 text-caption break-words">{String(input.text)}</p>
  return null
}

const STATUS_ICONS: Record<ToolItem["status"], ReactNode> = {
  waiting: null,
  running: <Spinner className="size-14" />,
  done: <Check className="size-14 text-text-tertiary" />,
  error: <CircleAlert className="size-14 text-text-negative" />,
  denied: <Ban className="size-14 text-text-tertiary" />,
}

const Approval = ({ item, onAnswer }: { item: ToolItem; onAnswer: (answer: Answer) => void }) => (
  <div className="flex flex-col gap-10 rounded-20 bg-background-secondary p-14 ring-1 ring-(--accent)/40">
    <div className="flex items-center gap-10">
      <ToolIcon item={item} />
      <p className="text-body-bold">{label(item)}?</p>
    </div>
    {details(item)}
    <div className="grid grid-cols-3 gap-8">
      <Button variant="outline" size="sm" onClick={() => onAnswer("deny")}><X /> Deny</Button>
      <Button size="sm" onClick={() => onAnswer("allow")}><Check /> Allow</Button>
      <Button variant="secondary" size="sm" onClick={() => onAnswer("always")}>Always</Button>
    </div>
  </div>
)

const ToolCard = ({ item }: { item: ToolItem }) => {
  const [open, setOpen] = useState(false)
  const extra = details(item)
  const expandable = Boolean(extra || item.output)
  return (
    <div className="flex flex-col gap-8">
      <button
        type="button"
        disabled={!expandable}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-8 self-start rounded-full bg-background-secondary py-4 pr-12 pl-4 text-left text-compact text-text-secondary active:opacity-70"
      >
        <ToolIcon item={item} />
        <span className={item.status === "denied" ? "line-through" : undefined}>{label(item)}</span>
        {STATUS_ICONS[item.status]}
        {expandable && <ChevronDown className={`size-14 transition-transform ${open ? "rotate-180" : ""}`} />}
      </button>
      {item.image && <img src={`data:image/jpeg;base64,${item.image}`} alt="The Mac's screen" className="max-h-160 self-start rounded-12 ring-1 ring-border-tertiary" />}
      {open && (
        <div className="flex flex-col gap-6 pl-8">
          {extra}
          {item.output && <p className="text-caption whitespace-pre-wrap break-words text-text-tertiary">{item.output}</p>}
        </div>
      )}
    </div>
  )
}

const MARKDOWN_CLASSES =
  "text-body break-words [&_a]:underline [&_code]:rounded-4 [&_code]:bg-background-tertiary [&_code]:px-4 [&_code]:font-mono [&_code]:text-compact [&_ol]:list-decimal [&_ol]:pl-20 [&_p+p]:mt-8 [&_pre]:my-8 [&_pre]:overflow-x-auto [&_pre]:rounded-12 [&_pre]:bg-background-tertiary [&_pre]:p-10 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-20"

export const Item = ({ item, onAnswer }: { item: AssistantItem; onAnswer: (tool: string, answer: Answer) => void }) => {
  if (item.kind === "user")
    return <p className="max-w-[85%] self-end rounded-20 rounded-br-4 bg-background-inverse px-14 py-10 text-body whitespace-pre-wrap break-words text-text-inverse">{item.text}</p>
  if (item.kind === "text")
    return (
      <div className="flex gap-10">
        {item.engine && <EngineIcon engine={item.engine} className="mt-2 size-24" />}
        <div className={`min-w-0 flex-1 ${MARKDOWN_CLASSES}`}>
          {/* no raw HTML: the reply can quote web pages or on-screen text */}
          <Markdown>{item.text}</Markdown>
        </div>
      </div>
    )
  if (item.kind === "error")
    return (
      <div className="flex items-start gap-8 rounded-16 bg-background-secondary p-12 text-compact text-text-negative">
        <CircleAlert className="mt-2 size-16 shrink-0" />
        <span className="break-words">{item.text}</span>
      </div>
    )
  if (item.status === "waiting") return <Approval item={item} onAnswer={(answer) => onAnswer(item.id, answer)} />
  return <ToolCard item={item} />
}
