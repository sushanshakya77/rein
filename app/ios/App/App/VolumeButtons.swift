import AVFoundation
import MediaPlayer
import UIKit

// iOS has no API for the side buttons; watching the output volume and snapping it back to the middle
// keeps every press detectable, even at the top or bottom of the range
final class VolumeButtons {
  private let onPress: (String) -> Void
  private let volumeView = MPVolumeView(frame: CGRect(x: -1000, y: -1000, width: 1, height: 1))
  private var observation: NSKeyValueObservation?
  private let neutral: Float = 0.5

  init(onPress: @escaping (String) -> Void) {
    self.onPress = onPress
  }

  func start(in view: UIView?) {
    let session = AVAudioSession.sharedInstance()
    try? session.setCategory(.ambient, options: .mixWithOthers)
    try? session.setActive(true)
    // an MPVolumeView in the hierarchy also stops iOS from showing its own volume HUD
    view?.addSubview(volumeView)
    reset()
    observation = session.observe(\.outputVolume, options: [.old, .new]) { [weak self] _, change in
      guard let self, let old = change.oldValue, let new = change.newValue else { return }
      if abs(new - self.neutral) < 0.001 || new == old { return }
      self.onPress(new > old ? "up" : "down")
      self.reset()
    }
  }

  func stop() {
    observation = nil
    volumeView.removeFromSuperview()
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  private func reset() {
    DispatchQueue.main.async {
      self.volumeView.subviews.compactMap { $0 as? UISlider }.first?.value = self.neutral
    }
  }
}
