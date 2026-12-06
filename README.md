<div align="center">

# HomeSpace Web

**The customer web app for finding, renting and managing homes.**

**English** · [Tiếng Việt](README.vi.md)

![Next.js 16](https://img.shields.io/badge/Next.js%2016-2563eb?style=flat-square) ![React 19](https://img.shields.io/badge/React%2019-2563eb?style=flat-square) ![TypeScript](https://img.shields.io/badge/TypeScript-2563eb?style=flat-square) ![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS%204-2563eb?style=flat-square) ![Last commit](https://img.shields.io/github/last-commit/homespace-platform/hs-web-app?style=flat-square&label=last%20commit) ![Commits](https://img.shields.io/github/commit-activity/t/homespace-platform/hs-web-app?style=flat-square&label=commits)

</div>

---

## Overview

The public face of HomeSpace, built with Next.js and deployed on Vercel. Tenants search listings on a map, book viewings, request rentals, sign contracts and pay; landlords publish and manage listings and branches. Authentication uses Keycloak and all data comes through the API Gateway.

## Key features

- **Search and discovery** — filters by Vietnamese province/ward, map with nearby places (VietMap), favourites and history.
- **Rental flow** — viewing appointments, rental requests, deposit and payment quotes.
- **Management** — listings, branches, contracts and invoices for landlords.
- **Chat and calls** — real-time messages, voice/video (Agora).
- **AI assistant, news, notifications, membership, KYC.**
- **Web push** via Firebase.

## Role in the platform

| | |
|---|---|
| **Port / endpoint** | `3000 (dev)` |
| **Depends on** | API Gateway, Keycloak, Notification WebSocket, VietMap, Firebase |
| **Used by** | End users (browser) |
| **Deployment** | Vercel |

### Architecture

```mermaid
flowchart LR
    web["Web<br/>Next.js"] & mobile["Mobile<br/>Expo"] & admin["Admin<br/>React + Vite"] --> gw["API Gateway<br/>:8080"]
    gw --> core["Core API<br/>:8081"] & ai["AI Service<br/>:8084"] & chat["Chat<br/>:8082"] & news["News<br/>:8083"] & notif["Notification<br/>:8085"]
    gw -. discovery .-> eureka["Discovery<br/>:8761"]
    kc["Keycloak"] -. JWT .-> gw
    core --> pg[("PostgreSQL")] & redis[("Redis")]
    core --> chain["Smart contracts<br/>Sepolia"]
    ai --> pgv[("pgvector")] & mongo[("MongoDB")]
    ai -. price model .- ml["Machine learning lab"]
    chat & news & notif --> mongo
    core & chat & news & kc --> kafka{{"Kafka"}} --> notif
    classDef cur fill:#2563eb,stroke:#1e3a8a,color:#fff,stroke-width:3px
    class web cur
```

## Tech stack

| Layer | Technology |
|---|---|
| Language | TypeScript 5 |
| Framework | Next.js 16 (App Router), React 19 |
| Styling | Tailwind CSS 4 |
| Auth | keycloak-js |
| Realtime / media | Socket.IO, Agora RTC, VietMap GL |

## Getting started

**Prerequisites:** Node.js ≥ 22 and a running backend (gateway + Keycloak) or the staging URLs.

**Run locally**

```bash
cp .env.example .env.development
npm install
npm run sync:data     # snapshot of provinces and wards
npm run dev
```

**Test and build**

```bash
npm run lint
npm run build
```

## Configuration

Browser-exposed variables use the `NEXT_PUBLIC_` prefix (see `.env.example`): Keycloak, gateway URL, notification socket, Firebase, VietMap map key. They are baked into the bundle at build time, so set them before `npm run build`. Never put secret keys here.

## Project structure

| Path | Description |
|---|---|
| `app/` | Routes (App Router) |
| `components/` | UI components |
| `features/` | Feature modules |
| `services/` | Gateway API clients |
| `data/` | Province/ward snapshot |
| `tests/` | Node tests |
| `docs/` | Flow and test-case notes |

## Documentation

- [Map, location data and maintenance notes](docs/DEV_NOTES.md)
- [Browser notification setup](NOTIFICATION_BROWSER_SETUP.md)

## Related repositories

[`hs-gateway-server`](https://github.com/homespace-platform/hs-gateway-server) · [`hs-mobile-app`](https://github.com/homespace-platform/hs-mobile-app) · [`hs-admin-portal`](https://github.com/homespace-platform/hs-admin-portal) · [`hs-core-api`](https://github.com/homespace-platform/hs-core-api)

---

<div align="center">

Part of **[HomeSpace Platform](https://github.com/homespace-platform)**

</div>
