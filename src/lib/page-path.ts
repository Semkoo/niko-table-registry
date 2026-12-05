/**
 * The canonical path of a page: no trailing slash (the home page stays "/").
 * Pages build to flat files (build.format "preserve"), so at build time
 * `Astro.url.pathname` is "/examples/basic-table.html" or "/index.html".
 */
export function pagePath(pathname: string) {
  return pathname.replace(/(\/index)?\.html$/, "").replace(/\/+$/, "") || "/"
}
