/**
 * The drawn product shot on the share images: a small dark-mode data table
 * (toolbar, sorted header, rows, pagination) built from satori nodes.
 */

type Style = Record<string, string | number>
type Node = string | { type: string; props: Record<string, unknown> }

const color = {
  card: "#171717",
  muted: "#262626",
  mutedText: "#a1a1a1",
  text: "#fafafa",
  border: "rgba(255,255,255,0.1)",
  input: "rgba(255,255,255,0.15)",
  // Site dark-theme --success / --warning.
  paid: "#00bc7d",
  due: "#fd9a00",
}

/** A flex div: satori needs display:flex on every multi-child div. */
export function box(style: Style, ...children: Node[]): Node {
  return {
    type: "div",
    props: { style: { display: "flex", ...style }, children },
  }
}

/** A lucide-style stroke icon from path data (Barlow has no arrow glyphs). */
function icon(size: number, stroke: string, ...paths: string[]): Node {
  return {
    type: "svg",
    props: {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke,
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      children: paths.map(d => ({ type: "path", props: { d } })),
    },
  }
}

const button = (...children: Node[]) =>
  box(
    {
      alignItems: "center",
      gap: 10,
      height: 44,
      padding: "0 16px",
      border: `1px solid ${color.input}`,
      borderRadius: 8,
      fontSize: 19,
    },
    ...children,
  )

const checkbox = (checked: boolean) =>
  box(
    {
      width: 20,
      height: 20,
      borderRadius: 5,
      alignItems: "center",
      justifyContent: "center",
      border: `1.5px solid ${checked ? color.text : color.input}`,
      background: checked ? color.text : "transparent",
    },
    ...(checked ? [icon(16, color.card, "M20 6 9 17l-5-5")] : []),
  )

const columns = { check: 52, name: 210, status: 150, amount: 150, date: 150 }

const rows = [
  ["Acme Inc", "Paid", "$4,200.00", "Dec 2"],
  ["Globex Corp", "Pending", "$1,850.00", "Nov 28"],
  ["Hooli", "Paid", "$9,600.00", "Nov 24"],
  ["Initech", "Pending", "$720.00", "Nov 21"],
  ["Stark Industries", "Paid", "$12,480.00", "Nov 17"],
]
const SELECTED_ROW = 1

const row = (cells: Node[], style: Style) =>
  box(
    { alignItems: "center", borderTop: `1px solid ${color.border}`, ...style },
    ...cells.map((cell, i) =>
      box(
        {
          width: Object.values(columns)[i],
          flexShrink: 0,
          boxSizing: "border-box",
          padding: "0 16px",
          alignItems: "center",
          justifyContent: i === 3 ? "flex-end" : "flex-start",
        },
        cell,
      ),
    ),
  )

const statusBadge = (status: string) =>
  box(
    {
      alignItems: "center",
      gap: 8,
      padding: "3px 12px",
      border: `1px solid ${color.border}`,
      borderRadius: 999,
      fontSize: 17,
    },
    box({
      width: 9,
      height: 9,
      borderRadius: 999,
      background: status === "Paid" ? color.paid : color.due,
    }),
    status,
  )

const toolbar = box(
  { gap: 12 },
  box(
    {
      alignItems: "center",
      gap: 10,
      width: 270,
      height: 44,
      padding: "0 14px",
      border: `1px solid ${color.input}`,
      borderRadius: 8,
      fontSize: 19,
      color: color.mutedText,
    },
    icon(
      20,
      color.mutedText,
      "m21 21-4.3-4.3",
      "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z",
    ),
    "Filter customers…",
  ),
  button(
    icon(
      18,
      color.text,
      "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z",
      "M8 12h8",
      "M12 8v8",
    ),
    "Status",
    box({ width: 1, height: 22, background: color.input }),
    box(
      {
        padding: "1px 9px",
        borderRadius: 5,
        background: color.muted,
        fontSize: 16,
      },
      "2",
    ),
  ),
  button(
    icon(
      18,
      color.text,
      "M20 7h-9",
      "M14 17H5",
      "M17 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
      "M7 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
    ),
    "View",
  ),
)

const header = row(
  [
    checkbox(false),
    box(
      { alignItems: "center", gap: 8, color: color.text },
      "Customer",
      icon(18, color.text, "m5 12 7-7 7 7", "M12 19V5"),
    ),
    "Status",
    "Amount",
    "Date",
  ],
  {
    height: 50,
    borderTop: "none",
    fontSize: 18,
    fontWeight: 600,
    color: color.mutedText,
  },
)

const body = rows.map(([name, status, amount, date], i) =>
  row([checkbox(i === SELECTED_ROW), name, statusBadge(status), amount, date], {
    height: 56,
    fontSize: 20,
    background: i === SELECTED_ROW ? "rgba(38,38,38,0.6)" : "transparent",
  }),
)

const pagination = box(
  {
    alignItems: "center",
    justifyContent: "space-between",
    width: 680,
    fontSize: 18,
    color: color.mutedText,
  },
  `1 of ${rows.length * 4} row(s) selected.`,
  box(
    { alignItems: "center", gap: 10 },
    box({ marginRight: 8, color: color.text }, "Page 1 of 4"),
    button(icon(18, color.mutedText, "m15 18-6-6 6-6")),
    button(icon(18, color.text, "m9 18 6-6-6-6")),
  ),
)

/** Positioned so it bleeds off the right and bottom edges of a 1200×630 card. */
export const miniTable = box(
  {
    position: "absolute",
    left: 588,
    top: 84,
    width: 740,
    height: 600,
    flexDirection: "column",
    gap: 18,
    padding: 24,
    background: color.card,
    border: `1px solid ${color.border}`,
    borderRadius: 18,
    boxShadow: "0 40px 100px rgba(0,0,0,0.7)",
    color: color.text,
    overflow: "hidden",
  },
  toolbar,
  box(
    {
      flexDirection: "column",
      border: `1px solid ${color.border}`,
      borderRadius: 10,
      overflow: "hidden",
    },
    header,
    ...body,
  ),
  pagination,
)
