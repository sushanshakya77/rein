import { useSyncExternalStore } from "react"
import type { Engine } from "shared"

export type TabId = "control" | "remotes" | "actions" | "assistant" | "terminal" | "keyboard" | "clipboard" | "power"
export type RemoteId = "media" | "slides" | "browser"
export type RecentItem = { kind: "button" | "shortcut" | "app"; id: string }

export type Settings = {
  theme: "system" | "light" | "dark"
  pointerSpeed: number
  scrollSpeed: number
  naturalScroll: boolean
  keyboardBuffer: boolean
  gyroSpeed: number
  volumeButtons: "volume" | "slides" | "off"
  haptics: boolean
  terminalFontSize: number
  // layout: tabs shown in the bar after Control, in order; the rest live under More
  tabs: TabId[]
  launchTab: TabId | "last"
  lastTab: TabId | "more"
  controlMode: "trackpad" | "screen"
  remotes: RemoteId[]
  remote: RemoteId
  actionsView: "buttons" | "shortcuts" | "apps"
  accessoryKeys: string[]
  clickButtons: boolean
  gyroButton: boolean
  trackpadHints: boolean
  headerVolume: boolean
  accent: string
  density: "comfortable" | "compact"
  leftHanded: boolean
  recent: RecentItem[]
  tipsSeen: string[]
  // null picks on-device when the Mac has it, otherwise the first provider with a key
  assistantEngine: Engine | null
}

const KEY = "rm.settings"

export const LAYOUT_DEFAULTS = {
  tabs: ["remotes", "actions", "assistant"] as TabId[],
  launchTab: "last" as const,
  remotes: ["media", "slides", "browser"] as RemoteId[],
  accessoryKeys: ["cmd", "alt", "ctrl", "shift", "escape", "tab", "left", "up", "down", "right"],
  clickButtons: true,
  gyroButton: true,
  trackpadHints: true,
  headerVolume: true,
  accent: "neutral",
  density: "comfortable" as const,
  leftHanded: false,
}

const DEFAULTS: Settings = {
  theme: "system",
  pointerSpeed: 1.4,
  scrollSpeed: 1,
  naturalScroll: true,
  keyboardBuffer: false,
  gyroSpeed: 1,
  volumeButtons: "volume",
  haptics: true,
  terminalFontSize: 12,
  ...LAYOUT_DEFAULTS,
  lastTab: "control",
  controlMode: "trackpad",
  remote: "media",
  actionsView: "buttons",
  recent: [],
  tipsSeen: [],
  assistantEngine: null,
}

// opening the app never starts a screen capture on its own, so Control always starts on the trackpad
let settings: Settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}"), controlMode: "trackpad" }
const listeners = new Set<() => void>()

export const getSettings = () => settings

export const updateSettings = (patch: Partial<Settings>) => {
  settings = { ...settings, ...patch }
  localStorage.setItem(KEY, JSON.stringify(settings))
  listeners.forEach((l) => l())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSettings = () => useSyncExternalStore(subscribe, getSettings)
