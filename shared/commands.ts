export type MouseButton = "left" | "right"
export type Modifier = "cmd" | "alt" | "ctrl" | "shift"
export type MediaKey = "play" | "next" | "prev" | "volUp" | "volDown" | "mute" | "brightUp" | "brightDown"
export type PowerAction = "sleep" | "displayOff" | "lock" | "logout" | "restart" | "shutdown"

export type ButtonAction =
  | { kind: "keys"; key: string; mods: Modifier[] }
  | { kind: "text"; text: string }
  | { kind: "open"; target: string }
  | { kind: "shell"; command: string }

export type CustomButton = { id: string; label: string; action: ButtonAction; icon?: string; color?: string }

export type CloudEngine = "anthropic" | "openai" | "google" | "openrouter"
export type Engine = "onDevice" | CloudEngine
export type ChatStatus = "working" | "needsYou" | "idle"
export type ToolStatus = "waiting" | "running" | "done" | "error" | "denied"
export type Answer = "allow" | "deny" | "always"

export type AssistantItem =
  | { kind: "user"; id: string; text: string }
  | { kind: "text"; id: string; text: string; engine?: Engine }
  | { kind: "tool"; id: string; name: string; input: Record<string, unknown>; status: ToolStatus; output?: string; image?: string }
  | { kind: "error"; id: string; text: string }

export type ChatSummary = { id: string; title: string; engine: Engine; updated: number; status: ChatStatus }
export type ChatView = ChatSummary & { items: AssistantItem[] }

export type InputCommand =
  | { t: "move"; dx: number; dy: number }
  | { t: "point"; display: number; x: number; y: number }
  | { t: "button"; button: MouseButton; down: boolean }
  | { t: "click"; button: MouseButton; count?: number }
  | { t: "scroll"; dx: number; dy: number }
  | { t: "key"; key: string; mods?: Modifier[] }
  | { t: "text"; text: string }
  | { t: "media"; key: MediaKey }
  | { t: "setClipboard"; text: string }
  | { t: "apps" }
  | { t: "activate"; app: string }
  | { t: "quit"; app: string }

export type SystemCommand =
  | { t: "hello"; code: string; name?: string }
  | { t: "setVolume"; level: number }
  | { t: "launch"; app: string }
  | { t: "power"; action: PowerAction }
  | { t: "missionControl" }
  | { t: "showDesktop" }
  | { t: "termOpen"; cols: number; rows: number }
  | { t: "termInput"; data: string }
  | { t: "termResize"; cols: number; rows: number }
  | { t: "screenWatch"; on: boolean }
  | { t: "screenAck" }
  | { t: "screenNext" }
  | { t: "screenKey" }
  | { t: "saveButton"; button: CustomButton }
  | { t: "deleteButton"; id: string }
  | { t: "reorderButtons"; ids: string[] }
  | { t: "runButton"; id: string }
  | { t: "shortcuts" }
  | { t: "runShortcut"; name: string }
  | { t: "assistantChats" }
  | { t: "assistantOpen"; chat: string }
  | { t: "assistantSend"; chat: string; text: string; engine: Engine }
  | { t: "assistantStop"; chat: string }
  | { t: "assistantReply"; chat: string; tool: string; answer: Answer }
  | { t: "assistantDelete"; chat: string }
  | { t: "appIcon"; app: string }

export type Command = InputCommand | SystemCommand

export type ServerMessage =
  | { t: "state"; host: string; accessibility: boolean }
  | { t: "volume"; level: number | null; muted: boolean }
  | { t: "clipboard"; text: string }
  | { t: "apps"; running: string[]; installed: string[] }
  | { t: "term"; data: string; replay?: boolean }
  | { t: "termExit" }
  | ScreenInfo
  | { t: "screenError"; reason: "permission" | "failed" }
  | VideoConfig
  | { t: "video"; key: boolean; data: string }
  | { t: "buttons"; buttons: CustomButton[] }
  | { t: "shortcuts"; names: string[] }
  | { t: "actionResult"; label: string; ok: boolean; output: string }
  | { t: "assistantInfo"; engines: Engine[]; onDeviceIssue?: string; claudeCode: boolean }
  | { t: "assistantChats"; chats: ChatSummary[] }
  | { t: "assistantChat"; chat: ChatView }
  | { t: "assistantItem"; chat: string; item: AssistantItem }
  | { t: "assistantDelta"; chat: string; id: string; text: string }
  | { t: "assistantStatus"; chat: string; status: ChatStatus }
  // data is a PNG in base64, missing when the Mac has no app by that name
  | { t: "appIcon"; app: string; data?: string }

export type ScreenInfo = { t: "screenInfo"; display: number; index: number; count: number; width: number; height: number }
export type VideoConfig = { t: "videoConfig"; codec: string; description: string; width: number; height: number }

const INPUT_TYPES = new Set<string>(["move", "point", "button", "click", "scroll", "key", "text", "media", "setClipboard", "apps", "activate", "quit"])

export const isInputCommand = (cmd: Command): cmd is InputCommand => INPUT_TYPES.has(cmd.t)

// mcp listens on localhost only, for coding agents on the Mac itself
export const PORTS = { http: 4420, https: 4421, mcp: 4422 }
export const SERVICE_TYPE = "rein"
// WebSocket close codes the phone turns into specific messages
export const CLOSE = { rejected: 4401, codeChanged: 4402, locked: 4429 }
