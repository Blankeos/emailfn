import type { FlowProps } from "solid-js"
import { Show } from "solid-js"

import "@/styles/app.css"
import "@/styles/bprogress.css"
import "@/gittydocs/styles/prose.css"

import { Toaster } from "solid-sonner"
import { useMetadata } from "vike-metadata-solid"
import { usePageContext } from "vike-solid/usePageContext"
import { SiteNav } from "@/components/site-nav"
import { ThemeContextProvider, themeInitScript, useThemeContext } from "@/contexts/theme.context"
import { DocsProvider } from "@/gittydocs/components/docs/docs-provider"
import { gittydocsConfig } from "@/gittydocs/lib/docs/config.gen"
import { themeCssHref } from "@/gittydocs/lib/themes/theme-source.gen"
import { withBasePath, stripBasePath } from "@/utils/base-path"

const faviconHref = resolveAssetHref(gittydocsConfig?.site?.favicon)
const socialBannerHref = resolveAssetHref(gittydocsConfig?.site?.socialBanner)

useMetadata.setGlobalDefaults({
  title: "emailfn",
  description: "A CLI tool for developing, previewing, and sharing pure HTML email templates.",
  openGraph: socialBannerHref ? { images: socialBannerHref } : undefined,
  twitter: socialBannerHref
    ? {
        card: "summary_large_image",
        images: socialBannerHref,
      }
    : undefined,
  viewport: {
    width: "device-width",
    initialScale: 1,
  },
  otherJSX: () => (
    <>
      <script innerHTML={themeInitScript} />
      <script src="https://tweakcn.com/live-preview.min.js"></script>
      {faviconHref ? <link rel="icon" href={faviconHref} /> : null}
      {themeCssHref ? <link rel="stylesheet" href={withBasePath(themeCssHref)} /> : null}
    </>
  ),
})

function isDocsRoute(pathname: string) {
  if (pathname === "/") return false
  const docPrefixes = ["/overview", "/getting-started", "/conventions", "/docs"]
  return docPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

export default function RootLayout(props: FlowProps) {
  const pageContext = usePageContext()
  const pathname = () => stripBasePath(pageContext.urlPathname || "/")
  const showMarketingNav = () => !isDocsRoute(pathname())

  return (
    <ThemeContextProvider>
      <DocsProvider>
        <Show when={showMarketingNav()}>
          <SiteNav />
        </Show>
        {props.children}
        <_Toaster />
      </DocsProvider>
    </ThemeContextProvider>
  )
}

function _Toaster() {
  const { inferredTheme } = useThemeContext()
  return <Toaster theme={inferredTheme()} richColors />
}

function resolveAssetHref(asset?: string | null) {
  if (!asset) return null
  if (/^(https?:)?\/\//i.test(asset) || asset.startsWith("data:")) return asset
  return withBasePath(asset)
}