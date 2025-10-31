export const veliteRoutes = [
  '/docs/overview/cli',
  '/docs/overview/introduction',
  '/docs/getting-started/quickstart'
] as const;

export function veliteRoute(slug: VeliteRoute) {
  return slug
}

export type VeliteRoute = typeof veliteRoutes[number];
