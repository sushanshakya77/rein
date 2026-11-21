import { randomUUID } from "node:crypto"
import { z } from "zod"
import type { ButtonAction, InputCommand, MediaKey, Modifier } from "shared"
import type { buttonStore } from "./buttons.ts"
import * as system from "./system.ts"

// flat parameters, so one spec becomes a zod schema here and a generation schema for Apple's on-device model
export type Param = { name: string; type: "string" | "number" | "boolean"; description: string; options?: string[]; optional?: boolean }
export type Args = Record<string, string | number | boolean | undefined>
export type ToolResult = { text: string; image?: string }
export type ReinTool = {
  name: string
  description: string
  params: Param[]
  // "ask" tools act on the Mac, so the phone approves each call
  risk: "safe" | "ask"
  onDevice: boolean
  run: (args: Args) => Promise<ToolResult>
}

type Deps = {
  send: (cmd: InputCommand) => void
  buttons: ReturnType<typeof buttonStore>
  runningApps: () => Promise<string[]>
  changed: (what: "volume" | "buttons") => void
}

const MODIFIERS = new Set(["cmd", "alt", "ctrl", "shift"])
const KEY_ALIASES: Record<string, string> = {
  command: "cmd", option: "alt", opt: "alt", control: "ctrl", enter: "return", esc: "escape", backspace: "delete",
  pageup: "pageUp", pagedown: "pageDown", forwarddelete: "forwardDelete",
}
const MEDIA: MediaKey[] = ["play", "next", "prev", "volUp", "volDown", "mute", "brightUp", "brightDown"]
const SCROLL_STEP = 100

// "cmd+shift+4" → the helper's key name and modifiers
export const parseCombo = (combo: string) => {
  const parts = combo.split("+").map((p) => p.trim().toLowerCase()).filter(Boolean).map((p) => KEY_ALIASES[p] ?? p)
  return { key: parts.find((p) => !MODIFIERS.has(p)) ?? "", mods: parts.filter((p) => MODIFIERS.has(p)) as Modifier[] }
}

export const runAction = async (send: Deps["send"], action: ButtonAction) => {
  if (action.kind === "keys") send({ t: "key", key: action.key, mods: action.mods })
  if (action.kind === "text") send({ t: "text", text: action.text })
  if (action.kind === "open") return system.open(action.target)
  if (action.kind === "shell") return system.shell(action.command)
  return ""
}

const param = (name: string, type: Param["type"], description: string, extra: Partial<Param> = {}): Param => ({ name, type, description, ...extra })
const say = (text: string): ToolResult => ({ text })

export const toZod = (params: Param[]) =>
  z.object(
    Object.fromEntries(
      params.map((p) => {
        const base = p.options ? z.enum(p.options as [string, ...string[]]) : p.type === "number" ? z.number() : p.type === "boolean" ? z.boolean() : z.string()
        const described = base.describe(p.description)
        return [p.name, p.optional ? described.optional() : described]
      }),
    ),
  )

const buttonAction = (kind: string, value: string): ButtonAction => {
  if (kind === "keys") return { kind: "keys", ...parseCombo(value) }
  if (kind === "text") return { kind: "text", text: value }
  if (kind === "open") return { kind: "open", target: value }
  return { kind: "shell", command: value }
}

export const reinTools = ({ send, buttons, runningApps, changed }: Deps): ReinTool[] => {
  // clicks arrive in the pixels of the last screenshot, which is smaller than the display
  let shot: { width: number; height: number } | null = null

  return [
    {
      name: "screenshot",
      description: "Capture the Mac's main display. Use it before clicking; click coordinates are pixels in this image.",
      params: [],
      risk: "safe",
      onDevice: false,
      run: async () => {
        const { data, width, height } = await system.screenshot()
        shot = { width, height }
        return { text: `Screenshot of the main display, ${width}×${height} pixels.`, image: data }
      },
    },
    {
      name: "click",
      description: "Click at a point in the most recent screenshot.",
      params: [
        param("x", "number", "Pixels from the left edge of the screenshot"),
        param("y", "number", "Pixels from the top edge of the screenshot"),
        param("button", "string", "Mouse button", { options: ["left", "right"], optional: true }),
        param("double", "boolean", "Double-click", { optional: true }),
      ],
      risk: "ask",
      onDevice: false,
      run: async ({ x, y, button, double }) => {
        if (!shot) return say("Take a screenshot first, then click using its coordinates.")
        const target = button === "right" ? "right" : "left"
        send({ t: "point", display: 0, x: Number(x) / shot.width, y: Number(y) / shot.height })
        send({ t: "click", button: target, count: 1 })
        if (double) send({ t: "click", button: target, count: 2 })
        return say(`Clicked at ${x}, ${y}.`)
      },
    },
    {
      name: "scroll",
      description: "Scroll whatever is under the pointer.",
      params: [
        param("direction", "string", "Which way to scroll", { options: ["up", "down", "left", "right"] }),
        param("amount", "number", "How far, from 1 (a little) to 10 (a lot)", { optional: true }),
      ],
      risk: "ask",
      onDevice: true,
      run: async ({ direction, amount }) => {
        const distance = Math.min(Math.max(Number(amount ?? 3), 1), 10) * SCROLL_STEP
        const sign = direction === "down" || direction === "right" ? -1 : 1
        const vertical = direction === "up" || direction === "down"
        send({ t: "scroll", dx: vertical ? 0 : sign * distance, dy: vertical ? sign * distance : 0 })
        return say(`Scrolled ${direction}.`)
      },
    },
    {
      name: "type_text",
      description: "Type text into the focused app, as if on the keyboard.",
      params: [param("text", "string", "The text to type")],
      risk: "ask",
      onDevice: true,
      run: async ({ text }) => {
        send({ t: "text", text: String(text) })
        return say("Typed it.")
      },
    },
    {
      name: "press_keys",
      description: "Press a key or shortcut, written like cmd+space, cmd+shift+4, return, escape, left or f5.",
      params: [param("combo", "string", "Modifiers (cmd, alt, ctrl, shift) and one key, joined with +")],
      risk: "ask",
      onDevice: true,
      run: async ({ combo }) => {
        const { key, mods } = parseCombo(String(combo))
        if (!key) return say(`"${combo}" has no key to press.`)
        send({ t: "key", key, mods })
        return say(`Pressed ${combo}.`)
      },
    },
    {
      name: "media",
      description: "Press a media key: play/pause, next or previous track, volume, mute or brightness.",
      params: [param("key", "string", "The media key", { options: MEDIA })],
      risk: "safe",
      onDevice: true,
      run: async ({ key }) => {
        send({ t: "media", key: key as MediaKey })
        changed("volume")
        return say(`Pressed ${key}.`)
      },
    },
    {
      name: "set_volume",
      description: "Set the Mac's output volume.",
      params: [param("level", "number", "Volume from 0 to 100")],
      risk: "safe",
      onDevice: true,
      run: async ({ level }) => {
        await system.setVolume(Number(level))
        changed("volume")
        return say(`Volume set to ${level}.`)
      },
    },
    {
      name: "open",
      description: "Open an app by name, a website URL, or a file or folder path.",
      params: [param("target", "string", 'An app name like "Safari", a URL like https://youtube.com, or a path like ~/Downloads')],
      risk: "safe",
      onDevice: true,
      run: async ({ target }) => {
        await system.open(String(target))
        return say(`Opened ${target}.`)
      },
    },
    {
      name: "quit_app",
      description: "Quit a running app.",
      params: [param("app", "string", "The app's name")],
      risk: "ask",
      onDevice: true,
      run: async ({ app }) => {
        send({ t: "quit", app: String(app) })
        return say(`Asked ${app} to quit.`)
      },
    },
    {
      name: "list_apps",
      description: "List the apps that are running (and which one is in front), or every installed app.",
      params: [param("which", "string", "Running or installed apps", { options: ["running", "installed"] })],
      risk: "safe",
      onDevice: true,
      run: async ({ which }) => {
        if (which === "installed") return say((await system.installedApps()).join(", "))
        const [running, front] = await Promise.all([runningApps(), system.frontmostApp()])
        return say(`In front: ${front}. Running: ${running.join(", ")}`)
      },
    },
    {
      name: "clipboard_read",
      description: "Read the text on the Mac's clipboard.",
      params: [],
      risk: "ask",
      onDevice: true,
      run: async () => say((await system.clipboardText()) || "The clipboard has no text."),
    },
    {
      name: "clipboard_write",
      description: "Put text on the Mac's clipboard.",
      params: [param("text", "string", "The text to copy")],
      risk: "ask",
      onDevice: true,
      run: async ({ text }) => {
        send({ t: "setClipboard", text: String(text) })
        return say("Copied to the clipboard.")
      },
    },
    {
      name: "shortcuts_list",
      description: "List the user's Shortcuts (the macOS Shortcuts app).",
      params: [],
      risk: "safe",
      onDevice: true,
      run: async () => say((await system.shortcuts()).join(", ") || "There are no shortcuts."),
    },
    {
      name: "run_shortcut",
      description: "Run one of the user's Shortcuts by name.",
      params: [param("name", "string", "The shortcut's exact name")],
      risk: "ask",
      onDevice: true,
      run: async ({ name }) => say((await system.runShortcut(String(name))) || `Ran ${name}.`),
    },
    {
      name: "buttons_list",
      description: "List the custom buttons the user has made in Rein.",
      params: [],
      risk: "safe",
      onDevice: true,
      run: async () => say(JSON.stringify(buttons.all().map(({ label, action }) => ({ label, action })))),
    },
    {
      name: "button_save",
      description:
        "Make a new custom button on the phone's Actions tab. kind keys presses a shortcut (value like cmd+shift+4), text types text, open opens an app, URL or path, and shell runs a shell command.",
      params: [
        param("label", "string", "A short name shown on the button"),
        param("kind", "string", "What the button does", { options: ["keys", "text", "open", "shell"] }),
        param("value", "string", "The shortcut, text, app/URL/path, or shell command"),
      ],
      risk: "ask",
      onDevice: true,
      run: async ({ label, kind, value }) => {
        buttons.save({ id: randomUUID(), label: String(label), action: buttonAction(String(kind), String(value)) })
        changed("buttons")
        return say(`Saved the "${label}" button.`)
      },
    },
    {
      name: "button_run",
      description: "Press one of the user's custom buttons, by its label.",
      params: [param("label", "string", "The button's label")],
      risk: "ask",
      onDevice: true,
      run: async ({ label }) => {
        const button = buttons.all().find((b) => b.label.toLowerCase() === String(label).toLowerCase())
        if (!button) return say(`There's no button called "${label}".`)
        return say((await runAction(send, button.action)) || `Pressed "${button.label}".`)
      },
    },
    {
      name: "power",
      description: "Put the Mac to sleep, lock it, or turn the display off.",
      params: [param("action", "string", "What to do", { options: ["sleep", "lock", "displayOff"] })],
      risk: "ask",
      onDevice: true,
      run: async ({ action }) => {
        if (action === "lock") send({ t: "key", key: "q", mods: ["ctrl", "cmd"] })
        else await system.power(action === "sleep" ? "sleep" : "displayOff")
        return say(`Done: ${action}.`)
      },
    },
    {
      name: "run_applescript",
      description: "Run an AppleScript, for apps with scripting support such as Music, Finder, Safari, Mail or Calendar. Returns its result.",
      params: [param("script", "string", "The AppleScript source")],
      risk: "ask",
      onDevice: false,
      run: async ({ script }) => say((await system.osascript(String(script))) || "The script ran."),
    },
  ]
}
