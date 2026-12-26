import { generateOpenGraphImage } from "@/lib/generateOpenGraphImage"

export function GET() {
  return generateOpenGraphImage({
    title: "Data tables for React, Vue and Svelte",
    tagline: "Nobody's table, everyone's solution",
  })
}
