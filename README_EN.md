<div align="center">

# Funny Videounity — Web Edition

[![Funny Videounity landing screen](docs/assets/landing.png)](https://kumi0708.github.io/FunnyVideounity-Web/)

**A browser camera effect that cuts people out of the live feed, captures each moment, and flips the snapshots toward the viewer.**

[日本語](README.md) ・ [English](README_EN.md)

[![GitHub Pages](https://img.shields.io/badge/PLAY-GitHub%20Pages-ff5a26?style=for-the-badge&logo=github)](https://kumi0708.github.io/FunnyVideounity-Web/)
[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-f7df1e?style=for-the-badge&logo=javascript&logoColor=111)](app.js)
[![MediaPipe](https://img.shields.io/badge/AI-MediaPipe-00a7e1?style=for-the-badge&logo=google)](https://developers.google.com/mediapipe)

</div>

This project reimagines the mechanism from the Unity project [FunnyVideounity202406](https://github.com/kumi0708/FunnyVideounity202406) and the Qiita article [“Let's Build a Funny Video Effect!”](https://qiita.com/kumi0708/items/c77b5f5f0bcc6fa32ae2) as a web application.

## Features

- Displays a live webcam feed in the browser
- Uses AI-powered person segmentation
- Freezes each person layer at the exact moment it is created
- Flips snapshot layers toward the viewer with CSS 3D transforms
- Adjusts the capture interval, rotation speed, and mask appearance in real time
- Applies an optional pixelated privacy effect around the face
- Includes a camera-free demo mode
- Responsive on desktop and mobile screens

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/assets/demo.png" alt="Demo showing person snapshot layers flipping forward"></td>
    <td width="50%"><img src="docs/assets/settings.png" alt="Effect control panel"></td>
  </tr>
  <tr>
    <td align="center"><b>Flipping person snapshots</b></td>
    <td align="center"><b>Real-time controls</b></td>
  </tr>
</table>

## How it works

[![Funny Videounity technical architecture](docs/assets/architecture.png)](docs/assets/architecture.svg)

### Capturing the camera feed

The app requests the front-facing camera through `navigator.mediaDevices.getUserMedia()`.

```javascript
const stream = await navigator.mediaDevices.getUserMedia({
  video: {
    facingMode: 'user',
    width: { ideal: 1280 },
    height: { ideal: 720 }
  },
  audio: false
});
```

The stream is attached to a hidden `video` element and rendered to Canvas. The output is mirrored so interacting with it feels like looking into a mirror.

### Segmenting people

[MediaPipe Selfie Segmentation](https://developers.google.com/mediapipe/solutions/vision/image_segmenter) estimates a foreground mask for every camera frame. The person Canvas uses the Canvas 2D `source-in` compositing mode:

1. Draw the segmentation mask.
2. Set `globalCompositeOperation = 'source-in'`.
3. Draw the camera frame in the same position.
4. Keep only camera pixels covered by the person mask.

The original camera frame becomes the background, while the transparent person cutout becomes the foreground.

> The current model is optimized for selfie use. When multiple people are visible, all recognized people are combined into one foreground mask; the app does not track them as separate identities.

### Freezing the captured moment

By default, the app creates a new Canvas every 0.3 seconds and copies the current person cutout exactly once.

```javascript
const snapshotCanvas = document.createElement('canvas');
const snapshotContext = snapshotCanvas.getContext('2d');
snapshotContext.drawImage(liveCutoutCanvas, 0, 0);
```

The snapshot is never redrawn with newer camera frames. Each layer therefore preserves the pose and position from the moment it was created.

### Building the 3D flip

Like the Unity version, every snapshot rotates around the bottom center of the image.

```css
.viewport {
  perspective: 1150px;
}

.layer-canvas {
  transform-origin: 50% 100%;
  transform-style: preserve-3d;
}
```

JavaScript calculates the angle from the age of each layer:

```javascript
const angle = elapsedSeconds * degreesPerSecond;
layer.style.transform = `rotateX(${-angle}deg)`;
```

The default speed is 100 degrees per second, matching the Unity scene. A layer is removed from the DOM after reaching 180 degrees so Canvases do not accumulate indefinitely.

### Visual layer order

| Position | Content |
|---|---|
| Frontmost | Controls and status UI |
| Foreground | Captured flipping snapshots |
| Middle | Current live person cutout |
| Backmost | Current camera frame |

This creates the illusion that past snapshots are falling forward in front of the live camera image.

## Try it online

The app is published with GitHub Pages:

**[Open Funny Videounity](https://kumi0708.github.io/FunnyVideounity-Web/)**

Allow camera access when prompted. Select **Demo** to try the effect without a camera.

## Run locally

Camera APIs require localhost or an HTTPS origin. Do not open `index.html` directly.

```bash
git clone https://github.com/kumi0708/FunnyVideounity-Web.git
cd FunnyVideounity-Web
python3 -m http.server 4173
```

Open [http://localhost:4173](http://localhost:4173) in a modern browser.

## Controls

| Setting | Description | Default |
|---|---|---:|
| Flip layers | Enables snapshot generation | On |
| Anonymize | Applies a simple mosaic near the face | Off |
| Capture interval | Time between snapshots | 0.3 sec |
| Rotation speed | Speed of each forward flip | 100°/sec |
| Cutout | Adjusts the appearance of mask edges | 50% |

## Technology

| Technology | Purpose |
|---|---|
| HTML5 | Page structure, camera video element, and Canvases |
| CSS | Responsive interface, perspective, 3D transforms, and visual stacking |
| Vanilla JavaScript | Camera control, segmentation, compositing, and animation state |
| MediaDevices API | Webcam access |
| Canvas 2D API | Video rendering, masks, snapshots, and mosaic effects |
| MediaPipe Selfie Segmentation | Person foreground estimation |
| `requestAnimationFrame` | Render loop and flip animation |
| Fullscreen API | Full-screen preview |

MediaPipe is loaded from a CDN. The application does not upload or store the camera feed on an application server.

## Project structure

```text
FunnyVideounity-Web/
├── docs/assets/ # README screenshots and diagrams
├── index.html   # Interface and MediaPipe loader
├── styles.css   # UI, visual stacking, and CSS 3D effects
├── app.js       # Camera, segmentation, snapshots, and animation
├── README.md    # Japanese documentation
└── README_EN.md # English documentation
```

## Browser notes

- Requires a modern browser with `getUserMedia()` and Canvas support.
- Camera access only works on localhost or HTTPS origins.
- The first load requires internet access because MediaPipe is loaded from a CDN.
- Segmentation quality can decrease in dark, backlit, or low-contrast environments.
- Multiple people are combined into one person mask.
- Performance depends on camera resolution and device CPU/GPU performance.

## References

- [FunnyVideounity202406](https://github.com/kumi0708/FunnyVideounity202406)
- [Funny video effect article — Qiita](https://qiita.com/kumi0708/items/c77b5f5f0bcc6fa32ae2)
- [keijiro/BodyPixSample](https://github.com/keijiro/BodyPixSample)
- [MediaPipe](https://developers.google.com/mediapipe)
