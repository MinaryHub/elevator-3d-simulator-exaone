<p align="center">
  <img src="./icons/icon-192.png" alt="3D Elevator Simulator Icon" width="96" height="96" />
</p>

<h1 align="center">3D Elevator Simulator · EXAONE &amp; Gemini AI</h1>

<p align="center">
  Interactive 3D WebGL elevator traffic simulator with above-ground, rooftop lounge (<code>RF</code>) &amp; underground building controls, separate-button emergency/firefighter elevators, per-car serviceable floor restrictions, per-floor usage &amp; occupant density, 1-day/1-week/1-month occupant-scaled Auto-Schedule analytics, 6 collective-selective dispatch algorithms, EN/KR bilingual UI, and EXAONE &amp; Gemini AI optimization.
</p>

<p align="center">
  <a href="https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2FMinaryHub%2Felevator-3d-simulator-exaone">
    <img src="https://vercel.com/button" alt="Deploy with Vercel" />
  </a>
</p>

---

## Features

- **Minimal Architectural Studio UI & Direct 3D Interactions**:
  - **Full-Bleed 3D Stage & 5 Focused Underline Tabs**: Clean single-row `48px` command bar, collapsible Right Inspector (`[` / `]` for Cinema 3D mode), collapsible Metrics & Fleet drawer (`M`), floating HUD algorithm quick-switcher (`LOOK ▾`), and 5 uncluttered tabs (**`Setup` · `Schedule` · `Floors` · `AI` · `Live`**).
  - **Direct 3D Floor → Floor Click-to-Call**: Click any floor label on the 3D building to set the origin, hover another floor to preview a live dashed trajectory arc, and click to dispatch passengers immediately (`ESC` cancels).
  - **Direct 3D Car / Fleet Card Click-to-Follow & Live Car Inspector**: Click any 3D elevator cabin, shaft badge, or bottom fleet card to engage 3D Follow Camera and open a live HUD Car Inspector showing real-time speed (`m/s`), cabin occupancy, ordered next stops (`Next: 6F → 10F`), and cumulative served count.
  - **Keyboard Shortcuts (`?`)**: `Space` (Play/Pause), `R` (Reset), `1–4` (`1x · 10x · 100x · 1000x`), `F` (Overview Camera), `[` (Toggle Inspector), `M` (Toggle Metrics), `ESC` (Cancel / Close).
- **P95 Wait Time & Service Level Grade (`A–D`)**: Tracks deterministic 95th-percentile wait time (`P95`) alongside `Avg Wait`, `Max Wait`, and live **Service Level Grade (`A` < 20s, `B` < 30s, `C` < 45s, `D` ≥ 45s)** across the live KPI ribbon, Period Schedule Reports, and CSV exports.
- **3D Architectural WebGL Viewport & Rooftop Lounge (`RF`)**: Real-time 3D building with adjustable above-ground floors (`3F–36F`), toggleable open-air **Rooftop Lounge (`RF`)** garden terrace (lawn, wood deck, benches, trees, parapet railings, elevator penthouse), subterranean basement cutaway (`0–B8`), floor-to-floor height (`2.8m–5.0m`), hoist cables, counterweights, sliding doors, and animated passengers.
- **Separate Hall-Button Emergency / Firefighter Elevators (`EM1–EM2`)**: Add `0–2` crimson emergency cars with realistic call isolation (`Separate Button · Default`, `1F Standby Only`, or `Shared With Passenger`), smart control dimming, configurable passenger usage of the separate EM hall button (`0%–50%`, default `15%` with crowd-spillover behavior), and full **Emergency / Fire Recall Mode** with live **Evacuation Complete** timer.
- **1-Day / 1-Week / 1-Month Occupant-Scaled Auto-Schedule & Dual Hourly Charts**: Dedicated **Schedule** tab automatically cycles Morning Rush (`07:00`), Lunch Peak (`11:30`, including Cafeteria & Rooftop Lounge), Evening Rush (`17:30`), Overtime, Late Night & Weekends scaled realistically to building occupants (`~5.25 trips/occupant/weekday`). Includes:
  - **Live 3D Schedule** (`1x–2000x` speed) + 1-click **Time-of-Day Jump Bar** (`08:00 AM`, `12:00 Lunch`, `18:00 PM`, `23:00 Night`).
  - **Fast-Run Statistics Report** with dedicated **Hourly Avg Wait Time** (attributed to call-origin hour), **Hourly Throughput (`pax/h`)**, `P95` & Service Grade summary, synchronized hover inspector, **Expandable Full-Screen Report Modal**, and **UTF-8 BOM CSV Export**.
  - **24-Hour 6-Algorithm Comparison (`24h All 6`)** across all 6 dispatch algorithms on the exact same occupant-scaled 24h seed.
- **Collective-Selective Anti-Starvation Dispatch (`6 Algorithms`)**: Compact 2×3 chip selector to switch live between `LOOK`, `Destination (DCS)`, `AI Adaptive`, `Nearest ETA`, `Zone Split`, and `SCAN`. Collective-selective turnaround sweeps and wait-age urgency (`> 45s / > 60s`) prevent upper-floor starvation during saturated evening down-peak traffic.
- **Per-Elevator Serviceable Floor Restrictions & Proportional Usage Distribution**: Configure each elevator (`E1–E8`, `EM1–EM2`) with zone presets (`All`, `Low`, `High`, `Odd`, `Even`) or individual floor toggles, **Isolated Floor Warning + 1-Click Auto-Fix**, proportional **Floor Usage Stack Bar**, per-floor usage & occupants (`0–300 pax`), plus real-world presets (`Office 30F/B6`, `Mixed 24F/B5`, `Hospital 14F/B3`).
- **Interactive Live Heatmap, Filterable Event Log & Local Persistence**: Click any row in the Live Floor Heatmap (`+Call`) to dispatch passengers immediately, filter the Event Log between **`All`** and **`Calls`** (preserving call/system events against high-frequency stop churn), and persist all settings automatically in browser `localStorage` with **JSON Export / Import** and **Defaults (Factory Reset)**.
- **Dual AI Optimization — EXAONE API & Google Gemini API (`/api/exaone`, `/api/gemini`)**: Switch between LG AI Research **EXAONE API** (`k-exaone_v2.5`, `exaone-4.0-32b`, `exaone-3.5-32b-instruct`) and Google **Gemini API** (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.5-flash-lite`, `gemini-2.0-flash`) with collapsible endpoint/key settings, same-seed A/B verification, and a side-by-side **Provider Comparison (`EXAONE vs Gemini vs Local`)**.

## Screenshots

### 1. Minimal Studio 3D Overview (`15F+RF / B3`, `4 Std + 1 Emergency Car`, English)
![Overview English](./screenshots/01-overview-en.png)

### 2. Per-Car Serviceable Floor Matrix, Usage Stack Bar & Occupants Editor
![Cars and Floors Config](./screenshots/02-cars-floors-zones-en.png)

### 3. Emergency / Fire Recall Mode (`비상/화재 운전` · Korean Mode)
![Emergency Mode Korean](./screenshots/03-emergency-mode-kr.png)

### 4. Dual AI Optimization (EXAONE / Gemini API) & A/B Verification
![AI Optimization](./screenshots/04-exaone-ai-optimization-en.png)

### 5. Interactive Live Floor Heatmap (`+호출`) & Filterable Event Log
![Korean Heatmap](./screenshots/05-korean-heatmap-kr.png)

### 6. Auto-Schedule Period Statistics Report (Expanded Modal · P95 & Grade · Dual Hourly Graphs · Korean)
![Schedule Statistics Report Korean](./screenshots/06-schedule-stats-report-kr.png)

---

## Deploy to Vercel

1. Click **Deploy with Vercel** above or run:
   ```bash
   npx vercel --prod
   ```
2. *(Optional)* In Vercel **Project Settings → Environment Variables**, configure:
   - `EXAONE_API_KEY`: Your LG AI Research EXAONE API key (enables zero-config `/api/exaone` calls).
   - `GEMINI_API_KEY`: Your Google AI Studio Gemini API key (enables zero-config `/api/gemini` calls).
   - `GEMINI_MODEL` *(optional)*: Defaults to `gemini-2.5-flash`.
   - `EXAONE_API_URL` *(optional)*: Defaults to `https://api.exaone.ai/v1/chat/completions`.
   - `ALLOWED_ORIGIN` *(optional)*: Comma-separated extra CORS origins if calling `/api/exaone` or `/api/gemini` cross-origin (shared `api/_utils.js` enforces same-origin/`localhost` CORS, 64 KB payload cap, 20 req/min/IP rate limit, and 25s upstream timeout).

## Local Development & Tests

```bash
npm test       # Run all 16 automated simulation & proxy security tests (Node.js 22+)
npm run dev    # Serve locally on port 3000
npm run proxy  # Optional local EXAONE CORS proxy
```
