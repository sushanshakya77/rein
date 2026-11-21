import { useId, type CSSProperties, type ReactNode } from "react"
import { Bot, Sparkles } from "lucide-react"
import { siClaude, siGooglegemini, siOpenrouter } from "simple-icons"
import type { Engine } from "shared"

const LOGOS = { anthropic: siClaude, google: siGooglegemini, openrouter: siOpenrouter }
const GEMINI_GRADIENT = ["#4796E3", "#9168C0", "#D96570"]

const Circle = ({ className, style, children }: { className: string; style?: CSSProperties; children: ReactNode }) => (
  <span className={`inline-flex shrink-0 items-center justify-center rounded-full ${className}`} style={style}>{children}</span>
)

// each AI provider in its own colors; simple-icons no longer ships OpenAI's logo, so it gets its brand green instead
export const EngineIcon = ({ engine, className = "size-20" }: { engine: Engine; className?: string }) => {
  // useId's characters aren't valid in an SVG url(#…) reference
  const gradient = `gemini${useId().replace(/[^\w-]/g, "")}`
  if (engine === "onDevice")
    return (
      <Circle className={`${className} bg-[linear-gradient(135deg,#FF9F0A,#FF375F_45%,#BF5AF2_70%,#0A84FF)]`}>
        <Sparkles className="size-[58%] text-[#fff]" />
      </Circle>
    )
  if (engine === "openai")
    return (
      <Circle className={`${className} bg-[#10A37F]`}>
        <Bot className="size-[60%] text-[#fff]" />
      </Circle>
    )
  const logo = LOGOS[engine]
  return (
    <Circle className={className} style={{ background: `#${logo.hex}26` }}>
      <svg viewBox="0 0 24 24" className="size-[62%]" aria-hidden>
        {engine === "google" && (
          <defs>
            <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
              {GEMINI_GRADIENT.map((color, i) => <stop key={color} offset={i / (GEMINI_GRADIENT.length - 1)} stopColor={color} />)}
            </linearGradient>
          </defs>
        )}
        <path d={logo.path} fill={engine === "google" ? `url(#${gradient})` : `#${logo.hex}`} />
      </svg>
    </Circle>
  )
}
