import Foundation
import ScreenCaptureKit
import VideoToolbox

// streams one display as H.264 on stdout, each message [kind: 1 byte][length: 4 bytes BE][payload]:
// kind 0 is a JSON event, kind 1 an encoded frame ([1 if keyframe][AVCC NAL units]). A line on stdin asks
// for a keyframe, which a phone needs before it can start decoding.

let maxWidth = 1920
let bitRate = 8_000_000

let queue = DispatchQueue(label: "screen")
let out = DispatchQueue(label: "out")
var session: VTCompressionSession?
var latest: CVPixelBuffer?
var forceKey = false
var lastFormat: CMFormatDescription?

let write = { (kind: UInt8, payload: Data) in
  var length = UInt32(payload.count).bigEndian
  let message = Data([kind]) + Data(bytes: &length, count: 4) + payload
  out.sync { FileHandle.standardOutput.write(message) }
}

let emit = { (event: [String: Any]) in
  guard let json = try? JSONSerialization.data(withJSONObject: event) else { return }
  write(0, json)
}

// the decoder is configured from the avcC record (SPS/PPS), sent whenever the stream's format changes
let emitConfig = { (format: CMFormatDescription) in
  let atoms = CMFormatDescriptionGetExtension(format, extensionKey: kCMFormatDescriptionExtension_SampleDescriptionExtensionAtoms) as? [String: Any]
  guard let avcC = atoms?["avcC"] as? Data, avcC.count > 3 else { return }
  let size = CMVideoFormatDescriptionGetDimensions(format)
  emit([
    "t": "config", "codec": String(format: "avc1.%02X%02X%02X", avcC[1], avcC[2], avcC[3]),
    "description": avcC.base64EncodedString(), "width": size.width, "height": size.height,
  ])
}

let emitSample = { (sample: CMSampleBuffer) in
  let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[String: Any]]
  let key = !(attachments?.first?[kCMSampleAttachmentKey_NotSync as String] as? Bool ?? false)
  if key, let format = CMSampleBufferGetFormatDescription(sample), !CMFormatDescriptionEqual(format, otherFormatDescription: lastFormat) {
    lastFormat = format
    emitConfig(format)
  }
  guard let block = CMSampleBufferGetDataBuffer(sample) else { return }
  var data = Data(count: CMBlockBufferGetDataLength(block))
  data.withUnsafeMutableBytes { _ = CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: $0.count, destination: $0.baseAddress!) }
  write(1, Data([key ? 1 : 0]) + data)
}

let encode = { (pixels: CVPixelBuffer) in
  guard let session else { return }
  let options = forceKey ? [kVTEncodeFrameOptionKey_ForceKeyFrame: true] as CFDictionary : nil
  forceKey = false
  let time = CMClockGetTime(CMClockGetHostTimeClock())
  VTCompressionSessionEncodeFrame(session, imageBuffer: pixels, presentationTimeStamp: time, duration: .invalid, frameProperties: options, infoFlagsOut: nil) { status, _, sample in
    if status == noErr, let sample { emitSample(sample) }
  }
  // the screen only produces frames when it changes, so nothing may wait in the encoder for a next frame
  VTCompressionSessionCompleteFrames(session, untilPresentationTimeStamp: time)
}

let createEncoder = { (width: Int, height: Int) in
  VTCompressionSessionCreate(
    allocator: nil, width: Int32(width), height: Int32(height), codecType: kCMVideoCodecType_H264, encoderSpecification: nil,
    imageBufferAttributes: nil, compressedDataAllocator: nil, outputCallback: nil, refcon: nil, compressionSessionOut: &session)
  guard let session else { return }
  let properties: [CFString: Any] = [
    kVTCompressionPropertyKey_RealTime: true,
    kVTCompressionPropertyKey_ProfileLevel: kVTProfileLevel_H264_High_AutoLevel,
    // no B-frames: each frame can be shown as soon as it arrives
    kVTCompressionPropertyKey_AllowFrameReordering: false,
    kVTCompressionPropertyKey_MaxFrameDelayCount: 0,
    kVTCompressionPropertyKey_AverageBitRate: bitRate,
    kVTCompressionPropertyKey_DataRateLimits: [bitRate / 8 * 2, 1],
    kVTCompressionPropertyKey_ExpectedFrameRate: 60,
    kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration: 5,
  ]
  properties.forEach { VTSessionSetProperty(session, key: $0.key, value: $0.value as CFTypeRef) }
  VTCompressionSessionPrepareToEncodeFrames(session)
}

final class Output: NSObject, SCStreamOutput, SCStreamDelegate {
  func stream(_ stream: SCStream, didOutputSampleBuffer buffer: CMSampleBuffer, of type: SCStreamOutputType) {
    // ScreenCaptureKit also delivers "idle" buffers when nothing changed; only complete ones carry a picture
    guard let info = (CMSampleBufferGetSampleAttachmentsArray(buffer, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]])?.first,
          let raw = info[.status] as? Int, SCFrameStatus(rawValue: raw) == .complete,
          let pixels = buffer.imageBuffer else { return }
    latest = pixels
    encode(pixels)
  }

  func stream(_ stream: SCStream, didStopWithError error: Error) {
    emit(["t": "error", "reason": "failed", "message": error.localizedDescription])
    exit(1)
  }
}

let output = Output()
var stream: SCStream?

let start = { (requested: Int) async in
  do {
    let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
    let displays = content.displays.sorted { a, _ in a.displayID == CGMainDisplayID() }
    guard !displays.isEmpty else { throw CocoaError(.featureUnsupported) }
    let index = requested % displays.count
    let display = displays[index]
    // twice the point size keeps text legible when zoomed in on the phone; H.264 needs even dimensions
    let width = min(display.width * 2, maxWidth) & ~1
    let height = (display.height * width / display.width) & ~1
    queue.sync { createEncoder(width, height) }
    let config = SCStreamConfiguration()
    config.width = width
    config.height = height
    config.minimumFrameInterval = CMTime(value: 1, timescale: 60)
    config.showsCursor = true
    config.queueDepth = 6
    config.pixelFormat = kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
    let capture = SCStream(filter: SCContentFilter(display: display, excludingWindows: []), configuration: config, delegate: output)
    try capture.addStreamOutput(output, type: .screen, sampleHandlerQueue: queue)
    emit(["t": "info", "display": display.displayID, "index": index, "count": displays.count, "width": display.width, "height": display.height])
    try await capture.startCapture()
    stream = capture
  } catch {
    emit(["t": "error", "reason": "failed", "message": error.localizedDescription])
    exit(1)
  }
}

if CommandLine.arguments.contains("--check") {
  print(CGPreflightScreenCaptureAccess() ? "1" : "0")
  exit(0)
}

// the request is made on behalf of Rein (the responsible app), so the prompt and the Privacy list show Rein
guard CGPreflightScreenCaptureAccess() else {
  CGRequestScreenCaptureAccess()
  emit(["t": "error", "reason": "permission"])
  exit(0)
}

// a still screen produces no frames, so a keyframe request re-encodes the last picture right away
Thread {
  while readLine() != nil {
    queue.async {
      forceKey = true
      if let latest { encode(latest) }
    }
  }
  exit(0)
}.start()

let requested = Int(CommandLine.arguments.dropFirst().first ?? "") ?? 0
Task.detached { await start(requested) }
dispatchMain()
