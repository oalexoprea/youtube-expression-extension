# Privacy Policy — YouTube Expressions AI (TensorFlow.js)

**Last updated:** December 8, 2026

YouTube Expressions AI runs **100% locally inside your browser** using TensorFlow.js.

## Data Collection and Processing

- **No video frames, images, facial landmarks, or expression statistics are collected, stored remotely, or transmitted** to any external server or third party.
- All neural network weights are bundled inside the extension package (`models/`).
- User preferences (such as selected language, Calm Mode, FPS, sensitivity threshold, and HUD toggles) are stored strictly locally in your browser via `chrome.storage.local`.
- Exported JSON/CSV expression timelines are generated locally on your device only when you explicitly click an export button.

## Permissions

- `storage`: used solely to persist your local extension preferences.
- `https://www.youtube.com/*`: used solely to overlay facial expression annotations and the optional HUD on the YouTube video player.

## Contact

For questions or feedback, please open an issue on the GitHub repository:
https://github.com/oalexoprea/youtube-expression-extension/issues
