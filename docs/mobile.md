# Mobile and web integration

Run the [gateway](../examples/gateway.js) on a trusted host. The simulator and live mode share the same action IDs. Put a TLS reverse proxy on your private network in front of 127.0.0.1:7171. Use a certificate trusted by the phone, preserve the Authorization header, disable retries for POST and restrict access to your devices. Leave the Node listener on loopback. A phone's loopback points to the phone itself.

Give each client a distinct random 32-byte hex token. In the gateway's clients array, name precisely the actions that token may run. For the shortcut below use only `studio.on`. Deliver tokens during private setup. Keep them out of app bundles, source, URLs, crash reports and logs. Remove the grant and restart the gateway to revoke it.

## Apple platforms

Add this repository as a local Swift package or use its Git URL with Xcode's Add Package Dependencies. Link the Yantreo product. Use iOS 16+ or macOS 13+. Add a local network usage description for local access.

```swift
import Yantreo

let home = try Yantreo(origin: serverURL, token: keychainToken)
let choices = try await home.catalog()
try await home.run("studio.on")
```

To expose an action in Shortcuts, add [StudioShortcuts.swift](../examples/ios/StudioShortcuts.swift) to the app target. Replace the example origin. During setup, save the token as UTF-8 data in a generic password item in the same Keychain access group, service `Yantreo`, account `studio`, accessibility `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`. First run a request in the foreground so the user can grant network access. Build and install the app, then search Shortcuts for its name. Add more intents and phrases for other user-facing features. [AppShortcutsProvider](https://developer.apple.com/documentation/appintents/appshortcutsprovider) is compiled into the host app. Changing server JSON alone cannot register an intent.

## Android

Copy [Yantreo.kt](../android/Yantreo.kt) into the app's Kotlin source set. It uses Android's built-in JSON and HTTPS support. Declare `android.permission.INTERNET` and follow the platform's local network permission requirements for your target SDK. Keep the token encrypted with a key protected by Android Keystore. Use an IO dispatcher in apps with coroutines.

```kotlin
import io.github.pravinkandala.yantreo.Yantreo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

val home = Yantreo(serverOrigin, decryptedToken)
val choices = withContext(Dispatchers.IO) { home.catalog() }
withContext(Dispatchers.IO) { home.run("studio.on") }
```

## Browser

Serve the UI and gateway API from one HTTPS origin. Route only `/v1/actions` and its children to Yantreo. No cross-origin permissions are enabled. Use a short-lived session broker for shared browsers. For a private demo, enter a dedicated token at runtime and keep it in memory.

```js
import { client } from 'yantreo/client'

const home = client({ url: location.origin, token })
for (const { id, label } of await home.catalog()) {
  const button = document.createElement('button')
  button.textContent = label
  button.onclick = () => home.run(id).catch(() => alert('Check the device before retrying'))
  document.body.append(button)
}
```
