import StoreKit
import SwiftUI
import WebKit

/// The App Clip: the game without installing it, opened from a shared puzzle link
/// (`https://crosswordly.ca/#/crossword/…`) in Messages or Safari, or from the App Store. It plays
/// the same web build as the app, from the app's `public` folder, through a plain web view (no
/// Capacitor, to stay small). After a solved puzzle it offers the full app. See APP_CLIP.md.
@main
struct CrosswordlyClipApp: App {
    @StateObject private var model = ClipModel()

    var body: some Scene {
        WindowGroup {
            ClipWebView(model: model)
                .background(Color(red: 0xF6 / 255, green: 0xF5 / 255, blue: 0xF0 / 255).ignoresSafeArea())
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL {
                        model.open(url)
                    }
                }
                .appStoreOverlay(isPresented: $model.showsFullAppOffer) {
                    SKOverlay.AppClipConfiguration(position: .bottom)
                }
                #if DEBUG
                // Xcode's App Clip invocation URL (Edit Scheme → Run → _XCAppClipURL), also set by
                // `SIMCTL_CHILD__XCAppClipURL=… xcrun simctl launch`, which delivers no activity
                .onAppear {
                    if let link = ProcessInfo.processInfo.environment["_XCAppClipURL"].flatMap(URL.init(string:)) {
                        model.open(link)
                    }
                }
                #endif
        }
    }
}

/// Keeps the web view's state: the link the clip was opened with and the full-app offer.
final class ClipModel: ObservableObject {
    @Published var showsFullAppOffer = false

    weak var webView: WKWebView?
    private var isLoaded = false
    private var pendingRoute: String?

    /// Shows the puzzle a link points to: everything after `#` is the game's route.
    func open(_ url: URL) {
        guard let route = url.fragment, !route.isEmpty else {
            return
        }
        if isLoaded, let webView {
            navigate(webView, to: route)
        } else {
            pendingRoute = route
        }
    }

    func didLoad(_ webView: WKWebView) {
        isLoaded = true
        if let route = pendingRoute {
            pendingRoute = nil
            navigate(webView, to: route)
        }
    }

    private func navigate(_ webView: WKWebView, to route: String) {
        guard let quoted = String(data: (try? JSONEncoder().encode(route)) ?? Data(), encoding: .utf8) else {
            return
        }
        webView.evaluateJavaScript("window.location.hash = \(quoted)")
    }
}

/// The game's web view, with the same `crosswordly://app/` scheme as the Mac app.
struct ClipWebView: UIViewRepresentable {
    let model: ClipModel

    func makeCoordinator() -> Coordinator {
        Coordinator(model: model)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(BundledAssetsSchemeHandler(), forURLScheme: BundledAssetsSchemeHandler.scheme)
        configuration.userContentController.add(context.coordinator.bridge, name: ClipBridge.handlerName)
        // Tells the game it runs in the App Clip (`isAppClip` in src/utils/nativePlatform.ts)
        configuration.userContentController.addUserScript(
            WKUserScript(source: "window.crosswordlyShell = 'clip';", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        context.coordinator.bridge.webView = webView
        context.coordinator.bridge.onPuzzleSolved = { [weak model] in
            model?.showsFullAppOffer = true
        }
        model.webView = webView
        webView.load(URLRequest(url: BundledAssetsSchemeHandler.startURL))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        let model: ClipModel
        let bridge = ClipBridge()

        init(model: ClipModel) {
            self.model = model
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            model.didLoad(webView)
        }

        /// Links that leave the game (privacy policy, support) open in Safari.
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url,
                  ["http", "https", "mailto"].contains(url.scheme?.lowercased() ?? "")
            else {
                decisionHandler(.allow)
                return
            }
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }
    }
}
