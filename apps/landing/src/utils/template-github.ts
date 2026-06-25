const GITHUB_REPO = "https://github.com/blankeos/emailfn"
const DEFAULT_BRANCH = "main"
const TEMPLATE_ROOT = "apps/landing/content/templates"

export function templateGithubBlobUrl(slug: string): string {
  return `${GITHUB_REPO}/blob/${DEFAULT_BRANCH}/${TEMPLATE_ROOT}/${slug}.mdx`
}

export function templateGithubRawUrl(slug: string): string {
  return `https://raw.githubusercontent.com/blankeos/emailfn/${DEFAULT_BRANCH}/${TEMPLATE_ROOT}/${slug}.mdx`
}

export const TEMPLATE_PREVIEW_SITE_URL = "https://github.com/blankeos/emailfn"