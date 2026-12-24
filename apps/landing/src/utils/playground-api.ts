import params from "virtual:template-params"
import type { ViewerApi } from "@emailfn/viewer/api"
import { applyDefaults } from "../../../../packages/emailfn/src/core/params"
import { emailTemplates, renderTemplate } from "./email-templates"

/** The viewer's data without a server: the site's templates, rendered in the page. */
export const playgroundApi: ViewerApi = {
  info: async () => ({
    adapter: "ts",
    extensions: [".ts"],
    canCreateTemplates: false,
    starters: [],
  }),
  templates: async () =>
    emailTemplates.map(({ slug }) => ({
      name: slug,
      type: "file",
      path: `/${slug}`,
      extension: ".ts",
    })),
  params: async (template) => params[template],
  render: async (template, props) =>
    renderTemplate(template, applyDefaults(params[template], props)),
}
