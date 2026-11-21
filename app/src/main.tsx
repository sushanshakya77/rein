import { createRoot } from "react-dom/client"
import "@/index.css"
import { Toaster, ToastProvider } from "@/components/ui/toast"
import { RemoteProvider } from "@/lib/remote"
import { App } from "./App"

createRoot(document.getElementById("root")!).render(
  <ToastProvider>
    <RemoteProvider>
      <App />
      <Toaster className="top-[calc(env(safe-area-inset-top)+8px)] right-16 bottom-auto left-16 w-auto max-w-none" />
    </RemoteProvider>
  </ToastProvider>,
)
