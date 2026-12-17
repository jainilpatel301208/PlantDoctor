# PlantDoctor

AI-powered plant identification, leaf disease diagnosis, and recovery planner.

## Features

- **Inline 3-Step Diagnostic Workspace**: Upload a leaf photo (`JPG`, `PNG`, `WEBP`), upload a plant report (`PDF`, up to 10 MB), capture with a live camera (plus mobile `capture="environment"` fallback), paste an image URL, or test immediately with 1-click **Sample Leaf Demos**.
- **Context & Multi-Language Diagnosis**: Optional pre-scan context (plant name, indoor/outdoor environment, watering habits, extra symptoms) and language selection (`English`, `Hindi`, `Gujarati`, `Marathi`).
- **Structured Care Reports**: Condition status badge, severity tag, pathogen details, numbered organic-first treatment steps, prevention tips, watering/light/humidity guidance, plus **Copy Care Plan** and **Print / Save PDF**.
- **Follow-Up AI Q&A**: Ask follow-up questions about pruning, dosage, or pet safety using Dify's `conversation_id`.
- **Persistent Growth Journal & Scan History**: Automatically saved in `localStorage` so users can track recovery across visits, plus 1-click **Save to Journal** from any diagnosis.
- **Live Plant Library (GBIF)**: Search hundreds of thousands of real species from the Global Biodiversity Information Facility and prefill scan context.
- **Optional BYOK**: Works out of the box through your Cloudflare Worker proxy (`worker.js`), with an optional session-only Dify API key override.

## Files

- `index.html` — Semantic page markup, inline diagnostic workspace, modals
- `styles.css` — Responsive botanical glass theme, mobile navigation, print styles
- `script.js` — Upload/camera/URL handling, Dify integration, follow-up chat, GBIF library, persistent journal & history
- `worker.js` — Cloudflare Worker proxy for Dify (`/upload`, `/chat`) and CORS-safe image URL fetching (`/fetch-image`)

## Deploying the Cloudflare Worker (`worker.js`)

1. Create a new Cloudflare Worker in the Cloudflare Dashboard (or via `wrangler`).
2. Copy `worker.js` into the Worker.
3. Add secret `DIFY_API_KEY` (your Dify app API key) and optional variable `DIFY_BASE_URL` (defaults to `https://api.dify.ai/v1`).
4. Deploy and update `WORKER_URL` at the top of `script.js`.

## Local Preview

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.
