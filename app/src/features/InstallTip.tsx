import { useEffect, useState } from "react"
import { Share, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { platform } from "@/lib/platform"
import { useRemote } from "@/lib/remote"
import { useTip } from "@/lib/useTip"

type InstallPrompt = Event & { prompt: () => Promise<void> }

const standalone = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))

// Android offers its own install prompt; iOS has none, so Safari gets written steps instead
const useInstallPrompt = () => {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  useEffect(() => {
    const capture = (e: Event) => {
      e.preventDefault()
      setPrompt(e as InstallPrompt)
    }
    addEventListener("beforeinstallprompt", capture)
    return () => removeEventListener("beforeinstallprompt", capture)
  }, [])
  return prompt
}

export const InstallTip = () => {
  const remote = useRemote()
  const tip = useTip("install")
  const prompt = useInstallPrompt()
  if (platform.native || standalone() || !tip.show || (!iOS && !prompt)) return null

  return (
    <div className="flex items-start gap-10 rounded-16 bg-background-tertiary p-12 text-compact">
      <Share className="mt-2 size-18 shrink-0" />
      <div className="flex flex-1 flex-col gap-8">
        {iOS ? (
          <span>
            <b>Share › Add to Home Screen</b> for a full-screen remote. Enter <b className="tabular-nums">{remote.mac?.code}</b> once more there.
          </span>
        ) : (
          <>
            <span>Install Rein as an app for a full-screen remote.</span>
            <Button size="sm" className="self-start" onClick={() => prompt?.prompt().then(tip.dismiss)}>Install</Button>
          </>
        )}
      </div>
      <button type="button" aria-label="Dismiss" className="text-text-tertiary" onClick={tip.dismiss}><X className="size-16" /></button>
    </div>
  )
}
