import AppKit
import WebKit

/// Hosts the game's web view. Pages load from the app bundle through `BundledAssetsSchemeHandler`,
/// so the game works offline and makes no network requests; links that leave the game (privacy
/// policy, support) open in the default browser.
final class GameViewController: NSViewController {
    private let bridge = WebBridge()
    private var webView: WKWebView!
    private var recentCrashes: [Date] = []

    /// Runs before the game's scripts. The game is not a web page, so the browser's context menu
    /// (Reload, Inspect Element and so on) stays off outside text fields.
    private static let pageScript = """
    document.addEventListener('contextmenu', (event) => {
      if (!event.target.closest('input, textarea, [contenteditable="true"]')) {
        event.preventDefault();
      }
    });
    """

    override func loadView() {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(BundledAssetsSchemeHandler(), forURLScheme: BundledAssetsSchemeHandler.scheme)
        // The game detects the Mac app by this handler (`isMacApp` in src/utils/nativePlatform.ts)
        configuration.userContentController.add(bridge, name: WebBridge.handlerName)
        configuration.userContentController.addUserScript(
            WKUserScript(source: Self.pageScript, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
        configuration.applicationNameForUserAgent = "Crosswordly"

        let container = NSView(frame: NSRect(x: 0, y: 0, width: 1280, height: 860))
        container.wantsLayer = true
        container.layer?.backgroundColor = AppDelegate.pageColor.cgColor

        let webView = WKWebView(frame: container.bounds, configuration: configuration)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.underPageBackgroundColor = AppDelegate.pageColor
        // Hidden until the first page has loaded, so the window never flashes white
        webView.alphaValue = 0
        #if DEBUG
        if #available(macOS 13.3, *) {
            webView.isInspectable = true
        }
        #endif
        container.addSubview(webView)

        bridge.webView = webView
        self.webView = webView
        view = container
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView.load(URLRequest(url: BundledAssetsSchemeHandler.startURL))
    }
}

extension GameViewController: WKNavigationDelegate {
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url,
              let scheme = url.scheme?.lowercased(),
              ["http", "https", "mailto"].contains(scheme)
        else {
            // The bundled game, and the about:blank frame html2canvas renders the share image in
            decisionHandler(.allow)
            return
        }
        if navigationAction.navigationType == .linkActivated || navigationAction.targetFrame?.isMainFrame != false {
            NSWorkspace.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView.alphaValue == 0 else {
            return
        }
        NSAnimationContext.runAnimationGroup { context in
            context.duration = 0.15
            webView.animator().alphaValue = 1
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // Progress lives in localStorage, so a reload picks up where the player left off. A page
        // that keeps crashing as it starts is left alone rather than restarted forever.
        let now = Date()
        recentCrashes = recentCrashes.filter { now.timeIntervalSince($0) < 30 } + [now]
        if recentCrashes.count <= 3 {
            webView.reload()
        }
    }
}

extension GameViewController: WKUIDelegate {
    /// `target="_blank"` links (privacy policy, support) open in the default browser.
    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = navigationAction.request.url, ["http", "https", "mailto"].contains(url.scheme?.lowercased() ?? "") {
            NSWorkspace.shared.open(url)
        }
        return nil
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptAlertPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping () -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = message
        if let window = webView.window {
            alert.beginSheetModal(for: window) { _ in completionHandler() }
        } else {
            alert.runModal()
            completionHandler()
        }
    }
}
