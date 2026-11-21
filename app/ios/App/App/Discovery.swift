import Foundation
import Network

final class Discovery {
  private var browser: NWBrowser?
  private let onChange: ([[String: String]]) -> Void

  init(onChange: @escaping ([[String: String]]) -> Void) {
    self.onChange = onChange
  }

  // the Mac puts its IP in the TXT record, so no separate resolve step is needed before connecting
  func start() {
    stop()
    let next = NWBrowser(for: .bonjourWithTXTRecord(type: "_rein._tcp", domain: nil), using: NWParameters())
    next.browseResultsChangedHandler = { [weak self] results, _ in
      let macs = results.compactMap { result -> [String: String]? in
        guard case let .service(name, _, _, _) = result.endpoint,
              case let .bonjour(txt) = result.metadata,
              let ip = txt["ip"] else { return nil }
        return ["name": name, "ip": ip]
      }
      self?.onChange(macs)
    }
    next.start(queue: .main)
    browser = next
  }

  func stop() {
    browser?.cancel()
    browser = nil
  }
}
