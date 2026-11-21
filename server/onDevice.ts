import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process"
import { createInterface } from "node:readline"
import type { Args, ReinTool } from "./tools.ts"

export type Availability = { available: boolean; reason?: string }

type RunOptions = {
  chat: string
  instructions: string
  prompt: string
  tools: ReinTool[]
  onDelta: (text: string) => void
  onToolCall: (name: string, args: Args, call: string) => Promise<string>
}

type HelperMessage =
  | { t: "availability"; available: boolean; reason?: string }
  | { t: "delta"; chat: string; text: string }
  | { t: "toolCall"; chat: string; call: string; name: string; args: Args }
  | { t: "done"; chat: string }
  | { t: "error"; chat: string; message: string }

// Apple's on-device model, through the Swift helper that hosts FoundationModels
export const startOnDevice = (path: string, onAvailability: (availability: Availability) => void) => {
  let proc: ChildProcessWithoutNullStreams | null = null
  let stopped = false
  const runs = new Map<string, { options: RunOptions; resolve: () => void; reject: (err: Error) => void }>()

  const write = (message: object) => proc?.stdin.writable && proc.stdin.write(`${JSON.stringify(message)}\n`)

  const onMessage = async (msg: HelperMessage) => {
    if (msg.t === "availability") return onAvailability({ available: msg.available, reason: msg.reason })
    const run = runs.get(msg.chat)
    if (!run) return
    if (msg.t === "delta") run.options.onDelta(msg.text)
    if (msg.t === "toolCall") write({ t: "toolResult", call: msg.call, text: await run.options.onToolCall(msg.name, msg.args, msg.call) })
    if (msg.t === "done" || msg.t === "error") {
      runs.delete(msg.chat)
      if (msg.t === "done") run.resolve()
      else run.reject(new Error(msg.message))
    }
  }

  const start = () => {
    const child = spawn(path, [])
    child.stderr.pipe(process.stderr)
    createInterface({ input: child.stdout }).on("line", (line) => void onMessage(JSON.parse(line)))
    child.on("error", () => {
      stopped = true
      onAvailability({ available: false, reason: "The on-device model helper is missing." })
    })
    child.on("exit", () => {
      runs.forEach((run) => run.reject(new Error("The on-device model stopped unexpectedly.")))
      runs.clear()
      if (!stopped && proc === child) setTimeout(start, 1000)
    })
    proc = child
    write({ t: "check" })
  }
  start()

  return {
    check: () => write({ t: "check" }),
    run: (options: RunOptions) =>
      new Promise<void>((resolve, reject) => {
        runs.set(options.chat, { options, resolve, reject })
        const tools = options.tools.map(({ name, description, params }) => ({ name, description, params }))
        write({ t: "run", chat: options.chat, instructions: options.instructions, prompt: options.prompt, tools })
      }),
    stop: (chat: string) => write({ t: "stop", chat }),
    forget: (chat: string) => write({ t: "forget", chat }),
    close: () => {
      stopped = true
      proc?.kill()
    },
  }
}
