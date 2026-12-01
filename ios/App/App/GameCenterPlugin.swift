import Capacitor
import GameKit
import UIKit

/// Game Center for the web game: sign-in, achievements, the "Puzzles Solved" leaderboard and the
/// Game Center dashboard. The JavaScript side is `src/utils/gameCenter.ts`, which works out every
/// achievement's progress from the player's solved puzzles and reports it here. Registered by
/// `BridgeViewController.capacitorDidLoad()` in SceneDelegate.swift.
@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin, GKGameCenterControllerDelegate {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reportAchievements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submitScore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showDashboard", returnType: CAPPluginReturnPromise),
    ]

    /// Progress Game Center already has, so only real progress is reported (and an achievement's
    /// banner shows once, when it is earned).
    private var knownProgress: [String: Double]?

    /// Signs the player in to Game Center, showing Apple's sign-in sheet if needed. Resolves with
    /// `authenticated: false` when the player is not signed in or turned Game Center off.
    @objc func authenticate(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let player = GKLocalPlayer.local
            if player.isAuthenticated {
                call.resolve(["authenticated": true])
                return
            }
            var isResolved = false
            player.authenticateHandler = { [weak self] viewController, _ in
                if let viewController {
                    self?.bridge?.viewController?.present(viewController, animated: true)
                    return
                }
                if !isResolved {
                    isResolved = true
                    call.resolve(["authenticated": player.isAuthenticated])
                }
            }
        }
    }

    /// Reports `achievements: [{ id, percent }]`, skipping any that are not further along than
    /// Game Center already knows.
    @objc func reportAchievements(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else {
            call.resolve()
            return
        }
        let requested: [(String, Double)] = (call.getArray("achievements", JSObject.self) ?? []).compactMap { item in
            guard let id = item["id"] as? String, let percent = item["percent"] as? Double else {
                return nil
            }
            return (id, min(100, max(0, percent)))
        }
        loadKnownProgress { [weak self] known in
            let achievements = requested
                .filter { id, percent in percent > (known[id] ?? 0) }
                .map { id, percent -> GKAchievement in
                    let achievement = GKAchievement(identifier: id)
                    achievement.percentComplete = percent
                    achievement.showsCompletionBanner = true
                    return achievement
                }
            guard !achievements.isEmpty else {
                call.resolve()
                return
            }
            GKAchievement.report(achievements) { error in
                if let error {
                    call.reject(error.localizedDescription)
                    return
                }
                for achievement in achievements {
                    self?.knownProgress?[achievement.identifier] = achievement.percentComplete
                }
                call.resolve()
            }
        }
    }

    /// Submits `score` to the leaderboard `leaderboardId`. Game Center keeps each player's best.
    @objc func submitScore(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else {
            call.resolve()
            return
        }
        guard let leaderboardId = call.getString("leaderboardId"), let score = call.getInt("score") else {
            call.reject("leaderboardId and score are required")
            return
        }
        GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [leaderboardId]) { error in
            if let error {
                call.reject(error.localizedDescription)
            } else {
                call.resolve()
            }
        }
    }

    /// Opens the Game Center dashboard: achievements, leaderboards and friends.
    @objc func showDashboard(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard GKLocalPlayer.local.isAuthenticated else {
                call.reject("Not signed in to Game Center")
                return
            }
            let dashboard = GKGameCenterViewController(state: .dashboard)
            dashboard.gameCenterDelegate = self
            self.bridge?.viewController?.present(dashboard, animated: true)
            call.resolve()
        }
    }

    public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
    }

    private func loadKnownProgress(_ completion: @escaping ([String: Double]) -> Void) {
        if let knownProgress {
            completion(knownProgress)
            return
        }
        GKAchievement.loadAchievements { [weak self] achievements, _ in
            let known = Dictionary(
                (achievements ?? []).map { ($0.identifier, $0.percentComplete) },
                uniquingKeysWith: { first, second in max(first, second) }
            )
            self?.knownProgress = known
            completion(known)
        }
    }
}
