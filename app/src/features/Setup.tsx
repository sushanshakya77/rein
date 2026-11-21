import { useEffect, useState, type ReactNode } from "react"
import { Check, Copy, Download, Loader2, RotateCcw } from "lucide-react"
import { PORTS } from "shared"
import { ReinMark } from "@/components/Logo"
import { Button } from "@/components/ui/button"

// served over plain HTTP by the Mac, so it works before the phone trusts Rein's certificate; once the HTTPS
// side answers, the phone trusts it and the page hands over to the app with the pairing code
const code = new URLSearchParams(location.hash.slice(1)).get("code") ?? ""
const appUrl = `https://${location.hostname}:${PORTS.https}/${code ? `#code=${code}` : ""}`

// no-cors resolves for any answer over a trusted connection and rejects when the certificate isn't trusted
const probe = () =>
  fetch(`https://${location.hostname}:${PORTS.https}/ping?t=${Date.now()}`, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(3000) }).then(
    () => true,
    () => false,
  )

const ua = navigator.userAgent
const iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua))
const iOSOtherBrowser = iOS && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
const android = /Android/.test(ua)

const useTrust = () => {
  const [trusted, setTrusted] = useState<boolean | null>(null)
  useEffect(() => {
    let stopped = false
    const check = async () => {
      const ok = await probe()
      if (stopped) return
      setTrusted(ok)
      if (ok) location.replace(appUrl)
    }
    check()
    const timer = setInterval(check, 2000)
    // timers pause while the user is off in Settings; check the moment they come back
    const onVisible = () => document.visibilityState === "visible" && check()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [])
  return trusted
}

const useHost = () => {
  const [host, setHost] = useState("your Mac")
  useEffect(() => {
    fetch("/api/info").then((r) => r.json()).then((info: { host: string }) => setHost(info.host), () => {})
  }, [])
  return host
}

const Step = ({ n, done, title, children }: { n: number; done: boolean; title: string; children: ReactNode }) => (
  <li className="flex gap-12">
    <span className={`flex size-28 shrink-0 items-center justify-center rounded-full text-compact-bold ${done ? "bg-background-inverse text-text-inverse" : "bg-background-tertiary"}`}>
      {done ? <Check className="size-16" /> : n}
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-8 pt-2">
      <p className="text-body-bold">{title}</p>
      {children}
    </div>
  </li>
)

const Path = ({ children }: { children: ReactNode }) => <p className="text-compact text-text-secondary">{children}</p>

const IOSSteps = ({ downloaded, onDownload }: { downloaded: boolean; onDownload: () => void }) => (
  <>
    <Step n={1} done={downloaded} title="Download the certificate">
      <Button className="self-start" nativeButton={false} render={<a href="/ca.crt" onClick={onDownload} />}><Download /> Download</Button>
      <Path>Safari asks to allow a configuration profile: tap Allow.</Path>
    </Step>
    <Step n={2} done={false} title="Install it">
      <Path>Open Settings. Tap <b>Profile Downloaded</b> near the top (or General › VPN & Device Management), then <b>Install</b>.</Path>
    </Step>
    <Step n={3} done={false} title="Trust it">
      <Path>Settings › General › About › <b>Certificate Trust Settings</b>, then turn on the <b>mkcert</b> certificate.</Path>
      <Path>Come back here; Rein opens by itself.</Path>
    </Step>
  </>
)

const AndroidSteps = ({ downloaded, onDownload }: { downloaded: boolean; onDownload: () => void }) => (
  <>
    <Step n={1} done={downloaded} title="Download the certificate">
      <Button className="self-start" nativeButton={false} render={<a href="/ca.crt" onClick={onDownload} />}><Download /> Download</Button>
    </Step>
    <Step n={2} done={false} title="Install it as a CA certificate">
      <Path>Settings › search for <b>CA certificate</b> › Install anyway › pick <b>Rein-CA.crt</b>.</Path>
      <Path>Come back here; Rein opens by itself.</Path>
    </Step>
  </>
)

export const Setup = () => {
  const trusted = useTrust()
  const host = useHost()
  const [downloaded, setDownloaded] = useState(false)
  const [copied, setCopied] = useState(false)

  const copyLink = () => navigator.clipboard?.writeText(location.href).then(() => setCopied(true), () => {})

  return (
    <main className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-420 flex-col gap-24 px-24 pt-[calc(env(safe-area-inset-top)+32px)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
        <div className="flex flex-col items-center gap-12 text-center">
          <ReinMark className="size-56" />
          <h1 className="text-feature-bold">Connect to {host}</h1>
          {trusted !== false && (
            <p className="flex items-center gap-8 text-body text-text-secondary"><Loader2 className="size-16 animate-spin" /> Opening Rein…</p>
          )}
          {trusted === false && (
            <p className="text-body text-text-secondary">
              One-time setup: this phone needs to trust Rein's certificate so the remote can use a secure connection to your Mac.
            </p>
          )}
        </div>

        {trusted === false && iOSOtherBrowser && (
          <div className="flex flex-col gap-12 rounded-20 bg-background-secondary p-16">
            <p className="text-body-bold">Open this page in Safari</p>
            <p className="text-compact text-text-secondary">iPhone only installs certificates from Safari. Copy the link and paste it into Safari.</p>
            <Button variant="secondary" className="self-start" onClick={copyLink}>{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy link"}</Button>
          </div>
        )}

        {trusted === false && !iOSOtherBrowser && (
          <ol className="flex flex-col gap-20">
            {android ? (
              <AndroidSteps downloaded={downloaded} onDownload={() => setDownloaded(true)} />
            ) : (
              <IOSSteps downloaded={downloaded} onDownload={() => setDownloaded(true)} />
            )}
          </ol>
        )}

        {trusted === false && (
          <div className="flex flex-col items-center gap-8 text-center">
            <p className="text-caption text-text-tertiary">Done but still here? Safari sometimes needs a fresh start.</p>
            <Button variant="ghost" size="sm" onClick={() => location.reload()}><RotateCcw /> Reload</Button>
          </div>
        )}
      </div>
    </main>
  )
}
