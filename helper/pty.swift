import Foundation

// runs the user's login shell on a pseudo-terminal: its raw output goes to stdout, and stdin carries
// JSON lines, {"d": text} for keystrokes and {"cols": n, "rows": n} for the window size

struct Message: Decodable {
  let d: String?
  let cols: UInt16?
  let rows: UInt16?
}

// _IOW('t', 103, struct winsize); Swift can't import the macro
let setWindowSize: UInt = 0x8008_7467

let shell = String(cString: getpwuid(getuid())!.pointee.pw_shell)
// built before forking: the child may only exec
let argv: [UnsafeMutablePointer<CChar>?] = [strdup(shell), strdup("-l"), nil]
var size = winsize(ws_row: 24, ws_col: 80, ws_xpixel: 0, ws_ypixel: 0)
var master: Int32 = -1

let pid = forkpty(&master, nil, nil, &size)
if pid < 0 { exit(1) }
if pid == 0 {
  execv(argv[0], argv)
  _exit(127)
}

let writeAll = { (fd: Int32, bytes: [UInt8]) in
  var offset = 0
  while offset < bytes.count {
    let written = bytes[offset...].withUnsafeBytes { write(fd, $0.baseAddress, $0.count) }
    if written <= 0 { return }
    offset += written
  }
}

Thread.detachNewThread {
  while let line = readLine() {
    guard let message = try? JSONDecoder().decode(Message.self, from: Data(line.utf8)) else { continue }
    if let text = message.d { writeAll(master, Array(text.utf8)) }
    if let cols = message.cols, let rows = message.rows {
      var next = winsize(ws_row: rows, ws_col: cols, ws_xpixel: 0, ws_ypixel: 0)
      _ = ioctl(master, setWindowSize, &next)
    }
  }
  kill(pid, SIGHUP)
}

var buffer = [UInt8](repeating: 0, count: 65536)
while true {
  let count = read(master, &buffer, buffer.count)
  if count <= 0 { break }
  writeAll(1, Array(buffer[0..<count]))
}
var status: Int32 = 0
waitpid(pid, &status, 0)
