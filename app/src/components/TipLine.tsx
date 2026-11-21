import type { ReactNode } from "react"
import { Lightbulb, X } from "lucide-react"

export const TipLine = ({ children, onDismiss, className = "" }: { children: ReactNode; onDismiss: () => void; className?: string }) => (
  <div className={`flex items-center gap-8 rounded-12 bg-background-tertiary px-12 py-8 text-caption ${className}`}>
    <Lightbulb className="size-14 shrink-0 opacity-60" />
    <span className="flex-1">{children}</span>
    <button type="button" aria-label="Got it" className="opacity-60" onClick={onDismiss}><X className="size-14" /></button>
  </div>
)
