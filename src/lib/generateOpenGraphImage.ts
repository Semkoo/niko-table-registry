import satori, { type SatoriOptions } from "satori"
import fs from "fs/promises"
import path from "path"
import sharp from "sharp"
import { ogTitleSize } from "@/lib/og-image"
import { box, miniTable } from "@/lib/og-mini-table"
import registry from "../../registry.json"

const [logo, regularFont, boldFont] = await Promise.all([
  fs.readFile(path.resolve("./src/assets/og/logo.png"), "base64"),
  fs.readFile(path.resolve("./src/assets/og/Barlow-Regular.ttf")),
  fs.readFile(path.resolve("./src/assets/og/Barlow-Bold.ttf")),
])

const satoriOptions = {
  width: 1200,
  height: 630,
  fonts: [
    { name: "Barlow", data: regularFont, weight: 400, style: "normal" },
    { name: "Barlow", data: boldFont, weight: 600, style: "normal" },
  ],
} satisfies SatoriOptions

const BASES = "Base UI · Radix · React Aria · UI SDK"

/**
 * A 1200×630 share image: brand, headline and supported bases on the left,
 * a drawn data table on the right. `section` labels a docs page's card.
 */
export async function generateOpenGraphImage({
  title,
  section,
  tagline,
}: {
  title: string
  section?: string
  tagline?: string
}) {
  const svg = await satori(
    box(
      {
        width: "100%",
        height: "100%",
        position: "relative",
        background: "#0a0a0a",
        color: "#fafafa",
        fontFamily: "Barlow",
        overflow: "hidden",
      },
      miniTable,
      box(
        {
          flexDirection: "column",
          justifyContent: "space-between",
          width: 540,
          height: "100%",
          boxSizing: "border-box",
          padding: "56px 0 52px 64px",
        },
        box(
          { alignItems: "center", gap: 16, fontSize: 30, fontWeight: 600 },
          {
            type: "img",
            props: {
              src: `data:image/png;base64,${logo}`,
              width: 52,
              height: 52,
            },
          },
          "Niko Table",
          ...(section && section !== "Niko Table"
            ? [box({ color: "#737373", fontWeight: 400 }, `/ ${section}`)]
            : []),
        ),
        box(
          { flexDirection: "column", gap: 22, paddingRight: 24 },
          box(
            {
              display: "block",
              fontSize: ogTitleSize(title),
              fontWeight: 600,
              lineHeight: 1.05,
              lineClamp: 3,
            },
            title,
          ),
          ...(tagline
            ? [box({ fontSize: 28, color: "#d4d4d4" }, tagline)]
            : []),
          box({ fontSize: 24, color: "#a1a1a1" }, BASES),
        ),
        box(
          { gap: 14, fontSize: 24, color: "#a1a1a1" },
          box({ color: "#fafafa" }, "niko-table.com"),
          box({}, "·"),
          box({}, `${registry.items.length} components`),
        ),
      ),
    ) as Parameters<typeof satori>[0],
    satoriOptions,
  )

  const webp = await sharp(Buffer.from(svg)).webp({ quality: 100 }).toBuffer()
  const arrayBuffer = new ArrayBuffer(webp.length)
  new Uint8Array(arrayBuffer).set(webp)

  return new Response(arrayBuffer, {
    headers: { "Content-Type": "image/webp" },
  })
}
