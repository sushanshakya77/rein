import { useRef } from "react"

// invisible padding so iOS still reports Backspace on an "empty" field; zero-width spaces can be
// stripped wherever the caret put new text, unlike ordinary spaces
const PAD = "​"
const SENTINEL = PAD.repeat(2)

// props for a textarea that streams what's typed into it instead of keeping it
export const useLiveTyping = (onText: (text: string) => void, onDelete: (count: number) => void) => {
  const ref = useRef<HTMLTextAreaElement>(null)
  const composing = useRef(false)

  const reset = () => {
    const el = ref.current
    if (!el) return
    el.value = SENTINEL
    el.setSelectionRange(SENTINEL.length, SENTINEL.length)
  }

  const flush = () => {
    const el = ref.current
    if (!el || composing.current) return
    const typed = el.value.replaceAll(PAD, "")
    const removed = SENTINEL.length - (el.value.length - typed.length)
    if (typed) onText(typed)
    else if (removed > 0) onDelete(removed)
    reset()
  }

  return {
    ref,
    defaultValue: SENTINEL,
    autoCapitalize: "off",
    autoCorrect: "off",
    spellCheck: false,
    onInput: flush,
    onFocus: reset,
    onCompositionStart: () => {
      composing.current = true
    },
    onCompositionEnd: () => {
      composing.current = false
      flush()
    },
  }
}
