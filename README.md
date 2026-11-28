# Fieldnotes Studio in TypeScript

A separate rebuild of the Galaxy A17 photography, cinematography, and editing PWA. The Y2K interface, lesson content, model weights, and browser storage keys come from the Fieldnotes release.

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
