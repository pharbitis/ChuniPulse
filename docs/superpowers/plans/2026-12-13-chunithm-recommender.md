# CHUNITHM 推分推荐与个人水平诊断网页 Implementation Plan

> **For agentic workers:** Follow TDD for every pure domain and parser module, run tests before and after each implementation step, and verify build + live browser experience before finishing.

**Goal:** Build a local full-stack CHUNITHM rating recommender and personal skill diagnosis web app integrating LXNS API, persistent chunirec JP population stats, and WIKIWIKI 33-category chart tendency tags.

**Architecture:** Single TypeScript monorepo with shared pure domain modules (`shared/`), lightweight Express proxy & local JSON persistence (`server/`), real-data bootstrap script (`scripts/bootstrap-data.ts`), and React 19 + Vite frontend (`src/`) styled with a CHUNITHM Arcade Telemetry Deck theme.

**Tech Stack:** TypeScript, React 19, Vite 6, Express 5, Vitest, Lucide React, Node.js 26.

---

### Task 1: Project Scaffold & Dependencies
**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.server.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `index.html`
- Run: `npm install`, `git init`

### Task 2: Shared Domain Types & Exact CHUNITHM Rating Engine (TDD)
**Files:**
- Create: `shared/types.ts`
- Test: `tests/rating.test.ts`
- Create: `shared/rating.ts`
- Verify: `npx vitest run tests/rating.test.ts`

### Task 3: Cross-Source Matching & CN Release Filtering (TDD)
**Files:**
- Test: `tests/matching.test.ts`
- Create: `shared/matching.ts`
- Verify: `npx vitest run tests/matching.test.ts`

### Task 4: Dual-Layer Chart Features & Bayesian Ease Engine (TDD)
**Files:**
- Test: `tests/features.test.ts`
- Create: `shared/features.ts`
- Verify: `npx vitest run tests/features.test.ts`

### Task 5: Multi-Track Recommendation Engine (TDD)
**Files:**
- Test: `tests/recommender.test.ts`
- Create: `shared/recommender.ts`
- Verify: `npx vitest run tests/recommender.test.ts`

### Task 6: De-confounded Personal Diagnosis & Coaching Engine (TDD)
**Files:**
- Test: `tests/diagnosis.test.ts`
- Create: `shared/diagnosis.ts`
- Create: `shared/demo.ts`
- Verify: `npx vitest run tests/diagnosis.test.ts`

### Task 7: Server Parsers (chunirec + WIKIWIKI), Cache Store & LXNS Proxy (TDD)
**Files:**
- Test: `tests/parsers.test.ts`
- Create: `server/parsers/chunirecParser.ts`
- Create: `server/parsers/wikiwikiParser.ts`
- Create: `server/services/cacheStore.ts`
- Create: `server/services/lxnsClient.ts`
- Create: `server/routes/api.ts`
- Create: `server/index.ts`
- Create: `scripts/bootstrap-data.ts`
- Verify: `npx vitest run`, then run `npx tsx scripts/bootstrap-data.ts` to populate real `data/` snapshots.

### Task 8: Frontend Arcade Telemetry Deck UI
**Files:**
- Create: `src/styles/theme.css`
- Create: `src/api/client.ts`
- Create: `src/hooks/useChuniApp.ts`
- Create: `src/components/TelemetryHeader.tsx`
- Create: `src/components/AuthModal.tsx`
- Create: `src/components/ChartCard.tsx`
- Create: `src/components/ChartDetailDrawer.tsx`
- Create: `src/components/RecommendView.tsx`
- Create: `src/components/BestsView.tsx`
- Create: `src/components/DiagnosisView.tsx`
- Create: `src/components/HistoryDataView.tsx`
- Create: `src/App.tsx`, `src/main.tsx`

### Task 9: Full Verification (Tests, Typecheck, Production Build, Live Browser E2E)
- Run: `npx vitest run`, `npm run typecheck`, `npm run build`
- Start live server and verify all 4 tabs, filters, score simulator drawer, custom tag editing, and zero console errors in the browser.
