import { expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { join } from "node:path"
import { tsAdapter } from "../src/adapters/ts"
import { checkTemplates } from "../src/core/check"

const dir = join(import.meta.dir, "../../../apps/landing/content/templates")

test("the templates on the landing site render from their examples", async () => {
  const report = await checkTemplates(dir, tsAdapter)
  expect(report.templates.filter((template) => !template.ok)).toEqual([])

  const pages = readdirSync(dir).filter((file) => file.endsWith(".mdx"))
  expect(report.templates.map(({ template }) => template).sort()).toEqual(
    pages.map((file) => file.slice(0, -".mdx".length)).sort()
  )
})

test("site templates escape what people type", async () => {
  const { html } = await tsAdapter.render(dir, "welcome", {
    firstName: `<b>"A&B"</b>`,
    link: `https://a.test/?x=1&y="2"`,
  })
  expect(html).toContain("&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;")
  expect(html).toContain(`href="https://a.test/?x=1&amp;y=&quot;2&quot;"`)
})
