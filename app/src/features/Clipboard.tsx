import { useState } from "react"
import { ClipboardCopy, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import { platform } from "@/lib/platform"
import { useRemote } from "@/lib/remote"

export const Clipboard = () => {
  const remote = useRemote()
  const toast = useToast()
  const [text, setText] = useState("")
  const [pasteNow, setPasteNow] = useState(true)

  const sendToMac = () => {
    remote.send({ t: "setClipboard", text }, true)
    if (pasteNow) setTimeout(() => remote.send({ t: "key", key: "v", mods: ["cmd"] }), 100)
    toast.add({ title: pasteNow ? "Pasted on your Mac" : "Copied to your Mac" })
    setText("")
  }

  const copyFromMac = () =>
    platform
      .copy(remote.clipboard)
      .then(() => toast.add({ title: "Copied to your phone" }))
      .catch(() => toast.add({ title: "Couldn't copy", description: "Long-press the text to copy it instead." }))

  return (
    <div className="flex h-full flex-col gap-16 overflow-y-auto pb-16">
      <section className="flex flex-col gap-8">
        <p className="text-compact-bold text-text-secondary">Phone → Mac</p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste or type text to send…" className="min-h-120" />
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-8">
            <Switch checked={pasteNow} onCheckedChange={setPasteNow} /> Paste immediately
          </Label>
          <Button disabled={!text} onClick={sendToMac}><Send /> Send</Button>
        </div>
      </section>
      <section className="flex flex-col gap-8">
        <p className="text-compact-bold text-text-secondary">Mac → Phone</p>
        <Card className="gap-4">
          <CardTitle>Mac clipboard</CardTitle>
          <CardDescription className="line-clamp-6 select-text whitespace-pre-wrap break-words">
            {remote.clipboard || "Copy something on your Mac and it shows up here."}
          </CardDescription>
        </Card>
        <Button variant="secondary" disabled={!remote.clipboard} onClick={copyFromMac}><ClipboardCopy /> Copy to phone</Button>
      </section>
    </div>
  )
}
