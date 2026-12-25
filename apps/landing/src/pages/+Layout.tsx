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
import { stripBasePath, withBasePath } from "@/utils/base-path"
import { SITE_URL } from "@/utils/site-url"

const faviconHref = resolveAssetHref(gittydocsConfig?.site?.favicon)
const socialBanner = resolveAssetHref(gittydocsConfig?.site?.socialBanner)
const socialBannerHref = socialBanner ? new URL(socialBanner, SITE_URL).href : null

useMetadata.setGlobalDefaults({
  title: "emailfn",
  description: "Storybook for your email templates. Just JavaScript, no special framework.",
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
      <CanonicalLink />
      <script innerHTML={themeInitScript} />
      {faviconHref ? <link rel="icon" href={faviconHref} /> : null}
      {themeCssHref ? <link rel="stylesheet" href={withBasePath(themeCssHref)} /> : null}
    </>
  ),
})

function CanonicalLink() {
  const pageContext = usePageContext()
  return <link rel="canonical" href={new URL(pageContext.urlPathname || "/", SITE_URL).href} />
}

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
  return <Toaster theme={inferredTheme()} position="bottom-center" />
}

function resolveAssetHref(asset?: string | null) {
  if (!asset) return null
  if (/^(https?:)?\/\//i.test(asset) || asset.startsWith("data:")) return asset
  return withBasePath(asset)
}
