# Fieldnotes Studio in TypeScript

**Fieldnotes Studio** is a TypeScript progressive web app that teaches photography, filmmaking, and editing using a Samsung Galaxy A17. Its Y2K digital-camera interface pairs short lessons and interactive quizzes with shooting assignments, progress tracking, and portfolio milestones.

Learners can capture photos and videos in the browser, edit photos, preview video trims and color grades, and plan shoots around weather and natural light. An on-device machine-learning model flags likely blur, underexposure, and overexposure, giving learners specific details to check before their next shoot.
## Open the included preview

With Node.js 22 or later, run this in the extracted folder:

```sh
node tools/serve-preview.mjs
```

Open [the dashboard](http://127.0.0.1:4173/#dashboard). The local preview has its own browser storage. Press Ctrl+C to stop the preview.

## Edit and rebuild

```sh
npm ci
npm run typecheck
npm run dev
```

Strict TypeScript source lives in `src/` and `worker/`. HTML, CSS, the manifest, and media live in `site/`. `npm run build` compiles the browser modules and packages the Sites Worker at `dist/server/index.js`. The offline Python training script is in `tools/train-quality.py`.

The camera uses browser capabilities. The sample photo critique runs on the device. Maps and forecasts need an internet connection.
