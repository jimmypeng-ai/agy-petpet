import Darwin
import Foundation

final class DirectoryWatcher {
    private var sources: [DispatchSourceFileSystemObject] = []
    private var fileDescriptors: [Int32] = []
    private var debounceItem: DispatchWorkItem?
    private let onChanged: () -> Void

    init(directories: [URL], onChanged: @escaping () -> Void) {
        self.onChanged = onChanged
        for url in directories {
            try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
            watchDirectory(url)
        }
    }

    deinit {
        stop()
    }

    func stop() {
        debounceItem?.cancel()
        debounceItem = nil
        for source in sources {
            source.cancel()
        }
        sources.removeAll()
        fileDescriptors.removeAll()
    }

    private func watchDirectory(_ url: URL) {
        let fd = open(url.path, O_EVTONLY)
        guard fd >= 0 else { return }

        let source = DispatchSource.makeFileSystemObjectSource(
            fileDescriptor: fd,
            eventMask: [.write, .rename, .delete, .extend, .attrib],
            queue: .main
        )

        source.setEventHandler { [weak self] in
            self?.scheduleDebounce()
        }

        source.setCancelHandler {
            close(fd)
        }

        fileDescriptors.append(fd)
        sources.append(source)
        source.resume()
    }

    private func scheduleDebounce() {
        debounceItem?.cancel()
        let item = DispatchWorkItem { [weak self] in
            self?.onChanged()
        }
        debounceItem = item
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5, execute: item)
    }
}
