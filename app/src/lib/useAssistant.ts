import { useEffect, useState } from "react"
import type { AssistantItem, Engine } from "shared"
import { useRemote } from "./remote"
import { useSettings } from "./useSettings"

export const ENGINE_NAMES: Record<Engine, string> = {
  onDevice: "On-device",
  anthropic: "Claude",
  openai: "OpenAI",
  google: "Gemini",
  openrouter: "OpenRouter",
}

const upsert = (items: AssistantItem[], item: AssistantItem) =>
  items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item]

export const useChat = (id: string) => {
  const { send, subscribe, status } = useRemote()
  const [items, setItems] = useState<AssistantItem[]>([])

  useEffect(() => {
    setItems([])
    return subscribe((msg) => {
      if (msg.t === "assistantChat" && msg.chat.id === id) setItems(msg.chat.items)
      if (msg.t === "assistantItem" && msg.chat === id) setItems((list) => upsert(list, msg.item))
      if (msg.t === "assistantDelta" && msg.chat === id)
        setItems((list) => list.map((i) => (i.id === msg.id && i.kind === "text" ? { ...i, text: i.text + msg.text } : i)))
    })
  }, [id, subscribe])

  // a reconnect may have missed items, so the Mac sends the whole chat again
  useEffect(() => {
    if (status === "connected") send({ t: "assistantOpen", chat: id })
  }, [id, status, send])

  return items
}

// the chosen engine if the Mac still offers it; otherwise the first one it has, on-device ahead of cloud
export const useEngine = () => {
  const { assistant } = useRemote()
  const { assistantEngine } = useSettings()
  if (assistantEngine && assistant.engines.includes(assistantEngine)) return assistantEngine
  return assistant.engines[0] ?? null
}

export const newChatId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
