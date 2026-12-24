const GITHUB_REPO = "https://github.com/blankeos/emailfn"
const DEFAULT_BRANCH = "main"
const TEMPLATE_ROOT = "apps/landing/content/templates"

export function templateGithubBlobUrl(file: string): string {
  return `${GITHUB_REPO}/blob/${DEFAULT_BRANCH}/${TEMPLATE_ROOT}/${file}`
}

export function templateGithubRawUrl(file: string): string {
  return `https://raw.githubusercontent.com/blankeos/emailfn/${DEFAULT_BRANCH}/${TEMPLATE_ROOT}/${file}`
}
