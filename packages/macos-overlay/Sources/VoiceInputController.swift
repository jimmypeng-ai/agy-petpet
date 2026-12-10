import AVFoundation
import Foundation
import Speech

final class VoiceInputController {
    private let audioEngine = AVAudioEngine()
    private var recognizer: SFSpeechRecognizer?
    private var recognitionRequest: SFSpeechAudioBufferRecognitionRequest?
    private var recognitionTask: SFSpeechRecognitionTask?
    private(set) var isListening = false

    var onTranscript: ((String) -> Void)?
    var onAudioLevel: ((CGFloat) -> Void)?
    var onError: ((String) -> Void)?
    var onStopped: (() -> Void)?

    func startListening() {
        guard !isListening else { return }

        SFSpeechRecognizer.requestAuthorization { [weak self] authStatus in
            DispatchQueue.main.async {
                guard let self = self else { return }
                guard authStatus == .authorized else {
                    self.onError?(L10n.tr("voice.errSpeechPermission"))
                    return
                }
                AVCaptureDevice.requestAccess(for: .audio) { granted in
                    DispatchQueue.main.async {
                        guard granted else {
                            self.onError?(L10n.tr("voice.errMicPermission"))
                            return
                        }
                        self.beginSession()
                    }
                }
            }
        }
    }

    func stopListening() {
        let wasListening = isListening
        isListening = false
        if audioEngine.isRunning {
            audioEngine.stop()
            audioEngine.inputNode.removeTap(onBus: 0)
        }
        recognitionRequest?.endAudio()
        recognitionTask?.cancel()
        recognitionRequest = nil
        recognitionTask = nil
        if wasListening {
            onStopped?()
        }
    }

    private func beginSession() {
        stopListening()

        let rec = SFSpeechRecognizer(locale: Locale(identifier: L10n.shared.speechLocaleIdentifier)) ?? SFSpeechRecognizer()
        guard let rec = rec, rec.isAvailable else {
            onError?(L10n.tr("voice.errUnavailable"))
            return
        }
        recognizer = rec

        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        recognitionRequest = request

        let inputNode = audioEngine.inputNode
        let format = inputNode.outputFormat(forBus: 0)
        inputNode.removeTap(onBus: 0)
        inputNode.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self, weak request] buffer, _ in
            request?.append(buffer)
            if let channelData = buffer.floatChannelData?[0] {
                let frameLength = Int(buffer.frameLength)
                var sum: Float = 0
                for i in 0..<frameLength {
                    let s = channelData[i]
                    sum += s * s
                }
                let rms = frameLength > 0 ? sqrt(sum / Float(frameLength)) : 0
                let normalized = min(1.0, max(0.0, CGFloat(rms * 14.0)))
                DispatchQueue.main.async {
                    self?.onAudioLevel?(normalized)
                }
            }
        }

        audioEngine.prepare()
        do {
            try audioEngine.start()
        } catch {
            inputNode.removeTap(onBus: 0)
            onError?(L10n.fmt("voice.errMicStart", ["error": error.localizedDescription]))
            return
        }

        isListening = true
        recognitionTask = rec.recognitionTask(with: request) { [weak self] result, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if let result = result {
                    self.onTranscript?(result.bestTranscription.formattedString)
                    if result.isFinal {
                        self.stopListening()
                    }
                }
                if let error = error, self.isListening {
                    let nsErr = error as NSError
                    // Ignore cancellation noise when user manually stops
                    if nsErr.code != 216 && nsErr.code != 1110 {
                        self.onError?(L10n.fmt("voice.errInterrupted", ["error": error.localizedDescription]))
                    }
                    self.stopListening()
                }
            }
        }
    }
}
