import { createEffect, createSignal, For, on, Show } from "solid-js"
import { IconAdjustments, IconChevronRight, IconLoading, IconRotateCcw } from "../assets/icons"
import type { ParamsSchema } from "../types"
import { cn } from "../utils/cn"

interface VariableEditorProps {
  /** Canonical template key, e.g. `welcome` or `marketing/launch`. */
  templateName: string | null
  /** Bump to refetch the schema after a file reload while keeping edits to surviving fields. */
  refreshKey?: number
  onParamsChange: (params: Record<string, unknown>, templateName: string) => void
}

const MIN_HEIGHT = 140
const MAX_HEIGHT = 440
const HEIGHT_STORAGE_KEY = "emailfn:variables-height"
const OPEN_STORAGE_KEY = "emailfn:variables-open"

function initialValues(schema: ParamsSchema): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  for (const [key, def] of Object.entries(schema)) {
    values[key] =
      def.example ?? def.default ?? (def.type === "string" ? "" : def.type === "number" ? 0 : false)
  }
  return values
}

function readStoredHeight() {
  try {
    const raw = window.localStorage.getItem(HEIGHT_STORAGE_KEY)
    const value = raw ? Number(raw) : Number.NaN
    if (Number.isFinite(value)) return Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, value))
  } catch {
    // localStorage can be unavailable in private/locked-down contexts.
  }
  return 220
}

function readStoredOpen() {
  try {
    const raw = window.localStorage.getItem(OPEN_STORAGE_KEY)
    if (raw === "true") return true
    if (raw === "false") return false
  } catch {
    // localStorage can be unavailable in private/locked-down contexts.
  }
  return true
}

export function VariableEditor(props: VariableEditorProps) {
  const [isOpen, setIsOpen] = createSignal(readStoredOpen())
  const [panelHeight, setPanelHeight] = createSignal(readStoredHeight())
  const [schema, setSchema] = createSignal<ParamsSchema | null>(null)
  const [schemaError, setSchemaError] = createSignal<string | null>(null)
  const [isLoading, setIsLoading] = createSignal(false)
  const [paramValues, setParamValues] = createSignal<Record<string, unknown>>({})
  const [initialParams, setInitialParams] = createSignal<Record<string, unknown>>({})
  let schemaRequestId = 0
  let lastTemplateName: string | null = null

  createEffect(() => {
    const name = props.templateName
    // Track refreshKey so HMR/manual reloads pick up edited *Props types without leaving the page.
    void props.refreshKey
    const requestId = ++schemaRequestId
    const sameTemplate = name !== null && name === lastTemplateName
    lastTemplateName = name

    setSchemaError(null)

    if (!name) {
      setIsLoading(false)
      setSchema(null)
      setParamValues({})
      setInitialParams({})
      return
    }

    if (!sameTemplate) {
      setSchema(null)
      setParamValues({})
      setInitialParams({})
      setIsLoading(true)
    }

    fetch(`/api/params?template=${encodeURIComponent(name)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!res.ok) {
          throw new Error(data?.error || `Could not load variables (${res.status})`)
        }
        return data as ParamsSchema
      })
      .then((nextSchema) => {
        if (requestId !== schemaRequestId) return
        const init = initialValues(nextSchema ?? {})
        setSchema(nextSchema ?? {})
        setInitialParams(init)
        if (sameTemplate) {
          // Keep values the user already typed for fields that still exist; seed new fields.
          const current = paramValues()
          const merged: Record<string, unknown> = { ...init }
          for (const key of Object.keys(init)) {
            if (Object.hasOwn(current, key)) merged[key] = current[key]
          }
          setParamValues(merged)
          props.onParamsChange(merged, name)
        } else {
          setParamValues(init)
          props.onParamsChange(init, name)
        }
      })
      .catch((error) => {
        if (requestId !== schemaRequestId) return
        const message = error instanceof Error ? error.message : String(error)
        setSchema({})
        setSchemaError(message)
        setParamValues({})
        setInitialParams({})
        // Still let the preview render with template defaults so the error stays actionable.
        props.onParamsChange({}, name)
      })
      .finally(() => {
        if (requestId === schemaRequestId) setIsLoading(false)
      })
  })

  function updateParam(key: string, value: unknown) {
    const next = { ...paramValues(), [key]: value }
    setParamValues(next)
    if (props.templateName) props.onParamsChange(next, props.templateName)
  }

  function resetParams() {
    const next = { ...initialParams() }
    setParamValues(next)
    if (props.templateName) props.onParamsChange(next, props.templateName)
  }

  function saveHeight(value: number) {
    try {
      window.localStorage.setItem(HEIGHT_STORAGE_KEY, String(value))
    } catch {
      // ignore
    }
  }

  createEffect(() => {
    const open = isOpen()
    try {
      window.localStorage.setItem(OPEN_STORAGE_KEY, String(open))
    } catch {
      // ignore
    }
  })

  function startResize(e: PointerEvent) {
    e.preventDefault()
    const startY = e.clientY
    const startHeight = panelHeight()

    const onMove = (event: PointerEvent) => {
      const delta = startY - event.clientY
      const nextHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, startHeight + delta))
      setPanelHeight(nextHeight)
    }

    const onUp = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      saveHeight(panelHeight())
    }

    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
  }

  function handleResizeKeyDown(e: KeyboardEvent) {
    let next: number | null = null
    if (e.key === "ArrowUp") next = panelHeight() + 16
    else if (e.key === "ArrowDown") next = panelHeight() - 16
    else if (e.key === "Home") next = MIN_HEIGHT
    else if (e.key === "End") next = MAX_HEIGHT
    if (next === null) return

    e.preventDefault()
    const clamped = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, next))
    setPanelHeight(clamped)
    saveHeight(clamped)
  }

  const entries = () => Object.entries(schema() ?? {})
  const isDirty = () => JSON.stringify(paramValues()) !== JSON.stringify(initialParams())

  return (
    <div class="flex flex-col">
      <div class="flex h-11 shrink-0 select-none items-center justify-between border-border border-t bg-card px-3 md:h-10 md:px-4">
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="flex h-9 items-center gap-2 rounded-md px-1.5 font-medium text-foreground text-xs outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring md:h-7"
            aria-expanded={isOpen()}
            aria-controls="variables-panel"
            onClick={() => setIsOpen((open) => !open)}
          >
            <IconChevronRight
              class={cn(
                "size-3.5 text-muted-foreground transition-transform duration-150",
                isOpen() && "rotate-90"
              )}
            />
            <IconAdjustments class="size-3.5 text-muted-foreground" />
            <span>Variables</span>
          </button>
          <Show when={entries().length > 0}>
            <span class="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              {entries().length}
            </span>
          </Show>
        </div>

        <Show when={isOpen() && entries().length > 0}>
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-md px-2 font-medium text-[11px] text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 md:h-7"
            onClick={resetParams}
            disabled={!isDirty()}
            title="Reset variables to their examples and defaults"
          >
            <IconRotateCcw class="size-3.5" />
            Reset
          </button>
        </Show>
      </div>

      <Show when={isOpen()}>
        <hr
          aria-orientation="horizontal"
          aria-label="Resize variables panel"
          aria-controls="variables-panel"
          aria-valuemin={MIN_HEIGHT}
          aria-valuemax={MAX_HEIGHT}
          aria-valuenow={Math.round(panelHeight())}
          aria-valuetext={`${Math.round(panelHeight())} pixels`}
          tabIndex={0}
          class="group after:-translate-x-1/2 after:-translate-y-1/2 relative m-0 h-3 w-full shrink-0 cursor-row-resize touch-none border-0 border-border border-t bg-card outline-none after:absolute after:top-1/2 after:left-1/2 after:h-0.5 after:w-9 after:rounded-full after:bg-border hover:after:bg-muted-foreground/50 focus-visible:bg-accent focus-visible:after:bg-foreground md:h-2"
          onPointerDown={startResize}
          onKeyDown={handleResizeKeyDown}
        />

        <div
          id="variables-panel"
          class="max-h-[45vh] overflow-y-auto border-border border-t bg-background px-4 py-4 md:max-h-none"
          style={{ height: `${panelHeight()}px` }}
        >
          <Show when={isLoading()}>
            <div class="flex h-full items-center justify-center gap-2 text-muted-foreground text-xs">
              <IconLoading class="size-3.5 animate-spin" />
              Loading variables…
            </div>
          </Show>

          <Show when={!isLoading() && schemaError()}>
            <div class="flex h-full flex-col items-center justify-center gap-1.5 text-center">
              <p class="font-medium text-destructive text-xs">Could not load variables</p>
              <p class="max-w-md font-mono text-[11px] text-muted-foreground">{schemaError()}</p>
            </div>
          </Show>

          <Show when={!isLoading() && !schemaError() && entries().length === 0}>
            <div class="flex h-full flex-col items-center justify-center gap-2 text-center">
              <Show
                when={props.templateName}
                fallback={
                  <p class="text-muted-foreground text-xs">Select a template to edit variables</p>
                }
              >
                <p class="font-medium text-xs">No variables yet</p>
                <p class="max-w-sm text-muted-foreground text-xs leading-relaxed">
                  Add a{" "}
                  <code class="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                    *Props
                  </code>{" "}
                  type with{" "}
                  <code class="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                    @example
                  </code>{" "}
                  to get controls here.
                </p>
              </Show>
            </div>
          </Show>

          <Show when={!isLoading() && !schemaError() && entries().length > 0}>
            <div class="mx-auto max-w-full space-y-4 md:max-w-3xl">
              <For each={entries()}>
                {([key, def]) => (
                  <ParamInput
                    name={key}
                    def={def}
                    value={paramValues()[key]}
                    onChange={(value) => updateParam(key, value)}
                  />
                )}
              </For>
            </div>
          </Show>
        </div>
      </Show>
    </div>
  )
}

interface ParamInputProps {
  name: string
  def: {
    type: "string" | "number" | "boolean"
    default?: string | number | boolean
    example?: string | number | boolean
    description?: string
    optional?: boolean
  }
  value: unknown
  onChange: (value: unknown) => void
}

function ParamInput(props: ParamInputProps) {
  const id = () => `param-${props.name.replace(/[^a-zA-Z0-9_-]/g, "-")}`
  const placeholder = () => {
    const def = props.def
    if (def.example !== undefined) return `Example: ${String(def.example)}`
    if (def.default !== undefined) return `Default: ${String(def.default)}`
    return "Enter value…"
  }

  return (
    <div class="grid grid-cols-1 items-start gap-x-4 gap-y-2 border-border border-b pb-4 last:border-0 last:pb-0 min-[560px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div class="flex min-w-0 flex-wrap items-center gap-1.5 min-[560px]:pt-2">
        <label for={id()} class="min-w-0 truncate font-medium text-foreground text-xs">
          {props.name}
        </label>
        <span class="w-fit rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          {props.def.type}
        </span>
        <Show when={props.def.optional}>
          <span class="text-[10px] text-muted-foreground">optional</span>
        </Show>
      </div>

      <div class="min-w-0 space-y-1.5">
        <Show when={props.def.type === "boolean"}>
          <div class="flex items-center gap-2.5">
            <button
              id={id()}
              type="button"
              class={cn(
                "after:-inset-2.5 relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-md border outline-none transition-colors after:absolute after:content-[''] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                props.value
                  ? "border-foreground bg-foreground"
                  : "border-input bg-muted hover:bg-muted/80"
              )}
              onClick={() => props.onChange(!props.value)}
              role="switch"
              aria-checked={Boolean(props.value)}
            >
              <span
                class={cn(
                  "inline-block size-4 transform rounded-sm bg-background shadow-sm transition-transform",
                  props.value ? "translate-x-[22px]" : "translate-x-1"
                )}
              />
            </button>
            <span class="font-mono text-[11px] text-muted-foreground">
              {props.value ? "true" : "false"}
            </span>
          </div>
        </Show>

        <Show when={props.def.type === "number"}>
          <NumberInput
            id={id()}
            value={typeof props.value === "number" ? props.value : 0}
            onChange={props.onChange}
          />
        </Show>

        <Show when={props.def.type === "string"}>
          <input
            id={id()}
            type="text"
            value={typeof props.value === "string" ? props.value : ""}
            onInput={(e) => props.onChange(e.currentTarget.value)}
            placeholder={placeholder()}
            class="h-10 w-full rounded-md border border-input bg-card px-3 font-mono text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring sm:h-9"
          />
        </Show>

        <Show when={props.def.description}>
          <p class="text-[11px] text-muted-foreground leading-relaxed">{props.def.description}</p>
        </Show>
      </div>
    </div>
  )
}

function NumberInput(props: { id: string; value: number; onChange: (value: unknown) => void }) {
  // Keep a text draft so intermediate states like "-", "1." or an empty field can be typed.
  const [draft, setDraft] = createSignal(String(props.value))

  createEffect(
    on(
      () => props.value,
      (value) => {
        const numeric = typeof value === "number" && Number.isFinite(value) ? value : 0
        if (draft().trim() === "" || Number(draft()) !== numeric) setDraft(String(numeric))
      }
    )
  )

  function commit() {
    const raw = draft().trim()
    const next = raw === "" ? 0 : Number(raw)
    if (raw === "" || !Number.isFinite(next)) {
      setDraft(String(props.value))
      return
    }
    setDraft(String(next))
    if (next !== props.value) props.onChange(next)
  }

  return (
    <input
      id={props.id}
      type="number"
      value={draft()}
      onInput={(e) => {
        const raw = e.currentTarget.value
        setDraft(raw)
        if (raw.trim() === "") return
        const next = Number(raw)
        if (Number.isFinite(next) && next !== props.value) props.onChange(next)
      }}
      onBlur={commit}
      class="h-10 w-full max-w-[9rem] rounded-md border border-input bg-card px-2.5 text-right font-mono text-xs tabular-nums outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring sm:h-9"
    />
  )
}
