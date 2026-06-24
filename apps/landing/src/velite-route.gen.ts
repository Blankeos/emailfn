export const veliteRoutes = [
  '/docs/conventions/csharp',
  '/docs/conventions/dart',
  '/docs/conventions/go',
  '/docs/conventions',
  '/docs/conventions/java',
  '/docs/conventions/php',
  '/docs/conventions/python',
  '/docs/conventions/ruby',
  '/docs/conventions/rust',
  '/docs/conventions/typescript',
  '/docs/getting-started/quickstart',
  '/docs/overview/cli',
  '/docs/overview/introduction'
] as const;

export function veliteRoute(slug: VeliteRoute) {
  return slug
}

export type VeliteRoute = typeof veliteRoutes[number];
