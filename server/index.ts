import { execFile, execFileSync, spawn } from "node:child_process"
import { randomInt } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { createServer as createHttp, type IncomingMessage } from "node:http"
import { createServer as createHttps } from "node:https"
import { homedir, networkInterfaces } from "node:os"
import { dirname, join } from "node:path"
import { createInterface } from "node:readline"
import { fileURLToPath } from "node:url"
import express from "express"
import qrcode from "qrcode-terminal"
import { WebSocket, WebSocketServer, type RawData } from "ws"
import { CLOSE, isInputCommand, PORTS, SERVICE_TYPE, type Command, type ServerMessage } from "shared"
import { startAssistant } from "./assistant.ts"
import { buttonStore } from "./buttons.ts"
import { caFile, ensureCert } from "./certs.ts"
import { startHelper } from "./helper.ts"
import { startMcp } from "./mcp.ts"
import * as system from "./system.ts"
import { startScreen } from "./screen.ts"
import { startTerminal } from "./terminal.ts"
import { reinTools, runAction } from "./tools.ts"

const local = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const DATA = process.env.RM_DATA ?? join(homedir(), ".rein")
const HELPER = process.env.RM_HELPER ?? local("../helper/bin/input")
const PWA_DIR = process.env.RM_PWA_DIR ?? local("../app/dist-pwa")
const LAUNCHER = process.env.RM_LAUNCHER === "1"
const CONFIG = join(DATA, "config.json")
const HOST = execFileSync("scutil", ["--get", "ComputerName"]).toString().trim()
const LOCKOUT = { attempts: 5, ms: 60_000 }

const lanIp = () =>
  Object.values(networkInterfaces())
    .flat()
    .find((n) => n?.family === "IPv4" && !n.internal)?.address ?? "localhost"

const saveCode = (value: string) => {
  mkdirSync(DATA, { recursive: true })
  writeFileSync(CONFIG, JSON.stringify({ code: value }))
  return value
}
const generateCode = () => saveCode(String(randomInt(0, 1_000_000)).padStart(6, "0"))

const ip = lanIp()
let code: string = process.argv.includes("--new-code") || !existsSync(CONFIG) ? generateCode() : JSON.parse(readFileSync(CONFIG, "utf8")).code
let accessibility = false
let screenAccess = true
let httpsReady = false
let volume: { level: number | null; muted: boolean } | null = null
let installed: string[] = []
const buttons = buttonStore(join(DATA, "buttons.json"))
const clients = new Map<WebSocket, string>()
const failures = new Map<string, { count: number; until: number }>()

// one link for every phone: the HTTP setup page installs the certificate if needed, then opens the app
const urls = () => ({ setupUrl: `http://${ip}:${PORTS.http}/setup#code=${code}` })

const report = () => {
  if (LAUNCHER) {
    const status = { t: "status", host: HOST, ip, code, ...urls(), clients: [...clients.values()], accessibility, screenAccess, https: httpsReady, mcpUrl: mcp.url, mcpToken: mcp.token }
    return process.stdout.write(`${JSON.stringify(status)}\n`)
  }
  console.log(`Phones connected: ${clients.size ? [...clients.values()].join(", ") : "none"} · Accessibility: ${accessibility ? "granted" : "NOT granted"}`)
}

const attempt = (work: unknown) => Promise.resolve(work).catch((err: Error) => console.error(err.message))

const send = (ws: WebSocket, msg: ServerMessage) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg))
const broadcast = (msg: ServerMessage) => clients.forEach((_, ws) => send(ws, msg))
const stateMessage = (): ServerMessage => ({ t: "state", host: HOST, accessibility })

const terminal = startTerminal(join(dirname(HELPER), "pty"), {
  onData: (data) => broadcast({ t: "term", data }),
  onExit: () => broadcast({ t: "termExit" }),
  backlogged: () => [...clients.keys()].some((ws) => ws.bufferedAmount > 512 * 1024),
})

const SCREEN = join(dirname(HELPER), "screen")

const setScreenAccess = (granted: boolean) => {
  if (granted === screenAccess) return
  screenAccess = granted
  report()
}

// a fresh helper process answers, since a long-running one can keep a stale answer after access is granted
const checkScreenAccess = () => execFile(SCREEN, ["--check"], (_err, stdout) => setScreenAccess(stdout.trim() === "1"))

const screen = startScreen<WebSocket>(SCREEN, send, setScreenAccess)

const appWaiters: ((running: string[]) => void)[] = []
// app icons never change while Rein runs, so each is drawn by the helper once
const appIcons = new Map<string, string | undefined>()

const helper = startHelper(HELPER, (event) => {
  if (event.t === "clipboard") return broadcast(event)
  if (event.t === "apps") {
    appWaiters.splice(0).forEach((resolve) => resolve(event.running))
    return broadcast({ t: "apps", running: event.running, installed })
  }
  if (event.t === "icon") {
    appIcons.set(event.app, event.data)
    return broadcast({ t: "appIcon", app: event.app, data: event.data })
  }
  accessibility = event.trusted
  broadcast(stateMessage())
  report()
})

const refreshVolume = async () => {
  const next = await system.getVolume()
  if (volume?.level === next.level && volume.muted === next.muted) return
  volume = next
  broadcast({ t: "volume", ...next })
}

const VOLUME_KEYS = new Set(["volUp", "volDown", "mute"])

const errorText = (err: unknown) => (err as { stderr?: string }).stderr?.trim() || (err as Error).message

// output and errors go back to the phone that ran it, which shows them as a toast
const reportResult = async (ws: WebSocket, label: string, work: Promise<string>) => {
  const result = await work.then((output) => ({ ok: true, output }), (err) => ({ ok: false, output: errorText(err) }))
  send(ws, { t: "actionResult", label, ok: result.ok, output: result.output.slice(-400) })
}

const runButton = (ws: WebSocket, id: string) => {
  const button = buttons.find(id)
  if (!button) return
  const work = runAction(helper.send, button.action)
  // key and text buttons act instantly; the others have output or errors worth showing
  if (button.action.kind === "open" || button.action.kind === "shell") return reportResult(ws, button.label, work)
}

const runningApps = () =>
  new Promise<string[]>((resolve) => {
    appWaiters.push(resolve)
    helper.send({ t: "apps" })
  })

const toolDeps: Parameters<typeof reinTools>[0] = {
  send: helper.send,
  buttons,
  runningApps,
  changed: (what) => (what === "buttons" ? broadcast({ t: "buttons", buttons: buttons.all() }) : setTimeout(() => attempt(refreshVolume()), 150)),
}
const tools = reinTools(toolDeps)
// its own set, so a coding agent's screenshots don't change where the assistant's clicks land
const mcp = startMcp(reinTools(toolDeps), join(DATA, "mcp-token"))

const assistant = startAssistant({ dir: join(DATA, "chats"), host: HOST, tools, aiHelper: join(dirname(HELPER), "ai"), broadcast })

const dispatch = async (cmd: Command, ws: WebSocket) => {
  if (isInputCommand(cmd)) {
    if (cmd.t === "apps") installed = await system.installedApps()
    helper.send(cmd)
    if (cmd.t === "media" && VOLUME_KEYS.has(cmd.key)) setTimeout(() => attempt(refreshVolume()), 150)
    return
  }
  switch (cmd.t) {
    case "setVolume":
      await system.setVolume(cmd.level)
      return refreshVolume()
    case "launch":
      return system.launch(cmd.app)
    case "missionControl":
      return system.missionControl()
    case "showDesktop":
      return system.showDesktop()
    case "power":
      return cmd.action === "lock" ? helper.send({ t: "key", key: "q", mods: ["ctrl", "cmd"] }) : system.power(cmd.action)
    case "termOpen":
      return send(ws, { t: "term", data: terminal.open(cmd.cols, cmd.rows), replay: true })
    case "termInput":
      return terminal.input(cmd.data)
    case "termResize":
      return terminal.resize(cmd.cols, cmd.rows)
    case "screenWatch":
      return cmd.on ? screen.watch(ws) : screen.unwatch(ws)
    case "screenAck":
      return screen.ack(ws)
    case "screenNext":
      return screen.next()
    case "screenKey":
      return screen.requestKey()
    case "saveButton":
      buttons.save(cmd.button)
      return broadcast({ t: "buttons", buttons: buttons.all() })
    case "reorderButtons":
      buttons.reorder(cmd.ids)
      return broadcast({ t: "buttons", buttons: buttons.all() })
    case "deleteButton":
      buttons.remove(cmd.id)
      return broadcast({ t: "buttons", buttons: buttons.all() })
    case "runButton":
      return runButton(ws, cmd.id)
    case "shortcuts":
      return send(ws, { t: "shortcuts", names: await system.shortcuts() })
    case "runShortcut":
      return reportResult(ws, cmd.name, system.runShortcut(cmd.name))
    case "assistantChats":
      return send(ws, assistant.list())
    case "assistantOpen": {
      const chat = assistant.open(cmd.chat)
      return chat && send(ws, { t: "assistantChat", chat })
    }
    case "assistantSend":
      return assistant.send(cmd.chat, cmd.text, cmd.engine)
    case "assistantStop":
      return assistant.stop(cmd.chat)
    case "assistantReply":
      return assistant.reply(cmd.chat, cmd.tool, cmd.answer)
    case "assistantDelete":
      return assistant.remove(cmd.chat)
    case "appIcon":
      if (appIcons.has(cmd.app)) return send(ws, { t: "appIcon", app: cmd.app, data: appIcons.get(cmd.app) })
      return helper.send({ t: "icon", app: cmd.app })
  }
}

const parse = (data: RawData) => {
  try {
    return JSON.parse(String(data)) as Command
  } catch {
    return null
  }
}

const recordFailure = (address: string) => {
  const count = (failures.get(address)?.count ?? 0) + 1
  failures.set(address, { count, until: count >= LOCKOUT.attempts ? Date.now() + LOCKOUT.ms : 0 })
}

const authorize = (ws: WebSocket, name: string) => {
  clients.set(ws, name)
  send(ws, stateMessage())
  send(ws, { t: "buttons", buttons: buttons.all() })
  send(ws, assistant.info())
  send(ws, assistant.list())
  assistant.refresh()
  volume ? send(ws, { t: "volume", ...volume }) : attempt(refreshVolume())
  ws.on("message", (data) => {
    const cmd = parse(data)
    if (cmd) attempt(dispatch(cmd, ws))
  })
  ws.on("close", () => {
    clients.delete(ws)
    screen.unwatch(ws)
    report()
  })
  report()
}

const onConnection = (ws: WebSocket, req: IncomingMessage) => {
  const address = req.socket.remoteAddress ?? ""
  const timer = setTimeout(() => ws.close(CLOSE.rejected, "no hello"), 5000)
  ws.once("message", (data) => {
    clearTimeout(timer)
    const hello = parse(data)
    const locked = (failures.get(address)?.until ?? 0) > Date.now()
    if (locked || hello?.t !== "hello" || hello.code !== code) {
      recordFailure(address)
      const nowLocked = (failures.get(address)?.until ?? 0) > Date.now()
      return ws.close(nowLocked ? CLOSE.locked : CLOSE.rejected, nowLocked ? "locked" : "bad code")
    }
    failures.delete(address)
    authorize(ws, hello.name || "Phone")
  })
}

const rotateCode = () => {
  code = generateCode()
  clients.forEach((_, ws) => ws.close(CLOSE.codeChanged, "code changed"))
  report()
}

const info = (_req: express.Request, res: express.Response) => res.json({ host: HOST })

const httpApp = express()
httpApp.get("/ca.crt", async (_req, res) => res.attachment("Rein-CA.crt").sendFile(await caFile()))
httpApp.get("/setup", (_req, res) => res.sendFile(join(PWA_DIR, "setup.html")))
httpApp.get("/api/info", info)
httpApp.use("/assets", express.static(join(PWA_DIR, "assets")))
httpApp.get("/", (_req, res) => res.redirect("/setup"))
httpApp.use((req, res) => res.redirect(`https://${ip}:${PORTS.https}${req.url}`))
const httpServer = createHttp(httpApp)
new WebSocketServer({ server: httpServer, path: "/ws" }).on("connection", onConnection)
httpServer.listen(PORTS.http, "0.0.0.0")

const startHttps = async () => {
  const credentials = await ensureCert(join(DATA, "certs"), ip)
  const app = express()
  // the setup page fetches this: it only succeeds once the phone trusts the certificate
  app.get("/ping", (_req, res) => res.sendStatus(204))
  app.get("/api/info", info)
  app.use(express.static(PWA_DIR))
  const server = createHttps(credentials, app)
  new WebSocketServer({ server, path: "/ws" }).on("connection", onConnection)
  await new Promise<void>((resolve) => server.listen(PORTS.https, "0.0.0.0", resolve))
  httpsReady = true
}

const printBanner = () => {
  const { setupUrl } = urls()
  console.log(`\nRein on ${HOST} (${ip}) · pairing code ${code}\n`)
  if (httpsReady) {
    console.log(`Scan with your phone to set it up and open the remote: ${setupUrl}`)
    qrcode.generate(setupUrl, { small: true })
  }
  console.log(`Native app: pick "${HOST}" in the app and enter ${code}\n`)
}

// register through macOS's own mDNSResponder; a userland responder also announces the hostname,
// which collides with the system's record and makes macOS rename the Mac to "<name>-2"
const advert = spawn("dns-sd", ["-R", HOST, `_${SERVICE_TYPE}._tcp`, "local", String(PORTS.http), `ip=${ip}`], { stdio: "ignore" })

spawn("caffeinate", ["-i", "-w", String(process.pid)])
setInterval(() => clients.size && attempt(refreshVolume()), 1000)

process.on("exit", () => advert.kill())

const shutdown = () => {
  helper.stop()
  terminal.stop()
  screen.stop()
  assistant.close()
  process.exit(0)
}
process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)

if (LAUNCHER) {
  createInterface({ input: process.stdin })
    .on("line", (line) => {
      const message = JSON.parse(line)
      if (message.t === "newCode") rotateCode()
      if (message.t === "checkScreen") checkScreenAccess()
      if (message.t === "aiKeys") assistant.setKeys(message.keys)
    })
    .on("close", shutdown)
}

checkScreenAccess()
await startHttps().catch((err: Error) => console.error(`HTTPS (phone web app) disabled: ${err.message}`))
LAUNCHER ? report() : printBanner()
