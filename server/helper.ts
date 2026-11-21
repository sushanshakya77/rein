import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process"
import { createInterface } from "node:readline"
import type { InputCommand } from "shared"

export type HelperEvent =
  | { t: "clipboard"; text: string }
  | { t: "accessibility"; trusted: boolean }
  | { t: "apps"; running: string[] }
  | { t: "icon"; app: string; data?: string }

export const startHelper = (path: string, onEvent: (event: HelperEvent) => void) => {
  let proc: ChildProcessWithoutNullStreams
  let stopped = false

  const start = () => {
    proc = spawn(path, [])
    proc.stderr.pipe(process.stderr)
    createInterface({ input: proc.stdout }).on("line", (line) => onEvent(JSON.parse(line)))
    proc.on("exit", () => !stopped && setTimeout(start, 1000))
  }
  start()

  return {
    send: (cmd: InputCommand | { t: "icon"; app: string }) => proc.stdin.writable && proc.stdin.write(`${JSON.stringify(cmd)}\n`),
    stop: () => {
      stopped = true
      proc.kill()
    },
  }
}
