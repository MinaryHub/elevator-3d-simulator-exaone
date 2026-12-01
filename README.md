<p align="center">
  <img src="./icons/icon-192.png" alt="3D Elevator Simulator Icon" width="96" height="96" />
</p>

<h1 align="center">3D Elevator Simulator · EXAONE AI</h1>

<p align="center">
  Interactive 3D WebGL elevator traffic simulator with above-ground &amp; underground building height controls, emergency/firefighter elevators, per-car serviceable floor restrictions, per-floor usage &amp; occupant density, 6 dispatch algorithms, EN/KR bilingual UI (English default), and LG EXAONE API efficiency optimization.
</p>

<p align="center">
  <a href="https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2FMinaryHub%2Felevator-3d-simulator-exaone">
    <img src="https://vercel.com/button" alt="Deploy with Vercel" />
  </a>
</p>

---

## Features

- **3D Architectural WebGL Viewport & Follow Camera**: Real-time 3D building with adjustable above-ground floors (`3F–36F`), subterranean basement cutaway (`0–B8`), floor-to-floor height (`2.8m–5.0m`), usage-colored floor slabs, hoist cables, counterweights, sliding doors, animated passengers, and **3D Follow Camera** (`Follow: E1..EM2`) to smoothly track any moving elevator car.
- **Emergency / Firefighter Elevators (`EM1–EM2`)**: Add `0–2` crimson fire-rated emergency cars (`Assist All Floors` or `1F Standby` during normal operation). Activate **Emergency Mode** to immediately clear `1F` lobby queues, recall regular passenger cars to `1F`, dispatch emergency cars across all floors, and display a live **Evacuation Complete** elapsed timer once all passengers are safely evacuated.
- **Per-Elevator Serviceable Floor Restrictions & Isolated-Floor Guard**: Configure each elevator (`E1–E8`, `EM1–EM2`) with zone presets (`All`, `Low Zone`, `High Zone`, `Odd`, `Even`) or toggle individual floors ON/OFF. Includes visual 3D shaft block markers, end-to-end cumulative wait/ride tracking for `1F` transfers, and a live **Isolated Floor Warning + 1-Click Auto-Fix**.
- **Per-Floor Usage, Occupant Density, Scenarios & Save/Export**: Assign each floor a purpose (`Parking`, `Main Lobby`, `Office`, `Retail`, `Cafeteria`, `Residential`, `Executive`, `Mechanical/Refuge`) and occupant count (`0–300 pax`), load real-world presets (`Office 30F/B6`, `Mixed 24F/B5`, `Hospital 14F/B3`), auto-persist settings in `localStorage`, and **Export / Import JSON** configurations.
- **6 Dispatch Algorithms + Benchmark + O(1) Sliding Telemetry**: Switch live between `SCAN`, `LOOK`, `Nearest Car (ETA)`, `Zone Split`, `Destination Dispatch (DCS)`, and `AI Adaptive`, or run a 3-minute seeded benchmark across all 6—backed by bounded O(1) incremental + 3-minute sliding-window metrics.
- **Dual AI Optimization — EXAONE API & Google Gemini API (`/api/exaone`, `/api/gemini`)**: Switch seamlessly between LG AI Research **EXAONE API** (`k-exaone_v2.5`) and Google **Gemini API** (`gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-4-argon`, `gemini-4-carbon`)—or type any custom model ID. Supports AI-recommended car zoning (`keep`/`all`/`low_high`/`odd_even`), same-seed A/B verification, and a side-by-side **Provider Comparison Strip (`EXAONE vs Gemini vs Local`)**.
- **Bilingual UI (EN / 한국어)**: English by default with instant one-click switch to Korean, plus Dark/Light theme toggle.

## Screenshots

### 1. 3D Building Overview (`4 Std + 1 Emergency Car`, English Default)
![Overview English](./screenshots/01-overview-en.png)

### 2. Per-Car Serviceable Floor Matrix & Per-Floor Usage / Occupants Editor
![Cars and Floors Config](./screenshots/02-cars-floors-zones-en.png)

### 3. Emergency / Fire Recall Mode (`비상/화재 운전` · Korean Mode)
![Emergency Mode Korean](./screenshots/03-emergency-mode-kr.png)

### 4. Dual AI Optimization (EXAONE / Gemini API) & A/B Verification
![AI Optimization](./screenshots/04-exaone-ai-optimization-en.png)

### 5. Live Floor Demand Heatmap (Usage · Occupants · Waiting)
![Korean Heatmap](./screenshots/05-korean-heatmap-kr.png)

---

## Deploy to Vercel

1. Click **Deploy with Vercel** above or run:
   ```bash
   npx vercel --prod
   ```
2. *(Optional)* In Vercel **Project Settings → Environment Variables**, configure:
   - `EXAONE_API_KEY`: Your LG AI Research EXAONE API key (enables zero-config `/api/exaone` calls).
   - `GEMINI_API_KEY`: Your Google AI Studio Gemini API key (enables zero-config `/api/gemini` calls).
   - `EXAONE_API_URL` *(optional)*: Defaults to `https://api.exaone.ai/v1/chat/completions`.
   - `ALLOWED_ORIGIN` *(optional)*: Comma-separated extra CORS origins if calling `/api/exaone` or `/api/gemini` cross-origin (same-origin & `localhost` are allowed automatically; both endpoints enforce a 64 KB payload cap, 20 req/min/IP rate limit, and 25s upstream timeout).

## Local Development & Tests

```bash
npm test       # Run automated simulation & proxy security tests (Node.js 22+)
npm run dev    # Serve locally on port 3000
npm run proxy  # Optional local EXAONE CORS proxy
```
