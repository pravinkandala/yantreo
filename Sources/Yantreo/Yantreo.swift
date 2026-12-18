import Foundation

public struct HomeAction: Decodable, Identifiable, Sendable {
    public let id: String
    public let label: String
}

private final class RejectRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

public struct Yantreo: Sendable {
    public enum Failure: Error { case invalidConfiguration, invalidAction, rejected }
    private let endpoint: URL
    private let token: String

    public init(origin: URL, token: String) throws {
        guard origin.scheme == "https", origin.host?.isEmpty == false,
              origin.user == nil, origin.password == nil, origin.query == nil,
              origin.fragment == nil, ["", "/"].contains(origin.path),
              token.wholeMatch(of: #/[0-9a-f]{64}/#) != nil else {
            throw Failure.invalidConfiguration
        }
        endpoint = origin.appending(path: "v1/actions")
        self.token = token
    }

    public func catalog() async throws -> [HomeAction] {
        let data = try await send(endpoint, method: "GET")
        return try JSONDecoder().decode([HomeAction].self, from: data)
    }

    public func run(_ id: String) async throws {
        guard id.wholeMatch(of: #/[a-z][a-z0-9_.-]{0,63}/#) != nil else {
            throw Failure.invalidAction
        }
        _ = try await send(endpoint.appending(component: id), method: "POST")
    }

    private func send(_ url: URL, method: String) async throws -> Data {
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        request.httpMethod = method
        request.httpShouldHandleCookies = false
        request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
        let (data, response) = try await URLSession.shared.data(for: request, delegate: RejectRedirects())
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw Failure.rejected }
        return data
    }
}
