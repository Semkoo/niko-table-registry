/**
 * Test-only stand-ins for UI SDK's shadcn components: each records the props
 * the primitive under test gave it and renders its children. The real
 * components (and their types) are checked by `pnpm test:install:ui-sdk`.
 */
import type * as React from "react"

type Props = Record<string, unknown> & { children?: React.ReactNode }

export const received: Record<string, Props[]> = {}

/** The props the stand-in called `name` received last. */
export function lastProps(name: string): Props {
  const calls = received[name]
  if (!calls?.length) throw new Error(`${name} was not rendered`)
  return calls[calls.length - 1]
}

export function stub(name: string) {
  return function Stub(props: Props) {
    ;(received[name] ??= []).push(props)
    return <>{typeof props.children === "function" ? null : props.children}</>
  }
}
