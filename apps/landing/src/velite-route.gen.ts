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
  "/templates/email-footer_standard",
  "/templates/email-verification_standard",
  "/templates/forgot-password_standard",
  "/templates/magic-link_standard",
  "/templates/otp_standard",
  "/templates/welcome_standard"
] as const

export type VeliteRoute = typeof veliteRoutes[number]
