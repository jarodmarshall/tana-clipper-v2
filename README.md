# Tana Clipper V2

Chrome extension for capturing page selections and outputting [Tana Paste](docs/tana-paste-docs.pdf) ready for direct pasting into the Tana editor.

## Getting Started

1. Install dependencies (requires Node 18+):

   ```bash
   npm install
   ```

2. Build the extension into `dist/`:

   ```bash
   npm run build
   ```

   For iterative development:

   ```bash
   npm run dev
   ```

3. Load the unpacked extension in Chrome:
   - Open `chrome://extensions`
   - Enable **Developer mode**
   - Choose **Load unpacked** and pick the generated `dist/` directory

## Project Layout

- `src/` – TypeScript sources for background, content, popup, and shared modules.
- `public/` – Manifest v3, popup HTML, and icons copied from the earlier clipper UI.
- `scripts/` – build tooling (`scripts/build.mjs`) powered by esbuild.
- `docs/` – Official Tana Paste spec and sample generators (required reading before changes).

## Implemented Flow (Milestone 1)

- Context menu items trigger the content script to gather selected text, images, and links.
- Background service worker converts captured data into compliant Tana Paste and copies it to the clipboard.
- Metadata extraction attempts to populate author and published date when available.

See `docs/tana-paste-docs.pdf` and `docs/demos/` for format details and inspiration.
