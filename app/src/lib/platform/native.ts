import { registerPlugin, type PluginListenerHandle } from "@capacitor/core"
import { Clipboard } from "@capacitor/clipboard"
import { Haptics, ImpactStyle } from "@capacitor/haptics"
import { KeepAwake } from "@capacitor-community/keep-awake"
import { Keyboard } from "@capacitor/keyboard"
import { StatusBar, Style } from "@capacitor/status-bar"
import { PORTS } from "shared"
import type { Mac, Platform, Rotation } from "./types"

type Events = {
  open: Record<string, never>
  message: { text: string }
  close: { code: number }
  macs: { macs: Mac[] }
  volumeButton: { direction: "up" | "down" }
  motion: Rotation
}

type RemotePlugin = {
  connect: (options: { url: string }) => Promise<void>
  send: (options: { text: string }) => Promise<void>
  close: () => Promise<void>
  startDiscovery: () => Promise<void>
  stopDiscovery: () => Promise<void>
  startVolumeButtons: () => Promise<void>
  stopVolumeButtons: () => Promise<void>
  startMotion: () => Promise<void>
  stopMotion: () => Promise<void>
  addListener: <E extends keyof Events>(event: E, handler: (data: Events[E]) => void) => Promise<PluginListenerHandle>
}

const Remote = registerPlugin<RemotePlugin>("Remote")

const listen = <E extends keyof Events>(event: E, handler: (data: Events[E]) => void) => {
  const handle = Remote.addListener(event, handler)
  return () => void handle.then((h) => h.remove())
}

export const native: Platform = {
  native: true,
  socketUrl: (ip) => `ws://${ip}:${PORTS.http}/ws`,
  connect: (url, { onOpen, onMessage, onClose }) => {
    const unsubscribe = [
      listen("open", onOpen),
      listen("message", ({ text }) => onMessage(text)),
      listen("close", ({ code }) => {
        unsubscribe.forEach((off) => off())
        onClose(code)
      }),
    ]
    Remote.connect({ url })
    return { send: (text) => void Remote.send({ text }), close: () => void Remote.close() }
  },
  discover: (onFound) => {
    const off = listen("macs", ({ macs }) => onFound(macs))
    Remote.startDiscovery()
    return () => {
      off()
      Remote.stopDiscovery()
    }
  },
  onVolumeButton: (handler) => {
    const off = listen("volumeButton", ({ direction }) => handler(direction))
    Remote.startVolumeButtons()
    return () => {
      off()
      Remote.stopVolumeButtons()
    }
  },
  startMotion: async (handler) => {
    const off = listen("motion", handler)
    await Remote.startMotion()
    return () => {
      off()
      Remote.stopMotion()
    }
  },
  haptic: () => void Haptics.impact({ style: ImpactStyle.Light }),
  copy: (text) => Clipboard.write({ string: text }),
  keepAwake: () => {
    KeepAwake.keepAwake()
    Keyboard.setAccessoryBarVisible({ isVisible: false })
  },
  setDark: (dark) => void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }),
}
