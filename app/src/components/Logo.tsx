import { cn } from "@/lib/utils"

// generated from brand/rein-symbol-color.svg and brand/rein-wordmark.svg; the knob and letters take
// currentColor so they follow the theme, the indicator keeps the brand's Signal orange
const SIGNAL = "#FF5A1F"

export const ReinMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 256 256" className={cn("size-48", className)} aria-hidden="true">
    <path fill="currentColor" d="M32,128 A96,96 0 1 0 224,128 A96,96 0 1 0 32,128 Z" />
    <path fill={SIGNAL} d="M167.6,105.37 L185.98,86.99 A12,12 0 0 0 169.01,70.02 L150.63,88.4 A12,12 0 0 0 167.6,105.37 Z" />
  </svg>
)

export const ReinWordmark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 439 256" className={cn("h-32", className)} fill="currentColor" role="img" aria-label="Rein">
    <path fillRule="evenodd" d="M4,40 H36 V208 H4 Z" />
    <path fillRule="evenodd" d="M4,40 H60 A48,48 0 0 1 60,136 H4 Z M36,72 H60 A16,16 0 0 1 60,104 H36 Z" />
    <path fillRule="evenodd" d="M50,120 H85.6 L128.52,208 H92.92 Z" />
    <path fillRule="evenodd" d="M244.36,191.84 A62,62 0 1 1 260.42,164 L228.24,164 A32,32 0 1 0 223.15,170.63 Z" />
    <path fillRule="evenodd" d="M160.52,140 H246.52 V164 H160.52 Z" />
    <path fillRule="evenodd" d="M280.52,88 H312.52 V208 H280.52 Z" />
    <path fillRule="evenodd" d="M277.52,54 A19,19 0 1 0 315.52,54 A19,19 0 1 0 277.52,54 Z" />
    <path fillRule="evenodd" d="M330.52,208 V140 A52,52 0 0 1 434.52,140 V208 H402.52 V140 A20,20 0 0 0 362.52,140 V208 Z" />
    <path fillRule="evenodd" d="M330.52,88 H362.52 V208 H330.52 Z" />
  </svg>
)
