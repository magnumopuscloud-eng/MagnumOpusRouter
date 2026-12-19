# Magnum Opus Router

> **100% Zero-Key** multi-model AI router, **Enterprise CLI / Full-Screen Terminal TUI & Localhost Popup GUI (`magnum-opus-router.mjs`)**, and **Universal Drop-In SDK Proxy** across **198 frontier & open-weights models** from **69 global providers**. Zero API keys, zero sign-up, zero BYOK credentials, and strict private-IP SSRF protection.

---

## Quick Start: Enterprise CLI / TUI & Full Web Platform

### Option A: One-Line Terminal Install & Launch (`magnum-opus-router.mjs`)
Automatically installs a portable **Node.js v26.14.0 LTS** runtime if Node.js ≥ 18 is missing, downloads `magnum-opus-router.mjs` from GitHub, and launches it immediately:

```bash
# macOS / Linux (Terminal)
curl -fsSL https://raw.githubusercontent.com/magnumopuscloud-eng/MagnumOpusRouter/main/install.sh | sh

# Windows (PowerShell)
irm https://raw.githubusercontent.com/magnumopuscloud-eng/MagnumOpusRouter/main/install.ps1 | iex

# Or clone the official GitHub repository (requires Node.js ≥ 18)
git clone https://github.com/magnumopuscloud-eng/MagnumOpusRouter.git && cd MagnumOpusRouter && node magnum-opus-router.mjs
```

- Running it opens the **Full-Screen Terminal TUI** and launches the loopback-only **Localhost Popup GUI** at `http://127.0.0.1:4242`.
- Manual Node.js v26.14.0 LTS installers are also available at [nodejs.org/en/download](https://nodejs.org/en/download).
- Verify file integrity against `/api/router/sha256.txt` (`GET /api/router/integrity`).

### Option B: Full Web Platform & API Gateway (`npm run dev` / `npm start`)
```bash
npm install

# Launch the React Web Platform + Express API Gateway on http://localhost:3000
npm run dev

# Or build and run in production mode
npm run build
npm start
```

---

## Core Capabilities

- **Single AI Direct Mode (Default: `gemini-4-hydrogen`)**: Access 198 models across 69 providers (topped by 16 A–Z Popular Models) with automated 3-stage zero-key failover.
- **Streamed Magnum Opus Router (Consensus)**: Query up to 5 frontier models concurrently with real-time per-slot progress checkmarks, then synthesize one verified verdict via your selected Judge model (default: `gemini-4-argon`).
- **Clean Dark Popup GUI**: Distraction-free Clean Dark interface inside the embedded Localhost Popup GUI, beginner-friendly controls (`🎯 Single AI`, `Clear Chat`, `Customize AIs`), and `Enter` to send (`Shift+Enter` newline).
- **Silent Smart Token Saver (RTK)**: Logic-safe lossless whitespace and noise compression runs silently in the background without touching code blocks, JSON/schemas, tool calls, or URLs.
- **Custom Zero-Key Combos (`combo/<name>`)**: Create, list, and invoke reusable ordered fallback or consensus chains via `/api/llm/combos`.
- **Strict JSON & JSON Schema Enforcement**: Supports `response_format` (`json_object` / `json_schema`) with markdown-fence/`<think>` stripping and automated 1-hop JSON repair.
- **Opt-In Observability Metrics (`ENABLE_METRICS=true`)**: Exposes Prometheus (`/metrics`) and OpenTelemetry JSON (`/api/llm/metrics`, `/api/metrics/otel`) counters with zero PII, prompts, or IPs.

---

## Universal Drop-In SDK & Agent Endpoints

Point any OpenAI, Anthropic, Gemini, or A2A client to `http://127.0.0.1:3000` (or `node magnum-opus-router.mjs --serve` on `http://127.0.0.1:4242`):

- **OpenAI Chat Completions** (`/v1/chat/completions`): Supports `tools`, `response_format`, `combo/<name>`, and SSE streaming.
- **OpenAI Responses API** (`/v1/responses`): Structured `function_call` items & SSE streaming.
- **Anthropic Messages API** (`/v1/messages`): Drop-in `tool_use` support.
- **Google Gemini Native SDK** (`/v1beta/models/:model:generateContent` & `:streamGenerateContent`).
- **Vector Embeddings** (`/v1/embeddings`): Deterministic L2-normalized 1536-d feature embeddings.
- **Agent-to-Agent (`POST /a2a`, `GET /.well-known/agent.json`)**.

---

## Included Frontier Models (198 Models · 69 Providers)

- **Google DeepMind**: Gemini 4 (Hydrogen, Carbon, Argon), Gemini 3.8 Flash, Gemini 3.1 Pro, Gemma 4
- **Anthropic**: Claude 5.5 Sonnet/Opus, Claude Fable 5.2, Claude 4 Sonnet/Opus
- **OpenAI**: GPT-6.1 (Terra Pro, Sol Pro), GPT-4o, o3, o4-mini
- **Global & Open-Weights Labs**: DeepSeek (V4.1 Flash, V4 Pro, R1), Alibaba Qwen (Qwen 3.8 Max, 2.4T, Coder), xAI Grok 4.7, Moonshot Kimi K3.1, Zhipu GLM-5.3, MiniMax M3.1, Baidu ERNIE 5.5, Mistral Codestral, Cohere North, NVIDIA Nemotron 3.5 Lightning & Ultra 550B, Meta Llama 4, StepFun, Liquid LFM-3, Particle-1, and Cerebras/Groq ultra-fast silicon gateways.

---

## Security & Privacy Hardening (100% Zero-Key)

Magnum Opus Router stays strictly **Zero-Key** (no user API keys stored or accepted) with multi-layered defenses:
- **CSPRNG Ephemeral Secrets:** Generates 256-bit in-memory cryptographic secrets (`crypto.randomBytes(32)`) on startup if no `ROUTER_SECURITY_SECRET` is provided.
- **Strict Outbound SSRF & DNS-Rebinding Guard:** Unconditionally blocks `127.0.0.1`, RFC1918 private networks, IPv6 ULA/loopback, and cloud metadata IPs (`169.254.169.254`, `metadata.google.internal`) with no local port bypasses.
- **Upstream Output Sanitization & Bi-Directional Secret/PII Masker:** Strips XSS tags, tracking pixels, and control characters while redacting sensitive tokens and PII in-flight.
- **Loopback-Only Localhost Popup (`127.0.0.1:4242`), Pinned `default-src 'none'` CSP & SHA-256 Verification (`GET /api/router/integrity`, `GET /api/download/sha256.txt`):** Verify `magnum-opus-cli.mjs` against `sha256.txt` before execution, and only run exported ZIP code inside a sandbox.

---

## Project Architecture & Maintenance

The codebase is organized around clean, single-responsibility modules and a single source of truth for the 198-model catalog:

### 1. Enterprise CLI / TUI & Embedded Localhost Popup (`cli-router/` -> `cli-router/dist/magnum-opus-cli.mjs`)
Do **not** edit `cli-router/dist/magnum-opus-cli.mjs` directly—it is a compiled, single-file Node.js ESM artifact with an in-memory bundled Localhost Popup GUI and pinned SHA-256 Content Security Policy script hash (built outside `/public` so no direct web download is served). Edit the modular source files instead and rebuild:

```bash
# Rebuild cli-router/dist/magnum-opus-cli.mjs from cli-router/ + src/data/defaultModels.ts
npm run build:cli
```
(`npm run build` automatically runs `npm run build:cli` first.)

- `cli-router/cli-runtime.mjs` — Enterprise CLI, Full-Screen Terminal TUI, loopback-only `127.0.0.1:4242` HTTP/OpenAI/Anthropic server, session persistence, circuit breakers, rate limits, and headless automation flags.
- `cli-router/popup-gui/` — Internal source for the embedded Localhost Popup GUI served exclusively by the CLI on `127.0.0.1:4242` (compiled purely in-memory during `npm run build:cli`, emitting zero standalone `.html` files):
  - `template.html` & `styles/` — Semantic shell and modular stylesheets (`base.css`, `themes.css`, `dropdown.css`, `modals.css`, `responsive.css`, `index.css`).
  - `src/` — `state.js`, `sanitizer.js`, `security.js`, `i18n-data.js`, `i18n.js`, `models.js`, `dropdown.js`, `gateways.js`, `zip.js`, `execution.js`, `events.js`, `main.js`.
- `scripts/build-cli-router.mjs` — Compiles `cli-router/popup-gui/` in memory with `esbuild`, extracts all 198 models automatically from `src/data/defaultModels.ts`, pins the exact `sha256-...` CSP hash, embeds the GUI into `cli-router/dist/magnum-opus-cli.mjs`, and validates the ESM bundle.

### 2. Single Source of Truth for Models
- `src/data/defaultModels.ts` defines all 198 models and aliases used by the React web UI, the Express API gateway (`server/config/models.ts`), and the CLI build script (`scripts/build-cli-router.mjs`). Update models in this one file and run `npm run build:cli`.

### 3. Modular Express API Gateway (`server.ts` & `server/`)
- `server.ts` — Thin server bootstrap mounting middleware, API routers, CLI distribution endpoints, and static/Vite serving.
- `server/middleware/` — `securityMiddleware.ts` (headers, rate limiters, CORS, prototype-pollution & JSON body guards) and `viteDevMiddleware.ts`.
- `server/services/security/` — `securityTelemetry.ts`, `ssrfGuard.ts`, and `outputSanitizer.ts`, unified through `server/services/securityShield.ts`.
- `server/routes/openai/` — `helpers.ts`, `catalogRoutes.ts` (`/models`, `/combos`, `/embeddings`), `anthropicMessagesRoute.ts` (`/messages`), and `responsesAndGeminiRoutes.ts` (`/responses`, `/v1beta/models*`), mounted by `server/routes/openAIRouter.ts`.
- `server/routes/` — `routerUtilityRoutes.ts`, `routerAdminAndSecurityRoutes.ts`, `mcpAndA2ARoutes.ts`, and `translateRoute.ts`.
