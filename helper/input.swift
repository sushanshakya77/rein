import AppKit
import ApplicationServices

let source = CGEventSource(stateID: .hidSystemState)
var held: CGMouseButton?
var scrollRemainder = (x: 0.0, y: 0.0)

let keyCodes: [String: CGKeyCode] = [
  "a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5, "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12,
  "w": 13, "e": 14, "r": 15, "y": 16, "t": 17, "1": 18, "2": 19, "3": 20, "4": 21, "6": 22, "5": 23,
  "=": 24, "9": 25, "7": 26, "-": 27, "8": 28, "0": 29, "]": 30, "o": 31, "u": 32, "[": 33, "i": 34,
  "p": 35, "l": 37, "j": 38, "'": 39, "k": 40, ";": 41, "\\": 42, ",": 43, "/": 44, "n": 45, "m": 46,
  ".": 47, "`": 50,
  "return": 36, "tab": 48, "space": 49, "delete": 51, "escape": 53, "forwardDelete": 117,
  "home": 115, "end": 119, "pageUp": 116, "pageDown": 121,
  "left": 123, "right": 124, "down": 125, "up": 126,
  "f1": 122, "f2": 120, "f3": 99, "f4": 118, "f5": 96, "f6": 97, "f7": 98, "f8": 100,
  "f9": 101, "f10": 109, "f11": 103, "f12": 111,
]

let modifierFlags: [String: CGEventFlags] = [
  "cmd": .maskCommand, "alt": .maskAlternate, "ctrl": .maskControl, "shift": .maskShift,
]

// NX_KEYTYPE_* values from IOKit/hidsystem/ev_keymap.h
let mediaKeys: [String: Int] = [
  "volUp": 0, "volDown": 1, "brightUp": 2, "brightDown": 3, "mute": 7, "play": 16, "next": 17, "prev": 18,
]

let emit = { (message: [String: Any]) in
  guard let data = try? JSONSerialization.data(withJSONObject: message) else { return }
  FileHandle.standardOutput.write(data + Data("\n".utf8))
}

let post = { (event: CGEvent?) in event?.post(tap: .cghidEventTap) }

let cursor = { CGEvent(source: nil)?.location ?? .zero }

let displays = { () -> [CGRect] in
  var count: UInt32 = 0
  CGGetActiveDisplayList(0, nil, &count)
  var ids = [CGDirectDisplayID](repeating: 0, count: Int(count))
  CGGetActiveDisplayList(count, &ids, &count)
  return ids.map(CGDisplayBounds)
}

let clampToScreens = { (from: CGPoint, to: CGPoint) -> CGPoint in
  let screens = displays()
  if screens.contains(where: { $0.contains(to) }) { return to }
  guard let home = screens.first(where: { $0.contains(from) }) ?? screens.first else { return to }
  return CGPoint(x: min(max(to.x, home.minX), home.maxX - 1), y: min(max(to.y, home.minY), home.maxY - 1))
}

let moveTo = { (to: CGPoint, dx: Double, dy: Double) in
  let type: CGEventType = held == .left ? .leftMouseDragged : held == .right ? .rightMouseDragged : .mouseMoved
  let event = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: to, mouseButton: held ?? .left)
  event?.setIntegerValueField(.mouseEventDeltaX, value: Int64(dx))
  event?.setIntegerValueField(.mouseEventDeltaY, value: Int64(dy))
  post(event)
}

let move = { (dx: Double, dy: Double) in
  let from = cursor()
  moveTo(clampToScreens(from, CGPoint(x: from.x + dx, y: from.y + dy)), dx, dy)
}

// x and y are fractions of the display; warping first means a click sent right after lands here, not
// wherever the cursor was before the posted move is processed
// display 0 is the main display: the assistant's screenshots only know that one
let point = { (display: CGDirectDisplayID, x: Double, y: Double) in
  let bounds = CGDisplayBounds(display == 0 ? CGMainDisplayID() : display)
  let from = cursor()
  let to = CGPoint(x: bounds.minX + min(max(x, 0), 1) * (bounds.width - 1), y: bounds.minY + min(max(y, 0), 1) * (bounds.height - 1))
  CGWarpMouseCursorPosition(to)
  moveTo(to, to.x - from.x, to.y - from.y)
}

let button = { (button: CGMouseButton, down: Bool, clickCount: Int) in
  let type: CGEventType = button == .left ? (down ? .leftMouseDown : .leftMouseUp) : (down ? .rightMouseDown : .rightMouseUp)
  let event = CGEvent(mouseEventSource: source, mouseType: type, mouseCursorPosition: cursor(), mouseButton: button)
  event?.setIntegerValueField(.mouseEventClickState, value: Int64(clickCount))
  post(event)
  held = down ? button : nil
}

// click count arrives already incremented by the phone, so a double-click is a second pair with count 2
let click = { (target: CGMouseButton, count: Int) in
  button(target, true, count)
  button(target, false, count)
}

// pixel scroll deltas are integers, so carry the fractional part into the next event
let scroll = { (dx: Double, dy: Double) in
  let x = dx + scrollRemainder.x
  let y = dy + scrollRemainder.y
  scrollRemainder = (x - x.rounded(.towardZero), y - y.rounded(.towardZero))
  post(CGEvent(scrollWheelEvent2Source: source, units: .pixel, wheelCount: 2, wheel1: Int32(y), wheel2: Int32(x), wheel3: 0))
}

let key = { (name: String, mods: [String]) in
  let lower = name.count == 1 ? name.lowercased() : name
  guard let code = keyCodes[lower] else { return }
  var flags = mods.reduce(CGEventFlags()) { $0.union(modifierFlags[$1] ?? []) }
  if name.count == 1, name != lower { flags.insert(.maskShift) }
  for down in [true, false] {
    let event = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: down)
    event?.flags = flags
    post(event)
  }
}

let type = { (text: String) in
  for character in text {
    if character == "\n" {
      key("return", [])
      continue
    }
    var units = Array(String(character).utf16)
    for down in [true, false] {
      let event = CGEvent(keyboardEventSource: source, virtualKey: 0, keyDown: down)
      event?.keyboardSetUnicodeString(stringLength: units.count, unicodeString: &units)
      post(event)
    }
  }
}

let media = { (name: String) in
  guard let code = mediaKeys[name] else { return }
  for down in [true, false] {
    let state = down ? 0xa : 0xb
    let event = NSEvent.otherEvent(
      with: .systemDefined, location: .zero, modifierFlags: NSEvent.ModifierFlags(rawValue: UInt(state << 8)),
      timestamp: 0, windowNumber: 0, context: nil, subtype: 8, data1: (code << 16) | (state << 8), data2: -1)
    post(event?.cgEvent)
  }
}

let regularApps = { NSWorkspace.shared.runningApplications.filter { $0.activationPolicy == .regular } }

var pasteboardCount = NSPasteboard.general.changeCount
var trusted = AXIsProcessTrusted()

let setClipboard = { (text: String) in
  let board = NSPasteboard.general
  board.clearContents()
  board.setString(text, forType: .string)
  pasteboardCount = board.changeCount
}

let mouseButton = { (value: Any?) -> CGMouseButton in value as? String == "right" ? .right : .left }

let appFolders = ["/Applications", "/Applications/Utilities", "/System/Applications", "/System/Applications/Utilities", NSHomeDirectory() + "/Applications"]
let iconSize = 64

// the phone shows these beside app names; a running app's own icon also covers apps installed elsewhere
let appIcon = { (name: String) in
  let running = regularApps().first { $0.localizedName?.caseInsensitiveCompare(name) == .orderedSame }
  let path = appFolders.map { "\($0)/\(name).app" }.first { FileManager.default.fileExists(atPath: $0) }
  // Safari and other system apps are symlinks in /Applications, which would add an alias arrow to the icon
  let resolved = path.map { URL(fileURLWithPath: $0).resolvingSymlinksInPath().path }
  guard let image = running?.icon ?? resolved.map({ NSWorkspace.shared.icon(forFile: $0) }),
        let rep = NSBitmapImageRep(
          bitmapDataPlanes: nil, pixelsWide: iconSize, pixelsHigh: iconSize, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
          isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
  else { return emit(["t": "icon", "app": name]) }
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  image.draw(in: NSRect(x: 0, y: 0, width: iconSize, height: iconSize))
  NSGraphicsContext.restoreGraphicsState()
  guard let png = rep.representation(using: .png, properties: [:]) else { return emit(["t": "icon", "app": name]) }
  emit(["t": "icon", "app": name, "data": png.base64EncodedString()])
}

let handle = { (line: String) in
  guard let data = line.data(using: .utf8),
        let message = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
        let command = message["t"] as? String else { return }
  let number = { (field: String) in (message[field] as? NSNumber)?.doubleValue ?? 0 }
  let string = { (field: String) in message[field] as? String ?? "" }

  switch command {
  case "move": move(number("dx"), number("dy"))
  case "point": point(CGDirectDisplayID(number("display")), number("x"), number("y"))
  case "button": button(mouseButton(message["button"]), message["down"] as? Bool ?? false, 1)
  case "click": click(mouseButton(message["button"]), max(1, Int(number("count"))))
  case "scroll": scroll(number("dx"), number("dy"))
  case "key": key(string("key"), message["mods"] as? [String] ?? [])
  case "text": type(string("text"))
  case "media": media(string("key"))
  case "setClipboard": DispatchQueue.main.async { setClipboard(string("text")) }
  case "apps": DispatchQueue.main.async { emit(["t": "apps", "running": regularApps().compactMap(\.localizedName)]) }
  case "activate": DispatchQueue.main.async { regularApps().first { $0.localizedName == string("app") }?.activate() }
  case "quit": DispatchQueue.main.async { regularApps().first { $0.localizedName == string("app") }?.terminate() }
  case "icon": DispatchQueue.main.async { appIcon(string("app")) }
  default: break
  }
}

let watch = {
  let board = NSPasteboard.general
  if board.changeCount != pasteboardCount {
    pasteboardCount = board.changeCount
    if let text = board.string(forType: .string) { emit(["t": "clipboard", "text": text]) }
  }
  let nowTrusted = AXIsProcessTrusted()
  if nowTrusted != trusted {
    trusted = nowTrusted
    emit(["t": "accessibility", "trusted": trusted])
  }
}

// inside the Mac app, its Welcome window asks for access at the right moment instead of a prompt at every start
let promptKey = kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String
let prompt = ProcessInfo.processInfo.environment["RM_LAUNCHER"] != "1"
trusted = AXIsProcessTrustedWithOptions([promptKey: prompt] as CFDictionary)
emit(["t": "accessibility", "trusted": trusted])

Thread {
  while let line = readLine() { handle(line) }
  exit(0)
}.start()

Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { _ in watch() }
RunLoop.main.run()
