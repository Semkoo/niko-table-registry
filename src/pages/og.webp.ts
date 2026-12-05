import { generateOpenGraphImage } from "@/lib/generateOpenGraphImage"

export function GET() {
  return generateOpenGraphImage({
    title: "Data tables for shadcn/ui",
    tagline: "Nobody's table, everyone's solution",
  })
}
