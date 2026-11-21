import { useState, type ReactNode } from "react"
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronsDown, ChevronsUp, CornerDownLeft, Delete, Ellipsis, Keyboard as KeyboardIcon, Send,
} from "lucide-react"
import type { Modifier } from "shared"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Toggle } from "@/components/ui/toggle"
import { useLiveTyping } from "@/lib/useLiveTyping"
import { useRemote } from "@/lib/remote"
import { useSettings } from "@/lib/useSettings"

export const MODIFIERS: [Modifier, string][] = [["cmd", "⌘"], ["alt", "⌥"], ["ctrl", "⌃"], ["shift", "⇧"]]

const NAV: [string, ReactNode][] = [
  ["left", <ArrowLeft />], ["up", <ArrowUp />], ["down", <ArrowDown />], ["right", <ArrowRight />],
  ["home", "Home"], ["end", "End"], ["pageUp", <ChevronsUp />], ["pageDown", <ChevronsDown />],
]

const FKEYS = Array.from({ length: 12 }, (_, i) => `f${i + 1}`)

const SHORTCUTS: { label: string; key: string; mods: Modifier[] }[] = [
  { label: "Copy", key: "c", mods: ["cmd"] },
  { label: "Paste", key: "v", mods: ["cmd"] },
  { label: "Cut", key: "x", mods: ["cmd"] },
  { label: "Undo", key: "z", mods: ["cmd"] },
  { label: "Redo", key: "z", mods: ["cmd", "shift"] },
  { label: "Select all", key: "a", mods: ["cmd"] },
  { label: "Save", key: "s", mods: ["cmd"] },
  { label: "Spotlight", key: "space", mods: ["cmd"] },
  { label: "Screenshot", key: "4", mods: ["cmd", "shift"] },
  { label: "Quit app", key: "q", mods: ["cmd"] },
]

// keys that can sit in the bar above the phone keyboard; Customize picks and orders them
export const ACCESSORY_KEYS: Record<string, { label: ReactNode; name: string; mod?: Modifier; key?: string }> = {
  ...Object.fromEntries(MODIFIERS.map(([mod, symbol]) => [mod, { label: symbol, name: mod, mod }])),
  escape: { label: "esc", name: "esc", key: "escape" },
  tab: { label: "tab", name: "tab", key: "tab" },
  left: { label: <ArrowLeft />, name: "left", key: "left" },
  up: { label: <ArrowUp />, name: "up", key: "up" },
  down: { label: <ArrowDown />, name: "down", key: "down" },
  right: { label: <ArrowRight />, name: "right", key: "right" },
  return: { label: <CornerDownLeft />, name: "return", key: "return" },
  forwardDelete: { label: "⌦", name: "fwd delete", key: "forwardDelete" },
  home: { label: "home", name: "home", key: "home" },
  end: { label: "end", name: "end", key: "end" },
  pageUp: { label: <ChevronsUp />, name: "page up", key: "pageUp" },
  pageDown: { label: <ChevronsDown />, name: "page down", key: "pageDown" },
  ...Object.fromEntries(FKEYS.map((f) => [f, { label: f.toUpperCase(), name: f.toUpperCase(), key: f }])),
}

const keyName = (char: string) => (char === "\n" ? "return" : char === " " ? "space" : char)

export const useKeyboardKeys = () => {
  const remote = useRemote()
  const [mods, setMods] = useState<Modifier[]>([])

  const key = (name: string, extra: Modifier[] = []) => {
    remote.send({ t: "key", key: name, mods: [...new Set([...mods, ...extra])] }, true)
    setMods([])
  }

  // with a modifier latched, typed characters become shortcuts instead of text
  const typed = (text: string) => {
    if (!mods.length) return remote.send({ t: "text", text })
    ;[...text].forEach((char) => remote.send({ t: "key", key: keyName(char), mods }))
    setMods([])
  }

  const toggleMod = (mod: Modifier, pressed: boolean) => setMods((m) => (pressed ? [...m, mod] : m.filter((x) => x !== mod)))
  const remove = (count: number) => Array.from({ length: count }, () => key("delete"))

  return { mods, key, typed, toggleMod, remove }
}

export type KeyboardKeys = ReturnType<typeof useKeyboardKeys>

// mousedown is prevented so tapping a key keeps focus in the typing field and the phone keyboard open
export const KeyBar = ({ keys, moreOpen, onMore, end }: { keys: KeyboardKeys; moreOpen: boolean; onMore: () => void; end?: ReactNode }) => {
  const { accessoryKeys, leftHanded } = useSettings()
  return (
    <div className={`flex items-center gap-6 ${leftHanded ? "flex-row-reverse" : ""}`} onMouseDown={(e) => e.preventDefault()}>
      <div className="flex min-w-0 flex-1 gap-6 overflow-x-auto [scrollbar-width:none]">
        {accessoryKeys.map((id) => {
          const item = ACCESSORY_KEYS[id]
          if (!item) return null
          const className = "min-w-36 shrink-0 rounded-12 px-8 [&_svg]:size-16"
          return item.mod ? (
            <Toggle key={id} variant="outline" size="sm" className={`${className} text-body-bold`} pressed={keys.mods.includes(item.mod)} onPressedChange={(p) => keys.toggleMod(item.mod!, p)}>
              {item.label}
            </Toggle>
          ) : (
            <Button key={id} variant="secondary" size="sm" className={className} onClick={() => keys.key(item.key!)}>{item.label}</Button>
          )
        })}
        <Toggle variant="outline" size="sm" className="min-w-36 shrink-0 rounded-12 px-8" aria-label="More keys" pressed={moreOpen} onPressedChange={onMore}><Ellipsis /></Toggle>
      </div>
      {end}
    </div>
  )
}

export const KeyboardExtras = ({ keys }: { keys: KeyboardKeys }) => (
  <div className="flex flex-col gap-8">
    <div className="grid grid-cols-8 gap-6">
      {NAV.map(([name, label]) => (
        <Button key={name} variant="secondary" className="h-40 rounded-12 px-0 text-caption-bold [&_svg]:size-18" onClick={() => keys.key(name)}>
          {label}
        </Button>
      ))}
    </div>
    <div className="flex gap-6 overflow-x-auto pb-2 [scrollbar-width:none]">
      {FKEYS.map((f) => (
        <Button key={f} variant="outline" size="sm" className="shrink-0 rounded-12 uppercase" onClick={() => keys.key(f)}>{f}</Button>
      ))}
      <Button variant="outline" size="sm" className="shrink-0 rounded-12" onClick={() => keys.key("forwardDelete")}>⌦ del</Button>
    </div>
    <div className="flex gap-6 overflow-x-auto pb-2 [scrollbar-width:none]">
      {SHORTCUTS.map((s) => (
        <Button key={s.label} variant="secondary" size="sm" className="shrink-0" onClick={() => keys.key(s.key, s.mods)}>{s.label}</Button>
      ))}
    </div>
  </div>
)

const LiveInput = ({ onText, onDelete }: { onText: (text: string) => void; onDelete: (count: number) => void }) => (
  <label className="relative flex min-h-96 flex-1 flex-col items-center justify-center gap-8 rounded-24 bg-glass-background-control text-text-tertiary shadow-glass-control">
    <KeyboardIcon className="size-28" />
    <span className="text-body">Tap to type on your Mac</span>
    <span className="text-caption">Use the mic on your keyboard for voice typing</span>
    <textarea
      {...useLiveTyping(onText, onDelete)}
      className="absolute inset-0 resize-none rounded-24 bg-transparent text-transparent caret-transparent outline-none"
    />
  </label>
)

const BufferInput = ({ onSubmit }: { onSubmit: (text: string) => void }) => {
  const [text, setText] = useState("")
  const submit = () => {
    if (!text) return
    onSubmit(text)
    setText("")
  }
  return (
    <form className="flex flex-col gap-8" onSubmit={(e) => (e.preventDefault(), submit())}>
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), submit())}
        placeholder="Type, then send…"
        className="min-h-96"
      />
      <Button type="submit"><Send /> Send & Return</Button>
    </form>
  )
}

// the full keyboard layout, for people who prefer it as a tab of its own
export const Keyboard = () => {
  const remote = useRemote()
  const { keyboardBuffer } = useSettings()
  const keys = useKeyboardKeys()

  return (
    <div className="flex h-full flex-col gap-8">
      <div className="grid grid-cols-6 gap-6">
        {MODIFIERS.map(([mod, label]) => (
          <Toggle key={mod} variant="outline" size="lg" className="rounded-16 px-0 text-feature-bold" pressed={keys.mods.includes(mod)} onPressedChange={(p) => keys.toggleMod(mod, p)}>
            {label}
          </Toggle>
        ))}
        <Button variant="secondary" size="lg" className="rounded-16 px-0" onClick={() => keys.key("escape")}>esc</Button>
        <Button variant="secondary" size="lg" className="rounded-16 px-0" onClick={() => keys.key("tab")}>tab</Button>
      </div>
      <KeyboardExtras keys={keys} />
      {keyboardBuffer ? (
        <BufferInput onSubmit={(text) => (remote.send({ t: "text", text }), keys.key("return"))} />
      ) : (
        <LiveInput onText={keys.typed} onDelete={keys.remove} />
      )}
      <div className="grid h-48 grid-cols-2 gap-8">
        <Button variant="secondary" className="h-full rounded-16" onClick={() => keys.key("delete")}><Delete /> Delete</Button>
        <Button variant="secondary" className="h-full rounded-16" onClick={() => keys.key("return")}><CornerDownLeft /> Return</Button>
      </div>
    </div>
  )
}
