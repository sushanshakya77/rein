import { useEffect, useState, type ReactNode } from "react"
import { useRemote } from "@/lib/remote"

// shared by every AppIcon on the page; null means the Mac has no app by that name
const icons = new Map<string, string | null>()
const requested = new Set<string>()

const useAppIcon = (app: string) => {
  const { send, subscribe, status } = useRemote()
  const [icon, setIcon] = useState(icons.get(app))

  useEffect(() => {
    setIcon(icons.get(app))
    return subscribe((msg) => {
      if (msg.t !== "appIcon" || msg.app !== app) return
      const url = msg.data ? `data:image/png;base64,${msg.data}` : null
      icons.set(app, url)
      setIcon(url)
    })
  }, [app, subscribe])

  useEffect(() => {
    if (status !== "connected" || icons.has(app) || requested.has(app)) return
    requested.add(app)
    send({ t: "appIcon", app })
  }, [app, status, send])

  return icon
}

// the app's real Mac icon, or the fallback while it loads and for names the Mac doesn't know
export const AppIcon = ({ app, fallback, className = "size-20" }: { app: string; fallback: ReactNode; className?: string }) => {
  const icon = useAppIcon(app)
  return icon ? <img src={icon} alt="" className={`${className} shrink-0`} /> : <>{fallback}</>
}
