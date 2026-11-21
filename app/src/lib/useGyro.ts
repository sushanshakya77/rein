import { useEffect, useRef, useState } from "react"
import { platform } from "./platform"
import { useRemote } from "./remote"
import { getSettings } from "./useSettings"

const DEAD_ZONE = 3
const PIXELS_PER_DEGREE = 20

export const useGyro = () => {
  const remote = useRemote()
  const [on, setOn] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  const last = useRef(0)

  const toggle = async () => {
    if (stop.current) {
      stop.current()
      stop.current = null
      return setOn(false)
    }
    last.current = 0
    stop.current = await platform.startMotion(({ yaw, pitch }) => {
      const now = performance.now()
      const dt = last.current ? Math.min((now - last.current) / 1000, 0.05) : 0.016
      last.current = now
      const k = getSettings().gyroSpeed * PIXELS_PER_DEGREE * dt
      const dx = Math.abs(yaw) > DEAD_ZONE ? -yaw * k : 0
      const dy = Math.abs(pitch) > DEAD_ZONE ? -pitch * k : 0
      if (dx || dy) remote.move(dx, dy)
    })
    setOn(true)
  }

  useEffect(() => () => stop.current?.(), [])

  return { on, toggle }
}
