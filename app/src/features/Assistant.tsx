import { useEffect, useRef, useState } from "react"
import { ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, Monitor, Play, Sparkles, Square, Trash2, Volume2, Zap, type LucideIcon } from "lucide-react"
import type { Answer, ChatStatus, Engine } from "shared"
import { EngineIcon } from "@/components/EngineIcon"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Textarea } from "@/components/ui/textarea"
import { useRemote } from "@/lib/remote"
import { ENGINE_NAMES, newChatId, useChat, useEngine } from "@/lib/useAssistant"
import { updateSettings } from "@/lib/useSettings"
import { useVisibleArea } from "@/lib/useVisibleArea"
import { Item } from "./AssistantItems"

const STARTERS: { text: string; icon: LucideIcon; color: string; fill?: boolean; vision?: boolean }[] = [
  { text: "Set the volume to 30", icon: Volume2, color: "#F59E0B" },
  { text: "Open YouTube and play some lo-fi", icon: Play, color: "#EF4444" },
  { text: "Make a button that ", icon: Zap, color: "#FF5A1F", fill: true },
  { text: "What's on my screen?", icon: Monitor, color: "#8B5CF6", vision: true },
]

const ENGINE_HINTS: Record<Engine, string> = {
  onDevice: "Free and private, on your Mac",
  anthropic: "Your Anthropic key",
  openai: "Your OpenAI key",
  google: "Your Google key",
  openrouter: "Your OpenRouter key",
}

const STATUS_TEXT: Partial<Record<ChatStatus, string>> = { working: "Working…", needsYou: "Needs you" }
// the transcript follows new output unless the user has scrolled up to read
const FOLLOW_PX = 120
const MAX_COMPOSER_PX = 140

const SetupNeeded = ({ issue }: { issue?: string }) => (
  <Empty className="h-full">
    <EmptyHeader>
      <EmptyMedia variant="icon"><Sparkles /></EmptyMedia>
      <EmptyTitle>Set up the assistant</EmptyTitle>
      <EmptyDescription>
        Turn on Apple Intelligence on your Mac for free, private AI. Or add your own API key from Anthropic, OpenAI, Google or OpenRouter with AI… in Rein's menu on your Mac.
        {issue && <span className="mt-8 block text-text-tertiary">{issue}</span>}
      </EmptyDescription>
    </EmptyHeader>
  </Empty>
)

const EnginePicker = ({ engine, open, onOpenChange }: { engine: Engine; open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { assistant } = useRemote()
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader><DrawerTitle>Assistant model</DrawerTitle></DrawerHeader>
        <div className="flex flex-col gap-12 px-24 pb-24">
          <div className="flex flex-col divide-y divide-border-tertiary overflow-hidden rounded-20 bg-background-secondary">
            {assistant.engines.map((e) => (
              <button
                key={e}
                type="button"
                className="flex items-center gap-12 px-16 py-12 text-left active:bg-background-tertiary"
                onClick={() => {
                  updateSettings({ assistantEngine: e })
                  onOpenChange(false)
                }}
              >
                <EngineIcon engine={e} className="size-32" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body-bold">{ENGINE_NAMES[e]}</span>
                  <span className="text-caption text-text-tertiary">{ENGINE_HINTS[e]}</span>
                </span>
                {e === engine && <Check className="size-20 text-text-primary" />}
              </button>
            ))}
          </div>
          <p className="text-caption text-text-tertiary">
            On-device runs on your Mac and nothing leaves it. Cloud models use your own API key, and your messages and screenshots go to that provider.
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  )
}

const Home = ({ engine, onStart, onOpen }: { engine: Engine; onStart: (text: string, fill?: boolean) => void; onOpen: (id: string) => void }) => {
  const { chats } = useRemote()
  const starters = STARTERS.filter((s) => !s.vision || engine !== "onDevice")
  return (
    <div className="flex flex-col gap-20 pb-8">
      <div className="flex flex-col gap-8">
        <p className="text-compact-bold text-text-secondary">Try</p>
        <div className="flex flex-wrap gap-8">
          {starters.map((s) => (
            <Button key={s.text} variant="secondary" size="sm" className="rounded-full pl-6" onClick={() => onStart(s.text, s.fill)}>
              <span className="inline-flex size-24 items-center justify-center rounded-full" style={{ background: s.color }}>
                <s.icon className="size-14 text-[#fff]" />
              </span>
              {s.fill ? `${s.text.trim()}…` : s.text}
            </Button>
          ))}
        </div>
      </div>
      {chats.length > 0 && (
        <section className="flex flex-col gap-6">
          <p className="text-compact-bold text-text-secondary">Chats</p>
          <div className="flex flex-col divide-y divide-border-tertiary overflow-hidden rounded-20 bg-background-secondary">
            {chats.map((chat) => (
              <button key={chat.id} type="button" className="flex items-center gap-12 px-16 py-12 text-left active:bg-background-tertiary compact:py-10" onClick={() => onOpen(chat.id)}>
                <EngineIcon engine={chat.engine} className="size-28" />
                <span className="min-w-0 flex-1 truncate text-body">{chat.title}</span>
                {STATUS_TEXT[chat.status] && <span className="text-caption-bold text-(--accent)">{STATUS_TEXT[chat.status]}</span>}
                <ChevronRight className="size-16 shrink-0 text-text-tertiary" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

const Transcript = ({ id }: { id: string }) => {
  const { send } = useRemote()
  const items = useChat(id)
  const scroller = useRef<HTMLDivElement>(null)
  const following = useRef(true)

  useEffect(() => {
    const el = scroller.current
    if (el && following.current) el.scrollTop = el.scrollHeight
  }, [items])

  const onScroll = () => {
    const el = scroller.current!
    following.current = el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_PX
  }
  const answer = (tool: string, value: Answer) => send({ t: "assistantReply", chat: id, tool, answer: value }, true)

  return (
    <div ref={scroller} onScroll={onScroll} className="flex min-h-0 flex-1 flex-col gap-12 overflow-y-auto pb-8">
      {items.map((item) => <Item key={item.id} item={item} onAnswer={answer} />)}
    </div>
  )
}

const Composer = ({ draft, setDraft, working, disabled, onSend, onStop, onFocus }: {
  draft: string
  setDraft: (text: string) => void
  working: boolean
  disabled: boolean
  onSend: () => void
  onStop: () => void
  onFocus: (focused: boolean) => void
}) => {
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = field.current!
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, MAX_COMPOSER_PX)}px`
  }, [draft])

  return (
    <div className="flex items-end gap-8">
      <Textarea
        ref={field}
        rows={1}
        value={draft}
        disabled={disabled}
        placeholder="Tell Rein what to do"
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => onFocus(true)}
        onBlur={() => onFocus(false)}
        className="min-h-44 flex-1 resize-none rounded-20 py-10"
      />
      {working ? (
        <Button size="icon-md" className="rounded-full" aria-label="Stop" onMouseDown={(e) => e.preventDefault()} onClick={onStop}><Square className="fill-current" /></Button>
      ) : (
        <Button size="icon-md" className="rounded-full" aria-label="Send" disabled={disabled || !draft.trim()} onMouseDown={(e) => e.preventDefault()} onClick={onSend}><ArrowUp /></Button>
      )}
    </div>
  )
}

export const Assistant = () => {
  const remote = useRemote()
  const engine = useEngine()
  const [chat, setChat] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [picking, setPicking] = useState(false)
  const [focused, setFocused] = useState(false)
  const area = useVisibleArea()
  const pinned = focused && area.covered

  if (!engine) return <SetupNeeded issue={remote.assistant.onDeviceIssue} />

  const summary = remote.chats.find((c) => c.id === chat)
  const working = summary?.status === "working" || summary?.status === "needsYou"

  const submit = (text: string) => {
    const id = chat ?? newChatId()
    setChat(id)
    setDraft("")
    remote.send({ t: "assistantSend", chat: id, text: text.trim(), engine }, true)
  }
  const start = (text: string, fill?: boolean) => (fill ? setDraft(text) : submit(text))
  const remove = () => {
    if (chat) remote.send({ t: "assistantDelete", chat })
    setChat(null)
  }

  return (
    <div
      className={pinned ? "fixed inset-x-0 z-50 flex flex-col gap-10 bg-background-primary px-16 pt-[calc(env(safe-area-inset-top)+8px)] pb-8" : "flex h-full flex-col gap-10"}
      style={pinned ? { top: area.top, height: area.height } : undefined}
    >
      <div className="flex items-center gap-4">
        {chat ? (
          <Button variant="ghost" size="sm" className="-ml-8 px-8" onClick={() => setChat(null)}><ChevronLeft /> Chats</Button>
        ) : (
          <h2 className="text-body-bold">Assistant</h2>
        )}
        <span className="flex-1" />
        <Button variant="secondary" size="sm" className="rounded-full pl-6" onClick={() => setPicking(true)}>
          <EngineIcon engine={engine} className="size-24" />
          {ENGINE_NAMES[engine]}
          <ChevronDown />
        </Button>
        {chat && !working && <Button variant="ghost" size="icon" aria-label="Delete chat" onClick={remove}><Trash2 /></Button>}
      </div>
      {chat ? <Transcript id={chat} /> : <div className="min-h-0 flex-1 overflow-y-auto"><Home engine={engine} onStart={start} onOpen={setChat} /></div>}
      <Composer
        draft={draft}
        setDraft={setDraft}
        working={working}
        disabled={remote.status !== "connected"}
        onSend={() => submit(draft)}
        onStop={() => chat && remote.send({ t: "assistantStop", chat }, true)}
        onFocus={setFocused}
      />
      <EnginePicker engine={engine} open={picking} onOpenChange={setPicking} />
    </div>
  )
}
