interface PagefindResult {
  data: () => Promise<{ url: string; content: string; meta?: { title?: string } }>
}
interface Pagefind {
  search: (q: string) => Promise<{ results: PagefindResult[] }>
}

let pagefind: Pagefind | null = null

async function load(): Promise<Pagefind | null> {
  if (pagefind) return pagefind
  try {
    pagefind = (await import(
      /* @vite-ignore */ "/pagefind/pagefind.js"
    )) as Pagefind
    return pagefind
  } catch {
    return null
  }
}

export async function retrieveContext(query: string, limit = 3, maxChars = 1200) {
  const pf = await load()
  if (!pf) return ""
  const { results } = await pf.search(query)
  const docs = await Promise.all(results.slice(0, limit).map(r => r.data()))
  return docs
    .map(d => `# ${d.meta?.title ?? d.url} (${d.url})\n${d.content.slice(0, maxChars)}`)
    .join("\n\n---\n\n")
}
