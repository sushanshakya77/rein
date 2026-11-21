import { createRoot } from "react-dom/client"
import "@/index.css"
import { Setup } from "./features/Setup"

document.documentElement.classList.toggle("dark", matchMedia("(prefers-color-scheme: dark)").matches)

createRoot(document.getElementById("root")!).render(<Setup />)
