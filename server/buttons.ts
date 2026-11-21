import { existsSync, readFileSync, writeFileSync } from "node:fs"
import type { CustomButton } from "shared"

export const buttonStore = (file: string) => {
  let buttons: CustomButton[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : []
  const persist = () => writeFileSync(file, JSON.stringify(buttons, null, 2))

  return {
    all: () => buttons,
    find: (id: string) => buttons.find((b) => b.id === id),
    save: (button: CustomButton) => {
      buttons = buttons.some((b) => b.id === button.id) ? buttons.map((b) => (b.id === button.id ? button : b)) : [...buttons, button]
      persist()
    },
    // buttons the phone didn't list (added meanwhile by another phone) keep their place at the end
    reorder: (ids: string[]) => {
      const rank = (b: CustomButton) => (ids.includes(b.id) ? ids.indexOf(b.id) : ids.length)
      buttons = [...buttons].sort((a, b) => rank(a) - rank(b))
      persist()
    },
    remove: (id: string) => {
      buttons = buttons.filter((b) => b.id !== id)
      persist()
    },
  }
}
