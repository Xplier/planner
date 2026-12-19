# Planner

A simple Trello + Google Docs style app:

- **Board** — columns and cards you can add, rename, delete, and drag around.
- **Notes** — a document editor where you can just type, with basic formatting.

Everything saves automatically in your browser (`localStorage`), so your board
and notes persist on the device/browser you use.

## Tech

Plain static site — HTML, CSS, and vanilla JavaScript. No build step, no backend.

- `index.html` — markup and layout
- `styles.css` — black & white theme, bundled font
- `app.js` — the board (columns, cards, drag-and-drop)
- `editor.js` — tab switching + the Notes editor
- `fonts/` — the bundled Mono Terminal Cams font

## Running locally

Serve the folder with any static file server and open it in a browser, e.g. with
VS Code's Live Server extension, or any simple HTTP server. Opening `index.html`
directly as a `file://` path will not load the scripts correctly — use a server.

## Deploying

This is a static site, so it works on any static host (Vercel, Netlify,
Cloudflare Pages, GitHub Pages, …). On Vercel, import this repository and deploy
with the default settings — no framework, no build command needed.
