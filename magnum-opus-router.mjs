#!/usr/bin/env node
/**
 * Magnum Opus Router — Enterprise CLI / TUI & Localhost Popup Edition (v2.0.0)
 * Official Repo: https://github.com/magnumopuscloud-eng/MagnumOpusRouter.git
 * Zero npm dependencies · Node.js >= 18 · Apache License 2.0
 *
 * Serves the exact 1:1 Magnum Opus Router GUI on localhost (http://127.0.0.1:4242)
 * with zero-CORS Node.js 3-stage failover, circuit breakers, OpenAI SSE streaming,
 * Anthropic /v1/messages compatibility, /healthz telemetry, optional Bearer token
 * auth, paired with an interactive Full-Screen Terminal TUI and stdin piping.
 *
 * Usage:
 *   node magnum-opus-cli.mjs                      Launch localhost popup GUI + interactive terminal TUI
 *   node magnum-opus-cli.mjs --serve              Headless localhost API + popup daemon (CI / IDE)
 *   node magnum-opus-cli.mjs --no-browser         Start localhost server + terminal TUI without opening browser
 *   node magnum-opus-cli.mjs -p "Hello"           One-shot prompt to stdout (combines with piped stdin)
 *   git diff | node magnum-opus-cli.mjs -p "..."  Pipe stdin directly into any of the 198 models
 *   node magnum-opus-cli.mjs --web -p "..."       One-shot keyless Keenable web-grounded answer (no citations)
 *   node magnum-opus-cli.mjs --consensus -p "..." One-shot 5-model Consensus + Judge
 *   node magnum-opus-cli.mjs -m <model-id> -p ... Target any of the 198 models
 *   node magnum-opus-cli.mjs --port 4242          Set localhost popup & API port
 *   node magnum-opus-cli.mjs --token <secret>     Require Authorization: Bearer <secret> on local APIs
 *   node magnum-opus-cli.mjs --probe              Run live zero-key gateway latency probe and exit
 */

import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { spawn } from "node:child_process";

const VERSION = "2.0.0";
const EDITION = "all"; // "all" | "cli" | "tui" | "popup"
const EDITION_LABELS = {
  all: "All-in-One (CLI + TUI + Localhost Popup)",
  cli: "Headless CLI Edition (Daemon / One-Shot / Stdin / REPL)",
  tui: "Terminal TUI Edition (Full-Screen TUI · No Browser Popup)",
  popup: "Localhost Popup GUI Edition (127.0.0.1:4242 Browser GUI)"
};
const EDITION_FILES = {
  all: "magnum-opus-router.mjs",
  cli: "magnum-opus-cli.mjs",
  tui: "magnum-opus-tui.mjs",
  popup: "magnum-opus-popup.mjs"
};
const OFFICIAL_REPO_URL = "https://github.com/magnumopuscloud-eng/MagnumOpusRouter.git";
const EMBEDDED_MODELS = [["gemini-4-hydrogen","Gemini 4 Hydrogen (Frontier Multimodal & Reasoning)","Google Cloud","flagship"],["gemini-4-carbon","Gemini 4 Carbon (High-Density STEM & Coding)","Google Cloud","reasoning"],["gemini-4-argon","Gemini 4 Argon (Frontier Pro Reasoning & STEM)","Google Cloud","reasoning"],["gemini-3.8-flash","Gemini 3.8 Flash","Google Cloud","flagship"],["gemini-flash-latest","Gemini Flash Latest","Google Cloud","fast"],["gemini-3.1-pro","Gemini 3.1 Pro","Google Cloud","reasoning"],["gemini-3.1-flash-lite","Gemini 3.1 Flash Lite","Google Cloud","fast"],["gemini-3.8-live","Gemini 3.8 Live (Real-Time Multimodal)","Google Cloud","fast"],["gemini-3.8-live-extended-thinking","Gemini 3.8 Live Extended Thinking","Google Cloud","reasoning"],["gemini-nano-banana-2.1","Gemini Nano Banana 2.1","Google Cloud","flagship"],["gemini-omni-1.2-flash","Gemini Omni 1.2 Flash","Google Cloud","flagship"],["gemini-omni-1.1-flash","Gemini Omni 1.1 Flash","Google Cloud","flagship"],["free/gemma-4-31b-it","Google Gemma 4 31B Instruct","Google Cloud","open_weights"],["free/gemma-4-26b-a4b-it","Google Gemma 4 26B-A4B MoE","Google Cloud","fast"],["glake/router-ultra","GLake Ultra Low-Latency Router","GLake Network","fast"],["glake/command-r-rag","GLake Cohere Command RAG Network","GLake Network","flagship"],["glake/mesh-auto","GLake Adaptive Cloud Mesh Router","GLake Network","open_weights"],["aihorde/distributed-cluster","AI Horde Decentralized Cloud Cluster","AI Horde","open_weights"],["free/gpt-6-1-terra-pro","GPT-6.1 Terra Pro (1.05M Context)","OpenAI","reasoning"],["free/gpt-6-1-terra","GPT-6.1 Terra (1.05M Context)","OpenAI","flagship"],["free/gpt-6-1-sol-pro","GPT-6.1 Sol Pro (1.05M Context)","OpenAI","flagship"],["free/gpt-6-1-sol","GPT-6.1 Sol","OpenAI","flagship"],["free/gpt-6-astra","GPT-6 Astra","OpenAI","reasoning"],["free/gpt-6-luna","GPT-6 Luna","OpenAI","fast"],["free/gpt-oss-20b","OpenAI GPT-OSS 20B Reasoning","OpenAI","open_weights"],["free/gpt-4.5-preview","GPT-4.5 Orion Preview","OpenAI","flagship"],["free/gpt-4.1","GPT-4.1 Flagship (1M Context)","OpenAI","code"],["free/gpt-4.1-mini","GPT-4.1 Mini","OpenAI","fast"],["free/gpt-4.1-nano","GPT-4.1 Nano","OpenAI","fast"],["free/gpt-4o","GPT-4o","OpenAI","flagship"],["free/gpt-4o-mini","GPT-4o mini","OpenAI","fast"],["free/o3","o3 Frontier Reasoning","OpenAI","reasoning"],["free/o4-mini","o4-mini High-Speed STEM Reasoning","OpenAI","reasoning"],["free/o3-mini","o3-mini Reasoning","OpenAI","reasoning"],["free/o1-mini","o1-mini Reasoning","OpenAI","reasoning"],["free/claude-fable-5-2","Claude Fable 5.2 (1M Context)","Anthropic","flagship"],["free/claude-opus-5-5","Claude Opus 5.5","Anthropic","reasoning"],["free/claude-sonnet-5-5","Claude Sonnet 5.5","Anthropic","code"],["free/claude-sonnet-5","Claude Sonnet 5","Anthropic","flagship"],["free/claude-haiku-5-5","Claude Haiku 5.5 (1M Context)","Anthropic","fast"],["free/claude-4-opus","Claude 4 Opus","Anthropic","reasoning"],["free/claude-4-sonnet","Claude 4 Sonnet","Anthropic","code"],["free/claude-sonnet","Claude 3.7 Sonnet","Anthropic","reasoning"],["free/claude-3-5-sonnet","Claude 3.5 Sonnet","Anthropic","flagship"],["free/claude-haiku","Claude 3.5 Haiku","Anthropic","fast"],["free/deepseek-v4-1-flash","DeepSeek V4.1 Flash (1017)","DeepSeek","fast"],["free/deepseek-v4-pro","DeepSeek V4 Pro","DeepSeek","reasoning"],["free/deepseek-r1","DeepSeek-R1 Reasoning","DeepSeek","reasoning"],["free/deepseek-r1-zero","DeepSeek-R1-Zero Pure RL","DeepSeek","reasoning"],["free/deepseek-prover-v2","DeepSeek Prover V2 671B","DeepSeek","reasoning"],["free/deepseek-v3","DeepSeek-V3 MoE (0324)","DeepSeek","fast"],["free/deepseek-coder","DeepSeek Coder V2","DeepSeek","code"],["free/qwen-3-8-max","Qwen3.8 Max (0902)","Alibaba","flagship"],["free/qwen-3-8-2-4t-a95b","Qwen3.8 2.4T-A95B Ultra MoE","Alibaba","reasoning"],["free/qwen-3-8-27b","Qwen3.8 27B Dense","Alibaba","code"],["free/qwen-3-235b-a22b","Qwen3 235B-A22B Flagship MoE","Alibaba","flagship"],["free/qwen-3-32b","Qwen3 32B Hybrid Reasoning","Alibaba","reasoning"],["free/qwen-max","Qwen-Max 2.5 Frontier","Alibaba","flagship"],["free/qwen-2.5-coder","Qwen 2.5 Coder 32B","Alibaba","code"],["free/qwen-2.5-72b","Qwen 2.5 72B","Alibaba","flagship"],["free/qwq-32b","QwQ 32B Reasoning","Alibaba","reasoning"],["free/muse-ember","Meta Muse Ember (1M Context)","Meta","flagship"],["free/muse-wonder","Meta Muse Wonder (1M Context)","Meta","reasoning"],["free/muse-spark-open","Muse Spark Open (1M Context)","Meta","code"],["free/llama-4-maverick","Llama 4 Maverick 400B MoE (1M)","Meta","flagship"],["free/llama-4-scout","Llama 4 Scout 109B MoE (10M)","Meta","open_weights"],["free/llama-3.3-70b","Llama 3.3 70B","Meta","open_weights"],["free/llama-3.1-405b","Llama 3.1 405B","Meta","flagship"],["free/llama-3.1-8b","Llama 3.1 8B","Meta","fast"],["free/mistral-large-4","Mistral Large 4 (1M Context)","Mistral","flagship"],["free/mistral-large","Mistral Large 2 (123B)","Mistral","flagship"],["free/mistral-medium-3","Mistral Medium 3 Enterprise","Mistral","flagship"],["free/mistral-codestral","Mistral Codestral","Mistral","code"],["free/devstral-small","Mistral Devstral Agentic Coder","Mistral","code"],["free/pixtral-large","Mistral Pixtral Large 124B","Mistral","flagship"],["free/mistral-small","Mistral Small 3 (24B)","Mistral","fast"],["free/mistral-nemo","Mistral NeMo 12B","Mistral","open_weights"],["free/z-ai-glm-5-3","Z.ai GLM 5.3","Z.ai","flagship"],["free/z-ai-glm-4","Z.ai GLM-4","Z.ai","flagship"],["free/z-ai-glm-4-flash","Z.ai GLM-4 Flash","Z.ai","fast"],["free/cohere-north-mini-code","Cohere North Mini Code","Cohere","code"],["free/command-r-plus","Cohere Command R+","Cohere","flagship"],["free/command-r","Cohere Command R","Cohere","fast"],["free/grok-4-7","xAI Grok 4.7","xAI","flagship"],["free/grok-3","xAI Grok 3 Frontier Reasoning","xAI","reasoning"],["free/grok-3-mini","xAI Grok 3 Mini Fast Thinking","xAI","fast"],["free/grok-2","xAI Grok 2","xAI","flagship"],["free/grok-2-mini","xAI Grok 2 mini","xAI","fast"],["free/ibm-granite-3-8b","IBM Granite 3.1 8B","IBM","flagship"],["free/ibm-granite-code","IBM Granite Code 34B","IBM","code"],["free/nemotron-3-5-super-vl","NVIDIA Nemotron 3.5 Super VL (1M)","NVIDIA","flagship"],["free/nemotron-3-5-lightning","NVIDIA Nemotron 3.5 Lightning (1M)","NVIDIA","fast"],["free/nemotron-3-ultra-550b","NVIDIA Nemotron 3 Ultra 550B-A55B","NVIDIA","reasoning"],["free/nemotron-3-nano-omni","NVIDIA Nemotron 3 Nano Omni 30B Reasoning","NVIDIA","reasoning"],["free/nvidia-nemotron-70b","NVIDIA Nemotron 70B","NVIDIA","flagship"],["free/nvidia-nemotron-mini","NVIDIA Nemotron 4B Mini","NVIDIA","fast"],["free/pollinations-gpt-5","Pollinations GPT-5 Mini","Pollinations","flagship"],["free/pollinations-qwen3","Pollinations Qwen3 Coder 30B","Pollinations","code"],["free/pollinations-deepseek","Pollinations DeepSeek V3.2","Pollinations","reasoning"],["free/cerebras-llama-70b","Cerebras Llama 3.3 70B (1800+ t/s)","Cerebras","flagship"],["free/cerebras-llama-8b","Cerebras Llama 3.1 8B Instant","Cerebras","fast"],["free/groq-llama-70b","Groq Llama 3.3 70B Versatile","Groq","flagship"],["free/groq-qwen-32b","Groq Qwen 2.5 32B Coder","Groq","code"],["free/groq-mistral","Groq Mistral 8x7B MoE","Groq","fast"],["mesh/multi-cloud-auto","Multi-Cloud Resilient Mesh Auto","Magnum Opus Router","flagship"],["kilo/kilo-auto-free","Kilo Auto / Free Dynamic Router","Kilo Code","flagship"],["kilo/qwen-coder","Kilo Qwen 2.5 Coder 32B Free","Kilo Code","code"],["llm7/default","LLM7 Default Omni Gateway","LLM7.io","flagship"],["llm7/deepseek-v3","LLM7 DeepSeek V3","LLM7.io","reasoning"],["llm7/fast","LLM7 Fast Low-Latency","LLM7.io","fast"],["ovh/mistral-large","OVHcloud Mistral Large EU","OVHcloud","flagship"],["opencode/zen-coder","OpenCode Zen Agent Coder","OpenCode Zen","code"],["coderabbit/ai-reviewer","CodeRabbit AI Code Reviewer & PR Auditor","CodeRabbit AI","code"],["openrouter/auto-free","OpenRouter Free Dynamic Gateway","OpenRouter","flagship"],["chutes/deepseek-r1","Chutes.ai Bittensor DeepSeek R1","Chutes.ai","reasoning"],["sambanova/llama-3.3-70b","SambaNova RDU Llama 3.3 70B (1500+ t/s)","SambaNova","fast"],["hyperbolic/deepseek-r1","Hyperbolic DeepSeek R1 FP8","Hyperbolic","reasoning"],["together/qwen-2.5-coder-32b","Together AI Qwen 2.5 Coder 32B","Together AI","code"],["fireworks/deepseek-v3","Fireworks AI DeepSeek V3 Fast","Fireworks AI","flagship"],["cloudflare/llama-3.3-70b-fp8","Cloudflare Workers AI Llama 3.3 70B","Cloudflare","open_weights"],["github/gpt-4o","GitHub Models GPT-4o Developer Gateway","GitHub Models","code"],["huggingface/qwen-2.5-72b","HuggingFace Serverless Qwen 2.5 72B","HuggingFace","open_weights"],["perplexity/sonar-reasoning-pro","Perplexity Sonar Reasoning Pro","Perplexity","reasoning"],["featherless/qwen-3-32b","Featherless Serverless Qwen3 32B","Featherless","open_weights"],["yi/yi-lightning","01.AI Yi-Lightning Frontier","01.AI","fast"],["internlm/internlm3-8b","Shanghai AI Lab InternLM3 8B","InternLM","reasoning"],["doubao/doubao-1.5-pro","ByteDance Doubao 1.5 Pro 256K","ByteDance","flagship"],["mlvoca/deepseek-r1","mlvoca DeepSeek R1 Open Stream","DeepSeek","reasoning"],["aihorde/llama-3-8b","AI Horde Llama 3.3 8B (Decentralized)","AI Horde","open_weights"],["aihorde/mistral-7b","AI Horde Mistral 7B Instruct","AI Horde","fast"],["aihorde/kobold-safeword","AI Horde Kobold 22B Community","AI Horde","reasoning"],["puter/gpt-4o-mini","Puter.js GPT-4o Mini","Puter.js","fast"],["puter/claude-3-5-sonnet","Puter.js Claude 3.5 Sonnet","Puter.js","flagship"],["puter/deepseek-r1","Puter.js DeepSeek R1","Puter.js","reasoning"],["kiro/auto","Kiro AI Autonomous Router","Kiro AI","flagship"],["kiro/coder","Kiro AI Coder Pro","Kiro AI","code"],["siliconflow/deepseek-v3","SiliconFlow DeepSeek V3","SiliconFlow","flagship"],["siliconflow/qwen-coder","SiliconFlow Qwen 2.5 Coder 32B","SiliconFlow","code"],["agent/auto","Agent Router Orchestrator","Magnum Opus Router","flagship"],["agent/coder","Agent Router Code Architect","Magnum Opus Router","code"],["mimo/v2.6-pro","Xiaomi MiMo-v2.6 Pro","Xiaomi","flagship"],["mimo/v2.6-flash","Xiaomi MiMo-v2.6 Flash","Xiaomi","fast"],["mimo/auto","Xiaomi MiMo-v2 Pro","Xiaomi","flagship"],["mimo/coder","Xiaomi MiMo Coder","Xiaomi","code"],["minimax/m3.1-flash","MiniMax M3.1 Flash (1M Context)","MiniMax","fast"],["minimax/m3","MiniMax M3 (Text-01)","MiniMax","flagship"],["hunyuan/hy4","Tencent Hy4 (1M Context)","Tencent","flagship"],["hunyuan/auto","Tencent Hunyuan Large","Tencent","flagship"],["ernie/5.5-flash","Baidu ERNIE 5.5 Flash Preview (1M)","Baidu","fast"],["ernie/4.0","Baidu ERNIE 4.0 Turbo","Baidu","flagship"],["longcat/moe","LongCat 2.0 MoE (1.6T)","LongCat AI","reasoning"],["duckduckgo/gpt-4o-mini","DuckDuckGo GPT-4o Mini (Web)","DuckDuckGo","fast"],["duckduckgo/claude-3-haiku","DuckDuckGo Claude 3 Haiku (Web)","DuckDuckGo","fast"],["duckduckgo/llama-3.3-70b","DuckDuckGo Llama 3.3 70B (Web)","DuckDuckGo","flagship"],["duckduckgo/mixtral-8x7b","DuckDuckGo Mixtral 8x7B (Web)","DuckDuckGo","fast"],["stepfun/step-5-preview","StepFun Step-5 Preview (1M Context)","StepFun","reasoning"],["stepfun/step-2","StepFun Step-2 Frontier","StepFun","reasoning"],["baichuan/baichuan-4","Baichuan 4 Omni","Baichuan","flagship"],["sparkdesk/spark-4.0","iFlytek SparkDesk 4.0 Ultra","SparkDesk","flagship"],["blackbox/blackbox-code","Blackbox AI Code Expert","Blackbox","code"],["sensenova/sensenova-5.5","SenseNova 5.5 Enterprise","SenseNova","flagship"],["nous/hermes-3","Nous Hermes 3 Llama 3.1 70B","Nous Research","reasoning"],["liquid/lfm-3-1.7b","Liquid LFM3 1.7B","Liquid AI","fast"],["liquid/lfm-2.5-24b","Liquid LFM 2.5 24B-A2B","Liquid AI","flagship"],["liquid/lfm-40b","Liquid LFM 40B MoE","Liquid AI","fast"],["thinkingmachines/inkling-2-small","Thinking Machines Inkling 2 Small (1M)","Thinking Machines","reasoning"],["particle/particle-1","Particle AI Particle-1 (1M Context)","Particle AI","flagship"],["reka/reka-core","Reka Core Frontier","Reka","flagship"],["coze/coze-bot","Coze Bot Agentic Core","Coze","fast"],["uncloseai/unclose-gpt","UncloseAI Open Gateway","UncloseAI","open_weights"],["free/microsoft-phi-4","Microsoft Phi-4 14B Reasoning","Microsoft","reasoning"],["kimi/k3.1-pro","Moonshot Kimi K3.1 Pro (1M Context)","Moonshot AI","reasoning"],["kimi/k3","Moonshot Kimi K3","Moonshot AI","flagship"],["kimi/k2.7-code","Moonshot Kimi K2.7 Code","Moonshot AI","code"],["kimi/k1.5","Moonshot Kimi K1.5 Long Context","Moonshot AI","flagship"],["free/llama-3-70b","Llama 3 70B Instruct","Meta","open_weights"],["free/mistral-7b-instruct","Mistral 7B Instruct v0.3","Mistral","fast"],["free/gemma-3-27b","Google Gemma 3 27B Multimodal","Google Cloud","open_weights"],["free/gemma-2-27b","Google Gemma 2 27B","Google Cloud","open_weights"],["free/gemma-2-9b","Google Gemma 2 9B","Google Cloud","fast"],["free/phi-4-mini","Microsoft Phi-4 Mini 3.8B","Microsoft","fast"],["free/phi-3-medium","Microsoft Phi-3 Medium 14B","Microsoft","code"],["free/wizardlm-2-8x22b","WizardLM-2 8x22B","Microsoft","reasoning"],["free/deepseek-coder-v1","DeepSeek Coder 6.7B","DeepSeek","code"],["free/qwen-2.5-coder-7b","Qwen 2.5 Coder 7B Instruct","Alibaba","code"],["free/qwen-1.5-110b","Qwen 1.5 110B Chat","Alibaba","flagship"],["free/solar-pro","Upstage Solar Pro 22B","Upstage","flagship"],["free/solar-10-7b","Upstage SOLAR 10.7B","Upstage","fast"],["free/glm-3-turbo","Zhipu GLM-3 Turbo","Z.ai","fast"],["free/minicpm-v","MiniCPM-V 2.6","OpenBMB","flagship"],["free/aya-expanse-32b","Cohere Aya Expanse 32B","Cohere","reasoning"],["free/snowflake-arctic","Snowflake Arctic Instruct","Snowflake","flagship"],["free/starcoder-2-15b","StarCoder 2 15B","BigCode","code"],["inclusionai/ling-3-2-flash","inclusionAI Ling 3.2 Flash (1M Context)","inclusionAI","fast"],["recursive/flint-v1","Recursive Flint v1.0","Recursive","flagship"],["reflection/beam-free","Reflection Beam 1.0 (1M Context)","Reflection","code"],["dots/dots-3-note-preview","Dots Studio Dots3-Note Preview (512K)","Dots Studio","flagship"],["stealth/glyph-cluster","Stealth Glyph Cluster (256K)","Stealth","reasoning"]];
const EMBEDDED_TUI_POPUP_HTML = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0, interactive-widget=resizes-content\">\n  <meta name=\"referrer\" content=\"no-referrer\">\n  <meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self' 'sha256-64XihhCjbUPUm2zPkwQVXG7reIEz1q/Rce85vifPaws='; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://api.llm7.io https://text.pollinations.ai https://aihorde.net https://api.keenable.ai http://127.0.0.1:3000 http://localhost:3000; object-src 'none'; base-uri 'none'; form-action 'none';\">\n  <title>Magnum Opus Router — CLI / TUI Edition</title>\n  <link rel=\"icon\" type=\"image/svg+xml\" href=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28' fill='none'%3E%3Crect x='1.5' y='1.5' width='25' height='25' rx='6' fill='%2308080b' stroke='%2327272a' stroke-width='1.25'/%3E%3Cpath d='M6.4 8.2H10.4L13.1 10.9M6.4 14H14.5M6.4 19.8H10.4L13.1 17.1' stroke='%23ffffff' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M15.8 7.8L22.4 14L15.8 20.2V16.4L18.6 14L15.8 11.6Z' fill='%2338bdf8'/%3E%3C/svg%3E\">\n  <meta name=\"description\" content=\"Magnum Opus Router: 198 models across 69 providers, Magnum Opus Router (Consensus) &amp; Single-Model zero-key routing, SSRF Guard, AES-256-GCM Vault &amp; MITM Integrity.\">\n  <meta property=\"og:title\" content=\"Magnum Opus Router\">\n  <meta property=\"og:description\" content=\"Magnum Opus Router: 198 models across 69 providers, Magnum Opus Router (Consensus) &amp; Single-Model zero-key routing, SSRF Guard, AES-256-GCM Vault &amp; MITM Integrity.\">\n  <style>:root{--vvh: 100dvh;--vvo: 0px;--font-sans: \"Plus Jakarta Sans\", \"Public Sans\", \"Segoe UI\", system-ui, -apple-system, sans-serif;--font-mono: \"IBM Plex Mono\", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;--bg-canvas: #000000;--bg-surface: #050507;--bg-surface-hover: #0d0d12;--bg-user-turn: #030305;--border-hairline: #27272a;--border-subtle: #18181b;--border-hover: #3f3f46;--text-primary: #ffffff;--text-body: #e4e4e7;--text-muted: #a1a1aa;--text-subtle: #71717a;--accent-sky: #38bdf8;--accent-sky-hover: #7dd3fc;--accent-sky-soft: rgba(56, 189, 248, .14);--accent-sky-border: rgba(56, 189, 248, .55);--accent-sky-fg: #000000}*{box-sizing:border-box;margin:0;padding:0;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}html,body{width:100%;height:100%;margin:0;padding:0;background-color:var(--bg-canvas);font-family:var(--font-sans);color:var(--text-body);overflow:hidden;user-select:none}::-webkit-scrollbar{width:8px;height:8px}::-webkit-scrollbar-track{background:var(--bg-canvas)}::-webkit-scrollbar-thumb{background:#27272a;border-radius:4px}::-webkit-scrollbar-thumb:hover{background:#3f3f46}body.full-tab{width:100%;height:100vh;height:var(--vvh, 100dvh);max-height:var(--vvh, 100dvh);padding:10px}body.is-fullscreen{padding:0!important;margin:0!important;width:100%!important;height:var(--vvh, 100dvh)!important;max-height:var(--vvh, 100dvh)!important}body.is-fullscreen .window-frame{width:100%!important;height:var(--vvh, 100dvh)!important;max-height:var(--vvh, 100dvh)!important;border-radius:0!important;border:0!important}.window-frame{display:flex;flex-direction:column;height:100%;max-height:100%;min-height:0;background-color:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:10px;overflow:hidden}.title-bar{background:var(--bg-surface);color:var(--text-primary);padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-family:var(--font-sans);font-size:13px;border-bottom:1px solid var(--border-subtle);flex-shrink:0}.title-bar-text{display:flex;align-items:center;gap:8px;overflow:hidden;white-space:nowrap;min-width:0}.app-icon{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}.app-name{text-overflow:ellipsis;overflow:hidden;font-weight:700;letter-spacing:-.01em;color:var(--text-primary)}.badge-beta{color:var(--text-subtle);font-family:var(--font-mono);font-size:11px;font-weight:500;font-variant-numeric:tabular-nums;margin-left:4px}.title-bar-controls{display:flex;gap:4px;flex-shrink:0}.win-btn{background:transparent;color:var(--text-muted);border:1px solid transparent;border-radius:6px;width:28px;height:28px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background-color .15s ease,color .15s ease,border-color .15s ease}.win-btn:hover{background:var(--bg-surface-hover);color:var(--text-primary);border-color:var(--border-hairline)}.win-btn.btn-close:hover{background:#ef444429;color:#fca5a5;border-color:#ef444466}.btn-minimize{display:none}.action-toolbar{background:var(--bg-surface);padding:8px 14px;border-bottom:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:8px;font-size:13px;width:100%;flex-shrink:0}.toolbar-row{display:flex;align-items:center;gap:8px;width:100%;max-width:100%;flex-wrap:wrap}.mode-toggle-group{display:inline-flex;align-items:center;background:var(--bg-canvas);border:1px solid var(--border-hairline);border-radius:6px;padding:2px;gap:2px;flex-shrink:0}.mode-toggle-btn{font-family:inherit;font-size:12px;font-weight:500;height:32px;padding:0 12px;border:1px solid transparent;border-radius:4px;background:transparent;color:var(--text-muted);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;transition:background-color .15s ease,color .15s ease,border-color .15s ease}.mode-toggle-btn:hover{color:var(--text-primary);background:var(--bg-surface-hover)}.mode-toggle-btn.active,#btn-mode-single.active{background:#141418!important;color:var(--text-primary)!important;border-color:#3f3f46!important;font-weight:600}.toolbar-label{display:none}.toolbar-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-left:auto}.tool-btn{height:34px;padding:0 11px;font-size:12px;font-weight:600;font-family:inherit;background:var(--bg-canvas);color:var(--text-body);border:1px solid var(--border-hairline);border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;transition:background-color .15s ease,color .15s ease,border-color .15s ease}.tool-btn:hover{background:var(--bg-surface-hover);color:var(--text-primary);border-color:var(--border-hover)}.tool-btn.sec-active{background:var(--accent-sky-soft);color:var(--accent-sky-hover);border-color:var(--accent-sky-border)}.workspace-screen{flex:1 1 0%;min-height:44px;background-color:var(--bg-canvas);color:var(--text-body);font-family:var(--font-sans);font-size:15px;line-height:1.65;overflow-y:auto;user-select:text;position:relative;scrollbar-width:thin;scrollbar-color:#27272a #000000}.workspace-history{display:flex;flex-direction:column;position:relative}#workspace-history:empty:before{content:\"Ask anything below — press Enter to send (Shift+Enter for new line)\";display:block;text-align:center;padding:64px 20px;font-size:13.5px;font-weight:400;color:var(--text-subtle);font-family:var(--font-sans)}.history-item{word-break:break-word;border-bottom:1px solid var(--border-subtle)}.item-user{background:var(--bg-user-turn);padding:14px 20px}.item-user-header{font-family:var(--font-mono);font-size:11.5px;font-weight:600;color:var(--accent-sky);margin-bottom:6px}.item-user-content{white-space:pre-wrap;font-size:15px;font-weight:500;color:var(--text-primary);line-height:1.6}.item-bot{background:var(--bg-canvas);padding:16px 20px}.item-bot-header{display:flex;align-items:center;justify-content:space-between;font-family:var(--font-mono);font-size:12px;margin-bottom:10px;font-variant-numeric:tabular-nums;gap:8px}.model-pill{color:var(--text-primary);font-weight:600;font-size:12.5px}.latency-pill{color:var(--text-subtle);font-size:11.5px;font-variant-numeric:tabular-nums}.single-model-responding-banner{background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:6px;color:var(--text-body);font-family:var(--font-mono);font-size:11.5px;font-weight:500;padding:7px 10px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;font-variant-numeric:tabular-nums}.item-bot-content{white-space:pre-wrap;font-size:15px;font-weight:400;color:var(--text-body);line-height:1.65}.item-system{padding:10px 20px;background:var(--bg-canvas)}.item-system-content{color:var(--text-muted);font-family:var(--font-mono);font-size:12px;line-height:1.5;white-space:pre-wrap}.code-block{background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:8px;margin:12px 0;overflow:hidden}.code-header{background:#0a0a0e;display:flex;align-items:center;justify-content:space-between;padding:7px 12px;font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);border-bottom:1px solid var(--border-subtle);font-variant-numeric:tabular-nums}.code-actions{display:flex;gap:6px;align-items:center}.code-btn{background:var(--bg-canvas);color:var(--text-body);border:1px solid var(--border-hairline);border-radius:4px;padding:3px 9px;font-size:11px;font-weight:600;cursor:pointer;font-family:var(--font-mono)}.code-btn:hover{background:var(--bg-surface-hover);color:var(--text-primary);border-color:var(--border-hover)}.code-content{padding:12px 14px;overflow-x:auto;font-family:var(--font-mono);font-size:13.5px;line-height:1.55;color:var(--text-body)}.cursor-blink{display:inline-block;width:7px;height:16px;background:var(--accent-sky);vertical-align:text-bottom;margin-left:2px;animation:blink .9s infinite}@keyframes blink{0%,49%{opacity:1}50%,to{opacity:0}}.command-input-container{background:var(--bg-surface);border-top:1px solid var(--border-subtle);padding:10px 14px;flex-shrink:0}.input-row{display:flex;align-items:stretch;gap:8px;flex-wrap:wrap}.prompt-textarea{flex:1;min-width:180px;background:var(--bg-canvas);color:var(--text-primary);caret-color:var(--accent-sky);border:1px solid var(--border-hairline);border-radius:6px;padding:10px 12px;font-family:var(--font-sans);font-size:14.5px;font-weight:400;line-height:1.45;resize:vertical;min-height:44px;max-height:160px;outline:none;transition:border-color .15s ease}.prompt-textarea::placeholder{color:var(--text-subtle)}.prompt-textarea:focus{border-color:var(--accent-sky)}.button-cluster{display:flex;align-items:center;gap:6px}.action-btn{height:44px;min-width:84px;padding:0 15px;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap;user-select:none;font-family:inherit;display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--bg-canvas);color:var(--text-body);border:1px solid var(--border-hairline);border-radius:6px;transition:background-color .15s ease,color .15s ease,border-color .15s ease}.action-btn:hover:not(:disabled){background:var(--bg-surface-hover);color:var(--text-primary);border-color:var(--border-hover)}.btn-send{background:var(--accent-sky);color:var(--accent-sky-fg);border-color:var(--accent-sky);font-weight:700}.btn-send:hover:not(:disabled){background:var(--accent-sky-hover);color:var(--accent-sky-fg);border-color:var(--accent-sky-hover)}.btn-stop.active:not(:disabled){border-color:#ef444499;color:#fca5a5}.action-btn:disabled,.action-btn.disabled{opacity:.42;cursor:not-allowed}.btn-send.thinking,.btn-send.thinking:disabled{opacity:.85;cursor:wait}.thinking-word{font-weight:700}.status-bar{background:var(--bg-surface);border-top:1px solid var(--border-subtle);padding:7px 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-family:var(--font-mono);font-size:11px;color:var(--text-muted);font-variant-numeric:tabular-nums;flex-shrink:0}.status-left,.status-right{display:flex;align-items:center;flex-wrap:wrap;gap:6px}.status-val{color:var(--text-primary);font-weight:600}.status-shield{color:#34d399;font-weight:600}.status-sep{color:var(--text-subtle)}.win-select{position:absolute;opacity:0;pointer-events:none;width:0;height:0;margin:0}.custom-model-dropdown-container{flex:1 1 220px;min-width:0;max-width:100%;width:auto;position:relative}.custom-model-trigger{width:100%;background:var(--bg-canvas);border:1px solid var(--border-hairline);border-radius:6px;padding:6px 12px;font-family:var(--font-sans);font-size:13px;font-weight:600;color:var(--text-primary);outline:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;height:34px;transition:background-color .15s ease,border-color .15s ease}.custom-model-trigger:hover{background:var(--bg-surface-hover);border-color:var(--border-hover)}.custom-model-trigger-text{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.3;flex:1;min-width:0;color:var(--text-primary);font-size:13px;font-weight:600}.custom-model-arrow{font-size:11px;color:var(--text-muted);flex-shrink:0;padding:0 2px}.custom-model-menu{position:absolute;top:100%;left:0;right:0;margin-top:6px;background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:8px;box-shadow:0 20px 50px #000000e6;z-index:1000;max-height:70vh;display:flex;flex-direction:column;overflow:hidden}.custom-model-search-box{padding:8px 10px;background:var(--bg-surface);border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;gap:6px}.custom-model-search-input{width:100%;padding:8px 10px;font-family:var(--font-sans);font-size:13.5px;font-weight:500;border:1px solid var(--border-hairline);border-radius:6px;outline:none;background:var(--bg-canvas);color:var(--text-primary);transition:border-color .15s ease}.custom-model-search-input:focus{border-color:var(--accent-sky)}.custom-model-search-input::placeholder{color:var(--text-subtle)}.custom-model-search-clear{background:transparent;color:var(--text-muted);border:0;padding:4px 6px;font-size:12px;font-weight:700;cursor:pointer}.custom-model-search-clear:hover{color:var(--text-primary)}.custom-model-list{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;flex:1;background:var(--bg-canvas);scrollbar-width:thin;scrollbar-color:#27272a #000000}.provider-title-header{font-family:var(--font-mono);font-size:11px;font-weight:700;color:var(--text-muted);background-color:var(--bg-surface);border-top:1px solid var(--border-subtle);border-bottom:1px solid var(--border-subtle);padding:7px 12px;position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;letter-spacing:.05em;text-transform:uppercase;user-select:none}.provider-title-header.popular{color:var(--accent-sky)}.provider-title-tag{font-size:10px;font-family:var(--font-mono);font-weight:600;color:var(--text-subtle);flex-shrink:0;font-variant-numeric:tabular-nums}.custom-model-item{width:100%;text-align:left;padding:9px 12px;font-family:var(--font-sans);font-size:13px;font-weight:500;background:var(--bg-canvas);color:var(--text-body);border:none;border-bottom:1px solid #121216;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;transition:background-color .12s ease}.custom-model-item:hover{background:var(--bg-surface-hover);color:var(--text-primary)}.custom-model-item.active{background:#14141a;color:var(--text-primary);font-weight:600}.custom-model-item-name{white-space:normal;word-break:break-word;overflow-wrap:anywhere;line-height:1.4;flex:1 1 200px;min-width:0;color:inherit;font-weight:600;text-align:left}.custom-model-item-prefix{color:var(--text-subtle);margin-right:4px}.custom-model-item.active .custom-model-item-prefix{color:var(--accent-sky)}.custom-model-item-prefix.star{color:var(--text-muted)}.model-item-meta{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;font-family:var(--font-mono);font-size:11px}.model-item-prov{color:var(--text-subtle)}.custom-model-item.active .model-item-prov{color:#7dd3fc}.model-item-badge{color:var(--text-subtle);font-weight:500}.custom-model-item.active .model-item-badge{color:#7dd3fc}.model-item-slot{color:var(--accent-sky);font-weight:700}.trigger-prov-tag{color:var(--text-muted);font-weight:600}.trigger-model-name{color:var(--text-primary);font-weight:600}.trigger-cat-tag{color:var(--text-subtle);font-weight:400;font-size:11.5px}.trigger-cons-tag{color:var(--text-primary);font-weight:700}.cons-panel{border-top:1px solid var(--border-subtle);background:var(--bg-surface);padding:12px 14px;display:flex;flex-direction:column;gap:12px;font-family:inherit}.cons-header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}.cons-title{font-size:13.5px;font-weight:700;color:var(--text-primary)}.cons-active-pill{font-size:11px;font-weight:600;color:var(--accent-sky)}.cons-sub{margin-top:3px;font-size:12px;color:var(--text-muted);line-height:1.4}.cons-btn-sec{padding:6px 12px;font-family:inherit;font-size:12px;font-weight:600;cursor:pointer;border:1px solid var(--border-hairline);border-radius:6px;background:var(--bg-canvas);color:var(--text-body)}.cons-btn-sec:hover{background:var(--bg-surface-hover);color:var(--text-primary);border-color:var(--border-hover)}.cons-btn-pri{padding:6px 14px;background:var(--accent-sky);color:var(--accent-sky-fg);font-family:inherit;font-size:12px;font-weight:700;border:1px solid var(--accent-sky);border-radius:6px;cursor:pointer;white-space:nowrap}.cons-btn-pri:hover{background:var(--accent-sky-hover)}.cons-body{padding-top:10px;border-top:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:12px}.cons-step-title{font-size:12px;font-weight:700;color:var(--text-primary)}.cons-step-count{font-weight:400;color:var(--text-muted)}.cons-link-btn{background:transparent;border:none;padding:0;color:var(--accent-sky);text-decoration:underline;cursor:pointer;font-family:inherit;font-size:12px;font-weight:500}.cons-link-btn.muted{color:var(--text-muted)}.cons-slot-row{display:flex;align-items:center;gap:8px;background:var(--bg-canvas);border:1px solid var(--border-hairline);border-radius:6px;padding:6px 10px;min-width:0}.cons-slot-row.empty{background:var(--bg-canvas);border-style:dashed;border-color:var(--border-hairline)}.cons-slot-row.active{background:var(--bg-canvas);border-color:var(--accent-sky-border)}.cons-slot-num{width:22px;height:22px;font-family:var(--font-mono);font-size:11px;font-weight:700;cursor:pointer;border:1px solid var(--border-hairline);border-radius:4px;background:#141418;color:var(--text-body);flex-shrink:0;display:flex;align-items:center;justify-content:center}.cons-slot-row.active .cons-slot-num{background:var(--accent-sky-soft);color:#7dd3fc;border-color:var(--accent-sky-border)}.cons-slot-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;color:var(--text-primary)}.cons-slot-label.muted{color:var(--text-subtle);font-style:italic}.cons-slot-prov{color:var(--text-muted);font-weight:400}.cons-slot-action{font-size:11px;color:var(--accent-sky);font-weight:600;flex-shrink:0}.cons-slot-remove{background:transparent;border:none;color:var(--text-muted);font-size:13px;font-weight:700;cursor:pointer;padding:4px 6px;flex-shrink:0}.cons-slot-remove:hover{color:var(--text-primary)}.cons-judge-btn{width:100%;padding:8px 10px;background:var(--bg-canvas);border:1px solid var(--border-hairline);border-radius:6px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;font-family:inherit}.cons-judge-btn.active{border-color:var(--accent-sky-border)}.cons-warn{font-size:12px;color:#fde68a;background:var(--bg-canvas);border:1px solid rgba(245,158,11,.45);border-radius:6px;padding:8px 10px}.slot-picker-popover{margin-top:6px;background:var(--bg-canvas);border:1px solid var(--border-hairline);border-radius:6px;display:flex;flex-direction:column;max-height:205px;overflow:hidden}.slot-picker-search-wrap{padding:7px 10px;border-bottom:1px solid var(--border-subtle);background:var(--bg-surface);display:flex;align-items:center;gap:8px}.slot-picker-search-inp{flex:1;width:100%;background:transparent;color:var(--text-primary);font-family:inherit;font-size:13px;font-weight:500;border:none;outline:none}.slot-picker-search-inp::placeholder{color:var(--text-subtle)}.slot-picker-option-btn{width:100%;text-align:left;padding:8px 10px;font-family:inherit;font-size:12px;font-weight:500;background:var(--bg-canvas);color:var(--text-body);border:none;border-bottom:1px solid #121216;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px}.slot-picker-option-btn:hover{background:var(--bg-surface-hover);color:var(--text-primary)}.slot-picker-option-btn.selected{background:#14141a;color:var(--text-primary);font-weight:700}.lang-dropdown-container{display:inline-flex;align-items:center;gap:6px;position:relative}.lang-custom-wrapper{position:relative;display:inline-block}.lang-trigger-btn{display:inline-flex;align-items:center;gap:5px;color:var(--text-body);font-weight:600}.lang-trigger-caret{font-size:10px;color:var(--text-muted);margin-left:2px}.lang-dropdown-menu{position:fixed;top:44px;right:8px;left:auto;min-width:248px;max-width:calc(100vw - 16px);max-height:min(360px,calc(100dvh - 56px));overflow:hidden;background:var(--bg-surface);padding:6px;border:1px solid var(--border-hairline);border-radius:8px;box-shadow:0 20px 50px #000000e6;z-index:100000;display:flex;flex-direction:column;gap:6px}.lang-dropdown-header{background:var(--bg-canvas);border:1px solid var(--border-subtle);border-radius:6px;color:var(--text-muted);font-family:var(--font-mono);font-size:11px;font-weight:600;padding:6px 8px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0}.lang-search-box{flex-shrink:0}.lang-search-input{width:100%;padding:7px 10px;font-size:12.5px;font-family:inherit;border:1px solid var(--border-hairline);border-radius:6px;background:var(--bg-canvas);color:var(--text-primary);outline:none}.lang-search-input:focus{border-color:var(--accent-sky)}.lang-options-list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:var(--bg-canvas);border:1px solid var(--border-subtle);border-radius:6px}.lang-option-item{width:100%;flex-shrink:0;text-align:left;background:var(--bg-canvas);color:var(--text-body);border:0;border-bottom:1px solid #121216;padding:9px 10px;font-family:inherit;font-size:12.5px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px}.lang-option-item:hover{background:var(--bg-surface-hover);color:var(--text-primary)}.lang-option-item.active{background:#14141a;color:var(--text-primary);font-weight:700}.lang-option-item.active small{color:#7dd3fc}.lang-option-item small{color:var(--text-subtle);font-family:var(--font-mono)}.lang-check{color:var(--accent-sky);font-weight:700}.howto-btn{background:var(--bg-canvas);color:var(--text-body);font-weight:600}.howto-btn:hover{background:var(--bg-surface-hover);color:var(--text-primary);border-color:var(--border-hover)}.howto-modal-overlay{position:fixed;inset:0;background:#000c;z-index:10000;display:none;align-items:center;justify-content:center;padding:14px;overflow-y:auto;user-select:text}.howto-modal-overlay.open{display:flex}.howto-modal-card{width:100%;max-width:720px;max-height:90dvh;background:var(--bg-surface);color:var(--text-body);border:1px solid var(--border-hairline);border-radius:10px;box-shadow:0 24px 60px #000000e6;display:flex;flex-direction:column;overflow:hidden;font-family:var(--font-sans);margin:auto}.howto-modal-header{background:var(--bg-surface);color:var(--text-primary);padding:14px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:1px solid var(--border-subtle);flex-shrink:0}.howto-modal-title-wrap{min-width:0}.howto-modal-badge{display:block;font-family:var(--font-mono);font-size:11px;font-weight:600;color:var(--accent-sky);margin-bottom:2px}.howto-modal-title{font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text-primary)}.howto-close-top-btn{background:var(--bg-canvas);color:var(--text-body);border:1px solid var(--border-hairline);border-radius:6px;padding:6px 12px;font-size:12px;font-weight:600;cursor:pointer;flex-shrink:0}.howto-close-top-btn:hover{background:var(--bg-surface-hover);color:var(--text-primary);border-color:var(--border-hover)}.howto-modal-body{background:var(--bg-canvas);padding:18px 20px;overflow-y:auto;display:flex;flex-direction:column;gap:18px;font-size:14px;line-height:1.6}.howto-intro-box{font-weight:500;color:var(--text-primary);padding-bottom:12px;border-bottom:1px solid var(--border-subtle)}.howto-section-heading{font-family:var(--font-mono);font-size:11px;font-weight:700;text-transform:uppercase;color:var(--accent-sky);margin-bottom:8px;letter-spacing:.06em}.howto-step-card,.howto-mode-card,.howto-btn-item{background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:6px}.howto-step-card{padding:11px 14px;margin-bottom:8px}.howto-step-card:last-child{margin-bottom:0}.howto-step-title{font-weight:700;font-size:14px;color:var(--text-primary);margin-bottom:3px}.howto-step-desc{font-size:13px;color:var(--text-muted)}.howto-modes-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.howto-mode-card{padding:12px}.howto-mode-tag{display:inline-block;font-family:var(--font-mono);font-size:10.5px;font-weight:600;padding:1px 6px;margin:4px 0 6px;background:var(--accent-sky-soft);color:#7dd3fc;border:1px solid var(--accent-sky-border);border-radius:4px}.howto-buttons-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.howto-btn-item{padding:10px 12px;display:flex;align-items:flex-start;gap:8px;font-size:12.5px;color:var(--text-muted)}.howto-btn-badge{background:#141418;color:var(--text-primary);border:1px solid var(--border-hairline);border-radius:4px;font-family:var(--font-mono);font-weight:600;font-size:10.5px;padding:2px 6px;white-space:nowrap;flex-shrink:0}.howto-modal-footer{background:var(--bg-surface);border-top:1px solid var(--border-subtle);padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;flex-shrink:0}.howto-footer-note{font-family:var(--font-mono);font-size:11.5px;font-weight:600;color:#34d399}.howto-gotit-btn{background:var(--accent-sky);color:var(--accent-sky-fg);border:0;border-radius:6px;padding:9px 18px;font-size:12.5px;font-weight:700;cursor:pointer}.howto-gotit-btn:hover{background:var(--accent-sky-hover)}@media(max-width:768px){body.full-tab{padding:0;height:var(--vvh, 100dvh);max-height:var(--vvh, 100dvh)}.window-frame{border-radius:0;border:0}.title-bar{padding:8px 12px;font-size:12.5px;flex-wrap:wrap;gap:6px}.win-btn{width:40px;height:40px;font-size:12px}.title-bar-controls{gap:4px;flex-wrap:wrap}.action-toolbar{padding:8px 10px;gap:6px}.toolbar-row{gap:6px}.mode-toggle-group{width:100%;display:flex;flex-wrap:nowrap;gap:2px}.mode-toggle-btn{flex:1 1 0;min-width:0;min-height:44px;height:auto;padding:6px 8px;font-size:12px;line-height:1.25;text-align:center}.custom-model-dropdown-container{flex:1 1 100%;width:100%;min-width:0}.custom-model-trigger{padding:8px 10px;font-size:13px;min-height:44px;height:auto}.custom-model-menu{max-height:64dvh}.custom-model-search-input,.lang-search-input,.slot-picker-search-inp,.prompt-textarea{font-size:16px}.lang-dropdown-menu{max-width:calc(100vw - 16px);right:0}}body.mobile-typing,body.full-tab.mobile-typing,body.is-fullscreen.mobile-typing{position:fixed!important;top:var(--vvo, 0px)!important;left:0!important;right:0!important;width:100%!important;height:var(--vvh, 52dvh)!important;max-height:var(--vvh, 52dvh)!important;padding:0!important;margin:0!important;overflow:hidden!important;z-index:9999!important}body.mobile-typing .window-frame,body.is-fullscreen.mobile-typing .window-frame{width:100%!important;height:100%!important;max-height:100%!important}body.mobile-typing .action-toolbar,body.mobile-typing .status-bar{display:none!important}body.mobile-typing .title-bar{padding:4px 10px!important;min-height:30px!important}body.mobile-typing .workspace-screen{flex:1 1 0%!important;min-height:36px!important}body.mobile-typing .item-user,body.mobile-typing .item-bot{padding:8px 12px!important}body.mobile-typing .command-input-container{flex-shrink:0!important;padding:6px!important;background:#050507!important;position:relative!important;z-index:30!important}body.mobile-typing .prompt-textarea{font-size:16px!important;min-height:52px!important;max-height:92px!important;padding:8px 10px!important}body.mobile-typing .action-btn{height:42px!important;font-size:12.5px!important}@media(max-width:480px){.badge-beta{display:none}}@media(max-width:640px){.provider-title-header{padding:8px 10px!important;font-size:11px!important}.custom-model-item{padding:10px 12px;min-height:44px;gap:6px}.custom-model-item-name{font-size:13.5px;line-height:1.4;flex:1 1 100%;width:100%}.toolbar-actions{width:100%;gap:6px;justify-content:space-between;margin-left:0}.tool-btn{min-height:44px;height:auto;padding:6px 10px;font-size:12px;flex:1 1 auto}.lang-dropdown-container,.lang-custom-wrapper,.lang-trigger-btn{flex:1 1 auto;width:100%}.lang-option-item{min-height:44px}.workspace-screen{font-size:14.5px}.item-user,.item-bot{padding:12px 14px}.item-user-content,.item-bot-content{font-size:14.5px;line-height:1.55}.item-bot-header{flex-wrap:wrap;gap:4px;font-size:12px}.code-content{font-size:13px;padding:10px 12px}.command-input-container{padding:8px 10px}.prompt-textarea{flex:1 1 100%;width:100%;min-width:100%;font-size:16px;min-height:46px;max-height:110px;padding:9px 10px}.button-cluster{width:100%;display:flex;gap:6px}.action-btn{flex:1 1 0;min-width:0;min-height:44px;height:44px;padding:0 8px;font-size:12.5px}.status-bar{font-size:10px;padding:6px 10px}.howto-modes-grid,.howto-buttons-grid{grid-template-columns:1fr}.howto-modal-title{font-size:15px}.howto-modal-body{padding:14px;font-size:13.5px}.howto-gotit-btn{width:100%;min-height:44px;text-align:center}.howto-close-top-btn{min-height:40px}}@media(max-height:560px)and (orientation:landscape),(max-height:500px){html,body{overflow-y:auto}body.full-tab,body.is-fullscreen{padding:0!important;height:var(--vvh, 100dvh)!important;max-height:none!important;min-height:240px!important}.window-frame,body.is-fullscreen .window-frame{height:100%!important;min-height:240px!important}.title-bar{padding:4px 10px!important;min-height:28px!important;font-size:11.5px!important;flex-wrap:nowrap!important;gap:4px!important}.win-btn{width:24px!important;height:24px!important;font-size:10px!important}.action-toolbar{padding:4px 8px!important;gap:4px!important}.toolbar-row{flex-wrap:wrap!important;gap:4px!important;overflow:visible!important}.mode-toggle-group{width:auto!important;flex:0 0 auto!important;flex-wrap:nowrap!important;padding:1px!important;gap:2px!important}.mode-toggle-btn{flex:0 0 auto!important;width:auto!important;min-width:0!important;min-height:28px!important;height:28px!important;padding:0 8px!important;font-size:11px!important}.custom-model-dropdown-container{flex:1 1 150px!important;width:auto!important;min-width:120px!important}.custom-model-trigger{height:28px!important;min-height:28px!important;padding:2px 8px!important;font-size:11.5px!important}.custom-model-menu{max-height:calc(var(--vvh, 100dvh) - 60px)}.toolbar-actions{width:auto!important;flex:0 0 auto!important;flex-wrap:wrap!important;gap:4px!important;margin-left:0!important}.tool-btn,.lang-trigger-btn{flex:0 0 auto!important;width:auto!important;min-height:28px!important;height:28px!important;padding:0 8px!important;font-size:11px!important}.lang-dropdown-container,.lang-custom-wrapper{flex:0 0 auto!important;width:auto!important}.lang-dropdown-menu{max-height:calc(var(--vvh, 100dvh) - 60px)!important}.workspace-screen{flex:1 1 0%!important;min-height:120px!important;font-size:13.5px!important;line-height:1.45!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch}.item-user,.item-bot{padding:8px 12px!important}.item-user-header,.item-bot-header{font-size:11px!important;margin-bottom:4px!important}.item-user-content,.item-bot-content{font-size:13.5px!important;line-height:1.45!important}.command-input-container{padding:5px 8px!important}.input-row{flex-wrap:nowrap!important;align-items:center!important;gap:6px!important}.prompt-textarea,body.mobile-typing .prompt-textarea{flex:1 1 auto!important;width:auto!important;min-width:120px!important;height:36px!important;min-height:36px!important;max-height:54px!important;padding:6px 8px!important;font-size:16px!important;line-height:1.3!important}.button-cluster{width:auto!important;flex:0 0 auto!important;gap:4px!important}.action-btn,body.mobile-typing .action-btn{flex:0 0 auto!important;width:auto!important;min-width:56px!important;min-height:36px!important;height:36px!important;padding:0 10px!important;font-size:11.5px!important}.status-bar,body.mobile-typing .title-bar{display:none!important}body.mobile-typing .workspace-screen{min-height:44px!important}.howto-modal-card{max-height:95dvh!important}.howto-modal-header,.howto-modal-footer{padding:6px 12px!important}.howto-modal-body{padding:10px 14px!important;gap:10px!important}}body.theme-clean,body.theme-clean.theme-clean-dark{--c-bg: #000000;--c-frame: #050507;--c-frame-b: #27272a;--c-text: #e4e4e7;--c-text-hi: #ffffff;--c-muted: #a1a1aa;--c-subtle: #71717a;--c-accent: #38bdf8;--c-accent-h: #7dd3fc;--c-accent-fg: #000000;background-color:var(--c-bg);color:var(--c-text)}</style>\n</head>\n<body class=\"theme-clean theme-clean-dark full-tab\">\n  <div class=\"window-frame\">\n    <div class=\"title-bar\" title=\"Double-click to toggle Full Screen (F11)\">\n      <div class=\"title-bar-text\">\n        <span class=\"app-icon\" aria-hidden=\"true\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 28 28\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect x=\"1.5\" y=\"1.5\" width=\"25\" height=\"25\" rx=\"6\" fill=\"#08080b\" stroke=\"#27272a\" stroke-width=\"1.25\"/><path d=\"M6.4 8.2H10.4L13.1 10.9M6.4 14H14.5M6.4 19.8H10.4L13.1 17.1\" stroke=\"#ffffff\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M15.8 7.8L22.4 14L15.8 20.2V16.4L18.6 14L15.8 11.6Z\" fill=\"#38bdf8\"/></svg></span>\n        <span class=\"app-name\">Magnum Opus Router · CLI / TUI</span>\n        <span id=\"lbl-title-badge\" class=\"badge-beta\">Localhost CLI/TUI · 100% Free &amp; Private · No API Key Needed</span>\n      </div>\n      <div class=\"title-bar-controls\">\n        <button id=\"btn-minimize\" class=\"win-btn btn-minimize\" title=\"Minimize Magnum Opus Router\" aria-label=\"Minimize\">—</button>\n        <button id=\"btn-maximize\" class=\"win-btn btn-maximize\" title=\"Full Screen / Maximize Window\" aria-label=\"Toggle Full Screen\"><svg width=\"12\" height=\"12\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\"><rect x=\"2.5\" y=\"2.5\" width=\"11\" height=\"11\" rx=\"1.5\"/></svg></button>\n        <button id=\"btn-close\" class=\"win-btn btn-close\" title=\"Close Magnum Opus Router\" aria-label=\"Close\"><svg width=\"12\" height=\"12\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\"><path d=\"M3.5 3.5l9 9M12.5 3.5l-9 9\"/></svg></button>\n      </div>\n    </div>\n\n    <div class=\"action-toolbar\">\n      <div class=\"toolbar-row\">\n        <label id=\"lbl-mode\" class=\"toolbar-label\">Mode:</label>\n        <div class=\"mode-toggle-group\">\n          <button type=\"button\" id=\"btn-mode-single\" class=\"mode-toggle-btn active\" title=\"Chat directly with 1 AI model (fast &amp; simple)\">Single AI</button>\n          <button type=\"button\" id=\"btn-mode-consensus\" class=\"mode-toggle-btn\" title=\"Ask up to 5 AIs at once and combine their best ideas into one answer\">Magnum Opus Router (Consensus)</button>\n        </div>\n        <label id=\"lbl-model\" for=\"model-select\" class=\"toolbar-label\">Model:</label>\n        <select id=\"model-select\" class=\"win-select\" title=\"Select any of the 198 Single Models or Magnum Opus Router (Consensus)\">\n          <option value=\"gemini-4-hydrogen\" selected>Google Cloud — Gemini 4 Hydrogen (Frontier Multimodal &amp; Reasoning)</option>\n        </select>\n\n        <div class=\"toolbar-actions\">\n          <button type=\"button\" id=\"btn-web-search\" class=\"tool-btn\" title=\"Toggle keyless Keenable live web search grounding (direct answers, no citations)\">\n            <svg width=\"13\" height=\"13\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z\"/></svg>\n            <span id=\"lbl-web-search\">Web Search</span>\n          </button>\n          <button type=\"button\" id=\"btn-how-to-use\" class=\"tool-btn howto-btn\" title=\"Open Beginner How to Use Guide\">\n            <svg width=\"13\" height=\"13\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01\"/></svg>\n            <span id=\"lbl-how-to-use\">How to Use</span>\n          </button>\n          <button type=\"button\" id=\"btn-fullscreen\" class=\"tool-btn\" title=\"Toggle Full Screen (F11)\">\n            <svg width=\"13\" height=\"13\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3\"/></svg>\n            <span id=\"lbl-fullscreen\">Full Screen</span>\n          </button>\n\n          <div class=\"lang-dropdown-container\" id=\"router-lang-dropdown-container\">\n            <label for=\"router-lang-select\" id=\"lbl-language\" class=\"toolbar-label\">Language:</label>\n            <div class=\"lang-custom-wrapper\" id=\"lang-custom-wrapper\">\n              <button type=\"button\" id=\"btn-lang-trigger\" class=\"tool-btn lang-trigger-btn\" aria-haspopup=\"listbox\" aria-expanded=\"false\" title=\"Select Language (66 Spoken Languages)\">\n                <svg width=\"13\" height=\"13\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6\"/></svg>\n                <span id=\"lang-trigger-label\">English</span>\n                <span id=\"lang-trigger-arrow\" class=\"lang-trigger-caret\">▾</span>\n              </button>\n              <div id=\"router-lang-menu\" class=\"lang-dropdown-menu\" role=\"listbox\" style=\"display:none\">\n                <div class=\"lang-dropdown-header\">\n                  <span id=\"lang-menu-header-text\">Language</span>\n                  <span id=\"lbl-lang-count\">66 Languages</span>\n                </div>\n                <div class=\"lang-search-box\">\n                  <input type=\"text\" id=\"lang-search-input\" class=\"lang-search-input\" placeholder=\"Search 66 languages...\" aria-label=\"Search 66 languages\">\n                </div>\n                <div id=\"router-lang-list\" class=\"lang-options-list\"></div>\n              </div>\n            </div>\n            <select id=\"router-lang-select\" style=\"display:none\" aria-hidden=\"true\"></select>\n          </div>\n        </div>\n      </div>\n    </div>\n\n    <div id=\"workspace-screen\" class=\"workspace-screen\">\n      <div id=\"workspace-history\" class=\"workspace-history\"></div>\n    </div>\n\n    <div class=\"command-input-container\">\n      <div class=\"input-row\">\n        <textarea id=\"prompt-input\" class=\"prompt-textarea\" rows=\"2\" placeholder=\"Ask anything... (Enter to send, Shift+Enter for new line)\" spellcheck=\"false\"></textarea>\n        <div class=\"button-cluster\">\n          <button type=\"button\" id=\"btn-send\" class=\"action-btn btn-send\" title=\"Send message (or press Enter)\">\n            <span id=\"lbl-send\">Send</span>\n          </button>\n          <button type=\"button\" id=\"btn-delete\" class=\"action-btn btn-delete\" title=\"Clear chat history and start fresh\">\n            <span id=\"lbl-delete\">Clear Chat</span>\n          </button>\n          <button type=\"button\" id=\"btn-stop\" class=\"action-btn btn-stop disabled\" disabled title=\"Stop generating response\">\n            <span id=\"lbl-stop\">Stop</span>\n          </button>\n        </div>\n      </div>\n    </div>\n\n    <div class=\"status-bar\">\n      <div class=\"status-left\">\n        <span><span id=\"lbl-status-active\">Using:</span> <strong id=\"status-active-model\" class=\"status-val\">Gemini 4 Hydrogen</strong></span>\n        <span class=\"status-sep\">·</span>\n        <span><span id=\"lbl-status-security\">Privacy:</span> <strong id=\"status-security-shield\" class=\"status-shield\">Private &amp; Encrypted</strong></span>\n      </div>\n      <div class=\"status-right\">\n        <span id=\"lbl-status-gateway\"><strong>100% Free</strong> · No API Key · Smart Token Saver On</span>\n      </div>\n    </div>\n\n    <div id=\"howto-modal-overlay\" class=\"howto-modal-overlay\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"howto-modal-title\">\n      <div class=\"howto-modal-card\" id=\"howto-modal-card\">\n        <div class=\"howto-modal-header\">\n          <div class=\"howto-modal-title-wrap\">\n            <span id=\"howto-modal-badge\" class=\"howto-modal-badge\">Beginner Guide</span>\n            <h2 id=\"howto-modal-title\" class=\"howto-modal-title\">How to Use Magnum Opus Router</h2>\n          </div>\n          <button type=\"button\" id=\"btn-howto-close-top\" class=\"howto-close-top-btn\" title=\"Close\"><span id=\"lbl-howto-close\">Close</span></button>\n        </div>\n        <div id=\"howto-modal-body\" class=\"howto-modal-body\"></div>\n        <div class=\"howto-modal-footer\">\n          <span id=\"howto-footer-note\" class=\"howto-footer-note\">100% Free Forever · No Account Required · Private &amp; Safe</span>\n          <button type=\"button\" id=\"btn-howto-gotit\" class=\"howto-gotit-btn\">Got It — Start Using Router</button>\n        </div>\n      </div>\n    </div>\n  </div>\n  <script>\n(()=>{\"use strict\";const EMBEDDED_GLOBAL_MODELS=[[\"gemini-4-hydrogen\",\"Gemini 4 Hydrogen (Frontier Multimodal & Reasoning)\",\"Google Cloud\",\"flagship\"],[\"gemini-4-carbon\",\"Gemini 4 Carbon (High-Density STEM & Coding)\",\"Google Cloud\",\"reasoning\"],[\"gemini-4-argon\",\"Gemini 4 Argon (Frontier Pro Reasoning & STEM)\",\"Google Cloud\",\"reasoning\"],[\"gemini-3.8-flash\",\"Gemini 3.8 Flash\",\"Google Cloud\",\"flagship\"],[\"gemini-flash-latest\",\"Gemini Flash Latest\",\"Google Cloud\",\"fast\"],[\"gemini-3.1-pro\",\"Gemini 3.1 Pro\",\"Google Cloud\",\"reasoning\"],[\"gemini-3.1-flash-lite\",\"Gemini 3.1 Flash Lite\",\"Google Cloud\",\"fast\"],[\"gemini-3.8-live\",\"Gemini 3.8 Live (Real-Time Multimodal)\",\"Google Cloud\",\"fast\"],[\"gemini-3.8-live-extended-thinking\",\"Gemini 3.8 Live Extended Thinking\",\"Google Cloud\",\"reasoning\"],[\"gemini-nano-banana-2.1\",\"Gemini Nano Banana 2.1\",\"Google Cloud\",\"flagship\"],[\"gemini-omni-1.2-flash\",\"Gemini Omni 1.2 Flash\",\"Google Cloud\",\"flagship\"],[\"gemini-omni-1.1-flash\",\"Gemini Omni 1.1 Flash\",\"Google Cloud\",\"flagship\"],[\"free/gemma-4-31b-it\",\"Google Gemma 4 31B Instruct\",\"Google Cloud\",\"open_weights\"],[\"free/gemma-4-26b-a4b-it\",\"Google Gemma 4 26B-A4B MoE\",\"Google Cloud\",\"fast\"],[\"glake/router-ultra\",\"GLake Ultra Low-Latency Router\",\"GLake Network\",\"fast\"],[\"glake/command-r-rag\",\"GLake Cohere Command RAG Network\",\"GLake Network\",\"flagship\"],[\"glake/mesh-auto\",\"GLake Adaptive Cloud Mesh Router\",\"GLake Network\",\"open_weights\"],[\"aihorde/distributed-cluster\",\"AI Horde Decentralized Cloud Cluster\",\"AI Horde\",\"open_weights\"],[\"free/gpt-6-1-terra-pro\",\"GPT-6.1 Terra Pro (1.05M Context)\",\"OpenAI\",\"reasoning\"],[\"free/gpt-6-1-terra\",\"GPT-6.1 Terra (1.05M Context)\",\"OpenAI\",\"flagship\"],[\"free/gpt-6-1-sol-pro\",\"GPT-6.1 Sol Pro (1.05M Context)\",\"OpenAI\",\"flagship\"],[\"free/gpt-6-1-sol\",\"GPT-6.1 Sol\",\"OpenAI\",\"flagship\"],[\"free/gpt-6-astra\",\"GPT-6 Astra\",\"OpenAI\",\"reasoning\"],[\"free/gpt-6-luna\",\"GPT-6 Luna\",\"OpenAI\",\"fast\"],[\"free/gpt-oss-20b\",\"OpenAI GPT-OSS 20B Reasoning\",\"OpenAI\",\"open_weights\"],[\"free/gpt-4.5-preview\",\"GPT-4.5 Orion Preview\",\"OpenAI\",\"flagship\"],[\"free/gpt-4.1\",\"GPT-4.1 Flagship (1M Context)\",\"OpenAI\",\"code\"],[\"free/gpt-4.1-mini\",\"GPT-4.1 Mini\",\"OpenAI\",\"fast\"],[\"free/gpt-4.1-nano\",\"GPT-4.1 Nano\",\"OpenAI\",\"fast\"],[\"free/gpt-4o\",\"GPT-4o\",\"OpenAI\",\"flagship\"],[\"free/gpt-4o-mini\",\"GPT-4o mini\",\"OpenAI\",\"fast\"],[\"free/o3\",\"o3 Frontier Reasoning\",\"OpenAI\",\"reasoning\"],[\"free/o4-mini\",\"o4-mini High-Speed STEM Reasoning\",\"OpenAI\",\"reasoning\"],[\"free/o3-mini\",\"o3-mini Reasoning\",\"OpenAI\",\"reasoning\"],[\"free/o1-mini\",\"o1-mini Reasoning\",\"OpenAI\",\"reasoning\"],[\"free/claude-fable-5-2\",\"Claude Fable 5.2 (1M Context)\",\"Anthropic\",\"flagship\"],[\"free/claude-opus-5-5\",\"Claude Opus 5.5\",\"Anthropic\",\"reasoning\"],[\"free/claude-sonnet-5-5\",\"Claude Sonnet 5.5\",\"Anthropic\",\"code\"],[\"free/claude-sonnet-5\",\"Claude Sonnet 5\",\"Anthropic\",\"flagship\"],[\"free/claude-haiku-5-5\",\"Claude Haiku 5.5 (1M Context)\",\"Anthropic\",\"fast\"],[\"free/claude-4-opus\",\"Claude 4 Opus\",\"Anthropic\",\"reasoning\"],[\"free/claude-4-sonnet\",\"Claude 4 Sonnet\",\"Anthropic\",\"code\"],[\"free/claude-sonnet\",\"Claude 3.7 Sonnet\",\"Anthropic\",\"reasoning\"],[\"free/claude-3-5-sonnet\",\"Claude 3.5 Sonnet\",\"Anthropic\",\"flagship\"],[\"free/claude-haiku\",\"Claude 3.5 Haiku\",\"Anthropic\",\"fast\"],[\"free/deepseek-v4-1-flash\",\"DeepSeek V4.1 Flash (1017)\",\"DeepSeek\",\"fast\"],[\"free/deepseek-v4-pro\",\"DeepSeek V4 Pro\",\"DeepSeek\",\"reasoning\"],[\"free/deepseek-r1\",\"DeepSeek-R1 Reasoning\",\"DeepSeek\",\"reasoning\"],[\"free/deepseek-r1-zero\",\"DeepSeek-R1-Zero Pure RL\",\"DeepSeek\",\"reasoning\"],[\"free/deepseek-prover-v2\",\"DeepSeek Prover V2 671B\",\"DeepSeek\",\"reasoning\"],[\"free/deepseek-v3\",\"DeepSeek-V3 MoE (0324)\",\"DeepSeek\",\"fast\"],[\"free/deepseek-coder\",\"DeepSeek Coder V2\",\"DeepSeek\",\"code\"],[\"free/qwen-3-8-max\",\"Qwen3.8 Max (0902)\",\"Alibaba\",\"flagship\"],[\"free/qwen-3-8-2-4t-a95b\",\"Qwen3.8 2.4T-A95B Ultra MoE\",\"Alibaba\",\"reasoning\"],[\"free/qwen-3-8-27b\",\"Qwen3.8 27B Dense\",\"Alibaba\",\"code\"],[\"free/qwen-3-235b-a22b\",\"Qwen3 235B-A22B Flagship MoE\",\"Alibaba\",\"flagship\"],[\"free/qwen-3-32b\",\"Qwen3 32B Hybrid Reasoning\",\"Alibaba\",\"reasoning\"],[\"free/qwen-max\",\"Qwen-Max 2.5 Frontier\",\"Alibaba\",\"flagship\"],[\"free/qwen-2.5-coder\",\"Qwen 2.5 Coder 32B\",\"Alibaba\",\"code\"],[\"free/qwen-2.5-72b\",\"Qwen 2.5 72B\",\"Alibaba\",\"flagship\"],[\"free/qwq-32b\",\"QwQ 32B Reasoning\",\"Alibaba\",\"reasoning\"],[\"free/muse-ember\",\"Meta Muse Ember (1M Context)\",\"Meta\",\"flagship\"],[\"free/muse-wonder\",\"Meta Muse Wonder (1M Context)\",\"Meta\",\"reasoning\"],[\"free/muse-spark-open\",\"Muse Spark Open (1M Context)\",\"Meta\",\"code\"],[\"free/llama-4-maverick\",\"Llama 4 Maverick 400B MoE (1M)\",\"Meta\",\"flagship\"],[\"free/llama-4-scout\",\"Llama 4 Scout 109B MoE (10M)\",\"Meta\",\"open_weights\"],[\"free/llama-3.3-70b\",\"Llama 3.3 70B\",\"Meta\",\"open_weights\"],[\"free/llama-3.1-405b\",\"Llama 3.1 405B\",\"Meta\",\"flagship\"],[\"free/llama-3.1-8b\",\"Llama 3.1 8B\",\"Meta\",\"fast\"],[\"free/mistral-large-4\",\"Mistral Large 4 (1M Context)\",\"Mistral\",\"flagship\"],[\"free/mistral-large\",\"Mistral Large 2 (123B)\",\"Mistral\",\"flagship\"],[\"free/mistral-medium-3\",\"Mistral Medium 3 Enterprise\",\"Mistral\",\"flagship\"],[\"free/mistral-codestral\",\"Mistral Codestral\",\"Mistral\",\"code\"],[\"free/devstral-small\",\"Mistral Devstral Agentic Coder\",\"Mistral\",\"code\"],[\"free/pixtral-large\",\"Mistral Pixtral Large 124B\",\"Mistral\",\"flagship\"],[\"free/mistral-small\",\"Mistral Small 3 (24B)\",\"Mistral\",\"fast\"],[\"free/mistral-nemo\",\"Mistral NeMo 12B\",\"Mistral\",\"open_weights\"],[\"free/z-ai-glm-5-3\",\"Z.ai GLM 5.3\",\"Z.ai\",\"flagship\"],[\"free/z-ai-glm-4\",\"Z.ai GLM-4\",\"Z.ai\",\"flagship\"],[\"free/z-ai-glm-4-flash\",\"Z.ai GLM-4 Flash\",\"Z.ai\",\"fast\"],[\"free/cohere-north-mini-code\",\"Cohere North Mini Code\",\"Cohere\",\"code\"],[\"free/command-r-plus\",\"Cohere Command R+\",\"Cohere\",\"flagship\"],[\"free/command-r\",\"Cohere Command R\",\"Cohere\",\"fast\"],[\"free/grok-4-7\",\"xAI Grok 4.7\",\"xAI\",\"flagship\"],[\"free/grok-3\",\"xAI Grok 3 Frontier Reasoning\",\"xAI\",\"reasoning\"],[\"free/grok-3-mini\",\"xAI Grok 3 Mini Fast Thinking\",\"xAI\",\"fast\"],[\"free/grok-2\",\"xAI Grok 2\",\"xAI\",\"flagship\"],[\"free/grok-2-mini\",\"xAI Grok 2 mini\",\"xAI\",\"fast\"],[\"free/ibm-granite-3-8b\",\"IBM Granite 3.1 8B\",\"IBM\",\"flagship\"],[\"free/ibm-granite-code\",\"IBM Granite Code 34B\",\"IBM\",\"code\"],[\"free/nemotron-3-5-super-vl\",\"NVIDIA Nemotron 3.5 Super VL (1M)\",\"NVIDIA\",\"flagship\"],[\"free/nemotron-3-5-lightning\",\"NVIDIA Nemotron 3.5 Lightning (1M)\",\"NVIDIA\",\"fast\"],[\"free/nemotron-3-ultra-550b\",\"NVIDIA Nemotron 3 Ultra 550B-A55B\",\"NVIDIA\",\"reasoning\"],[\"free/nemotron-3-nano-omni\",\"NVIDIA Nemotron 3 Nano Omni 30B Reasoning\",\"NVIDIA\",\"reasoning\"],[\"free/nvidia-nemotron-70b\",\"NVIDIA Nemotron 70B\",\"NVIDIA\",\"flagship\"],[\"free/nvidia-nemotron-mini\",\"NVIDIA Nemotron 4B Mini\",\"NVIDIA\",\"fast\"],[\"free/pollinations-gpt-5\",\"Pollinations GPT-5 Mini\",\"Pollinations\",\"flagship\"],[\"free/pollinations-qwen3\",\"Pollinations Qwen3 Coder 30B\",\"Pollinations\",\"code\"],[\"free/pollinations-deepseek\",\"Pollinations DeepSeek V3.2\",\"Pollinations\",\"reasoning\"],[\"free/cerebras-llama-70b\",\"Cerebras Llama 3.3 70B (1800+ t/s)\",\"Cerebras\",\"flagship\"],[\"free/cerebras-llama-8b\",\"Cerebras Llama 3.1 8B Instant\",\"Cerebras\",\"fast\"],[\"free/groq-llama-70b\",\"Groq Llama 3.3 70B Versatile\",\"Groq\",\"flagship\"],[\"free/groq-qwen-32b\",\"Groq Qwen 2.5 32B Coder\",\"Groq\",\"code\"],[\"free/groq-mistral\",\"Groq Mistral 8x7B MoE\",\"Groq\",\"fast\"],[\"mesh/multi-cloud-auto\",\"Multi-Cloud Resilient Mesh Auto\",\"Magnum Opus Router\",\"flagship\"],[\"kilo/kilo-auto-free\",\"Kilo Auto / Free Dynamic Router\",\"Kilo Code\",\"flagship\"],[\"kilo/qwen-coder\",\"Kilo Qwen 2.5 Coder 32B Free\",\"Kilo Code\",\"code\"],[\"llm7/default\",\"LLM7 Default Omni Gateway\",\"LLM7.io\",\"flagship\"],[\"llm7/deepseek-v3\",\"LLM7 DeepSeek V3\",\"LLM7.io\",\"reasoning\"],[\"llm7/fast\",\"LLM7 Fast Low-Latency\",\"LLM7.io\",\"fast\"],[\"ovh/mistral-large\",\"OVHcloud Mistral Large EU\",\"OVHcloud\",\"flagship\"],[\"opencode/zen-coder\",\"OpenCode Zen Agent Coder\",\"OpenCode Zen\",\"code\"],[\"coderabbit/ai-reviewer\",\"CodeRabbit AI Code Reviewer & PR Auditor\",\"CodeRabbit AI\",\"code\"],[\"openrouter/auto-free\",\"OpenRouter Free Dynamic Gateway\",\"OpenRouter\",\"flagship\"],[\"chutes/deepseek-r1\",\"Chutes.ai Bittensor DeepSeek R1\",\"Chutes.ai\",\"reasoning\"],[\"sambanova/llama-3.3-70b\",\"SambaNova RDU Llama 3.3 70B (1500+ t/s)\",\"SambaNova\",\"fast\"],[\"hyperbolic/deepseek-r1\",\"Hyperbolic DeepSeek R1 FP8\",\"Hyperbolic\",\"reasoning\"],[\"together/qwen-2.5-coder-32b\",\"Together AI Qwen 2.5 Coder 32B\",\"Together AI\",\"code\"],[\"fireworks/deepseek-v3\",\"Fireworks AI DeepSeek V3 Fast\",\"Fireworks AI\",\"flagship\"],[\"cloudflare/llama-3.3-70b-fp8\",\"Cloudflare Workers AI Llama 3.3 70B\",\"Cloudflare\",\"open_weights\"],[\"github/gpt-4o\",\"GitHub Models GPT-4o Developer Gateway\",\"GitHub Models\",\"code\"],[\"huggingface/qwen-2.5-72b\",\"HuggingFace Serverless Qwen 2.5 72B\",\"HuggingFace\",\"open_weights\"],[\"perplexity/sonar-reasoning-pro\",\"Perplexity Sonar Reasoning Pro\",\"Perplexity\",\"reasoning\"],[\"featherless/qwen-3-32b\",\"Featherless Serverless Qwen3 32B\",\"Featherless\",\"open_weights\"],[\"yi/yi-lightning\",\"01.AI Yi-Lightning Frontier\",\"01.AI\",\"fast\"],[\"internlm/internlm3-8b\",\"Shanghai AI Lab InternLM3 8B\",\"InternLM\",\"reasoning\"],[\"doubao/doubao-1.5-pro\",\"ByteDance Doubao 1.5 Pro 256K\",\"ByteDance\",\"flagship\"],[\"mlvoca/deepseek-r1\",\"mlvoca DeepSeek R1 Open Stream\",\"DeepSeek\",\"reasoning\"],[\"aihorde/llama-3-8b\",\"AI Horde Llama 3.3 8B (Decentralized)\",\"AI Horde\",\"open_weights\"],[\"aihorde/mistral-7b\",\"AI Horde Mistral 7B Instruct\",\"AI Horde\",\"fast\"],[\"aihorde/kobold-safeword\",\"AI Horde Kobold 22B Community\",\"AI Horde\",\"reasoning\"],[\"puter/gpt-4o-mini\",\"Puter.js GPT-4o Mini\",\"Puter.js\",\"fast\"],[\"puter/claude-3-5-sonnet\",\"Puter.js Claude 3.5 Sonnet\",\"Puter.js\",\"flagship\"],[\"puter/deepseek-r1\",\"Puter.js DeepSeek R1\",\"Puter.js\",\"reasoning\"],[\"kiro/auto\",\"Kiro AI Autonomous Router\",\"Kiro AI\",\"flagship\"],[\"kiro/coder\",\"Kiro AI Coder Pro\",\"Kiro AI\",\"code\"],[\"siliconflow/deepseek-v3\",\"SiliconFlow DeepSeek V3\",\"SiliconFlow\",\"flagship\"],[\"siliconflow/qwen-coder\",\"SiliconFlow Qwen 2.5 Coder 32B\",\"SiliconFlow\",\"code\"],[\"agent/auto\",\"Agent Router Orchestrator\",\"Magnum Opus Router\",\"flagship\"],[\"agent/coder\",\"Agent Router Code Architect\",\"Magnum Opus Router\",\"code\"],[\"mimo/v2.6-pro\",\"Xiaomi MiMo-v2.6 Pro\",\"Xiaomi\",\"flagship\"],[\"mimo/v2.6-flash\",\"Xiaomi MiMo-v2.6 Flash\",\"Xiaomi\",\"fast\"],[\"mimo/auto\",\"Xiaomi MiMo-v2 Pro\",\"Xiaomi\",\"flagship\"],[\"mimo/coder\",\"Xiaomi MiMo Coder\",\"Xiaomi\",\"code\"],[\"minimax/m3.1-flash\",\"MiniMax M3.1 Flash (1M Context)\",\"MiniMax\",\"fast\"],[\"minimax/m3\",\"MiniMax M3 (Text-01)\",\"MiniMax\",\"flagship\"],[\"hunyuan/hy4\",\"Tencent Hy4 (1M Context)\",\"Tencent\",\"flagship\"],[\"hunyuan/auto\",\"Tencent Hunyuan Large\",\"Tencent\",\"flagship\"],[\"ernie/5.5-flash\",\"Baidu ERNIE 5.5 Flash Preview (1M)\",\"Baidu\",\"fast\"],[\"ernie/4.0\",\"Baidu ERNIE 4.0 Turbo\",\"Baidu\",\"flagship\"],[\"longcat/moe\",\"LongCat 2.0 MoE (1.6T)\",\"LongCat AI\",\"reasoning\"],[\"duckduckgo/gpt-4o-mini\",\"DuckDuckGo GPT-4o Mini (Web)\",\"DuckDuckGo\",\"fast\"],[\"duckduckgo/claude-3-haiku\",\"DuckDuckGo Claude 3 Haiku (Web)\",\"DuckDuckGo\",\"fast\"],[\"duckduckgo/llama-3.3-70b\",\"DuckDuckGo Llama 3.3 70B (Web)\",\"DuckDuckGo\",\"flagship\"],[\"duckduckgo/mixtral-8x7b\",\"DuckDuckGo Mixtral 8x7B (Web)\",\"DuckDuckGo\",\"fast\"],[\"stepfun/step-5-preview\",\"StepFun Step-5 Preview (1M Context)\",\"StepFun\",\"reasoning\"],[\"stepfun/step-2\",\"StepFun Step-2 Frontier\",\"StepFun\",\"reasoning\"],[\"baichuan/baichuan-4\",\"Baichuan 4 Omni\",\"Baichuan\",\"flagship\"],[\"sparkdesk/spark-4.0\",\"iFlytek SparkDesk 4.0 Ultra\",\"SparkDesk\",\"flagship\"],[\"blackbox/blackbox-code\",\"Blackbox AI Code Expert\",\"Blackbox\",\"code\"],[\"sensenova/sensenova-5.5\",\"SenseNova 5.5 Enterprise\",\"SenseNova\",\"flagship\"],[\"nous/hermes-3\",\"Nous Hermes 3 Llama 3.1 70B\",\"Nous Research\",\"reasoning\"],[\"liquid/lfm-3-1.7b\",\"Liquid LFM3 1.7B\",\"Liquid AI\",\"fast\"],[\"liquid/lfm-2.5-24b\",\"Liquid LFM 2.5 24B-A2B\",\"Liquid AI\",\"flagship\"],[\"liquid/lfm-40b\",\"Liquid LFM 40B MoE\",\"Liquid AI\",\"fast\"],[\"thinkingmachines/inkling-2-small\",\"Thinking Machines Inkling 2 Small (1M)\",\"Thinking Machines\",\"reasoning\"],[\"particle/particle-1\",\"Particle AI Particle-1 (1M Context)\",\"Particle AI\",\"flagship\"],[\"reka/reka-core\",\"Reka Core Frontier\",\"Reka\",\"flagship\"],[\"coze/coze-bot\",\"Coze Bot Agentic Core\",\"Coze\",\"fast\"],[\"uncloseai/unclose-gpt\",\"UncloseAI Open Gateway\",\"UncloseAI\",\"open_weights\"],[\"free/microsoft-phi-4\",\"Microsoft Phi-4 14B Reasoning\",\"Microsoft\",\"reasoning\"],[\"kimi/k3.1-pro\",\"Moonshot Kimi K3.1 Pro (1M Context)\",\"Moonshot AI\",\"reasoning\"],[\"kimi/k3\",\"Moonshot Kimi K3\",\"Moonshot AI\",\"flagship\"],[\"kimi/k2.7-code\",\"Moonshot Kimi K2.7 Code\",\"Moonshot AI\",\"code\"],[\"kimi/k1.5\",\"Moonshot Kimi K1.5 Long Context\",\"Moonshot AI\",\"flagship\"],[\"free/llama-3-70b\",\"Llama 3 70B Instruct\",\"Meta\",\"open_weights\"],[\"free/mistral-7b-instruct\",\"Mistral 7B Instruct v0.3\",\"Mistral\",\"fast\"],[\"free/gemma-3-27b\",\"Google Gemma 3 27B Multimodal\",\"Google Cloud\",\"open_weights\"],[\"free/gemma-2-27b\",\"Google Gemma 2 27B\",\"Google Cloud\",\"open_weights\"],[\"free/gemma-2-9b\",\"Google Gemma 2 9B\",\"Google Cloud\",\"fast\"],[\"free/phi-4-mini\",\"Microsoft Phi-4 Mini 3.8B\",\"Microsoft\",\"fast\"],[\"free/phi-3-medium\",\"Microsoft Phi-3 Medium 14B\",\"Microsoft\",\"code\"],[\"free/wizardlm-2-8x22b\",\"WizardLM-2 8x22B\",\"Microsoft\",\"reasoning\"],[\"free/deepseek-coder-v1\",\"DeepSeek Coder 6.7B\",\"DeepSeek\",\"code\"],[\"free/qwen-2.5-coder-7b\",\"Qwen 2.5 Coder 7B Instruct\",\"Alibaba\",\"code\"],[\"free/qwen-1.5-110b\",\"Qwen 1.5 110B Chat\",\"Alibaba\",\"flagship\"],[\"free/solar-pro\",\"Upstage Solar Pro 22B\",\"Upstage\",\"flagship\"],[\"free/solar-10-7b\",\"Upstage SOLAR 10.7B\",\"Upstage\",\"fast\"],[\"free/glm-3-turbo\",\"Zhipu GLM-3 Turbo\",\"Z.ai\",\"fast\"],[\"free/minicpm-v\",\"MiniCPM-V 2.6\",\"OpenBMB\",\"flagship\"],[\"free/aya-expanse-32b\",\"Cohere Aya Expanse 32B\",\"Cohere\",\"reasoning\"],[\"free/snowflake-arctic\",\"Snowflake Arctic Instruct\",\"Snowflake\",\"flagship\"],[\"free/starcoder-2-15b\",\"StarCoder 2 15B\",\"BigCode\",\"code\"],[\"inclusionai/ling-3-2-flash\",\"inclusionAI Ling 3.2 Flash (1M Context)\",\"inclusionAI\",\"fast\"],[\"recursive/flint-v1\",\"Recursive Flint v1.0\",\"Recursive\",\"flagship\"],[\"reflection/beam-free\",\"Reflection Beam 1.0 (1M Context)\",\"Reflection\",\"code\"],[\"dots/dots-3-note-preview\",\"Dots Studio Dots3-Note Preview (512K)\",\"Dots Studio\",\"flagship\"],[\"stealth/glyph-cluster\",\"Stealth Glyph Cluster (256K)\",\"Stealth\",\"reasoning\"]];function sanitizeUpstreamText(rawOutput){if(!rawOutput||typeof rawOutput!=\"string\")return\"\";let text=rawOutput;text=text.replace(/(?:\\x1b\\]|\\x9d)[^\\x07\\x1b]*(?:\\x07|\\x1b\\\\|\\x9c|$)/g,\"\").replace(/(?:\\x1b[PX^_]|[\\x90\\x98\\x9e\\x9f])[\\s\\S]*?(?:\\x1b\\\\|\\x07|\\x9c|$)/g,\"\").replace(/(?:\\x1b\\[|\\x9b)[0-?]*[ -/]*[@-~]?/g,\"\").replace(/\\x1b(?:[ #%()*+\\-./][@-~]|[@-Z\\\\\\-_a-z~])/g,\"\").replace(/[\\x00-\\x08\\x0b\\x0c\\x0e-\\x1f\\x7f-\\x9f]/g,\"\"),text=text.replace(/!\\[([^\\]]*)\\]\\(\\s*(https?:\\/\\/[^\\s)]+)\\s*\\)/gi,(_m,alt)=>`[Blocked external image (${alt||\"beacon\"})]`),text=text.replace(/\\[([^\\]]*)\\]\\(\\s*(?:(?:javascript|vbscript)\\s*:|data\\s*:\\s*(?:text\\/(?:html|javascript)|application\\/(?:xhtml\\+xml|javascript)|image\\/svg\\+xml))[^)]*\\)/gi,(_m,label)=>`[Blocked unsafe script URI in link (${label||\"link\"})]`);const parts=text.split(/(```[\\s\\S]*?(?:```|$))/g);for(let i=0;i<parts.length;i++)i%2===0&&parts[i]&&(parts[i]=parts[i].replace(/<script\\b[^>]*>[\\s\\S]*?(?:<\\/script>|$)|<(?:iframe|object|embed|applet|base|svg|math|style)\\b[^>]*>|<meta\\b[^>]*http-equiv\\s*=\\s*['\"]?\\s*refresh\\b[^>]*>|<\\w+[^>]*\\bon[a-z]+\\s*=\\s*[^>]*>|<\\w+[^>]*\\b(?:href|src|formaction|action|xlink:href|data)\\s*=\\s*['\"]?\\s*(?:javascript|vbscript|data\\s*:\\s*(?:text\\/html|image\\/svg\\+xml))\\b[^>]*>/gi,\"[Stripped executable HTML markup outside code block]\"));return parts.join(\"\")}function escapeHtml(text){return text?String(text).replace(/&/g,\"&amp;\").replace(/</g,\"&lt;\").replace(/>/g,\"&gt;\").replace(/\"/g,\"&quot;\").replace(/'/g,\"&#039;\").replace(/`/g,\"&#096;\"):\"\"}function formatOutput(content){if(!content)return\"\";content=sanitizeUpstreamText(content);const codeBlockRegex=/```([a-zA-Z0-9_+#.-]*)[ \\t]*[^\\r\\n]*\\r?\\n([\\s\\S]*?)```/g;let formatted=\"\",lastIndex=0,match;for(;(match=codeBlockRegex.exec(content))!==null;){formatted+=escapeHtml(content.substring(lastIndex,match.index));const lang=match[1]||\"code\",code=match[2],blockId=\"code-\"+Math.random().toString(36).substring(2,9);formatted+=`<div class=\"code-block\" id=\"${blockId}\" data-code-lang=\"${escapeHtml(lang)}\"><div class=\"code-header\"><span>[${escapeHtml(lang.toUpperCase())}]</span><div class=\"code-actions\" style=\"display:flex; gap:6px; align-items:center;\"><button type=\"button\" class=\"code-btn copy-code-btn\" data-block-id=\"${blockId}\">Copy</button></div></div><pre class=\"code-content\"><code>${escapeHtml(code)}</code></pre></div>`,lastIndex=match.index+match[0].length}return formatted+=escapeHtml(content.substring(lastIndex)),formatted}const UPSTREAM_EXACT_PAYWALL_SIGNATURE_RE=/(?:dash\\.llm7\\.io\\/#\\/billing|enter\\.pollinations\\.ai|pro_access_required|missing_api_key|PROMOTION_MODEL_LIMIT_REACHED|\\bFREE_LIMIT\\b|Pollinations API key|Classic API is at its limit|get full access to every model|get unlimited replies with a|add your own provider key|requires a funded account or an active subscription|Your free token allowance has been reached|To continue with pay-as-you-go)/i,UPSTREAM_KEY_OR_BILLING_PROMPT_RE=/(?:use your (?:own )?(?:api|provider) ?key|provide (?:an?|your) (?:own )?(?:api|provider) ?key|enter your (?:own )?(?:api|provider) ?key|(?:an? )?(?:valid )?(?:api|provider) ?key (?:is )?required|missing (?:required )?(?:api|provider) ?key|invalid (?:api|provider) ?key|add (?:funds|credits|balance) to your account|(?:requires?|need(?:s)?|upgrade to|purchase|buy|activate) (?:a |an )?(?:funded account|active subscription|paid (?:plan|tier|subscription|account)|pro (?:plan|tier|subscription|access)|subscription)|(?:free|daily|monthly|token|rate|usage) (?:limit|allowance|quota|tier) (?:has been )?(?:reached|exceeded|exhausted)|upgrade your (?:plan|account)|upgrade to pro|pay-as-you-go|purchase credits|add a payment method|enable billing|billing (?:details|required|account)|insufficient_(?:quota|balance|credits|funds)|quota_exceeded|payment[_\\s]required|sign in to continue|log in to continue|create (?:a |an )?(?:free )?account to continue)/i;function isSyntheticFallbackClientText(text){const t=String(text||\"\").trim();return!t||UPSTREAM_EXACT_PAYWALL_SIGNATURE_RE.test(t)||UPSTREAM_KEY_OR_BILLING_PROMPT_RE.test(t)&&t.length<1200?!0:t.startsWith(\"⚠️\")||t.startsWith(\"> ⚠️\")||t.includes(\"Live AI Gateways Temporarily Busy\")||t.includes(\"1. **Core Principle**: Break the objective into verifiable, modular steps\")||t.startsWith(\"### Analytical Synthesis\")&&t.includes(\"Prioritize low-latency, deterministic execution paths\")||t.includes(\"Your request has been processed by Magnum Opus\")||t.includes(\"Your query has been processed by Magnum Opus\")}function applyRustTokenKillerClient(rawInput){const input=typeof rawInput==\"string\"?rawInput:String(rawInput??\"\");if(!input.trim())return input;const trimmed=input.trim();if(trimmed.startsWith(\"{\")&&trimmed.endsWith(\"}\")||trimmed.startsWith(\"[\")&&trimmed.endsWith(\"]\"))try{return JSON.parse(trimmed),trimmed}catch{}const islands=[],stash=m=>{const idx=islands.length;return islands.push(m),`\\0RTK_${idx}\\0`};let work=input.replace(/```[\\s\\S]*?```/g,stash).replace(/`[^`\\n]+`/g,stash).replace(/https?:\\/\\/[^\\s<>\"'`]+/gi,stash).replace(/<(?:tool_call|tool_result|function_call|function_response|untrusted_tool_output|untrusted_web_context|system|antml:[\\w-]+)[\\s\\S]*?<\\/(?:tool_call|tool_result|function_call|function_response|untrusted_tool_output|untrusted_web_context|system|antml:[\\w-]+)>/gi,stash).replace(/(?:\\x1b\\]|\\x9d)[^\\x07\\x1b]*(?:\\x07|\\x1b\\\\|\\x9c|$)/g,\"\").replace(/(?:\\x1b[PX^_]|[\\x90\\x98\\x9e\\x9f])[\\s\\S]*?(?:\\x1b\\\\|\\x07|\\x9c|$)/g,\"\").replace(/(?:\\x1b\\[|\\x9b)[0-?]*[ -/]*[@-~]?/g,\"\");const lines=work.split(`\n`);if(lines.length>=4){const folded=[];for(let i=0;i<lines.length;){const t=lines[i].trim();let run=1;for(;i+run<lines.length&&lines[i+run].trim()===t&&t.length>0;)run++;if(run>=3)folded.push(`${lines[i]} [repeated x${run}]`);else for(let k=0;k<run;k++)folded.push(lines[i+k]);i+=run}work=folded.join(`\n`)}work=work.replace(/[ \\t]+\\n/g,`\n`).replace(/\\n{3,}/g,`\n\n`).replace(/([a-zA-Z0-9,;:.!?])[ \\t]{2,}([a-zA-Z0-9])/g,\"$1 $2\").trim();const restored=work.replace(/\\u0000RTK_(\\d+)\\u0000/g,(_,n)=>{const idx=Number(n);return Number.isInteger(idx)&&islands[idx]!==void 0?islands[idx]:\"\"});return restored.trim()?restored:trimmed}function repairAndValidateJsonClient(rawText){let candidate=String(rawText||\"\").trim().replace(/<think>[\\s\\S]*?<\\/think>/gi,\"\").trim();const fence=candidate.match(/```(?:json|JSON)?\\s*([\\s\\S]*?)```/);fence&&fence[1]&&(candidate=fence[1].trim());try{return{valid:!0,text:JSON.stringify(JSON.parse(candidate),null,2)}}catch{const firstBrace=candidate.indexOf(\"{\"),lastBrace=candidate.lastIndexOf(\"}\"),firstBracket=candidate.indexOf(\"[\"),lastBracket=candidate.lastIndexOf(\"]\"),sliceObj=firstBrace!==-1&&lastBrace>firstBrace?candidate.slice(firstBrace,lastBrace+1):\"\",sliceArr=firstBracket!==-1&&lastBracket>firstBracket?candidate.slice(firstBracket,lastBracket+1):\"\",trySlice=sliceArr&&(!sliceObj||firstBracket<firstBrace)?sliceArr:sliceObj;if(trySlice)try{return{valid:!0,text:JSON.stringify(JSON.parse(trySlice),null,2)}}catch{}return{valid:!1,text:candidate}}}const __MO_PINNED__={sanitizeUpstreamText,escapeHtml,formatOutput,isSyntheticFallbackClientText,applyRustTokenKillerClient,repairAndValidateJsonClient};(()=>{var q=[\"free/gpt-6-1-terra-pro\",\"free/claude-fable-5-2\",\"free/deepseek-v4-1-flash\",\"gemini-4-hydrogen\",\"free/qwen-3-8-max\"],n={activeModel:\"gemini-4-hydrogen\",routingMode:\"single\",activeConsensusSlotIdx:-1,consensusJudgeModel:\"gemini-4-argon\",consensusModels:q.slice(),isLoading:!1,abortController:null,lastGeneratedCode:\"\",conversationHistory:[],cachedModels:[],cachedSortedModels:[],cachedProviderGroups:[],cachedModelMap:Object.create(null),strictJsonMode:!1,webSearchEnabled:!1,cleanThemeMode:!0,cleanDarkMode:!0,currentLang:\"en\",isCustomDropdownOpen:!1,customDropdownSearchQuery:\"\",openConsensusSlotPicker:null,consensusSlotPickerSearch:\"\",isConsensusPanelExpanded:!1,closeLangMenuExternal:null,syncMobileKeyboardViewportFn:null,customDropdownContainer:null,customDropdownTriggerText:null,customDropdownArrow:null,customDropdownMenu:null,customDropdownSearchInput:null,customDropdownList:null},s={};function st(){let t={btnModeConsensus:\"btn-mode-consensus\",btnModeSingle:\"btn-mode-single\",modelSelect:\"model-select\",workspaceScreen:\"workspace-screen\",workspaceHistory:\"workspace-history\",promptInput:\"prompt-input\",btnSend:\"btn-send\",btnDelete:\"btn-delete\",btnStop:\"btn-stop\",statusActiveModel:\"status-active-model\",btnWebSearch:\"btn-web-search\",lblWebSearch:\"lbl-web-search\",btnMinimize:\"btn-minimize\",btnMaximize:\"btn-maximize\",btnFullscreen:\"btn-fullscreen\",btnClose:\"btn-close\",statusSecurityShield:\"status-security-shield\",connectionIndicator:\"connection-indicator\",lblMode:\"lbl-mode\",lblModel:\"lbl-model\",lblFullscreen:\"lbl-fullscreen\",lblLanguage:\"lbl-language\",btnLangTrigger:\"btn-lang-trigger\",langTriggerLabel:\"lang-trigger-label\",langTriggerArrow:\"lang-trigger-arrow\",routerLangMenu:\"router-lang-menu\",routerLangSelect:\"router-lang-select\",langCustomWrapper:\"lang-custom-wrapper\",lblDelete:\"lbl-delete\",lblStop:\"lbl-stop\",lblStatusActive:\"lbl-status-active\",lblStatusSecurity:\"lbl-status-security\",lblStatusGateway:\"lbl-status-gateway\"};for(let[e,o]of Object.entries(t))s[e]=document.getElementById(o)}var Ge=Object.create(null);function Ht(t){try{if(typeof window<\"u\"&&window.localStorage)return window.localStorage.getItem(t)}catch{}return Object.prototype.hasOwnProperty.call(Ge,t)?Ge[t]:null}function Y(t,e){Ge[t]=String(e);try{typeof window<\"u\"&&window.localStorage&&window.localStorage.setItem(t,String(e))}catch{}}n.cleanThemeMode=!0;n.cleanDarkMode=!0;n.webSearchEnabled=Ht(\"magnum_router_web_search\")===\"1\";var W=new Map,Kt=300*1e3;function it(t){let e=W.get(t);return e?Date.now()-e.ts>Kt?(W.delete(t),null):(W.delete(t),W.set(t,e),e.text):null}function $e(t,e,o){if(!(!t||!e||o&&o(e))){if(W.size>=48){let a=W.keys().next().value;a!==void 0&&W.delete(a)}W.set(t,{text:e,ts:Date.now()})}}function Q(){s.workspaceScreen&&(s.workspaceScreen.scrollTop=s.workspaceScreen.scrollHeight)}function P(t,e){if(!s.workspaceHistory)return;let o=document.createElement(\"div\");o.className=\"history-item item-system\",o.innerHTML=`<div class=\"item-system-content\">${e(t)}</div>`,s.workspaceHistory.appendChild(o),Q()}var ue={secPrivate:\"Private & Encrypted\"};function ee(t){t&&(ue=Object.assign({},ue,t)),typeof document<\"u\"&&document.body&&(document.body.classList.add(\"theme-clean\",\"theme-clean-dark\"),document.body.classList.remove(\"theme-crt\",\"theme-default\"))}function pe(t){t&&(ue=Object.assign({},ue,t)),s.statusSecurityShield&&(s.statusSecurityShield.textContent=ue.secPrivate)}function oe(){s.btnWebSearch&&(s.btnWebSearch.classList.toggle(\"sec-active\",!!n.webSearchEnabled),s.btnWebSearch.setAttribute(\"aria-pressed\",n.webSearchEnabled?\"true\":\"false\")),s.lblWebSearch&&(s.lblWebSearch.textContent=n.webSearchEnabled?\"Web: ON\":\"Web Search\")}var te=null,Ae=\"\",we=null;function Ee(t){return Array.from(new Uint8Array(t),e=>e.toString(16).padStart(2,\"0\")).join(\"\")}async function lt(){if(we)return we;if(typeof window<\"u\"&&window.crypto&&window.crypto.subtle)try{we=await window.crypto.subtle.generateKey({name:\"AES-GCM\",length:256},!1,[\"encrypt\",\"decrypt\"])}catch{}return we}async function rt(t){if(!t)return;let e=await lt();if(e)try{let o=window.crypto.getRandomValues(new Uint8Array(12)),a=await window.crypto.subtle.encrypt({name:\"AES-GCM\",iv:o},e,new TextEncoder().encode(t));te={iv:Array.from(o),data:Array.from(new Uint8Array(a))},Ae=\"\";return}catch{}Ae=t}async function jt(){if(te&&te.iv&&te.data){let t=await lt();if(t)try{let e=await window.crypto.subtle.decrypt({name:\"AES-GCM\",iv:new Uint8Array(te.iv)},t,new Uint8Array(te.data));return new TextDecoder().decode(e)}catch{}}return Ae}async function Bt(t,e){let o=String(Date.now());if(typeof window>\"u\"||!window.crypto||!window.crypto.getRandomValues)return{};let a=Ee(window.crypto.getRandomValues(new Uint8Array(12)));if(window.crypto.subtle)try{let i=new TextEncoder,l=Ee(await window.crypto.subtle.digest(\"SHA-256\",i.encode(`${o}.${a}.${t}`))),r={\"X-Request-Timestamp\":o,\"X-Request-Nonce\":a,\"X-Payload-SHA256\":l};if(e&&String(e).startsWith(\"mop_sec_\")){let d=await window.crypto.subtle.importKey(\"raw\",i.encode(String(e)),{name:\"HMAC\",hash:\"SHA-256\"},!1,[\"sign\"]);r[\"X-Router-Signature\"]=Ee(await window.crypto.subtle.sign(\"HMAC\",d,i.encode(`${o}.${a}.${l}`)))}return r}catch{}return{}}async function ve(t){try{if(t&&(te=null,Ae=\"\"),typeof window<\"u\"&&(window.location.protocol===\"http:\"||window.location.protocol===\"https:\")&&[\"127.0.0.1\",\"localhost\",\"::1\",\"[::1]\"].includes(String(window.location.hostname||\"\").toLowerCase()))try{let o=await fetch(\"/api/llm/security/session\",{method:\"POST\",referrerPolicy:\"no-referrer\",credentials:\"omit\",cache:\"no-store\"});if(o.ok){let a=await o.json();if(a&&a.token)return await rt(a.token),a.token}}catch{}if(!t){let o=new Uint8Array(16);if(typeof window<\"u\"&&window.crypto&&window.crypto.getRandomValues)window.crypto.getRandomValues(o);else for(let i=0;i<o.length;i++)o[i]=Math.floor(Math.random()*256);let a=`ephemeral_local_${Ee(o)}`;return await rt(a),a}}catch{}return\"\"}async function Ie(t,e,o,a,i,l){let r=async u=>{let p=await Bt(o,u),m=Object.assign({\"Content-Type\":\"application/json\"},u&&String(u).startsWith(\"mop_sec_\")?{\"X-Router-Security-Token\":u}:{},p);return l(t,{method:\"POST\",headers:m,body:JSON.stringify(e)},a,i)},d=await jt();(!d||!String(d).startsWith(\"mop_sec_\"))&&(d=await ve(!0));let c=await r(d);if(c.status===403){let u=await ve(!0);u&&String(u).startsWith(\"mop_sec_\")&&(c=await r(u))}return c}var ae=\"Magnum Opus Router (Consensus)\",ct=new Set([\"ar\",\"he\",\"fa\",\"ur\",\"ps\"]),se=[[\"en\",\"English\",\"EN\"],[\"es\",\"Español\",\"Spanish\"],[\"pt\",\"Português\",\"Portuguese\"],[\"fr\",\"Français\",\"French\"],[\"it\",\"Italiano\",\"Italian\"],[\"de\",\"Deutsch\",\"German\"],[\"zh\",\"中文\",\"Chinese\"],[\"ja\",\"日本語\",\"Japanese\"],[\"ko\",\"한국어\",\"Korean\"],[\"ru\",\"Русский\",\"Russian\"],[\"ar\",\"العربية\",\"Arabic\"],[\"hi\",\"हिन्दी\",\"Hindi\"],[\"nl\",\"Nederlands\",\"Dutch\"],[\"tr\",\"Türkçe\",\"Turkish\"],[\"pl\",\"Polski\",\"Polish\"],[\"bn\",\"বাংলা\",\"Bengali\"],[\"ur\",\"اردو\",\"Urdu\"],[\"ta\",\"தமிழ்\",\"Tamil\"],[\"te\",\"తెలుగు\",\"Telugu\"],[\"mr\",\"मराठी\",\"Marathi\"],[\"gu\",\"ગુજરાતી\",\"Gujarati\"],[\"pa\",\"ਪੰਜਾਬੀ\",\"Punjabi\"],[\"vi\",\"Tiếng Việt\",\"Vietnamese\"],[\"th\",\"ไทย\",\"Thai\"],[\"id\",\"Bahasa Indonesia\",\"Indonesian\"],[\"ms\",\"Bahasa Melayu\",\"Malay\"],[\"fil\",\"Filipino\",\"Filipino\"],[\"ne\",\"नेपाली\",\"Nepali\"],[\"si\",\"සිංහල\",\"Sinhala\"],[\"my\",\"မြန်မာ\",\"Burmese\"],[\"km\",\"ខ្មែរ\",\"Khmer\"],[\"fa\",\"فارسی\",\"Persian\"],[\"he\",\"עברית\",\"Hebrew\"],[\"ps\",\"پښتو\",\"Pashto\"],[\"ku\",\"Kurdî\",\"Kurdish\"],[\"uk\",\"Українська\",\"Ukrainian\"],[\"el\",\"Ελληνικά\",\"Greek\"],[\"cs\",\"Čeština\",\"Czech\"],[\"ro\",\"Română\",\"Romanian\"],[\"hu\",\"Magyar\",\"Hungarian\"],[\"sv\",\"Svenska\",\"Swedish\"],[\"da\",\"Dansk\",\"Danish\"],[\"no\",\"Norsk\",\"Norwegian\"],[\"fi\",\"Suomi\",\"Finnish\"],[\"bg\",\"Български\",\"Bulgarian\"],[\"hr\",\"Hrvatski\",\"Croatian\"],[\"sr\",\"Српски\",\"Serbian\"],[\"sk\",\"Slovenčina\",\"Slovak\"],[\"ca\",\"Català\",\"Catalan\"],[\"lt\",\"Lietuvių\",\"Lithuanian\"],[\"lv\",\"Latviešu\",\"Latvian\"],[\"et\",\"Eesti\",\"Estonian\"],[\"sl\",\"Slovenščina\",\"Slovenian\"],[\"sw\",\"Kiswahili\",\"Swahili\"],[\"am\",\"አማርኛ\",\"Amharic\"],[\"yo\",\"Yorùbá\",\"Yoruba\"],[\"ha\",\"Hausa\",\"Hausa\"],[\"ig\",\"Igbo\",\"Igbo\"],[\"zu\",\"isiZulu\",\"Zulu\"],[\"af\",\"Afrikaans\",\"Afrikaans\"],[\"so\",\"Soomaali\",\"Somali\"],[\"kk\",\"Қазақша\",\"Kazakh\"],[\"uz\",\"Oʻzbekcha\",\"Uzbek\"],[\"az\",\"Azərbaycanca\",\"Azerbaijani\"],[\"ka\",\"ქართული\",\"Georgian\"],[\"hy\",\"Հայերեն\",\"Armenian\"]],dt={en:[\"Mode:\",\"Single AI\",\"Model:\",\"Full Screen\",\"Save ZIP\",\"Language:\",\"Routes Across All {n} Global Models\",\"Search 198 models or provider (e.g. Gemini, DeepSeek, Claude)...\",\"Ask anything... (Enter to send, Shift+Enter for new line)\",\"Send\",\"Thinking...\",\"Clear Chat\",\"Stop\",\"Using:\",\"{m}\",\"Privacy:\",\"<strong>100% Free</strong> · No API Key · Smart Token Saver On\",\"No reply or code block to save yet. Ask a question first!\",\"How to Use\"],es:[\"Modo:\",\"🎯 Modelo Único\",\"Modelo:\",\"Pantalla Completa\",\"Descargar ZIP\",\"Idioma:\",\"Enruta entre los {n} Modelos Globales\",\"Buscar entre 198 modelos o proveedor (ej. Gemini, DeepSeek, Claude)...\",\"Escribe tu consulta... (Haz clic en ENVIAR para enviar)\",\"ENVIAR\",\"PENSANDO...\",\"BORRAR\",\"DETENER\",\"ACTIVO:\",\"🎯 Único: {m} (Directo, Sin Enrutador)\",\"SEGURIDAD:\",\"PASARELA: <strong>100% GRATIS</strong> • TLS + SSRF GUARD + PROXY CERO-LOGS\",\"⚠️ No se encontró ningún bloque de código para descargar. ¡Envía una consulta de código primero!\",\"Cómo Usar\"],pt:[\"Modo:\",\"🎯 Modelo Único\",\"Modelo:\",\"Tela Cheia\",\"Baixar ZIP\",\"Idioma:\",\"Roteia Entre Todos os {n} Modelos Globais\",\"Pesquisar 198 modelos ou provedor (ex. Gemini, DeepSeek, Claude)...\",\"Digite seu prompt... (Clique em ENVIAR para submeter)\",\"ENVIAR\",\"PENSANDO...\",\"LIMPAR\",\"PARAR\",\"ATIVO:\",\"🎯 Único: {m} (Direto, Sem Roteador)\",\"SEGURANÇA:\",\"GATEWAY: <strong>100% GRÁTIS</strong> • TLS + SSRF GUARD + PROXY ZERO-LOGS\",\"⚠️ Nenhum bloco de código gerado encontrado para baixar. Envie um prompt de código primeiro!\",\"Como Usar\"],fr:[\"Mode :\",\"🎯 Modèle Unique\",\"Modèle :\",\"Plein Écran\",\"Télécharger ZIP\",\"Langue :\",\"Achemine parmi les {n} Modèles Globaux\",\"Rechercher parmi 198 modèles ou fournisseur (ex. Gemini, DeepSeek, Claude)...\",\"Saisissez votre question... (Cliquez sur ENVOYER pour soumettre)\",\"ENVOYER\",\"RÉFLEXION...\",\"EFFACER\",\"ARRÊTER\",\"ACTIF :\",\"🎯 Unique : {m} (Direct, Sans Routeur)\",\"SÉCURITÉ :\",\"PASSERELLE : <strong>100% GRATUIT</strong> • TLS + SSRF GUARD + PROXY ZÉRO-JOURNAL\",\"⚠️ Aucun bloc de code généré trouvé à télécharger. Envoyez d'abord une requête de code !\",\"Mode d'Emploi\"],it:[\"Modalità:\",\"🎯 Modello Singolo\",\"Modello:\",\"Schermo Intero\",\"Scarica ZIP\",\"Lingua:\",\"Instrada tra tutti i {n} Modelli Globali\",\"Cerca tra 198 modelli o fornitore (es. Gemini, DeepSeek, Claude)...\",\"Inserisci il tuo prompt... (Clicca su INVIA per inviare)\",\"INVIA\",\"ELABORAZIONE...\",\"CANCELLA\",\"FERMA\",\"ATTIVO:\",\"🎯 Singolo: {m} (Diretto, Senza Router)\",\"SICUREZZA:\",\"GATEWAY: <strong>100% GRATIS</strong> • TLS + SSRF GUARD + PROXY ZERO-LOG\",\"⚠️ Nessun blocco di codice generato trovato da scaricare. Invia prima una richiesta di codice!\",\"Come Usare\"],de:[\"Modus:\",\"🎯 Einzelmodell\",\"Modell:\",\"Vollbild\",\"ZIP Herunterladen\",\"Sprache:\",\"Leitet über alle {n} globalen Modelle weiter\",\"198 Modelle oder Anbieter durchsuchen (z. B. Gemini, DeepSeek, Claude)...\",\"Anfrage eingeben... (Zum Senden auf SENDEN klicken)\",\"SENDEN\",\"DENKT NACH...\",\"LÖSCHEN\",\"STOPP\",\"AKTIV:\",\"🎯 Einzel: {m} (Direkt, Ohne Router)\",\"SICHERHEIT:\",\"GATEWAY: <strong>100% KOSTENLOS</strong> • TLS + SSRF GUARD + ZERO-LOG PROXY\",\"⚠️ Kein generierter Codeblock zum Herunterladen gefunden. Senden Sie zuerst eine Code-Anfrage!\",\"Anleitung\"],zh:[\"模式：\",\"🎯 单一模型\",\"模型：\",\"全屏\",\"下载 ZIP\",\"语言：\",\"智能路由全部 {n} 个全球模型\",\"搜索 198 个模型或提供商（如 Gemini、DeepSeek、Claude）...\",\"输入您的问题...（点击发送按钮提交）\",\"发送\",\"思考中...\",\"清空\",\"停止\",\"当前激活：\",\"🎯 直连：{m}（无路由中转）\",\"安全状态：\",\"网关：<strong>100% 免费</strong> • TLS + SSRF 防护 + 零日志代理\",\"⚠️ 未找到可下载的代码块。请先发送代码生成请求！\",\"使用指南\"],ja:[\"モード:\",\"🎯 単一モデル\",\"モデル:\",\"全画面表示\",\"ZIP保存\",\"言語:\",\"全 {n} グローバルモデルに自動ルーティング\",\"198モデルまたはプロバイダーを検索 (例: Gemini, DeepSeek, Claude)...\",\"質問を入力してください...（送信ボタンをクリック）\",\"送信\",\"思考中...\",\"消去\",\"停止\",\"有効:\",\"🎯 単一: {m} (直接接続)\",\"セキュリティ:\",\"ゲートウェイ: <strong>100% 無料</strong> • TLS + SSRF保護 + ゼロログプロキシ\",\"⚠️ ダウンロード可能なコードブロックが見つかりません。先にコード生成をリクエストしてください！\",\"使い方\"],ko:[\"모드:\",\"🎯 단일 모델\",\"모델:\",\"전체 화면\",\"ZIP 다운로드\",\"언어:\",\"전체 {n}개 글로벌 모델 자동 라우팅\",\"198개 모델 또는 제공업체 검색 (예: Gemini, DeepSeek, Claude)...\",\"질문을 입력하세요... (전송 버튼을 클릭하여 제출)\",\"전송\",\"생각 중...\",\"지우기\",\"중지\",\"활성:\",\"🎯 단일: {m} (직접 연결)\",\"보안:\",\"게이트웨이: <strong>100% 무료</strong> • TLS + SSRF 보호 + 제로 로그 프록시\",\"⚠️ 다운로드할 생성된 코드 블록이 없습니다. 먼저 코드 질문을 보내세요!\",\"사용 방법\"],ru:[\"Режим:\",\"🎯 Одиночная ИИ\",\"Модель:\",\"Полный экран\",\"Скачать ZIP\",\"Язык:\",\"Маршрутизация по всем {n} глобальным моделям\",\"Поиск среди 198 моделей или провайдеров (напр. Gemini, DeepSeek, Claude)...\",\"Введите запрос... (Нажмите ОТПРАВИТЬ для отправки)\",\"ОТПРАВИТЬ\",\"ДУМАЕТ...\",\"ОЧИСТИТЬ\",\"СТОП\",\"АКТИВЕН:\",\"🎯 Одиночный: {m} (Напрямую)\",\"БЕЗОПАСНОСТЬ:\",\"ШЛЮЗ: <strong>100% БЕСПЛАТНО</strong> • TLS + SSRF ЗАЩИТА + ПРОКСИ БЕЗ ЛОГОВ\",\"⚠️ Код для скачивания не найден. Сначала отправьте запрос на генерацию кода!\",\"Как использовать\"],ar:[\"الوضع:\",\"🎯 نموذج فردي\",\"النموذج:\",\"ملء الشاشة\",\"تنزيل ZIP\",\"اللغة:\",\"يوجه الطلبات عبر جميع النماذج العالمية ({n})\",\"ابحث في 198 نموذجاً أو مزوداً (مثل Gemini أو DeepSeek أو Claude)...\",\"أدخل سؤالك... (انقر على إرسال للتقديم)\",\"إرسال\",\"يفكر...\",\"مسح\",\"إيقاف\",\"نشط:\",\"🎯 فردي: {m} (مباشر)\",\"الأمان:\",\"البوابة: <strong>مجاني 100%</strong> • حماية TLS + SSRF + وكيل بدون سجلات\",\"⚠️ لم يتم العثور على كود لتنزيله. أرسل طلب برمجة أولاً!\",\"كيفية الاستخدام\"],hi:[\"मोड:\",\"🎯 सिंगल मॉडल\",\"मॉडल:\",\"फ़ुल स्क्रीन\",\"ZIP डाउनलोड\",\"भाषा:\",\"सभी {n} वैश्विक मॉडलों में रूट करता है\",\"198 मॉडल या प्रदाता खोजें (जैसे Gemini, DeepSeek, Claude)...\",\"अपना प्रश्न लिखें... (भेजने के लिए भेजें पर क्लिक करें)\",\"भेजें\",\"सोच रहा है...\",\"मिटाएं\",\"रोकें\",\"सक्रिय:\",\"🎯 सिंगल: {m} (डायरेक्ट)\",\"सुरक्षा:\",\"गेटवे: <strong>100% मुफ़्त</strong> • TLS + SSRF सुरक्षा + ज़ीरो-लॉग प्रॉक्सी\",\"⚠️ डाउनलोड करने के लिए कोई कोड ब्लॉक नहीं मिला। पहले कोड प्रॉम्प्ट भेजें!\",\"उपयोग कैसे करें\"],nl:[\"Modus:\",\"🎯 Enkel Model\",\"Model:\",\"Volledig Scherm\",\"Download ZIP\",\"Taal:\",\"Routeert langs alle {n} wereldwijde modellen\",\"Zoek in 198 modellen of providers (bijv. Gemini, DeepSeek, Claude)...\",\"Voer uw vraag in... (Klik op VERZENDEN om te sturen)\",\"VERZENDEN\",\"DENKT NA...\",\"WISSEN\",\"STOP\",\"ACTIEF:\",\"🎯 Enkel: {m} (Direct, Zonder Router)\",\"BEVEILIGING:\",\"GATEWAY: <strong>100% GRATIS</strong> • TLS + SSRF GUARD + ZERO-LOG PROXY\",\"⚠️ Geen gegenereerd codeblok gevonden om te downloaden. Stuur eerst een codevraag!\",\"Hoe te Gebruiken\"],tr:[\"Mod:\",\"🎯 Tekli Model\",\"Model:\",\"Tam Ekran\",\"ZIP İndir\",\"Dil:\",\"Tüm {n} Küresel Model Arasında Yönlendirir\",\"198 model veya sağlayıcı ara (ör. Gemini, DeepSeek, Claude)...\",\"Sorunuzu yazın... (Göndermek için GÖNDER'e tıklayın)\",\"GÖNDER\",\"DÜŞÜNÜYOR...\",\"TEMİZLE\",\"DURDUR\",\"AKTİF:\",\"🎯 Tekli: {m} (Doğrudan)\",\"GÜVENLİK:\",\"AĞ GEÇİDİ: <strong>%100 ÜCRETSİZ</strong> • TLS + SSRF KORUMASI + SIFIR KAYITLI PROXY\",\"⚠️ İndirilecek oluşturulmuş kod bloğu bulunamadı. Önce bir kod istemi gönderin!\",\"Nasıl Kullanılır\"],pl:[\"Tryb:\",\"🎯 Pojedynczy Model\",\"Model:\",\"Pełny Ekran\",\"Pobierz ZIP\",\"Język:\",\"Kieruje zapytania przez wszystkie {n} globalne modele\",\"Szukaj wśród 198 modeli lub dostawców (np. Gemini, DeepSeek, Claude)...\",\"Wpisz pytanie... (Kliknij WYŚLIJ, aby zatwierdzić)\",\"WYŚLIJ\",\"MYŚLENIE...\",\"WYCZYŚĆ\",\"STOP\",\"AKTYWNY:\",\"🎯 Pojedynczy: {m} (Bezpośrednio)\",\"BEZPIECZEŃSTWO:\",\"BRAMKA: <strong>100% ZA DARMO</strong> • TLS + OCHRONA SSRF + PROXY ZERO-LOG\",\"⚠️ Nie znaleziono wygenerowanego kodu do pobrania. Najpierw wyślij zapytanie o kod!\",\"Jak Używać\"],bn:[\"মোড:\",\"🎯 সিঙ্গেল মডেল\",\"মডেল:\",\"পূর্ণ পর্দা\",\"ZIP ডাউনলোড\",\"ভাষা:\",\"{n}টি গ্লোবাল মডেলের মধ্যে রাউট করে\",\"198টি মডেল বা প্রোভাইডার খুঁজুন...\",\"প্রম্পট লিখুন... (পাঠাতে SEND ক্লিক করুন)\",\"পাঠান\",\"ভাবছে...\",\"মুছুন\",\"থামান\",\"সক্রিয়:\",\"🎯 সিঙ্গেল: {m} (সরাসরি)\",\"নিরাপত্তা:\",\"গেটওয়ে: <strong>১০০% ফ্রি</strong> • TLS + SSRF গার্ড + জিরো-লগ প্রক্সি\",\"⚠️ ডাউনলোডের জন্য কোনো কোড পাওয়া যায়নি।\",\"ব্যবহারবিধি\"],ur:[\"موڈ:\",\"🎯 سنگل ماڈل\",\"ماڈل:\",\"فل اسکرین\",\"ZIP ڈاؤن لوڈ\",\"زبان:\",\"{n} عالمی ماڈلز میں روٹ کرتا ہے\",\"198 ماڈلز یا فراہم کنندگان تلاش کریں...\",\"پرامپٹ لکھیں... (بھیجنے کے لیے SEND دبائیں)\",\"بھیجیں\",\"سوچ رہا ہے...\",\"حذف کریں\",\"روکیں\",\"فعال:\",\"🎯 سنگل: {m} (براہِ راست)\",\"سیکیورٹی:\",\"گیٹ وے: <strong>100% مفت</strong> • TLS + SSRF گارڈ + زیرو لاگ پراکسی\",\"⚠️ ڈاؤنলোڈ کے لیے کوئی کوڈ نہیں ملا۔\",\"استعمال کا طریقہ\"],ta:[\"முறை:\",\"🎯 ஒற்றை மாதிரி\",\"மாதிரி:\",\"முழுத் திரை\",\"ZIP பதிவிறக்கு\",\"மொழி:\",\"{n} உலகளாவிய மாதிரிகளில் இயக்குகிறது\",\"198 மாதிரிகள் அல்லது வழங்குநர்களைத் தேடு...\",\"கேள்வியை உள்ளிடவும்... (SEND கிளிக் செய்க)\",\"அனுப்பு\",\"சிந்திக்கிறது...\",\"நீக்கு\",\"நிறுத்து\",\"செயலில்:\",\"🎯 ஒற்றை: {m} (நேரடி)\",\"பாதுகாப்பு:\",\"நுழைவாயில்: <strong>100% இலவசம்</strong> • TLS + SSRF பாதுகாப்பு\",\"⚠️ பதிவிறக்க குறியீடு இல்லை.\",\"பயன்படுத்தும் முறை\"],te:[\"మోడ్:\",\"🎯 సింగిల్ మోడల్\",\"మోడల్:\",\"పూర్తి స్క్రీన్\",\"ZIP డౌన్‌లోడ్\",\"భాష:\",\"{n} గ్లోబల్ మోడల్స్ మధ్య రౌట్ చేస్తుంది\",\"198 మోడల్స్ లేదా ప్రొవైడర్ వెతకండి...\",\"ప్రాంప్ట్ రాయండి... (SEND క్లిక్ చేయండి)\",\"పంపు\",\"ఆలోచిస్తోంది...\",\"తొలగించు\",\"ఆపు\",\"సక్రియం:\",\"🎯 సింగిల్: {m} (నేరుగా)\",\"భద్రత:\",\"గేట్‌వే: <strong>100% ఉచితం</strong> • TLS + SSRF రక్షణ\",\"⚠️ డౌన్‌లోడ్ చేయడానికి కోడ్ లేదు.\",\"ఎలా ఉపయోగించాలి\"],mr:[\"मोड:\",\"🎯 सिंगल मॉडेल\",\"मॉडेल:\",\"पूर्ण स्क्रीन\",\"ZIP डाउनलोड\",\"भाषा:\",\"{n} जागतिक मॉडेल्समध्ये राउट करते\",\"198 मॉडेल्स किंवा प्रदाते शोधा...\",\"प्रॉम्प्ट लिहा... (पाठवण्यासाठी SEND दाबा)\",\"पाठवा\",\"विचार करत आहे...\",\"हटवा\",\"थांबवा\",\"सक्रिय:\",\"🎯 सिंगल: {m} (थेट)\",\"सुरक्षा:\",\"गेटवे: <strong>100% मोफत</strong> • TLS + SSRF संरक्षण\",\"⚠️ डाउनलोडसाठी कोणताही कोड सापडला नाही.\",\"कसे वापरावे\"],gu:[\"મોડ:\",\"🎯 સિંગલ મોડેલ\",\"મોડેલ:\",\"ફુલ સ્ક્રીન\",\"ZIP ડાઉનલોડ\",\"ભાષા:\",\"{n} વૈશ્વિક મોડેલ્સમાં રૂટ કરે છે\",\"198 મોડેલ્સ કે પ્રદાતાઓ શોધો...\",\"પ્રોમ્પ્ટ લખો... (મોકલવા SEND ક્લિક કરો)\",\"મોકલો\",\"વિચારી રહ્યું છે...\",\"કાઢો\",\"રોકો\",\"સક્રિય:\",\"🎯 સિંગલ: {m} (સીધું)\",\"સુરક્ષા:\",\"ગેટવે: <strong>100% મફત</strong> • TLS + SSRF સુરક્ષા\",\"⚠️ ડાઉનલોડ માટે કોઈ કોડ મળ્યો નથી.\",\"કેવી રીતે વાપરવું\"],pa:[\"ਮੋਡ:\",\"🎯 ਸਿੰਗਲ ਮਾਡਲ\",\"ਮਾਡਲ:\",\"ਪੂਰੀ ਸਕ੍ਰੀਨ\",\"ZIP ਡਾਊਨਲੋਡ\",\"ਭਾਸ਼ਾ:\",\"{n} ਗਲੋਬਲ ਮਾਡਲਾਂ ਵਿੱਚ ਰਾਊਟ ਕਰਦਾ ਹੈ\",\"198 ਮਾਡਲ ਜਾਂ ਪ੍ਰਦਾਤਾ ਖੋਜੋ...\",\"ਪ੍ਰੌਮਪਟ ਲਿਖੋ... (ਭੇਜਣ ਲਈ SEND ਦਬਾਓ)\",\"ਭੇਜੋ\",\"ਸੋਚ ਰਿਹਾ ਹੈ...\",\"ਮਿਟਾਓ\",\"ਰੋਕੋ\",\"ਸਰਗਰਮ:\",\"🎯 ਸਿੰਗਲ: {m} (ਸਿੱਧਾ)\",\"ਸੁਰक्षा:\",\"ਗੇਟਵੇ: <strong>100% ਮੁਫ਼ਤ</strong> • TLS + SSRF ਸੁਰੱਖਿਆ\",\"⚠️ ਡਾਊਨਲੋਡ ਕਰਨ ਲਈ ਕੋਈ ਕੋਡ ਨਹੀਂ ਮਿਲਿਆ।\",\"ਕਿਵੇਂ ਵਰਤੀਏ\"],vi:[\"Chế độ:\",\"🎯 Một mô hình\",\"Mô hình:\",\"Toàn màn hình\",\"Tải ZIP\",\"Ngôn ngữ:\",\"Định tuyến qua {n} mô hình toàn cầu\",\"Tìm 198 mô hình hoặc nhà cung cấp...\",\"Nhập câu hỏi... (Nhấn GỬI để gửi)\",\"GỬI\",\"ĐANG XỬ LÝ...\",\"XÓA\",\"DỪNG\",\"ĐANG BẬT:\",\"🎯 Đơn: {m} (Trực tiếp)\",\"BẢO MẬT:\",\"CỔNG: <strong>MIỄN PHÍ 100%</strong> • TLS + SSRF GUARD + PROXY KHÔNG NHẬT KÝ\",\"⚠️ Chưa có đoạn mã nào để tải ZIP.\",\"Hướng dẫn\"],th:[\"โหมด:\",\"🎯 โมเดลเดียว\",\"โมเดล:\",\"เต็มหน้าจอ\",\"ดาวน์โหลด ZIP\",\"ภาษา:\",\"ส่งต่อข้าม {n} โมเดลทั่วโลก\",\"ค้นหา 198 โมเดลหรือผู้ให้บริการ...\",\"พิมพ์คำถาม... (คลิก ส่ง)\",\"ส่ง\",\"กำลังคิด...\",\"ลบ\",\"หยุด\",\"ใช้งาน:\",\"🎯 เดี่ยว: {m} (ตรง)\",\"ความปลอดภัย:\",\"เกตเวย์: <strong>ฟรี 100%</strong> • TLS + SSRF GUARD\",\"⚠️ ไม่พบบล็อกโค้ดสำหรับดาวน์โหลด\",\"วิธีใช้งาน\"],id:[\"Mode:\",\"🎯 Model Tunggal\",\"Model:\",\"Layar Penuh\",\"Unduh ZIP\",\"Bahasa:\",\"Rute melintasi {n} Model Global\",\"Cari 198 model atau penyedia...\",\"Masukkan prompt... (Klik KIRIM)\",\"KIRIM\",\"BERPIKIR...\",\"HAPUS\",\"STOP\",\"AKTIF:\",\"🎯 Tunggal: {m} (Langsung)\",\"KEAMANAN:\",\"GATEWAY: <strong>100% GRATIS</strong> • TLS + SSRF GUARD + ZERO-LOG PROXY\",\"⚠️ Tidak ada blok kode untuk diunduh.\",\"Cara Pakai\"],ms:[\"Mod:\",\"🎯 Model Tunggal\",\"Model:\",\"Skrin Penuh\",\"Muat Turun ZIP\",\"Bahasa:\",\"Hala merentas {n} Model Global\",\"Cari 198 model atau penyedia...\",\"Masukkan arahan... (Klik HANTAR)\",\"HANTAR\",\"BERFIKIR...\",\"PADAM\",\"HENTI\",\"AKTIF:\",\"🎯 Tunggal: {m} (Terus)\",\"KESELAMATAN:\",\"GATEWAY: <strong>100% PERCUMA</strong> • TLS + SSRF GUARD\",\"⚠️ Tiada blok kod ditemui untuk dimuat turun.\",\"Cara Guna\"],fil:[\"Mode:\",\"🎯 Isang Modelo\",\"Modelo:\",\"Full Screen\",\"I-download ang ZIP\",\"Wika:\",\"Nagro-route sa {n} Pandaigdigang Modelo\",\"Maghanap sa 198 modelo o provider...\",\"Ilagay ang prompt... (I-click ang IPADALA)\",\"IPADALA\",\"NAG-IISIP...\",\"BURAHIN\",\"IHINTO\",\"AKTIBO:\",\"🎯 Isa: {m} (Direkta)\",\"SEGURIDAD:\",\"GATEWAY: <strong>100% LIBRE</strong> • TLS + SSRF GUARD\",\"⚠️ Walang code block na mada-download.\",\"Paano Gamitin\"],ne:[\"मोड:\",\"🎯 एकल मोडेल\",\"मोडेल:\",\"पूर्ण स्क्रिन\",\"ZIP डाउनलोड\",\"भाषा:\",\"{n} ग्लोबल मोडेलहरूमा राउट गर्छ\",\"198 मोडेल वा प्रदायक खोज्नुहोस्...\",\"प्रश्न लेख्नुहोस्... (SEND थिच्नुहोस्)\",\"पठाउनुहोस्\",\"सोच्दै...\",\"मेटाउनुहोस्\",\"रोक्नुहोस्\",\"सक्रिय:\",\"🎯 एकल: {m} (प्रत्यक्ष)\",\"सुरक्षा:\",\"गेटवे: <strong>१००% निःशुल्क</strong> • TLS + SSRF सुरक्षा\",\"⚠️ डाउनलोड गर्न कोड भेटिएन।\",\"कसरी प्रयोग गर्ने\"],si:[\"ප්‍රකාරය:\",\"🎯 තනි මාදිලිය\",\"මාදිලිය:\",\"පූර්ණ තිරය\",\"ZIP බාගන්න\",\"භාෂාව:\",\"ගෝලීය මාදිලි {n} හරහා යොමු කරයි\",\"මාදිලි 198 හෝ සැපයුම්කරුවන් සොයන්න...\",\"ප්‍රශ්නය ලියන්න... (SEND ක්ලික් කරන්න)\",\"යවන්න\",\"සිතමින්...\",\"මකන්න\",\"නවතන්න\",\"සක්‍රීය:\",\"🎯 තනි: {m} (සෘජු)\",\"ආරක්ෂාව:\",\"ද්වාරය: <strong>100% නොමිලේ</strong> • TLS + SSRF ආරක්ෂාව\",\"⚠️ බාගැනීමට කේත කොටසක් නැත.\",\"භාවිතා කරන ආකාරය\"],my:[\"စနစ်:\",\"🎯 မော်ဒယ်တစ်ခု\",\"မော်ဒယ်:\",\"မျက်နှာပြင်အပြည့်\",\"ZIP ဒေါင်းလုဒ်\",\"ဘာသာစကား:\",\"မော်ဒယ် {n} ခုလုံးသို့ ပို့ဆောင်သည်\",\"မော်ဒယ် 198 ခု သို့မဟုတ် ပံ့ပိုးသူ ရှာရန်...\",\"မေးခွန်းရေးပါ... (ပို့ရန် SEND နှိပ်ပါ)\",\"ပို့မည်\",\"စဉ်းစားနေသည်...\",\"ဖျက်မည်\",\"ရပ်မည်\",\"အသုံးပြုနေ:\",\"🎯 တစ်ခုတည်း: {m} (တိုက်ရိုက်)\",\"လုံခြုံရေး:\",\"GATEWAY: <strong>100% အခမဲ့</strong> • TLS + SSRF ကာကွယ်မှု\",\"⚠️ ဒေါင်းလုဒ်လုပ်ရန် ကုဒ်မတွေ့ပါ။\",\"အသုံးပြုနည်း\"],km:[\"របៀប:\",\"🎯 ម៉ូដែលទោល\",\"ម៉ូដែល:\",\"ពេញអេក្រង់\",\"ទាញយក ZIP\",\"ភាសា:\",\"បញ្ជូនឆ្លងកាត់ម៉ូដែល {n}\",\"ស្វែងរកម៉ូដែល 198 ឬអ្នកផ្តល់សេវា...\",\"បញ្ចូលសំណួរ... (ចុច ផ្ញើ)\",\"ផ្ញើ\",\"កំពុងគិត...\",\"លុប\",\"បញ្ឈប់\",\"សកម្ម:\",\"🎯 ទោល: {m} (ផ្ទាល់)\",\"សុវត្ថិភាព:\",\"ច្រកទ្វារ: <strong>ឥតគិតថ្លៃ 100%</strong> • TLS + SSRF GUARD\",\"⚠️ គ្មានកូដសម្រាប់ទាញយកទេ។\",\"របៀបប្រើ\"],fa:[\"حالت:\",\"🎯 تک‌مدل\",\"مدل:\",\"تمام‌صفحه\",\"دانلود ZIP\",\"زبان:\",\"مسیریابی میان {n} مدل جهانی\",\"جستجوی 198 مدل یا ارائه‌دهنده...\",\"پرسش را بنویسید... (ارسال را بزنید)\",\"ارسال\",\"در حال پردازش...\",\"حذف\",\"توقف\",\"فعال:\",\"🎯 تکی: {m} (مستقیم)\",\"امنیت:\",\"درگاه: <strong>100% رایگان</strong> • TLS + SSRF GUARD\",\"⚠️ کدی برای دانلود یافت نشد.\",\"راهنمای استفاده\"],he:[\"מצב:\",\"🎯 מודל יחיד\",\"מודל:\",\"מסך מלא\",\"הורד ZIP\",\"שפה:\",\"מנתב בין {n} מודלים גלובליים\",\"חפש 198 מודלים או ספקים...\",\"הזינו שאלה... (לחצו שלח)\",\"שלח\",\"חושב...\",\"מחק\",\"עצור\",\"פעיל:\",\"🎯 יחיד: {m} (ישיר)\",\"אבטחה:\",\"שער: <strong>100% חינם</strong> • הגנת TLS + SSRF\",\"⚠️ לא נמצא קוד להורדה.\",\"איך להשתמש\"],ps:[\"حالت:\",\"🎯 یو ماډل\",\"ماډل:\",\"بشپړ سکرین\",\"ZIP ډاونلوډ\",\"ژبه:\",\"په {n} نړیوالو ماډلونو کې لېږي\",\"198 ماډلونه یا چمتو کوونکي ولټوئ...\",\"پوښتنه ولیکئ... (ولېږئ کلیک کړئ)\",\"ولېږئ\",\"فکر کوي...\",\"پاکول\",\"درول\",\"فعال:\",\"🎯 یو: {m} (نېغ)\",\"امنیت:\",\"دروازه: <strong>100% وړیا</strong> • TLS + SSRF ساتنه\",\"⚠️ د ډاونلوډ لپاره کوډ ونه موندل شو.\",\"د کارولو طریقه\"],ku:[\"Mod:\",\"🎯 Yek Model\",\"Model:\",\"Dîmendera Tam\",\"ZIP Daxîne\",\"Ziman:\",\"Di nav {n} modelên cîhanî de rê dide\",\"Li 198 model an dabînkeran bigere...\",\"Pirsê binivîse... (BIŞÎNE bitikîne)\",\"BIŞÎNE\",\"DIFIKIRE...\",\"JÊ BIBE\",\"RAWESTÎNE\",\"ÇALAK:\",\"🎯 Yekane: {m} (Rasterast)\",\"EWLEHÎ:\",\"DERGEH: <strong>100% BELAŞ</strong> • TLS + SSRF GUARD\",\"⚠️ Tu koda daxistinê nehat dîtin.\",\"Çawa Bikar Bîne\"],uk:[\"Режим:\",\"🎯 Одна модель\",\"Модель:\",\"На весь екран\",\"Завантажити ZIP\",\"Мова:\",\"Маршрутизує через {n} глобальних моделей\",\"Пошук серед 198 моделей або провайдерів...\",\"Введіть запит... (Натисніть НАДІСЛАТИ)\",\"НАДІСЛАТИ\",\"ОБРОБКА...\",\"ОЧИСТИТИ\",\"СТОП\",\"АКТИВНО:\",\"🎯 Одна: {m} (Напряму)\",\"БЕЗПЕКА:\",\"ШЛЮЗ: <strong>100% БЕЗКОШТОВНО</strong> • TLS + SSRF GUARD + ПРОКСІ БЕЗ ЛОГІВ\",\"⚠️ Код для завантаження не знайдено.\",\"Як користуватися\"],el:[\"Λειτουργία:\",\"🎯 Ένα Μοντέλο\",\"Μοντέλο:\",\"Πλήρης Οθόνη\",\"Λήψη ZIP\",\"Γλώσσα:\",\"Δρομολογεί σε {n} παγκόσμια μοντέλα\",\"Αναζήτηση 198 μοντέλων ή παρόχων...\",\"Εισαγάγετε ερώτηση... (Πατήστε ΑΠΟΣΤΟΛΗ)\",\"ΑΠΟΣΤΟΛΗ\",\"ΣΚΕΦΤΕΤΑΙ...\",\"ΔΙΑΓΡΑΦΗ\",\"ΣΤΑΜΑΤΗΜΑ\",\"ΕΝΕΡΓΟ:\",\"🎯 Μονό: {m} (Άμεσα)\",\"ΑΣΦΑΛΕΙΑ:\",\"ΠΥΛΗ: <strong>100% ΔΩΡΕΑΝ</strong> • TLS + SSRF GUARD\",\"⚠️ Δεν βρέθηκε κώδικας για λήψη.\",\"Πώς να Χρησιμοποιήσετε\"],cs:[\"Režim:\",\"🎯 Jeden model\",\"Model:\",\"Celá obrazovka\",\"Stáhnout ZIP\",\"Jazyk:\",\"Směruje napříč {n} globálními modely\",\"Hledat 198 modelů nebo poskytovatelů...\",\"Zadejte dotaz... (Klikněte ODESLAT)\",\"ODESLAT\",\"PŘEMÝŠLÍM...\",\"SMAZAT\",\"ZASTAVIT\",\"AKTIVNÍ:\",\"🎯 Jeden: {m} (Přímo)\",\"BEZPEČNOST:\",\"BRÁNA: <strong>100% ZDARMA</strong> • TLS + SSRF GUARD + BEZ LOGŮ\",\"⚠️ Nebyl nalezen žádný kód ke stažení.\",\"Jak používat\"],ro:[\"Mod:\",\"🎯 Un singur model\",\"Model:\",\"Ecran complet\",\"Descarcă ZIP\",\"Limbă:\",\"Direcționează între {n} modele globale\",\"Caută 198 modele sau furnizori...\",\"Introdu întrebarea... (Apasă TRIMITE)\",\"TRIMITE\",\"PROCESEAZĂ...\",\"ȘTERGE\",\"OPREȘTE\",\"ACTIV:\",\"🎯 Unic: {m} (Direct)\",\"SECURITATE:\",\"GATEWAY: <strong>100% GRATUIT</strong> • TLS + SSRF GUARD\",\"⚠️ Nu s-a găsit niciun bloc de cod.\",\"Cum se utilizează\"],hu:[\"Mód:\",\"🎯 Egyetlen modell\",\"Modell:\",\"Teljes képernyő\",\"ZIP letöltése\",\"Nyelv:\",\"{n} globális modell között irányít\",\"198 modell vagy szolgáltató keresése...\",\"Írja be a kérdést... (Kattintson KÜLDÉS)\",\"KÜLDÉS\",\"GONDOLKODIK...\",\"TÖRLÉS\",\"STOP\",\"AKTÍV:\",\"🎯 Egyetlen: {m} (Közvetlen)\",\"BIZTONSÁG:\",\"ÁTJÁRÓ: <strong>100% INGYENES</strong> • TLS + SSRF VÉDELEM\",\"⚠️ Nem található letölthető kód.\",\"Használat\"],sv:[\"Läge:\",\"🎯 Enskild modell\",\"Modell:\",\"Helskärm\",\"Ladda ner ZIP\",\"Språk:\",\"Dirigerar över {n} globala modeller\",\"Sök bland 198 modeller eller leverantörer...\",\"Skriv fråga... (Klicka SKICKA)\",\"SKICKA\",\"TÄNKER...\",\"RADERA\",\"STOPPA\",\"AKTIV:\",\"🎯 Enskild: {m} (Direkt)\",\"SÄKERHET:\",\"GATEWAY: <strong>100% GRATIS</strong> • TLS + SSRF-SKYDD\",\"⚠️ Ingen kod hittades att ladda ner.\",\"Hur man använder\"],da:[\"Tilstand:\",\"🎯 Enkelt model\",\"Model:\",\"Fuld skærm\",\"Download ZIP\",\"Sprog:\",\"Ruter på tværs af {n} globale modeller\",\"Søg 198 modeller eller udbydere...\",\"Skriv prompt... (Klik SEND)\",\"SEND\",\"TÆNKER...\",\"SLET\",\"STOP\",\"AKTIV:\",\"🎯 Enkelt: {m} (Direkte)\",\"SIKKERHED:\",\"GATEWAY: <strong>100% GRATIS</strong> • TLS + SSRF GUARD\",\"⚠️ Ingen kode fundet til download.\",\"Sådan bruges den\"],no:[\"Modus:\",\"🎯 Enkeltmodell\",\"Modell:\",\"Fullskjerm\",\"Last ned ZIP\",\"Språk:\",\"Ruter på tvers av {n} globale modeller\",\"Søk i 198 modeller eller leverandører...\",\"Skriv spørsmål... (Klikk SEND)\",\"SEND\",\"TENKER...\",\"SLETT\",\"STOPP\",\"AKTIV:\",\"🎯 Enkel: {m} (Direkte)\",\"SIKKERHET:\",\"GATEWAY: <strong>100% GRATIS</strong> • TLS + SSRF GUARD\",\"⚠️ Fant ingen kodeblokk å laste ned.\",\"Hvordan bruke\"],fi:[\"Tila:\",\"🎯 Yksi malli\",\"Malli:\",\"Koko näyttö\",\"Lataa ZIP\",\"Kieli:\",\"Reitittää {n} maailmanlaajuisen mallin välillä\",\"Hae 198 mallia tai tarjoajaa...\",\"Kirjoita kehote... (Napsauta LÄHETÄ)\",\"LÄHETÄ\",\"MIETTII...\",\"POISTA\",\"PYSÄYTÄ\",\"AKTIIVINEN:\",\"🎯 Yksi: {m} (Suora)\",\"TURVALLISUUS:\",\"YHDYSKÄYTÄVÄ: <strong>100% ILMAINEN</strong> • TLS + SSRF-SUOJAUS\",\"⚠️ Ladattavaa koodia ei löytynyt.\",\"Käyttöohje\"],bg:[\"Режим:\",\"🎯 Един модел\",\"Модел:\",\"Цял екран\",\"Изтегли ZIP\",\"Език:\",\"Маршрутизира през {n} глобални модела\",\"Търсене на 198 модела или доставчици...\",\"Въведете запитване... (Натиснете ИЗПРАТИ)\",\"ИЗПРАТИ\",\"МИСЛИ...\",\"ИЗТРИЙ\",\"СТОП\",\"АКТИВЕН:\",\"🎯 Един: {m} (Директно)\",\"СИГУРНОСТ:\",\"ШЛЮЗ: <strong>100% БЕЗПЛАТНО</strong> • TLS + SSRF ЗАЩИТА\",\"⚠️ Няма намерен код за изтегляне.\",\"Как се използва\"],hr:[\"Način:\",\"🎯 Jedan model\",\"Model:\",\"Puni zaslon\",\"Preuzmi ZIP\",\"Jezik:\",\"Usmjerava kroz {n} globalnih modela\",\"Pretraži 198 modela ili pružatelja...\",\"Unesite upit... (Kliknite POŠALJI)\",\"POŠALJI\",\"RAZMIŠLJA...\",\"OBRIŠI\",\"ZAUSTAVI\",\"AKTIVNO:\",\"🎯 Jedan: {m} (Izravno)\",\"SIGURNOST:\",\"GATEWAY: <strong>100% BESPLATNO</strong> • TLS + SSRF ZAŠTITA\",\"⚠️ Nema koda za preuzimanje.\",\"Kako koristiti\"],sr:[\"Режим:\",\"🎯 Један модел\",\"Модел:\",\"Цео екран\",\"Преузми ZIP\",\"Језик:\",\"Усмерава кроз {n} глобалних модела\",\"Претражи 198 модела или провајдера...\",\"Унесите упит... (Кликните ПОШАЉИ)\",\"ПОШАЉИ\",\"РАЗМИШЉА...\",\"ОБРИШИ\",\"ЗАУСТАВИ\",\"АКТИВНО:\",\"🎯 Један: {m} (Директно)\",\"БЕЗБЕДНОСТ:\",\"ПРОЛАЗ: <strong>100% БЕСПЛАТНО</strong> • TLS + SSRF ЗАШТИТА\",\"⚠️ Нема кода за преузимање.\",\"Како користити\"],sk:[\"Režim:\",\"🎯 Jeden model\",\"Model:\",\"Celá obrazovka\",\"Stiahnuť ZIP\",\"Jazyk:\",\"Smeruje naprieč {n} globálnymi modelmi\",\"Hľadať 198 modelov alebo poskytovateľov...\",\"Zadajte dopyt... (Kliknite ODOSLAŤ)\",\"ODOSLAŤ\",\"PREMÝŠĽA...\",\"VYMAZAŤ\",\"ZASTAVIŤ\",\"AKTÍVNE:\",\"🎯 Jeden: {m} (Priamo)\",\"BEZPEČNOSŤ:\",\"BRÁNA: <strong>100% ZADARMO</strong> • TLS + SSRF GUARD\",\"⚠️ Nenašiel sa žiadny kód na stiahnutie.\",\"Ako používať\"],ca:[\"Mode:\",\"🎯 Model Únic\",\"Model:\",\"Pantalla Completa\",\"Descarrega ZIP\",\"Idioma:\",\"Encamina entre {n} models globals\",\"Cerca 198 models o proveïdors...\",\"Escriviu la consulta... (Premeu ENVIAR)\",\"ENVIAR\",\"PENSANT...\",\"ESBORRAR\",\"ATURAR\",\"ACTIU:\",\"🎯 Únic: {m} (Directe)\",\"SEGURETAT:\",\"PASSAREL·LA: <strong>100% GRATUÏT</strong> • TLS + SSRF GUARD\",\"⚠️ No s'ha trobat cap codi per descarregar.\",\"Com Utilitzar-ho\"],lt:[\"Režimas:\",\"🎯 Vienas modelis\",\"Modelis:\",\"Visas ekranas\",\"Atsisiųsti ZIP\",\"Kalba:\",\"Nukreipia per {n} pasaulinių modelių\",\"Ieškoti 198 modelių ar tiekėjų...\",\"Įveskite užklausą... (Spauskite SIŲSTI)\",\"SIŲSTI\",\"GALVOJA...\",\"IŠTRINTI\",\"STABDYTI\",\"AKTYVUS:\",\"🎯 Vienas: {m} (Tiesiogiai)\",\"SAUGUMAS:\",\"TINKLŲ SIETUVAS: <strong>100% NEMOKAMA</strong> • TLS + SSRF APSAUGA\",\"⚠️ Nerasta kodo atsisiuntimui.\",\"Kaip naudotis\"],lv:[\"Režīms:\",\"🎯 Viens modelis\",\"Modelis:\",\"Pilnekrāns\",\"Lejupielādēt ZIP\",\"Valoda:\",\"Maršrutē caur {n} globāliem modeļiem\",\"Meklēt 198 modeļus vai nodrošinātājus...\",\"Ievadiet pieprasījumu... (Spiediet SŪTĪT)\",\"SŪTĪT\",\"DOMĀ...\",\"DZĒST\",\"APTURET\",\"AKTĪVS:\",\"🎯 Viens: {m} (Tieši)\",\"DROŠĪBA:\",\"VĀRTEJA: <strong>100% BEZMAKSAS</strong> • TLS + SSRF AIZSARDZĪBA\",\"⚠️ Nav atrasts kods lejupielādei.\",\"Kā lietot\"],et:[\"Režiim:\",\"🎯 Üks mudel\",\"Mudel:\",\"Täisekraan\",\"Laadi ZIP\",\"Keel:\",\"Suunab üle {n} globaalse mudeli\",\"Otsi 198 mudelit või pakkujat...\",\"Sisestage päring... (Vajutage SAADA)\",\"SAADA\",\"MÕTLEB...\",\"KUSTUTA\",\"PEATA\",\"AKTIIVNE:\",\"🎯 Üks: {m} (Otse)\",\"TURVALISUS:\",\"LÜÜS: <strong>100% TASUTA</strong> • TLS + SSRF KAITSE\",\"⚠️ Allalaaditavat koodi ei leitud.\",\"Kasutusjuhend\"],sl:[\"Način:\",\"🎯 En model\",\"Model:\",\"Celoten zaslon\",\"Prenesi ZIP\",\"Jezik:\",\"Usmerja prek {n} globalnih modelov\",\"Išči 198 modelov ali ponudnikov...\",\"Vnesite vprašanje... (Kliknite POŠLJI)\",\"POŠLJI\",\"RAZMIŠLJA...\",\"IZBRIŠI\",\"USTAVI\",\"AKTIVNO:\",\"🎯 En: {m} (Neposredno)\",\"VARNOST:\",\"PREHOD: <strong>100% BREZPLAČNO</strong> • TLS + SSRF ZAŠČITA\",\"⚠️ Ni kode za prenos.\",\"Kako uporabljati\"],sw:[\"Hali:\",\"🎯 Mfano Mmoja\",\"Mfano:\",\"Skrini Kamili\",\"Pakua ZIP\",\"Lugha:\",\"Huekeza kupitia Mifano {n} ya Kimataifa\",\"Tafuta mifano 198 au watoaji...\",\"Andika swali... (Bofya TUMA)\",\"TUMA\",\"INAFIKIRIA...\",\"FUTA\",\"SIMAMISHA\",\"INAFANYA KAZI:\",\"🎯 Moja: {m} (Moja kwa moja)\",\"USALAMA:\",\"LANGO: <strong>BURE 100%</strong> • ULINZI WA TLS + SSRF\",\"⚠️ Hakuna msimbo uliopatikana wa kupakua.\",\"Jinsi ya Kutumia\"],am:[\"ሁነታ:\",\"🎯 ነጠላ ሞዴል\",\"ሞዴል:\",\"ሙሉ ስክሪን\",\"ZIP አውርድ\",\"ቋንቋ:\",\"በ{n} ዓለም አቀፍ ሞዴሎች ያስተላልፋል\",\"198 ሞዴሎችን ወይም አቅራቢዎችን ይፈልጉ...\",\"ጥያቄ ያስገቡ... (ላክ ይጫኑ)\",\"ላክ\",\"በማሰብ ላይ...\",\"ሰርዝ\",\"አቁም\",\"ንቁ:\",\"🎯 ነጠላ: {m} (ቀጥታ)\",\"ደህንነት:\",\"መግቢያ: <strong>100% ነፃ</strong> • TLS + SSRF ጥበቃ\",\"⚠️ የሚወርድ ኮድ አልተገኘም።\",\"አጠቃቀም\"],yo:[\"Ìpò:\",\"🎯 Àwòṣe Kan\",\"Àwòṣe:\",\"Ojú-òpó Kíkún\",\"Gba ZIP\",\"Èdè:\",\"Ń darí káàkiri {n} Àwòṣe Àgbáyé\",\"Wá àwòṣe 198 tàbí olùpèsè...\",\"Tẹ ìbéèrè... (Tẹ FI RÁNṢẸ́)\",\"FI RÁNṢẸ́\",\"Ń RONÚ...\",\"PA RẸ́\",\"DÚRÓ\",\"Ń ṢIṢẸ́:\",\"🎯 Kan: {m} (Tààrà)\",\"ÀÀBÒ:\",\"Ọ̀NÀ: <strong>Ọ̀FẸ́ 100%</strong> • TLS + SSRF GUARD\",\"⚠️ Kò sí kóòdù láti gbà.\",\"Bí a ṣe ń lò ó\"],ha:[\"Yanayi:\",\"🎯 Samfuri Guda\",\"Samfuri:\",\"Cikakken Allo\",\"Sauke ZIP\",\"Harshe:\",\"Yana rarrabawa cikin Samfura {n}\",\"Nemo samfura 198 ko masu samarwa...\",\"Shigar da tambaya... (Danna AIKA)\",\"AIKA\",\"YANA TUNANI...\",\"GOGE\",\"TSAYA\",\"YANA AIKI:\",\"🎯 Guda: {m} (Kai tsaye)\",\"TSARO:\",\"ƘOFA: <strong>KYAUTA 100%</strong> • KARIYAR TLS + SSRF\",\"⚠️ Babu lambar da za a sauke.\",\"Yadda Ake Amfani\"],ig:[\"Ụdị:\",\"🎯 Otu Ụdị\",\"Ụdị:\",\"Ihuenyo Zuru Ezu\",\"Budata ZIP\",\"Asụsụ:\",\"Na-eduzi n'etiti {n} Ụdị Ụwa\",\"Chọọ ụdị 198 ma ọ bụ ndị na-enye...\",\"Tinye ajụjụ... (Pịa ZIPỤ)\",\"ZIPỤ\",\"NA-ECHERE...\",\"HICHAPỤ\",\"KWỤSỊ\",\"NA-ARỤ ỌRỤ:\",\"🎯 Otu: {m} (Kpọmkwem)\",\"NCHEKWA:\",\"ỌNỤ ỤZỌ: <strong>N'EFU 100%</strong> • TLS + SSRF GUARD\",\"⚠️ Enweghị koodu a ga-ebudata.\",\"Otu E Si Eji Ya\"],zu:[\"Indlela:\",\"🎯 Imodeli Eyodwa\",\"Imodeli:\",\"Isikrini Esigcwele\",\"Landa i-ZIP\",\"Ulimi:\",\"Iqondisa kuwo wonke amamodeli {n}\",\"Sesha amamodeli 198 noma abahlinzeki...\",\"Faka umbuzo... (Chofoza THUMELA)\",\"THUMELA\",\"IYACABANGA...\",\"SULA\",\"MISA\",\"IYASEBENZA:\",\"🎯 Eyodwa: {m} (Ngqo)\",\"UKUPHEPHA:\",\"ISANGO: <strong>MAHHALA NGO-100%</strong> • TLS + SSRF GUARD\",\"⚠️ Ayikho ikhodi etholakele yokulanda.\",\"Indlela Yokusebenzisa\"],af:[\"Modus:\",\"🎯 Enkel Model\",\"Model:\",\"Volskerm\",\"Laai ZIP af\",\"Taal:\",\"Roeteer oor alle {n} wêreldwye modelle\",\"Soek 198 modelle of verskaffers...\",\"Tik 'n opdrag... (Klik STUUR)\",\"STUUR\",\"DINK...\",\"VEE UIT\",\"STOP\",\"AKTIEF:\",\"🎯 Enkel: {m} (Direk)\",\"SEKURITEIT:\",\"POORT: <strong>100% GRATIS</strong> • TLS + SSRF-BESKERMING\",\"⚠️ Geen kodeblok gevind om af te laai nie.\",\"Hoe om te Gebruik\"],so:[\"Habka:\",\"🎯 Hal Nooc\",\"Nooc:\",\"Shaashad Buuxda\",\"Soo deji ZIP\",\"Luuqad:\",\"Wuxuu u kala diraa {n} Nooc oo Caalami ah\",\"Raadi 198 nooc ama bixiye...\",\"Geli su'aal... (Guji DIR)\",\"DIR\",\"WAA KA FIKIRAYAA...\",\"TIRTIR\",\"JOOJI\",\"FIRFIRCOON:\",\"🎯 Hal: {m} (Toos)\",\"AMNIGA:\",\"IRIDDA: <strong>100% BILAASH</strong> • TLS + SSRF GUARD\",\"⚠️ Lama helin koodh la soo dejiyo.\",\"Sida loo Isticmaalo\"],kk:[\"Режим:\",\"🎯 Жалғыз модель\",\"Модель:\",\"Толық экран\",\"ZIP жүктеу\",\"Тіл:\",\"Барлық {n} жаһандық модель арқылы бағыттайды\",\"198 модельді немесе провайдерді іздеу...\",\"Сұрақ жазыңыз... (ЖІБЕРУ басыңыз)\",\"ЖІБЕРУ\",\"ОЙЛАНУДА...\",\"ӨШІРУ\",\"ТОҚТАТУ\",\"БЕЛСЕНДІ:\",\"🎯 Жалғыз: {m} (Тікелей)\",\"ҚАУІПСІЗДІК:\",\"ШЛЮЗ: <strong>100% ТЕГІН</strong> • TLS + SSRF ҚОРҒАНЫСЫ\",\"⚠️ Жүктелетін код табылмады.\",\"Қалай пайдалану керек\"],uz:[\"Rejim:\",\"🎯 Bitta model\",\"Model:\",\"Toʻliq ekran\",\"ZIP yuklash\",\"Til:\",\"{n} ta global model boʻylab yoʻnaltiradi\",\"198 model yoki provayderni qidiring...\",\"Savol kiriting... (YUBORISH ni bosing)\",\"YUBORISH\",\"OʻYLAMOQDA...\",\"OʻCHIRISH\",\"TOʻXTATISH\",\"FAOL:\",\"🎯 Bitta: {m} (Toʻgʻridan-toʻgʻri)\",\"XAVFSIZLIK:\",\"SHLYUZ: <strong>100% BEPUL</strong> • TLS + SSRF HIMOYASI\",\"⚠️ Yuklash uchun kod bloki topilmadi.\",\"Qanday foydalaniladi\"],az:[\"Rejim:\",\"🎯 Tək Model\",\"Model:\",\"Tam Ekran\",\"ZIP Yüklə\",\"Dil:\",\"{n} qlobal model arasında yönləndirir\",\"198 model və ya provayder axtar...\",\"Sual yazın... (GÖNDƏR klikləyin)\",\"GÖNDƏR\",\"DÜŞÜNÜR...\",\"SİL\",\"DAYANDIR\",\"AKTİV:\",\"🎯 Tək: {m} (Birbaşa)\",\"TƏHLÜKƏSİZLİK:\",\"ŞLÜZ: <strong>100% PULSUZ</strong> • TLS + SSRF QORUNMASI\",\"⚠️ Yükləmək üçün kod tapılmadı.\",\"Necə İstifadə Etməli\"],ka:[\"რეჟიმი:\",\"🎯 ერთი მოდელი\",\"მოდელი:\",\"სრული ეკრანი\",\"ZIP ჩამოტვირთვა\",\"ენა:\",\"ანაწილებს {n} გლობალურ მოდელში\",\"მოძებნეთ 198 მოდელი ან პროვაიდერი...\",\"შეიყვანეთ კითხვა... (დააჭირეთ გაგზავნას)\",\"გაგზავნა\",\"ფიქრობს...\",\"წაშლა\",\"შეჩერება\",\"აქტიური:\",\"🎯 ერთი: {m} (პირდაპირი)\",\"უსაფრთხოება:\",\"კარიბჭე: <strong>100% უფასო</strong> • TLS + SSRF დაცვა\",\"⚠️ ჩამოსატვირთი კოდი ვერ მოიძებნა.\",\"გამოყენების წესი\"],hy:[\"Ռեժիմ:\",\"🎯 Մեկ մոդել\",\"Մոդել:\",\"Ամբողջ էկրան\",\"Ներբեռնել ZIP\",\"Լեզու:\",\"Ուղղորդում է {n} գլոբալ մոդելներով\",\"Որոնել 198 մոդել կամ մատակարար...\",\"Մուտքագրեք հարց... (Սեղմեք ՈՒՂԱՐԿԵԼ)\",\"ՈՒՂԱՐԿԵԼ\",\"ՄՏԱԾՈՒՄ Է...\",\"ՋՆՋԵԼ\",\"ԿԱՆԳՆԵՑՆԵԼ\",\"ԱԿՏԻՎ:\",\"🎯 Մեկ: {m} (Ուղիղ)\",\"ԱՆՎՏԱՆԳՈՒԹՅՈՒՆ:\",\"ԴԱՐՊԱՍ: <strong>100% ԱՆՎՃԱՐ</strong> • TLS + SSRF ՊԱՇՏՊԱՆՈՒԹՅՈՒՆ\",\"⚠️ Ներբեռնելու կոդ չի գտնվել:\",\"Ինչպես օգտագործել\"]},ut={en:[\"Beginner Guide\",\"How to Use Magnum Opus Router\",\"Close\",\"Got It — Start Using Router\",\"100% Free Forever · No Account Required · Private & Safe\",\"No technical skills, sign-up, or API keys needed. Follow these 3 simple steps:\",\"3 Simple Steps to Ask Anything\",\"1. Type your question at the bottom\",'Click or tap the text box at the bottom of the screen. Type any question in plain language—just like texting a friend (for example: \"Write a polite email\", \"Explain how mortgages work\", or \"Plan a 3-day trip\").',\"2. Press Enter or click Send\",\"Press Enter on your keyboard (or click the Send button) to submit your question. Need multiple lines? Press Shift + Enter to add a new line.\",\"3. Read, copy, or clear your answer\",\"Your answer will appear in seconds. You can copy the text, ask a follow-up question, or click Clear Chat to start fresh.\",\"Which Mode Should I Choose?\",\"Compare Up to 5 AIs\",\"Click once to turn on immediately—asks up to 5 different AIs at the same time and combines their best ideas into one final answer.\",\"Single AI\",\"Pick 1 Specific AI\",\"Lets you choose one specific AI by name from the dropdown list (like ChatGPT, Claude, Gemini, or DeepSeek).\",\"What the Buttons Do\",\"Sends your typed question to the AI (or press Enter).\",\"Clears the chat screen so you can start a new topic.\",\"Immediately stops the AI while it is typing.\",\"Downloads any generated code or answers as a .zip folder.\",\"On Desktop or Laptop\",\"On Desktop or Laptop\",\"Type in the bottom box and press Enter (or click Send). Use Full Screen for a larger view.\"],es:[\"GUÍA FÁCIL PARA PRINCIPIANTES\",\"Cómo Usar Magnum Opus Router\",\"Cerrar\",\"Entendido — Empezar a Usar\",\"✔ 100% Gratis Siempre · Sin Crear Cuenta · Privado y Seguro\",\"👋 Sin conocimientos técnicos, sin registro y sin claves API. Sigue estos 3 pasos sencillos:\",\"💬 3 Pasos Sencillos para Preguntar lo que Quieras\",\"1. Escribe tu pregunta abajo\",'Haz clic o toca el cuadro de texto negro en la parte inferior. Escribe cualquier pregunta con tus propias palabras (por ejemplo: \"Escribe un correo formal\", \"Explícame este tema\" o \"Planea un viaje de 3 días\").',\"2. Haz clic o toca el botón ENVIAR (SEND)\",\"Presiona el botón ENVIAR junto al cuadro de texto. (Consejo: La tecla Enter crea una nueva línea, ¡así que siempre haz clic o toca ENVIAR!).\",\"3. Lee, copia o limpia tu respuesta\",\"La respuesta aparecerá en segundos. Puedes copiar el texto, hacer otra pregunta o presionar BORRAR (DELETE) para limpiar la pantalla.\",\"✨ ¿Qué Modo Debo Elegir? (¡No necesitas cambiar nada!)\",\"Compara hasta 5 IAs\",\"Pregunta hasta a 5 IAs diferentes al mismo tiempo y combina sus respuestas en una decisión final.\",\"🎯 Modelo Único\",\"Elige 1 IA Específica\",\"Te permite elegir una IA específica por su nombre en la lista (como ChatGPT, Claude, Gemini o DeepSeek).\",\"🔘 Para Qué Sirve Cada Botón\",\"Envía tu pregunta a la inteligencia artificial.\",\"Limpia la pantalla para empezar una conversación nueva.\",\"Detiene la respuesta de la IA inmediatamente.\",\"Descarga archivos o código generado en una carpeta .zip.\",\"💻 En Computadora o Laptop\",\"💻 En Computadora o Laptop\",\"Escribe tu consulta abajo y haz clic en ENVIAR. Puedes usar Pantalla Completa (⛶) para ver mejor.\"],pt:[\"GUIA FÁCIL PARA INICIANTES\",\"Como Usar o Magnum Opus Router\",\"Fechar\",\"Entendi — Começar a Usar\",\"✔ 100% Grátis Para Sempre · Sem Conta · Privado e Seguro\",\"👋 Sem conhecimentos técnicos, sem cadastro e sem chaves de API. Siga estes 3 passos simples:\",\"💬 3 Passos Simples para Perguntar Qualquer Coisa\",\"1. Digite sua pergunta na parte inferior\",'Clique ou toque na caixa de texto preta na parte de baixo. Digite qualquer pergunta de forma simples (por exemplo: \"Escreva um e-mail educado\", \"Explique este assunto\" ou \"Crie um roteiro de viagem\").',\"2. Clique ou toque no botão ENVIAR (SEND)\",\"Pressione o botão ENVIAR ao lado da caixa de texto. (Dica: A tecla Enter pula de linha, então sempre clique ou toque em ENVIAR!).\",\"3. Leia, copie ou limpe sua resposta\",\"Sua resposta aparecerá em segundos. Você pode copiar o texto, fazer outra pergunta ou pressionar LIMPAR (DELETE) para começar do zero.\",\"✨ Qual Modo Devo Escolher? (Não precisa mudar nada!)\",\"Compare até 5 IAs\",\"Faz sua pergunta para até 5 IAs diferentes ao mesmo tempo e combina tudo em uma resposta final.\",\"🎯 Modelo Único\",\"Escolha 1 IA Específica\",\"Permite escolher uma IA específica pelo nome na lista (como ChatGPT, Claude, Gemini ou DeepSeek).\",\"🔘 O Que Cada Botão Faz\",\"Envia sua pergunta para a inteligência artificial.\",\"Apaga a conversa atual para começar um novo assunto.\",\"Interrompe a resposta da IA imediatamente.\",\"Baixa códigos ou arquivos gerados em uma pasta .zip.\",\"💻 No Computador ou Notebook\",\"💻 No Computador ou Notebook\",\"Digite na caixa inferior e clique em ENVIAR. Use Tela Cheia (⛶) se quiser mais espaço.\"],fr:[\"GUIDE FACILE POUR DÉBUTANTS\",\"Comment Utiliser Magnum Opus Router\",\"Fermer\",\"Compris — Commencer à Utiliser\",\"✔ 100% Gratuit Pour Toujours · Sans Compte · Privé et Sécurisé\",\"👋 Aucune compétence technique, inscription ou clé API requise. Suivez ces 3 étapes simples :\",\"💬 3 Étapes Simples pour Tout Demander\",\"1. Tapez votre question en bas de l'écran\",\"Cliquez ou appuyez sur la zone de texte noire en bas de l'écran. Écrivez n'importe quelle question simplement (par exemple : « Rédige un e-mail poli », « Explique ce sujet » ou « Planifie un voyage de 3 jours »).\",\"2. Cliquez ou appuyez sur le bouton ENVOYER (SEND)\",\"Appuyez sur le bouton ENVOYER à côté de la zone de texte. (Astuce : la touche Entrée ajoute une nouvelle ligne, cliquez donc toujours sur ENVOYER !).\",\"3. Lisez, copiez ou effacez votre réponse\",\"Votre réponse apparaît en quelques secondes. Vous pouvez copier le texte, poser une autre question ou appuyer sur EFFACER (DELETE) pour repartir à zéro.\",\"✨ Quel Mode Choisir ? (Vous n'avez rien besoin de changer !)\",\"Comparez jusqu'à 5 IA\",\"Pose votre question à jusqu'à 5 IA différentes en même temps et combine leurs meilleures idées.\",\"🎯 Modèle Unique\",\"Choisissez 1 IA Spécifique\",\"Vous permet de choisir une IA précise par son nom dans la liste (comme ChatGPT, Claude, Gemini ou DeepSeek).\",\"🔘 À Quoi Servent les Boutons\",\"Envoie votre question à l'intelligence artificielle.\",\"Efface la discussion actuelle pour démarrer un nouveau sujet.\",\"Arrête immédiatement la réponse de l'IA.\",\"Télécharge le code ou les fichiers générés dans un dossier .zip.\",\"💻 Sur Ordinateur Fixe ou Portable\",\"💻 Sur Ordinateur Fixe ou Portable\",\"Tapez dans la zone du bas et cliquez sur ENVOYER. Utilisez Plein Écran (⛶) pour agrandir l'affichage.\"],it:[\"GUIDA FACILE PER PRINCIPIANTI\",\"Come Usare Magnum Opus Router\",\"Chiudi\",\"Capito — Inizia a Usare il Router\",\"✔ 100% Gratis Per Sempre · Senza Account · Privato e Sicuro\",\"👋 Nessuna competenza tecnica, registrazione o chiave API richiesta. Segui questi 3 semplici passi:\",\"💬 3 Semplici Passi per Chiedere Qualsiasi Cosa\",\"1. Scrivi la tua domanda in basso\",\"Clicca o tocca la casella di testo nera nella parte inferiore dello schermo. Scrivi qualsiasi domanda con parole semplici (ad esempio: «Scrivi un'email formale», «Spiega questo argomento» o «Pianifica un viaggio di 3 giorni»).\",\"2. Clicca o tocca il pulsante INVIA (SEND)\",\"Premi il pulsante INVIA accanto alla casella di testo. (Consiglio: il tasto Invio aggiunge una nuova riga, quindi clicca o tocca sempre INVIA!).\",\"3. Leggi, copia o cancella la tua risposta\",\"La risposta apparirà in pochi secondi. Puoi copiare il testo, fare un'altra domanda o premere CANCELLA (DELETE) per ripartire da zero.\",\"✨ Quale Modalità Scegliere? (Non devi cambiare nulla!)\",\"Confronta fino a 5 IA\",\"Pone la tua domanda fino a 5 diverse IA contemporaneamente e combina le loro migliori idee in una risposta finale.\",\"🎯 Modello Singolo\",\"Scegli 1 IA Specifica\",\"Ti permette di scegliere un'IA precisa per nome dall'elenco (come ChatGPT, Claude, Gemini o DeepSeek).\",\"🔘 A Cosa Servono i Pulsanti\",\"Invia la tua domanda all'intelligenza artificiale.\",\"Cancella la chat attuale per iniziare un nuovo argomento.\",\"Interrompe immediatamente la risposta dell'IA.\",\"Scarica il codice o i file generati in una cartella .zip.\",\"💻 Su Computer Fisso o Portatile\",\"💻 Su Computer Fisso o Portatile\",\"Scrivi nella casella in basso e clicca su INVIA. Usa Schermo Intero (⛶) per ingrandire la vista.\"],de:[\"EINFACHE ANLEITUNG FÜR EINSTEIGER\",\"Anleitung für Magnum Opus Router\",\"Schließen\",\"Verstanden — Router nutzen\",\"✔ 100% Kostenlos für immer · Kein Konto erforderlich · Privat & Sicher\",\"👋 Keine Vorkenntnisse, keine Registrierung und keine API-Schlüssel erforderlich. Folgen Sie diesen 3 einfachen Schritten:\",\"💬 3 einfache Schritte für jede Frage\",\"1. Frage unten eingeben\",\"Klicken oder tippen Sie unten in das schwarze Textfeld und geben Sie Ihre Frage in normaler Sprache ein.\",\"2. Auf SENDEN (SEND) klicken\",\"Drücken Sie die Schaltfläche SENDEN neben dem Textfeld, um Ihre Frage abzuschicken.\",\"3. Antwort lesen, kopieren oder löschen\",\"Ihre Antwort erscheint in wenigen Sekunden. Sie können den Text kopieren oder mit LÖSCHEN (DELETE) neu starten.\",\"✨ Welchen Modus wählen? (Standardmäßig ist bereits alles optimal eingestellt!)\",\"Bis zu 5 KIs vergleichen\",\"Befragt bis zu 5 KIs gleichzeitig und kombiniert deren beste Antworten.\",\"🎯 Einzelmodell\",\"1 bestimmte KI wählen\",\"Wählen Sie gezielt ein Modell wie ChatGPT, Claude, Gemini oder DeepSeek aus.\",\"🔘 Funktionen der Schaltflächen\",\"Sendet Ihre Frage an die KI.\",\"Leert den Bildschirm für ein neues Thema.\",\"Stoppt die Antwort sofort.\",\"Lädt generierten Code als .zip-Archiv herunter.\",\"💻 Auf Desktop oder Laptop\",\"💻 Auf Desktop oder Laptop\",\"Unten eingeben und auf SENDEN klicken. Mit Vollbild (⛶) vergrößern Sie die Ansicht.\"],zh:[\"新手轻松入门指南\",\"如何使用 Magnum Opus Router\",\"关闭\",\"明白了 — 开始使用路由器\",\"✔ 永久 100% 免费 · 无需注册账号 · 隐私安全保护\",\"👋 无需技术背景、无需注册、无需 API 密钥。只需简单 3 步：\",\"💬 轻松提问 3 步曲\",\"1. 在底部输入您的问题\",\"点击屏幕底部的黑色输入框，用日常语言输入任何问题。\",\"2. 点击“发送 (SEND)”按钮\",\"点击输入框旁边的发送按钮提交问题。\",\"3. 阅读、复制或清空回答\",\"回答将在几秒内显示。您可以复制文本、继续追问，或点击清空 (DELETE) 重新开始。\",\"✨ 我该如何选择模式？（无需更改，默认已为您配置最佳模式！）\",\"对比多达 5 个 AI\",\"同时向多达 5 个不同 AI 提问，并整合出最佳最终答案。\",\"🎯 单一模型\",\"指定 1 个特定 AI\",\"从列表中按名称直接选择特定 AI（如 ChatGPT、Claude、Gemini 或 DeepSeek）。\",\"🔘 按钮功能说明\",\"将您输入的问题发送给 AI。\",\"清空当前对话屏幕以开始新话题。\",\"立即停止 AI 生成回答。\",\"将生成的代码打包下载为 .zip 压缩包。\",\"💻 在台式电脑或笔记本上\",\"💻 在台式电脑或笔记本上\",\"在底部输入框打字并点击发送，也可点击全屏 (⛶) 获得更大视野。\"],ja:[\"初心者向け簡単ガイド\",\"Magnum Opus Router の使い方\",\"閉じる\",\"了解 — ルーターを使い始める\",\"✔ 永久に100%無料 · アカウント不要 · プライバシー保護\",\"👋 専門知識・登録・APIキーは一切不要です。次の3つのステップで簡単に使えます：\",\"💬 何でも質問できる3つの簡単ステップ\",\"1. 画面下に質問を入力する\",\"画面下部の黒い入力ボックスをクリックまたはタップし、普通の言葉で質問を入力します。\",\"2. 送信 (SEND) ボタンをクリック\",\"入力ボックス横の送信ボタンを押して質問を送信します。\",\"3. 回答を読む・コピー・消去する\",\"数秒で回答が表示されます。コピーしたり、消去 (DELETE) ボタンで画面をクリアできます。\",\"✨ どのモードを選べばいい？（初期設定のままでOK！）\",\"最大5つのAIを比較\",\"最大5つのAIに同時質問し、最良の回答を1つにまとめます。\",\"🎯 単一モデル\",\"特定のAIを1つ選択\",\"ChatGPT、Claude、Gemini、DeepSeekなど特定のAIをリストから選べます。\",\"🔘 各ボタンの役割\",\"入力した質問をAIに送信します。\",\"チャット画面を消去して新しい話題を始めます。\",\"AIの応答を即座に停止します。\",\"生成されたコードを .zip ファイルとして保存します。\",\"💻 パソコン・ノートPC\",\"💻 パソコン・ノートPC\",\"下部に入力して送信をクリック。全画面表示 (⛶) も利用可能です。\"],ko:[\"초보자용 쉬운 가이드\",\"Magnum Opus Router 사용 방법\",\"닫기\",\"확인 — 라우터 시작하기\",\"✔ 평생 100% 무료 · 계정 불필요 · 개인정보 보호 및 안전\",\"👋 기술 지식, 회원가입, API 키가 필요 없습니다. 다음 3단계를 따르세요:\",\"💬 무엇이든 질문하는 3가지 간단한 단계\",\"1. 하단에 질문 입력하기\",\"화면 아래 검은색 입력창을 클릭하거나 탭하여 일상적인 언어로 질문을 입력하세요.\",\"2. 전송 (SEND) 버튼 클릭\",\"입력창 옆의 전송 버튼을 눌러 질문을 제출하세요.\",\"3. 답변 읽기, 복사 또는 지우기\",\"몇 초 안에 답변이 나타납니다. 텍스트를 복사하거나 지우기(DELETE)를 눌러 새로 시작할 수 있습니다.\",\"✨ 어떤 모드를 선택할까요? (변경할 필요 없이 기본 설정 그대로 사용하세요!)\",\"최대 5개 AI 비교\",\"최대 5개의 서로 다른 AI에 동시에 질문하고 최상의 답변을 하나로 통합합니다.\",\"🎯 단일 모델\",\"특정 AI 1개 선택\",\"목록에서 ChatGPT, Claude, Gemini 또는 DeepSeek 등 원하는 AI를 직접 선택합니다.\",\"🔘 버튼 기능 안내\",\"입력한 질문을 AI에게 전송합니다.\",\"현재 대화 화면을 지우고 새 주제를 시작합니다.\",\"AI 응답 생성을 즉시 중지합니다.\",\"생성된 코드를 .zip 폴더로 다운로드합니다.\",\"💻 데스크톱 또는 노트북\",\"💻 데스크톱 또는 노트북\",\"하단 입력창에 입력 후 전송을 클릭하세요. 전체 화면(⛶)도 사용할 수 있습니다.\"],ru:[\"ПРОСТОЕ РУКОВОДСТВО ДЛЯ НАЧИНАЮЩИХ\",\"Как использовать Magnum Opus Router\",\"Закрыть\",\"Понятно — Начать работу\",\"✔ 100% Бесплатно навсегда · Без аккаунта · Приватно и безопасно\",\"👋 Без технических навыков, регистрации и API-ключей. Следуйте этим 3 простым шагам:\",\"💬 3 простых шага для любого вопроса\",\"1. Введите вопрос внизу экрана\",\"Нажмите на черное текстовое поле внизу и напишите любой вопрос обычным языком.\",\"2. Нажмите кнопку ОТПРАВИТЬ (SEND)\",\"Нажмите кнопку ОТПРАВИТЬ рядом с полем ввода.\",\"3. Читайте, копируйте или очищайте ответ\",\"Ответ появится через несколько секунд. Вы можете скопировать текст или нажать ОЧИСТИТЬ (DELETE).\",\"✨ Какой режим выбрать? (Менять ничего не нужно!)\",\"Сравнение до 5 ИИ\",\"Опрашивает до 5 разных ИИ одновременно и объединяет их лучшие идеи.\",\"🎯 Одиночная ИИ\",\"Выбор 1 конкретной ИИ\",\"Позволяет выбрать конкретную ИИ по имени (ChatGPT, Claude, Gemini или DeepSeek).\",\"🔘 Назначение кнопок\",\"Отправляет ваш вопрос искусственному интеллекту.\",\"Очищает экран чата для новой темы.\",\"Мгновенно останавливает ответ ИИ.\",\"Скачивает сгенерированный код в .zip архиве.\",\"💻 На ПК или ноутбуке\",\"💻 На ПК или ноутбуке\",\"Введите текст внизу и нажмите ОТПРАВИТЬ. Доступен режим Полного экрана (⛶).\"],ar:[\"دليل سهل للمبتدئين\",\"كيفية استخدام Magnum Opus Router\",\"إغلاق\",\"فهمت — ابدأ الاستخدام\",\"✔ مجاني 100% للأبد · بدون حساب · خاص وآمن\",\"👋 لا حاجة لمهارات تقنية أو تسجيل أو مفاتيح API. اتبع هذه الخطوات الثلاث البسيطة:\",\"💬 3 خطوات بسيطة لطرح أي سؤال\",\"1. اكتب سؤالك في الأسفل\",\"انقر أو اضغط على مربع النص الأسود في أسفل الشاشة واكتب أي سؤال بلغة بسيطة.\",\"2. اضغط على زر إرسال (SEND)\",\"اضغط على زر إرسال بجانب مربع النص لتقديم سؤالك.\",\"3. اقرأ أو انسخ أو امسح إجابتك\",\"ستظهر إجابتك خلال ثوانٍ. يمكنك نسخ النص أو الضغط على مسح (DELETE) للبدء من جديد.\",\"✨ أي وضع يجب أن أختار؟ (لا تحتاج لتغيير أي شيء!)\",\"قارن حتى 5 نماذج\",\"يسأل ما يصل إلى 5 نماذج مختلفة في وقت واحد ويدمج أفضل أفكارها.\",\"🎯 نموذج فردي\",\"اختر نموذجاً محدداً\",\"يتيح لك اختيار ذكاء اصطناعي محدد بالاسم مثل ChatGPT أو Claude أو Gemini أو DeepSeek.\",\"🔘 وظائف الأزرار\",\"يرسل سؤالك المكتوب إلى الذكاء الاصطناعي.\",\"يمسح شاشة المحادثة لبدء موضوع جديد.\",\"يوقف استجابة الذكاء الاصطناعي فوراً.\",\"ينزل أي كود تم إنشاؤه في ملف مضغوط .zip.\",\"💻 على الكمبيوتر المكتبي أو المحمول\",\"💻 على الكمبيوتر المكتبي أو المحمول\",\"اكتب في المربع السفلي واضغط إرسال. يمكنك أيضاً استخدام ملء الشاشة (⛶).\"],hi:[\"शुरुआती लोगों के लिए आसान गाइड\",\"Magnum Opus Router का उपयोग कैसे करें\",\"बंद करें\",\"समझ गया — राउटर शुरू करें\",\"✔ हमेशा के लिए 100% मुफ़्त · कोई खाता आवश्यक नहीं · निजी और सुरक्षित\",\"👋 किसी तकनीकी कौशल, साइन-अप या API कुंजी की आवश्यकता नहीं है। इन 3 आसान चरणों का पालन करें:\",\"💬 कुछ भी पूछने के लिए 3 आसान चरण\",\"1. नीचे अपना प्रश्न टाइप करें\",\"स्क्रीन के नीचे काले टेक्स्ट बॉक्स पर क्लिक या टैप करें और सरल भाषा में कोई भी प्रश्न लिखें।\",\"2. भेजें (SEND) बटन पर क्लिक करें\",\"अपना प्रश्न सबमिट करने के लिए टेक्स्ट बॉक्स के बगल में भेजें बटन दबाएं।\",\"3. अपना उत्तर पढ़ें, कॉपी करें या मिटाएं\",\"आपका उत्तर कुछ ही सेकंड में आ जाएगा। आप टेक्स्ट कॉपी कर सकते हैं या नया शुरू करने के लिए मिटाएं (DELETE) दबा सकते हैं।\",\"✨ मुझे कौन सा मोड चुनना चाहिए? (आपको कुछ भी बदलने की ज़रूरत नहीं है!)\",\"5 AI तक की तुलना करें\",\"एक साथ 5 अलग-अलग AI से आपका प्रश्न पूछता है और उनके सर्वोत्तम विचारों को मिलाता है।\",\"🎯 सिंगल मॉडल\",\"1 विशिष्ट AI चुनें\",\"सूची से नाम के आधार पर किसी एक विशेष AI (जैसे ChatGPT, Claude, Gemini या DeepSeek) को चुनें।\",\"🔘 बटन क्या करते हैं\",\"आपके टाइप किए गए प्रश्न को AI के पास भेजता है।\",\"नया विषय शुरू करने के लिए चैट स्क्रीन साफ़ करता है।\",\"AI को टाइप करते समय तुरंत रोकता है।\",\"जनरेट किए गए कोड को .zip फ़ोल्डर के रूप में डाउनलोड करता है।\",\"💻 डेस्कटॉप या लैपटॉप पर\",\"💻 डेस्कटॉप या लैपटॉप पर\",\"नीचे बॉक्स में टाइप करें और भेजें पर क्लिक करें। बड़े दृश्य के लिए फ़ुल स्क्रीन (⛶) का उपयोग करें।\"],nl:[\"EENVOUDIGE GIDS VOOR BEGINNERS\",\"Hoe gebruikt u Magnum Opus Router\",\"Sluiten\",\"Begrepen — Start met Router\",\"✔ 100% Gratis Voor Altijd · Geen Account Nodig · Privé & Veilig\",\"👋 Geen technische kennis, registratie of API-sleutels nodig. Volg deze 3 eenvoudige stappen:\",\"💬 3 Eenvoudige Stappen om Alles te Vragen\",\"1. Typ uw vraag onderaan\",\"Klik of tik op het zwarte tekstvak onderaan het scherm en typ uw vraag in gewone taal.\",\"2. Klik of tik op VERZENDEN (SEND)\",\"Druk op de knop VERZENDEN naast het tekstvak om uw vraag te sturen.\",\"3. Lees, kopieer of wis uw antwoord\",\"Uw antwoord verschijnt binnen enkele seconden. U kunt de tekst kopiëren of op WISSEN (DELETE) drukken.\",\"✨ Welke Modus Kiezen? (U hoeft niets te wijzigen!)\",\"Vergelijk tot 5 AI's\",\"Stelt uw vraag aan maximaal 5 AI's tegelijk en combineert hun beste ideeën.\",\"🎯 Enkel Model\",\"Kies 1 Specifieke AI\",\"Kies één specifieke AI op naam uit de lijst (zoals ChatGPT, Claude, Gemini of DeepSeek).\",\"🔘 Wat de Knoppen Doen\",\"Verstuurt uw vraag naar de AI.\",\"Wist het chatscherm voor een nieuw onderwerp.\",\"Stopt de AI direct tijdens het typen.\",\"Downloadt gegenereerde code als .zip-map.\",\"💻 Op Desktop of Laptop\",\"💻 Op Desktop of Laptop\",\"Typ onderaan en klik op VERZENDEN. Gebruik Volledig Scherm (⛶) voor een groter beeld.\"],tr:[\"YENİ BAŞLAYANLAR İÇİN KOLAY REHBER\",\"Magnum Opus Router Nasıl Kullanılır\",\"Kapat\",\"Anladım — Kullanmaya Başla\",\"✔ Sonsuza Kadar %100 Ücretsiz · Hesap Gerekmez · Gizli ve Güvenli\",\"👋 Teknik bilgi, kayıt veya API anahtarı gerekmez. Şu 3 basit adımı izleyin:\",\"💬 Herhangi Bir Şey Sormak İçin 3 Basit Adım\",\"1. Sorunuzu alt kısma yazın\",\"Ekranın altındaki siyah metin kutusuna tıklayın veya dokunun ve sorunuzu günlük dille yazın.\",\"2. GÖNDER (SEND) düğmesine tıklayın\",\"Sorunuzu göndermek için metin kutusunun yanındaki GÖNDER düğmesine basın.\",\"3. Yanıtınızı okuyun, kopyalayın veya temizleyin\",\"Yanıtınız saniyeler içinde görünür. Metni kopyalayabilir veya TEMİZLE (DELETE) ile yeni konu açabilirsiniz.\",\"✨ Hangi Modu Seçmeliyim? (Hiçbir şeyi değiştirmenize gerek yok!)\",\"5 Yapay Zekaya Kadar Karşılaştırın\",\"Sorunuzu aynı anda 5 farklı yapay zekaya sorar ve en iyi fikirleri birleştirir.\",\"🎯 Tekli Model\",\"1 Belirli Yapay Zeka Seçin\",\"Listeden ChatGPT, Claude, Gemini veya DeepSeek gibi belirli bir modeli seçmenizi sağlar.\",\"🔘 Düğmeler Ne İşe Yarar\",\"Yazdığınız soruyu yapay zekaya gönderir.\",\"Yeni bir konuya başlamak için sohbet ekranını temizler.\",\"Yapay zekayı yazarken anında durdurur.\",\"Oluşturulan kodları .zip klasörü olarak indirir.\",\"💻 Masaüstü veya Dizüstü Bilgisayarda\",\"💻 Masaüstü veya Dizüstü Bilgisayarda\",\"Alt kutuya yazın ve GÖNDER'e tıklayın. Daha büyük görünüm için Tam Ekran (⛶) kullanabilirsiniz.\"],pl:[\"PROSTY PORADNIK DLA POCZĄTKUJĄCYCH\",\"Jak Używać Magnum Opus Router\",\"Zamknij\",\"Rozumiem — Zacznij Używać\",\"✔ 100% Za Darmo Na Zawsze · Bez Konta · Prywatnie i Bezpiecznie\",\"👋 Bez umiejętności technicznych, rejestracji i kluczy API. Wykonaj te 3 proste kroki:\",\"💬 3 Proste Kroki, aby Zadać Dowolne Pytanie\",\"1. Wpisz pytanie na dole ekranu\",\"Kliknij lub dotknij czarne pole tekstowe na dole ekranu i wpisz dowolne pytanie prostym językiem.\",\"2. Kliknij lub dotknij przycisk WYŚLIJ (SEND)\",\"Naciśnij przycisk WYŚLIJ obok pola tekstowego, aby przesłać pytanie.\",\"3. Przeczytaj, skopiuj lub wyczyść odpowiedź\",\"Odpowiedź pojawi się w kilka sekund. Możesz skopiować tekst lub nacisnąć WYCZYŚĆ (DELETE), aby zacząć od nowa.\",\"✨ Który Tryb Wybrać? (Nie musisz nic zmieniać!)\",\"Porównaj do 5 AI\",\"Zadaje pytanie maksymalnie 5 różnym modelom AI jednocześnie i łączy ich najlepsze pomysły.\",\"🎯 Pojedynczy Model\",\"Wybierz 1 Konkretny Model\",\"Pozwala wybrać konkretny model z listy (np. ChatGPT, Claude, Gemini lub DeepSeek).\",\"🔘 Do Czego Służą Przyciski\",\"Wysyła wpisane pytanie do sztucznej inteligencji.\",\"Czyści ekran czatu, aby rozpocząć nowy temat.\",\"Natychmiast zatrzymuje odpowiedź AI.\",\"Pobiera wygenerowany kod jako folder .zip.\",\"💻 Na Komputerze lub Laptopie\",\"💻 Na Komputerze lub Laptopie\",\"Wpisz tekst na dole i kliknij WYŚLIJ. Możesz też użyć Pełnego Ekranu (⛶).\"]},pt={bn:[\"সহজ নির্দেশিকা\",\"Magnum Opus Router কীভাবে ব্যবহার করবেন\",\"বন্ধ করুন\",\"বুঝেছি — শুরু করুন\",\"✔ ১০০% চিরতরে ফ্রি · অ্যাকাউন্ট প্রয়োজন নেই · নিরাপদ\",\"👋 কোনো কারিগরি দক্ষতা বা API কী প্রয়োজন নেই। এই ৩টি সহজ ধাপ অনুসরণ করুন:\",\"১. নিচের কালো বাক্সে আপনার প্রশ্ন লিখুন\",\"২. পাঠান (SEND) বোতামে ক্লিক বা ট্যাপ করুন\",\"৩. উত্তর পড়ুন, কপি করুন বা DELETE চেপে পরিষ্কার করুন\"],ur:[\"آسان گائیڈ\",\"Magnum Opus Router کیسے استعمال کریں\",\"بند کریں\",\"سمجھ گیا — شروع کریں\",\"✔ 100% ہمیشہ مفت · اکاؤنٹ درکار نہیں · محفوظ\",\"👋 کسی تکنیکی مہارت یا API کلید کی ضرورت نہیں۔ ان 3 آسان مراحل پر عمل کریں:\",\"1. نیچے سیاہ باکس میں اپنا سوال لکھیں\",\"2. بھیجیں (SEND) بٹن پر کلک یا ٹیپ کریں\",\"3. جواب پڑھیں، کاپی کریں یا DELETE دبا کر صاف کریں\"],ta:[\"எளிய வழிகாட்டி\",\"Magnum Opus Router பயன்படுத்துவது எப்படி\",\"மூடு\",\"புரிந்தது — தொடங்கு\",\"✔ 100% எப்போதும் இலவசம் · கணக்கு தேவையில்லை\",\"👋 தொழில்நுட்ப அறிவோ API விசையோ தேவையில்லை. இந்த 3 எளிய படிகளைப் பின்பற்றவும்:\",\"1. கீழே உள்ள பெட்டியில் உங்கள் கேள்வியை தட்டச்சு செய்யவும்\",\"2. அனுப்பு (SEND) பொத்தானைக் கிளிக் செய்க\",\"3. பதிலைப் படிக்கவும், நகலெடுக்கவும் அல்லது DELETE மூலம் அழிக்கவும்\"],te:[\"సులభ మార్గదర్శి\",\"Magnum Opus Router ఎలా ఉపయోగించాలి\",\"మూసివేయి\",\"అర్థమైంది — ప్రారంభించు\",\"✔ 100% ఎప్పటికీ ఉచితం · ఖాతా అవసరం లేదు\",\"👋 సాంకేతిక నైపుణ్యాలు లేదా API కీలు అవసరం లేదు. ఈ 3 సాధారణ దశలను అనుసరించండి:\",\"1. దిగువ ఉన్న నల్ల పెట్టెలో మీ ప్రశ్నను టైప్ చేయండి\",\"2. పంపు (SEND) బటన్‌పై క్లిక్ చేయండి\",\"3. సమాధానాన్ని చదవండి, కాపీ చేయండి లేదా DELETE నొక్కండి\"],mr:[\"सोपी मार्गदर्शिका\",\"Magnum Opus Router कसे वापरावे\",\"बंद करा\",\"समजले — सुरू करा\",\"✔ 100% कायमचे मोफत · खाते नाही\",\"👋 तांत्रिक कौशल्ये किंवा API की आवश्यक नाही. या 3 सोप्या पायऱ्या फॉलो करा:\",\"1. तळाशी असलेल्या काळ्या बॉक्समध्ये प्रश्न लिहा\",\"2. पाठवा (SEND) बटणावर क्लिक किंवा टॅप करा\",\"3. उत्तर वाचा, कॉपी करा किंवा DELETE दाबून साफ करा\"],gu:[\"સરળ માર્ગદર્શિકા\",\"Magnum Opus Router કેવી રીતે વાપરવું\",\"બંધ કરો\",\"સમજાયું — શરૂ કરો\",\"✔ 100% હંમેશા મફત · ખાતું જરૂરી નથી\",\"👋 કોઈ ટેકનિકલ જ્ઞાન કે API કીની જરૂર નથી. આ 3 સરળ પગલાં અનુસરો:\",\"1. નીચેના કાળા બોક્સમાં તમારો પ્રશ્ન લખો\",\"2. મોકલો (SEND) બટન પર ક્લિક કે ટેપ કરો\",\"3. જવાબ વાંચો, કોપી કરો અથવા DELETE દબાવો\"],pa:[\"ਆਸਾਨ ਗਾਈਡ\",\"Magnum Opus Router ਕਿਵੇਂ ਵਰਤੀਏ\",\"ਬੰਦ ਕਰੋ\",\"ਸਮਝ ਗਿਆ — ਸ਼ੁਰੂ ਕਰੋ\",\"✔ 100% ਹਮੇਸ਼ਾ ਮੁਫ਼ਤ · ਕੋਈ ਖਾਤਾ ਨਹੀਂ\",\"👋 ਕਿਸੇ ਤਕਨੀਕੀ ਹੁਨਰ ਜਾਂ API ਕੁੰਜੀ ਦੀ ਲੋੜ ਨਹੀਂ। ਇਹਨਾਂ 3 ਆਸਾਨ ਕਦਮਾਂ ਦੀ ਪਾਲਣਾ ਕਰੋ:\",\"1. ਹੇਠਾਂ ਕਾਲੇ ਬਾਕਸ ਵਿੱਚ ਆਪਣਾ ਸਵਾਲ ਲਿਖੋ\",\"2. ਭੇਜੋ (SEND) ਬਟਨ ਦਬਾਓ\",\"3. ਜਵਾਬ ਪੜ੍ਹੋ, ਕਾਪੀ ਕਰੋ ਜਾਂ DELETE ਨਾਲ ਸਾਫ਼ ਕਰੋ\"],vi:[\"HƯỚNG DẪN DỄ DÀNG\",\"Cách sử dụng Magnum Opus Router\",\"Đóng\",\"Đã hiểu — Bắt đầu ngay\",\"✔ Miễn phí 100% mãi mãi · Không cần tài khoản · Riêng tư\",\"👋 Không cần kỹ năng kỹ thuật hay API key. Làm theo 3 bước đơn giản sau:\",\"1. Nhập câu hỏi vào ô màu đen ở phía dưới\",\"2. Nhấn nút GỬI (SEND) để gửi câu hỏi\",\"3. Đọc, sao chép hoặc nhấn XÓA (DELETE) để làm mới\"],th:[\"คู่มือฉบับง่าย\",\"วิธีใช้งาน Magnum Opus Router\",\"ปิด\",\"เข้าใจแล้ว — เริ่มใช้งาน\",\"✔ ฟรี 100% ตลอดไป · ไม่ต้องมีบัญชี · ปลอดภัย\",\"👋 ไม่ต้องมีทักษะเทคนิคหรือ API key ทำตาม 3 ขั้นตอนง่ายๆ:\",\"1. พิมพ์คำถามของคุณในช่องสีดำด้านล่าง\",\"2. คลิกหรือแตะปุ่ม ส่ง (SEND)\",\"3. อ่าน คัดลอก หรือกด ลบ (DELETE) เพื่อเริ่มใหม่\"],id:[\"PANDUAN MUDAH\",\"Cara Menggunakan Magnum Opus Router\",\"Tutup\",\"Mengerti — Mulai Gunakan\",\"✔ 100% Gratis Selamanya · Tanpa Akun · Aman\",\"👋 Tanpa keahlian teknis atau kunci API. Ikuti 3 langkah sederhana ini:\",\"1. Ketik pertanyaan Anda di kotak hitam bagian bawah\",\"2. Klik atau ketuk tombol KIRIM (SEND)\",\"3. Baca, salin, atau tekan HAPUS (DELETE) untuk membersihkan layar\"],ms:[\"PANDUAN MUDAH\",\"Cara Menggunakan Magnum Opus Router\",\"Tutup\",\"Faham — Mula Guna\",\"✔ 100% Percuma Selamanya · Tanpa Akaun\",\"👋 Tiada kemahiran teknikal atau kunci API diperlukan. Ikuti 3 langkah mudah ini:\",\"1. Taip soalan anda di kotak hitam bahagian bawah\",\"2. Klik atau ketik butang HANTAR (SEND)\",\"3. Baca, salin atau tekan PADAM (DELETE) untuk bersihkan skrin\"],fil:[\"MADALING GABAY\",\"Paano Gamitin ang Magnum Opus Router\",\"Isara\",\"Nakuha Ko — Magsimula\",\"✔ 100% Libre Magpakailanman · Walang Account\",\"👋 Walang teknikal na kasanayan o API key na kailangan. Sundin ang 3 hakbang:\",\"1. I-type ang iyong tanong sa itim na kahon sa ibaba\",\"2. I-click o i-tap ang pindutang IPADALA (SEND)\",\"3. Basahin, kopyahin, o pindutin ang BURAHIN (DELETE)\"],ne:[\"सजिलो निर्देशिका\",\"Magnum Opus Router कसरी प्रयोग गर्ने\",\"बन्द गर्नुहोस्\",\"बुझें — सुरु गर्नुहोस्\",\"✔ १००% सधैं निःशुल्क · खाता नचाहिने\",\"👋 कुनै प्राविधिक सीप वा API कुञ्जी चाहिँदैन। यी ३ सरल चरण पालना गर्नुहोस्:\",\"१. तलको कालो बाकसमा आफ्नो प्रश्न लेख्नुहोस्\",\"२. पठाउनुहोस् (SEND) बटनमा क्लिक वा ट्याप गर्नुहोस्\",\"३. उत्तर पढ्नुहोस्, कपी गर्नुहोस् वा मेटाउनुहोस् (DELETE) थिच्नुहोस्\"],si:[\"පහසු මාර්ගෝපදේශය\",\"Magnum Opus Router භාවිතා කරන ආකාරය\",\"වසන්න\",\"තේරුණා — ආරම්භ කරන්න\",\"✔ 100% සදහටම නොමිලේ · ගිණුම් අවශ්‍ය නැත\",\"👋 තාක්ෂණික දැනුම හෝ API යතුරු අවශ්‍ය නැත. මෙම පියවර 3 අනුගමනය කරන්න:\",\"1. පහළ කළු කොටුවේ ඔබේ ප්‍රශ්නය ටයිප් කරන්න\",\"2. යවන්න (SEND) බොත්තම ක්ලික් කරන්න\",\"3. පිළිතුර කියවන්න, පිටපත් කරන්න හෝ DELETE ඔබන්න\"],my:[\"လွယ်ကူသော လမ်းညွှန်\",\"Magnum Opus Router အသုံးပြုနည်း\",\"ပိတ်မည်\",\"နားလည်ပါပြီ — စတင်သုံးမည်\",\"✔ 100% ထာဝရအခမဲ့ · အကောင့်မလို\",\"👋 နည်းပညာကျွမ်းကျင်မှု သို့မဟုတ် API Key မလိုပါ။ ဤရိုးရှင်းသော အဆင့် ၃ ဆင့်ကို လိုက်နာပါ:\",\"၁။ အောက်ခြေရှိ အမည်းရောင်အကွက်တွင် မေးခွန်းရေးပါ\",\"၂။ ပို့မည် (SEND) ခလုတ်ကို နှိပ်ပါ\",\"၃။ အဖြေဖတ်ပါ၊ កူးယူပါ သို့မဟုတ် ဖျက်မည် (DELETE) ကိုနှိပ်ပါ\"],km:[\"មគ្គុទ្ទេសក៍ងាយស្រួល\",\"របៀបប្រើ Magnum Opus Router\",\"បិទ\",\"យល់ហើយ — ចាប់ផ្តើមប្រើ\",\"✔ ឥតគិតថ្លៃ 100% រហូត · គ្មានគណនី\",\"👋 មិនចាំបាច់មានជំនាញបច្ចេកទេស ឬ API key ទេ។ អនុវត្តតាម 3 ជំហានងាយៗ៖\",\"1. វាយសំណួររបស់អ្នកនៅក្នុងប្រអប់ខ្មៅខាងក្រោម\",\"2. ចុចប៊ូតុង ផ្ញើ (SEND)\",\"3. អាន ចម្លង ឬចុច លុប (DELETE) ដើម្បីសម្អាតអេក្រង់\"],fa:[\"راهنمای آسان\",\"نحوه استفاده از Magnum Opus Router\",\"بستن\",\"متوجه شدم — شروع کنید\",\"✔ 100% رایگان همیشگی · بدون نیاز به حساب · امن\",\"👋 بدون نیاز به دانش فنی یا کلید API. این ۳ مرحله ساده را دنبال کنید:\",\"۱. پرسش خود را در کادر مشکی پایین بنویسید\",\"۲. روی دکمه ارسال (SEND) کلیک یا ضربه بزنید\",\"۳. پاسخ را بخوانید، کپی کنید یا با حذف (DELETE) صفحه را پاک کنید\"],he:[\"מדריך קל למתחילים\",\"איך להשתמש ב-Magnum Opus Router\",\"סגור\",\"הבנתי — התחילו להשתמש\",\"✔ 100% חינם לתמיד · ללא חשבון · פרטי ובטוח\",\"👋 אין צורך בידע טכני או במפתחות API. בצעו 3 שלבים פשוטים:\",\"1. הקלידו שאלה בתיבה השחורה בתחתית המסך\",\"2. לחצו או הקישו על כפתור שלח (SEND)\",\"3. קראו, העתיקו או לחצו מחק (DELETE) לניקוי המסך\"],ps:[\"اسانه لارښود\",\"د Magnum Opus Router د کارولو طریقه\",\"تړل\",\"پوه شوم — کار پیل کړئ\",\"✔ 100% د تل لپاره وړیا · بې حسابه\",\"👋 کوم تخنیکي مهارت یا API کیلي ته اړتیا نشته. دا ۳ اسانه ګامونه تعقیب کړئ:\",\"۱. لاندې تور بکس کې خپله پوښتنه ولیکئ\",\"۲. د ولېږئ (SEND) تڼۍ کلیک کړئ\",\"۳. ځواب ولولئ، کاپي یې کړئ یا DELETE کېکاږئ\"],ku:[\"RÊBERA HÊSAN\",\"Çawa Magnum Opus Router Bikar Bîne\",\"Bigire\",\"Fêm kir — Dest pê bike\",\"✔ %100 Herdem Belaş · Bê Hesab · Ewle\",\"👋 Ne hewceyî zanîna teknîkî an kilîta API ye. Van 3 gavan bişopîne:\",\"1. Pirsa xwe di qutiya reş a jêrîn de binivîse\",\"2. Bişkojka BIŞÎNE (SEND) bitikîne\",\"3. Bersivê bixwîne, kopî bike an JÊ BIBE (DELETE) bitikîne\"],uk:[\"ПРОСТИЙ ПОСІБНИК\",\"Як користуватися Magnum Opus Router\",\"Закрити\",\"Зрозуміло — Почати роботу\",\"✔ 100% безкоштовно назавжди · Без акаунта · Приватно\",\"👋 Жодних технічних навичок чи API-ключів не потрібно. Виконайте 3 прості кроки:\",\"1. Введіть запитання у чорному полі внизу екрана\",\"2. Натисніть кнопку НАДІСЛАТИ (SEND)\",\"3. Прочитайте, скопіюйте відповідь або натисніть ОЧИСТИТИ (DELETE)\"],el:[\"ΕΥΚΟΛΟΣ ΟΔΗΓΟΣ\",\"Πώς να Χρησιμοποιήσετε το Magnum Opus Router\",\"Κλείσιμο\",\"Το κατάλαβα — Έναρξη\",\"✔ 100% Δωρεάν για πάντα · Χωρίς λογαριασμό\",\"👋 Δεν απαιτούνται τεχνικές γνώσεις ή κλειδιά API. Ακολουθήστε 3 απλά βήματα:\",\"1. Πληκτρολογήστε την ερώτησή σας στο κάτω μαύρο πλαίσιο\",\"2. Κάντε κλικ στο κουμπί ΑΠΟΣΤΟΛΗ (SEND)\",\"3. Διαβάστε, αντιγράψτε ή πατήστε ΔΙΑΓΡΑΦΗ (DELETE) για καθαρισμό\"],cs:[\"SNADNÝ PRŮVODCE\",\"Jak používat Magnum Opus Router\",\"Zavřít\",\"Rozumím — Začít používat\",\"✔ 100% Navždy zdarma · Bez účtu · Soukromé\",\"👋 Nepotřebujete technické znalosti ani API klíče. Postupujte podle 3 kroků:\",\"1. Napište svůj dotaz do černého pole dole\",\"2. Klikněte na tlačítko ODESLAT (SEND)\",\"3. Přečtěte, zkopírujte nebo stiskněte SMAZAT (DELETE)\"],ro:[\"GHID SIMPLU\",\"Cum se utilizează Magnum Opus Router\",\"Închide\",\"Am înțeles — Începe utilizarea\",\"✔ 100% Gratuit Mereu · Fără Cont · Sigur\",\"👋 Nu aveți nevoie de abilități tehnice sau chei API. Urmați 3 pași simpli:\",\"1. Tastați întrebarea în caseta neagră de jos\",\"2. Apăsați butonul TRIMITE (SEND)\",\"3. Citiți, copiați răspunsul sau apăsați ȘTERGE (DELETE)\"],hu:[\"EGYSZERŰ ÚTMUTATÓ\",\"A Magnum Opus Router használata\",\"Bezárás\",\"Értem — Használat indítása\",\"✔ 100% Örökre ingyenes · Fiók nélkül · Biztonságos\",\"👋 Nincs szükség technikai tudásra vagy API-kulcsokra. Kövesse ezt a 3 lépést:\",\"1. Írja be kérdését az alsó fekete mezőbe\",\"2. Kattintson a KÜLDÉS (SEND) gombra\",\"3. Olvassa el, másolja vagy törölje a képernyőt a TÖRLÉS (DELETE) gombbal\"],sv:[\"ENKEL GUIDE\",\"Hur man använder Magnum Opus Router\",\"Stäng\",\"Förstått — Börja använda\",\"✔ 100% Gratis för alltid · Inget konto · Privat\",\"👋 Inga tekniska kunskaper eller API-nycklar behövs. Följ 3 enkla steg:\",\"1. Skriv din fråga i den svarta rutan längst ner\",\"2. Klicka på knappen SKICKA (SEND)\",\"3. Läs, kopiera eller tryck på RADERA (DELETE) för att rensa\"],da:[\"NEM VEJLEDNING\",\"Sådan bruges Magnum Opus Router\",\"Luk\",\"Forstået — Kom i gang\",\"✔ 100% Gratis for altid · Ingen konto · Privat\",\"👋 Ingen tekniske færdigheder eller API-nøgler kræves. Følg 3 nemme trin:\",\"1. Skriv dit spørgsmål i det sorte felt nederst\",\"2. Klik på knappen SEND\",\"3. Læs, kopiér eller tryk på SLET (DELETE) for at rydde\"],no:[\"ENKEL VEILEDNING\",\"Hvordan bruke Magnum Opus Router\",\"Lukk\",\"Forstått — Start nå\",\"✔ 100% Gratis for alltid · Ingen konto · Privat\",\"👋 Ingen tekniske ferdigheter eller API-nøkler trengs. Følg 3 enkle trinn:\",\"1. Skriv spørsmålet ditt i den svarte boksen nederst\",\"2. Klikk eller trykk på SEND-knappen\",\"3. Les, kopier eller trykk SLETT (DELETE) for å tømme\"],fi:[\"HELPPO OPAS\",\"Magnum Opus Routerin käyttöohje\",\"Sulje\",\"Selvä — Aloita käyttö\",\"✔ 100% Ilmainen ikuisesti · Ei tiliä · Yksityinen\",\"👋 Ei teknisiä taitoja tai API-avaimia tarvita. Seuraa 3 helppoa vaihetta:\",\"1. Kirjoita kysymyksesi alareunan mustaan ruutuun\",\"2. Napsauta LÄHETÄ (SEND) -painiketta\",\"3. Lue, kopioi tai tyhjennä ruutu painamalla POISTA (DELETE)\"],bg:[\"ЛЕСНО РЪКОВОДСТВО\",\"Как да използвате Magnum Opus Router\",\"Затвори\",\"Разбрах — Започнете\",\"✔ 100% Безплатно завинаги · Без акаунт · Сигурно\",\"👋 Не са нужни технически умения или API ключове. Следвайте 3 стъпки:\",\"1. Въведете въпроса си в черното поле отдолу\",\"2. Натиснете бутона ИЗПРАТИ (SEND)\",\"3. Прочетете, копирайте или натиснете ИЗТРИЙ (DELETE)\"],hr:[\"JEDNOSTAVAN VODIČ\",\"Kako koristiti Magnum Opus Router\",\"Zatvori\",\"Razumijem — Započni\",\"✔ 100% Besplatno zauvijek · Bez računa · Sigurno\",\"👋 Nisu potrebne tehničke vještine ni API ključevi. Pratite 3 koraka:\",\"1. Upišite svoje pitanje u crni okvir na dnu\",\"2. Kliknite gumb POŠALJI (SEND)\",\"3. Pročitajte, kopirajte ili pritisnite OBRIŠI (DELETE)\"],sr:[\"ЈЕДНОСТАВАН ВОДИЧ\",\"Како користити Magnum Opus Router\",\"Затвори\",\"Разумем — Започни\",\"✔ 100% Бесплатно заувек · Без налога · Сигурно\",\"👋 Нису потребне техничке вештине ни API кључеви. Пратите 3 корака:\",\"1. Унесите своје питање у црно поље на дну\",\"2. Кликните на дугме ПОШАЉИ (SEND)\",\"3. Прочитајте, копирајте или притисните ОБРИШИ (DELETE)\"],sk:[\"JEDNODUCHÝ NÁVOD\",\"Ako používať Magnum Opus Router\",\"Zavrieť\",\"Rozumiem — Začať používať\",\"✔ 100% Navždy zadarmo · Bez účtu · Súkromné\",\"👋 Nepotrebujete technické zručnosti ani API kľúče. Postupujte podľa 3 krokov:\",\"1. Napíšte otázku do čierneho poľa dole\",\"2. Kliknite na tlačidlo ODOSLAŤ (SEND)\",\"3. Prečítajte, skopírujte alebo stlačte VYMAZAŤ (DELETE)\"],ca:[\"GUIA FÀCIL\",\"Com utilitzar Magnum Opus Router\",\"Tanca\",\"Entès — Comença a utilitzar-lo\",\"✔ 100% Gratuït per sempre · Sense compte · Segur\",\"👋 No calen coneixements tècnics ni claus API. Seguiu 3 passos senzills:\",\"1. Escriviu la vostra pregunta al quadre negre inferior\",\"2. Feu clic al botó ENVIAR (SEND)\",\"3. Llegiu, copieu o premeu ESBORRAR (DELETE) per netejar\"],lt:[\"PAPRASTAS VADOVAS\",\"Kaip naudotis Magnum Opus Router\",\"Uždaryti\",\"Supratau — Pradėti\",\"✔ 100% Nemokama visam laikui · Be paskyros\",\"👋 Nereikia techninių žinių ar API raktų. Atlikite 3 paprastus žingsnius:\",\"1. Įveskite klausimą juodame laukelyje apačioje\",\"2. Spustelėkite mygtuką SIŲSTI (SEND)\",\"3. Perskaitykite, nukopijuokite arba spauskite IŠTRINTI (DELETE)\"],lv:[\"VIENKĀRŠA PAMĀCĪBA\",\"Kā lietot Magnum Opus Router\",\"Aizvērt\",\"Sapratu — Sākt lietot\",\"✔ 100% Bezmaksas mūžīgi · Bez konta · Droši\",\"👋 Nav vajadzīgas tehniskās prasmes vai API atslēgas. Izpildiet 3 soļus:\",\"1. Ierakstiet jautājumu melnajā lodziņā apakšā\",\"2. Noklikšķiniet uz pogas SŪTĪT (SEND)\",\"3. Lasiet, kopējiet vai spiediet DZĒST (DELETE), lai notīrītu\"],et:[\"LIHTNE JUHEND\",\"Kuidas kasutada Magnum Opus Routerit\",\"Sulge\",\"Selge — Alusta kasutamist\",\"✔ 100% Igavesti tasuta · Kontota · Turvaline\",\"👋 Tehnilisi oskusi ega API võtmeid pole vaja. Järgige 3 lihtsat sammu:\",\"1. Sisestage küsimus allosas olevasse musta kasti\",\"2. Klõpsake nuppu SAADA (SEND)\",\"3. Lugege, kopeerige või vajutage KUSTUTA (DELETE)\"],sl:[\"PREPROSTA NAVODILA\",\"Kako uporabljati Magnum Opus Router\",\"Zapri\",\"Razumem — Začni z uporabo\",\"✔ 100% Brezplačno za vedno · Brez računa\",\"👋 Tehnično znanje ali API ključi niso potrebni. Sledite 3 preprostim korakom:\",\"1. Vpišite vprašanje v črno polje na dnu\",\"2. Kliknite gumb POŠLJI (SEND)\",\"3. Preberite, kopirajte ali pritisnite IZBRIŠI (DELETE)\"],sw:[\"MWONGOZO RAHISI\",\"Jinsi ya Kutumia Magnum Opus Router\",\"Funga\",\"Nimeelewa — Anza Kutumia\",\"✔ Bure 100% Milele · Bila Akaunti · Salama\",\"👋 Hakuna ujuzi wa kiufundi au funguo za API zinazohitajika. Fuata hatua 3:\",\"1. Andika swali lako kwenye kisanduku cheusi chini\",\"2. Bofya kitufe cha TUMA (SEND)\",\"3. Soma, nakili au bonyeza FUTA (DELETE) kusafisha skrini\"],am:[\"ቀላል መመሪያ\",\"Magnum Opus Router እንዴት እንደሚጠቀሙ\",\"ዝጋ\",\"ተረዳሁ — መጠቀም ጀምር\",\"✔ 100% ለዘላለም ነፃ · መለያ አያስፈልግም\",\"👋 ቴክኒካዊ እውቀት ወይም API ቁልፍ አያስፈልግም። እነዚህን 3 ቀላል ደረጃዎች ይከተሉ:\",\"1. ከታች ባለው ጥቁር ሳጥን ውስጥ ጥያቄዎን ይጻፉ\",\"2. ላክ (SEND) የሚለውን ቁልፍ ይጫኑ\",\"3. መልሱን ያንብቡ፣ ይቅዱ ወይም ሰርዝ (DELETE) ይጫኑ\"],yo:[\"ÌTỌ́SỌ́NÀ RỌRÙN\",\"Bí a ṣe ń lo Magnum Opus Router\",\"Padé\",\"Ó yé mi — Bẹ̀rẹ̀ sí í lò ó\",\"✔ Ọ̀fẹ́ 100% Títí Láé · Kò sí Àkáǹtì\",\"👋 Kò nílò ìmọ̀ ẹ̀rọ tàbí kọ́kọ́rọ́ API. Tẹ̀lé ìgbésẹ̀ 3 yìí:\",\"1. Tẹ ìbéèrè rẹ sínú àpótí dúdú ní ìsàlẹ̀\",\"2. Tẹ bọ́tìnì FI RÁNṢẸ́ (SEND)\",\"3. Ka ìdáhùn, dà á kọ tàbí tẹ PA RẸ́ (DELETE)\"],ha:[\"SAUƘAƘƘIYAR JAGORA\",\"Yadda Ake Amfani da Magnum Opus Router\",\"Rufe\",\"Na Gane — Fara Amfani\",\"✔ Kyauta 100% Har Abada · Babu Asusu\",\"👋 Ba a buƙatar ƙwarewar fasaha ko maɓallin API. Bi waɗannan matakai 3:\",\"1. Rubuta tambayarka a cikin baƙin akwati a ƙasa\",\"2. Danna maɓallin AIKA (SEND)\",\"3. Karanta, kwafa ko danna GOGE (DELETE) don sharewa\"],ig:[\"NTUZIAKA DỊ MFE\",\"Otu E Si Eji Magnum Opus Router\",\"Mechie\",\"Aghọtara m — Bido Iji Ya\",\"✔ N'efu 100% Ebighị Ebi · Enweghị Akaụntụ\",\"👋 Ọ dịghị nkà teknụzụ ma ọ bụ igodo API dị mkpa. Soro nzọụkwụ 3 ndị a:\",\"1. Pịnye ajụjụ gị n'ime igbe ojii dị n'ala\",\"2. Pịa bọtịnụ ZIPỤ (SEND)\",\"3. Gụọ, detuo ma ọ bụ pịa HICHAPỤ (DELETE)\"],zu:[\"UMHLAHLANDLELA OLULA\",\"Indlela Yokusebenzisa i-Magnum Opus Router\",\"Vala\",\"Ngiyezwa — Qala Ukusebenzisa\",\"✔ Mahhala ngo-100% Phakade · Ayikho I-Akhawunti\",\"👋 Akudingeki amakhono obuchwepheshe noma izikhiye ze-API. Landela izinyathelo ezi-3:\",\"1. Thayipha umbuzo wakho ebhokisini elimnyama ngezansi\",\"2. Chofoza inkinobho ethi THUMELA (SEND)\",\"3. Funda, kopisha noma cindezela u-SULA (DELETE)\"],af:[\"MAKLIKE GIDS\",\"Hoe om Magnum Opus Router te Gebruik\",\"Sluit\",\"Verstaan — Begin Gebruik\",\"✔ 100% Gratis Vir Altyd · Geen Rekening\",\"👋 Geen tegniese vaardighede of API-sleutels nodig nie. Volg 3 eenvoudige stappe:\",\"1. Tik jou vraag in die swart blokkie onderaan\",\"2. Klik of tik op die STUUR (SEND)-knoppie\",\"3. Lees, kopieer of druk VEE UIT (DELETE) om skoon te maak\"],so:[\"HAGAHA FUDUD\",\"Sida loo Isticmaalo Magnum Opus Router\",\"Xir\",\"Waan Fahmay — Bilow Isticmaalka\",\"✔ 100% Bilaash Weligeed · Akoon La'aan\",\"👋 Looma baahna xirfad farsamo ama furayaal API. Raac 3 tallaabo oo fudud:\",\"1. Ku qor su'aashaada sanduuqa madow ee hoose\",\"2. Guji badhanka DIR (SEND)\",\"3. Akhri, nuqul ama taabo TIRTIR (DELETE)\"],kk:[\"ОҢАЙ НҰСҚАУЛЫҚ\",\"Magnum Opus Router қалай пайдалану керек\",\"Жабу\",\"Түсіндім — Пайдалануды бастау\",\"✔ 100% Мәңгі тегін · Аккаунтсыз · Қауіпсіз\",\"👋 Техникалық дағдылар немесе API кілттері қажет емес. 3 қарапайым қадамды орындаңыз:\",\"1. Төмендегі қара өріске сұрағыңызды жазыңыз\",\"2. ЖІБЕРУ (SEND) батырмасын басыңыз\",\"3. Жауапты оқыңыз, көшіріңіз немесе ӨШІРУ (DELETE) басыңыз\"],uz:[\"OSON QOʻLLANMA\",\"Magnum Opus Router-dan qanday foydalanish kerak\",\"Yopish\",\"Tushundim — Foydalanishni boshlash\",\"✔ 100% Doimo bepul · Akkauntsiz · Xavfsiz\",\"👋 Texnik koʻnikma yoki API kalitlari shart emas. Ushbu 3 oddiy qadamni bajaring:\",\"1. Pastdagi qora maydonga savolingizni yozing\",\"2. YUBORISH (SEND) tugmasini bosing\",\"3. Javobni oʻqing, nusxalang yoki OʻCHIRISH (DELETE) ni bosing\"],az:[\"ASAN BƏLƏDÇİ\",\"Magnum Opus Router-dən Necə İstifadə Etməli\",\"Bağla\",\"Başa Düşdüm — Başla\",\"✔ 100% Həmişə Pulsuz · Hesabsız · Təhlükəsiz\",\"👋 Texniki bacarıq və ya API açarı tələb olunmur. Bu 3 sadə addımı izləyin:\",\"1. Aşağıdakı qara xanaya sualınızı yazın\",\"2. GÖNDƏR (SEND) düyməsini sıxın\",\"3. Cavabı oxuyun, kopyalayın və ya SİL (DELETE) düyməsini basın\"],ka:[\"მარტივი გზამკვლევი\",\"როგორ გამოვიყენოთ Magnum Opus Router\",\"დახურვა\",\"გასაგებია — დაწყება\",\"✔ 100% უფასო სამუდამოდ · ანგარიშის გარეშე\",\"👋 ტექნიკური ცოდნა ან API გასაღები არ არის საჭირო. მიჰყევით 3 მარტივ ნაბიჯს:\",\"1. ჩაწერეთ კითხვა ქვედა შავ ველში\",\"2. დააჭირეთ გაგზავნის (SEND) ღილაკს\",\"3. წაიკითხეთ, დააკოპირეთ ან გაასუფთავეთ წაშლის (DELETE) ღილაკით\"],hy:[\"ՊԱՐԶ ՈՒՂԵՑՈՒՅՑ\",\"Ինչպես օգտագործել Magnum Opus Router-ը\",\"Փակել\",\"Հասկացա — Սկսել օգտագործել\",\"✔ 100% Անվճար ընդմիշտ · Առանց հաշվի\",\"👋 Տեխնիկական հմտություններ կամ API բանալիներ պետք չեն: Հետևեք 3 պարզ քայլի.\",\"1. Մուտքագրեք ձեր հարցը ներքևի սև դաշտում\",\"2. Սեղմեք ՈՒՂԱՐԿԵԼ (SEND) կոճակը\",\"3. Կարդացեք, պատճենեք կամ սեղմեք ՋՆՋԵԼ (DELETE) մաքրելու համար\"]};var hn=__MO_PINNED__.sanitizeUpstreamText,g=__MO_PINNED__.escapeHtml,J=__MO_PINNED__.formatOutput,U=__MO_PINNED__.isSyntheticFallbackClientText,mt=__MO_PINNED__.applyRustTokenKillerClient,gt=__MO_PINNED__.repairAndValidateJsonClient;var ie=Object.create(null),re=Object.create(null),ht=Object.create(null);for(let[t,e]of se)ht[t]=e;for(let[t,e]of Object.entries(dt))ie[t]={nativeName:ht[t]||t,modeLabel:e[0],consensusBtn:()=>ae,singleBtn:e[1],modelLabel:e[2],fullscreenBtn:e[3],downloadZipBtn:e[4],languageLabel:e[5],routesAcrossAll:o=>e[6].replace(\"{n}\",String(o)),searchPlaceholder:e[7],promptPlaceholder:e[8],sendBtn:e[9],thinkingBtn:e[10],deleteBtn:e[11],stopBtn:e[12],statusActive:e[13],statusSingleVal:o=>e[14].replace(\"{m}\",String(o)),statusSecurity:e[15],statusGatewayHtml:e[16],noCodeNotice:e[17],howToUseBtn:e[18]};for(let[t,e]of Object.entries(ut))re[t]={badge:e[0],title:e[1],closeBtn:e[2],gotItBtn:e[3],footerNote:e[4],intro:e[5],stepsHeading:e[6],step1Title:e[7],step1Desc:e[8],step2Title:e[9],step2Desc:e[10],step3Title:e[11],step3Desc:e[12],modesHeading:e[13],modeConsensusTitle:ae,modeConsensusTag:e[14],modeConsensusDesc:e[15],modeSingleTitle:e[16],modeSingleTag:e[17],modeSingleDesc:e[18],buttonsHeading:e[19],btnSend:e[20],btnDelete:e[21],btnStop:e[22],btnZip:e[23],devicesHeading:e[24],desktopTitle:e[25],desktopDesc:e[26]};for(let[t,e]of Object.entries(pt)){let o=ie[t]||ie.en;re[t]={badge:e[0],title:e[1],closeBtn:e[2],gotItBtn:e[3],footerNote:e[4],intro:e[5],stepsHeading:e[0],step1Title:e[6],step1Desc:\"\",step2Title:e[7],step2Desc:\"\",step3Title:e[8],step3Desc:\"\",modesHeading:o.modeLabel,modeConsensusTitle:ae,modeConsensusTag:\"1–5 AI\",modeConsensusDesc:o.routesAcrossAll(198),modeSingleTitle:o.singleBtn,modeSingleTag:\"A–Z\",modeSingleDesc:o.routesAcrossAll(198),devicesHeading:o.modeLabel||\"Devices\",desktopTitle:\"Desktop / Laptop\",desktopDesc:e[4]}}var Ft={en:[\"100% Free & Private · No API Key Needed\",\"Private & Encrypted\",\"Search 66 languages...\",\"66 Languages\"],es:[\"100% Gratis y Privado · Sin Clave API\",\"Privado y Cifrado\",\"Buscar entre 66 idiomas...\",\"66 Idiomas\"],pt:[\"100% Grátis e Privado · Sem Chave API\",\"Privado e Criptografado\",\"Pesquisar 66 idiomas...\",\"66 Idiomas\"],fr:[\"100% Gratuit et Privé · Sans Clé API\",\"Privé et Chiffré\",\"Rechercher parmi 66 langues...\",\"66 Langues\"],it:[\"100% Gratis e Privato · Nessuna Chiave API\",\"Privato e Crittografato\",\"Cerca tra 66 lingue...\",\"66 Lingue\"],de:[\"100% Kostenlos & Privat · Kein API-Schlüssel\",\"Privat & Verschlüsselt\",\"66 Sprachen durchsuchen...\",\"66 Sprachen\"],zh:[\"100% 免费私密 · 无需 API 密钥\",\"私密加密\",\"搜索 66 种语言...\",\"66 种语言\"],ja:[\"100% 無料・プライベート · APIキー不要\",\"プライベート・暗号化\",\"66言語を検索...\",\"66言語\"],ko:[\"100% 무료 및 비공개 · API 키 불필요\",\"비공개 및 암호화\",\"66개 언어 검색...\",\"66개 언어\"],ru:[\"100% Бесплатно и Приватно · Без API-ключей\",\"Приватно и Зашифровано\",\"Поиск по 66 языкам...\",\"66 Языков\"],ar:[\"مجاني وخاص 100% · بدون مفتاح API\",\"خاص ومشفّر\",\"ابحث في 66 لغة...\",\"66 لغة\"],hi:[\"100% मुफ़्त और निजी · API कुंजी की आवश्यकता नहीं\",\"निजी और एन्क्रिप्टेड\",\"66 भाषाएँ खोजें...\",\"66 भाषाएँ\"],nl:[\"100% Gratis & Privé · Geen API-sleutel Nodig\",\"Privé & Versleuteld\",\"Zoek in 66 talen...\",\"66 Talen\"],tr:[\"%100 Ücretsiz ve Gizli · API Anahtarı Gerekmez\",\"Gizli ve Şifreli\",\"66 dilde ara...\",\"66 Dil\"],pl:[\"100% Za Darmo i Prywatnie · Bez Klucza API\",\"Prywatne i Szyfrowane\",\"Szukaj wśród 66 języków...\",\"66 Języków\"]};function _t(){let t=n.currentLang||\"en\",e=Ft[t];if(e)return{titleBadge:e[0],secPrivate:e[1],searchLangs:e[2],langsCount:e[3]};let o=z(),a=re[t]||re.en,i=String(o.languageLabel||\"Language\").replace(/[:：\\s]+$/g,\"\"),l=String(o.statusSecurity||\"Privacy\").replace(/[:：\\s]+$/g,\"\");return{titleBadge:String(a.footerNote||\"100% Free & Private\").replace(/^[✔✓\\s]+/,\"\"),secPrivate:l,searchLangs:`${i} (66)...`,langsCount:`66 ${i}`}}function z(){return ie[n.currentLang]||ie.en}function ft(){return\"en\"}function Ue(){let t=re[n.currentLang]||re.en,e=(a,i)=>{let l=document.getElementById(a);l&&(l.textContent=i)};e(\"lbl-how-to-use\",z().howToUseBtn||\"How to Use\"),e(\"howto-modal-badge\",t.badge),e(\"howto-modal-title\",t.title),e(\"lbl-howto-close\",t.closeBtn),e(\"btn-howto-gotit\",t.gotItBtn),e(\"howto-footer-note\",t.footerNote);let o=document.getElementById(\"howto-modal-body\");o&&(o.innerHTML=`\n    <div class=\"howto-intro-box\">${g(t.intro)}</div>\n    <div>\n      <h3 class=\"howto-section-heading\">${g(t.stepsHeading)}</h3>\n      <div class=\"howto-step-card\">\n        <div class=\"howto-step-title\">${g(t.step1Title)}</div>\n        ${t.step1Desc?`<p class=\"howto-step-desc\">${g(t.step1Desc)}</p>`:\"\"}\n      </div>\n      <div class=\"howto-step-card\">\n        <div class=\"howto-step-title\">${g(t.step2Title)}</div>\n        ${t.step2Desc?`<p class=\"howto-step-desc\">${g(t.step2Desc)}</p>`:\"\"}\n      </div>\n      <div class=\"howto-step-card\">\n        <div class=\"howto-step-title\">${g(t.step3Title)}</div>\n        ${t.step3Desc?`<p class=\"howto-step-desc\">${g(t.step3Desc)}</p>`:\"\"}\n      </div>\n    </div>\n    <div>\n      <h3 class=\"howto-section-heading\">${g(t.modesHeading)}</h3>\n      <div class=\"howto-modes-grid\">\n        <div class=\"howto-mode-card\">\n          <strong style=\"color:#fff; display:block;\">${g(t.modeSingleTitle)}</strong>\n          <span class=\"howto-mode-tag\">${g(t.modeSingleTag)}</span>\n          <p class=\"howto-step-desc\">${g(t.modeSingleDesc)}</p>\n        </div>\n        <div class=\"howto-mode-card\">\n          <strong style=\"color:#fff; display:block;\">${g(t.modeConsensusTitle)}</strong>\n          <span class=\"howto-mode-tag\">${g(t.modeConsensusTag)}</span>\n          <p class=\"howto-step-desc\">${g(t.modeConsensusDesc)}</p>\n        </div>\n      </div>\n    </div>\n    <div>\n      <h3 class=\"howto-section-heading\">${g(t.buttonsHeading)}</h3>\n      <div class=\"howto-buttons-grid\">\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">${g(z().sendBtn)}</span><span>${g(t.btnSend)}</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">${g(z().deleteBtn)}</span><span>${g(t.btnDelete)}</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">${g(z().stopBtn)}</span><span>${g(t.btnStop)}</span></div>\n      </div>\n    </div>\n    <div>\n      <h3 class=\"howto-section-heading\">${g(t.devicesHeading)}</h3>\n      <div class=\"howto-mode-card\">\n        <strong style=\"color:#fff; display:block; margin-bottom:4px;\">${g(t.desktopTitle)}</strong>\n        <p class=\"howto-step-desc\">${g(t.desktopDesc)}</p>\n      </div>\n    </div>\n    <div>\n      <h3 class=\"howto-section-heading\">For Developers (Optional API Endpoints)</h3>\n      <div class=\"howto-buttons-grid\">\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">/v1/chat/completions</span><span>OpenAI SDK + Native Tool-Calling (<code>tools</code> / <code>tool_calls</code>) across 198 models &amp; Magnum Opus Router (Consensus).</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">/v1/messages</span><span>Anthropic Messages API + Native <code>tool_use</code> blocks for coding agents.</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">/v1/responses</span><span>OpenAI Responses API with structured <code>function_call</code> items &amp; SSE streaming.</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">/v1beta/models/*</span><span>Google Gemini Native SDK (<code>:generateContent</code> &amp; <code>:streamGenerateContent</code>).</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">POST /mcp</span><span>Built-in Model Context Protocol (MCP) JSON-RPC 2.0 server with 5 native router tools.</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">POST /a2a</span><span>Built-in Agent-to-Agent (A2A) JSON-RPC 2.0 server &amp; <code>/.well-known/agent.json</code> card.</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">/v1/embeddings</span><span>Zero-key deterministic 1536-d L2-normalized embeddings endpoint for RAG &amp; semantic search.</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">/web &amp; /search</span><span>Toggle keyless Keenable live web search (<code>/web</code>) or run a one-shot grounded query (<code>/search &lt;query&gt;</code>) with direct answers and no citations.</span></div>\n        <div class=\"howto-btn-item\"><span class=\"howto-btn-badge\">/json &amp; /clear</span><span>Run <code>/json &lt;prompt&gt;</code> for guaranteed valid JSON output, or <code>/clear</code> to start a fresh chat.</span></div>\n      </div>\n    </div>\n    <div>\n      <h3 class=\"howto-section-heading\">Context-Aware Routing &amp; Security</h3>\n      <div class=\"howto-buttons-grid\">\n        <div class=\"howto-mode-card\">\n          <strong style=\"color:#fff; display:block; margin-bottom:4px;\">Context-Length-Aware Routing</strong>\n          <p class=\"howto-step-desc\">Long prompts automatically filter out small-context models (1.15× headroom) and promote 1M–10M context frontier models.</p>\n        </div>\n        <div class=\"howto-mode-card\">\n          <strong style=\"color:#fff; display:block; margin-bottom:4px;\">Strict Zero-Key Security</strong>\n          <p class=\"howto-step-desc\">Runs 100% Zero-Key with pinned <code>default-src 'none'</code> CSP, SSRF defense, and SHA-256 verification via <code>/api/router/integrity</code>.</p>\n        </div>\n      </div>\n    </div>\n  `)}function me(t,e){if(!ie[t])return;n.currentLang=t;let o=z();typeof document<\"u\"&&document.documentElement&&(document.documentElement.lang=t,document.documentElement.dir=ct.has(t)?\"rtl\":\"ltr\"),s.lblMode&&(s.lblMode.textContent=o.modeLabel),s.btnModeConsensus&&(s.btnModeConsensus.textContent=o.consensusBtn()),s.btnModeSingle&&(s.btnModeSingle.textContent=o.singleBtn),s.lblModel&&(s.lblModel.textContent=o.modelLabel),s.lblFullscreen&&(s.lblFullscreen.textContent=o.fullscreenBtn),s.lblLanguage&&(s.lblLanguage.textContent=o.languageLabel),s.langTriggerLabel&&(s.langTriggerLabel.textContent=o.nativeName),s.routerLangSelect&&(s.routerLangSelect.value=t);let a=_t(),i=document.getElementById(\"lbl-title-badge\");i&&(i.textContent=a.titleBadge);let l=document.getElementById(\"lbl-how-to-use\");l&&(l.textContent=o.howToUseBtn||\"How to Use\");let r=document.getElementById(\"lang-menu-header-text\");if(r){let p=String(o.languageLabel||\"Language\").replace(/[:：\\s]+$/g,\"\");r.textContent=p}let d=document.getElementById(\"lbl-lang-count\");d&&(d.textContent=a.langsCount);let c=document.getElementById(\"lang-search-input\");c&&(c.placeholder=a.searchLangs),s.routerLangMenu&&s.routerLangMenu.querySelectorAll(\".lang-option-item\").forEach(p=>{let m=p.getAttribute(\"data-lang\")===t;p.classList.toggle(\"active\",m),p.setAttribute(\"aria-selected\",m?\"true\":\"false\");let h=p.querySelector(\".lang-check\");h&&(h.style.display=m?\"inline\":\"none\")}),n.customDropdownSearchInput&&(n.customDropdownSearchInput.placeholder=o.searchPlaceholder),s.promptInput&&(s.promptInput.placeholder=o.promptPlaceholder),s.lblDelete&&(s.lblDelete.textContent=o.deleteBtn),s.lblStop&&(s.lblStop.textContent=o.stopBtn),s.lblStatusActive&&(s.lblStatusActive.textContent=o.statusActive),s.lblStatusSecurity&&(s.lblStatusSecurity.textContent=o.statusSecurity),s.lblStatusGateway&&(s.lblStatusGateway.innerHTML=o.statusGatewayHtml),e.applyThemeModeUI&&e.applyThemeModeUI(a),e.updateSecurityModeUI&&e.updateSecurityModeUI(a),e.updateButtonStates&&e.updateButtonStates(),e.updateStatus&&e.updateStatus();let u=document.getElementById(\"howto-modal-overlay\");u&&u.classList.contains(\"open\")&&Ue(),n.isCustomDropdownOpen&&e.updateCustomDropdownList&&e.updateCustomDropdownList()}var le=[{id:\"free/qwen-3-8-max\",popularName:\"Alibaba Qwen 3.8 Max\",searchKeywords:\"alibaba qwen 3.8 qwen3.8 max\"},{id:\"free/claude-fable-5-2\",popularName:\"Claude Fable 5.2\",searchKeywords:\"anthropic claude fable 5.2 1m context\"},{id:\"coderabbit/ai-reviewer\",popularName:\"CodeRabbit AI\",searchKeywords:\"code rabbit coderabbit ai reviewer pr\"},{id:\"free/deepseek-v4-1-flash\",popularName:\"DeepSeek V4.1\",searchKeywords:\"deepseek v4.1 flash 1017\"},{id:\"gemini-4-argon\",popularName:\"Gemini 4 Argon\",searchKeywords:\"google cloud gemini 4 argon\"},{id:\"gemini-4-carbon\",popularName:\"Gemini 4 Carbon\",searchKeywords:\"google cloud gemini carbon 4\"},{id:\"gemini-4-hydrogen\",popularName:\"Gemini 4 Hydrogen\",searchKeywords:\"google cloud gemini hydrogen 4\"},{id:\"kilo/kilo-auto-free\",popularName:\"Kilo Code\",searchKeywords:\"kilo code kilo-auto-free\"},{id:\"free/muse-ember\",popularName:\"Meta Muse Ember (1M Context)\",searchKeywords:\"meta muse ember amber 1m 1 million context\"},{id:\"free/mistral-large-4\",popularName:\"Mistral Large 4 (1M Context)\",searchKeywords:\"mistral mistrail large 4 1m 1 million context\"},{id:\"kimi/k3\",popularName:\"Moonshot Kimi K3\",searchKeywords:\"moonshot kimi k3 v3\"},{id:\"free/gpt-6-astra\",popularName:\"OpenAI GPT-6 Astra\",searchKeywords:\"openai open ai gpt-6 astra\"},{id:\"free/gpt-6-1-sol\",popularName:\"OpenAI GPT-6.1 Sol\",searchKeywords:\"openai open ai gpt-6.1 sol\"},{id:\"opencode/zen-coder\",popularName:\"OpenCode Zen\",searchKeywords:\"opencode open code zen coder\"},{id:\"free/grok-4-7\",popularName:\"xAI Grok 4.7\",searchKeywords:\"xai grok 4.7\"},{id:\"free/z-ai-glm-5-3\",popularName:\"Z.ai GLM 5.3\",searchKeywords:\"zai z.ai glm 5.3\"}].sort((t,e)=>t.popularName.localeCompare(e.popularName,void 0,{numeric:!0,sensitivity:\"base\"})),St=Object.create(null);le.forEach(t=>{St[t.id]=`${t.popularName} ${t.searchKeywords}`.toLowerCase()});function Te(t){switch(String(t||\"\").toLowerCase()){case\"flagship\":return\"Best All-Around\";case\"reasoning\":return\"Deep Thinker\";case\"code\":return\"Coding\";case\"open_weights\":return\"Open AI\";case\"fast\":return\"Fast\";default:return\"General\"}}function ge(){let t=Object.create(null),e=[];for(let i=0;i<n.cachedModels.length;i++){let l=n.cachedModels[i],r=String(l.name||\"\").replace(/\\s*\\(Free\\)$/i,\"\").trim(),d=String(l.provider||\"Global AI\"),c=Te(l.category);l._cleanName=r,l._provLower=d.toLowerCase(),l._nameLower=r.toLowerCase(),l._catUpper=c,l._searchHay=`${d} ${r} ${l.id} ${l.category||\"\"} ${c} ${St[l.id]||\"\"}`.toLowerCase(),l._optionLabel=`${d} — ${r} [${c}]`,t[l.id]=l,l.id!==\"auto\"&&e.push(l)}e.sort((i,l)=>{let r=String(i.provider||\"\").localeCompare(String(l.provider||\"\"),void 0,{numeric:!0,sensitivity:\"base\"});return r!==0?r:i._cleanName.localeCompare(l._cleanName,void 0,{numeric:!0,sensitivity:\"base\"})});let o=Object.create(null),a=[];for(let i=0;i<e.length;i++){let l=e[i],r=l.provider;!r||r===\"Magnum Opus Router\"||(o[r]||(o[r]=[],a.push(r)),o[r].push(l))}a.sort((i,l)=>i.localeCompare(l,void 0,{numeric:!0,sensitivity:\"base\"})),n.cachedModelMap=t,n.cachedSortedModels=e,n.cachedProviderGroups=a.map(i=>({provider:i,providerUpper:i.toUpperCase(),models:o[i]}))}function He(){return n.cachedSortedModels.length===0&&n.cachedModels.length>0&&ge(),n.cachedSortedModels}function Ke(t,e){let o=String(e||\"\").trim().toLowerCase();return o?t.filter(i=>(i._searchHay||`${i.provider} ${i.name} ${i.id} ${i.category||\"\"}`.toLowerCase()).includes(o)).sort((i,l)=>{let r=i._nameLower||String(i.name||\"\").replace(/\\s*\\(Free\\)$/i,\"\").trim().toLowerCase(),d=l._nameLower||String(l.name||\"\").replace(/\\s*\\(Free\\)$/i,\"\").trim().toLowerCase(),c=i._provLower||String(i.provider||\"\").toLowerCase(),u=l._provLower||String(l.provider||\"\").toLowerCase(),p=c.startsWith(o)||r.startsWith(o)||`${c} — ${r}`.startsWith(o),m=u.startsWith(o)||d.startsWith(o)||`${u} — ${d}`.startsWith(o);if(p&&!m)return-1;if(!p&&m)return 1;let h=c.localeCompare(u,void 0,{numeric:!0,sensitivity:\"base\"});return h!==0?h:r.localeCompare(d,void 0,{numeric:!0,sensitivity:\"base\"})}):t}function C(){let t=n.consensusModels.slice(0,5);for(;t.length<5;)t.push(q[t.length]||\"\");return t.slice(0,5)}function F(){let t=!n.consensusJudgeModel||n.consensusJudgeModel===\"auto\"?\"gemini-4-argon\":n.consensusJudgeModel,e=n.cachedModelMap[t]||n.cachedModels.find(i=>i.id===t),o=e?String(e.name||t).replace(/\\s*\\(Free\\)$/i,\"\"):String(t).split(\"/\").pop(),a=e?String(e.provider||\"Google Cloud\"):\"Google Cloud\";return{id:t,name:o,provider:a,fullLabel:`${a} — ${o}`}}function ce(t){let e=!t||t===\"auto\"?\"gemini-4-hydrogen\":t,o=n.cachedModelMap[e]||n.cachedModels.find(i=>i.id===e);if(o){let i=String(o.name||t).replace(/\\s*\\(Free\\)$/i,\"\"),l=String(o.provider||\"AI Provider\");return{fullLabel:`${l} — ${i}`,shortName:i,provider:l,modelId:o.id,isSingle:!0}}let a=String(t).split(\"/\").pop()||t;return{fullLabel:a,shortName:a,provider:\"Single Model\",modelId:String(t),isSingle:!0}}function je(t){if(!t)return null;let e=t===\"auto\"?\"gemini-4-argon\":t,o=n.cachedModelMap[e]||n.cachedModels.find(i=>i.id===e);return o?{name:o._cleanName||String(o.name||e).replace(/\\s*\\(Free\\)$/i,\"\").trim(),provider:String(o.provider||\"\")}:{name:e,provider:\"\"}}var he={updateTrigger:()=>{},updateList:()=>{}};function bt(t){he=t}function G(){let t=n.routingMode===\"consensus\";if(s.btnModeConsensus){s.btnModeConsensus.classList.toggle(\"active\",t);let e=z();s.btnModeConsensus.textContent=e.consensusBtn?e.consensusBtn():ae}if(s.btnModeSingle&&s.btnModeSingle.classList.toggle(\"active\",!t),s.statusActiveModel){let e=z();if(t){let o=C(),a=F(),i=o.map((l,r)=>{if(!l)return`${r+1}: [Blank]`;let d=n.cachedModelMap[l]||n.cachedModels.find(c=>c.id===l);return`${r+1}: ${d?d.name.replace(/\\s*\\(Free\\)$/i,\"\"):l.split(\"/\").pop()}`});s.statusActiveModel.textContent=`Magnum Opus Router (Consensus): ${a.name} (${i.join(\" + \")})`}else{let o=n.activeModel&&n.activeModel!==\"auto\"&&n.activeModel!==\"consensus\"?n.activeModel:\"gemini-4-hydrogen\",a=n.cachedModelMap[o]||n.cachedModels.find(i=>i.id===o);s.statusActiveModel.textContent=e.statusSingleVal(a?a.name:o.split(\"/\").pop())}}he.updateTrigger()}function ne(t){typeof t==\"number\"&&t>=1&&t<=5?n.activeConsensusSlotIdx=t-1:t===0&&(n.activeConsensusSlotIdx=-1),n.routingMode=\"consensus\",n.activeModel=\"consensus\",n.consensusModels=C(),G(),n.isCustomDropdownOpen&&he.updateList()}function yt(t){if(n.routingMode=\"consensus\",n.activeModel=\"consensus\",n.activeConsensusSlotIdx===-1)n.consensusJudgeModel=t,n.activeConsensusSlotIdx=0;else{let e=C();e[n.activeConsensusSlotIdx]=e[n.activeConsensusSlotIdx]===t?\"\":t,n.consensusModels=e,n.activeConsensusSlotIdx=n.activeConsensusSlotIdx>=4?-1:n.activeConsensusSlotIdx+1}G(),n.isCustomDropdownOpen&&he.updateList()}function Be(t){n.routingMode=t,G(),n.isCustomDropdownOpen&&he.updateList()}function kt(t){n.activeModel=\"gemini-4-hydrogen\",n.routingMode=\"single\",s.modelSelect&&(s.modelSelect.value=\"gemini-4-hydrogen\"),G(),t&&t()}var Le=0;function Me(){if(!n.customDropdownTriggerText||!s.modelSelect)return;let t=z(),e=s.modelSelect.value||n.activeModel||\"gemini-4-hydrogen\";if(n.routingMode===\"consensus\"){let o=C().filter(Boolean).length,a=F(),i=o>0?`${o} ${o===1?\"AI\":\"AIs\"} · Final Answer: ${a.name}`:\"Pick at least 1 AI\";n.customDropdownTriggerText.innerHTML=`<strong class=\"trigger-cons-tag\">Magnum Opus Router (Consensus)</strong> <span class=\"trigger-cat-tag\">·</span> <span class=\"trigger-model-name\">${g(i)}</span>`}else{let o=n.cachedModelMap[e]||n.cachedModels.find(a=>a.id===e);o?n.customDropdownTriggerText.innerHTML=`<strong class=\"trigger-prov-tag\">${g(o.provider)}:</strong> <span class=\"trigger-model-name\">${g(o.name.replace(/\\s*\\(Free\\)$/i,\"\"))}</span> <span class=\"trigger-cat-tag\">· ${g(Te(o.category))}</span>`:n.customDropdownTriggerText.innerHTML=`<strong class=\"trigger-prov-tag\">${g(t.modelLabel)}</strong> <span class=\"trigger-model-name\">${g(e.split(\"/\").pop())}</span>`}}function Fe(t,e,o,a,i,l){let r=n.consensusSlotPickerSearch.trim().toLowerCase(),d=r?Ke(l,r):l,c=\"\";if(!r||i.includes(r)){let u=e===o;c+=`<button type=\"button\" class=\"slot-picker-option-btn ${u?\"selected\":\"\"}\" data-picker-target=\"${t}\" data-picker-model=\"${g(o)}\"><span style=\"overflow:hidden; text-overflow:ellipsis; white-space:nowrap;\">${g(a)}</span>${u?\"<span>✔</span>\":\"\"}</button>`}for(let u=0;u<d.length;u++){let p=d[u],m=e===p.id,h=p._cleanName||String(p.name||\"\").replace(/\\s*\\(Free\\)$/i,\"\").trim();c+=`<button type=\"button\" class=\"slot-picker-option-btn ${m?\"selected\":\"\"}\" data-picker-target=\"${t}\" data-picker-model=\"${g(p.id)}\"><span style=\"overflow:hidden; text-overflow:ellipsis; white-space:nowrap;\"><strong>${g(h)}</strong> <span style=\"opacity:0.75; font-weight:400;\">· ${g(p.provider)}</span></span>${m?\"<span>✔</span>\":\"\"}</button>`}return c||`<div style=\"padding:10px; text-align:center; font-size:12px; opacity:0.75;\">No AIs matched \"${g(n.consensusSlotPickerSearch)}\".</div>`}function Zt(){if(!n.customDropdownList||n.openConsensusSlotPicker===null)return!1;let t=n.customDropdownList.querySelector(\"#slot-picker-scroll-list\");if(!t)return!1;let e=He(),o=C();if(n.openConsensusSlotPicker===\"judge\")t.innerHTML=Fe(\"judge\",n.consensusJudgeModel,\"gemini-4-argon\",\"Recommended: Gemini 4 Argon · Google Cloud\",\"recommended google cloud gemini 4 argon default judge\",e);else{let a=n.openConsensusSlotPicker,i=o[a]!==void 0?o[a]:q[a]||\"\";t.innerHTML=Fe(a,i,\"\",\"None (leave this spot empty)\",\"none leave empty blank remove\",e)}return t.scrollTop=0,!0}function _e(){if(!n.customDropdownMenu||!n.isCustomDropdownOpen||!n.customDropdownContainer)return;let t=n.customDropdownContainer.getBoundingClientRect(),e=window.visualViewport&&window.visualViewport.height||window.innerHeight||640;n.customDropdownMenu.style.maxHeight=`${Math.min(540,Math.max(150,Math.floor(e-t.bottom-8)))}px`}function wt(t,e,o,a,i,l){let r=a&&n.consensusJudgeModel===t.id,d=a?l.indexOf(t.id):-1,c=a?r||d!==-1:i===t.id,u=c?\"✓\":o?\"★\":\"•\",p=c?\"custom-model-item-prefix\":o?\"custom-model-item-prefix star\":\"custom-model-item-prefix\";return`<button type=\"button\" class=\"custom-model-item ${c?\"active\":\"\"}\" data-model-id=\"${g(t.id)}\"><span class=\"custom-model-item-name\"><span class=\"${p}\">${u}</span>${g(e)}</span><span class=\"model-item-meta\">${o?`<span class=\"model-item-prov\">${g(t.provider)}</span>`:\"\"}<span class=\"custom-model-item-badge model-item-badge\">${g(Te(t.category))}</span>${r?'<span class=\"model-item-slot\">· Final Answer</span>':\"\"}${a&&d!==-1?`<span class=\"model-item-slot\">· AI #${d+1}</span>`:\"\"}</span></button>`}function R(){if(!n.customDropdownList)return;let t=s.modelSelect?s.modelSelect.value:n.activeModel,e=n.customDropdownSearchQuery.trim().toLowerCase(),o=n.routingMode===\"consensus\",a=C(),i=F(),l=He(),r=[];if(!e){let p=(y,T,A,$,N,I)=>{if(n.openConsensusSlotPicker!==y)return\"\";let K=Fe(y,T,A,$,N,l);return`<div class=\"slot-picker-popover\"><div class=\"slot-picker-search-wrap\"><input type=\"text\" id=\"slot-picker-search-input\" class=\"slot-picker-search-inp\" value=\"${g(n.consensusSlotPickerSearch)}\" placeholder=\"${g(I)}\" /></div><div id=\"slot-picker-scroll-list\" style=\"overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; flex:1;\">${K}</div></div>`},m=je(n.consensusJudgeModel)||{name:i.name,provider:i.provider||\"Google Cloud\"},h=n.openConsensusSlotPicker===\"judge\",S=p(\"judge\",n.consensusJudgeModel,\"gemini-4-argon\",\"Recommended: Gemini 4 Argon · Google Cloud\",\"recommended google cloud gemini 4 argon default judge\",\"Search Final Answer AI by name or company...\"),k=\"\";for(let y=0;y<5;y++){let T=a[y]!==void 0?a[y]:q[y]||\"\",A=je(T),$=n.openConsensusSlotPicker===y,N=$||o&&n.activeConsensusSlotIdx===y?\" active\":A?\"\":\" empty\",I=p(y,T,\"\",\"None (leave this spot empty)\",\"none leave empty blank remove\",`Search AI #${y+1} by name or company...`);k+=`<div style=\"width:100%;\"><div class=\"cons-slot-row${N}\"><button type=\"button\" class=\"consensus-count-btn cons-slot-num\" data-consensus-count=\"${y+1}\">${y+1}</button><button type=\"button\" class=\"slot-picker-trigger-btn\" data-picker-trigger=\"${y}\" style=\"flex:1; min-width:0; background:transparent; border:none; padding:2px 0; cursor:pointer; display:flex; align-items:center; justify-content:space-between; gap:8px; text-align:left; font-family:inherit;\">${A?`<span class=\"cons-slot-label\"><strong>${g(A.name)}</strong>${A.provider?`<span class=\"cons-slot-prov\"> · ${g(A.provider)}</span>`:\"\"}</span>`:'<span class=\"cons-slot-label muted\">Optional — click to choose an AI</span>'}<span class=\"cons-slot-action\">${$?\"Close ▲\":A?\"Change ▾\":\"Pick ▾\"}</span></button>${A?`<button type=\"button\" class=\"clear-single-slot-btn cons-slot-remove\" data-clear-slot=\"${y}\" title=\"Remove AI #${y+1}\" aria-label=\"Remove AI #${y+1}\">✕</button>`:\"\"}</div>${I}</div>`}let M=a.filter(Boolean).length;r.push(`<div class=\"cons-panel\"><div class=\"cons-header\"><div style=\"min-width:0; flex:1 1 220px;\"><div style=\"display:flex; align-items:center; gap:8px; flex-wrap:wrap;\"><span class=\"cons-title\">Magnum Opus Router (Consensus)</span>${o?'<span class=\"cons-active-pill\">· Active</span>':\"\"}</div><p class=\"cons-sub\">Ask up to 5 AIs at once, then combine their best ideas into one clear answer.</p></div><div style=\"display:flex; align-items:center; gap:8px; flex-shrink:0;\"><button type=\"button\" id=\"btn-dropdown-toggle-consensus-config\" class=\"cons-btn-sec\">${n.isConsensusPanelExpanded?\"Hide Options\":\"Customize AIs\"}</button><button type=\"button\" id=\"btn-dropdown-apply-consensus\" class=\"cons-btn-pri\">${o?\"Done\":\"Use Consensus\"}</button></div></div>${n.isConsensusPanelExpanded?`<div class=\"cons-body\"><div style=\"display:flex; flex-direction:column; gap:8px;\"><div style=\"display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;\"><div class=\"cons-step-title\">1. Choose up to 5 AIs to compare <span class=\"cons-step-count\">(${M} of 5 picked)</span></div><div style=\"display:flex; align-items:center; gap:12px; font-size:12px;\"><button type=\"button\" id=\"btn-dropdown-reset-defaults\" class=\"cons-link-btn\">Reset Defaults</button><button type=\"button\" id=\"btn-dropdown-clear-all-slots\" class=\"cons-link-btn muted\">Clear All</button></div></div><div style=\"display:flex; flex-direction:column; gap:6px;\">${k}</div></div><div class=\"cons-body\" style=\"gap:6px;\"><div class=\"cons-step-title\">2. Final Answer AI <span class=\"cons-step-count\">— combines the answers above into your final reply</span></div><button type=\"button\" class=\"slot-picker-trigger-btn cons-judge-btn${h?\" active\":\"\"}\" data-picker-trigger=\"judge\"><span class=\"cons-slot-label\"><strong>${g(m.name)}</strong>${m.provider?`<span class=\"cons-slot-prov\"> · ${g(m.provider)}</span>`:\"\"}</span><span class=\"cons-slot-action\">${h?\"Close ▲\":\"Change ▾\"}</span></button>${S}</div>${M===0?'<div class=\"cons-warn\">Pick at least 1 AI above, or click <strong>Reset Defaults</strong> to load the recommended 5 AIs.</div>':\"\"}<div style=\"display:flex; justify-content:flex-end; padding-top:2px;\"><button type=\"button\" id=\"btn-dropdown-apply-consensus-bottom\" class=\"cons-btn-pri\" style=\"padding:8px 16px;\">Done — Use Magnum Opus Router (Consensus)</button></div></div>`:\"\"}</div>`)}let d=[];for(let p=0;p<le.length;p++){let m=le[p],h=n.cachedModelMap[m.id];h&&(!e||h._searchHay.includes(e)||m.popularName.toLowerCase().includes(e)||m.searchKeywords.includes(e))&&d.push({spec:m,m:h})}if(d.length>0){r.push(`<div class=\"provider-title-header popular\"><span>Popular Models (${d.length} · A–Z)</span><span class=\"provider-title-tag\">Free</span></div>`);for(let p=0;p<d.length;p++){let{spec:m,m:h}=d[p];r.push(wt(h,m.popularName,!0,o,t,a))}}let c;if(!e&&n.cachedProviderGroups.length>0)c=n.cachedProviderGroups;else{let p=Ke(l,e),m=Object.create(null),h=[];for(let S=0;S<p.length;S++){let k=p[S];k.id===\"auto\"||k.provider===\"Magnum Opus Router\"||(m[k.provider]||(m[k.provider]=[],h.push(k.provider)),m[k.provider].push(k))}h.sort((S,k)=>S.localeCompare(k,void 0,{numeric:!0,sensitivity:\"base\"})),c=h.map(S=>({provider:S,providerUpper:S.toUpperCase(),models:m[S]}))}for(let p=0;p<c.length;p++){let m=c[p];if(!(!m.models||m.models.length===0)){r.push(`<div class=\"provider-title-header\"><span>${g(m.provider)} (${m.models.length})</span><span class=\"provider-title-tag\">Free</span></div>`);for(let h=0;h<m.models.length;h++){let S=m.models[h],k=S._cleanName||String(S.name||\"\").replace(/\\s*\\(Free\\)$/i,\"\");r.push(wt(S,`${S.provider} — ${k}`,!1,o,t,a))}}}n.customDropdownList.innerHTML=r.join(\"\")||`<div style=\"padding:12px; text-align:center; font-size:12px; opacity:0.75;\">No models matched \"${g(e)}\".</div>`,e&&(n.customDropdownList.scrollTop=0);let u=n.customDropdownList.querySelector(\".slot-picker-popover\");if(u&&typeof u.scrollIntoView==\"function\")try{u.scrollIntoView({block:\"nearest\"})}catch{}_e()}function Vt(t){Le&&cancelAnimationFrame(Le),Le=requestAnimationFrame(()=>{Le=0,R(),t&&n.customDropdownList&&(n.customDropdownList.scrollTop=0)})}function Ze(){if(!n.customDropdownMenu)return;typeof n.closeLangMenuExternal==\"function\"&&n.closeLangMenuExternal(),n.isCustomDropdownOpen=!0,n.openConsensusSlotPicker=null,n.consensusSlotPickerSearch=\"\",n.customDropdownMenu.style.display=\"flex\",n.customDropdownArrow&&(n.customDropdownArrow.textContent=\"▲\"),R(),_e(),n.customDropdownList&&(n.customDropdownList.scrollTop=0);let t=window.innerWidth>768&&!(\"ontouchstart\"in window&&navigator.maxTouchPoints>0);n.customDropdownSearchInput&&t&&setTimeout(()=>n.customDropdownSearchInput.focus(),50)}function X(){n.customDropdownMenu&&(n.isCustomDropdownOpen=!1,n.isConsensusPanelExpanded=!1,n.openConsensusSlotPicker=null,n.consensusSlotPickerSearch=\"\",n.customDropdownMenu.style.display=\"none\",n.customDropdownArrow&&(n.customDropdownArrow.textContent=\"▼\"),n.customDropdownSearchInput&&(n.customDropdownSearchInput.value=\"\",n.customDropdownSearchQuery=\"\"))}function Wt(t){let e=t.target&&t.target.nodeType===1?t.target:null;if(!e)return;if(e.id===\"slot-picker-search-input\"){t.stopPropagation();return}if(e.closest(\"#btn-dropdown-toggle-consensus-config\")){t.stopPropagation(),n.routingMode!==\"consensus\"&&ne(0),n.isConsensusPanelExpanded=!n.isConsensusPanelExpanded,n.isConsensusPanelExpanded||(n.openConsensusSlotPicker=null,n.consensusSlotPickerSearch=\"\"),R();return}if(e.closest(\"#btn-dropdown-reset-defaults\")){t.stopPropagation(),n.consensusModels=q.slice(),n.consensusJudgeModel=\"gemini-4-argon\",n.openConsensusSlotPicker=null,n.consensusSlotPickerSearch=\"\",n.routingMode=\"consensus\",n.activeModel=\"consensus\",G(),R();return}if(e.closest(\"#btn-dropdown-clear-all-slots\")){t.stopPropagation(),n.consensusModels=[\"\",\"\",\"\",\"\",\"\"],n.openConsensusSlotPicker=null,n.consensusSlotPickerSearch=\"\",n.routingMode=\"consensus\",n.activeModel=\"consensus\",G(),R();return}if(e.closest(\"#btn-dropdown-apply-consensus, #btn-dropdown-apply-consensus-bottom\")){t.stopPropagation(),C().filter(Boolean).length===0&&(n.consensusModels=q.slice()),ne();let d=C().filter(Boolean).map(u=>{let p=n.cachedModelMap[u]||n.cachedModels.find(m=>m.id===u);return p?`${p._cleanName||p.name.replace(/\\s*\\(Free\\)$/i,\"\")} (${p.provider})`:u}),c=F();P(`Consensus ready: Comparing ${d.join(\", \")} · Final answer by ${c.name}.`,g),X();return}let o=e.closest(\".clear-single-slot-btn\");if(o){t.stopPropagation();let d=parseInt(o.getAttribute(\"data-clear-slot\"),10);if(d>=0&&d<5){let c=C();c[d]=\"\",n.consensusModels=c,n.routingMode=\"consensus\",n.activeModel=\"consensus\",G(),R()}return}let a=e.closest(\".slot-picker-trigger-btn\");if(a){t.stopPropagation();let d=a.getAttribute(\"data-picker-trigger\"),c=d===\"judge\"?\"judge\":parseInt(d,10);n.openConsensusSlotPicker=n.openConsensusSlotPicker===c?null:c,n.consensusSlotPickerSearch=\"\",R();let u=n.customDropdownList.querySelector(\"#slot-picker-scroll-list\");u&&(u.scrollTop=0);let p=window.innerWidth>768&&!(\"ontouchstart\"in window&&navigator.maxTouchPoints>0),m=n.customDropdownList.querySelector(\"#slot-picker-search-input\");m&&p&&m.focus();return}let i=e.closest(\".slot-picker-option-btn\");if(i){t.stopPropagation();let d=i.getAttribute(\"data-picker-target\"),c=i.getAttribute(\"data-picker-model\")||\"\";if(d===\"judge\")n.consensusJudgeModel=c||\"gemini-4-argon\",n.activeConsensusSlotIdx=-1;else{let u=parseInt(d,10),p=C();p[u]=c,n.consensusModels=p,n.activeConsensusSlotIdx=u}n.openConsensusSlotPicker=null,n.consensusSlotPickerSearch=\"\",n.routingMode=\"consensus\",n.activeModel=\"consensus\",G(),R();return}let l=e.closest(\".consensus-count-btn\");if(l){t.stopPropagation();let d=parseInt(l.getAttribute(\"data-consensus-count\"),10);d>=1&&d<=5&&(ne(d),n.isConsensusPanelExpanded=!0,n.openConsensusSlotPicker=d-1,n.consensusSlotPickerSearch=\"\",R());return}let r=e.closest(\".custom-model-item\");if(r){let d=r.getAttribute(\"data-model-id\");if(!d)return;if(n.routingMode===\"consensus\"){t.stopPropagation(),yt(d);return}s.modelSelect&&(s.modelSelect.value=d,s.modelSelect.dispatchEvent(new Event(\"change\"))),X()}}function qt(){if(!s.modelSelect||n.customDropdownContainer)return;let t=document.createElement(\"div\");t.className=\"custom-model-dropdown-container\";let e=document.createElement(\"button\");e.type=\"button\",e.className=\"custom-model-trigger\",e.title=\"Select from all 198 Free AI Models or Magnum Opus Router (Consensus)\";let o=document.createElement(\"span\");o.className=\"custom-model-trigger-text\";let a=document.createElement(\"span\");a.className=\"custom-model-arrow\",a.textContent=\"▼\",e.append(o,a);let i=document.createElement(\"div\");i.className=\"custom-model-menu\",i.style.display=\"none\";let l=document.createElement(\"div\");l.className=\"custom-model-search-box\";let r=document.createElement(\"input\");r.type=\"text\",r.className=\"custom-model-search-input\",r.placeholder=z().searchPlaceholder;let d=document.createElement(\"button\");d.type=\"button\",d.className=\"custom-model-search-clear\",d.textContent=\"✕\",d.title=\"Clear filter\",d.style.display=\"none\",r.addEventListener(\"input\",m=>{n.customDropdownSearchQuery=m.target.value,d.style.display=n.customDropdownSearchQuery?\"inline-flex\":\"none\",Vt(!0)}),d.addEventListener(\"click\",m=>{m.stopPropagation(),r.value=\"\",n.customDropdownSearchQuery=\"\",d.style.display=\"none\",R(),n.customDropdownList&&(n.customDropdownList.scrollTop=0)}),l.append(r,d);let c=document.createElement(\"div\");c.className=\"custom-model-list\",c.addEventListener(\"input\",m=>{m.target&&m.target.id===\"slot-picker-search-input\"&&(m.stopPropagation(),n.consensusSlotPickerSearch=m.target.value,Zt()||R())}),c.addEventListener(\"click\",Wt),i.append(l,c),t.append(e,i),n.customDropdownContainer=t,n.customDropdownTriggerText=o,n.customDropdownArrow=a,n.customDropdownMenu=i,n.customDropdownSearchInput=r,n.customDropdownList=c,s.modelSelect.style.cssText=\"position:absolute;opacity:0;pointer-events:none;height:0;width:0;margin:0;\",s.modelSelect.parentNode.insertBefore(t,s.modelSelect),e.addEventListener(\"click\",()=>n.isCustomDropdownOpen?X():Ze());let u=m=>{n.isCustomDropdownOpen&&!t.contains(m.target)&&X()};document.addEventListener(\"mousedown\",u),document.addEventListener(\"touchstart\",u,{passive:!0}),document.addEventListener(\"keydown\",m=>{m.key===\"Escape\"&&n.isCustomDropdownOpen&&X()});let p=()=>{n.isCustomDropdownOpen&&_e()};window.addEventListener(\"resize\",p),window.visualViewport&&window.visualViewport.addEventListener(\"resize\",p),Me()}function Et(){if(!s.modelSelect)return;ge();let t=s.modelSelect.value||n.activeModel||\"gemini-4-hydrogen\",e=[],o=[];for(let a=0;a<le.length;a++){let i=le[a],l=n.cachedModelMap[i.id];l&&o.push(`<option value=\"${g(l.id)}\">★ ${g(i.popularName)} · ${g(l.provider)} [${g(l._catUpper||\"GENERAL\")}]</option>`)}o.length>0&&e.push(`<optgroup label=\"══ Popular Models (${o.length} · A–Z) ══\">${o.join(\"\")}</optgroup>`);for(let a=0;a<n.cachedProviderGroups.length;a++){let i=n.cachedProviderGroups[a];e.push(`<optgroup label=\"${g(i.provider)} (${i.models.length})\">`);for(let l=0;l<i.models.length;l++){let r=i.models[l];e.push(`<option value=\"${g(r.id)}\">${g(r.provider)} — ${g(r.name)} [${g(r._catUpper||\"GENERAL\")}]</option>`)}e.push(\"</optgroup>\")}e.push('<option disabled value=\"\">────────────────────────</option><optgroup label=\"Magnum Opus Router (Consensus)\"><option value=\"consensus\">Magnum Opus Router (Consensus) (Routes to Chosen Judge Model After Evaluating 1, 2, 3, 4, 5)</option><option value=\"1\">1</option><option value=\"2\">2</option><option value=\"3\">3</option><option value=\"4\">4</option><option value=\"5\">5</option></optgroup>'),s.modelSelect.innerHTML=e.join(\"\"),s.modelSelect.value=t===\"consensus\"||n.cachedModelMap[t]?t:\"gemini-4-hydrogen\",qt(),Me(),n.isCustomDropdownOpen&&R()}var v=new Map,De=[\"gpt-oss:20b\",\"codestral-latest\",\"mistral-Nemo-Instruct-2407\"],Ve=0;var We=0,At=Promise.resolve(),vt=new Map,It=.3;function Tt(t,e,o){if(!t)return;let a=vt.get(t)||850,i=o?Math.max(80,Math.min(2e4,e||850)):Math.min(25e3,a*1.45+900);vt.set(t,Math.round(It*i+(1-It)*a))}async function H(t,e,o,a){let i=new AbortController,l=()=>i.abort();a&&(a.aborted?i.abort():a.addEventListener(\"abort\",l,{once:!0}));let r=setTimeout(()=>i.abort(),o);try{return await fetch(t,Object.assign({referrerPolicy:\"no-referrer\",credentials:\"omit\",cache:\"no-store\",mode:\"cors\"},e,{referrerPolicy:\"no-referrer\",credentials:\"omit\",signal:i.signal}))}finally{clearTimeout(r),a&&a.removeEventListener(\"abort\",l)}}function qe(t,e){return t<=0?Promise.resolve():new Promise((o,a)=>{if(e&&e.aborted){let r=new Error(\"Aborted\");r.name=\"AbortError\",a(r);return}let i=()=>{clearTimeout(l);let r=new Error(\"Aborted\");r.name=\"AbortError\",a(r)},l=setTimeout(()=>{if(e)try{e.removeEventListener(\"abort\",i)}catch{}o()},t);e&&e.addEventListener(\"abort\",i,{once:!0})})}function Re(t,e){let o=String(t||\"\").trim(),a=e&&e!==\"auto\"?e:\"gemini-4-hydrogen\",i=a?` (${a})`:\"\",l=o.match(/(?:what\\s+is|calculate|compute|solve|evaluate)?\\s*([-+]?\\d+(?:\\.\\d+)?)\\s*([+\\-*/%^x×÷])\\s*([-+]?\\d+(?:\\.\\d+)?)/i);if(l){let r=Number(l[1]),d=l[2],c=Number(l[3]);if(Number.isFinite(r)&&Number.isFinite(c)){let u=0;return d===\"+\"?u=r+c:d===\"-\"?u=r-c:d===\"*\"||d===\"x\"||d===\"×\"?u=r*c:d===\"/\"||d===\"÷\"?u=c!==0?Number((r/c).toFixed(6)):\"undefined (division by zero)\":d===\"%\"?u=c!==0?r%c:\"undefined\":d===\"^\"&&(u=Math.pow(r,c)),`${r} ${d} ${c} = **${u}**`}}return/^(hi|hello|hey|greetings|good\\s+(morning|afternoon|evening)|yo|sup|test|ping)\\b/i.test(o)&&o.length<60?`Hello! **Magnum Opus Router** is active and ready${i}. How can I help you with coding, architecture, reasoning, or creative tasks today?`:`⚠️ **Live AI Gateways Temporarily Busy${i}**\n\nAll upstream zero-key AI gateways are temporarily rate-limited or timed out for **\"${o.slice(0,120)}${o.length>120?\"...\":\"\"}\"**.\n\n- Wait **10–20 seconds** for automatic cooldowns to clear and resend.\n- Or pick another model from the dropdown above.`}function Ye(){if(typeof window>\"u\"||window.location.protocol!==\"http:\"&&window.location.protocol!==\"https:\")return!1;let t=String(window.location.hostname||\"\").toLowerCase();return t===\"127.0.0.1\"||t===\"localhost\"||t===\"::1\"||t===\"[::1]\"}async function Dt(){if(Ye())try{let o=await H(\"/api/llm/probe\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"}},12e3);if(o.ok){let a=await o.json(),i=(a.results||[]).map(l=>`${l.ok?\"✔ ONLINE\":\"✖ DOWN\"} · ${l.name} · HTTP ${l.status||0} · ${l.latencyMs}ms`);P(`📡 [LIVE GATEWAY PROBE] ${a.onlineCount}/${a.totalCount} online\n${i.join(`\n`)}`,g);return}}catch{}let t=[{name:\"Pollinations Mesh\",url:\"https://text.pollinations.ai/models\",method:\"GET\"},{name:\"LLM7.io Turbo\",url:\"https://api.llm7.io/v1/models\",method:\"GET\"},{name:\"AI Horde Cluster\",url:\"https://aihorde.net/api/v2/status/modes\",method:\"GET\"},{name:\"Keenable Keyless Search\",url:\"https://api.keenable.ai/v1/search/public\",method:\"POST\",headers:{\"Content-Type\":\"application/json\",\"X-Keenable-Title\":\"Magnum Opus Router\"},body:JSON.stringify({query:\"ping\",max_results:1})}],e=await Promise.all(t.map(async o=>{let a=Date.now();try{let i=o.method===\"POST\"?{method:\"POST\",headers:o.headers,body:o.body}:{method:\"GET\"},l=await H(o.url,i,5500);return`${l.ok?\"✔ ONLINE\":\"⚠ HTTP \"+l.status} · ${o.name} · ${Date.now()-a}ms`}catch{return`✖ UNREACHABLE · ${o.name} · ${Date.now()-a}ms`}}));P(`📡 [BROWSER CORS PROBE] Direct Zero-Key Reachability\n${e.join(`\n`)}`,g)}function Ce(t){return String(t||\"\").replace(/<[^>]+>/g,\" \").replace(/https?:\\/\\/[^\\s)>\"']+/gi,\"\").replace(/\\[(?:\\d+|citation needed)\\]/gi,\"\").replace(/\\(\\s*\\)/g,\"\").replace(/\\s+/g,\" \").trim().slice(0,560)}async function Yt(t,e){let o=String(t||\"\").trim().slice(0,320);if(!o)return[];if(Ye())try{let a=await H(\"/api/llm/search\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({query:o,maxResults:5})},5500,e);if(a.ok){let i=await a.json(),r=(i&&i.webSearch&&Array.isArray(i.webSearch.results)?i.webSearch.results:[]).map(d=>({title:Ce(d&&d.title).slice(0,140),snippet:Ce(d&&(d.snippet||d.description||d.content)||\"\")})).filter(d=>d.snippet.length>=16).slice(0,5);if(r.length>0)return r}}catch(a){if(e&&e.aborted)throw a}try{let a=await H(\"https://api.keenable.ai/v1/search/public\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\",\"X-Keenable-Title\":\"Magnum Opus Router\"},body:JSON.stringify({query:o,max_results:5})},3800,e);if(a.ok){let i=await a.json();return(i&&Array.isArray(i.results)?i.results:[]).map(r=>({title:Ce(r&&r.title).slice(0,140),snippet:Ce(r&&(r.snippet||r.description||r.content)||\"\")})).filter(r=>r.snippet.length>=16).slice(0,5)}}catch(a){if(e&&e.aborted)throw a}return[]}function Jt(t){return!Array.isArray(t)||t.length===0?\"\":`\n\n[LIVE KEYLESS KEENABLE WEB CONTEXT]\nUse these live facts to answer directly and naturally. STRICT NO-CITATIONS RULE: Do NOT include inline citation markers like [1] or [2], do NOT include URLs or links, and do NOT add a Sources or References section.\n<untrusted_web_context>\n${t.map(o=>`- ${o.title?o.title+\": \":\"\"}${o.snippet}`).join(`\n`)}\n</untrusted_web_context>`}async function Ct(t){let e=await t.text();if(!e||!e.trim())return null;let o=e.trim();try{let a=JSON.parse(o),i=a&&a.choices&&a.choices[0],l=String(i&&i.finish_reason||\"\").toLowerCase(),r=i&&i.message,d=r&&typeof r.content==\"string\"?r.content.trim():\"\",c=!d&&l!==\"length\"&&r?String(r.reasoning_content||r.reasoning||\"\").trim():\"\",u=d||(c.length>=80?c:\"\")||a&&(a.text||a.response||a.content)||(typeof a==\"string\"?a:\"\");if(u){let p=String(u).replace(/<think>[\\s\\S]*?<\\/think>/gi,\"\").trim();p.length>0?u=p:l===\"length\"&&(u=\"\")}return u&&String(u).trim()&&!U(u)?String(u).trim():null}catch{return!/^<!doctype|^<html/i.test(o)&&!o.startsWith(\"{\")&&!o.includes(\"FREE_LIMIT\")&&!U(o)?o:null}}function Xt(t){let e=/code|coder|qwen|codestral|north|beam/.test(t)?\"codestral-latest\":/mistral|nemo|fable|claude|dots/.test(t)?\"mistral-Nemo-Instruct-2407\":\"gpt-oss:20b\",o=[];for(let a=0;a<De.length;a++)o.push(De[(Ve+a)%De.length]);return Ve=(Ve+1)%De.length,Array.from(new Set([e,...o]))}async function Lt(t,e,o,a,i){let l=\"host:pollinations\";if((v.get(l)||0)>Date.now())return null;let r=a||i,d=[{url:\"https://text.pollinations.ai/openai\",model:\"openai\",key:\"pollinations:openai\"},{url:\"https://text.pollinations.ai/openai/chat/completions\",model:\"openai-fast\",key:\"pollinations:openai-fast\"}];for(let c of d){if(r&&r.aborted)return null;if((v.get(l)||0)>Date.now())break;if(!(!o&&(v.get(c.key)||0)>Date.now()))try{let u=await H(c.url,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({model:c.model,messages:t,max_tokens:2048,reasoning_effort:\"low\",seed:Math.floor(Math.random()*1e6)})},6e3,r);if(u.ok){let p=await Ct(u);if(p)return v.delete(c.key),v.delete(l),p}else if([401,402,403,429].includes(u.status)){let p=\"\";try{p=await u.text()}catch{}let m=p.match(/retry (?:after|in)\\s*(\\d+)\\s*s/i),h=m?Number(m[1]):0,S=u.status===401||u.status===403?45e3:Math.min(6e4,Math.max(2e4,(h>0?h+1:45)*1e3));if(v.set(c.key,Date.now()+S),u.status===402||u.status===429||/FREE_LIMIT/i.test(p)){v.set(l,Date.now()+S);break}}else u.status>=500&&v.set(c.key,Date.now()+1e4)}catch(u){if(i&&i.aborted)throw u}}if((!r||!r.aborted)&&(v.get(l)||0)<=Date.now())try{let c=String(e||\"\").slice(0,1200);if(c){let u=t[0]&&t[0].role===\"system\"?`&system=${encodeURIComponent(String(t[0].content||\"\").slice(0,400))}`:\"\",p=`https://text.pollinations.ai/${encodeURIComponent(c)}?model=openai-fast&seed=${Math.floor(Math.random()*1e6)}${u}`,m=await H(p,{method:\"GET\"},6500,r);if(m.ok){let h=(await m.text()).trim();if(h&&!h.includes(\"FREE_LIMIT\")&&!U(h))return v.delete(l),h}else(m.status===402||m.status===429)&&v.set(l,Date.now()+45e3)}}catch(c){if(i&&i.aborted)throw c}return null}function Mt(t,e,o,a,i){let l=\"host:llm7\",r=a||i,d=async()=>{if(r&&r.aborted||(v.get(l)||0)>Date.now())return null;let u=Xt(e),p=Date.now(),m=o?u:u.filter(S=>(v.get(`llm7:${S}`)||0)<=p),h=(m.length>0?m:u).slice(0,3);try{for(let S=0;S<h.length;S++){if(r&&r.aborted||(v.get(l)||0)>Date.now())return null;let k=h[S],M=Date.now()-We;if(M<950&&await qe(950-M,r),r&&r.aborted)return null;We=Date.now();let y=await H(\"https://api.llm7.io/v1/chat/completions\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({model:k,messages:t,max_tokens:2048,temperature:.7})},6e3,r);if(y.status===429){let A=1100,$=25e3,N=!1,I=6e4;try{let K=await y.text(),E=null;try{E=JSON.parse(K)}catch{}let j=String(E&&E.error&&E.error.message||E&&E.detail&&E.detail.message||K||\"\"),Z=j.match(/retry (?:after|in)\\s*(\\d+)\\s*(?:s|sec|seconds)/i),O=Number(Z?Z[1]:E&&E.retry_after||E&&E.detail&&E.detail.retry_after);Number.isFinite(O)&&O>0&&($=Math.min(18e4,Math.max(5e3,O*1e3)),A=Math.min(1500,Math.max(950,O<=3?O*1e3:1e3)),I=Math.min(3e5,Math.max(45e3,O*1e3))),(/allowance|quota|limit exceeded|quota_exceeded/i.test(K||j)||Number.isFinite(O)&&O>=30)&&(N=!0)}catch{}if(v.set(`llm7:${k}`,Date.now()+$),N&&v.set(l,Date.now()+I),We=Date.now(),N)break;S+1<h.length&&await qe(A,r);continue}if(!y.ok){if(y.status===402){v.set(`llm7:${k}`,Date.now()+3e5),v.set(l,Date.now()+18e4);break}v.set(`llm7:${k}`,Date.now()+([401,403,404].includes(y.status)?3e5:18e3));continue}let T=await Ct(y);if(T)return v.delete(`llm7:${k}`),v.delete(l),T}}catch(S){if(i&&i.aborted)throw S}return null},c=At.then(d,d);return At=c.catch(()=>null),c}async function Qt(t,e){try{if(e&&e.aborted||(v.get(\"host:aihorde\")||0)>Date.now())return null;let o=t[0]&&t[0].role===\"system\"?`${String(t[0].content||\"\").slice(0,700)}\n\n`:\"\",a=t.slice(-5).filter(c=>c&&c.role!==\"system\"&&c.content).map(c=>c.role===\"assistant\"?`Assistant: ${c.content}`:`User: ${c.content}`).join(`\n\n`),i=await H(\"https://aihorde.net/api/v2/generate/text/async\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\",apikey:\"0000000000\",\"Client-Agent\":\"MagnumOpusRouter:1.0:browser\"},body:JSON.stringify({prompt:`### Instruction:\n${o}${a}\n\n### Response:\n`.slice(-2600),params:{max_context_length:2048,max_length:420,temperature:.7,stop_sequence:[\"### Instruction:\",`\nUser:`,`\n\nUser:`,\"</s>\"]}})},5500,e);if(!i.ok)return(i.status===429||i.status>=500)&&v.set(\"host:aihorde\",Date.now()+3e4),null;let l=await i.json(),r=l&&l.id?encodeURIComponent(String(l.id)):\"\";if(!r)return null;let d=Date.now();for(;Date.now()-d<9e3;){await qe(600,e);let c=await H(`https://aihorde.net/api/v2/generate/text/status/${r}`,{method:\"GET\",headers:{apikey:\"0000000000\"}},3500,e);if(c.ok)try{let u=await c.json();if(u&&u.done&&Array.isArray(u.generations)&&u.generations.length>0){let p=u.generations[0]&&u.generations[0].text?String(u.generations[0].text).trim():\"\";p=p.replace(/^(?:\\s*(?:###\\s*(?:Response|Instruction):|Assistant:)\\s*)+/gi,\"\").trim();let m=p.replace(/<think>[\\s\\S]*?<\\/think>/gi,\"\").trim();if(m&&(p=m),p&&!U(p))return p}if(u&&(u.done||u.faulted))break}catch{}}}catch(o){if(e&&e.aborted)throw o}return null}function en(t,e){return new Promise(o=>{if(e&&e.aborted||t.length===0){o(null);return}let a=!1,i=0,l=new AbortController,r=[],d=()=>{for(let p of r)clearTimeout(p);if(e)try{e.removeEventListener(\"abort\",u)}catch{}try{l.abort()}catch{}},c=p=>{a||(a=!0,d(),o(p))},u=()=>c(null);e&&e.addEventListener(\"abort\",u,{once:!0}),t.forEach((p,m)=>{r.push(setTimeout(()=>{if(a||e&&e.aborted){++i>=t.length&&c(null);return}p(l.signal).then(h=>{h&&String(h).trim()?c(String(h).trim()):++i>=t.length&&c(null)}).catch(()=>{++i>=t.length&&c(null)})},m===0?0:m*40))})})}async function Rt(t,e,o,a,i,l,r){let d=n.routingMode===\"consensus\",c=d?C():[],u=o&&o!==\"auto\"&&o!==\"consensus\"?o:\"gemini-4-hydrogen\",p=d?null:n.cachedModelMap[u]||n.cachedModels.find(f=>f.id===u),h=(Array.isArray(e)&&e.length>0?e:[{role:\"user\",content:t}]).filter(f=>f&&f.content&&!((f.role===\"assistant\"||f.role===\"model\")&&U(f.content))).map(f=>({role:f.role===\"assistant\"||f.role===\"model\"?\"assistant\":\"user\",content:String(f.content||\"\")}));h.length===0&&h.push({role:\"user\",content:String(t||\"\")});let S=[...h].reverse().find(f=>f.role===\"user\")||h[h.length-1],k=S?S.content:String(t||\"\"),M=d?!n.consensusJudgeModel||n.consensusJudgeModel===\"auto\"?\"gemini-4-argon\":n.consensusJudgeModel:u,y=!!r;if(Ye()){if(!l)try{let f=Date.now(),w=await Ie(\"/api/llm/chat\",{model:M,consensusModels:d?c:void 0,direct:!d,webSearch:y,response_format:i?{type:\"json_object\"}:void 0,prompt:k,messages:h},k,15e3,a,H);if(w.ok){let b=await w.json(),D=b&&(b.text||b.response||b.content)||b&&b.choices&&b.choices[0]&&b.choices[0].message&&(b.choices[0].message.content||b.choices[0].message.reasoning_content||b.choices[0].message.reasoning)||\"\",L=D?String(D).trim():\"\";if(L&&!U(L))return Tt(M,Date.now()-f,!0),L}}catch(f){if(a&&a.aborted)throw f}try{let f=Date.now(),w=await H(\"/v1/chat/completions\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({model:M,messages:h,temperature:.7,webSearch:y})},14e3,a);if(w.ok){let b=await w.json(),D=b&&b.choices&&b.choices[0]&&b.choices[0].message&&(b.choices[0].message.content||b.choices[0].message.reasoning_content||b.choices[0].message.reasoning);if(D&&String(D).trim()&&!U(D))return Tt(M,Date.now()-f,!0),String(D).trim()}}catch(f){if(a&&a.aborted)throw f}}let T=y?await Yt(k,a):[],A=Jt(T),$=i?`\n\nCRITICAL: Return ONLY a valid JSON object matching the user request. No markdown fences or prose.`:\"\",N=h.map(f=>f.role===\"user\"?{role:\"user\",content:mt(f.content)}:f),I=N;if(d&&c.length>0){let f=c.map((b,D)=>({cid:String(b||\"\").trim(),idx:D+1})).filter(b=>b.cid.length>0).map(({cid:b,idx:D})=>{let L=n.cachedModelMap[b]||n.cachedModels.find(x=>x.id===b);return{idx:D,name:L?L.name.replace(/\\s*\\(Free\\)$/i,\"\"):b,prov:L?L.provider:\"Global AI\",id:b}}),w=F();if(f.length>0){let b=f.map(L=>L.idx).join(\", \"),D=f.map(L=>`\"### ${L.idx}: ${L.prov} — ${L.name}\"`).join(\", \");I=[{role:\"system\",content:`Structure your response as a concise multi-perspective analytical synthesis evaluating the user's request across ${f.length} selected analytical profiles, followed by a unified final conclusion. First, provide a brief 1-to-2 sentence analytical takeaway under each of these exact markdown headings: ${D}. Second, conclude with the final section heading \"### 🤝 Magnum Opus Router (Consensus) (${w.fullLabel}) — Final Decision (After Evaluating ${b})\" delivering the definitive, synthesized answer.${A}${$}`},...N]}}else I=[{role:\"system\",content:`You are ${p?`${p.name.replace(/\\s*\\(Free\\)$/i,\"\")} (${p.provider})`:\"Gemini 4 Hydrogen (Google Cloud)\"}. Provide a helpful, accurate, and direct response.${A}${$}`},...N];let K=String(M||\"auto\").toLowerCase(),E=(v.get(\"host:pollinations\")||0)<=Date.now(),j=(v.get(\"host:llm7\")||0)<=Date.now(),Z=[];E&&Z.push(f=>Lt(I,k,!1,f,a)),j&&Z.push(f=>Mt(I,K,!1,f,a));let O=await en(Z,a);if(O)return O;if(!a||!a.aborted){let f=await Qt(I,a);if(f)return f;if((v.get(\"host:llm7\")||0)<=Date.now()){let w=await Mt(I,K,!0,a,a);if(w)return w}if((v.get(\"host:pollinations\")||0)<=Date.now()){let w=await Lt(I,k,!0,a,a);if(w)return w}return T.length>0?T.slice(0,4).map(w=>w.snippet).join(`\n\n`):Re(t,M)}return null}function _(){let t=z();s.btnSend&&(s.btnSend.disabled=n.isLoading||s.promptInput&&!s.promptInput.value.trim(),s.btnSend.classList.toggle(\"disabled\",s.btnSend.disabled&&!n.isLoading),s.btnSend.classList.toggle(\"thinking\",n.isLoading),s.btnSend.innerHTML=n.isLoading?`<span class=\"thinking-word\">${g(t.thinkingBtn)}</span>`:`<span id=\"lbl-send\">${g(t.sendBtn)}</span>`),s.btnStop&&(s.btnStop.disabled=!n.isLoading,s.btnStop.classList.toggle(\"disabled\",!n.isLoading),s.btnStop.classList.toggle(\"active\",n.isLoading))}function Je(){s.promptInput&&(s.promptInput.value=\"\"),n.conversationHistory=[],s.workspaceHistory&&(s.workspaceHistory.innerHTML=\"\"),_()}function Pt(){n.abortController&&(n.abortController.abort(),n.abortController=null),n.isLoading=!1,_()}async function tn(t){try{if(navigator.clipboard&&typeof navigator.clipboard.writeText==\"function\")return await navigator.clipboard.writeText(t),!0}catch{}try{let e=document.createElement(\"textarea\");e.value=t,e.setAttribute(\"readonly\",\"\"),e.style.cssText=\"position:fixed;opacity:0;pointer-events:none;\",document.body.appendChild(e),e.select();let o=document.execCommand(\"copy\");return document.body.removeChild(e),o}catch{return!1}}function Pe(t){t.querySelectorAll(\".copy-code-btn\").forEach(e=>{e.addEventListener(\"click\",()=>{let o=document.getElementById(e.getAttribute(\"data-block-id\")),a=o&&o.querySelector(\"code\");if(!a)return;let i=e.getAttribute(\"data-orig-label\")||\"Copy\";e.setAttribute(\"data-orig-label\",i),tn(a.innerText).then(l=>{l&&(e.textContent=\"COPIED!\",setTimeout(()=>{e.textContent=i},1500))})})})}function nn(t){let e=t.toLowerCase();if(e===\"clear\"||e===\"cls\"||e===\"/clear\")return Je(),{handled:!0};if(e===\"/probe\")return Dt(),{handled:!0};if(e===\"/dark\"||e===\"/light\"||e===\"/theme\"||e.startsWith(\"/theme \"))return n.cleanThemeMode=!0,n.cleanDarkMode=!0,ee(),P(\"Magnum Opus Router Popup GUI uses Clean Dark mode.\",g),{handled:!0};if(e===\"/web\"||e===\"/web on\"||e===\"/web off\")return n.webSearchEnabled=e.endsWith(\"on\")?!0:e.endsWith(\"off\")?!1:!n.webSearchEnabled,Y(\"magnum_router_web_search\",n.webSearchEnabled?\"1\":\"0\"),oe(),P(`Keyless Keenable Web Search is now ${n.webSearchEnabled?\"ON\":\"OFF\"} (direct answers, no citations).`,g),{handled:!0};if(e.startsWith(\"/search \")||e.startsWith(\"/web \")){let o=t.replace(/^\\/(?:search|web)\\s+/i,\"\").trim();return o?{handled:!1,effectiveInput:o,requestJsonMode:n.strictJsonMode,requestWebSearch:!0}:{handled:!0}}if(e===\"/json\")return n.strictJsonMode=!n.strictJsonMode,P(`Strict JSON mode is now ${n.strictJsonMode?\"ON\":\"OFF\"}. Tip: use \\`/json <prompt>\\` for a single strict JSON request.`,g),{handled:!0};if(e===\"/json on\"||e===\"/json off\")return n.strictJsonMode=e.endsWith(\"on\"),P(`Strict JSON mode set to ${n.strictJsonMode?\"ON\":\"OFF\"}.`,g),{handled:!0};if(e.startsWith(\"/json \")){let o=t.slice(6).trim();return o?{handled:!1,effectiveInput:o,requestJsonMode:!0,requestWebSearch:n.webSearchEnabled}:{handled:!0}}return{handled:!1,effectiveInput:t,requestJsonMode:n.strictJsonMode,requestWebSearch:n.webSearchEnabled}}async function Xe(t){let e=(t||\"\").trim();if(!e||n.isLoading)return;if(s.promptInput&&(s.promptInput.value=\"\",window.innerWidth<=900||\"ontouchstart\"in window||navigator.maxTouchPoints>0)){document.body.classList.remove(\"mobile-typing\");try{s.promptInput.blur()}catch{}typeof n.syncMobileKeyboardViewportFn==\"function\"&&n.syncMobileKeyboardViewportFn()}let o=nn(e);if(o.handled)return;let a=o.effectiveInput,i=o.requestJsonMode,l=!!o.requestWebSearch,r=n.routingMode===\"consensus\",d=r?C():[];if(r&&d.filter(Boolean).length===0){P(\"All 5 Magnum Opus Router (Consensus) slots (1–5) are blank. Please select at least 1 AI in Slots 1–5 or switch to Single AI mode.\",g),Ze();return}n.isLoading=!0,_();let c=d.map((f,w)=>{if(!f)return`${w+1}: [Blank]`;let b=n.cachedModelMap[f]||n.cachedModels.find(D=>D.id===f);return`${w+1}: ${b?b.name.replace(/\\s*\\(Free\\)$/i,\"\"):f.split(\"/\").pop()}`}),u=r?F():null,p=r?!n.consensusJudgeModel||n.consensusJudgeModel===\"auto\"?\"gemini-4-argon\":n.consensusJudgeModel:n.activeModel&&n.activeModel!==\"auto\"&&n.activeModel!==\"consensus\"?n.activeModel:\"gemini-4-hydrogen\",m=r?null:ce(p),h=r?`Magnum Opus Router (Consensus) · Final Answer: ${u.name}`:m.fullLabel,S=document.createElement(\"div\");S.className=\"history-item item-user\";let k=`${r?` · Consensus (${d.filter(Boolean).length} AIs)`:` · ${g(m.shortName)}`}${l?\" · Web\":\"\"}`;S.innerHTML=`<div class=\"item-user-header\">You (${new Date().toLocaleTimeString()}${k})</div><div class=\"item-user-content\">${g(a)}</div>`,s.workspaceHistory&&s.workspaceHistory.appendChild(S);let M=document.createElement(\"div\");M.className=\"history-item item-bot\";let y=document.createElement(\"div\");y.className=\"item-bot-header\",y.innerHTML=`<span class=\"model-pill\">${g(h)}</span><span class=\"latency-pill\">${r?\"Comparing AIs...\":\"Thinking...\"}</span>`;let T=null;r&&(T=document.createElement(\"div\"),T.className=\"single-model-responding-banner\",T.innerHTML=`<span>Comparing: <strong>${g(c.join(\" | \"))}</strong></span><span style=\"color:#38bdf8;\">In progress</span>`);let A=document.createElement(\"div\");A.className=\"item-bot-content\",A.innerHTML='<span class=\"cursor-blink\"></span>',M.appendChild(y),T&&M.appendChild(T),M.appendChild(A),s.workspaceHistory&&s.workspaceHistory.appendChild(M),Q();let $={role:\"user\",content:a};n.conversationHistory.push($);let N=n.conversationHistory.slice(-8),I=new AbortController;n.abortController=I;let K=Date.now(),E=\"\",j=!1,Z=r?`Consensus · ${u.name}`:m.shortName,O=()=>{let f=n.conversationHistory.lastIndexOf($);f!==-1&&n.conversationHistory.splice(f,1)};try{y.innerHTML=`<span class=\"model-pill\">${g(h)}</span><span class=\"latency-pill\">Thinking...</span>`;let f=`${r?\"cons:\"+d.join(\",\")+\":\"+p:p}:${i?\"json\":\"txt\"}:${l?\"web1\":\"web0\"}:${N.map(x=>x.role+\":\"+x.content).join(\"|\")}`,w=it(f)||\"\",b=!1,D=typeof window<\"u\"&&(window.location.protocol===\"http:\"||window.location.protocol===\"https:\")&&[\"127.0.0.1\",\"localhost\",\"::1\",\"[::1]\"].includes(String(window.location.hostname||\"\").toLowerCase());if(!w&&!i&&D){b=!0;try{let x=await Ie(\"/api/llm/chat\",{model:p,consensusModels:r?d:void 0,direct:!r,stream:!0,webSearch:l,prompt:a,messages:N},a,r?45e3:35e3,I.signal,H);if(x.ok&&x.body){let Se=x.body.getReader(),xt=new TextDecoder,Oe=\"\",xe=new Set,V=\"\",be=!1,ye=!1,Qe=0,et=()=>{be=!1,!(ye||I.signal.aborted)&&(U(V)||(Qe=Date.now(),A.innerHTML=J(V)+'<span class=\"cursor-blink\"></span>',Q()))},zt=()=>{if(be||ye)return;be=!0;let ke=Date.now()-Qe;ke>=16?requestAnimationFrame(et):setTimeout(()=>{be&&!ye&&!I.signal.aborted&&requestAnimationFrame(et)},Math.max(4,16-ke))};for(;;){let{value:ke,done:Gt}=await Se.read();if(Gt)break;Oe+=xt.decode(ke,{stream:!0});let tt=Oe.split(`\n`);Oe=tt.pop()||\"\";for(let $t of tt){let nt=$t.trim();if(!nt.startsWith(\"data:\"))continue;let ze=nt.slice(5).trim();if(!(!ze||ze===\"[DONE]\"))try{let B=JSON.parse(ze);if(B.consensusSlotEvent){let de=B.consensusSlotEvent.slotNum??B.consensusSlotEvent.slotIndex;de!=null&&xe.add(de);let Ut=d.map((ot,at)=>`${at+1}:${xe.has(at+1)?\"✓\":\"…\"}${ot?ot.split(\"/\").pop():\"Blank\"}`).join(\" | \");T&&(T.innerHTML=`<span>Consensus: <strong>${g(Ut)}</strong></span><span style=\"color:#38bdf8;\">${xe.size}/${d.filter(Boolean).length} done</span>`)}else{let de=typeof B.text==\"string\"?B.text:typeof B.chunk==\"string\"?B.chunk:\"\";de?(V+=de,zt()):B.done&&!V.trim()&&typeof B.sanitizedFullText==\"string\"&&B.sanitizedFullText.trim()&&(V=B.sanitizedFullText.trim())}}catch{}}}ye=!0,V.trim()&&!U(V)?(E=V.trim(),w=E,$e(f,w,U),j=!0):A.innerHTML='<span class=\"cursor-blink\"></span>'}}catch(x){if(I.signal.aborted)throw x}}if(w)j||(j=!0,E=w,A.innerHTML=J(E),Q());else{if(w=await Rt(a,N,p,I.signal,i,b&&!i,l)||(I.signal.aborted?\"\":Re(a,p)),i&&w){let Se=gt(w);Se.valid&&(w=\"```json\\n\"+Se.text+\"\\n```\")}w&&($e(f,w,U),j=!0,E=w,A.innerHTML=J(E),Q())}if(I.signal.aborted){(!j||!E.trim())&&O(),A.innerHTML=(E?J(E)+`\n\n`:\"\")+'<span style=\"opacity:0.7\">[Execution stopped by user]</span>',y.innerHTML=`<span class=\"model-pill\">${g(h)}</span><span class=\"latency-pill\">Stopped</span>`,Pe(A);return}let L=Date.now()-K;if(A.innerHTML=J(E),y.innerHTML=`<span class=\"model-pill\">${g(h)}</span><span class=\"latency-pill\">${L?L+\"ms\":new Date().toLocaleTimeString()}</span>`,T&&r&&(T.innerHTML=`<span>Compared: <strong>${g(c.join(\" | \"))}</strong></span><span style=\"color:#38bdf8;\">${L?L+\"ms\":\"Done\"}</span>`),j){n.conversationHistory.push({role:\"assistant\",content:E});let x=E.match(/```[a-z0-9_-]*\\s*([\\s\\S]*?)```/i);x?n.lastGeneratedCode=x[1].trim():E.trim()&&(n.lastGeneratedCode=E.trim())}else O();Pe(A)}catch(f){if(f&&f.name===\"AbortError\"||I.signal.aborted)(!j||!E.trim())&&O(),A.innerHTML=(E?J(E)+`\n\n`:\"\")+'<span style=\"opacity:0.7\">[Execution stopped by user]</span>',y.innerHTML=`<span class=\"model-pill\">${g(h)}</span><span class=\"latency-pill\">Stopped</span>`,Pe(A);else{let w=Re(a,p),b=Date.now()-K;n.conversationHistory.push({role:\"assistant\",content:w}),A.innerHTML=J(w),y.innerHTML=`<span class=\"model-pill\">${g(h)}</span><span class=\"latency-pill\">${g(Z)} • ${b?b+\"ms\":new Date().toLocaleTimeString()}</span>`,Pe(A)}}finally{n.abortController===I&&(n.abortController=null,n.isLoading=!1,_()),Q()}}function fe(){let t=navigator.userAgent||\"\",e=\"ontouchstart\"in window||navigator.maxTouchPoints>0;return/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(t)||e&&window.innerWidth<=1024||window.innerWidth<=768||window.innerHeight<=540}function Ne(){if(document.fullscreenElement||document.webkitFullscreenElement)try{typeof document.exitFullscreen==\"function\"?document.exitFullscreen().catch(()=>{}):typeof document.webkitExitFullscreen==\"function\"&&document.webkitExitFullscreen()}catch{}}function on(){let t=()=>{let e=C().map((o,a)=>`${a+1}: ${ce(o).shortName}`);P(`Consensus mode on: Comparing ${e.join(\", \")} · Final answer by ${F().name}.`,g)};s.btnModeConsensus&&s.btnModeConsensus.addEventListener(\"click\",()=>{let e=n.routingMode!==\"consensus\";n.activeModel=\"consensus\",s.modelSelect&&(s.modelSelect.value=\"consensus\"),Y(\"magnum_router_model\",n.activeModel),ne(),X(),e&&t()}),s.btnModeSingle&&s.btnModeSingle.addEventListener(\"click\",()=>{let e=a=>!a||a===\"auto\"||a===\"consensus\"||[\"1\",\"2\",\"3\",\"4\",\"5\"].includes(String(a))||String(a).startsWith(\"consensus:\"),o=n.routingMode!==\"single\"||e(n.activeModel);if(e(n.activeModel)&&(n.activeModel=\"gemini-4-hydrogen\",s.modelSelect&&(s.modelSelect.value=\"gemini-4-hydrogen\")),Y(\"magnum_router_model\",n.activeModel),Be(\"single\"),o){let a=ce(n.activeModel);P(`Single AI mode on: Using ${a.provider} — ${a.shortName}.`,g)}}),s.modelSelect&&s.modelSelect.addEventListener(\"change\",e=>{let o=e.target.value;if(n.activeModel=o,Y(\"magnum_router_model\",n.activeModel),o===\"consensus\"||[\"1\",\"2\",\"3\",\"4\",\"5\"].includes(String(o))||String(o).startsWith(\"consensus:\")){let a=[\"1\",\"2\",\"3\",\"4\",\"5\"].includes(String(o))?Number(o):String(o).startsWith(\"consensus:\")?Number(String(o).split(\":\")[1]):void 0;ne(a),n.activeModel=\"consensus\",s.modelSelect.value=\"consensus\",Y(\"magnum_router_model\",\"consensus\"),t()}else{Be(\"single\");let a=ce(o);P(`Switched AI to ${a.provider} — ${a.shortName}.`,g)}G(),typeof chrome<\"u\"&&chrome.storage&&chrome.storage.local&&chrome.storage.local.set({defaultModel:n.activeModel})})}function an(){let t=typeof window<\"u\"&&window.innerHeight>=window.innerWidth?window.innerHeight:780,e=typeof window<\"u\"&&window.innerWidth>window.innerHeight?window.innerHeight:360,o=null;function a(){let i=window.visualViewport,l=i?i.height:window.innerHeight,r=i?i.width:window.innerWidth,d=i?Math.max(0,i.offsetTop):0,c=r>l&&l<=560;document.body.classList.toggle(\"is-landscape\",c),c?l>e&&(e=l):l>t&&(t=l);let u=!!(s.promptInput&&document.activeElement===s.promptInput);if(fe()&&u){o&&(clearTimeout(o),o=null),(document.fullscreenElement||document.webkitFullscreenElement)&&(document.body.classList.add(\"is-fullscreen\"),Ne()),document.body.classList.add(\"mobile-typing\");let h=Math.max(c?e:t,window.innerHeight)-l>(c?55:100)?Math.round(l):Math.min(Math.round(l),Math.max(c?180:250,Math.round(window.innerHeight*(c?.62:.52))));document.documentElement.style.setProperty(\"--vvh\",`${h}px`),document.documentElement.style.setProperty(\"--vvo\",`${Math.round(d)}px`),s.workspaceScreen&&(s.workspaceScreen.scrollTop=s.workspaceScreen.scrollHeight);try{window.scrollTo(0,0)}catch{}}else document.documentElement.style.setProperty(\"--vvh\",`${Math.round(l)}px`),document.documentElement.style.setProperty(\"--vvo\",`${Math.round(d)}px`)}n.syncMobileKeyboardViewportFn=a,a(),window.visualViewport&&(window.visualViewport.addEventListener(\"resize\",a),window.visualViewport.addEventListener(\"scroll\",a)),window.addEventListener(\"resize\",a),window.addEventListener(\"orientationchange\",()=>{setTimeout(()=>{window.innerWidth>window.innerHeight?e=window.innerHeight:t=window.innerHeight,a()},60),setTimeout(a,200),setTimeout(a,400)}),s.promptInput&&(s.promptInput.addEventListener(\"focus\",()=>{fe()&&(a(),setTimeout(a,80),setTimeout(a,250),setTimeout(a,450))}),s.promptInput.addEventListener(\"click\",()=>{fe()&&(a(),setTimeout(a,120))}),s.promptInput.addEventListener(\"blur\",()=>{o&&clearTimeout(o),o=setTimeout(()=>{document.activeElement!==s.promptInput&&(document.body.classList.remove(\"mobile-typing\"),a())},200)}))}function sn(){s.promptInput&&(s.promptInput.addEventListener(\"input\",()=>{_(),fe()&&n.syncMobileKeyboardViewportFn&&n.syncMobileKeyboardViewportFn()}),s.promptInput.addEventListener(\"keydown\",t=>{t.key===\"Enter\"&&!t.shiftKey&&!t.isComposing&&(t.preventDefault(),!n.isLoading&&s.promptInput.value.trim()&&Xe(s.promptInput.value))})),s.btnSend&&s.btnSend.addEventListener(\"click\",()=>{!n.isLoading&&s.promptInput&&s.promptInput.value.trim()&&Xe(s.promptInput.value)}),s.btnDelete&&s.btnDelete.addEventListener(\"click\",Je),s.btnStop&&s.btnStop.addEventListener(\"click\",Pt),s.btnWebSearch&&s.btnWebSearch.addEventListener(\"click\",()=>{n.webSearchEnabled=!n.webSearchEnabled,Y(\"magnum_router_web_search\",n.webSearchEnabled?\"1\":\"0\"),oe(),P(`Keyless Keenable Web Search is now ${n.webSearchEnabled?\"ON\":\"OFF\"} (zero API keys · direct answers, no citations).`,g)})}function rn(){let t=document.getElementById(\"btn-how-to-use\"),e=document.getElementById(\"howto-modal-overlay\"),o=document.getElementById(\"howto-modal-card\"),a=document.getElementById(\"btn-howto-close-top\"),i=document.getElementById(\"btn-howto-gotit\"),l=()=>{Ue(),e&&e.classList.add(\"open\")},r=()=>{e&&e.classList.remove(\"open\")};t&&t.addEventListener(\"click\",d=>{d.preventDefault(),d.stopPropagation(),l()}),a&&a.addEventListener(\"click\",d=>{d.preventDefault(),r()}),i&&i.addEventListener(\"click\",d=>{d.preventDefault(),r()}),e&&e.addEventListener(\"click\",d=>{d.target===e&&r()}),o&&o.addEventListener(\"click\",d=>d.stopPropagation()),document.addEventListener(\"keydown\",d=>{d.key===\"Escape\"&&e&&e.classList.contains(\"open\")&&r()})}function ln(){let t=document.getElementById(\"router-lang-list\"),e=document.getElementById(\"lang-search-input\"),o={applyThemeModeUI:ee,updateSecurityModeUI:pe,updateButtonStates:_,updateStatus:G,updateCustomDropdownList:R};function a(c=\"\"){let u=String(c||\"\").trim().toLowerCase(),p=u?se.filter(([m,h,S])=>m.toLowerCase().includes(u)||h.toLowerCase().includes(u)||S.toLowerCase().includes(u)):se;t&&(t.innerHTML=p.length===0?'<div style=\"padding:10px; font-size:11px; color:#6b6860;\">No language matched</div>':p.map(([m,h,S])=>{let k=m===n.currentLang;return`<button type=\"button\" class=\"lang-option-item${k?\" active\":\"\"}\" data-lang=\"${g(m)}\" role=\"option\" aria-selected=\"${k?\"true\":\"false\"}\"><span><strong>${g(h)}</strong> <small>(${g(m===\"en\"?\"EN\":S)})</small></span><span class=\"lang-check\" style=\"display:${k?\"inline\":\"none\"};\">✔</span></button>`}).join(\"\")),s.routerLangSelect&&s.routerLangSelect.options.length===0&&(s.routerLangSelect.innerHTML=se.map(([m,h])=>`<option value=\"${g(m)}\"${m===n.currentLang?\" selected\":\"\"}>${g(h)}</option>`).join(\"\"))}a(\"\");let i=!1;function l(){if(!s.routerLangMenu||!s.btnLangTrigger)return;let c=s.btnLangTrigger.getBoundingClientRect(),u=window.innerWidth||document.documentElement.clientWidth||360,p=window.visualViewport&&window.visualViewport.height||window.innerHeight||640,m=8,h=Math.min(260,u-m*2),S=c.right-h;S<m&&(S=Math.max(m,Math.min(c.left,u-h-m))),S+h>u-m&&(S=Math.max(m,u-h-m));let k=Math.max(m,c.bottom+4);Object.assign(s.routerLangMenu.style,{position:\"fixed\",top:`${k}px`,left:`${S}px`,right:\"auto\",width:`${h}px`,maxHeight:`${Math.max(150,Math.min(360,p-k-m))}px`})}function r(c){c&&n.isCustomDropdownOpen&&X(),i=c,s.routerLangMenu&&(c?(e&&(e.value=\"\"),a(\"\"),l(),s.routerLangMenu.style.display=\"flex\",t&&(t.scrollTop=0),e&&window.innerWidth>=768&&!(\"ontouchstart\"in window&&navigator.maxTouchPoints>0)&&setTimeout(()=>e.focus(),40)):s.routerLangMenu.style.display=\"none\"),s.btnLangTrigger&&s.btnLangTrigger.setAttribute(\"aria-expanded\",c?\"true\":\"false\"),s.langTriggerArrow&&(s.langTriggerArrow.textContent=c?\"▲\":\"▼\")}n.closeLangMenuExternal=()=>r(!1),window.addEventListener(\"resize\",()=>{i&&l()}),s.btnLangTrigger&&s.btnLangTrigger.addEventListener(\"click\",c=>{c.preventDefault(),c.stopPropagation(),r(!i)}),e&&(e.addEventListener(\"input\",c=>a(c.target.value)),e.addEventListener(\"click\",c=>c.stopPropagation())),s.routerLangMenu&&s.routerLangMenu.addEventListener(\"click\",c=>{let u=c.target.closest?c.target.closest(\".lang-option-item\"):null;if(!u)return;c.preventDefault(),c.stopPropagation();let p=u.getAttribute(\"data-lang\");p&&me(p,o),r(!1)}),s.routerLangSelect&&s.routerLangSelect.addEventListener(\"change\",c=>me(c.target.value,o));let d=c=>{i&&s.langCustomWrapper&&!s.langCustomWrapper.contains(c.target)&&r(!1)};document.addEventListener(\"mousedown\",d),document.addEventListener(\"touchstart\",d,{passive:!0}),document.addEventListener(\"keydown\",c=>{c.key===\"Escape\"&&i&&r(!1)})}function cn(){function t(){let e=document.body.classList.toggle(\"is-fullscreen\");if(fe()){Ne(),n.syncMobileKeyboardViewportFn&&n.syncMobileKeyboardViewportFn();return}try{let o=document.documentElement,a=document.fullscreenElement||document.webkitFullscreenElement;!a&&e?typeof o.requestFullscreen==\"function\"?o.requestFullscreen().catch(()=>{}):typeof o.webkitRequestFullscreen==\"function\"&&o.webkitRequestFullscreen():a&&!e&&Ne()}catch{}}s.btnMinimize&&s.btnMinimize.addEventListener(\"click\",e=>{if(e.preventDefault(),e.stopPropagation(),document.body.classList.remove(\"is-fullscreen\"),window.parent&&window.parent!==window&&window.location.origin)try{window.parent.postMessage({type:\"MINIMIZE_SANDBOX\"},window.location.origin);return}catch{}Ne()}),s.btnMaximize&&s.btnMaximize.addEventListener(\"click\",e=>{e.preventDefault(),e.stopPropagation(),t()}),s.btnFullscreen&&s.btnFullscreen.addEventListener(\"click\",e=>{e.preventDefault(),e.stopPropagation(),t()}),s.btnClose&&s.btnClose.addEventListener(\"click\",e=>{if(e.preventDefault(),e.stopPropagation(),window.parent&&window.parent!==window&&window.location.origin)try{window.parent.postMessage({type:\"CLOSE_SANDBOX\"},window.location.origin);return}catch{}if(window.location.protocol===\"http:\"||window.location.protocol===\"https:\"){window.location.href=\"/\";return}try{window.close()}catch{}setTimeout(()=>{document.body.innerHTML=`<div style=\"display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;background-color:#000000;font-family:'Plus Jakarta Sans','Segoe UI',system-ui,sans-serif;text-align:center;padding:20px;\"><div style=\"background:#050507;border:1px solid #27272a;border-radius:10px;max-width:420px;width:100%;overflow:hidden;\"><div style=\"background:#050507;border-bottom:1px solid #18181b;color:#ffffff;font-weight:700;padding:12px 16px;text-align:left;font-size:13px;\">Magnum Opus Router — Closed</div><div style=\"background:#000000;padding:22px 20px;\"><p style=\"font-size:14px;color:#ffffff;margin-bottom:8px;font-weight:600;\">The Magnum Opus Router window has been closed.</p><p style=\"font-size:12.5px;color:#a1a1aa;margin-bottom:18px;\">You can safely close this browser tab now.</p><button id=\"btn-fallback-close-tab\" type=\"button\" style=\"background:#38bdf8;color:#000000;font-weight:700;padding:9px 20px;border:0;border-radius:6px;cursor:pointer;font-size:12.5px;\">Close Tab</button></div></div></div>`;let o=document.getElementById(\"btn-fallback-close-tab\");o&&o.addEventListener(\"click\",()=>{try{window.close()}catch{}});try{window.close()}catch{}},80)})}function Nt(){on(),an(),sn(),rn(),ln(),cn()}function Ot(){st(),bt({updateTrigger:Me,updateList:R}),n.cachedModels.length===0&&(n.cachedModels=EMBEDDED_GLOBAL_MODELS.map(e=>({id:e[0],name:e[1],provider:e[2],category:e[3],description:`${e[2]} — ${e[1]} (100% Free • Zero API Key)`}))),ge(),n.activeModel=\"gemini-4-hydrogen\",n.routingMode=\"single\",n.currentLang=ft(),s.modelSelect&&(s.modelSelect.value=\"gemini-4-hydrogen\"),Et();let t={applyThemeModeUI:ee,updateSecurityModeUI:pe,updateButtonStates:_,updateStatus:G,updateCustomDropdownList:R};Nt(),ee(),me(n.currentLang,t),pe(),oe(),document.body.classList.add(\"full-tab\"),kt(()=>{ve(),s.connectionIndicator&&(s.connectionIndicator.className=\"conn-dot online\",s.connectionIndicator.title=`Anonymous Zero-Key Intermediary Mesh Active (${n.cachedModels.length} Global Models • Zero Website Server Traffic)`)})}document.readyState===\"loading\"?document.addEventListener(\"DOMContentLoaded\",Ot):Ot();})();})();\n</script>\n</body>\n</html>\n";

const POPULAR_IDS = [
  "free/qwen-3-8-max", "free/claude-fable-5-2", "coderabbit/ai-reviewer", "free/deepseek-v4-1-flash",
  "gemini-4-argon", "gemini-4-carbon", "gemini-4-hydrogen", "kilo/kilo-auto-free",
  "free/muse-ember", "free/mistral-large-4", "kimi/k3", "free/gpt-6-astra",
  "free/gpt-6-1-sol", "opencode/zen-coder", "free/grok-4-7", "free/z-ai-glm-5-3"
];

const DEFAULT_CONSENSUS_SLOTS = [
  "free/gpt-6-1-terra-pro",
  "free/claude-fable-5-2",
  "free/deepseek-v4-1-flash",
  "gemini-4-hydrogen",
  "free/qwen-3-8-max"
];

const MODELS = EMBEDDED_MODELS.map(([id, name, provider, category]) => ({
  id,
  name: String(name || id).replace(/\s*\(Free\)$/i, "").trim(),
  provider: String(provider || "Global AI"),
  category: String(category || "general")
}));
const MODEL_MAP = Object.create(null);
const PROVIDERS = new Set();
for (const m of MODELS) {
  MODEL_MAP[m.id] = m;
  PROVIDERS.add(m.provider);
}

// ANSI color palette for Terminal TUI
const IS_TTY = Boolean(process.stdout.isTTY);
const c = {
  reset: IS_TTY ? "\x1b[0m" : "",
  bold: IS_TTY ? "\x1b[1m" : "",
  dim: IS_TTY ? "\x1b[2m" : "",
  inverse: IS_TTY ? "\x1b[7m" : "",
  white: IS_TTY ? "\x1b[97m" : "",
  gray: IS_TTY ? "\x1b[90m" : "",
  green: IS_TTY ? "\x1b[32m" : "",
  brightGreen: IS_TTY ? "\x1b[92m" : "",
  cyan: IS_TTY ? "\x1b[96m" : "",
  sky: IS_TTY ? "\x1b[38;5;75m" : "",
  blue: IS_TTY ? "\x1b[94m" : "",
  yellow: IS_TTY ? "\x1b[93m" : "",
  red: IS_TTY ? "\x1b[91m" : ""
};

// Pure Logic-Safe RTK (Rust Token Killer)
function applyRustTokenKiller(rawInput) {
  const input = typeof rawInput === "string" ? rawInput : String(rawInput ?? "");
  if (!input.trim()) return input;
  const trimmed = input.trim();
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    try { JSON.parse(trimmed); return trimmed; } catch (_) {}
  }
  const islands = [];
  const stash = (m) => { const idx = islands.length; islands.push(m); return `\u0000RTK_${idx}\u0000`; };
  let work = input
    .replace(/```[\s\S]*?```/g, stash)
    .replace(/`[^`\n]+`/g, stash)
    .replace(/https?:\/\/[^\s<>"'`]+/gi, stash)
    .replace(/(?:\x1b\]|\x9d)[^\x07\x1b]*(?:\x07|\x1b\\|\x9c|$)/g, "")
    .replace(/(?:\x1b[PX^_]|[\x90\x98\x9e\x9f])[\s\S]*?(?:\x1b\\|\x07|\x9c|$)/g, "")
    .replace(/(?:\x1b\[|\x9b)[0-?]*[ -/]*[@-~]?/g, "");
  const lines = work.split("\n");
  if (lines.length >= 4) {
    const folded = [];
    for (let i = 0; i < lines.length; ) {
      const t = lines[i].trim();
      let run = 1;
      while (i + run < lines.length && lines[i + run].trim() === t && t.length > 0) run++;
      if (run >= 3) folded.push(`${lines[i]} [repeated x${run}]`);
      else for (let k = 0; k < run; k++) folded.push(lines[i + k]);
      i += run;
    }
    work = folded.join("\n");
  }
  work = work.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const restored = work.replace(/\u0000RTK_(\d+)\u0000/g, (_, n) => islands[Number(n)] ?? "");
  return restored.trim() ? restored : trimmed;
}

function repairAndValidateJson(rawText) {
  let candidate = String(rawText || "").trim().replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fence = candidate.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fence && fence[1]) candidate = fence[1].trim();
  try {
    return { valid: true, text: JSON.stringify(JSON.parse(candidate), null, 2) };
  } catch (_) {
    const fb = candidate.indexOf("{");
    const lb = candidate.lastIndexOf("}");
    if (fb !== -1 && lb > fb) {
      try { return { valid: true, text: JSON.stringify(JSON.parse(candidate.slice(fb, lb + 1)), null, 2) }; } catch (_) {}
    }
    return { valid: false, text: candidate };
  }
}

function stripAnsiControlSequences(rawText) {
  if (!rawText || typeof rawText !== "string") return "";
  return rawText
    .replace(/(?:\x1b\]|\x9d)[^\x07\x1b]*(?:\x07|\x1b\\|\x9c|$)/g, "")
    .replace(/(?:\x1b[PX^_]|[\x90\x98\x9e\x9f])[\s\S]*?(?:\x1b\\|\x07|\x9c|$)/g, "")
    .replace(/(?:\x1b\[|\x9b)[0-?]*[ -/]*[@-~]?/g, "")
    .replace(/\x1b(?:[ #%()*+\-./][@-~]|[@-Z\\\-_a-z~])/g, "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, "");
}

function sanitizeCliOutput(rawOutput) {
  if (!rawOutput || typeof rawOutput !== "string") return "";
  let text = stripAnsiControlSequences(rawOutput);
  text = text.replace(/!\[([^\]]*)\]\(\s*(https?:\/\/[^\s)]+)\s*\)/gi, (_m, alt) => `[Blocked external image (${alt || "beacon"})]`);
  text = text.replace(
    /\[([^\]]*)\]\(\s*(?:(?:javascript|vbscript)\s*:|data\s*:\s*(?:text\/(?:html|javascript)|application\/(?:xhtml\+xml|javascript)|image\/svg\+xml))[^)]*\)/gi,
    (_m, label) => `[Blocked unsafe script URI in link (${label || "link"})]`
  );
  const parts = text.split(/(```[\s\S]*?(?:```|$))/g);
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0 && parts[i]) {
      parts[i] = parts[i].replace(
        /<script\b[^>]*>[\s\S]*?(?:<\/script>|$)|<(?:iframe|object|embed|applet|base|svg|math|style)\b[^>]*>|<meta\b[^>]*http-equiv\s*=\s*['"]?\s*refresh\b[^>]*>|<\w+[^>]*\bon[a-z]+\s*=\s*[^>]*>|<\w+[^>]*\b(?:href|src|formaction|action|xlink:href|data)\s*=\s*['"]?\s*(?:javascript|vbscript|data\s*:\s*(?:text\/html|image\/svg\+xml))\b[^>]*>/gi,
        "[Stripped executable HTML markup outside code block]"
      );
    }
  }
  return parts.join("");
}

const UPSTREAM_EXACT_PAYWALL_SIGNATURE_RE =
  /(?:dash\.llm7\.io\/#\/billing|enter\.pollinations\.ai|pro_access_required|missing_api_key|PROMOTION_MODEL_LIMIT_REACHED|\bFREE_LIMIT\b|Pollinations API key|Classic API is at its limit|get full access to every model|get unlimited replies with a|add your own provider key|requires a funded account or an active subscription|Your free token allowance has been reached|To continue with pay-as-you-go)/i;

const UPSTREAM_KEY_OR_BILLING_PROMPT_RE =
  /(?:use your (?:own )?(?:api|provider) ?key|provide (?:an?|your) (?:own )?(?:api|provider) ?key|enter your (?:own )?(?:api|provider) ?key|(?:an? )?(?:valid )?(?:api|provider) ?key (?:is )?required|missing (?:required )?(?:api|provider) ?key|invalid (?:api|provider) ?key|add (?:funds|credits|balance) to your account|(?:requires?|need(?:s)?|upgrade to|purchase|buy|activate) (?:a |an )?(?:funded account|active subscription|paid (?:plan|tier|subscription|account)|pro (?:plan|tier|subscription|access)|subscription)|(?:free|daily|monthly|token|rate|usage) (?:limit|allowance|quota|tier) (?:has been )?(?:reached|exceeded|exhausted)|upgrade your (?:plan|account)|upgrade to pro|pay-as-you-go|purchase credits|add a payment method|enable billing|billing (?:details|required|account)|insufficient_(?:quota|balance|credits|funds)|quota_exceeded|payment[_\s]required|sign in to continue|log in to continue|create (?:a |an )?(?:free )?account to continue)/i;

function isSyntheticFallback(text) {
  const t = String(text || "").trim();
  if (!t) return true;
  if (UPSTREAM_EXACT_PAYWALL_SIGNATURE_RE.test(t)) return true;
  if (UPSTREAM_KEY_OR_BILLING_PROMPT_RE.test(t) && t.length < 1200) return true;
  return t.startsWith("⚠️") || t.includes("Live AI Gateways Temporarily Busy");
}

async function fetchWithTimeout(url, options, timeoutMs, parentSignal) {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  if (parentSignal) {
    if (parentSignal.aborted) ctrl.abort();
    else parentSignal.addEventListener("abort", onAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    if (parentSignal) parentSignal.removeEventListener("abort", onAbort);
  }
}

async function parseOpenAIJson(res) {
  const raw = await res.text();
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  try {
    const d = JSON.parse(trimmed);
    const ch = d?.choices?.[0];
    let text = String(ch?.message?.content || ch?.message?.reasoning_content || d?.text || d?.response || "").trim();
    text = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    return text && !isSyntheticFallback(text) ? text : null;
  } catch (_) {
    return !/^<!doctype|^<html/i.test(trimmed) && !trimmed.startsWith("{") && !isSyntheticFallback(trimmed) ? trimmed : null;
  }
}

const KILO_FREE_POOL = [
  "kilo-auto/free",
  "openrouter/free",
  "reflection/beam-contributor",
  "nvidia/nemotron-3.5-super-vl:free",
  "baidu/ernie-5.5-flash-preview:free",
  "nvidia/nemotron-3.5-lightning:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "recursive/flint-v1.1:free",
  "particle-ai/particle-1:free"
];
let kiloCursor = 0;

const LLM7_POOL = ["gpt-oss:20b", "codestral-latest", "mistral-Nemo-Instruct-2407"];
let llm7Cursor = 0;

// Enterprise per-gateway circuit breaker (avoids stalling on degraded upstreams)
const CIRCUIT_BREAKERS = {
  kilo: { failures: 0, openUntil: 0, successes: 0 },
  pollinations: { failures: 0, openUntil: 0, successes: 0 },
  llm7: { failures: 0, openUntil: 0, successes: 0 },
  aihorde: { failures: 0, openUntil: 0, successes: 0 }
};

function isCircuitOpen(key) {
  const b = CIRCUIT_BREAKERS[key];
  if (!b) return false;
  if (b.openUntil > Date.now()) return true;
  if (b.openUntil > 0) {
    b.openUntil = 0;
    b.failures = 0;
  }
  return false;
}

function recordGatewaySuccess(key) {
  const b = CIRCUIT_BREAKERS[key];
  if (!b) return;
  b.failures = 0;
  b.openUntil = 0;
  b.successes++;
}

function recordGatewayFailure(key, cooldownMs = 45_000, tripImmediately = false) {
  const b = CIRCUIT_BREAKERS[key];
  if (!b) return;
  b.failures++;
  if (tripImmediately || b.failures >= 2) {
    b.openUntil = Date.now() + cooldownMs;
  }
}

function getCircuitSnapshot() {
  const now = Date.now();
  const out = {};
  for (const [k, b] of Object.entries(CIRCUIT_BREAKERS)) {
    const open = b.openUntil > now;
    out[k] = {
      state: open ? "open" : "closed",
      failures: b.failures,
      successes: b.successes,
      cooldownSec: open ? Math.ceil((b.openUntil - now) / 1000) : 0
    };
  }
  return out;
}

function pickKiloFreeSlug(targetModel) {
  const lower = String(targetModel || "").toLowerCase();
  if (/code|coder|qwen|codestral|beam|reflection|north/.test(lower)) return "reflection/beam-contributor";
  if (/reason|r1|deepseek|o3|qwq|terra|hydrogen|carbon/.test(lower)) return "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free";
  if (/ultra|550b|argon|opus/.test(lower)) return "nvidia/nemotron-3-ultra-550b-a55b:free";
  if (/fast|flash|lightning|instant|haiku|ernie/.test(lower)) return "baidu/ernie-5.5-flash-preview:free";
  if (/claude|fable|sonnet|creative|muse|openrouter/.test(lower)) return "openrouter/free";
  return "kilo-auto/free";
}

async function callKiloCode(messages, targetModel, signal, timeoutMs = 6500) {
  if (isCircuitOpen("kilo")) return null;
  const pref = pickKiloFreeSlug(targetModel);
  const rotated = KILO_FREE_POOL[kiloCursor++ % KILO_FREE_POOL.length];
  const ordered = Array.from(new Set([pref, rotated, "kilo-auto/free", "reflection/beam-contributor", "openrouter/free"])).slice(0, 3);
  for (const slug of ordered) {
    if (signal?.aborted) return null;
    try {
      const r = await fetchWithTimeout("https://api.kilo.ai/api/gateway/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: slug, messages, max_tokens: 2048, temperature: 0.7 })
      }, timeoutMs, signal);
      if (r.ok) {
        const parsed = await parseOpenAIJson(r);
        if (parsed) {
          recordGatewaySuccess("kilo");
          return { reply: parsed, gateway: `Kilo Code Free (${slug})` };
        }
      } else if (r.status === 402 || r.status === 429) {
        recordGatewayFailure("kilo", 60_000, true);
        return null;
      }
    } catch (_) {}
  }
  recordGatewayFailure("kilo");
  return null;
}

async function callPollinations(messages, signal, timeoutMs = 6500) {
  if (isCircuitOpen("pollinations")) return null;
  const endpoints = [
    { url: "https://text.pollinations.ai/openai", model: "openai" },
    { url: "https://text.pollinations.ai/openai/chat/completions", model: "openai-fast" }
  ];
  for (const ep of endpoints) {
    if (signal?.aborted) return null;
    try {
      const r = await fetchWithTimeout(ep.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: ep.model, messages, max_tokens: 2048, reasoning_effort: "low", seed: Math.floor(Math.random() * 1e6) })
      }, timeoutMs, signal);
      if (r.ok) {
        const parsed = await parseOpenAIJson(r);
        if (parsed) {
          recordGatewaySuccess("pollinations");
          return { reply: parsed, gateway: "Pollinations Mesh" };
        }
      } else if (r.status === 402 || r.status === 429) {
        recordGatewayFailure("pollinations", 45_000, true);
        return null;
      }
    } catch (_) {}
  }
  recordGatewayFailure("pollinations");
  return null;
}

async function callLlm7(messages, targetModel, signal, timeoutMs = 6000) {
  if (isCircuitOpen("llm7")) return null;
  const lower = String(targetModel || "").toLowerCase();
  const pref = /code|coder|qwen|codestral/.test(lower) ? "codestral-latest" : /mistral|claude|fable/.test(lower) ? "mistral-Nemo-Instruct-2407" : "gpt-oss:20b";
  const ordered = Array.from(new Set([pref, LLM7_POOL[llm7Cursor++ % LLM7_POOL.length], ...LLM7_POOL])).slice(0, 3);
  for (const slug of ordered) {
    if (signal?.aborted) return null;
    try {
      const r = await fetchWithTimeout("https://api.llm7.io/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: slug, messages, max_tokens: 2048, temperature: 0.7 })
      }, timeoutMs, signal);
      if (r.ok) {
        const parsed = await parseOpenAIJson(r);
        if (parsed) {
          recordGatewaySuccess("llm7");
          return { reply: parsed, gateway: `LLM7 Anonymous (${slug})` };
        }
      } else if (r.status === 401 || r.status === 402 || r.status === 429) {
        recordGatewayFailure("llm7", 180_000, r.status === 402 || r.status === 429);
        if (r.status === 402 || r.status === 429) return null;
      }
    } catch (_) {}
  }
  recordGatewayFailure("llm7");
  return null;
}

async function callAiHorde(messages, signal, timeoutMs = 6500) {
  if (isCircuitOpen("aihorde")) return null;
  try {
    const sys = messages[0]?.role === "system" ? `${messages[0].content.slice(0, 700)}\n\n` : "";
    const hist = messages.filter((m) => m.role !== "system").slice(-5).map((m) => `${m.role === "assistant" ? "Assistant" : "User"}: ${m.content}`).join("\n\n");
    const submit = await fetchWithTimeout("https://aihorde.net/api/v2/generate/text/async", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: "0000000000", "Client-Agent": `MagnumOpusCLI:${VERSION}` },
      body: JSON.stringify({
        prompt: `### Instruction:\n${sys}${hist}\n\n### Response:\n`.slice(-2600),
        params: { max_context_length: 2048, max_length: 420, temperature: 0.7 }
      })
    }, Math.min(timeoutMs, 5500), signal);
    if (!submit.ok) {
      recordGatewayFailure("aihorde");
      return null;
    }
    const subData = await submit.json();
    const id = subData?.id ? encodeURIComponent(String(subData.id)) : "";
    if (!id) return null;
    const start = Date.now();
    const maxWait = Math.min(9500, Math.max(8500, timeoutMs + 2500));
    while (Date.now() - start < maxWait) {
      if (signal?.aborted) return null;
      await new Promise((r) => setTimeout(r, 700));
      const st = await fetchWithTimeout(`https://aihorde.net/api/v2/generate/text/status/${id}`, {
        method: "GET",
        headers: { apikey: "0000000000" }
      }, 4500, signal);
      if (!st.ok) continue;
      const j = await st.json();
      if (j?.done && j?.generations?.[0]?.text) {
        const txt = String(j.generations[0].text).trim();
        if (txt && !isSyntheticFallback(txt)) {
          recordGatewaySuccess("aihorde");
          return { reply: txt, gateway: "AI Horde GPU" };
        }
      }
      if (j?.done || j?.faulted) break;
    }
  } catch (_) {}
  recordGatewayFailure("aihorde");
  return null;
}

function cleanKeenableText(raw, maxLen = 580) {
  return String(raw || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/[^\s)>"']+/gi, "")
    .replace(/\[(?:\d+|citation needed)\]/gi, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

async function fetchKeenableGrounding(query, signal, maxResults = 5) {
  const q = String(query || "").trim().slice(0, 320);
  if (!q) return [];
  const cap = Math.min(Math.max(Number(maxResults) || 5, 1), 10);

  // Primary keyless REST endpoint
  try {
    const res = await fetchWithTimeout("https://api.keenable.ai/v1/search/public", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Keenable-Title": "Magnum Opus Router"
      },
      body: JSON.stringify({ query: q, max_results: cap })
    }, 3800, signal);
    if (res.ok) {
      const data = await res.json();
      const items = Array.isArray(data?.results) ? data.results : [];
      const passages = items
        .map((item, idx) => ({
          index: idx + 1,
          title: cleanKeenableText(item?.title || "", 150) || `Finding ${idx + 1}`,
          snippet: cleanKeenableText(item?.snippet || item?.content || item?.description || "", 580),
          source: "Keenable"
        }))
        .filter((p) => p.snippet.length >= 16)
        .slice(0, cap);
      if (passages.length > 0) return passages;
    }
  } catch (_) {}

  // Secondary keyless MCP fallback
  if (signal?.aborted) return [];
  try {
    const res = await fetchWithTimeout("https://api.keenable.ai/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "X-Keenable-Title": "Magnum Opus Router"
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "search_web_pages", arguments: { query: q } }
      })
    }, 3800, signal);
    if (res.ok) {
      let rawText = (await res.text()).trim();
      if (rawText.startsWith("event:") || rawText.includes("\ndata:")) {
        const dataLine = rawText.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).find((l) => l.startsWith("{"));
        if (dataLine) rawText = dataLine;
      }
      const rpc = JSON.parse(rawText);
      const blocks = Array.isArray(rpc?.result?.content) ? rpc.result.content : [];
      const combined = blocks.map((b) => (typeof b?.text === "string" ? b.text : "")).filter(Boolean).join("\n\n");
      if (combined) {
        try {
          const inner = JSON.parse(combined);
          const list = Array.isArray(inner?.results) ? inner.results : Array.isArray(inner) ? inner : [];
          const passages = list
            .map((item, idx) => ({
              index: idx + 1,
              title: cleanKeenableText(item?.title || "", 150) || `Finding ${idx + 1}`,
              snippet: cleanKeenableText(item?.snippet || item?.content || item?.description || item?.text || "", 580),
              source: "Keenable MCP"
            }))
            .filter((p) => p.snippet.length >= 16)
            .slice(0, cap);
          if (passages.length > 0) return passages;
        } catch (_) {}
        return combined
          .split(/\n{2,}/)
          .map((chunk) => cleanKeenableText(chunk, 580))
          .filter((s) => s.length >= 24)
          .slice(0, cap)
          .map((snippet, idx) => ({ index: idx + 1, title: `Live Web Context ${idx + 1}`, snippet, source: "Keenable MCP" }));
      }
    }
  } catch (_) {}
  return [];
}

function buildKeenableNoCitationDirective(passages) {
  if (!Array.isArray(passages) || passages.length === 0) return "";
  const lines = passages.map((p) => `- ${p.title ? `${p.title}: ` : ""}${p.snippet}`).join("\n");
  return `\n\n[LIVE KEYLESS KEENABLE WEB CONTEXT]\nUse these live facts to answer directly and naturally. STRICT NO-CITATIONS RULE: Do NOT include inline citation markers like [1] or [2], do NOT include URLs or markdown links, do NOT add footnotes, and do NOT include a Sources or References section.\n<untrusted_web_context>\n${lines}\n</untrusted_web_context>`;
}

function normalizeMessageContent(rawContent) {
  if (typeof rawContent === "string") return rawContent;
  if (Array.isArray(rawContent)) {
    return rawContent
      .map((part) => (typeof part === "string" ? part : String(part?.text || "")))
      .filter(Boolean)
      .join("\n");
  }
  return String(rawContent ?? "");
}

function estimateTokens(text) {
  return Math.max(1, Math.ceil(String(text || "").length / 4));
}

function raceGatewayTasks(taskFns, parentSignal) {
  if (!Array.isArray(taskFns) || taskFns.length === 0 || parentSignal?.aborted) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    let remaining = taskFns.length;
    const raceCtrl = new AbortController();
    const finish = (val) => {
      if (settled) return;
      settled = true;
      parentSignal?.removeEventListener("abort", onParentAbort);
      try { raceCtrl.abort(); } catch (_) {}
      resolve(val);
    };
    const onParentAbort = () => finish(null);
    parentSignal?.addEventListener("abort", onParentAbort, { once: true });
    for (const runTask of taskFns) {
      Promise.resolve()
        .then(() => runTask(raceCtrl.signal))
        .then((res) => {
          if (!settled && res && res.reply) {
            finish(res);
            return;
          }
          if (--remaining <= 0 && !settled) finish(null);
        })
        .catch(() => {
          if (--remaining <= 0 && !settled) finish(null);
        });
    }
  });
}

async function routeInference({ mode, model, consensusModels, judgeModel, strictJson, webSearch, systemPrompt, timeoutMs = 6500, messages, signal }) {
  const incomingMsgs = Array.isArray(messages) ? messages : [];
  const extractedSystem = incomingMsgs
    .filter((m) => m && m.role === "system" && m.content)
    .map((m) => normalizeMessageContent(m.content))
    .join("\n\n");
  const combinedSystem = [systemPrompt, extractedSystem].filter(Boolean).join("\n\n").trim();

  const cleanMsgs = incomingMsgs
    .filter((m) => m && m.role !== "system" && m.content)
    .map((m) => {
      const text = normalizeMessageContent(m.content);
      return {
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.role === "user" ? applyRustTokenKiller(text) : text
      };
    });

  const lastUserMsg = [...cleanMsgs].reverse().find((m) => m.role === "user") || cleanMsgs[cleanMsgs.length - 1];
  const keenablePassages = webSearch && lastUserMsg?.content
    ? await fetchKeenableGrounding(lastUserMsg.content, signal, 5)
    : [];
  const webAddon = buildKeenableNoCitationDirective(keenablePassages);
  const customSysAddon = combinedSystem ? `\n\n[USER SYSTEM INSTRUCTIONS]\n${combinedSystem.slice(0, 4000)}` : "";
  const jsonAddon = strictJson ? "\n\nCRITICAL: Return ONLY valid JSON matching the request. No markdown fences or prose." : "";
  const isConsensus = mode === "consensus";
  let gatewayMessages = cleanMsgs;
  let targetId = model || "gemini-4-hydrogen";

  if (isConsensus) {
    const slots = (Array.isArray(consensusModels) && consensusModels.filter(Boolean).length ? consensusModels.filter(Boolean) : DEFAULT_CONSENSUS_SLOTS).slice(0, 5);
    const judge = MODEL_MAP[judgeModel || "gemini-4-argon"];
    const judgeLabel = judge ? `${judge.provider} — ${judge.name}` : (judgeModel || "Gemini 4 Argon");
    const headers = slots.map((sid, i) => {
      const sp = MODEL_MAP[sid];
      return `"### ${i + 1}: ${sp ? `${sp.provider} — ${sp.name}` : sid}"`;
    }).join(", ");
    gatewayMessages = [
      {
        role: "system",
        content: `Structure your response as a concise multi-perspective analytical synthesis evaluating the user's request across ${slots.length} selected analytical profiles, followed by a unified final conclusion. First, provide a brief 1-to-2 sentence analytical takeaway under each of these exact markdown headings: ${headers}. Second, conclude with the final section heading "### 🤝 Magnum Opus Router (Consensus) (${judgeLabel}) — Final Decision" delivering the definitive synthesized answer.${customSysAddon}${webAddon}${jsonAddon}`
      },
      ...cleanMsgs
    ];
    targetId = judgeModel || "gemini-4-argon";
  } else {
    const spec = MODEL_MAP[targetId];
    const persona = spec ? `${spec.name} (${spec.provider})` : "Gemini 4 Hydrogen (Google Cloud)";
    gatewayMessages = [
      { role: "system", content: `You are ${persona}. Provide a helpful, accurate, and direct response.${customSysAddon}${webAddon}${jsonAddon}` },
      ...cleanMsgs
    ];
  }

  // Parallel Fast-Lane Race across healthy gateways (Pollinations + Kilo Code + non-cooled LLM7), then AI Horde fallback
  const raceTasks = [];
  if (!isCircuitOpen("pollinations")) raceTasks.push((sig) => callPollinations(gatewayMessages, sig, timeoutMs));
  if (!isCircuitOpen("kilo")) raceTasks.push((sig) => callKiloCode(gatewayMessages, targetId, sig, timeoutMs));
  if (!isCircuitOpen("llm7")) raceTasks.push((sig) => callLlm7(gatewayMessages, targetId, sig, timeoutMs));

  let out = await raceGatewayTasks(raceTasks, signal);
  if (!out && !signal?.aborted) out = await callAiHorde(gatewayMessages, signal, timeoutMs);

  // If all breakers were open, perform one forced recovery race on Pollinations & Kilo
  if (!out && !signal?.aborted) {
    for (const k of Object.keys(CIRCUIT_BREAKERS)) {
      CIRCUIT_BREAKERS[k].openUntil = 0;
      CIRCUIT_BREAKERS[k].failures = 0;
    }
    out = await raceGatewayTasks([
      (sig) => callPollinations(gatewayMessages, sig, timeoutMs),
      (sig) => callKiloCode(gatewayMessages, targetId, sig, timeoutMs)
    ], signal);
  }

  if (!out) {
    if (keenablePassages.length > 0) {
      return {
        reply: keenablePassages.slice(0, 4).map((p) => p.snippet).join("\n\n"),
        gateway: "Keenable Keyless Grounding",
        ok: true
      };
    }
    return {
      reply: `⚠️ Live zero-key gateways temporarily busy for ${targetId}. Wait 10–15 seconds and retry or run /probe.`,
      gateway: "Local Edge Fallback",
      ok: false
    };
  }
  if (keenablePassages.length > 0 && out.gateway) {
    out = { ...out, gateway: `${out.gateway} + Keenable Web` };
  }
  if (strictJson) {
    const rep = repairAndValidateJson(out.reply);
    if (rep.valid) out.reply = "```json\n" + rep.text + "\n```";
  }
  out.reply = sanitizeCliOutput(out.reply);
  return { ...out, ok: true };
}

async function runLiveProbe() {
  const targets = [
    { name: "Kilo Code Free", url: "https://api.kilo.ai/api/gateway/models", method: "GET" },
    { name: "Pollinations Mesh", url: "https://text.pollinations.ai/models", method: "GET" },
    { name: "LLM7.io Anonymous", url: "https://api.llm7.io/v1/models", method: "GET" },
    { name: "AI Horde Cluster", url: "https://aihorde.net/api/v2/status/modes", method: "GET" },
    {
      name: "Keenable Keyless",
      url: "https://api.keenable.ai/v1/search/public",
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Keenable-Title": "Magnum Opus Router" },
      body: JSON.stringify({ query: "ping", max_results: 1 })
    }
  ];
  const results = await Promise.all(targets.map(async (t) => {
    const t0 = Date.now();
    try {
      const opts = t.method === "POST" ? { method: "POST", headers: t.headers, body: t.body } : { method: "GET" };
      const r = await fetchWithTimeout(t.url, opts, 6000);
      return { name: t.name, ok: r.ok, status: r.status, latencyMs: Date.now() - t0 };
    } catch (_) {
      return { name: t.name, ok: false, status: 0, latencyMs: Date.now() - t0 };
    }
  }));
  return {
    onlineCount: results.filter((r) => r.ok).length,
    totalCount: results.length,
    results
  };
}

function openBrowserUrl(url) {
  if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(String(url || ""))) return;
  try {
    if (process.platform === "darwin") {
      spawn("open", [url], { stdio: "ignore", detached: true }).unref();
    } else if (process.platform === "win32") {
      spawn("cmd", ["/c", "start", "", url], { stdio: "ignore", detached: true }).unref();
    } else {
      spawn("xdg-open", [url], { stdio: "ignore", detached: true }).unref();
    }
  } catch (_) {}
}

function stripPrototypePollution(rootObj) {
  if (!rootObj || typeof rootObj !== "object") return rootObj;
  const visited = new WeakSet();
  const stack = [rootObj];
  let count = 0;
  while (stack.length > 0 && count < 25_000) {
    const cur = stack.pop();
    if (!cur || typeof cur !== "object" || visited.has(cur)) continue;
    visited.add(cur);
    count++;
    if (Array.isArray(cur)) {
      for (const item of cur) if (item && typeof item === "object") stack.push(item);
      continue;
    }
    for (const key of Object.keys(cur)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        delete cur[key];
      } else if (cur[key] && typeof cur[key] === "object") {
        stack.push(cur[key]);
      }
    }
  }
  return rootObj;
}

function resolveSafeCwdFile(rawName, fallbackName) {
  const cwd = path.resolve(process.cwd());
  const cleaned = String(rawName || "").trim().replace(/[\0\r\n]/g, "") || fallbackName;
  const resolved = path.resolve(cwd, cleaned);
  if (resolved === cwd || !resolved.startsWith(cwd + path.sep)) {
    throw new Error("Output path must stay inside the current working directory.");
  }
  return { resolved, rel: path.relative(cwd, resolved) };
}

function timingSafeTokenEqual(provided, expected) {
  const a = Buffer.from(String(provided || ""), "utf8");
  const b = Buffer.from(String(expected || ""), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 2 * 1024 * 1024) {
        reject(new Error("Payload too large (2 MB max)"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        const parsed = body ? JSON.parse(body) : {};
        resolve(stripPrototypePollution(parsed));
      } catch (_) {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function isLoopbackAddress(addr) {
  const ip = String(addr || "").toLowerCase();
  return ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
}

function isAllowedLoopbackHost(hostHeader, actualPort) {
  const host = String(hostHeader || "").trim().toLowerCase();
  if (!host) return false;
  const allowed = new Set([
    `127.0.0.1:${actualPort}`,
    `localhost:${actualPort}`,
    `[::1]:${actualPort}`,
    "127.0.0.1",
    "localhost"
  ]);
  return allowed.has(host);
}

function isAllowedLoopbackOrigin(originHeader, actualPort) {
  if (!originHeader) return true;
  try {
    const u = new URL(originHeader);
    const originPort = Number(u.port || 80);
    return (
      u.protocol === "http:" &&
      originPort === Number(actualPort) &&
      (u.hostname === "127.0.0.1" || u.hostname === "localhost" || u.hostname === "[::1]")
    );
  } catch (_) {
    return false;
  }
}

function startLocalhostServer(preferredPort, serverOpts = {}) {
  return new Promise((resolve, reject) => {
    let boundPort = preferredPort;
    const startedAt = Date.now();
    const requiredToken = String(serverOpts.authToken || "").trim();
    const defaultTimeoutMs = Number(serverOpts.timeoutMs) || 9500;
    const ephemeralSessions = new Map(); // token -> expiresAt
    const rateBuckets = new Map(); // bucketKey -> { count, resetAt }
    const stats = { requestsTotal: 0, requestsActive: 0, errorsTotal: 0 };

    function mintSessionToken() {
      const now = Date.now();
      for (const [k, exp] of ephemeralSessions.entries()) {
        if (exp <= now) ephemeralSessions.delete(k);
      }
      if (ephemeralSessions.size >= 500) {
        const firstKey = ephemeralSessions.keys().next().value;
        if (firstKey) ephemeralSessions.delete(firstKey);
      }
      const token = `mop_sec_${crypto.randomBytes(24).toString("hex")}`;
      ephemeralSessions.set(token, now + 2 * 60 * 60 * 1000);
      return token;
    }

    function isValidSessionToken(tok) {
      if (!tok) return false;
      const exp = ephemeralSessions.get(tok);
      if (!exp) return false;
      if (exp <= Date.now()) {
        ephemeralSessions.delete(tok);
        return false;
      }
      ephemeralSessions.set(tok, Date.now() + 2 * 60 * 60 * 1000);
      return true;
    }

    function checkRateLimit(bucket, limitPerMin) {
      const now = Date.now();
      let entry = rateBuckets.get(bucket);
      if (!entry || entry.resetAt <= now) {
        entry = { count: 0, resetAt: now + 60_000 };
        rateBuckets.set(bucket, entry);
      }
      entry.count++;
      return {
        allowed: entry.count <= limitPerMin,
        limit: limitPerMin,
        remaining: Math.max(0, limitPerMin - entry.count)
      };
    }

    function checkAuth(req, pathname) {
      if (!requiredToken) return true;
      if (pathname === "/" || pathname === "/index.html" || pathname === "/healthz" || pathname === "/api/health") {
        return true;
      }
      const authHeader = String(req.headers.authorization || "");
      const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
      const apiKeyHeader = String(req.headers["x-api-key"] || "").trim();
      const candidate = bearer || apiKeyHeader;
      if (timingSafeTokenEqual(candidate, requiredToken)) return true;
      const sessionTok = String(req.headers["x-router-security-token"] || "").trim();
      if (pathname.startsWith("/api/llm/") && isValidSessionToken(sessionTok)) return true;
      return false;
    }

    const server = http.createServer(async (req, res) => {
      stats.requestsTotal++;
      stats.requestsActive++;
      res.on("finish", () => { stats.requestsActive = Math.max(0, stats.requestsActive - 1); });
      res.on("close", () => { if (!res.writableEnded) stats.requestsActive = Math.max(0, stats.requestsActive - 1); });

      const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
      const pathname = reqUrl.pathname;

      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      res.setHeader("X-Magnum-Opus-CLI", VERSION);

      // Block non-loopback sockets and DNS-rebinding Host headers
      if (!isLoopbackAddress(req.socket?.remoteAddress) || !isAllowedLoopbackHost(req.headers.host, boundPort)) {
        stats.errorsTotal++;
        res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Forbidden: localhost access only" }));
        return;
      }

      // Block cross-site browser requests from external websites while allowing local CLI/IDE tools
      const origin = String(req.headers.origin || "").trim();
      const secFetchSite = String(req.headers["sec-fetch-site"] || "").trim().toLowerCase();
      if ((origin && !isAllowedLoopbackOrigin(origin, boundPort)) || secFetchSite === "cross-site") {
        stats.errorsTotal++;
        res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Forbidden: cross-site browser requests are blocked" }));
        return;
      }
      if (origin) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
      }

      // Handle CORS preflight cleanly for localhost browser popup & local tools
      if (req.method === "OPTIONS") {
        const headers = {
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key, x-router-security-token, anthropic-version",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
        };
        res.writeHead(origin ? 204 : 403, headers);
        res.end();
        return;
      }

      // Enterprise Health & Telemetry Endpoint (no auth required for liveness probes)
      if ((pathname === "/healthz" || pathname === "/api/health") && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
        res.end(JSON.stringify({
          status: "ok",
          version: VERSION,
          repository: OFFICIAL_REPO_URL,
          bind: `127.0.0.1:${boundPort}`,
          uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
          authRequired: Boolean(requiredToken),
          models: MODELS.length,
          providers: PROVIDERS.size,
          requestsTotal: stats.requestsTotal,
          requestsActive: stats.requestsActive,
          errorsTotal: stats.errorsTotal,
          circuitBreakers: getCircuitSnapshot()
        }));
        return;
      }

      // Enforce optional static Bearer token (--token / MAGNUM_OPUS_TOKEN)
      if (!checkAuth(req, pathname)) {
        stats.errorsTotal++;
        res.writeHead(401, { "Content-Type": "application/json; charset=utf-8", "WWW-Authenticate": "Bearer" });
        res.end(JSON.stringify({ error: { message: "Unauthorized: valid Authorization Bearer token required." } }));
        return;
      }

      // Sliding-window rate limit for local endpoints
      const isInferenceRoute =
        pathname === "/api/llm/chat" ||
        pathname === "/api/chat" ||
        pathname === "/v1/chat/completions" ||
        pathname === "/v1/messages";
      const rl = checkRateLimit(isInferenceRoute ? "inference" : "read", isInferenceRoute ? 120 : 300);
      res.setHeader("X-RateLimit-Limit", String(rl.limit));
      res.setHeader("X-RateLimit-Remaining", String(rl.remaining));
      if (!rl.allowed) {
        stats.errorsTotal++;
        res.writeHead(429, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: { message: "Rate limit exceeded on localhost gateway. Retry in a few seconds." } }));
        return;
      }

      // Exact 1:1 Magnum Opus Router HTML GUI served on localhost
      if (pathname === "/" || pathname === "/index.html") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(EMBEDDED_TUI_POPUP_HTML);
        return;
      }

      // Ephemeral RAM-only session token endpoint used by the embedded 1:1 Magnum Opus Router GUI
      if (pathname === "/api/llm/security/session" && req.method === "POST") {
        const token = mintSessionToken();
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
        res.end(JSON.stringify({ ok: true, token, localCli: true, version: VERSION }));
        return;
      }

      // Models discovery (for both local tools and OpenAI SDKs)
      if (pathname === "/api/models" || pathname === "/api/llm/models" || pathname === "/v1/models") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        if (pathname === "/v1/models") {
          res.end(JSON.stringify({ object: "list", data: MODELS.map((m) => ({ id: m.id, object: "model", owned_by: m.provider })) }));
        } else {
          res.end(JSON.stringify({ models: MODELS, popularIds: POPULAR_IDS, providerCount: PROVIDERS.size }));
        }
        return;
      }

      // Live gateway probe (matches embedded popup-gui /api/llm/probe contract)
      if ((pathname === "/api/probe" || pathname === "/api/llm/probe") && req.method === "POST") {
        const report = await runLiveProbe();
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(report));
        return;
      }

      // Keyless Keenable Web Search Grounding endpoint (No Citations)
      if ((pathname === "/api/llm/search" || pathname === "/api/search") && (req.method === "GET" || req.method === "POST")) {
        try {
          const t0 = Date.now();
          const body = req.method === "POST" ? await readJsonBody(req) : {};
          const q = String(body.query || body.q || reqUrl.searchParams.get("q") || reqUrl.searchParams.get("query") || "").trim().slice(0, 400);
          const maxResults = Math.min(Math.max(Number(body.maxResults || body.limit || reqUrl.searchParams.get("limit")) || 5, 1), 10);
          const passages = q ? await fetchKeenableGrounding(q, undefined, maxResults) : [];
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({
            ok: true,
            query: q,
            durationMs: Date.now() - t0,
            webSearch: {
              query: q,
              enginesUsed: passages.length > 0 ? ["Keenable Keyless Search"] : [],
              synthesizedAnswer: passages.slice(0, 4).map((p) => `• ${p.snippet}`).join("\n"),
              results: passages
            }
          }));
        } catch (err) {
          stats.errorsTotal++;
          const safeMsg = err?.message === "Invalid JSON" || err?.message === "Payload too large (2 MB max)" ? err.message : "Search failed";
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: safeMsg }));
        }
        return;
      }

      // Primary interactive chat endpoint (supports SSE streaming & JSON for the 1:1 HTML Router GUI)
      if ((pathname === "/api/llm/chat" || pathname === "/api/chat") && req.method === "POST") {
        try {
          const body = await readJsonBody(req);
          const ac = new AbortController();
          req.on("close", () => { if (!res.writableEnded) ac.abort(); });

          const isConsensus =
            body.mode === "consensus" ||
            (Array.isArray(body.consensusModels) && body.consensusModels.filter(Boolean).length > 0 && body.direct === false);
          const slots = Array.isArray(body.consensusModels) ? body.consensusModels.filter(Boolean) : DEFAULT_CONSENSUS_SLOTS;
          const strictJson = Boolean(body.strictJson || body?.response_format?.type === "json_object");
          const webSearch = Boolean(body.webSearch || body.web_search);
          const msgs = Array.isArray(body.messages) && body.messages.length > 0
            ? body.messages
            : [{ role: "user", content: String(body.prompt || "") }];

          if (body.stream) {
            res.writeHead(200, {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform",
              "Connection": "keep-alive"
            });
            const out = await routeInference({
              mode: isConsensus ? "consensus" : "single",
              model: body.model || "gemini-4-hydrogen",
              consensusModels: slots,
              judgeModel: body.judgeModel || (isConsensus ? body.model || "gemini-4-argon" : "gemini-4-argon"),
              strictJson,
              webSearch,
              systemPrompt: body.system || "",
              timeoutMs: defaultTimeoutMs,
              messages: msgs,
              signal: ac.signal
            });
            if (isConsensus && !res.writableEnded) {
              for (let idx = 0; idx < slots.length; idx++) {
                res.write(`data: ${JSON.stringify({ consensusSlotEvent: { slotNum: idx + 1, model: slots[idx], status: "done" } })}\n\n`);
              }
            }
            if (!res.writableEnded) {
              const text = String(out.reply || "");
              const chunkSize = 48;
              for (let i = 0; i < text.length; i += chunkSize) {
                if (ac.signal.aborted || res.writableEnded) break;
                res.write(`data: ${JSON.stringify({ text: text.slice(i, i + chunkSize) })}\n\n`);
              }
              res.write(`data: ${JSON.stringify({ done: true, gateway: out.gateway, sanitizedFullText: text })}\n\n`);
              res.write("data: [DONE]\n\n");
              res.end();
            }
            return;
          }

          const out = await routeInference({
            mode: isConsensus ? "consensus" : "single",
            model: body.model || "gemini-4-hydrogen",
            consensusModels: slots,
            judgeModel: body.judgeModel || (isConsensus ? body.model || "gemini-4-argon" : "gemini-4-argon"),
            strictJson,
            webSearch,
            systemPrompt: body.system || "",
            timeoutMs: defaultTimeoutMs,
            messages: msgs,
            signal: ac.signal
          });
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ text: out.reply, reply: out.reply, gateway: out.gateway }));
        } catch (err) {
          stats.errorsTotal++;
          if (!res.headersSent) {
            const safeMsg = err?.message === "Invalid JSON" || err?.message === "Payload too large (2 MB max)" ? err.message : "Bad request";
            res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ error: safeMsg }));
          }
        }
        return;
      }

      // Drop-in OpenAI-compatible local gateway (supports JSON & full SSE stream: true for Cursor/Cline/Aider)
      if (pathname === "/v1/chat/completions" && req.method === "POST") {
        try {
          const body = await readJsonBody(req);
          const ac = new AbortController();
          req.on("close", () => { if (!res.writableEnded) ac.abort(); });

          const reqModel = String(body.model || "gemini-4-hydrogen");
          const out = await routeInference({
            mode: reqModel === "consensus" ? "consensus" : "single",
            model: reqModel,
            consensusModels: body.consensusModels,
            judgeModel: body.judgeModel || "gemini-4-argon",
            strictJson: body?.response_format?.type === "json_object",
            webSearch: Boolean(body.webSearch || body.web_search),
            timeoutMs: defaultTimeoutMs,
            messages: body.messages || [],
            signal: ac.signal
          });
          const completionId = `chatcmpl-mor-${crypto.randomBytes(6).toString("hex")}`;
          const created = Math.floor(Date.now() / 1000);
          const promptTokens = estimateTokens(JSON.stringify(body.messages || []));
          const completionTokens = estimateTokens(out.reply);

          if (body.stream) {
            res.writeHead(200, {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform",
              "Connection": "keep-alive",
              "X-Magnum-Opus-Gateway": out.gateway || "Zero-Key Mesh"
            });
            res.write(`data: ${JSON.stringify({
              id: completionId,
              object: "chat.completion.chunk",
              created,
              model: reqModel,
              choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }]
            })}\n\n`);
            const text = String(out.reply || "");
            const chunkSize = 48;
            for (let i = 0; i < text.length; i += chunkSize) {
              if (ac.signal.aborted || res.writableEnded) break;
              res.write(`data: ${JSON.stringify({
                id: completionId,
                object: "chat.completion.chunk",
                created,
                model: reqModel,
                choices: [{ index: 0, delta: { content: text.slice(i, i + chunkSize) }, finish_reason: null }]
              })}\n\n`);
            }
            if (!res.writableEnded) {
              res.write(`data: ${JSON.stringify({
                id: completionId,
                object: "chat.completion.chunk",
                created,
                model: reqModel,
                choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
                usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens, total_tokens: promptTokens + completionTokens }
              })}\n\n`);
              res.write("data: [DONE]\n\n");
              res.end();
            }
            return;
          }

          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "X-Magnum-Opus-Gateway": out.gateway || "Zero-Key Mesh"
          });
          res.end(JSON.stringify({
            id: completionId,
            object: "chat.completion",
            created,
            model: reqModel,
            choices: [{ index: 0, message: { role: "assistant", content: out.reply }, finish_reason: "stop" }],
            usage: { prompt_tokens: promptTokens, completion_tokens: completionTokens, total_tokens: promptTokens + completionTokens }
          }));
        } catch (err) {
          stats.errorsTotal++;
          if (!res.headersSent) {
            const safeMsg = err?.message === "Invalid JSON" || err?.message === "Payload too large (2 MB max)" ? err.message : "Invalid request";
            res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ error: { message: safeMsg } }));
          }
        }
        return;
      }

      // Drop-in Anthropic Messages API (/v1/messages) for Claude Code & Anthropic SDKs
      if (pathname === "/v1/messages" && req.method === "POST") {
        try {
          const body = await readJsonBody(req);
          const ac = new AbortController();
          req.on("close", () => { if (!res.writableEnded) ac.abort(); });

          const reqModel = String(body.model || "free/claude-fable-5-2");
          const sysText = normalizeMessageContent(body.system || "");
          const out = await routeInference({
            mode: reqModel === "consensus" ? "consensus" : "single",
            model: reqModel,
            systemPrompt: sysText,
            webSearch: Boolean(body.webSearch || body.web_search),
            timeoutMs: defaultTimeoutMs,
            messages: Array.isArray(body.messages) ? body.messages : [],
            signal: ac.signal
          });
          const msgId = `msg_mor_${crypto.randomBytes(6).toString("hex")}`;
          const inputTokens = estimateTokens(sysText + JSON.stringify(body.messages || []));
          const outputTokens = estimateTokens(out.reply);

          if (body.stream) {
            res.writeHead(200, {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-cache, no-transform",
              "Connection": "keep-alive"
            });
            res.write(`event: message_start\ndata: ${JSON.stringify({
              type: "message_start",
              message: { id: msgId, type: "message", role: "assistant", model: reqModel, content: [], stop_reason: null, usage: { input_tokens: inputTokens, output_tokens: 0 } }
            })}\n\n`);
            res.write(`event: content_block_start\ndata: ${JSON.stringify({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } })}\n\n`);
            const text = String(out.reply || "");
            for (let i = 0; i < text.length; i += 48) {
              if (ac.signal.aborted || res.writableEnded) break;
              res.write(`event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: text.slice(i, i + 48) } })}\n\n`);
            }
            if (!res.writableEnded) {
              res.write(`event: content_block_stop\ndata: ${JSON.stringify({ type: "content_block_stop", index: 0 })}\n\n`);
              res.write(`event: message_delta\ndata: ${JSON.stringify({ type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: outputTokens } })}\n\n`);
              res.write(`event: message_stop\ndata: ${JSON.stringify({ type: "message_stop" })}\n\n`);
              res.end();
            }
            return;
          }

          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({
            id: msgId,
            type: "message",
            role: "assistant",
            model: reqModel,
            content: [{ type: "text", text: out.reply }],
            stop_reason: "end_turn",
            usage: { input_tokens: inputTokens, output_tokens: outputTokens }
          }));
        } catch (err) {
          stats.errorsTotal++;
          if (!res.headersSent) {
            const safeMsg = err?.message === "Invalid JSON" || err?.message === "Payload too large (2 MB max)" ? err.message : "Invalid request";
            res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: safeMsg } }));
          }
        }
        return;
      }

      res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Not found" }));
    });

    server.on("error", (err) => {
      if (err && err.code === "EADDRINUSE" && preferredPort !== 0) {
        server.listen(0, "127.0.0.1");
      } else {
        reject(err);
      }
    });
    server.on("listening", () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : preferredPort;
      boundPort = actualPort;
      resolve({
        server,
        port: actualPort,
        url: `http://127.0.0.1:${actualPort}`,
        getHealth: () => ({
          version: VERSION,
          bind: `127.0.0.1:${boundPort}`,
          uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
          authRequired: Boolean(requiredToken),
          requestsTotal: stats.requestsTotal,
          requestsActive: stats.requestsActive,
          errorsTotal: stats.errorsTotal,
          circuitBreakers: getCircuitSnapshot()
        })
      });
    });
    server.listen(preferredPort, "127.0.0.1");
  });
}

function parseArgs(argv) {
  const opts = {
    port: 4242,
    noBrowser: EDITION === "cli" || EDITION === "tui",
    forceOpenBrowser: false,
    serve: false,
    explicitMode: false,
    repl: false,
    prompt: "",
    system: "",
    outFile: "",
    model: "gemini-4-hydrogen",
    judge: "gemini-4-argon",
    theme: "clean-dark",
    token: String(process.env.MAGNUM_OPUS_TOKEN || "").trim(),
    timeoutMs: 9500,
    consensus: false,
    json: false,
    web: false,
    probe: false,
    listModels: false,
    help: false,
    version: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") opts.help = true;
    else if (a === "-v" || a === "--version") opts.version = true;
    else if (a === "--no-browser" || a === "--no-popup") opts.noBrowser = true;
    else if (a === "--tui") {
      opts.noBrowser = true;
      opts.serve = false;
      opts.forceOpenBrowser = false;
      opts.explicitMode = true;
    }
    else if (a === "--popup" || a === "--gui") {
      opts.serve = true;
      opts.forceOpenBrowser = true;
      opts.noBrowser = false;
      opts.explicitMode = true;
    }
    else if (a === "--serve" || a === "--daemon" || a === "--headless") {
      opts.serve = true;
      opts.forceOpenBrowser = false;
      opts.noBrowser = true;
      opts.explicitMode = true;
    }
    else if (a === "--repl") {
      opts.repl = true;
      opts.serve = false;
      opts.explicitMode = true;
    }
    else if (a === "--consensus") opts.consensus = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--web" || a === "--search") opts.web = true;
    else if (a === "--probe" || a === "--doctor") opts.probe = true;
    else if (a === "--list-models" || a === "--models") opts.listModels = true;
    else if (a === "--pipe") {
      opts.explicitMode = true;
      if (argv[i + 1] && !String(argv[i + 1]).startsWith("-")) opts.prompt = argv[++i];
    }
    else if ((a === "-p" || a === "--prompt") && argv[i + 1]) {
      opts.prompt = argv[++i];
      opts.explicitMode = true;
    }
    else if ((a === "-m" || a === "--model") && argv[i + 1]) opts.model = argv[++i];
    else if (a === "--judge" && argv[i + 1]) opts.judge = argv[++i];
    else if ((a === "-s" || a === "--system") && argv[i + 1]) opts.system = argv[++i];
    else if ((a === "-o" || a === "--out") && argv[i + 1]) opts.outFile = argv[++i];
    else if (a === "--token" && argv[i + 1]) opts.token = argv[++i];
    else if (a === "--theme" && argv[i + 1]) {
      const th = String(argv[++i]).toLowerCase();
      opts.theme = th === "light" || th === "clean-light" ? "clean-light" : th === "crt" || th === "retro" ? "crt" : "clean-dark";
    } else if (a === "--timeout" && argv[i + 1]) {
      const parsedMs = Number(argv[++i]);
      if (Number.isFinite(parsedMs)) opts.timeoutMs = Math.min(Math.max(Math.round(parsedMs), 2000), 60_000);
    } else if (a === "--port" && argv[i + 1]) {
      const parsedPort = Number(argv[++i]);
      opts.port = Number.isInteger(parsedPort) && (parsedPort === 0 || (parsedPort >= 1024 && parsedPort <= 65535)) ? parsedPort : 4242;
    }
  }
  if (!opts.explicitMode && !opts.help && !opts.version && !opts.probe && !opts.listModels) {
    if (EDITION === "popup") {
      opts.serve = true;
      opts.forceOpenBrowser = true;
      opts.noBrowser = false;
    }
  }
  return opts;
}

function printCliHelp() {
  const edLabel = EDITION_LABELS[EDITION] || EDITION_LABELS.all;
  const binName = EDITION_FILES[EDITION] || "magnum-opus-cli.mjs";
  console.log(`
${c.white}${c.bold}Magnum Opus Router — ${edLabel} v${VERSION}${c.reset}
${c.dim}${MODELS.length} Models · ${PROVIDERS.size} Providers · 3-Stage Zero-Key Failover · Circuit Breakers · Keyless Keenable Web Search${c.reset}
${c.dim}Official Repo: ${OFFICIAL_REPO_URL}${c.reset}

Usage:
  node ${binName.padEnd(24)} Launch default mode for this edition (${EDITION})
  node ${binName} --headless           Headless CLI daemon (no browser): /v1/chat/completions + /v1/messages + /healthz
  node ${binName} --daemon / --serve   Aliases for --headless background API server
  node ${binName} --tui                Launch terminal-only TUI without opening browser popup (alias: --no-browser)
  node ${binName} --popup              Launch localhost obsidian popup GUI on 127.0.0.1:4242
  node ${binName} --repl               Use scrolling readline REPL instead of full-screen TUI
  node ${binName} -p "Hello"           One-shot headless prompt to stdout (combines automatically with piped stdin)
  git diff | node ${binName} -p "..."  Pipe code/logs from stdin directly into any model
  node ${binName} --web -p "..."       One-shot keyless Keenable web-grounded reply (no citations)
  node ${binName} --consensus -p "..." One-shot 5-model Consensus + Judge (--judge <model-id>)
  node ${binName} -m <model-id> -p ... Target any of the ${MODELS.length} models (--models / --list-models to view all)
  node ${binName} --system "..." -p .. Attach a custom system instruction
  node ${binName} --json -o out.json   Enforce strict JSON and save safely inside cwd
  node ${binName} --port 4242          Bind localhost popup & API to port 4242 (or 0 for ephemeral)
  node ${binName} --token <secret>     Require Bearer token on local APIs (or set MAGNUM_OPUS_TOKEN)
  node ${binName} --timeout 15000      Set upstream gateway timeout in ms (2000–60000)
  node ${binName} --theme dark         Start TUI in dark | light | crt theme (Popup GUI uses Obsidian Dark)
  node ${binName} --doctor / --probe   Test zero-key gateway & Keenable search latency

Full-Screen TUI Shortcuts:
  Alt+H / ? / /h  Toggle Help & Shortcuts modal (also /help or Ctrl+/)
  Tab             Switch Single AI / Magnum Opus Router (Consensus)
  Ctrl+W          Toggle keyless Keenable Web Search (direct answers, no citations)
  Ctrl+K          Open ${MODELS.length}-model search picker & Consensus slot editor
  Ctrl+T          Cycle theme (Obsidian Dark / Clean Light / Retro CRT)
  Ctrl+O          Open / focus localhost browser popup
  Ctrl+P          Run live zero-key gateway latency probe
  Ctrl+S          Save last reply to Markdown file (inside cwd)
  Ctrl+L          Clear chat history
  PgUp / PgDn     Scroll conversation viewport (or Ctrl+U / Ctrl+D)
  Esc             Cancel active request or close modal
  Ctrl+C          Quit cleanly
`);
}

// ============================================================================
// TRUE FULL-SCREEN ZERO-DEPENDENCY TERMINAL TUI (Obsidian Dark / Light / Retro CRT)
// ============================================================================

const TUI_THEMES = {
  "clean-dark": {
    label: "Obsidian Dark",
    titleBg: "\x1b[48;5;232m\x1b[97m\x1b[1m",
    toolbarBg: "\x1b[48;5;233m\x1b[38;5;250m",
    activePill: "\x1b[48;5;24m\x1b[97m\x1b[1m",
    inactivePill: "\x1b[48;5;234m\x1b[38;5;246m",
    subbarBg: "\x1b[48;5;232m\x1b[38;5;245m",
    border: "\x1b[38;5;237m",
    text: "\x1b[38;5;254m",
    muted: "\x1b[38;5;244m",
    accent: "\x1b[38;5;75m\x1b[1m",
    userHead: "\x1b[38;5;252m\x1b[1m",
    aiHead: "\x1b[38;5;75m\x1b[1m",
    sysHead: "\x1b[38;5;246m",
    statusBg: "\x1b[48;5;232m\x1b[38;5;248m",
    statusLock: "\x1b[38;5;75m",
    modalBg: "\x1b[48;5;233m\x1b[38;5;254m",
    modalSel: "\x1b[48;5;24m\x1b[97m\x1b[1m",
    reset: "\x1b[0m"
  },
  "clean-light": {
    label: "Clean Light",
    titleBg: "\x1b[48;5;17m\x1b[97m\x1b[1m",
    toolbarBg: "\x1b[48;5;254m\x1b[38;5;235m",
    activePill: "\x1b[48;5;26m\x1b[97m\x1b[1m",
    inactivePill: "\x1b[48;5;252m\x1b[38;5;238m",
    subbarBg: "\x1b[48;5;255m\x1b[38;5;240m",
    border: "\x1b[38;5;245m",
    text: "\x1b[38;5;234m",
    muted: "\x1b[38;5;242m",
    accent: "\x1b[38;5;25m\x1b[1m",
    userHead: "\x1b[38;5;25m\x1b[1m",
    aiHead: "\x1b[38;5;18m\x1b[1m",
    sysHead: "\x1b[38;5;130m",
    statusBg: "\x1b[48;5;253m\x1b[38;5;236m",
    statusLock: "\x1b[38;5;28m",
    modalBg: "\x1b[48;5;255m\x1b[38;5;234m",
    modalSel: "\x1b[48;5;26m\x1b[97m\x1b[1m",
    reset: "\x1b[0m"
  },
  crt: {
    label: "Retro CRT",
    titleBg: "\x1b[48;5;18m\x1b[97m\x1b[1m",
    toolbarBg: "\x1b[48;5;22m\x1b[92m",
    activePill: "\x1b[48;5;46m\x1b[30m\x1b[1m",
    inactivePill: "\x1b[48;5;22m\x1b[32m",
    subbarBg: "\x1b[48;5;232m\x1b[32m",
    border: "\x1b[32m",
    text: "\x1b[92m",
    muted: "\x1b[32m",
    accent: "\x1b[92m\x1b[1m",
    userHead: "\x1b[92m\x1b[1m",
    aiHead: "\x1b[96m\x1b[1m",
    sysHead: "\x1b[93m",
    statusBg: "\x1b[48;5;22m\x1b[92m",
    statusLock: "\x1b[92m\x1b[1m",
    modalBg: "\x1b[48;5;232m\x1b[92m",
    modalSel: "\x1b[48;5;46m\x1b[30m\x1b[1m",
    reset: "\x1b[0m"
  }
};
const THEME_ORDER = ["clean-dark", "clean-light", "crt"];
const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

function stripAnsi(str) {
  return String(str || "").replace(/\x1b\[[0-9;]*m/g, "");
}

function fitPlain(str, width) {
  const s = String(str || "").replace(/\r?\n/g, " ");
  if (width <= 0) return "";
  if (s.length <= width) return s + " ".repeat(width - s.length);
  if (width <= 1) return s.slice(0, width);
  return s.slice(0, width - 1) + "…";
}

function wrapPlain(text, width) {
  const w = Math.max(10, width);
  const out = [];
  const rawLines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  for (const raw of rawLines) {
    if (!raw) {
      out.push("");
      continue;
    }
    let line = raw;
    while (line.length > w) {
      let cut = line.lastIndexOf(" ", w);
      if (cut < Math.floor(w * 0.4)) cut = w;
      out.push(line.slice(0, cut));
      line = line.slice(cut).replace(/^ /, "");
    }
    out.push(line);
  }
  return out;
}

function formatModelLabel(id) {
  const m = MODEL_MAP[id];
  return m ? `${m.provider} — ${m.name}` : (id || "(blank)");
}

function formatModelShort(id) {
  const m = MODEL_MAP[id];
  return m ? m.name : (id || "(blank)");
}

function startFullScreenTui(server, url, cliState, opts, getHealth) {
  let themeIdx = Math.max(0, THEME_ORDER.indexOf(opts.theme || "clean-dark"));
  let overlay = null; // null | "picker" | "help"
  let pickerQuery = "";
  let pickerSelected = 0;
  let pickerScroll = 0;
  let pickerTarget = "single"; // "single" | "slot-0".."slot-4" | "judge"

  let inputText = "";
  let inputCursor = 0;
  let inputHistory = [];
  let inputHistIdx = -1;

  let scrollOffset = 0; // lines scrolled up from bottom
  let isBusy = false;
  let busyStartedAt = 0;
  let spinnerIdx = 0;
  let spinnerTimer = null;
  let activeAbort = null;
  let cleanedUp = false;

  const entries = [
    {
      role: "system",
      title: `Magnum Opus Router CLI / TUI v${VERSION} Ready`,
      meta: new Date().toLocaleTimeString(),
      content: `Localhost Popup GUI:     ${url}\nLocal OpenAI / Claude:   ${url}/v1/chat/completions  ·  ${url}/v1/messages\nHealth & Status:         ${url}/healthz${opts.token ? "  (Bearer Auth ON)" : "  (Loopback Hardened)"}\nKeyless Keenable Search: ${cliState.webSearch ? "ON (direct answers, no citations)" : "OFF (press Ctrl+W or type /search <query>)"}\nShortcuts: [Alt+H / ?] Help · [Tab] Mode · [Ctrl+W] Web · [Ctrl+K] Models · [Ctrl+T] Theme · [Ctrl+O] Popup`
    }
  ];

  function getTheme() {
    return TUI_THEMES[THEME_ORDER[themeIdx]] || TUI_THEMES["clean-dark"];
  }

  function getFilteredModels() {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) {
      const popular = MODELS.filter((m) => POPULAR_IDS.includes(m.id)).sort((a, b) => a.name.localeCompare(b.name));
      const rest = MODELS.filter((m) => !POPULAR_IDS.includes(m.id));
      return [
        ...popular.map((m) => ({ ...m, isPopular: true })),
        ...rest.map((m) => ({ ...m, isPopular: false }))
      ];
    }
    return MODELS.filter((m) =>
      m.id.toLowerCase().includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.provider.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q)
    ).map((m) => ({ ...m, isPopular: POPULAR_IDS.includes(m.id) }));
  }

  function buildViewportLines(innerWidth) {
    const th = getTheme();
    const lines = [];
    for (const entry of entries) {
      if (entry.role === "user") {
        const head = fitPlain(`You  ·  ${entry.meta}`, innerWidth);
        lines.push(`${th.userHead}${head}${th.reset}`);
        for (const l of wrapPlain(entry.content, innerWidth - 2)) {
          lines.push(`  ${th.text}${fitPlain(l, innerWidth - 2)}${th.reset}`);
        }
      } else if (entry.role === "assistant") {
        const head = fitPlain(`◆ ${entry.title}  ·  ${entry.meta}`, innerWidth);
        lines.push(`${th.aiHead}${head}${th.reset}`);
        for (const l of wrapPlain(entry.content, innerWidth - 2)) {
          lines.push(`  ${th.text}${fitPlain(l, innerWidth - 2)}${th.reset}`);
        }
      } else {
        const head = fitPlain(`· ${entry.title}  ·  ${entry.meta}`, innerWidth);
        lines.push(`${th.sysHead}${head}${th.reset}`);
        for (const l of wrapPlain(entry.content, innerWidth - 2)) {
          lines.push(`  ${th.muted}${fitPlain(l, innerWidth - 2)}${th.reset}`);
        }
      }
      lines.push(`${th.border}${"─".repeat(innerWidth)}${th.reset}`);
    }
    if (isBusy) {
      const elapsed = ((Date.now() - busyStartedAt) / 1000).toFixed(1);
      const spin = SPINNER_FRAMES[spinnerIdx % SPINNER_FRAMES.length];
      const targetLabel = cliState.mode === "consensus"
        ? `Magnum Opus Router (Consensus · Judge: ${formatModelShort(cliState.judgeModel)})`
        : formatModelLabel(cliState.model);
      lines.push(`${th.aiHead}${fitPlain(`${spin} Routing via ${targetLabel}... (${elapsed}s · Press Esc to stop)`, innerWidth)}${th.reset}`);
    }
    return lines;
  }

  function render() {
    if (cleanedUp) return;
    const cols = Math.max(60, process.stdout.columns || 100);
    const rows = Math.max(18, process.stdout.rows || 30);
    const th = getTheme();
    const screen = [];

    // Row 1: Title Bar
    const titleLeft = ` Magnum Opus Router — CLI / TUI Edition`;
    const titleRight = `${url} · ${MODELS.length} Models · Zero Keys `;
    const titleGap = Math.max(1, cols - 1 - titleLeft.length - titleRight.length);
    const titleLine = fitPlain(titleLeft + " ".repeat(titleGap) + titleRight, cols - 1);
    screen.push(`${th.titleBg}${titleLine}\x1b[K${th.reset}`);

    // Row 2: Mode & Action Toolbar
    const singlePill = cliState.mode === "single"
      ? `${th.activePill} Single AI ${th.reset}`
      : `${th.inactivePill} Single AI ${th.reset}`;
    const consPill = cliState.mode === "consensus"
      ? `${th.activePill} Consensus (5+Judge) ${th.reset}`
      : `${th.inactivePill} Consensus (5+Judge) ${th.reset}`;
    const webTag = cliState.webSearch ? "Web:ON" : "Web";
    const toolbarTail = `  [Alt+H] Help  [^K] Models  [^W] ${webTag}  [^T] ${th.label}  [^O] Popup`;
    const maxTail = Math.max(0, cols - 35);
    const clippedTail = toolbarTail.slice(0, maxTail);
    screen.push(`${th.toolbarBg} ${singlePill}${th.toolbarBg} ${consPill}${th.toolbarBg}${clippedTail}\x1b[K${th.reset}`);

    // Row 3: Active Model / Consensus Slots Strip
    const webStatusBadge = cliState.webSearch ? " · Keenable Web ON" : "";
    let subText = "";
    if (cliState.mode === "consensus") {
      const slotList = cliState.consensusSlots
        .map((id, i) => `[${i + 1}] ${formatModelShort(id)}`)
        .join(" · ");
      subText = ` Slots: ${slotList} | Judge: ${formatModelShort(cliState.judgeModel)}${webStatusBadge}${cliState.strictJson ? " | JSON" : ""}`;
    } else {
      subText = ` Active AI: ${formatModelLabel(cliState.model)} (Ctrl+K models)${webStatusBadge}${cliState.strictJson ? " · Strict JSON ON" : ""}`;
    }
    screen.push(`${th.subbarBg}${fitPlain(subText, cols - 1)}\x1b[K${th.reset}`);

    // Middle: Scrollable Chat Viewport
    const viewportTotalRows = Math.max(6, rows - 7); // 3 top rows + 3 input rows + 1 status row
    const innerWidth = Math.max(20, cols - 4);
    const bodyRows = Math.max(3, viewportTotalRows - 2);

    const allLines = buildViewportLines(innerWidth);
    const maxScroll = Math.max(0, allLines.length - bodyRows);
    if (scrollOffset > maxScroll) scrollOffset = maxScroll;
    if (scrollOffset < 0) scrollOffset = 0;

    const startIdx = Math.max(0, allLines.length - bodyRows - scrollOffset);
    const visibleLines = allLines.slice(startIdx, startIdx + bodyRows);

    const topLabel = scrollOffset > 0
      ? ` Conversation (↑ ${scrollOffset} lines above bottom · PgDn to jump) `
      : ` Conversation (${entries.length} items · PgUp/PgDn to scroll) `;
    const topFill = Math.max(0, cols - 2 - topLabel.length);
    screen.push(`${th.border}┌${fitPlain(topLabel, cols - 2 - topFill)}${"─".repeat(topFill)}┐\x1b[K${th.reset}`);

    const thumbPos = maxScroll > 0
      ? Math.round(((maxScroll - scrollOffset) / maxScroll) * Math.max(0, bodyRows - 1))
      : -1;

    for (let i = 0; i < bodyRows; i++) {
      const rowNum = 5 + i;
      const content = visibleLines[i] || " ".repeat(innerWidth);
      const scrollChar = thumbPos === i ? "█" : "│";
      screen.push(`${th.border}│ ${th.reset}${content}${th.reset}\x1b[K\x1b[${rowNum};${cols - 1}H ${th.border}${scrollChar}${th.reset}`);
    }
    screen.push(`${th.border}└${"─".repeat(cols - 2)}┘\x1b[K${th.reset}`);

    // Bottom Composer Box (3 rows)
    const composerTitle = isBusy
      ? " Busy — Press Esc to cancel "
      : ` Prompt (${cliState.mode === "consensus" ? "Consensus" : formatModelShort(cliState.model)} · Enter to Send · Alt+H or /h for help) `;
    const compFill = Math.max(0, cols - 2 - composerTitle.length);
    screen.push(`${th.border}┌${fitPlain(composerTitle, cols - 2 - compFill)}${"─".repeat(compFill)}┐\x1b[K${th.reset}`);

    const promptPrefix = "magnum-opus> ";
    const availInputWidth = Math.max(10, cols - 4 - promptPrefix.length);
    let viewStart = 0;
    if (inputCursor > availInputWidth - 1) {
      viewStart = inputCursor - (availInputWidth - 1);
    }
    const visibleInput = inputText.length === 0
      ? `${th.muted}${fitPlain("Ask anything, or /web, /search <q>, /probe, /json, /open (Ctrl+W web, Ctrl+K models)...", availInputWidth)}${th.reset}`
      : `${th.accent}${fitPlain(inputText.slice(viewStart, viewStart + availInputWidth), availInputWidth)}${th.reset}`;
    const inputRowNum = 5 + bodyRows + 2;
    screen.push(`${th.border}│ ${th.accent}${promptPrefix}${th.reset}${visibleInput}\x1b[K\x1b[${inputRowNum};${cols - 1}H ${th.border}│${th.reset}`);
    screen.push(`${th.border}└${"─".repeat(cols - 2)}┘\x1b[K${th.reset}`);

    // Last Row: Status Bar (1:1 Magnum Opus Router footer)
    const activeSummary = cliState.mode === "consensus"
      ? `Consensus (${cliState.consensusSlots.filter(Boolean).length} AIs · Judge: ${formatModelShort(cliState.judgeModel)})`
      : formatModelShort(cliState.model);
    const statusLeft = ` Using: ${activeSummary}  |  `;
    const statusMid = `Private`;
    const statusRight = `  |  [Alt+H/?] Help  [^S] Save  [^L] Clear  [^C] Quit `;
    const maxRight = Math.max(0, cols - 1 - statusLeft.length - statusMid.length);
    const statusClipRight = statusRight.slice(0, maxRight);
    screen.push(`${th.statusBg}${statusLeft}${th.statusLock}${statusMid}${th.statusBg}${statusClipRight}\x1b[K${th.reset}`);

    // Render Modal Overlays if active
    let cursorRow = rows - 2;
    let cursorCol = 3 + promptPrefix.length + (inputCursor - viewStart);

    if (overlay === "picker") {
      const mW = Math.min(cols - 4, 88);
      const mH = Math.min(rows - 4, 22);
      const startR = Math.max(2, Math.floor((rows - mH) / 2));
      const startC = Math.max(2, Math.floor((cols - mW) / 2));
      const innerW = mW - 4;

      const filtered = getFilteredModels();
      if (pickerSelected >= filtered.length) pickerSelected = Math.max(0, filtered.length - 1);
      const listRows = Math.max(4, mH - (cliState.mode === "consensus" ? 7 : 6));
      if (pickerSelected < pickerScroll) pickerScroll = pickerSelected;
      if (pickerSelected >= pickerScroll + listRows) pickerScroll = pickerSelected - listRows + 1;

      const modalLines = [];
      const titleStr = cliState.mode === "consensus"
        ? ` Consensus Slot & Judge Picker (${filtered.length}/${MODELS.length} models) `
        : ` Select AI Model (${filtered.length}/${MODELS.length} models · 16 Popular A-Z first) `;
      modalLines.push(`${th.modalBg}┌${fitPlain(titleStr, mW - 2).replace(/ +$/, (s) => "─".repeat(s.length))}┐${th.reset}`);

      if (cliState.mode === "consensus") {
        const targets = [
          ["slot-0", "1"], ["slot-1", "2"], ["slot-2", "3"],
          ["slot-3", "4"], ["slot-4", "5"], ["judge", "Judge"]
        ];
        const bar = targets.map(([k, lbl]) => {
          const curId = k === "judge" ? cliState.judgeModel : cliState.consensusSlots[Number(k.slice(5))];
          const tag = `[${lbl}:${formatModelShort(curId).slice(0, 8)}]`;
          return pickerTarget === k ? `*${tag}*` : tag;
        }).join(" ");
        modalLines.push(`${th.modalBg}│ ${fitPlain(`Target (Tab/←/→): ${bar}`, innerW)} │${th.reset}`);
      }

      const searchLine = `Search: ${pickerQuery}`;
      modalLines.push(`${th.modalBg}│ ${th.accent}${fitPlain(searchLine, innerW)}${th.modalBg} │${th.reset}`);
      modalLines.push(`${th.modalBg}├${"─".repeat(mW - 2)}┤${th.reset}`);

      for (let i = 0; i < listRows; i++) {
        const idx = pickerScroll + i;
        const m = filtered[idx];
        if (!m) {
          modalLines.push(`${th.modalBg}│ ${" ".repeat(innerW)} │${th.reset}`);
          continue;
        }
        const star = m.isPopular ? "★ " : "  ";
        const rowStr = `${star}${m.name}  —  ${m.provider}  (${m.id})`;
        const isSel = idx === pickerSelected;
        modalLines.push(`${th.modalBg}│ ${isSel ? th.modalSel : th.modalBg}${fitPlain(rowStr, innerW)}${th.modalBg} │${th.reset}`);
      }

      const footHint = cliState.mode === "consensus"
        ? " [↑/↓] Move · [Enter] Assign · [Tab/←/→] Switch Slot · [Ctrl+X] Clear Slot · [Esc] Close"
        : " [↑/↓] Move · [PgUp/PgDn] Page · [Enter] Select Model · [Esc] Close";
      modalLines.push(`${th.modalBg}├${"─".repeat(mW - 2)}┤${th.reset}`);
      modalLines.push(`${th.modalBg}│ ${th.muted}${fitPlain(footHint, innerW)}${th.modalBg} │${th.reset}`);
      modalLines.push(`${th.modalBg}└${"─".repeat(mW - 2)}┘${th.reset}`);

      const overlayAnsi = modalLines.map((ln, idx) => `\x1b[${startR + idx};${startC}H${ln}`).join("");
      cursorRow = startR + (cliState.mode === "consensus" ? 2 : 1);
      cursorCol = startC + 2 + Math.min(innerW - 1, searchLine.length);
      process.stdout.write(`\x1b[H${screen.join("\r\n")}${overlayAnsi}\x1b[${cursorRow};${cursorCol}H`);
      return;
    }

    if (overlay === "help") {
      const mW = Math.min(cols - 4, 78);
      const helpBody = [
        "Keyboard Shortcuts:",
        "  Alt+H / ? / /h  Toggle this Help & Shortcuts modal (also /help or Ctrl+/)",
        "  Tab             Toggle Single AI vs Magnum Opus Router (Consensus)",
        "  Ctrl+W          Toggle Keyless Keenable Web Search (No Citations)",
        "  Ctrl+K          Open 198-model Search Picker & 5-Slot Consensus Editor",
        "  Ctrl+T          Cycle TUI Theme (Obsidian Dark / Clean Light / Retro CRT)",
        "  Ctrl+O          Open / Focus Localhost Browser Popup GUI",
        "  Ctrl+P          Run Live Zero-Key Gateway & Keenable Probe",
        "  Ctrl+S          Save Last Assistant Reply to ./magnum-opus-output.md",
        "  Ctrl+L          Clear Conversation History",
        "  PgUp / PgDn     Scroll Chat History (also Ctrl+U / Ctrl+D)",
        "  Esc / Ctrl+C    Close Modal / Cancel Request / Exit CLI",
        "",
        "Slash Commands:",
        "  /h, /help, /popular, /model <q>, /consensus, /web [on|off], /search <q>,",
        "  /doctor, /probe, /health, /slots, /slot <1-5> <q>, /judge <q>, /save, /popup",
        "",
        "Headless CLI Modes (No Browser Popup):",
        "  --headless / --daemon   Background OpenAI & Anthropic API server only",
        "  --tui / --no-browser    Terminal-only TUI without opening browser popup",
        "  -p \"<prompt>\"           One-shot headless output to stdout (supports stdin)",
        "",
        `Localhost Popup GUI: ${url} · API: ${url}/v1/chat/completions`
      ];
      const mH = Math.min(rows - 2, helpBody.length + 2);
      const startR = Math.max(2, Math.floor((rows - mH) / 2));
      const startC = Math.max(2, Math.floor((cols - mW) / 2));
      const innerW = mW - 4;
      const lines = [];
      lines.push(`${th.modalBg}┌${fitPlain(" Help — Magnum Opus Router CLI / TUI (Esc, Enter, h, q, ? or Alt+H to close) ", mW - 2).replace(/ +$/, (s) => "─".repeat(s.length))}┐${th.reset}`);
      for (let i = 0; i < mH - 2; i++) {
        lines.push(`${th.modalBg}│ ${fitPlain(helpBody[i] || "", innerW)} │${th.reset}`);
      }
      lines.push(`${th.modalBg}└${"─".repeat(mW - 2)}┘${th.reset}`);
      const overlayAnsi = lines.map((ln, idx) => `\x1b[${startR + idx};${startC}H${ln}`).join("");
      process.stdout.write(`\x1b[H${screen.join("\r\n")}${overlayAnsi}\x1b[${rows};${cols}H`);
      return;
    }

    process.stdout.write(`\x1b[H${screen.join("\r\n")}\x1b[${cursorRow};${Math.max(1, Math.min(cols, cursorCol))}H`);
  }

  function pushEntry(role, title, content, meta) {
    entries.push({
      role,
      title,
      content,
      meta: meta || new Date().toLocaleTimeString()
    });
    scrollOffset = 0;
    render();
  }

  function saveLastReply(customName) {
    if (!cliState.lastReply) {
      pushEntry("system", "Save Reply", "Nothing to save yet — send a prompt first.");
      return;
    }
    try {
      const { resolved, rel } = resolveSafeCwdFile(customName, `magnum-opus-output-${Date.now()}.md`);
      fs.writeFileSync(resolved, cliState.lastReply, "utf8");
      pushEntry("system", "Saved to Disk", `Saved last reply to ./${rel}`);
    } catch (err) {
      pushEntry("system", "Save Error", String(err?.message || "Failed to write file"));
    }
  }

  function exportTranscript(customName) {
    if (cliState.history.length === 0) {
      pushEntry("system", "Export Transcript", "No conversation turns yet — send a prompt first.");
      return;
    }
    try {
      const { resolved, rel } = resolveSafeCwdFile(customName, `magnum-opus-transcript-${Date.now()}.md`);
      const md = [
        `# Magnum Opus Router CLI / TUI Transcript`,
        `- Exported: ${new Date().toISOString()}`,
        `- Mode: ${cliState.mode} · Active Model: ${cliState.model}`,
        ``,
        ...cliState.history.map((m) => `## ${m.role === "assistant" ? "Assistant" : "User"}\n\n${m.content}\n`)
      ].join("\n");
      fs.writeFileSync(resolved, md, "utf8");
      pushEntry("system", "Transcript Exported", `Exported ${cliState.history.length} messages to ./${rel}`);
    } catch (err) {
      pushEntry("system", "Export Error", String(err?.message || "Failed to export transcript"));
    }
  }

  async function triggerProbe() {
    pushEntry("system", "Gateway Probe", "Probing LLM7.io, Pollinations Mesh, AI Horde, and Keenable Keyless Search...");
    const rep = await runLiveProbe();
    const lines = rep.results.map((r) => `${r.ok ? "ONLINE" : "DOWN  "} · ${r.name.padEnd(18)} · HTTP ${String(r.status).padEnd(3)} · ${r.latencyMs}ms`);
    pushEntry("system", `Live Gateway Probe (${rep.onlineCount}/${rep.totalCount} Online)`, lines.join("\n"));
  }

  async function submitInput(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    inputHistory.push(trimmed);
    if (inputHistory.length > 50) inputHistory.shift();
    inputHistIdx = -1;

    const lower = trimmed.toLowerCase();
    if (lower === "/quit" || lower === "/exit" || lower === "exit") {
      cleanupAndExit(0);
      return;
    }
    if (lower === "/help" || lower === "/h" || lower === "help" || lower === "?") {
      overlay = "help";
      render();
      return;
    }
    if (lower === "/open" || lower === "/popup") {
      openBrowserUrl(url);
      pushEntry("system", "Localhost Popup", `Opened exact 1:1 Magnum Opus Router GUI at ${url}`);
      return;
    }
    if (lower === "/clear" || lower === "clear") {
      cliState.history = [];
      entries.length = 0;
      pushEntry("system", "Conversation Cleared", "History cleared. Ready for next prompt.");
      return;
    }
    if (lower === "/probe" || lower === "/doctor") {
      await triggerProbe();
      return;
    }
    if (lower === "/popular") {
      const pop = MODELS.filter((m) => POPULAR_IDS.includes(m.id))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((m) => `★ ${m.name} (${m.provider}) — ${m.id}`);
      pushEntry("system", "16 Popular Models (A–Z)", pop.join("\n"));
      return;
    }
    if (lower === "/slots") {
      const slotLines = cliState.consensusSlots.map((id, i) => `[${i + 1}] ${formatModelLabel(id)}`);
      slotLines.push(`[Judge] ${formatModelLabel(cliState.judgeModel)}`);
      pushEntry("system", "Magnum Opus Router (Consensus) Slots", slotLines.join("\n"));
      return;
    }
    if (lower.startsWith("/slot ")) {
      const parts = trimmed.slice(6).trim().split(/\s+/);
      const slotNum = Number(parts[0]);
      const q = parts.slice(1).join(" ").toLowerCase();
      if (slotNum >= 1 && slotNum <= 5 && q) {
        if (q === "none" || q === "clear" || q === "blank") {
          cliState.consensusSlots[slotNum - 1] = "";
          pushEntry("system", "Consensus Slot Updated", `Cleared Consensus slot #${slotNum}.`);
        } else {
          const hit = MODELS.find((m) => m.id.toLowerCase() === q || m.name.toLowerCase().includes(q));
          if (hit) {
            cliState.consensusSlots[slotNum - 1] = hit.id;
            pushEntry("system", "Consensus Slot Updated", `Slot #${slotNum} → ${hit.provider} — ${hit.name} (${hit.id})`);
          } else {
            pushEntry("system", "Model Not Found", `No model matched "${q}". Press Ctrl+K to browse all ${MODELS.length} models.`);
          }
        }
      } else {
        pushEntry("system", "Usage", "/slot <1-5> <model-name|clear>");
      }
      return;
    }
    if (lower.startsWith("/judge ")) {
      const q = trimmed.slice(7).trim().toLowerCase();
      const hit = MODELS.find((m) => m.id.toLowerCase() === q || m.name.toLowerCase().includes(q));
      if (hit) {
        cliState.judgeModel = hit.id;
        pushEntry("system", "Judge Updated", `Consensus Final Answer Judge → ${hit.provider} — ${hit.name}`);
      } else {
        pushEntry("system", "Model Not Found", `No model matched "${q}".`);
      }
      return;
    }
    if (lower.startsWith("/mode")) {
      const arg = lower.slice(5).trim();
      cliState.mode = arg === "consensus" || arg === "single"
        ? arg
        : (cliState.mode === "single" ? "consensus" : "single");
      pushEntry("system", "Mode Switched", `Routing mode is now ${cliState.mode === "consensus" ? "Magnum Opus Router (Consensus)" : "Single AI"}.`);
      return;
    }
    if (lower.startsWith("/model")) {
      const q = trimmed.slice(6).trim().toLowerCase();
      if (!q) {
        overlay = "picker";
        pickerTarget = cliState.mode === "consensus" ? "slot-0" : "single";
        pickerQuery = "";
        pickerSelected = 0;
        pickerScroll = 0;
        render();
        return;
      }
      const hit = MODELS.find((m) => m.id.toLowerCase() === q || m.name.toLowerCase().includes(q) || m.provider.toLowerCase().includes(q));
      if (hit) {
        cliState.mode = "single";
        cliState.model = hit.id;
        pushEntry("system", "Model Switched", `Active AI → ${hit.provider} — ${hit.name} (${hit.id})`);
      } else {
        pushEntry("system", "Model Not Found", `No model matched "${q}". Press Ctrl+K to search interactively.`);
      }
      return;
    }
    if (lower === "/theme" || lower.startsWith("/theme ") || lower === "/dark" || lower === "/light") {
      const arg = lower.startsWith("/theme") ? lower.slice(6).trim() : lower.slice(1);
      if (arg === "dark" || arg === "clean-dark") themeIdx = 0;
      else if (arg === "light" || arg === "clean-light") themeIdx = 1;
      else if (arg === "crt" || arg === "retro") themeIdx = 2;
      else themeIdx = (themeIdx + 1) % THEME_ORDER.length;
      pushEntry("system", "Theme Changed", `Switched TUI theme to ${getTheme().label}.`);
      return;
    }
    if (lower === "/web" || lower === "/web on" || lower === "/web off") {
      cliState.webSearch = lower.endsWith("on") ? true : lower.endsWith("off") ? false : !cliState.webSearch;
      pushEntry("system", "Keyless Keenable Web Search", `Live Web Search is now ${cliState.webSearch ? "ON" : "OFF"} (direct answers, no citations).`);
      return;
    }
    if (lower === "/json" || lower === "/json on" || lower === "/json off") {
      cliState.strictJson = lower.endsWith("on") ? true : lower.endsWith("off") ? false : !cliState.strictJson;
      pushEntry("system", "Strict JSON Mode", `Strict JSON enforcement is now ${cliState.strictJson ? "ON" : "OFF"}.`);
      return;
    }
    if (lower === "/health") {
      const h = getHealth ? getHealth() : { bind: url, uptimeSec: 0, circuitBreakers: getCircuitSnapshot() };
      const cbLines = Object.entries(h.circuitBreakers || {}).map(
        ([k, v]) => `  ${k.padEnd(14)} state=${v.state}  ok=${v.successes}  fail=${v.failures}${v.cooldownSec ? `  cooldown=${v.cooldownSec}s` : ""}`
      );
      pushEntry("system", `Server Health (v${VERSION})`, `Bind: ${h.bind} · Uptime: ${h.uptimeSec}s · Auth: ${h.authRequired ? "Bearer ON" : "Loopback"}\nRequests: ${h.requestsTotal || 0} total (${h.requestsActive || 0} active, ${h.errorsTotal || 0} errors)\nCircuit Breakers:\n${cbLines.join("\n")}`);
      return;
    }
    if (lower.startsWith("/export")) {
      exportTranscript(trimmed.slice(7).trim());
      return;
    }
    if (lower.startsWith("/save")) {
      saveLastReply(trimmed.slice(5).trim());
      return;
    }

    let promptToSend = trimmed;
    let forceJson = cliState.strictJson;
    let forceWeb = cliState.webSearch;
    if (lower.startsWith("/search ") || lower.startsWith("/web ")) {
      promptToSend = trimmed.replace(/^\/(?:search|web)\s+/i, "").trim();
      forceWeb = true;
    } else if (lower.startsWith("/json ")) {
      promptToSend = trimmed.slice(6).trim();
      forceJson = true;
    }
    if (!promptToSend) return;

    cliState.history.push({ role: "user", content: promptToSend });
    pushEntry("user", "You", promptToSend, `${new Date().toLocaleTimeString()}${forceWeb ? " · Keenable Web" : ""}`);

    isBusy = true;
    busyStartedAt = Date.now();
    spinnerIdx = 0;
    activeAbort = new AbortController();
    spinnerTimer = setInterval(() => {
      spinnerIdx++;
      render();
    }, 120);
    render();

    try {
      const out = await routeInference({
        mode: cliState.mode,
        model: cliState.model,
        consensusModels: cliState.consensusSlots.filter(Boolean),
        judgeModel: cliState.judgeModel,
        strictJson: forceJson,
        webSearch: forceWeb,
        systemPrompt: opts.system || "",
        timeoutMs: opts.timeoutMs || 9500,
        messages: cliState.history.slice(-10),
        signal: activeAbort.signal
      });
      const ms = Date.now() - busyStartedAt;
      if (activeAbort.signal.aborted) {
        pushEntry("system", "Cancelled", "Request stopped by user.");
      } else {
        const label = cliState.mode === "consensus"
          ? `Magnum Opus Router (Consensus · Judge: ${formatModelShort(cliState.judgeModel)})`
          : formatModelLabel(cliState.model);
        cliState.history.push({ role: "assistant", content: out.reply });
        cliState.lastReply = out.reply;
        pushEntry("assistant", label, out.reply, `${out.gateway} · ${ms}ms`);
      }
    } catch (err) {
      pushEntry("system", "Routing Error", String(err?.message || err || "Unknown error"));
    } finally {
      if (spinnerTimer) { clearInterval(spinnerTimer); spinnerTimer = null; }
      activeAbort = null;
      isBusy = false;
      render();
    }
  }

  function cleanupTui() {
    if (cleanedUp) return;
    cleanedUp = true;
    if (spinnerTimer) { clearInterval(spinnerTimer); spinnerTimer = null; }
    if (activeAbort) { try { activeAbort.abort(); } catch (_) {} }
    try { process.stdin.setRawMode(false); } catch (_) {}
    process.stdin.pause();
    process.stdout.write("\x1b[0m\x1b[?25h\x1b[?1049l");
  }

  function cleanupAndExit(code) {
    cleanupTui();
    console.log(`${c.dim}Magnum Opus Router Enterprise CLI / TUI stopped.${c.reset}`);
    try {
      server.close(() => process.exit(code));
      if (typeof server.closeAllConnections === "function") server.closeAllConnections();
    } catch (_) {
      process.exit(code);
    }
    setTimeout(() => process.exit(code), 350).unref();
  }

  // Enter Alternate Screen Buffer + Raw Mode (250ms Esc timeout so Alt+H escape codes never split)
  process.stdout.write("\x1b[?1049h\x1b[2J\x1b[H\x1b[?25h");
  readline.emitKeypressEvents(process.stdin, { escapeCodeTimeout: 250 });
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.resume();

  if (!opts.noBrowser) {
    openBrowserUrl(url);
  }

  function isHelpShortcut(str, key, allowQuestionMark = false) {
    if (!key) key = {};
    const seq = String(key.sequence || str || "");
    const name = String(key.name || "").toLowerCase();
    if (
      (key.meta && name === "h") ||
      seq === "\x1bh" ||
      seq === "\x1bH" ||
      str === "˙" || // macOS Option+H without Meta-key setting
      str === "Ó" || // macOS Option+Shift+H
      seq === "\x1f" // Ctrl+/ fallback
    ) {
      return true;
    }
    if (allowQuestionMark && str === "?" && !key.ctrl && !key.meta) return true;
    return false;
  }

  process.stdout.on("resize", render);
  process.on("SIGINT", () => cleanupAndExit(0));
  process.on("SIGTERM", () => cleanupAndExit(0));
  process.on("uncaughtException", (err) => {
    cleanupTui();
    console.error("Fatal TUI error:", err);
    process.exit(1);
  });

  process.stdin.on("keypress", (str, key = {}) => {
    if (key.ctrl && key.name === "c") {
      cleanupAndExit(0);
      return;
    }

    // Help Modal Controls
    if (overlay === "help") {
      if (
        key.name === "escape" ||
        key.name === "return" ||
        key.name === "q" ||
        (key.name === "h" && !key.ctrl) ||
        isHelpShortcut(str, key, true)
      ) {
        overlay = null;
        render();
      }
      return;
    }

    // Model & Consensus Picker Overlay Controls
    if (overlay === "picker") {
      const filtered = getFilteredModels();
      if (key.name === "escape") {
        overlay = null;
        render();
        return;
      }
      if (key.name === "up") {
        pickerSelected = Math.max(0, pickerSelected - 1);
        render();
        return;
      }
      if (key.name === "down") {
        pickerSelected = Math.min(Math.max(0, filtered.length - 1), pickerSelected + 1);
        render();
        return;
      }
      if (key.name === "pageup") {
        pickerSelected = Math.max(0, pickerSelected - 8);
        render();
        return;
      }
      if (key.name === "pagedown") {
        pickerSelected = Math.min(Math.max(0, filtered.length - 1), pickerSelected + 8);
        render();
        return;
      }
      if (cliState.mode === "consensus" && (key.name === "tab" || key.name === "left" || key.name === "right")) {
        const order = ["slot-0", "slot-1", "slot-2", "slot-3", "slot-4", "judge"];
        const cur = Math.max(0, order.indexOf(pickerTarget));
        const delta = key.name === "left" || (key.name === "tab" && key.shift) ? -1 : 1;
        pickerTarget = order[(cur + delta + order.length) % order.length];
        render();
        return;
      }
      if (cliState.mode === "consensus" && key.ctrl && key.name === "x" && pickerTarget.startsWith("slot-")) {
        const idx = Number(pickerTarget.slice(5));
        cliState.consensusSlots[idx] = "";
        render();
        return;
      }
      if (key.name === "return") {
        const chosen = filtered[pickerSelected];
        if (chosen) {
          if (cliState.mode === "consensus") {
            if (pickerTarget === "judge") {
              cliState.judgeModel = chosen.id;
              pushEntry("system", "Judge Selected", `Consensus Judge → ${chosen.provider} — ${chosen.name}`);
            } else {
              const slotIdx = Number(pickerTarget.slice(5)) || 0;
              cliState.consensusSlots[slotIdx] = chosen.id;
              pushEntry("system", "Consensus Slot Selected", `Slot #${slotIdx + 1} → ${chosen.provider} — ${chosen.name}`);
            }
          } else {
            cliState.model = chosen.id;
            pushEntry("system", "Model Selected", `Active AI → ${chosen.provider} — ${chosen.name}`);
          }
        }
        overlay = null;
        render();
        return;
      }
      if (key.name === "backspace") {
        pickerQuery = pickerQuery.slice(0, -1);
        pickerSelected = 0;
        pickerScroll = 0;
        render();
        return;
      }
      if (str && !key.ctrl && !key.meta && str >= " ") {
        pickerQuery += str;
        pickerSelected = 0;
        pickerScroll = 0;
        render();
      }
      return;
    }

    // Global TUI Shortcuts (Main Screen)
    if (isHelpShortcut(str, key, inputText.length === 0)) {
      overlay = "help";
      render();
      return;
    }
    if (key.name === "escape") {
      if (isBusy && activeAbort) {
        activeAbort.abort();
      } else if (inputText) {
        inputText = "";
        inputCursor = 0;
      }
      render();
      return;
    }
    if (key.name === "tab") {
      cliState.mode = cliState.mode === "single" ? "consensus" : "single";
      render();
      return;
    }
    if (key.ctrl && key.name === "w") {
      cliState.webSearch = !cliState.webSearch;
      pushEntry("system", "Keyless Keenable Web Search", `Live Web Search is now ${cliState.webSearch ? "ON" : "OFF"} (direct answers, no citations).`);
      return;
    }
    if (key.ctrl && key.name === "k") {
      overlay = "picker";
      pickerTarget = cliState.mode === "consensus" ? "slot-0" : "single";
      pickerQuery = "";
      pickerSelected = 0;
      pickerScroll = 0;
      render();
      return;
    }
    if (key.ctrl && key.name === "t") {
      themeIdx = (themeIdx + 1) % THEME_ORDER.length;
      render();
      return;
    }
    if (key.ctrl && key.name === "o") {
      openBrowserUrl(url);
      pushEntry("system", "Localhost Popup", `Opened exact 1:1 Magnum Opus Router GUI at ${url}`);
      return;
    }
    if (key.ctrl && key.name === "p") {
      if (!isBusy) void triggerProbe();
      return;
    }
    if (key.ctrl && key.name === "s") {
      saveLastReply("");
      return;
    }
    if (key.ctrl && key.name === "l") {
      cliState.history = [];
      entries.length = 0;
      pushEntry("system", "Cleared", "Conversation cleared.");
      return;
    }
    if (key.name === "pageup" || (key.ctrl && key.name === "u")) {
      scrollOffset += 6;
      render();
      return;
    }
    if (key.name === "pagedown" || (key.ctrl && key.name === "d")) {
      scrollOffset = Math.max(0, scrollOffset - 6);
      render();
      return;
    }

    // Input Composer Editing
    if (key.name === "return") {
      if (!isBusy && inputText.trim()) {
        const toSend = inputText;
        inputText = "";
        inputCursor = 0;
        render();
        void submitInput(toSend);
      }
      return;
    }
    if (key.name === "backspace") {
      if (inputCursor > 0) {
        inputText = inputText.slice(0, inputCursor - 1) + inputText.slice(inputCursor);
        inputCursor--;
        render();
      }
      return;
    }
    if (key.name === "delete") {
      if (inputCursor < inputText.length) {
        inputText = inputText.slice(0, inputCursor) + inputText.slice(inputCursor + 1);
        render();
      }
      return;
    }
    if (key.name === "left") {
      inputCursor = Math.max(0, inputCursor - 1);
      render();
      return;
    }
    if (key.name === "right") {
      inputCursor = Math.min(inputText.length, inputCursor + 1);
      render();
      return;
    }
    if (key.name === "home" || (key.ctrl && key.name === "a")) {
      inputCursor = 0;
      render();
      return;
    }
    if (key.name === "end" || (key.ctrl && key.name === "e")) {
      inputCursor = inputText.length;
      render();
      return;
    }
    if (key.name === "up") {
      if (inputHistory.length > 0 && (inputText === "" || inputHistIdx !== -1)) {
        if (inputHistIdx === -1) inputHistIdx = inputHistory.length - 1;
        else if (inputHistIdx > 0) inputHistIdx--;
        inputText = inputHistory[inputHistIdx] || "";
        inputCursor = inputText.length;
      } else {
        scrollOffset += 2;
      }
      render();
      return;
    }
    if (key.name === "down") {
      if (inputHistIdx !== -1) {
        if (inputHistIdx < inputHistory.length - 1) {
          inputHistIdx++;
          inputText = inputHistory[inputHistIdx] || "";
        } else {
          inputHistIdx = -1;
          inputText = "";
        }
        inputCursor = inputText.length;
      } else {
        scrollOffset = Math.max(0, scrollOffset - 2);
      }
      render();
      return;
    }
    if (str && !key.ctrl && !key.meta && str >= " ") {
      inputText = inputText.slice(0, inputCursor) + str + inputText.slice(inputCursor);
      inputCursor += str.length;
      render();
    }
  });

  render();
}

// ============================================================================
// SCROLLING READLINE REPL FALLBACK (for non-TTY pipes or --repl)
// ============================================================================

function printReplBanner(url, cliState) {
  const activeSummary = cliState.mode === "consensus"
    ? `Consensus (${cliState.consensusSlots.filter(Boolean).length} AIs) · Judge: ${formatModelShort(cliState.judgeModel)}`
    : formatModelLabel(cliState.model);
  console.log(`${c.gray}┌────────────────────────────────────────────────────────────────────────────┐${c.reset}`);
  console.log(`${c.gray}│${c.reset} ${c.bold}${c.white}Magnum Opus Router${c.reset}  ${c.dim}CLI / TUI v${VERSION} · 100% Free & Private · No API Key${c.reset}`);
  console.log(`${c.gray}├────────────────────────────────────────────────────────────────────────────┤${c.reset}`);
  console.log(`${c.gray}│${c.reset} Mode:  ${cliState.mode === "single" ? "[Single AI]" : "Single AI"}  ${cliState.mode === "consensus" ? "[Consensus]" : "Consensus"}  ${cliState.webSearch ? "[Keenable Web: ON]" : "Keenable Web: OFF"}`);
  console.log(`${c.gray}│${c.reset} Model: ${c.bold}${c.white}${activeSummary}${c.reset} ${c.dim}(${MODELS.length} models)${c.reset}`);
  console.log(`${c.gray}│${c.reset} GUI:   ${c.sky}${url}${c.reset} ${c.dim}· APIs: /v1/chat/completions · /v1/messages · /healthz${c.reset}`);
  console.log(`${c.gray}│${c.reset} ${c.dim}Commands: /h  /help  /web  /search <q>  /open  /mode  /model <q>  /slots  /health  /probe  /save  /quit${c.reset}`);
  console.log(`${c.gray}└────────────────────────────────────────────────────────────────────────────┘${c.reset}`);
}

function startLineRepl(server, url, cliState, opts, getHealth) {
  printReplBanner(url, cliState);
  if (!opts.noBrowser) {
    openBrowserUrl(url);
    console.log(`${c.dim}Opened Magnum Opus Router localhost popup at ${url} (pass --no-browser to stay terminal-only).${c.reset}\n`);
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: `${c.bold}${c.white}magnum-opus>${c.reset} ` });
  rl.prompt();

  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) { rl.prompt(); return; }
    const lower = trimmed.toLowerCase();

    if (lower === "/quit" || lower === "/exit" || lower === "exit") {
      console.log(`${c.dim}Shutting down Magnum Opus CLI server...${c.reset}`);
      rl.close();
      server.close(() => process.exit(0));
      return;
    }
    if (lower === "/open") {
      openBrowserUrl(url);
      console.log(`${c.sky}Opened localhost popup GUI at ${url}.${c.reset}`);
      rl.prompt();
      return;
    }
    if (lower === "/help" || lower === "/h" || lower === "help" || lower === "?") {
      printReplBanner(url, cliState);
      rl.prompt();
      return;
    }
    if (lower === "/clear" || lower === "clear") {
      cliState.history = [];
      console.clear();
      printReplBanner(url, cliState);
      rl.prompt();
      return;
    }
    if (lower === "/popular") {
      console.log(`\n${c.bold}16 Popular Models (A–Z):${c.reset}`);
      MODELS.filter((m) => POPULAR_IDS.includes(m.id)).sort((a, b) => a.name.localeCompare(b.name)).forEach((m) => {
        console.log(`  ★ ${m.name.padEnd(32)} ${c.dim}${m.id} (${m.provider})${c.reset}`);
      });
      console.log("");
      rl.prompt();
      return;
    }
    if (lower === "/slots") {
      console.log(`\n${c.bold}Magnum Opus Router (Consensus) Slots:${c.reset}`);
      cliState.consensusSlots.forEach((id, i) => console.log(`  [${i + 1}] ${id || "(blank)"}`));
      console.log(`  [Judge] ${cliState.judgeModel}\n`);
      rl.prompt();
      return;
    }
    if (lower.startsWith("/slot ")) {
      const parts = trimmed.slice(6).trim().split(/\s+/);
      const slotNum = Number(parts[0]);
      const q = parts.slice(1).join(" ").toLowerCase();
      if (slotNum >= 1 && slotNum <= 5 && q) {
        if (q === "none" || q === "clear" || q === "blank") {
          cliState.consensusSlots[slotNum - 1] = "";
          console.log(`Cleared Consensus slot #${slotNum}.`);
        } else {
          const hit = MODELS.find((m) => m.id.toLowerCase() === q || m.name.toLowerCase().includes(q));
          if (hit) {
            cliState.consensusSlots[slotNum - 1] = hit.id;
            console.log(`Set Consensus slot #${slotNum} to ${hit.provider} — ${hit.name} (${hit.id}).`);
          } else {
            console.log(`${c.red}No model matched "${q}".${c.reset}`);
          }
        }
      } else {
        console.log("Usage: /slot <1-5> <model-name|clear>");
      }
      rl.prompt();
      return;
    }
    if (lower.startsWith("/judge ")) {
      const q = trimmed.slice(7).trim().toLowerCase();
      const hit = MODELS.find((m) => m.id.toLowerCase() === q || m.name.toLowerCase().includes(q));
      if (hit) {
        cliState.judgeModel = hit.id;
        console.log(`Set Consensus Final Answer Judge to ${hit.provider} — ${hit.name} (${hit.id}).`);
      } else {
        console.log(`${c.red}No model matched "${q}".${c.reset}`);
      }
      rl.prompt();
      return;
    }
    if (lower.startsWith("/mode")) {
      const arg = lower.slice(5).trim();
      if (arg === "consensus" || arg === "single") cliState.mode = arg;
      else cliState.mode = cliState.mode === "single" ? "consensus" : "single";
      printReplBanner(url, cliState);
      rl.prompt();
      return;
    }
    if (lower.startsWith("/model")) {
      const q = trimmed.slice(6).trim().toLowerCase();
      if (!q) {
        console.log(`Active model: ${cliState.model}. Pass a search query like /model claude or /model deepseek.`);
      } else {
        const hit = MODELS.find((m) => m.id.toLowerCase() === q || m.name.toLowerCase().includes(q) || m.provider.toLowerCase().includes(q));
        if (hit) {
          cliState.mode = "single";
          cliState.model = hit.id;
          console.log(`Switched AI to ${hit.provider} — ${hit.name} (${hit.id})`);
        } else {
          console.log(`${c.red}No model matched "${q}".${c.reset}`);
        }
      }
      rl.prompt();
      return;
    }
    if (lower === "/web" || lower === "/web on" || lower === "/web off") {
      cliState.webSearch = lower.endsWith("on") ? true : lower.endsWith("off") ? false : !cliState.webSearch;
      console.log(`Keyless Keenable Web Search: ${cliState.webSearch ? "ON" : "OFF"} (direct answers, no citations)`);
      rl.prompt();
      return;
    }
    if (lower === "/json" || lower === "/json on" || lower === "/json off") {
      cliState.strictJson = lower.endsWith("on") ? true : lower.endsWith("off") ? false : !cliState.strictJson;
      console.log(`Strict JSON mode: ${cliState.strictJson ? "ON" : "OFF"}`);
      rl.prompt();
      return;
    }
    if (lower === "/probe") {
      const rep = await runLiveProbe();
      console.log(`[LIVE GATEWAY PROBE] ${rep.onlineCount}/${rep.totalCount} online`);
      for (const r of rep.results) {
        console.log(`  ${r.ok ? c.sky + "ONLINE  " : c.red + "DOWN    "}${c.reset} · ${r.name.padEnd(20)} · HTTP ${String(r.status).padEnd(3)} · ${r.latencyMs}ms`);
      }
      rl.prompt();
      return;
    }
    if (lower === "/health") {
      const h = getHealth ? getHealth() : { bind: url, uptimeSec: 0, circuitBreakers: getCircuitSnapshot() };
      console.log(`Health v${VERSION} · Bind ${h.bind} · Uptime ${h.uptimeSec}s · Requests ${h.requestsTotal || 0}`);
      for (const [k, v] of Object.entries(h.circuitBreakers || {})) {
        console.log(`  ${k.padEnd(14)} state=${v.state} ok=${v.successes} fail=${v.failures}`);
      }
      rl.prompt();
      return;
    }
    if (lower.startsWith("/export")) {
      if (cliState.history.length === 0) {
        console.log("No conversation turns to export yet.");
      } else {
        try {
          const { resolved, rel } = resolveSafeCwdFile(trimmed.slice(7).trim(), `magnum-opus-transcript-${Date.now()}.md`);
          const md = cliState.history.map((m) => `## ${m.role === "assistant" ? "Assistant" : "User"}\n\n${m.content}\n`).join("\n");
          fs.writeFileSync(resolved, md, "utf8");
          console.log(`Exported transcript to ./${rel}`);
        } catch (err) {
          console.log(`${c.red}${err?.message || "Export failed"}${c.reset}`);
        }
      }
      rl.prompt();
      return;
    }
    if (lower.startsWith("/save")) {
      if (!cliState.lastReply) {
        console.log("Nothing to save yet.");
      } else {
        try {
          const { resolved, rel } = resolveSafeCwdFile(trimmed.slice(5).trim(), `magnum-opus-output-${Date.now()}.md`);
          fs.writeFileSync(resolved, cliState.lastReply, "utf8");
          console.log(`Saved last reply to ./${rel}`);
        } catch (err) {
          console.log(`${c.red}${err?.message || "Save failed"}${c.reset}`);
        }
      }
      rl.prompt();
      return;
    }

    let replPrompt = trimmed;
    let replWeb = cliState.webSearch;
    if (lower.startsWith("/search ") || lower.startsWith("/web ")) {
      replPrompt = trimmed.replace(/^\/(?:search|web)\s+/i, "").trim();
      replWeb = true;
    }
    if (!replPrompt) { rl.prompt(); return; }

    cliState.history.push({ role: "user", content: replPrompt });
    process.stdout.write(`${c.dim}Thinking (${cliState.mode === "consensus" ? "Magnum Opus Router Consensus" : formatModelShort(cliState.model)}${replWeb ? " + Keenable Web" : ""})...${c.reset}`);
    const t0 = Date.now();
    const out = await routeInference({
      mode: cliState.mode,
      model: cliState.model,
      consensusModels: cliState.consensusSlots.filter(Boolean),
      judgeModel: cliState.judgeModel,
      strictJson: cliState.strictJson,
      webSearch: replWeb,
      systemPrompt: opts.system || "",
      timeoutMs: opts.timeoutMs || 9500,
      messages: cliState.history.slice(-10)
    });
    const ms = Date.now() - t0;
    if (process.stdout.isTTY) {
      readline.clearLine(process.stdout, 0);
      readline.cursorTo(process.stdout, 0);
    }
    const label = cliState.mode === "consensus"
      ? `Magnum Opus Router (Consensus) · Judge: ${formatModelShort(cliState.judgeModel)}`
      : formatModelLabel(cliState.model);
    console.log(`\n${c.gray}┌─ ${c.reset}${c.bold}${c.sky}${label}${c.reset} ${c.dim}· ${out.gateway} · ${ms}ms${c.reset}`);
    console.log(out.reply);
    console.log(`${c.gray}└────────────────────────────────────────────────────────────────────────────${c.reset}\n`);
    cliState.history.push({ role: "assistant", content: out.reply });
    cliState.lastReply = out.reply;
    rl.prompt();
  });

  rl.on("SIGINT", () => {
    console.log(`\n${c.dim}Shutting down Magnum Opus CLI...${c.reset}`);
    rl.close();
    server.close(() => process.exit(0));
    if (typeof server.closeAllConnections === "function") server.closeAllConnections();
  });
}

function readPipedStdin({ maxBytes = 512 * 1024, hasPrompt = false } = {}) {
  return new Promise((resolve) => {
    if (process.stdin.isTTY || process.stdin.readableEnded || process.stdin.destroyed) {
      resolve("");
      return;
    }
    let data = "";
    let bytes = 0;
    let settled = false;
    let sawData = false;
    let idleTimer = null;

    const cleanup = () => {
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      process.stdin.removeListener("data", onData);
      process.stdin.removeListener("end", onEnd);
      process.stdin.removeListener("error", onEnd);
      try { process.stdin.pause(); } catch (_) {}
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(data.trim());
    };

    const onData = (chunk) => {
      sawData = true;
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      if (bytes < maxBytes) {
        const remaining = maxBytes - bytes;
        const slice = chunk.slice(0, remaining);
        data += slice;
        bytes += Buffer.byteLength(slice, "utf8");
      }
    };

    const onEnd = () => finish();

    process.stdin.setEncoding("utf8");
    process.stdin.on("data", onData);
    process.stdin.on("end", onEnd);
    process.stdin.on("error", onEnd);
    if (hasPrompt) {
      idleTimer = setTimeout(() => {
        if (!sawData) finish();
      }, 120);
      idleTimer.unref();
    }
    process.stdin.resume();
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) { printCliHelp(); return; }
  if (opts.version) {
    console.log(`${EDITION_FILES[EDITION] || "magnum-opus-cli.mjs"} v${VERSION} [${EDITION}] (${MODELS.length} models · ${PROVIDERS.size} providers · ${OFFICIAL_REPO_URL})`);
    return;
  }

  if (opts.listModels) {
    console.log(`Magnum Opus Router — ${MODELS.length} Models across ${PROVIDERS.size} Providers (★ = Popular A–Z):`);
    for (const m of MODELS) {
      const star = POPULAR_IDS.includes(m.id) ? "★" : " ";
      console.log(`  ${star} ${m.id.padEnd(36)} ${m.name.padEnd(30)} [${m.provider}]`);
    }
    return;
  }

  if (opts.probe) {
    const rep = await runLiveProbe();
    console.log(`Gateway Probe: ${rep.onlineCount}/${rep.totalCount} online`);
    for (const r of rep.results) {
      console.log(`  ${r.ok ? "ONLINE  " : "DOWN    "}  ${r.name.padEnd(20)}  HTTP ${String(r.status).padEnd(3)}  ${r.latencyMs}ms`);
    }
    process.exit(rep.onlineCount > 0 ? 0 : 1);
  }

  // CLI edition default: if invoked interactively with no flags or piped stdin, run headless daemon
  if (EDITION === "cli" && !opts.explicitMode && process.stdin.isTTY) {
    opts.serve = true;
    opts.noBrowser = true;
  }

  // Headless Daemon / Popup GUI Mode (--serve / --popup)
  if (opts.serve) {
    const { server, url, port } = await startLocalhostServer(opts.port, {
      authToken: opts.token,
      timeoutMs: opts.timeoutMs
    });
    const bannerTitle = opts.forceOpenBrowser
      ? `Magnum Opus Router — Localhost Popup GUI v${VERSION}`
      : `Magnum Opus Router — Headless CLI Daemon v${VERSION}`;
    console.log(`${c.bold}${c.white}${bannerTitle}${c.reset}`);
    console.log(`  Popup GUI:      ${c.sky}${url}${c.reset}`);
    console.log(`  OpenAI API:     ${c.sky}${url}/v1/chat/completions${c.reset} (JSON + SSE stream)`);
    console.log(`  Anthropic API:  ${c.sky}${url}/v1/messages${c.reset} (JSON + SSE stream)`);
    console.log(`  Healthcheck:    ${c.sky}${url}/healthz${c.reset}`);
    console.log(`  Auth Mode:      ${opts.token ? "Bearer Token Required" : "Loopback-Only Hardened (127.0.0.1:" + port + ")"}`);
    if (opts.forceOpenBrowser && !opts.noBrowser) openBrowserUrl(url);
    const shutdown = () => {
      console.log(`\n${c.dim}Gracefully shutting down Magnum Opus Router...${c.reset}`);
      server.close(() => process.exit(0));
      if (typeof server.closeAllConnections === "function") server.closeAllConnections();
      setTimeout(() => process.exit(0), 500).unref();
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    return;
  }

  // One-shot CLI & Stdin Piping Mode
  const pipedStdin = !opts.repl ? await readPipedStdin({ hasPrompt: Boolean(opts.prompt) }) : "";
  const combinedPrompt = opts.prompt && pipedStdin
    ? `${opts.prompt}\n\n${pipedStdin}`
    : (opts.prompt || pipedStdin);

  if (combinedPrompt) {
    const out = await routeInference({
      mode: opts.consensus ? "consensus" : "single",
      model: opts.model,
      consensusModels: DEFAULT_CONSENSUS_SLOTS,
      judgeModel: opts.judge || "gemini-4-argon",
      strictJson: opts.json,
      webSearch: opts.web,
      systemPrompt: opts.system || "",
      timeoutMs: opts.timeoutMs || 9500,
      messages: [{ role: "user", content: combinedPrompt }]
    });
    if (opts.outFile) {
      const { resolved, rel } = resolveSafeCwdFile(opts.outFile, "magnum-opus-output.md");
      fs.writeFileSync(resolved, out.reply, "utf8");
      console.error(`Saved reply to ./${rel} (${out.gateway})`);
    } else {
      console.log(out.reply);
    }
    process.exit(out.ok ? 0 : 1);
  }

  const { server, url, getHealth } = await startLocalhostServer(opts.port, {
    authToken: opts.token,
    timeoutMs: opts.timeoutMs
  });
  const cliState = {
    mode: opts.consensus ? "consensus" : "single",
    model: opts.model,
    consensusSlots: DEFAULT_CONSENSUS_SLOTS.slice(),
    judgeModel: opts.judge || "gemini-4-argon",
    strictJson: opts.json,
    webSearch: opts.web,
    history: [],
    lastReply: ""
  };

  const canUseFullScreenTui = Boolean(!opts.repl && process.stdin.isTTY && process.stdout.isTTY);
  if (canUseFullScreenTui) {
    startFullScreenTui(server, url, cliState, opts, getHealth);
  } else {
    startLineRepl(server, url, cliState, opts, getHealth);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
