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

- **3D Architectural WebGL Viewport**: Real-time 3D building with adjustable above-ground floors (`3F–36F`), subterranean basement cutaway (`0–B8`), floor-to-floor height (`2.8m–5.0m`), usage-colored floor slabs, hoist cables, counterweights, sliding doors, and animated passengers.
- **Emergency / Firefighter Elevators (`EM1–EM2`)**: Add `0–2` crimson fire-rated emergency cars (`Assist All Floors` or `1F Standby` during normal operation). Activate **Emergency Mode** to automatically recall regular passenger cars to `1F` while emergency cars run express rescue operations across all floors.
- **Per-Elevator Serviceable Floor Restrictions**: Configure each elevator (`E1–E8`, `EM1–EM2`) with zone presets (`All`, `Low Zone`, `High Zone`, `Odd`, `Even`) or toggle individual floors ON/OFF. Includes visual 3D shaft block markers and automatic `1F` transfer routing when a trip spans non-overlapping zones.
- **Per-Floor Usage & Occupant Density**: Assign each floor a purpose (`Parking`, `Main Lobby`, `Office`, `Retail`, `Cafeteria`, `Residential`, `Executive`, `Mechanical/Refuge`) and occupant count (`0–300 pax`) using quick templates (`Office`, `Mixed-Use`, `Residential`) or individual edits—directly driving 3D floor visuals and weighted passenger demand.
- **6 Dispatch Algorithms + Benchmark**: Switch live between `SCAN`, `LOOK`, `Nearest Car (ETA)`, `Zone Split`, `Destination Dispatch (DCS)`, and `EXAONE AI Adaptive`, or run a 3-minute seeded benchmark across all 6.
- **Dual AI Optimization — EXAONE API & Google Gemini API (`/api/exaone`, `/api/gemini`)**: Switch seamlessly between LG AI Research **EXAONE API** (`k-exaone_v2.5`) and Google **Gemini API** (`gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-4-argon`, `gemini-4-carbon`) via Vercel Serverless Function proxies (or direct browser REST call for Gemini). Feeds full building geometry, emergency cars, floor-zone restrictions, usage/occupancy distribution, and live telemetry into the AI model—verified with same-seed A/B simulation.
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
2. *(Optional)* In Vercel **Project Settings → Environment Variables**, set either or both:
   - `EXAONE_API_KEY`: Your LG AI Research EXAONE API key (enables zero-config `/api/exaone` calls).
   - `GEMINI_API_KEY`: Your Google AI Studio Gemini API key (enables zero-config `/api/gemini` calls).
   - `EXAONE_API_URL` *(optional)*: Defaults to `https://api.exaone.ai/v1/chat/completions`.

## Local Development

```bash
npm run dev
# Optional local EXAONE CORS proxy:
npm run proxy
```
