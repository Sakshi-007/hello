# Logo Loops

Turn a customer's logo (SVG or PNG) into an 8-second looping MP4 for social.

```sh
npm install
npm run dev
```

- **Dashboard** (`/`): past videos with thumbnails; create, duplicate, delete.
- **Editor** (`/p/:id`): upload a logo, tune motion / background / finish / caption, pick export sizes, export MP4s.

Everything is stored locally in IndexedDB (`logo-loops` database). Export uses WebCodecs (H.264) + `mp4-muxer`,
so it needs a recent Chrome, Edge or Safari.

Rendering lives in `src/lib/render.ts`. All sizes are relative to the frame's short side and every animation
completes a whole number of cycles per loop, so each export is seamless and looks the same at every aspect ratio.
