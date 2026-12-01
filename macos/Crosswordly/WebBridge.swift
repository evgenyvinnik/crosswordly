import AppKit
import GameKit
import UniformTypeIdentifiers
import WebKit

/// Receives the game's `window.webkit.messageHandlers.crosswordly.postMessage(...)` calls, the Mac
/// counterparts of the Capacitor Share, Filesystem and Haptics plugins and of the Game Center
/// plugin the iOS app uses. The message shapes are `ShellMessage` in src/utils/nativePlatform.ts.
final class WebBridge: NSObject, WKScriptMessageHandler {
    static let handlerName = "crosswordly"

    weak var webView: WKWebView?

    /// Achievement progress and the leaderboard score waiting for Game Center sign-in
    private var queuedAchievements: [String: Double] = [:]
    private var queuedScore: (leaderboardId: String, score: Int)?
    /// Progress Game Center already has, so only real progress is reported
    private var knownProgress: [String: Double]?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else {
            return
        }
        switch type {
        case "haptic":
            playHaptic(body["pattern"] as? String)
        case "shareLink":
            if let link = (body["url"] as? String).flatMap(URL.init(string:)) {
                shareLink(link)
            }
        case "saveImage":
            if let dataUrl = body["dataUrl"] as? String, let fileName = body["fileName"] as? String {
                saveImage(dataUrl: dataUrl, fileName: fileName)
            }
        case "gameCenter":
            handleGameCenter(body)
        default:
            break
        }
    }

    /// Force Touch trackpads tap back while a finger rests on them, such as during a drag.
    private func playHaptic(_ pattern: String?) {
        let performer = NSHapticFeedbackManager.defaultPerformer
        switch pattern {
        case "place", "success":
            performer.perform(.levelChange, performanceTime: .now)
        case "tap":
            performer.perform(.alignment, performanceTime: .now)
        default:
            performer.perform(.generic, performanceTime: .now)
        }
    }

    /// Opens the share menu (Messages, Mail, AirDrop, Notes, Copy Link…) where the pointer is,
    /// which is over the Share button the player just clicked.
    private func shareLink(_ link: URL) {
        guard let webView, let window = webView.window else {
            return
        }
        let point = webView.convert(window.mouseLocationOutsideOfEventStream, from: nil)
        let picker = NSSharingServicePicker(items: [link])
        picker.delegate = self
        picker.show(relativeTo: NSRect(x: point.x, y: point.y, width: 1, height: 1), of: webView, preferredEdge: .minY)
    }

    /// Saves the picture of the solved grid where the player chooses.
    private func saveImage(dataUrl: String, fileName: String) {
        guard let comma = dataUrl.firstIndex(of: ","),
              let data = Data(base64Encoded: String(dataUrl[dataUrl.index(after: comma)...])),
              let window = webView?.window
        else {
            return
        }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = fileName
        panel.allowedContentTypes = [.png]
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { response in
            guard response == .OK, let destination = panel.url else {
                return
            }
            do {
                try data.write(to: destination, options: .atomic)
            } catch {
                NSAlert(error: error).beginSheetModal(for: window)
            }
        }
    }
}

// MARK: - Game Center

extension WebBridge: GKGameCenterControllerDelegate {
    private func handleGameCenter(_ body: [String: Any]) {
        switch body["action"] as? String {
        case "authenticate":
            authenticate()
        case "reportAchievements":
            for item in body["achievements"] as? [[String: Any]] ?? [] {
                guard let id = item["id"] as? String, let percent = item["percent"] as? Double else {
                    continue
                }
                queuedAchievements[id] = max(queuedAchievements[id] ?? 0, min(100, percent))
            }
            flushGameCenter()
        case "submitScore":
            if let leaderboardId = body["leaderboardId"] as? String, let score = body["score"] as? Int {
                queuedScore = (leaderboardId, score)
                flushGameCenter()
            }
        case "showDashboard":
            showDashboard()
        default:
            break
        }
    }

    /// Signs in, showing Apple's sign-in sheet over the window if needed, then sends anything the
    /// game reported in the meantime.
    private func authenticate() {
        GKLocalPlayer.local.authenticateHandler = { [weak self] viewController, _ in
            if let viewController {
                self?.present(viewController)
                return
            }
            self?.flushGameCenter()
        }
    }

    private func flushGameCenter() {
        // Shows or hides the game's Game Center menu item (`isGameCenterSignedIn` in AppMenu.tsx)
        let authenticated = GKLocalPlayer.local.isAuthenticated
        webView?.evaluateJavaScript(
            "window.dispatchEvent(new CustomEvent('crosswordly:gamecenter', { detail: { authenticated: \(authenticated) } }))"
        )
        guard authenticated else {
            return
        }
        if let (leaderboardId, score) = queuedScore {
            queuedScore = nil
            GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [leaderboardId]) { _ in }
        }
        guard !queuedAchievements.isEmpty else {
            return
        }
        loadKnownProgress { [weak self] known in
            guard let self else {
                return
            }
            let achievements = self.queuedAchievements
                .filter { id, percent in percent > (known[id] ?? 0) }
                .map { id, percent -> GKAchievement in
                    let achievement = GKAchievement(identifier: id)
                    achievement.percentComplete = percent
                    achievement.showsCompletionBanner = true
                    return achievement
                }
            self.queuedAchievements = [:]
            guard !achievements.isEmpty else {
                return
            }
            GKAchievement.report(achievements) { [weak self] error in
                guard error == nil else {
                    return
                }
                for achievement in achievements {
                    self?.knownProgress?[achievement.identifier] = achievement.percentComplete
                }
            }
        }
    }

    private func loadKnownProgress(_ completion: @escaping ([String: Double]) -> Void) {
        if let knownProgress {
            completion(knownProgress)
            return
        }
        GKAchievement.loadAchievements { [weak self] achievements, _ in
            DispatchQueue.main.async {
                let known = Dictionary(
                    (achievements ?? []).map { ($0.identifier, $0.percentComplete) },
                    uniquingKeysWith: { first, second in max(first, second) }
                )
                self?.knownProgress = known
                completion(known)
            }
        }
    }

    private func showDashboard() {
        guard GKLocalPlayer.local.isAuthenticated else {
            authenticate()
            return
        }
        let dashboard = GKGameCenterViewController(state: .dashboard)
        dashboard.gameCenterDelegate = self
        present(dashboard)
    }

    /// Shows Game Center's sign-in and dashboard as sheets on the game window.
    private func present(_ viewController: NSViewController) {
        webView?.window?.contentViewController?.presentAsSheet(viewController)
    }

    func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(nil)
    }
}

extension WebBridge: NSSharingServicePickerDelegate {
    /// Puts "Copy Link" first when the system menu does not offer it already.
    func sharingServicePicker(
        _ sharingServicePicker: NSSharingServicePicker,
        sharingServicesForItems items: [Any],
        proposedSharingServices proposedServices: [NSSharingService]
    ) -> [NSSharingService] {
        guard let link = items.first as? URL,
              !proposedServices.contains(where: { $0.title.localizedCaseInsensitiveContains("copy") })
        else {
            return proposedServices
        }
        let image = NSImage(systemSymbolName: "link", accessibilityDescription: nil) ?? NSImage()
        let copyLink = NSSharingService(title: "Copy Link", image: image, alternateImage: nil) {
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(link.absoluteString, forType: .string)
        }
        return [copyLink] + proposedServices
    }
}
