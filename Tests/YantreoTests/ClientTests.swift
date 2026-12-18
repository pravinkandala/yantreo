import XCTest
import Yantreo

final class ClientTests: XCTestCase {
    func testCredentialsRequireTLS() {
        let token = String(repeating: "a", count: 64)
        XCTAssertThrowsError(try Yantreo(origin: URL(string: "http://example.org")!, token: token))
        XCTAssertNoThrow(try Yantreo(origin: URL(string: "https://example.org")!, token: token))
    }
}
