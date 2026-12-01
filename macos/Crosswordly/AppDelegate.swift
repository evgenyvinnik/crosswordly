import AppKit

/// The Mac app: one window that plays the same web game as the website and the iOS and Android
/// apps, from the copy bundled in `public/` (`npm run build:mac`). See MAC.md.
@main
final class AppDelegate: NSObject, NSApplicationDelegate {
    static let supportURL = URL(string: "https://crosswordly.ca/support.html")!
    static let privacyURL = URL(string: "https://crosswordly.ca/privacy.html")!
    static let pageColor = NSColor(srgbRed: 0xF6 / 255, green: 0xF5 / 255, blue: 0xF0 / 255, alpha: 1)

    private var window: NSWindow?

    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        // NSApplication only holds its delegate weakly
        withExtendedLifetime(delegate) {
            app.run()
        }
    }

    func applicationWillFinishLaunching(_ notification: Notification) {
        // The game is designed in light colours only, as in the iOS app (UIUserInterfaceStyle)
        NSApp.appearance = NSAppearance(named: .aqua)
        NSApp.mainMenu = makeMainMenu()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1280, height: 860),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "Crosswordly"
        // The title bar takes the page colour, so the window reads as one surface
        window.titlebarAppearsTransparent = true
        window.backgroundColor = Self.pageColor
        // Narrow windows get the phone layout, wide ones the word bank beside the board
        window.minSize = NSSize(width: 480, height: 640)
        window.tabbingMode = .disallowed
        window.collectionBehavior = [.fullScreenPrimary]
        window.contentViewController = GameViewController()
        window.setContentSize(NSSize(width: 1280, height: 860))
        if !window.setFrameUsingName("GameWindow") {
            window.center()
        }
        window.setFrameAutosaveName("GameWindow")
        window.makeKeyAndOrderFront(nil)
        self.window = window
    }

    /// A single-window game: closing the window quits, so there is never an app without a way back
    /// to its window.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool {
        true
    }

    @objc private func openSupport(_ sender: Any?) {
        NSWorkspace.shared.open(Self.supportURL)
    }

    @objc private func openPrivacyPolicy(_ sender: Any?) {
        NSWorkspace.shared.open(Self.privacyURL)
    }

    private func makeMainMenu() -> NSMenu {
        let mainMenu = NSMenu()

        let appMenu = NSMenu()
        appMenu.addItem(
            withTitle: "About Crosswordly",
            action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)),
            keyEquivalent: ""
        )
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Hide Crosswordly", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(
            withTitle: "Hide Others",
            action: #selector(NSApplication.hideOtherApplications(_:)),
            keyEquivalent: "h"
        )
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(
            withTitle: "Show All",
            action: #selector(NSApplication.unhideAllApplications(_:)),
            keyEquivalent: ""
        )
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Quit Crosswordly", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        addSubmenu(appMenu, titled: "Crosswordly", to: mainMenu)

        let fileMenu = NSMenu(title: "File")
        fileMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        addSubmenu(fileMenu, titled: "File", to: mainMenu)

        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        addSubmenu(editMenu, titled: "Edit", to: mainMenu)

        let viewMenu = NSMenu(title: "View")
        let fullScreen = viewMenu.addItem(
            withTitle: "Enter Full Screen",
            action: #selector(NSWindow.toggleFullScreen(_:)),
            keyEquivalent: "f"
        )
        fullScreen.keyEquivalentModifierMask = [.command, .control]
        addSubmenu(viewMenu, titled: "View", to: mainMenu)

        let windowMenu = NSMenu(title: "Window")
        windowMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windowMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        windowMenu.addItem(.separator())
        windowMenu.addItem(
            withTitle: "Bring All to Front",
            action: #selector(NSApplication.arrangeInFront(_:)),
            keyEquivalent: ""
        )
        addSubmenu(windowMenu, titled: "Window", to: mainMenu)
        NSApp.windowsMenu = windowMenu

        let helpMenu = NSMenu(title: "Help")
        helpMenu.addItem(withTitle: "Crosswordly Support", action: #selector(openSupport(_:)), keyEquivalent: "?")
            .target = self
        helpMenu.addItem(withTitle: "Privacy Policy", action: #selector(openPrivacyPolicy(_:)), keyEquivalent: "")
            .target = self
        addSubmenu(helpMenu, titled: "Help", to: mainMenu)
        NSApp.helpMenu = helpMenu

        return mainMenu
    }

    private func addSubmenu(_ submenu: NSMenu, titled title: String, to menu: NSMenu) {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.submenu = submenu
        menu.addItem(item)
    }
}
