export type Player = {
  id: string
  name: string
  team: string
  status: "Active" | "Injured"
}

export const players: Player[] = [
  { id: "1", name: "Alex Morgan", team: "Thunder", status: "Active" },
  { id: "2", name: "Jordan Lee", team: "Phoenix", status: "Injured" },
  { id: "3", name: "Sam Rivera", team: "Dragons", status: "Active" },
  { id: "4", name: "Casey Kim", team: "Wolves", status: "Active" },
]
