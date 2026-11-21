import { execFile } from "node:child_process"
import { readdir } from "node:fs/promises"
import { homedir, userInfo } from "node:os"
import { promisify } from "node:util"
import type { PowerAction } from "shared"

const run = promisify(execFile)
const osascript = async (script: string) => (await run("osascript", ["-e", script])).stdout.trim()
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

const APP_DIRS = ["/Applications", "/System/Applications", "/System/Applications/Utilities"]
const MISSION_CONTROL = "/System/Applications/Mission Control.app/Contents/MacOS/Mission Control"

// output volume is "missing value" for devices macOS can't set, such as HDMI outputs
export const getVolume = async () => {
  const [level, muted] = (await osascript('set v to get volume settings\nreturn (output volume of v as text) & "," & (output muted of v as text)')).split(",")
  const parsed = Number(level)
  return { level: Number.isFinite(parsed) ? parsed : null, muted: muted === "true" }
}

export const setVolume = (level: number) => osascript(`set volume output volume ${Math.round(clamp(level, 0, 100))}`)

export const installedApps = async () => {
  const lists = await Promise.all(APP_DIRS.map((dir) => readdir(dir).catch(() => [])))
  const names = lists.flat().filter((f) => f.endsWith(".app")).map((f) => f.slice(0, -4))
  return [...new Set(names)].sort((a, b) => a.localeCompare(b))
}

export const launch = (app: string) => run("open", ["-a", app])

// URLs and paths go to `open` as they are; anything else is taken to be an app name
export const open = async (target: string) => {
  const path = target.replace(/^~(?=\/|$)/, homedir())
  await run("open", /^([a-z][\w+.-]*:|\/)/i.test(path) ? [path] : ["-a", target])
  return ""
}

// an interactive login shell, so PATH, nvm and aliases match the user's terminal
export const shell = async (command: string) => {
  const { stdout, stderr } = await run(userInfo().shell ?? "/bin/zsh", ["-ilc", command], { cwd: homedir(), timeout: 60_000 })
  return `${stdout}${stderr}`.trim()
}

export const shortcuts = async () => (await run("shortcuts", ["list"])).stdout.split("\n").filter(Boolean)

export const runShortcut = async (name: string) => (await run("shortcuts", ["run", name])).stdout.trim()

export const missionControl = () => run("open", ["-a", "Mission Control"])

export const showDesktop = () => run(MISSION_CONTROL, ["1"])

const POWER: Record<Exclude<PowerAction, "lock">, () => Promise<unknown>> = {
  sleep: () => run("pmset", ["sleepnow"]),
  displayOff: () => run("pmset", ["displaysleepnow"]),
  logout: () => osascript('tell application "System Events" to log out'),
  restart: () => osascript('tell application "System Events" to restart'),
  shutdown: () => osascript('tell application "System Events" to shut down'),
}

export const power = (action: Exclude<PowerAction, "lock">) => POWER[action]()
