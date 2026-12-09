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
                    self.onError?("请在系统设置中允许语音识别权限")
                    return
                }
                AVCaptureDevice.requestAccess(for: .audio) { granted in
                    DispatchQueue.main.async {
                        guard granted else {
                            self.onError?("请在系统设置中允许麦克风权限")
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

        let rec = SFSpeechRecognizer(locale: Locale(identifier: "zh-CN")) ?? SFSpeechRecognizer()
        guard let rec = rec, rec.isAvailable else {
            onError?("当前系统语音识别暂不可用")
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
            onError?("麦克风启动失败: \(error.localizedDescription)")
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
                        self.onError?("语音识别中断: \(error.localizedDescription)")
                    }
                    self.stopListening()
                }
            }
        }
    }
}
