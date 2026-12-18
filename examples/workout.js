import { sampleViews, kneeBend, squatCounter } from 'yantreo/vision'

// Supply a MediaPipe PoseLandmarker in IMAGE mode for each camera.
export function workout(views, models, target = 5) {
  const update = squatCounter()
  return async function sample() {
    const readings = await sampleViews(views, async (blob, id) => {
      const bitmap = await createImageBitmap(blob)
      try {
        const { landmarks } = models[id].detect(bitmap)
        if (landmarks.length !== 1) return null
        return kneeBend(landmarks[0], bitmap.width, bitmap.height)
      } finally {
        bitmap.close()
      }
    })
    const result = update(readings)
    return {
      ...result,
      suggestion: result.cue ?? (result.reps >= target ? 'Set complete. Take a break.' : 'Tracking your squat set')
    }
  }
}

export async function camera(deviceId) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { deviceId: { exact: deviceId } }, audio: false
  })
  try {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    await video.play()
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    return {
      capture: () => new Promise((resolve, reject) => {
        canvas.getContext('2d').drawImage(video, 0, 0)
        canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('No frame')), 'image/jpeg')
      }),
      close: () => stream.getTracks().forEach(track => track.stop())
    }
  } catch (error) {
    stream.getTracks().forEach(track => track.stop())
    throw error
  }
}
