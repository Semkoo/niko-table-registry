# Docs chat (experimental)

Static-hosting friendly: everything runs in the visitor's browser. No server, no API keys.

- Backend order: Chrome/Edge Prompt API -> WebLLM (WebGPU) -> hidden if unsupported.
- Retrieval: Starlight's Pagefind index (/pagefind/pagefind.js), available after `astro build`. It is absent in `astro dev`, so answers have no context there; test with `pnpm build && pnpm preview`.
- Install deps before building (lockfile is not changed in this PR):

  pnpm add ai @browser-ai/core @browser-ai/web-llm @mlc-ai/web-llm

- The WebLLM model id lives in src/lib/docs-chat/engine.ts. Check it against the current WebLLM prebuilt model list.
- Package versions: @browser-ai/* must match your `ai` major version (see browser-ai.dev docs).
