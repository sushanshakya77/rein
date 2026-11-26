import AppKit
import ApplicationServices
import CoreImage.CIFilterBuiltins
import Security
import ServiceManagement
import SwiftUI

struct Status: Decodable {
  let host: String
  let ip: String
  let code: String
  let setupUrl: String
  let clients: [String]
  let accessibility: Bool
  let screenAccess: Bool
  let https: Bool
  let mcpUrl: String?
  let mcpToken: String?
}

@MainActor
final class Server: ObservableObject {
  static let shared = Server()

  @Published var status: Status?
  @Published private(set) var paused = UserDefaults.standard.bool(forKey: "paused")
  private var process: Process?
  private var input: FileHandle?
  private var buffer = Data()
  private var stopping = false

  private init() {
    if !paused { start() }
  }

  func start() {
    guard let resources = Bundle.main.resourceURL else { return }
    let proc = Process()
    proc.executableURL = resources.appendingPathComponent("node")
    proc.arguments = [resources.appendingPathComponent("server.mjs").path]
    var env = ProcessInfo.processInfo.environment
    env["RM_LAUNCHER"] = "1"
    env["RM_HELPER"] = resources.appendingPathComponent("input").path
    env["RM_PWA_DIR"] = resources.appendingPathComponent("pwa").path
    env["RM_MKCERT"] = resources.appendingPathComponent("mkcert").path
    // apps launched from Finder don't inherit the shell PATH; the Terminal tab and shell buttons need it
    env["PATH"] = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
    proc.environment = env

    let stdout = Pipe()
    let stdin = Pipe()
    proc.standardOutput = stdout
    proc.standardInput = stdin
    stdout.fileHandleForReading.readabilityHandler = { [weak self] handle in
      let data = handle.availableData
      Task { @MainActor in self?.receive(data) }
    }
    proc.terminationHandler = { [weak self] ended in
      Task { @MainActor in
        // a paused or replaced server must not be brought back
        guard let self, !self.stopping, self.process === ended else { return }
        self.status = nil
        try? await Task.sleep(for: .seconds(1))
        self.start()
      }
    }
    try? proc.run()
    process = proc
    input = stdin.fileHandleForWriting
    sendKeys(AIKeys.shared.keys)
  }

  private func receive(_ data: Data) {
    buffer.append(data)
    while let newline = buffer.firstIndex(of: 0x0A) {
      let line = buffer[buffer.startIndex..<newline]
      buffer.removeSubrange(buffer.startIndex...newline)
      if let next = try? JSONDecoder().decode(Status.self, from: line) { status = next }
    }
  }

  private func command(_ name: String) { input?.write(Data("{\"t\":\"\(name)\"}\n".utf8)) }
  func newCode() { command("newCode") }
  func checkScreen() { command("checkScreen") }

  // keys reach the server over this pipe, never on disk or in its environment where child processes would see them
  func sendKeys(_ keys: [String: String]) {
    guard let json = try? JSONSerialization.data(withJSONObject: ["t": "aiKeys", "keys": keys]) else { return }
    input?.write(json + Data("\n".utf8))
  }

  // stopping node also ends its helpers, the Bonjour advert and caffeinate, so a paused Rein costs nothing
  func pause() {
    guard !paused else { return }
    paused = true
    UserDefaults.standard.set(true, forKey: "paused")
    let old = process
    process = nil
    input = nil
    buffer.removeAll()
    status = nil
    old?.terminate()
  }

  func resume() {
    guard paused else { return }
    paused = false
    UserDefaults.standard.set(false, forKey: "paused")
    start()
  }

  func stop() {
    stopping = true
    process?.terminate()
  }
}

let qrImage = { (text: String) -> NSImage in
  let filter = CIFilter.qrCodeGenerator()
  filter.message = Data(text.utf8)
  filter.correctionLevel = "M"
  guard let output = filter.outputImage?.transformed(by: CGAffineTransform(scaleX: 10, y: 10)) else { return NSImage() }
  let rep = NSCIImageRep(ciImage: output)
  let image = NSImage(size: rep.size)
  image.addRepresentation(rep)
  return image
}

// template images: macOS tints them for light/dark menu bars; idle is the ring, connected the solid knob
let menuBarIcon = { (name: String) -> NSImage in
  let image = NSImage(named: name) ?? NSImage()
  image.isTemplate = true
  return image
}

let pausedIcon = { () -> NSImage in
  let idle = menuBarIcon("menubar-idle")
  let image = NSImage(size: idle.size, flipped: false) { rect in
    idle.draw(in: rect, from: .zero, operation: .sourceOver, fraction: 0.4)
    return true
  }
  image.isTemplate = true
  return image
}()

let grantAccess = {
  let prompt = kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String
  _ = AXIsProcessTrustedWithOptions([prompt: true] as CFDictionary)
  NSWorkspace.shared.open(URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")!)
}

let grantScreenRecording = {
  CGRequestScreenCaptureAccess()
  NSWorkspace.shared.open(URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture")!)
}

// a plain Binding instead of @State: the SwiftUI macro plugin ships with Xcode, not the command line tools
let openAtLogin = Binding<Bool>(
  get: { SMAppService.mainApp.status == .enabled },
  set: { enabled in
    _ = try? enabled ? SMAppService.mainApp.register() : SMAppService.mainApp.unregister()
    MainActor.assumeIsolated { Server.shared.objectWillChange.send() }
  })

struct QRCode: View {
  let text: String
  var size: CGFloat = 168
  var body: some View {
    Image(nsImage: qrImage(text))
      .interpolation(.none)
      .resizable()
      .frame(width: size, height: size)
      .padding(8)
      .background(.white, in: RoundedRectangle(cornerRadius: 12))
  }
}

// MARK: Welcome window

@MainActor
final class Welcome: NSObject, ObservableObject, NSWindowDelegate {
  static let shared = Welcome()

  enum Step: Int, CaseIterable { case hello, accessibility, screen, phone, done }

  // saved, so the window comes back at the same step after macOS's "Quit & Reopen" for Screen Recording
  @Published var step: Step {
    didSet { UserDefaults.standard.set(step.rawValue, forKey: "welcomeStep") }
  }
  private var window: NSWindow?
  private var timer: Timer?

  var onboarded: Bool { UserDefaults.standard.bool(forKey: "onboarded") }

  private override init() {
    step = Step(rawValue: UserDefaults.standard.integer(forKey: "welcomeStep")) ?? .hello
  }

  func show(at target: Step? = nil) {
    Server.shared.resume()
    if let target { step = target }
    if window == nil {
      let window = NSWindow(
        contentRect: NSRect(x: 0, y: 0, width: 520, height: 600), styleMask: [.titled, .closable, .fullSizeContentView],
        backing: .buffered, defer: false)
      window.titlebarAppearsTransparent = true
      window.title = "Rein"
      window.isReleasedWhenClosed = false
      window.delegate = self
      window.contentViewController = NSHostingController(rootView: WelcomeView(welcome: self, server: Server.shared))
      window.center()
      self.window = window
    }
    UserDefaults.standard.set(true, forKey: "welcomeOpen")
    // a menu bar app has no Dock icon; while the window is open it gets one, so it can be found and switched to
    NSApp.setActivationPolicy(.regular)
    NSApp.activate(ignoringOtherApps: true)
    window?.makeKeyAndOrderFront(nil)
    // Screen Recording can only be read reliably from a fresh process, so the server re-checks while that step shows
    timer?.invalidate()
    timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { _ in
      Task { @MainActor in
        if Welcome.shared.step == .screen { Server.shared.checkScreen() }
      }
    }
  }

  // opening Rein again (Finder, Spotlight) is how people look for it when its menu bar icon is hidden
  func reopen() {
    let needsAccess = Server.shared.status?.accessibility == false
    show(at: needsAccess ? .accessibility : onboarded ? .phone : nil)
  }

  func finish() {
    UserDefaults.standard.set(true, forKey: "onboarded")
    window?.close()
  }

  func windowWillClose(_ notification: Notification) {
    timer?.invalidate()
    UserDefaults.standard.set(false, forKey: "welcomeOpen")
    NSApp.setActivationPolicy(.accessory)
  }
}

struct StepStatus: View {
  let done: Bool
  let doneText: String
  let waitingText: String
  var body: some View {
    Label(done ? doneText : waitingText, systemImage: done ? "checkmark.circle.fill" : "circle.dotted")
      .foregroundStyle(done ? Color.green : Color.secondary)
      .font(.callout.weight(.medium))
  }
}

struct WelcomeView: View {
  @ObservedObject var welcome: Welcome
  @ObservedObject var server: Server

  private var status: Status? { server.status }
  private var inDiskImage: Bool {
    Bundle.main.bundlePath.contains("AppTranslocation") || Bundle.main.bundlePath.hasPrefix("/Volumes/")
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 20) {
      HStack(spacing: 6) {
        ForEach(Welcome.Step.allCases, id: \.rawValue) { step in
          Capsule().fill(step.rawValue <= welcome.step.rawValue ? Color.accentColor : Color.secondary.opacity(0.25))
            .frame(height: 4)
        }
      }
      content
      Spacer(minLength: 0)
      footer
    }
    .padding(.horizontal, 36)
    .padding(.top, 40)
    .padding(.bottom, 28)
    .frame(width: 520, height: 600)
  }

  @ViewBuilder
  private var content: some View {
    switch welcome.step {
    case .hello: hello
    case .accessibility: accessibility
    case .screen: screenRecording
    case .phone: phone
    case .done: done
    }
  }

  private func heading(_ title: String, _ text: String) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(title).font(.system(size: 26, weight: .bold))
      Text(text).font(.body).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
    }
  }

  private var hello: some View {
    VStack(alignment: .leading, spacing: 20) {
      Image(nsImage: NSApp.applicationIconImage).resizable().frame(width: 88, height: 88)
      heading("Welcome to Rein", "Your phone becomes a trackpad, keyboard and remote for this Mac, and shows you its screen from across the room.")
      VStack(alignment: .leading, spacing: 10) {
        Label("Point, click, scroll and type from the couch", systemImage: "hand.point.up.left")
        Label("Watch and tap the Mac's screen on your phone", systemImage: "rectangle.on.rectangle")
        Label("Media, slides, your own buttons and a terminal", systemImage: "square.grid.2x2")
      }
      .font(.callout)
      if inDiskImage {
        Label("Move Rein to Applications first: drag it from the disk image into Applications and open it from there.", systemImage: "exclamationmark.triangle.fill")
          .foregroundStyle(.orange)
          .font(.callout)
      }
    }
  }

  private var accessibility: some View {
    VStack(alignment: .leading, spacing: 20) {
      heading("Let Rein control this Mac", "macOS asks you once. Rein needs this to move the pointer, click and type for you. Click the button, then turn on Rein in the list.")
      Button("Open Accessibility Settings", action: grantAccess).controlSize(.large)
      StepStatus(done: status?.accessibility == true, doneText: "Allowed", waitingText: "Waiting for you to turn on Rein…")
    }
  }

  private var screenRecording: some View {
    VStack(alignment: .leading, spacing: 20) {
      heading("See this screen on your phone", "Optional. Allow Screen Recording so the Screen view can show this Mac. If macOS offers to Quit & Reopen Rein, accept; you'll come back right here.")
      Button("Open Screen Recording Settings", action: grantScreenRecording).controlSize(.large)
      StepStatus(done: status?.screenAccess == true, doneText: "Allowed", waitingText: "Not allowed yet")
    }
  }

  private var phone: some View {
    VStack(alignment: .leading, spacing: 16) {
      heading("Connect your phone", "Scan with your phone's camera. The page walks it through a one-time setup, then opens the remote.")
      if let status {
        HStack(alignment: .top, spacing: 24) {
          if status.https { QRCode(text: status.setupUrl, size: 180) }
          VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
              Text("Pairing code").font(.caption).foregroundStyle(.secondary)
              Text(status.code).font(.system(size: 30, weight: .semibold, design: .monospaced)).textSelection(.enabled)
            }
            StepStatus(
              done: !status.clients.isEmpty, doneText: "\(status.clients.first ?? "Phone") connected",
              waitingText: "Waiting for your phone…")
            Text("Using the Rein iPhone app instead? Pick \(status.host) and enter the code.")
              .font(.caption).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
          }
        }
        if !status.https {
          Text("The phone web app is unavailable: Rein couldn't create its certificate.").font(.caption).foregroundStyle(.orange)
        }
      } else {
        ProgressView()
      }
    }
  }

  private var done: some View {
    VStack(alignment: .leading, spacing: 20) {
      heading("You're set", "Rein lives in your menu bar: the dial icon at the top right of the screen. Click it for the pairing code, permissions and settings.")
      if (NSScreen.main?.safeAreaInsets.top ?? 0) > 0 {
        Label("On a MacBook with a notch, menu bar icons can hide behind it. Open Rein again from Applications or Spotlight to get back here.", systemImage: "info.circle")
          .font(.callout).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
      }
      Toggle("Open Rein when you log in", isOn: openAtLogin).toggleStyle(.switch)
    }
  }

  @ViewBuilder
  private var footer: some View {
    HStack {
      if welcome.step != .hello {
        Button("Back") { welcome.step = Welcome.Step(rawValue: welcome.step.rawValue - 1) ?? .hello }
      }
      Spacer()
      switch welcome.step {
      case .accessibility where status?.accessibility != true:
        Button("Skip for now") { welcome.step = .screen }
      case .screen where status?.screenAccess != true:
        Button("Skip") { welcome.step = .phone }
      case .phone where status?.clients.isEmpty != false:
        Button("Skip") { welcome.step = .done }
      default:
        EmptyView()
      }
      primaryButton
    }
    .controlSize(.large)
  }

  @ViewBuilder
  private var primaryButton: some View {
    switch welcome.step {
    case .hello: Button("Get Started") { welcome.step = .accessibility }.keyboardShortcut(.defaultAction)
    case .accessibility: Button("Continue") { welcome.step = .screen }.disabled(status?.accessibility != true).keyboardShortcut(.defaultAction)
    case .screen: Button("Continue") { welcome.step = .phone }.disabled(status?.screenAccess != true).keyboardShortcut(.defaultAction)
    case .phone: Button("Continue") { welcome.step = .done }.disabled(status?.clients.isEmpty != false).keyboardShortcut(.defaultAction)
    case .done: Button("Done") { welcome.finish() }.keyboardShortcut(.defaultAction)
    }
  }
}

// MARK: Menu bar

enum Provider: String, CaseIterable, Identifiable {
  case anthropic, openai, google, openrouter

  var id: String { rawValue }

  var name: String {
    switch self {
    case .anthropic: "Anthropic (Claude)"
    case .openai: "OpenAI"
    case .google: "Google (Gemini)"
    case .openrouter: "OpenRouter"
    }
  }

  var keyPage: URL {
    switch self {
    case .anthropic: URL(string: "https://console.anthropic.com/settings/keys")!
    case .openai: URL(string: "https://platform.openai.com/api-keys")!
    case .google: URL(string: "https://aistudio.google.com/apikey")!
    case .openrouter: URL(string: "https://openrouter.ai/keys")!
    }
  }
}

enum Keychain {
  static let service = "com.sushanshakya.rein.ai"

  static func read(_ account: String) -> String? {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account,
      kSecReturnData as String: true,
    ]
    var result: AnyObject?
    guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return nil }
    return String(data: data, encoding: .utf8)
  }

  static func write(_ account: String, _ value: String?) {
    let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account]
    SecItemDelete(query as CFDictionary)
    guard let value else { return }
    var item = query
    item[kSecValueData as String] = Data(value.utf8)
    SecItemAdd(item as CFDictionary, nil)
  }
}

@MainActor
final class AIKeys: NSObject, ObservableObject, NSWindowDelegate {
  static let shared = AIKeys()

  @Published private(set) var keys: [String: String]
  @Published var drafts: [String: String] = [:]
  private var window: NSWindow?

  private override init() {
    keys = Dictionary(uniqueKeysWithValues: Provider.allCases.compactMap { p in Keychain.read(p.rawValue).map { (p.rawValue, $0) } })
  }

  func saved(_ provider: Provider) -> Bool { keys[provider.rawValue] != nil }

  func draft(_ provider: Provider) -> Binding<String> {
    Binding(get: { self.drafts[provider.rawValue] ?? "" }, set: { self.drafts[provider.rawValue] = $0 })
  }

  func save(_ provider: Provider) {
    let key = (drafts[provider.rawValue] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    guard !key.isEmpty else { return }
    update(provider, key)
  }

  func remove(_ provider: Provider) { update(provider, nil) }

  private func update(_ provider: Provider, _ key: String?) {
    Keychain.write(provider.rawValue, key)
    keys[provider.rawValue] = key
    drafts[provider.rawValue] = nil
    Server.shared.sendKeys(keys)
  }

  func show() {
    if window == nil {
      let window = NSWindow(
        contentRect: NSRect(x: 0, y: 0, width: 480, height: 760), styleMask: [.titled, .closable],
        backing: .buffered, defer: false)
      window.title = "Rein AI"
      window.isReleasedWhenClosed = false
      window.delegate = self
      window.contentViewController = NSHostingController(rootView: AIKeysView(model: self, server: Server.shared))
      window.center()
      self.window = window
    }
    NSApp.setActivationPolicy(.regular)
    NSApp.activate(ignoringOtherApps: true)
    window?.makeKeyAndOrderFront(nil)
  }

  func windowWillClose(_ notification: Notification) {
    if !UserDefaults.standard.bool(forKey: "welcomeOpen") { NSApp.setActivationPolicy(.accessory) }
  }
}

struct AIKeysView: View {
  @ObservedObject var model: AIKeys
  @ObservedObject var server: Server

  var body: some View {
    VStack(alignment: .leading, spacing: 18) {
      Text("AI").font(.title2.bold())
      Text("Rein's assistant runs free and privately on Macs with Apple Intelligence. For harder tasks, and questions about what's on your screen, add an API key from any of these providers. You pay the provider directly for what you use.")
        .foregroundStyle(.secondary)
        .fixedSize(horizontal: false, vertical: true)
      ForEach(Provider.allCases) { provider in row(provider) }
      Text("Keys are kept in your Mac's keychain and never sent to your phone. When you use a cloud model, your messages and screenshots go to that provider.")
        .font(.caption)
        .foregroundStyle(.secondary)
        .fixedSize(horizontal: false, vertical: true)
      if let url = server.status?.mcpUrl, let token = server.status?.mcpToken {
        Divider()
        codingAgents(url: url, token: token)
      }
    }
    .padding(24)
    .frame(width: 480)
  }

  // the buyer's own agent and subscription; Rein only lends it eyes and hands on this Mac
  @ViewBuilder
  private func codingAgents(url: String, token: String) -> some View {
    Text("Coding agents").font(.headline)
    Text("Let Claude Code or Codex on this Mac see your screen and use Rein's controls. Run one of these in Terminal once. The agent asks you before each action.")
      .foregroundStyle(.secondary)
      .fixedSize(horizontal: false, vertical: true)
    command("Claude Code", "claude mcp add --transport http --scope user rein \(url) --header \"Authorization: Bearer \(token)\"")
    command("Codex", "echo 'export REIN_TOKEN=\(token)' >> ~/.zshrc && export REIN_TOKEN=\(token)\ncodex mcp add rein --url \(url) --bearer-token-env-var REIN_TOKEN")
  }

  private func command(_ title: String, _ text: String) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack {
        Text(title).font(.subheadline.bold())
        Spacer()
        Button("Copy") {
          NSPasteboard.general.clearContents()
          NSPasteboard.general.setString(text, forType: .string)
        }
      }
      Text(text)
        .font(.system(.caption, design: .monospaced))
        .textSelection(.enabled)
        .padding(8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(nsColor: .textBackgroundColor))
        .clipShape(RoundedRectangle(cornerRadius: 6))
    }
  }

  private func row(_ provider: Provider) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack {
        Text(provider.name).font(.headline)
        if model.saved(provider) {
          Image(systemName: "checkmark.circle.fill").foregroundStyle(.green)
        }
        Spacer()
        Link("Get a key", destination: provider.keyPage).font(.caption)
      }
      HStack {
        SecureField(model.saved(provider) ? "Saved. Paste a new key to replace it" : "Paste your API key", text: model.draft(provider))
          .onSubmit { model.save(provider) }
        Button("Save") { model.save(provider) }.disabled((model.drafts[provider.rawValue] ?? "").isEmpty)
        if model.saved(provider) { Button("Remove") { model.remove(provider) } }
      }
    }
  }
}

struct Panel: View {
  @ObservedObject var server: Server

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      HStack {
        Image(nsImage: NSApp.applicationIconImage).resizable().frame(width: 22, height: 22)
        Text("Rein").font(.headline)
        Spacer()
        Text(server.paused ? "Paused" : server.status == nil ? "Starting…" : "Running")
          .font(.caption)
          .foregroundStyle(server.status == nil ? Color.secondary : Color.green)
      }

      if server.paused {
        paused
      } else if let status = server.status {
        content(status)
      } else {
        ProgressView().frame(maxWidth: .infinity)
      }

      Divider()
      Toggle("Open at Login", isOn: openAtLogin)
      HStack {
        Button("Setup Guide…") { Welcome.shared.show(at: .hello) }
        Button("AI…") { AIKeys.shared.show() }
        Spacer()
        if !server.paused { Button("Pause") { server.pause() } }
        Button("Quit Rein") {
          server.stop()
          NSApp.terminate(nil)
        }
      }
    }
    .padding(16)
    .frame(width: 300)
  }

  private var paused: some View {
    VStack(alignment: .leading, spacing: 10) {
      Text("Phones can't connect and Rein uses no resources until you resume.")
        .font(.subheadline)
        .foregroundStyle(.secondary)
        .fixedSize(horizontal: false, vertical: true)
      Button("Resume") { server.resume() }.controlSize(.large).keyboardShortcut(.defaultAction)
    }
  }

  @ViewBuilder
  private func content(_ status: Status) -> some View {
    Text(status.clients.isEmpty ? "No phone connected" : "Connected: \(status.clients.joined(separator: ", "))")
      .font(.subheadline)
      .foregroundStyle(status.clients.isEmpty ? Color.secondary : Color.green)

    if !status.accessibility {
      HStack {
        Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.yellow)
        Text("Rein can't control this Mac yet").font(.caption)
        Spacer()
        Button("Fix…") { Welcome.shared.show(at: .accessibility) }
      }
    }

    VStack(alignment: .leading, spacing: 2) {
      Text("Pairing code").font(.caption).foregroundStyle(.secondary)
      HStack {
        Text(status.code).font(.system(size: 30, weight: .semibold, design: .monospaced)).textSelection(.enabled)
        Spacer()
        Button("New code") { server.newCode() }
      }
      Text("\(status.host) · \(status.ip)").font(.caption).foregroundStyle(.secondary)
    }

    Button("Connect a Phone…") { Welcome.shared.show(at: .phone) }

    if !status.screenAccess {
      HStack {
        Text("Screen view is off: needs Screen Recording").font(.caption).foregroundStyle(.secondary)
        Spacer()
        Button("Fix…") { Welcome.shared.show(at: .screen) }
      }
    }
  }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
  func applicationDidFinishLaunching(_ notification: Notification) {
    let defaults = UserDefaults.standard
    _ = Server.shared
    if !defaults.bool(forKey: "onboarded") || defaults.bool(forKey: "welcomeOpen") { Welcome.shared.show() }
  }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    Welcome.shared.reopen()
    return false
  }
}

@main
struct ReinApp: App {
  @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
  @ObservedObject private var server = Server.shared

  var body: some Scene {
    MenuBarExtra {
      Panel(server: server)
    } label: {
      Image(nsImage: server.paused ? pausedIcon : menuBarIcon(server.status?.clients.isEmpty == false ? "menubar-connected" : "menubar-idle"))
    }
    .menuBarExtraStyle(.window)
  }
}
