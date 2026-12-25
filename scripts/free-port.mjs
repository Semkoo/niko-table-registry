import { createServer } from "node:http"

/** A port nothing uses, so the test never opens another project's server. */
export function freePort() {
  const server = createServer()
  return new Promise(done =>
    server.listen(0, "localhost", () => {
      const { port } = server.address()
      server.close(() => done(port))
    }),
  )
}
