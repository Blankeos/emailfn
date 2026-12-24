import { Mark } from "@emailfn/viewer/components/mark"
import { withBasePath } from "@/utils/base-path"
import { GITHUB_URL } from "./site-nav"

export function SiteFooter() {
  const linkClass =
    "rounded outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
  return (
    <footer class="mx-auto flex max-w-[78rem] flex-wrap items-center gap-x-6 gap-y-3 px-4 pt-8 pb-12 text-[13px] text-muted-foreground md:px-6">
      <span class="mr-auto flex items-center gap-2 text-foreground">
        <Mark class="size-4" />
        emailfn
      </span>
      <a class={linkClass} href={withBasePath("/overview/introduction")}>
        Docs
      </a>
      <a class={linkClass} href={withBasePath("/templates")}>
        Templates
      </a>
      <a class={linkClass} href={GITHUB_URL}>
        GitHub
      </a>
    </footer>
  )
}
