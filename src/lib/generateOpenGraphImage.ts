import satori, { type SatoriOptions } from "satori"
import fs from "fs/promises"
import path from "path"
import sharp from "sharp"
import type { Framework } from "@/data/framework-switch"
import { reactLogo, svelteLogo, vueLogo } from "@/lib/framework-logos"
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

const frameworks: Record<
  Framework,
  { logo: string; name: string; port: string }
> = {
  react: { logo: reactLogo, name: "React", port: "shadcn/ui" },
  vue: { logo: vueLogo, name: "Vue", port: "shadcn-vue" },
  svelte: { logo: svelteLogo, name: "Svelte", port: "shadcn-svelte" },
}
const logoImage = (svg: string, height: number) => ({
  type: "img",
  props: {
    src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
    height,
  },
})
const card = {
  alignItems: "center",
  border: "2px solid #2e2e2e",
  borderRadius: 16,
  background: "#141414",
}

/** One framework's logo, name and shadcn port. */
const badge = ({ logo, name, port }: (typeof frameworks)[Framework]) =>
  box(
    { ...card, gap: 16, padding: "14px 22px 14px 18px" },
    logoImage(logo, 44),
    box(
      { flexDirection: "column" },
      box({ fontSize: 30, fontWeight: 600, lineHeight: 1.1 }, name),
      box({ fontSize: 20, color: "#a1a1a1" }, port),
    ),
  )
/** Every framework's logo and name, small enough for one line. */
const allBadges = Object.values(frameworks).map(({ logo, name }) =>
  box(
    { ...card, gap: 10, padding: "10px 14px", fontSize: 24, fontWeight: 600 },
    logoImage(logo, 30),
    name,
  ),
)

/**
 * A 1200×630 share image: brand, headline and supported frameworks or bases on the left,
 * a drawn data table on the right. `section` labels a docs page's card.
 * A page for one `framework` names what that one supports; others show all.
 */
export async function generateOpenGraphImage({
  title,
  section,
  tagline,
  framework,
}: {
  title: string
  section?: string
  tagline?: string
  framework?: Framework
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
          framework === "react"
            ? box({ fontSize: 24, color: "#a1a1a1" }, BASES)
            : box(
                { gap: 12 },
                ...(framework ? [badge(frameworks[framework])] : allBadges),
              ),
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
