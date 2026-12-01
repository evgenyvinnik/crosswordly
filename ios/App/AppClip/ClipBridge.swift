import UIKit
import WebKit

/// The App Clip's side of `window.webkit.messageHandlers.crosswordly`, like the Mac app's
/// WebBridge: haptics, the share sheet for links and for the picture of a solved grid, and the
/// "puzzle solved" signal that brings up the full-app offer. App Clips cannot use Game Center, so
/// those messages are ignored. Message shapes: `ShellMessage` in src/utils/nativePlatform.ts.
final class ClipBridge: NSObject, WKScriptMessageHandler {
    static let handlerName = "crosswordly"

    weak var webView: WKWebView?
    var onPuzzleSolved: (() -> Void)?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else {
            return
        }
        switch type {
        case "haptic":
            playHaptic(body["pattern"] as? String)
        case "shareLink":
            if let link = (body["url"] as? String).flatMap(URL.init(string:)) {
                share([link])
            }
        case "saveImage":
            if let dataUrl = body["dataUrl"] as? String,
               let comma = dataUrl.firstIndex(of: ","),
               let data = Data(base64Encoded: String(dataUrl[dataUrl.index(after: comma)...])),
               let image = UIImage(data: data) {
                share([image])
            }
        case "puzzleSolved":
            onPuzzleSolved?()
        default:
            break
        }
    }

    private func playHaptic(_ pattern: String?) {
        switch pattern {
        case "place":
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        case "error":
            UINotificationFeedbackGenerator().notificationOccurred(.error)
        case "success":
            UINotificationFeedbackGenerator().notificationOccurred(.success)
        default:
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
        }
    }

    /// The share sheet; "Save Image" is in it for pictures.
    private func share(_ items: [Any]) {
        guard let webView, var presenter = webView.window?.rootViewController else {
            return
        }
        while let presented = presenter.presentedViewController {
            presenter = presented
        }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        // iPad shows the sheet as a popover, which needs an anchor
        sheet.popoverPresentationController?.sourceView = webView
        sheet.popoverPresentationController?.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
        presenter.present(sheet, animated: true)
    }
}
