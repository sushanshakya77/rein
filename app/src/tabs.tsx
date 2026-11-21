import type { ComponentType } from "react"
import { ClipboardList, Keyboard as KeyboardIcon, MousePointer2, Power, Sparkles, SquareTerminal, Tv, Zap, type LucideIcon } from "lucide-react"
import type { TabId } from "@/lib/useSettings"
import { ActionsTab } from "./features/Actions"
import { Assistant } from "./features/Assistant"
import { Clipboard } from "./features/Clipboard"
import { Control } from "./features/Control"
import { Keyboard } from "./features/Keyboard"
import { PowerPanel, Remotes } from "./features/Panels"
import { Terminal } from "./features/Terminal"

// every destination that can sit in the tab bar; the ones not chosen there are listed under More
export const TABS: Record<TabId, { label: string; icon: LucideIcon; view: ComponentType }> = {
  control: { label: "Control", icon: MousePointer2, view: Control },
  remotes: { label: "Remotes", icon: Tv, view: Remotes },
  actions: { label: "Actions", icon: Zap, view: ActionsTab },
  assistant: { label: "Assistant", icon: Sparkles, view: Assistant },
  terminal: { label: "Terminal", icon: SquareTerminal, view: Terminal },
  keyboard: { label: "Keyboard", icon: KeyboardIcon, view: Keyboard },
  clipboard: { label: "Clipboard", icon: ClipboardList, view: Clipboard },
  power: { label: "Power", icon: Power, view: PowerPanel },
}

export const TAB_IDS = Object.keys(TABS) as TabId[]

// Control is always first and More always last, leaving room for three more on a phone-width bar
export const MAX_MIDDLE_TABS = 3
