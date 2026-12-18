import AppIntents
import Foundation
import Yantreo
import Security

struct StudioLights: AppIntent {
    static var title: LocalizedStringResource = "Turn on studio lights"
    static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

    func perform() async throws -> some IntentResult {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "Yantreo",
            kSecAttrAccount as String: "studio",
            kSecReturnData as String: true
        ]
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data, let token = String(data: data, encoding: .utf8),
              let origin = URL(string: "https://studio.example.org") else {
            throw Yantreo.Failure.invalidConfiguration
        }
        try await Yantreo(origin: origin, token: token).run("studio.on")
        return .result()
    }
}

struct StudioShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: StudioLights(),
                    phrases: ["Turn on studio lights with \(.applicationName)"],
                    shortTitle: "Studio lights", systemImageName: "lightbulb")
    }
}
