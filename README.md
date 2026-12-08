# YouTube Expressions AI (Chrome Extension MV3 + TensorFlow.js)

Chrome extension (Manifest V3) that detects and analyzes facial expressions in real time on YouTube videos and Shorts, running 100% locally with TensorFlow.js.

Primary language is **English**, with built-in support for **French (`Français`)** and **Romanian (`Română`)** — both in the popup/overlay/voice readout language switcher and in Chrome Web Store `_locales` (`en`, `fr`, `ro`).

## Features (v1.2.0)

- **Multi-language (EN / FR / RO)**: switch instantly between English (default), French, and Romanian in the popup; updates the popup UI, YouTube HUD, canvas labels/cues, gentle voice readout (`en-US` / `fr-FR` / `ro-RO`), and CSV exports.
- **Calm / Simplified Mode (ASD)**: rounded pastel frames, large emoji with clear label, anti-flicker temporal smoothing, optional short visual cue, and optional gentle voice readout.
- **Detailed Mode**: per-emotion bounding boxes with confidence percentages, 68 facial landmarks, optional age & gender estimation, live distribution chart, and JSON/CSV timeline export.
- **100% Local**: `tiny_face_detector`, `face_landmark_68_tiny`, `face_expression`, and `age_gender` models are bundled locally — no external servers.

## Development & Build

```bash
npm install
npm run build
```

`npm run build` runs `tsc --noEmit && node build.mjs`, compiles the extension into `dist/`, validates `dist/manifest.json` and `_locales/{en,fr,ro}/messages.json`, and creates `../youtube-expression-extension-v<version>.zip` for Chrome Web Store upload.

## Install in Google Chrome (Developer Mode)

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `dist/` folder.
4. Open any video on `https://www.youtube.com`.
