import Foundation
import WebKit

/// Serves the web build copied into the app bundle (`Contents/Resources/public`) at
/// `crosswordly://app/`. A custom scheme rather than `file://` lets the game load its ES module
/// scripts and keep its progress in localStorage, as `capacitor://localhost` does in the iOS app.
final class BundledAssetsSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "crosswordly"
    static let startURL = URL(string: "crosswordly://app/index.html")!

    private let root: URL = Bundle.main.resourceURL!
        .appendingPathComponent("public", isDirectory: true)
        .standardizedFileURL

    /// Module scripts must come with a JavaScript type, so types are set explicitly rather than
    /// guessed by the system.
    private static let contentTypes: [String: String] = [
        "html": "text/html; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json",
        "webmanifest": "application/manifest+json",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "ico": "image/x-icon",
        "woff": "font/woff",
        "woff2": "font/woff2",
        "txt": "text/plain; charset=utf-8",
        "xml": "application/xml",
    ]

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        // The game routes by the URL hash (#/levels), so every page is index.html
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let fileURL = root.appendingPathComponent(path).standardizedFileURL

        guard fileURL.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: fileURL) else {
            let response = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!
            urlSchemeTask.didReceive(response)
            urlSchemeTask.didFinish()
            return
        }

        let contentType = Self.contentTypes[fileURL.pathExtension.lowercased()] ?? "application/octet-stream"
        let response = HTTPURLResponse(
            url: url,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": contentType,
                "Content-Length": String(data.count),
                "Cache-Control": "no-cache",
            ]
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        // Files load synchronously in start, so there is nothing left to cancel
    }
}
