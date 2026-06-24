import rehypeShiki from "@shikijs/rehype"
import rehypeAutolinkHeadings from "rehype-autolink-headings"
import rehypeKatex from "rehype-katex"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import remarkMath from "remark-math"
import { defineConfig, s } from "velite"

// `s` is extended from Zod with some custom schemas,
// you can also import re-exported `z` from `velite` if you don't need these extension schemas.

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
          title: s.string().max(99),
          /** Helps with search. */
          tags: s.string().array().optional(),
          /** Group */
          group: s.string().optional(),
          /** Metadata gives you the optionality to pass stuff like: Reading time, word count, etc. here.*/
          metadata: s.metadata(),
          content: s.mdx(),
          /** Extracts the text content from markdown (can be used for search or meta descriptions). */
          excerpt: s.excerpt({ length: Infinity }),
          /** Let's see if this gets markdown */
          rawMarkdown: s.raw(),
          /** Text only */
          rawText: s.custom().transform((data, { meta }) => meta.plain as string),
        })
        // more additional fields (computed fields)
        .transform(async (data) => {
          // const { compile } = await import("@mdx-js/mdx");
          // const code = String(await compile(data.content, {
          //   outputFormat: "function-body",
          //   development: false,
          //   jsx: true,
          //   jsxImportSource: "solid-js/h"
          // }));

          return {
            ...data,
            /** This is a slug that doesn't include the root path essentially (/docs) */
            slugAsParams: data.slug.split("/").slice(1).join("/"),
            /** The compiled MDX code ready to be evaluated as JSX */
            // jsxCode: code,
          }
        }),
    },
    templates: {
      name: "Templates",
      pattern: "**/templates/**/*.mdx",
      schema: s
        .object({
          slug: s.path(),
          title: s.string().max(99),
          categories: s.string().array().optional(),
          metadata: s.metadata(),
          content: s.mdx(),
          excerpt: s.excerpt({ length: Infinity }),
          rawMarkdown: s.raw(),
          rawText: s.custom().transform((data, { meta }) => meta.plain as string),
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
    // jsxImportSource: "solid-js/h",
    remarkPlugins: [
      remarkGfm, // Adds GitHub-flavored markdown support (e.g. Callouts, github emoji syntax, etc.)
      remarkMath, // Adds math
    ],
    rehypePlugins: [
      [
        rehypeShiki, // Adds syntax-highlighting for code blocks.
        { theme: "one-dark-pro" },
      ],
      rehypeKatex, // Renders LaTeX math expressions using KaTeX.
      rehypeSlug, // Adds id to headings. So it can route with # (hash).
      [
        rehypeAutolinkHeadings, // Adds href to hash, so headings are like links.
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
