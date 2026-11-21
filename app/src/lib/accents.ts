// the highlight color; Ink keeps yea-ui's own black-or-white, the others replace its "inverse" token so
// primary buttons, switches, sliders and the active tab follow the choice
export const ACCENTS: Record<string, { label: string; hex: string; hsl?: string }> = {
  neutral: { label: "Ink", hex: "" },
  signal: { label: "Signal", hex: "#FF5A1F", hsl: "16 100% 56%" },
  blue: { label: "Blue", hex: "#3B82F6", hsl: "217 91% 60%" },
  green: { label: "Green", hex: "#16A34A", hsl: "142 76% 36%" },
  purple: { label: "Purple", hex: "#9333EA", hsl: "271 81% 56%" },
  pink: { label: "Pink", hex: "#DB2777", hsl: "330 81% 50%" },
}

export const applyAccent = (name: string) => {
  const root = document.documentElement.style
  const hsl = ACCENTS[name]?.hsl
  if (!hsl) {
    ;["--background-inverse", "--background-inverse-hover", "--text-inverse"].forEach((v) => root.removeProperty(v))
    return root.setProperty("--accent", "hsl(var(--text-primary))")
  }
  root.setProperty("--background-inverse", hsl)
  root.setProperty("--background-inverse-hover", hsl)
  root.setProperty("--text-inverse", "0 0% 100%")
  root.setProperty("--accent", `hsl(${hsl})`)
}
