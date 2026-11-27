<p align="center">
  <img src="./icons/icon-192.png" alt="3D Elevator Simulator Icon" width="96" height="96" />
</p>

<h1 align="center">3D Elevator Simulator · EXAONE AI</h1>

<p align="center">
  Interactive 3D WebGL elevator traffic simulator with above-ground &amp; underground building height controls, 6 switchable dispatch algorithms, EN/KR bilingual UI (English default), and LG EXAONE API efficiency optimization.
</p>

<p align="center">
  <a href="https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2Fknoxxr%2Felevator-3d-simulator-exaone">
    <img src="https://vercel.com/button" alt="Deploy with Vercel" />
  </a>
</p>

---

## Features

- **3D Architectural WebGL Viewport**: Real-time 3D building with adjustable above-ground floors (`3F–36F`), subterranean basement cutaway (`0–B8`), floor-to-floor height (`2.8m–5.0m`), animated hoist cables, counterweights, sliding doors, and waiting/riding passengers.
- **Fleet & Traffic Controls**: Adjust elevator count (`1–8 cars`), max speed, capacity, arrival rate, manual floor-to-floor calls, and rush-hour bursts (`Morning`, `Evening`, `Lunch`, `Balanced`).
- **6 Dispatch Algorithms + Benchmark**: Switch live between `SCAN`, `LOOK`, `Nearest Car (ETA)`, `Zone Split`, `Destination Dispatch (DCS)`, and `EXAONE AI Adaptive`, or run a 3-minute deterministic seeded benchmark across all 6.
- **EXAONE API Optimization (`/api/exaone`)**: Connects to LG AI Research's OpenAI-compatible EXAONE API (`k-exaone_v2.5`) via a Vercel Serverless Function proxy to generate tuned dispatch weights, idle pre-positioning floors, and express splits—verified with same-seed A/B simulation.
- **Bilingual UI (EN / 한국어)**: English by default with instant one-click switch to Korean, plus Dark/Light theme toggle.

## Screenshots

### 1. 3D Building Overview (English Default)
![Overview English](./screenshots/01-overview-en.png)

### 2. High-Rise & Subterranean Basement Cutaway (`24F / B5 / 6 Cars`)
![Basement Highrise](./screenshots/02-basement-highrise-en.png)

### 3. EXAONE AI Efficiency Optimization & A/B Verification
![EXAONE AI Optimization](./screenshots/03-exaone-ai-optimization-en.png)

### 4. Korean Mode (`한국어`) & 6-Algorithm Benchmark
![Korean Benchmark](./screenshots/04-korean-benchmark-kr.png)

---

## Deploy to Vercel

1. Push this directory to a GitHub repository and import it in [Vercel](https://vercel.com/new), **or** run:
   ```bash
   npx vercel --prod
   ```
2. *(Optional)* In Vercel **Project Settings → Environment Variables**, set:
   - `EXAONE_API_KEY`: Your LG AI Research EXAONE API key (enables zero-config `/api/exaone` calls without pasting a key in the browser).
   - `EXAONE_API_URL` *(optional)*: Defaults to `https://api.exaone.ai/v1/chat/completions`.

## Local Development

```bash
npm run dev
# Optional local EXAONE CORS proxy:
npm run proxy
```
