import { useEffect, useState } from "react"

// Safari covers the page with the keyboard instead of shrinking it; this is the part still visible,
// so full-screen views can sit above the keys
export const useVisibleArea = () => {
  const [area, setArea] = useState({ top: 0, height: innerHeight, covered: false })
  useEffect(() => {
    const vv = visualViewport
    if (!vv) return
    const update = () => setArea({ top: vv.offsetTop, height: vv.height, covered: innerHeight - vv.height > 120 })
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
    }
  }, [])
  return area
}
