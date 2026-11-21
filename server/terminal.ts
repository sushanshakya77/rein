import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process"
import { homedir } from "node:os"
import { StringDecoder } from "node:string_decoder"

// replayed to a phone that reconnects or comes back to the tab, so the session survives the screen locking
const HISTORY = 128 * 1024

type Options = {
  onData: (data: string) => void
  onExit: () => void
  backlogged: () => boolean
}

export const startTerminal = (path: string, { onData, onExit, backlogged }: Options) => {
  let proc: ChildProcessWithoutNullStreams | null = null
  let history = ""

  const start = () => {
    history = ""
    const decoder = new StringDecoder("utf8")
    // apps opened from Finder have no LANG, and zsh then mangles anything outside ASCII
    const env = { ...process.env, TERM: "xterm-256color", COLORTERM: "truecolor", LANG: process.env.LANG ?? "en_US.UTF-8" }
    const child = spawn(path, [], { cwd: homedir(), env })
    child.stdout.on("data", (chunk: Buffer) => {
      const data = decoder.write(chunk)
      history = (history + data).slice(-HISTORY)
      onData(data)
      // a phone renders far slower than `cat` of a big file produces; pausing stalls the program
      // instead of queueing megabytes, and ^C still gets through on stdin
      if (!backlogged()) return
      child.stdout.pause()
      const wait = () => (backlogged() ? setTimeout(wait, 50) : child.stdout.resume())
      wait()
    })
    child.on("exit", () => {
      if (proc === child) proc = null
      onExit()
    })
    proc = child
  }

  const write = (message: object) => proc?.stdin.writable && proc.stdin.write(`${JSON.stringify(message)}\n`)

  return {
    open: (cols: number, rows: number) => {
      if (!proc) start()
      write({ cols, rows })
      return history
    },
    input: (data: string) => write({ d: data }),
    resize: (cols: number, rows: number) => write({ cols, rows }),
    stop: () => proc?.kill(),
  }
}
