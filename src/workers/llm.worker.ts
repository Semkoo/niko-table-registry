// Runs the model off the main thread. Bundled by Vite (`worker.format: "es"`).
import { WebWorkerMLCEngineHandler } from "@mlc-ai/web-llm"

const handler = new WebWorkerMLCEngineHandler()
self.onmessage = msg => handler.onmessage(msg)
