import Foundation
import FoundationModels

// JSON lines in both directions. In: check, run, toolResult, stop, forget. Out: availability, delta, toolCall, done, error.

let outputLock = NSLock()

func emit(_ message: [String: Any]) {
  guard let data = try? JSONSerialization.data(withJSONObject: message) else { return }
  outputLock.lock()
  FileHandle.standardOutput.write(data + Data("\n".utf8))
  outputLock.unlock()
}

// tool calls wait here until the server, which runs the tool and asks the phone first if needed, sends the result
actor Calls {
  private var waiting: [String: (chat: String, continuation: CheckedContinuation<String, Never>)] = [:]

  func wait(_ id: String, chat: String) async -> String {
    await withCheckedContinuation { waiting[id] = (chat, $0) }
  }

  func finish(_ id: String, _ text: String) {
    waiting.removeValue(forKey: id)?.continuation.resume(returning: text)
  }

  func cancel(chat: String) {
    for (id, call) in waiting where call.chat == chat {
      waiting[id] = nil
      call.continuation.resume(returning: "Stopped by the user.")
    }
  }
}

let calls = Calls()

@available(macOS 26.0, *)
struct ReinTool: Tool {
  let chat: String
  let name: String
  let description: String
  let parameters: GenerationSchema

  func call(arguments: GeneratedContent) async throws -> String {
    let id = UUID().uuidString
    let args = (try? JSONSerialization.jsonObject(with: Data(arguments.jsonString.utf8))) ?? [:]
    emit(["t": "toolCall", "chat": chat, "call": id, "name": name, "args": args])
    return await calls.wait(id, chat: chat)
  }
}

@available(macOS 26.0, *)
func schema(_ param: [String: Any]) -> DynamicGenerationSchema {
  let name = param["name"] as? String ?? "value"
  if let options = param["options"] as? [String] { return DynamicGenerationSchema(name: name, anyOf: options) }
  switch param["type"] as? String {
  case "number": return DynamicGenerationSchema(type: Double.self)
  case "boolean": return DynamicGenerationSchema(type: Bool.self)
  default: return DynamicGenerationSchema(type: String.self)
  }
}

@available(macOS 26.0, *)
func makeTool(chat: String, spec: [String: Any]) throws -> ReinTool {
  let name = spec["name"] as? String ?? ""
  let params = spec["params"] as? [[String: Any]] ?? []
  let properties = params.map { param in
    DynamicGenerationSchema.Property(
      name: param["name"] as? String ?? "", description: param["description"] as? String, schema: schema(param),
      isOptional: param["optional"] as? Bool ?? false)
  }
  let root = DynamicGenerationSchema(name: name, properties: properties)
  return ReinTool(chat: chat, name: name, description: spec["description"] as? String ?? "", parameters: try GenerationSchema(root: root, dependencies: []))
}

@available(macOS 26.0, *)
func availability() -> [String: Any] {
  switch SystemLanguageModel.default.availability {
  case .available: return ["t": "availability", "available": true]
  case .unavailable(.deviceNotEligible): return ["t": "availability", "available": false, "reason": "This Mac can't run Apple Intelligence."]
  case .unavailable(.appleIntelligenceNotEnabled):
    return ["t": "availability", "available": false, "reason": "Apple Intelligence is off. Turn it on in System Settings › Apple Intelligence & Siri."]
  case .unavailable(.modelNotReady): return ["t": "availability", "available": false, "reason": "Apple Intelligence is still downloading."]
  default: return ["t": "availability", "available": false, "reason": "Apple Intelligence isn't available right now."]
  }
}

@available(macOS 26.0, *)
actor Chats {
  private var sessions: [String: LanguageModelSession] = [:]
  private var tasks: [String: Task<Void, Never>] = [:]

  func run(chat: String, instructions: String, prompt: String, tools: [[String: Any]]) {
    tasks[chat]?.cancel()
    tasks[chat] = Task {
      do {
        try await respond(chat: chat, instructions: instructions, prompt: prompt, tools: tools, retry: true)
        emit(["t": "done", "chat": chat])
      } catch is CancellationError {
        emit(["t": "done", "chat": chat])
      } catch {
        emit(["t": "error", "chat": chat, "message": message(for: error)])
      }
    }
  }

  private func respond(chat: String, instructions: String, prompt: String, tools: [[String: Any]], retry: Bool) async throws {
    let session = try sessions[chat] ?? LanguageModelSession(tools: tools.map { try makeTool(chat: chat, spec: $0) }, instructions: instructions)
    sessions[chat] = session
    var sent = 0
    do {
      for try await snapshot in session.streamResponse(to: prompt) {
        let text = snapshot.content
        guard text.count > sent else { continue }
        emit(["t": "delta", "chat": chat, "text": String(text.dropFirst(sent))])
        sent = text.count
      }
    } catch where retry && sent == 0 && tooLong(error) {
      // the session's history filled the small on-device context; carry on without it
      sessions[chat] = nil
      try await respond(chat: chat, instructions: instructions, prompt: prompt, tools: tools, retry: false)
    }
  }

  func stop(_ chat: String) {
    tasks[chat]?.cancel()
    tasks[chat] = nil
  }

  func forget(_ chat: String) {
    stop(chat)
    sessions[chat] = nil
  }
}

// macOS 26 and 27 name this error differently, so match either by name
func tooLong(_ error: Error) -> Bool {
  let text = String(describing: error)
  return text.contains("exceededContextWindowSize") || text.contains("contextSizeExceeded")
}

func message(for error: Error) -> String {
  if tooLong(error) { return "That's too much for the on-device model. Try a shorter request, or switch to a cloud model." }
  let text = String(describing: error)
  if text.contains("guardrail") || text.contains("Guardrail") { return "The on-device model declined that request." }
  return "The on-device model failed: \(error.localizedDescription)"
}

@main
struct Main {
  static func main() async {
    guard #available(macOS 26.0, *) else {
      do {
        for try await line in FileHandle.standardInput.bytes.lines where line.contains("\"check\"") {
          emit(["t": "availability", "available": false, "reason": "The on-device model needs macOS 26 or later."])
        }
      } catch {}
      return
    }
    let chats = Chats()
    do {
      for try await line in FileHandle.standardInput.bytes.lines {
        guard let message = (try? JSONSerialization.jsonObject(with: Data(line.utf8))) as? [String: Any] else { continue }
        let chat = message["chat"] as? String ?? ""
        switch message["t"] as? String {
        case "check": emit(availability())
        case "run":
          await chats.run(
            chat: chat, instructions: message["instructions"] as? String ?? "", prompt: message["prompt"] as? String ?? "",
            tools: message["tools"] as? [[String: Any]] ?? [])
        case "toolResult": await calls.finish(message["call"] as? String ?? "", message["text"] as? String ?? "")
        case "stop":
          await chats.stop(chat)
          await calls.cancel(chat: chat)
        case "forget": await chats.forget(chat)
        default: break
        }
      }
    } catch {}
  }
}
