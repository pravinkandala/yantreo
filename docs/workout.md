# Two cameras, one counter

The [workout example](../examples/workout.js) accepts named capture functions. Each returns an image Blob. One view can fail while the other continues. A slow view still delays the batch, so set timeouts on network sources. Keep the images in memory and only emit the count to rules.

Use a secure browser context. Bundle [MediaPipe Tasks Vision](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web) with your app, and host its matching WASM files and pose model locally. Pin and review these assets in your app. They are optional and excluded from the SDK. The detector runs synchronously. Use a worker for continuous capture.

```js
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { camera, workout } from './examples/workout.js'

async function start(frontId, sideId, home, signal) {
  const files = await FilesetResolver.forVisionTasks('/wasm')
  const models = {}
  const cameras = {}
  try {
    for (const [name, id] of Object.entries({ front: frontId, side: sideId })) {
      models[name] = await PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: '/models/pose_landmarker_lite.task' },
        runningMode: 'IMAGE', numPoses: 2
      })
      cameras[name] = await camera(id)
    }
    const sample = workout({
      front: cameras.front.capture,
      side: cameras.side.capture
    }, models, 5)
    let previous = 0
    while (!signal.aborted) {
      const result = await sample()
      if (signal.aborted) break
      if (result.reps !== previous) {
        previous = result.reps
        await home.emit('squats.count', previous)
      }
      if (previous >= 5) break
      await new Promise(resolve => setTimeout(resolve, 120))
    }
  } finally {
    for (const input of Object.values(cameras)) input.close()
    for (const detector of Object.values(models)) detector.close()
  }
}
```

Ask participants for consent before starting. Let them select inputs via `navigator.mediaDevices.enumerateDevices()` and provide a visible stop control wired to `AbortController.abort()`. Stop on page hide. Some phones allow only one camera at a time. Pass just one view in that case.

For Wi-Fi cameras, a trusted backend can call `sampleViews({ side: () => hub.snapshot('camera.side'), front: () => hub.snapshot('camera.front') }, estimate)` with a local estimator. Never send a hub token to browser code. The gateway does not serve frames.

The counter uses a projected hip–knee–ankle angle. It prefers a continuous view and restarts on tracking loss. Use a side view for the clearest bend. Thresholds are illustrative, not exercise targets. This example measures motion and suggests a break after the selected set. It cannot assess injury risk or prescribe a workout. Validate against your own lighting, angles and participants before use.
