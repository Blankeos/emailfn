export const veliteRoutes = [
  "/",
  "/conventions",
  "/conventions/csharp",
  "/conventions/dart",
  "/conventions/go",
  "/conventions/java",
  "/conventions/php",
  "/conventions/python",
  "/conventions/ruby",
  "/conventions/rust",
  "/conventions/typescript",
  "/getting-started/quickstart",
  "/overview/cli",
  "/overview/introduction",
  "/templates",
  "/templates/announcement",
  "/templates/magic-link",
  "/templates/password-changed",
  "/templates/receipt",
  "/templates/reset-password",
  "/templates/sign-in-code",
  "/templates/team-invite",
  "/templates/verify-email",
  "/templates/weekly-digest",
  "/templates/welcome"
] as const

export type VeliteRoute = typeof veliteRoutes[number]
