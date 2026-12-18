// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "Yantreo",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [.library(name: "Yantreo", targets: ["Yantreo"])],
    targets: [
        .target(name: "Yantreo"),
        .testTarget(name: "YantreoTests", dependencies: ["Yantreo"])
    ]
)
