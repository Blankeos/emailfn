import { existsSync, statSync } from "node:fs"
import { relative, resolve } from "node:path"
import type { EmailAdapter } from "../types"
import { isInsideDir } from "./fileTree"
import { initialParamValues, listTemplateKeys, resolveTemplate } from "./runner"

export type RenderedTemplate = {
  template: string
  /** What the template was called with: the preview values, then the ones passed in. */
  props: Record<string, unknown>
  /** Names passed in that the template does not declare. */
  unknownProps: string[]
  subject?: string
  text?: string
  html: string
  errors?: { subject?: unknown; text?: unknown }
}

/** People paste paths too: `src/emails/welcome.ts` is the template `welcome.ts`. */
function templateFromPath(dir: string, input: string) {
  const path = resolve(input)
  return isInsideDir(dir, path) && existsSync(path) && statSync(path).isFile()
    ? relative(dir, path)
    : input
}

/** Render one template with the same values as the preview, changed by `props`. */
export async function renderTemplate(
  dir: string,
  adapter: EmailAdapter,
  input: string,
  props: Record<string, unknown> = {}
): Promise<RenderedTemplate> {
  const resolved = resolveTemplate(dir, adapter, templateFromPath(dir, input))
  if (!resolved) {
    const keys = listTemplateKeys(dir, adapter)
    throw new Error(
      `Template "${input}" not found in ${dir}.\n${
        keys.length > 0
          ? `Templates: ${keys.join(", ")}`
          : `There are no ${adapter.name} templates there yet.`
      }`
    )
  }

  const schema = (await adapter.extractParams?.(resolved.path)) ?? {}
  const values = { ...initialParamValues(schema), ...props }
  const result = await adapter.render(dir, resolved.key, values)
  const extension = adapter.extensions.find((item) => resolved.path.endsWith(item)) ?? ""

  return {
    template: relative(dir, resolved.path).slice(0, -extension.length).replaceAll("\\", "/"),
    props: values,
    unknownProps: Object.keys(props).filter((name) => !(name in schema)),
    subject: result.subject,
    text: result.text,
    html: result.html,
    errors: result.errors,
  }
}
