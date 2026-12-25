import { generateOpenGraphImage } from "@/lib/generateOpenGraphImage"

export function GET() {
  return generateOpenGraphImage({
    title: "Data tables for React and Vue",
    tagline: "Nobody's table, everyone's solution",
  })
}
