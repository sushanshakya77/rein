import Capacitor
import CoreMotion
import Foundation

// WKWebView blocks ws:// to a LAN IP as mixed content (the page is capacitor://localhost), so the socket lives natively
@objc(RemotePlugin)
public class RemotePlugin: CAPPlugin, CAPBridgedPlugin, URLSessionWebSocketDelegate {
  public let identifier = "RemotePlugin"
  public let jsName = "Remote"
  public let pluginMethods: [CAPPluginMethod] = [
    CAPPluginMethod(name: "connect", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "send", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "startDiscovery", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "stopDiscovery", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "startVolumeButtons", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "stopVolumeButtons", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "startMotion", returnType: CAPPluginReturnPromise),
    CAPPluginMethod(name: "stopMotion", returnType: CAPPluginReturnPromise),
  ]

  private lazy var session = URLSession(configuration: .default, delegate: self, delegateQueue: .main)
  private var socket: URLSessionWebSocketTask?
  private let motion = CMMotionManager()
  private lazy var discovery = Discovery { [weak self] macs in self?.notifyListeners("macs", data: ["macs": macs]) }
  private lazy var volumeButtons = VolumeButtons { [weak self] direction in
    self?.notifyListeners("volumeButton", data: ["direction": direction])
  }

  @objc func connect(_ call: CAPPluginCall) {
    guard let url = URL(string: call.getString("url") ?? "") else { return call.reject("Invalid url") }
    socket?.cancel(with: .goingAway, reason: nil)
    let task = session.webSocketTask(with: url)
    socket = task
    task.resume()
    receive(task)
    call.resolve()
  }

  @objc func send(_ call: CAPPluginCall) {
    socket?.send(.string(call.getString("text") ?? "")) { _ in }
    call.resolve()
  }

  @objc func close(_ call: CAPPluginCall) {
    socket?.cancel(with: .normalClosure, reason: nil)
    call.resolve()
  }

  private func receive(_ task: URLSessionWebSocketTask) {
    task.receive { [weak self] result in
      guard let self, task === self.socket, case .success(let message) = result else { return }
      if case .string(let text) = message { self.notifyListeners("message", data: ["text": text]) }
      self.receive(task)
    }
  }

  // a failed connect never opens, and a server close can report twice, so only the current task's first end counts
  private func finish(_ task: URLSessionTask, code: Int) {
    guard task === socket else { return }
    socket = nil
    notifyListeners("close", data: ["code": code])
  }

  public func urlSession(_ session: URLSession, webSocketTask: URLSessionWebSocketTask, didOpenWithProtocol protocol: String?) {
    guard webSocketTask === socket else { return }
    notifyListeners("open", data: [:])
  }

  public func urlSession(
    _ session: URLSession, webSocketTask: URLSessionWebSocketTask, didCloseWith closeCode: URLSessionWebSocketTask.CloseCode,
    reason: Data?
  ) {
    finish(webSocketTask, code: closeCode.rawValue)
  }

  public func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    finish(task, code: (task as? URLSessionWebSocketTask)?.closeCode.rawValue ?? 1006)
  }

  @objc func startDiscovery(_ call: CAPPluginCall) {
    discovery.start()
    call.resolve()
  }

  @objc func stopDiscovery(_ call: CAPPluginCall) {
    discovery.stop()
    call.resolve()
  }

  @objc func startVolumeButtons(_ call: CAPPluginCall) {
    DispatchQueue.main.async { self.volumeButtons.start(in: self.bridge?.viewController?.view) }
    call.resolve()
  }

  @objc func stopVolumeButtons(_ call: CAPPluginCall) {
    DispatchQueue.main.async { self.volumeButtons.stop() }
    call.resolve()
  }

  // degrees per second, matching DeviceMotionEvent.rotationRate on the web
  @objc func startMotion(_ call: CAPPluginCall) {
    guard motion.isDeviceMotionAvailable else { return call.reject("Motion unavailable") }
    motion.deviceMotionUpdateInterval = 1.0 / 60.0
    motion.startDeviceMotionUpdates(to: .main) { [weak self] data, _ in
      guard let rate = data?.rotationRate else { return }
      let degrees = 180 / Double.pi
      self?.notifyListeners("motion", data: ["yaw": rate.z * degrees, "pitch": rate.x * degrees])
    }
    call.resolve()
  }

  @objc func stopMotion(_ call: CAPPluginCall) {
    motion.stopDeviceMotionUpdates()
    call.resolve()
  }
}
