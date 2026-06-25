import { TEMPLATE_PREVIEW_SITE_URL } from "@/utils/template-github"

const CODE_FENCE =
  /```(?:tsx|ts|typescript)\s*\n([\s\S]*?)```/i

export function extractTemplateCodeBlock(rawMarkdown: string): string | null {
  const match = rawMarkdown.match(CODE_FENCE)
  if (match?.[1]) return match[1].trim()

  const open = rawMarkdown.match(/```(?:tsx|ts|typescript)\s*\n/i)
  if (!open || open.index === undefined) return null
  const start = open.index + open[0].length
  return rawMarkdown.slice(start).trim()
}

/** Sample props for iframe preview when we cannot execute TSX. */
const PREVIEW_DEFAULTS: Record<string, string> = {
  name: "Alex Chen",
  userName: "Alex Chen",
  companyName: "Northline",
  actionUrl: TEMPLATE_PREVIEW_SITE_URL,
  otpCode: "847291",
  expiryMinutes: "10",
  purpose: "sign in",
  resetUrl: `${TEMPLATE_PREVIEW_SITE_URL}/reset`,
  verifyUrl: `${TEMPLATE_PREVIEW_SITE_URL}/verify`,
  magicLinkUrl: `${TEMPLATE_PREVIEW_SITE_URL}/auth/magic`,
  verificationUrl: `${TEMPLATE_PREVIEW_SITE_URL}/verify`,
  verificationCode: "847291",
  websiteUrl: TEMPLATE_PREVIEW_SITE_URL,
  code: "847291",
  token: "preview-token",
  email: "alex@northline.dev",
  supportEmail: "support@northline.dev",
  year: String(new Date().getFullYear()),
}

export function extractTemplatePreviewHtml(rawMarkdown: string): string | null {
  const code = extractTemplateCodeBlock(rawMarkdown)
  if (!code) return null

  const templateLiteral = extractReturnedTemplateLiteral(code)
  if (!templateLiteral) return null

  return interpolatePreviewHtml(templateLiteral)
}

function extractReturnedTemplateLiteral(code: string): string | null {
  const returnIdx = code.search(/\breturn\s*\(/)
  if (returnIdx === -1) return null

  const afterReturn = code.slice(returnIdx)
  const backtickStart = afterReturn.indexOf("`")
  if (backtickStart === -1) return null

  let i = backtickStart + 1
  let result = ""
  while (i < afterReturn.length) {
    const ch = afterReturn[i]
    if (ch === "\\") {
      const next = afterReturn[i + 1]
      if (next === "`") {
        result += "`"
        i += 2
        continue
      }
      if (next === "$") {
        result += "$"
        i += 2
        continue
      }
      if (next === "n") {
        result += "\n"
        i += 2
        continue
      }
      if (next === "t") {
        result += "\t"
        i += 2
        continue
      }
      result += ch
      i += 1
      continue
    }
    if (ch === "`") {
      return result
    }
    result += ch
    i += 1
  }
  return null
}

function interpolatePreviewHtml(template: string): string {
  return template.replace(/\$\{([^}]+)\}/g, (_, expr: string) => {
    const trimmed = expr.trim()

    const stringMatch = trimmed.match(/^["']([^"']*)["']$/)
    if (stringMatch) return stringMatch[1]

    const defaultMatch = trimmed.match(/=\s*["']([^"']*)["']\s*$/)
    if (defaultMatch) return defaultMatch[1]

    const identMatch = trimmed.match(/^([a-zA-Z_][\w]*)$/)
    if (identMatch && PREVIEW_DEFAULTS[identMatch[1]] !== undefined) {
      return PREVIEW_DEFAULTS[identMatch[1]]
    }

    const destructMatch = trimmed.match(
      /\{\s*([^}=]+?)(?:\s*=\s*["']([^"']*)["'])?\s*\}/
    )
    if (destructMatch) {
      const key = destructMatch[1].trim().split(/[,\s]/)[0]
      if (destructMatch[2] !== undefined) return destructMatch[2]
      if (key && PREVIEW_DEFAULTS[key] !== undefined) return PREVIEW_DEFAULTS[key]
    }

    const memberMatch = trimmed.match(/(\w+)\.charAt\(\d+\)/)
    if (memberMatch) {
      const base = PREVIEW_DEFAULTS[memberMatch[1]] ?? "N"
      return base.charAt(0)
    }

    const envMatch = trimmed.match(/process\.env\.(\w+)/)
    if (envMatch) return TEMPLATE_PREVIEW_SITE_URL

    if (trimmed.includes("getFullYear")) return PREVIEW_DEFAULTS.year

    if (trimmed.includes("||")) {
      const parts = trimmed.split("||").map((p) => p.trim())
      for (const part of parts) {
        const d = part.match(/^["']([^"']*)["']$/)
        if (d) return d[1]
        const id = part.match(/^([a-zA-Z_][\w]*)$/)
        if (id && PREVIEW_DEFAULTS[id[1]] !== undefined) return PREVIEW_DEFAULTS[id[1]]
      }
    }

    return ""
  })
}

export function templateExcerpt(template: {
  excerpt?: string
  rawText?: string
  title: string
}): string {
  const fromExcerpt = template.excerpt?.replace(/\s+/g, " ").trim()
  if (fromExcerpt) return fromExcerpt.slice(0, 160)
  const fromText = template.rawText?.replace(/\s+/g, " ").trim()
  if (fromText) return fromText.slice(0, 160)
  return `Production-ready ${template.title} template for transactional email.`
}

export const SUPPORTED_LANGUAGES = [
  { id: "typescript", label: "TypeScript", available: true },
  { id: "python", label: "Python", available: false },
  { id: "go", label: "Go", available: false },
  { id: "rust", label: "Rust", available: false },
  { id: "java", label: "Java", available: false },
  { id: "csharp", label: "C#", available: false },
  { id: "php", label: "PHP", available: false },
  { id: "ruby", label: "Ruby", available: false },
  { id: "dart", label: "Dart", available: false },
] as const