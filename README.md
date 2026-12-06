# Pixel Tycoon: Dynasty

A modern, mobile-first business dynasty strategy game built with zero-build plain ES modules.

## Features
- **Custom Dynasty Setup**: Upload crisp cropped profile photos and customize names, ages, firms, and backgrounds for **all 4 core characters** (You, Your Wife, The Rival, Rival's Wife), or keep deterministic pixel-art portraits.
- **5-Layer Economy**: Macro regimes (Boom, Overheating, Slowdown, Recession, Recovery), policy interest rates, 9 sectors, 27 listed companies with quarterly earnings surprises, order-depth price formation, index/mutual funds, sovereign/corporate bonds, commodities, and real estate.
- **Operating Businesses & Startups**: Pooled auctions with due diligence, 10% share blocks, 50%/75%/90% control & squeeze-out rules, manager hiring, raw-material supply chain, and a full Pre-Seed -> Series C -> Exit startup funnel with cap tables.
- **Goal-Driven Rival & Wife AI**: Both wives and the rival run a 7-step decision loop (Perceive, Believe, Remember, Goal, Plan, Choose, Act) through the exact same command registry as the player, with 5 Rival Archetypes and an in-game AI Inspector.
- **Living City & Social Systems**: 6 city districts, ~70 tiered NPCs, Action Points (3 AP/day), 5-dimensional relationships, a 10-rung professional business courting ladder, joint venture partnerships, 50-day business meetings, alliances, and low-impact rumours.

## Local Development
Because browsers block ES modules on `file://`, run any static HTTP server from the repo root:
```bash
python -m http.server 8080
```
Then open `http://localhost:8080`.

## Testing & Simulation
```bash
npm test
npm run sim
```

## GitHub Pages Deployment
All paths are relative (`./src/main.js`, `./src/ui/styles/main.css`), with `.nojekyll` at the repository root so GitHub Pages serves the ES modules directly from the `main` branch (`/` root).
