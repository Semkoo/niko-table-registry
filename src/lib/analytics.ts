type PostHogWindow = Window & {
  posthog?: {
    capture?: (event: string, properties?: Record<string, unknown>) => void
    logger?: Partial<
      Record<
        LogLevel,
        (message: string, attributes?: Record<string, unknown>) => void
      >
    >
  }
}

type LogLevel = "info" | "warn" | "error"

/**
 * Sends a PostHog event through the inline snippet (components/posthog.astro).
 * No-op when PostHog is not configured, and never throws: analytics must not
 * break the page.
 */
export function captureEvent(
  event: string,
  properties?: Record<string, unknown>,
) {
  if (typeof window === "undefined") return
  try {
    ;(window as PostHogWindow).posthog?.capture?.(event, properties)
  } catch {
    // Analytics failures are ignored.
  }
}

/**
 * Sends a structured log record to PostHog Logs through `posthog.logger`.
 * Only lines written through this helper leave the browser; console output is
 * not forwarded. No-op when PostHog is not configured, and never throws.
 * Never pass secrets, user input or other personal data in `attributes`.
 */
export function captureLog(
  level: LogLevel,
  message: string,
  attributes?: Record<string, unknown>,
) {
  if (typeof window === "undefined") return
  try {
    ;(window as PostHogWindow).posthog?.logger?.[level]?.(message, attributes)
  } catch {
    // Logging failures are ignored.
  }
}
