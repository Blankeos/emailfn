export const veliteRoutes = [
  '/docs/getting-started/quickstart',
  '/docs/overview/cli',
  '/docs/overview/introduction'
] as const;

export function veliteRoute(slug: VeliteRoute) {
  return slug
}

export type VeliteRoute = typeof veliteRoutes[number];
