# YouTube Expresii AI (Chrome Extension MV3 + TensorFlow.js)

Extensie Chrome (Manifest V3) care detectează și analizează în timp real expresiile faciale din videoclipurile și Shorts-urile YouTube, rulând 100% local cu TensorFlow.js.

## Funcționalități (v1.1.0)

- **Mod Calmant / Simplificat (TSA)**: chenare pastel rotunjite, emoji mare cu cuvânt clar, stabilizare temporală anti-flicker, indiciu vizual scurt și opțiune de citire vocală blândă în română.
- **Mod Detaliat**: chenare per emoție cu procent de încredere, 68 repere faciale, estimare vârstă și gen, distribuție live și export cronologie în JSON/CSV.
- **100% Local**: modelele `tiny_face_detector`, `face_landmark_68_tiny`, `face_expression` și `age_gender` sunt împachetate local, fără server extern.

## Dezvoltare & Build

```bash
npm install
npm run build
```

Comanda `npm run build` compilează extensia în `dist/` și generează arhiva versionată `youtube-expression-extension-v<versiune>.zip`.

## Instalare în Google Chrome (Developer Mode)

1. Deschide `chrome://extensions`
2. Activează **Developer mode** (dreapta sus).
3. Apasă **Load unpacked** și selectează folderul `dist/`.
4. Deschide orice videoclip pe `https://www.youtube.com`.
