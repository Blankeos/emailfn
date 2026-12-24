import { Show } from "solid-js"
import { useDocsContext } from "@/gittydocs/contexts/docs.context"

interface DocsFooterProps {
  sourcePath?: string
}

export function DocsFooter(props: DocsFooterProps) {
  const docs = useDocsContext()

  const editUrl = () => {
    if (!props.sourcePath) return null
    const repo = docs.config?.site?.repo
    if (!repo) return null
    const { owner, name } = repo
    const ref = repo.ref || "main"
    const docsPath = repo.docsPath || "docs"
    const normalizedSource = normalizeSourcePath(props.sourcePath, docsPath)
    return `https://github.com/${owner}/${name}/edit/${ref}/${docsPath}/${normalizedSource}`
  }

  const githubUrl = () => {
    if (docs.config?.links?.github) return docs.config.links.github
    const repo = docs.config?.site?.repo
    if (repo) {
      return `https://github.com/${repo.owner}/${repo.name}`
    }
    return null
  }

  const issuesUrl = () => {
    if (docs.config?.links?.issues) return docs.config.links.issues
    const repo = docs.config?.site?.repo
    if (repo) {
      return `https://github.com/${repo.owner}/${repo.name}/issues`
    }
    return null
  }

  const discordUrl = () => {
    return docs.config?.links?.discord || null
  }

  return (
    <footer class="mt-16 pt-4">
      <div>
        <div class="flex flex-wrap gap-x-6 gap-y-3">
          <Show when={githubUrl()}>
            {(url) => (
              <a
                href={url()}
                target="_blank"
                rel="noopener noreferrer"
                class="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
              >
                GitHub
              </a>
            )}
          </Show>
          <Show when={editUrl()}>
            {(url) => (
              <a
                href={url()}
                target="_blank"
                rel="noopener noreferrer"
                class="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
              >
                Edit this page
              </a>
            )}
          </Show>

          <Show when={issuesUrl()}>
            {(url) => (
              <a
                href={url()}
                target="_blank"
                rel="noopener noreferrer"
                class="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
              >
                Report a bug
              </a>
            )}
          </Show>

          <Show when={discordUrl()}>
            {(url) => (
              <a
                href={url()}
                target="_blank"
                rel="noopener noreferrer"
                class="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
              >
                Discord
              </a>
            )}
          </Show>
        </div>
      </div>
    </footer>
  )
}

function normalizeSourcePath(sourcePath: string, docsPath: string) {
  const normalizedDocsPath = docsPath.replace(/\\/g, "/").replace(/^\//, "").replace(/\/$/, "")
  const normalizedSource = sourcePath.replace(/\\/g, "/").replace(/^\//, "")
  const withPrefix = `${normalizedDocsPath}/`
  if (normalizedSource.startsWith(withPrefix)) {
    return normalizedSource.slice(withPrefix.length)
  }
  // Velite reports source paths relative to the content root (e.g. `docs/conventions/typescript.md`).
  if (normalizedDocsPath.endsWith("/docs") && normalizedSource.startsWith("docs/")) {
    return normalizedSource.slice("docs/".length)
  }
  return normalizedSource
}
