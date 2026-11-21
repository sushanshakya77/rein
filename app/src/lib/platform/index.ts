import { Capacitor } from "@capacitor/core"
import { native } from "./native"
import { web } from "./web"

export type { Mac, Platform } from "./types"

export const platform = Capacitor.isNativePlatform() ? native : web
