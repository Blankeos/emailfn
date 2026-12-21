import { isRecord } from "./http"

export type SendTestInput = {
  template: string
  to: string
  subject?: string
  params: Record<string, unknown>
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const DEFAULT_SEND_TEST_RECIPIENT = "preview@example.com"

export function isValidEmail(value: string) {
  return EMAIL_PATTERN.test(value)
}

/** Validate and normalize a POST /api/send-test body before any mail service is contacted. */
export function parseSendTestInput(body: Record<string, unknown>): ParseResult<SendTestInput> {
  if (typeof body.template !== "string" || body.template.trim() === "") {
    return { ok: false, error: "Missing template" }
  }

  if (body.to !== undefined && typeof body.to !== "string") {
    return { ok: false, error: "Recipient email must be a string" }
  }
  const to =
    typeof body.to === "string"
      ? body.to.trim() || DEFAULT_SEND_TEST_RECIPIENT
      : DEFAULT_SEND_TEST_RECIPIENT
  if (!isValidEmail(to)) {
    return { ok: false, error: "Enter a valid recipient email" }
  }

  if (body.subject !== undefined && typeof body.subject !== "string") {
    return { ok: false, error: "Subject must be a string" }
  }
  const subject = typeof body.subject === "string" ? body.subject.trim() || undefined : undefined

  if (body.params !== undefined && !isRecord(body.params)) {
    return { ok: false, error: "params must be an object" }
  }
  const params = isRecord(body.params) ? body.params : {}

  return {
    ok: true,
    value: { template: body.template.trim(), to, subject, params },
  }
}

export type CreateTemplateInput = {
  name: string
  starter: string
}

/** Validate and normalize a POST /api/create body. */
export function parseCreateInput(body: Record<string, unknown>): ParseResult<CreateTemplateInput> {
  if (typeof body.name !== "string") {
    return { ok: false, error: "Missing template name" }
  }

  if (body.starter !== undefined && typeof body.starter !== "string") {
    return { ok: false, error: "Starter must be a string" }
  }

  return {
    ok: true,
    value: {
      name: body.name,
      starter: typeof body.starter === "string" ? body.starter : "welcome",
    },
  }
}
