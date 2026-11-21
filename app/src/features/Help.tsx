const GUIDE: { title: string; items: [string, string][] }[] = [
  {
    title: "Trackpad",
    items: [
      ["One finger", "Move the pointer; faster swipes go further"],
      ["Tap", "Click · tap twice to double-click"],
      ["Two-finger tap or long-press", "Right-click"],
      ["Two fingers", "Scroll; a flick keeps it going"],
      ["Pinch", "Zoom in or out (⌘+ / ⌘−)"],
      ["Double-tap and hold, then move", "Drag, e.g. a window or a text selection"],
      ["Three fingers", "Drag"],
      ["Hold Left", "Latch the button down for long drags; tap Left to let go"],
      ["Gyro button", "Point by tilting the phone"],
    ],
  },
  {
    title: "Screen",
    items: [
      ["Tap", "Click right where you tap · tap twice to double-click"],
      ["Long-press", "Right-click there"],
      ["Pinch", "Zoom the picture; one finger then moves around it"],
      ["Two fingers", "Scroll the Mac"],
      ["Double-tap and hold, then move", "Drag"],
      ["⤢", "Full screen; turn the phone sideways for a bigger picture"],
    ],
  },
  {
    title: "Typing",
    items: [
      ["⌨", "Opens your phone keyboard; everything you type goes to the Mac"],
      ["⌘ ⌥ ⌃ ⇧", "Latch a modifier for the next key, e.g. ⌘ then C to copy"],
      ["⋯", "F-keys, navigation keys and common shortcuts"],
      ["Mic on the keyboard", "Dictate to the Mac"],
    ],
  },
  {
    title: "Terminal",
    items: [
      ["ctrl", "Latch, then a letter: ctrl, c sends ^C"],
      ["A− / A+", "Text size"],
      ["Leaving the tab", "Keeps the session; it's still there when you come back"],
      ["claude remote-control", "If you use Claude Code, run this to continue in the Claude app on your phone"],
    ],
  },
  {
    title: "Actions",
    items: [
      ["Tap a button", "Run it"],
      ["Hold a button", "Edit, recolor or delete it"],
      ["Recent", "Copies of what you used last; nothing else moves"],
    ],
  },
  {
    title: "Assistant",
    items: [
      ["Ask in plain words", "\"Set the volume to 20\", \"open my Downloads\", \"make a button that locks the Mac\""],
      ["Allow / Deny", "Anything that clicks, types, quits or runs asks you first"],
      ["Always", "Stop asking for that kind of action in this chat"],
      ["Model", "On-device stays on your Mac. A cloud model uses your own API key and sees your messages and screenshots"],
      ["Set up", "On the Mac: Rein in the menu bar › AI…"],
    ],
  },
  {
    title: "Volume",
    items: [
      ["− / +", "Hold to keep changing"],
      ["The percentage", "Slider and mute"],
      ["iPhone side buttons", "Mac volume or slides, in the iPhone app (Settings)"],
    ],
  },
]

export const Help = () => (
  <div className="flex flex-col gap-20 pb-16">
    {GUIDE.map(({ title, items }) => (
      <section key={title} className="flex flex-col gap-6">
        <p className="text-compact-bold text-text-secondary">{title}</p>
        <dl className="flex flex-col divide-y divide-border-tertiary rounded-16 bg-background-secondary px-12">
          {items.map(([gesture, meaning]) => (
            <div key={gesture} className="flex gap-12 py-10">
              <dt className="w-128 shrink-0 text-compact-bold">{gesture}</dt>
              <dd className="text-compact text-text-secondary">{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    ))}
  </div>
)
