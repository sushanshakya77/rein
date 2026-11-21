export type SocketHandlers = {
  onOpen: () => void
  onMessage: (data: string) => void
  onClose: (code: number) => void
}

export type Socket = { send: (data: string) => void; close: () => void }

export type Mac = { name: string; ip: string }

export type Rotation = { yaw: number; pitch: number }

export type Unsubscribe = () => void

export type Platform = {
  native: boolean
  socketUrl: (ip: string) => string
  connect: (url: string, handlers: SocketHandlers) => Socket
  discover?: (onFound: (macs: Mac[]) => void) => Unsubscribe
  onVolumeButton?: (handler: (direction: "up" | "down") => void) => Unsubscribe
  startMotion: (handler: (rate: Rotation) => void) => Promise<Unsubscribe>
  haptic: () => void
  copy: (text: string) => Promise<void>
  keepAwake: () => void
  setDark?: (dark: boolean) => void
}
