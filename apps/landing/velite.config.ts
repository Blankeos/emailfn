import path from "node:path"
import rehypeShiki from "@shikijs/rehype"
import rehypeAutolinkHeadings from "rehype-autolink-headings"
import rehypeKatex from "rehype-katex"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import remarkGithubBlockquoteAlert from "remark-github-blockquote-alert"
import remarkMath from "remark-math"
import { codeToHtml } from "shiki"
import { defineConfig, s } from "velite"
import { codeTheme } from "./src/utils/code-theme"

/** Shiki has no Blood grammar. Rust's is close enough: same comments, strings, types and keywords. */
const highlightAs = (lang: string) => (lang === "blood" ? "rust" : lang)

type MarkdownNode = { type: string; lang?: string | null; children?: MarkdownNode[] }

function remarkHighlightAs() {
  return function visit(node: MarkdownNode) {
    if (node.type === "code" && node.lang) node.lang = highlightAs(node.lang)
    node.children?.forEach(visit)
  }
}

export default defineConfig({
  root: "content",
  output: {
    data: ".velite",
    assets: "public/static",
    base: "/static/",
    name: "[name]-[hash:6].[ext]",
    clean: true,
  },
  collections: {
    docs: {
      name: "Docs",
      pattern: "**/docs/**/*.{md,mdx}",
      schema: s
        .object({
          slug: s.path(),
          title: s.string().optional(),
          description: s.string().optional(),
          date: s.string().optional(),
          categories: s.string().array().optional(),
          tags: s.string().array().optional(),
          metadata: s.metadata(),
          sourcePath: s.custom().transform((data, { meta }) => {
            if (typeof data === "string") return data
            const { path: filePath, config } = meta as {
              path: string
              config: { root?: string }
            }
            return path.relative(config.root ?? "content", filePath).replace(/\\/g, "/")
          }),
          content: s.mdx(),
          excerpt: s.excerpt({ length: Infinity }),
          rawMarkdown: s.raw(),
          rawText: s.custom().transform((_data, { meta }) => meta.plain as string),
        })
        .transform(async (data) => {
          return {
            ...data,
            title: data.title ?? deriveTitle(data.rawMarkdown, data.slug),
            slugAsParams: data.slug.split("/").slice(1).join("/"),
          }
        }),
    },
    // The first code block of each convention page, highlighted at build time for the landing page.
    // `_checks/smoke-language-adapters.ts` renders the same blocks, so they are known to work.
    languageExamples: {
      name: "LanguageExample",
      pattern: "docs/conventions/!(index).md",
      schema: s.object({ slug: s.path(), raw: s.raw() }).transform(async ({ slug, raw }) => {
        const [, lang, code] = raw.match(/```(\w+)\n([\s\S]*?)\n```/) ?? []
        if (!lang || !code) throw new Error(`${slug} needs a code block`)
        return {
          language: slug.replace(/^.*\//, ""),
          html: await codeToHtml(code, { lang: highlightAs(lang), theme: codeTheme }),
        }
      }),
    },
    // Titles only. The emails are the `.ts` files next to these, see `src/utils/email-templates.ts`.
    templates: {
      name: "Templates",
      pattern: "**/templates/**/*.mdx",
      schema: s
        .object({
          slug: s.path(),
          title: s.string().max(99),
          description: s.string(),
          categories: s.string().array().optional(),
        })
        .transform(async (data) => {
          return {
            ...data,
            slugAsParams: data.slug.split("/").slice(1).join("/"),
          }
        }),
    },
  },
  mdx: {
    // jsxImportSource: "solid-jsx", ( Not needed )
    remarkPlugins: [remarkGfm, remarkMath, remarkGithubBlockquoteAlert, remarkHighlightAs],
    rehypePlugins: [
      [rehypeShiki, { theme: codeTheme }],
      rehypeKatex,
      rehypeSlug,
      [
        rehypeAutolinkHeadings,
        {
          properties: {
            className: ["subheading-anchor"],
            ariaLabel: "Link to section",
          },
        },
      ],
    ],
  },
})

function deriveTitle(content: string, slug: string) {
  const lines = content.split("\n")
  const firstHeading = lines.find((line) => line.startsWith("# "))
  if (firstHeading) {
    return firstHeading.replace(/^#\s+/, "").trim()
  }
  const slugParts = slug.split("/")
  const fallback = slugParts[slugParts.length - 1] || "Untitled"
  return fallback
    .replace(/[-_]/g, " ")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}
