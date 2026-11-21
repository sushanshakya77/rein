import { useEffect, useState } from "react"
import { Laptop, Loader2 } from "lucide-react"
import { motion } from "motion/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ReinMark, ReinWordmark } from "@/components/Logo"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { platform, type Mac } from "@/lib/platform"
import { useRemote, type Status } from "@/lib/remote"

// served by the Mac over HTTPS, the PWA already knows which Mac it belongs to
const servedByMac = !platform.native && location.protocol === "https:"
const SEARCH_MS = 8000

const MESSAGES: Partial<Record<Status, string>> = {
  rejected: "That code didn't work. The code is in Rein's menu on your Mac, under Connect a phone…",
  locked: "Too many wrong codes. Wait a minute, then try again.",
  codeChanged: "The code on your Mac changed. Enter the new one.",
}

const useDiscovery = () => {
  const [macs, setMacs] = useState<Mac[]>([])
  const [searching, setSearching] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setSearching(false), SEARCH_MS)
    const stop = platform.discover?.(setMacs)
    return () => {
      clearTimeout(timer)
      stop?.()
    }
  }, [])
  return { macs, searching }
}

const useServingMac = () => {
  const [host, setHost] = useState<string | null>(null)
  useEffect(() => {
    if (!servedByMac) return
    fetch("/api/info").then((r) => r.json()).then((info: { host: string }) => setHost(info.host), () => {})
  }, [])
  return host
}

export const Connect = () => {
  const remote = useRemote()
  const discovery = useDiscovery()
  const servingHost = useServingMac()
  const [ip, setIp] = useState(remote.mac?.ip ?? (platform.native ? "" : location.hostname))
  const [name, setName] = useState(remote.mac?.name ?? "")
  const [code, setCode] = useState("")
  const message = MESSAGES[remote.status]

  const pick = (mac: Mac) => {
    setIp(mac.ip)
    setName(mac.name)
  }
  const submit = (value = code) => ip && value.length === 6 && remote.pair({ ip, name: servingHost ?? (name || ip), code: value })
  const host = servingHost ?? (remote.mac?.name || "your Mac")

  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto flex h-full max-w-420 flex-col justify-center gap-24 p-24"
    >
      <div className="flex flex-col items-center gap-12 text-center">
        {/* the dial turns up as the screen appears: the brand's one motion */}
        <motion.div initial={{ rotate: -120 }} animate={{ rotate: 0 }} transition={{ type: "spring", stiffness: 120, damping: 14 }}>
          <ReinMark className="size-72" />
        </motion.div>
        <h1>
          <ReinWordmark className="h-36" />
        </h1>
        <p className={`text-body ${message ? "text-text-negative" : "text-text-secondary"}`}>
          {message ?? (servedByMac ? `Enter the 6-digit code shown on ${host}.` : "Open Rein on your Mac, then enter its 6-digit code.")}
        </p>
      </div>

      {platform.discover && (
        <div className="flex flex-col gap-8">
          <p className="flex items-center gap-8 text-compact-bold text-text-secondary">
            Macs on this Wi-Fi {discovery.searching && !discovery.macs.length && <Loader2 className="size-14 animate-spin" />}
          </p>
          {!discovery.searching && !discovery.macs.length && (
            <p className="text-compact text-text-tertiary">None found. Is Rein running on a Mac on the same Wi-Fi? You can also type its IP below.</p>
          )}
          {discovery.macs.map((mac) => (
            <Button key={mac.ip} variant={mac.ip === ip ? "primary" : "secondary"} className="justify-start" onClick={() => pick(mac)}>
              <Laptop /> {mac.name} <span className="ml-auto text-caption opacity-60">{mac.ip}</span>
            </Button>
          ))}
        </div>
      )}

      {!servedByMac && (
        <Input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="Mac IP address, e.g. 192.168.1.20" inputMode="decimal" />
      )}

      <InputOTP length={6} value={code} onValueChange={setCode} onValueComplete={submit} validationType="numeric" className="justify-center">
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, i) => <InputOTPSlot key={i} autoFocus={servedByMac && i === 0} aria-invalid={!!message || undefined} />)}
        </InputOTPGroup>
      </InputOTP>

      <Button size="lg" disabled={!ip || code.length !== 6} onClick={() => submit()}>Connect</Button>
    </motion.main>
  )
}
