/**
 * Whether a list shows this text for this search. Case and accents do not
 * matter: "the" finds "Théo".
 */
export const matchesSearch = (text: string, search: string) =>
  plain(text).includes(plain(search.trim()))

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
