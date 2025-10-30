import fs from 'fs';
import path from 'path';

interface Doc {
  slug: string;
  title: string;
  metadata: {
    readingTime: number;
    wordCount: number;
  };
  content: string;
  excerpt: string;
  slugAsParams: string;
}

function generateStaticRoutes() {
  const docsPath = path.join('.velite', 'docs.json');
  const docs: Doc[] = JSON.parse(fs.readFileSync(docsPath, 'utf-8'));

  const routeEntries = docs.map(doc => {
    const routePath = `/${doc.slug}`;
    return `  '${routePath}'`;
  });

  const outputFile = path.join('src', 'velite-route.gen.ts');
  const outputContent = `export const veliteRoutes = [
${routeEntries.join(',\n')}
] as const;

export function veliteRoute(slug: VeliteRoute) {
  return slug
}

export type VeliteRoute = typeof veliteRoutes[number];
`;

  fs.writeFileSync(outputFile, outputContent, 'utf-8');
  console.log(`[ROUTES] Generated ${routeEntries.length} static routes`);
}

generateStaticRoutes();
