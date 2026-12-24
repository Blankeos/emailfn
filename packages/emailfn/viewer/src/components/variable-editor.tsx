import { createEffect, createSignal, For, Index, type JSX, on, Show, untrack } from "solid-js"
import type { ViewerApi } from "../api"
import { IconChevronRight, IconLoading, IconPlus, IconX } from "../assets/icons"
import type { ListItemDef, ParamDef, ParamsSchema } from "../types"
import { cn } from "../utils/cn"
import { Button, IconButton } from "./button"
import { FIELD_CLASS, LABEL_CLASS } from "./field"

interface VariableEditorProps {
  /** Canonical template key, e.g. `welcome` or `marketing/launch`. */
  templateName: string | null
  /** Adapter name, used to explain how variables are declared. */
  adapter?: string
  /** Of the open template, e.g. `.ts`. */
  extension?: string
  /** Bump to refetch the schema after a file reload while keeping edits to surviving fields. */
  refreshKey?: number
  onParamsChange: (params: Record<string, unknown>, templateName: string) => void
  loadSchema: ViewerApi["params"]
  /** Beside the preview on wide screens, below it on narrow ones. */
  isWide: boolean
  isOpen: boolean
  onOpenChange: (open: boolean) => void
}

const SIZES = {
  side: { min: 260, max: 560, initial: 304, storageKey: "emailfn:variables-width" },
  bottom: { min: 140, max: 440, initial: 230, storageKey: "emailfn:variables-height" },
}
const EMPTY_VALUES = { string: "", number: 0, boolean: false }

/** Keep in sync with `initialParamValues` in the CLI, which `emailfn check` uses. */
function initialValues(schema: ParamsSchema): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  for (const [key, def] of Object.entries(schema)) {
    const seed = def.example ?? def.default
    if (seed !== undefined) values[key] = seed
    else if (!def.optional) values[key] = emptyValue(def)
  }
  return values
}

function emptyValue(def: ParamDef) {
  if (def.type === "list") return def.item ? [initialItem(def.item)] : []
  return def.options?.[0] ?? EMPTY_VALUES[def.type]
}

function initialItem(item: ListItemDef) {
  if (item.type === "object") return initialValues(item.fields)
  return item.options?.[0] ?? EMPTY_VALUES[item.type]
}

/** Unset values are left out so the template's own fallback applies. */
function withValue(values: Record<string, unknown>, key: string, value: unknown) {
  const next = { ...values, [key]: value }
  if (value === undefined) delete next[key]
  return next
}

function isSame(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b)
}

function readStored(key: string) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    // localStorage can be unavailable in private/locked-down contexts.
    return null
  }
}

function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // ignore
  }
}

function clamp(value: number, { min, max }: { min: number; max: number }) {
  return Math.min(max, Math.max(min, value))
}

function readStoredSize(placement: keyof typeof SIZES) {
  const config = SIZES[placement]
  const value = Number(readStored(config.storageKey) ?? Number.NaN)
  return Number.isFinite(value) ? clamp(value, config) : config.initial
}

export function VariableEditor(props: VariableEditorProps) {
  const placement = () => (props.isWide ? "side" : "bottom")
  const [sizes, setSizes] = createSignal({
    side: readStoredSize("side"),
    bottom: readStoredSize("bottom"),
  })
  const size = () => sizes()[placement()]
  const [schema, setSchema] = createSignal<ParamsSchema | null>(null, { equals: isSame })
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
    const isReload = name !== null && name === lastTemplateName
    lastTemplateName = name

    if (!isReload) {
      setSchemaError(null)
      setSchema(null)
      setParamValues({})
      setInitialParams({})
      setIsLoading(name !== null)
    }
    if (name) void loadSchema(name, requestId, isReload)
  })

  async function loadSchema(name: string, requestId: number, isReload: boolean) {
    try {
      const nextSchema = await props.loadSchema(name)
      if (requestId !== schemaRequestId) return
      const seeds = initialValues(nextSchema)
      const current = paramValues()
      const previousSeeds = initialParams()
      const next = { ...seeds }
      if (isReload) {
        // Keep what the user typed. Untouched fields follow the file, so an edited `@example` shows.
        for (const key of Object.keys(nextSchema)) {
          if (!isSame(current[key], previousSeeds[key])) next[key] = current[key]
        }
      }
      const hadError = schemaError() !== null
      setSchemaError(null)
      setSchema(nextSchema)
      setInitialParams(seeds)
      setParamValues(next)
      // The preview already re-renders on reload; only ask again when the values changed.
      if (!isReload || hadError || !isSame(current, next)) props.onParamsChange(next, name)
    } catch (error) {
      if (requestId !== schemaRequestId) return
      setSchemaError(error instanceof Error ? error.message : String(error))
      // Still let the preview render with template defaults so the error stays actionable.
      if (!isReload) props.onParamsChange({}, name)
    } finally {
      if (requestId === schemaRequestId) setIsLoading(false)
    }
  }

  function applyValues(next: Record<string, unknown>) {
    setParamValues(next)
    if (props.templateName) props.onParamsChange(next, props.templateName)
  }

  function updateParam(key: string, value: unknown) {
    applyValues(withValue(paramValues(), key, value))
  }

  function resize(value: number, save: boolean) {
    const key = placement()
    const next = clamp(value, SIZES[key])
    setSizes((current) => ({ ...current, [key]: next }))
    if (save) writeStored(SIZES[key].storageKey, String(next))
  }

  function startResize(e: PointerEvent & { currentTarget: HTMLElement }) {
    e.preventDefault()
    const handle = e.currentTarget
    const start = props.isWide ? e.clientX : e.clientY
    const startSize = size()
    // Capture keeps the drag alive while the pointer is over the preview iframe.
    handle.setPointerCapture(e.pointerId)

    const onMove = (event: PointerEvent) => {
      resize(startSize + start - (props.isWide ? event.clientX : event.clientY), false)
    }
    const onEnd = () => {
      handle.removeEventListener("pointermove", onMove)
      handle.removeEventListener("pointerup", onEnd)
      handle.removeEventListener("pointercancel", onEnd)
      resize(size(), true)
    }
    handle.addEventListener("pointermove", onMove)
    handle.addEventListener("pointerup", onEnd)
    handle.addEventListener("pointercancel", onEnd)
  }

  function handleResizeKeyDown(e: KeyboardEvent) {
    const { min, max } = SIZES[placement()]
    const next = {
      [props.isWide ? "ArrowLeft" : "ArrowUp"]: size() + 16,
      [props.isWide ? "ArrowRight" : "ArrowDown"]: size() - 16,
      Home: min,
      End: max,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    resize(next, true)
  }

  const entries = () => Object.entries(schema() ?? {})
  const isDirty = () => !isSame(paramValues(), initialParams())

  return (
    <Show when={props.isOpen || !props.isWide}>
      <section
        aria-label="Variables"
        class="relative flex shrink-0 flex-col"
        style={{ width: props.isWide ? `${size()}px` : undefined }}
      >
        <Show when={props.isOpen}>
          <hr
            aria-orientation={props.isWide ? "vertical" : "horizontal"}
            aria-label="Resize variables panel"
            aria-controls="variables-panel"
            aria-valuemin={SIZES[placement()].min}
            aria-valuemax={SIZES[placement()].max}
            aria-valuenow={Math.round(size())}
            aria-valuetext={`${Math.round(size())} pixels`}
            tabIndex={0}
            class={cn(
              "absolute z-10 m-0 touch-none rounded-full border-0 bg-transparent outline-none transition-colors hover:bg-accent focus-visible:bg-ring",
              props.isWide
                ? "-left-1 inset-y-0 h-full w-1.5 cursor-col-resize"
                : "-top-1 inset-x-0 h-2 w-full cursor-row-resize"
            )}
            onPointerDown={startResize}
            onKeyDown={handleResizeKeyDown}
          />
        </Show>

        <div class="flex h-12 shrink-0 select-none items-center justify-between pr-4 pl-4 lg:h-8 lg:pl-2">
          <Show
            when={!props.isWide}
            fallback={<h2 class="font-medium text-[13px] text-foreground">Variables</h2>}
          >
            <button
              type="button"
              class="-ml-1.5 flex h-10 items-center gap-1.5 rounded-lg px-1.5 font-medium text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-expanded={props.isOpen}
              aria-controls="variables-panel"
              onClick={() => props.onOpenChange(!props.isOpen)}
            >
              <IconChevronRight
                class={cn(
                  "icon text-muted-foreground transition-transform",
                  props.isOpen ? "rotate-90" : "-rotate-90"
                )}
              />
              Variables
            </button>
          </Show>
          <Show when={props.isOpen && isDirty()}>
            <Button
              variant="ghost"
              class="-mr-3"
              onClick={() => applyValues({ ...initialParams() })}
              title="Back to the examples and defaults"
            >
              Reset
            </Button>
          </Show>
        </div>

        <Show when={props.isOpen}>
          <div
            id="variables-panel"
            class="min-h-0 overflow-y-auto px-4 pt-1 pb-6 lg:flex-1 lg:pt-3 lg:pl-2"
            style={{ "max-height": props.isWide ? undefined : `min(45vh, ${size()}px)` }}
          >
            <Show
              when={!isLoading()}
              fallback={
                <p class="flex animate-late items-center gap-2 text-[13px] text-muted-foreground">
                  <IconLoading class="icon" />
                  Loading variables…
                </p>
              }
            >
              <Show when={schemaError()}>
                <div class="mb-5 space-y-1">
                  <p class="font-medium text-[13px] text-destructive">Could not load variables</p>
                  <p class="break-words font-mono text-muted-foreground text-xs">{schemaError()}</p>
                </div>
              </Show>

              <Show
                when={entries().length > 0}
                fallback={
                  <Show when={!schemaError()}>
                    <EmptyVariables
                      hasTemplate={!!props.templateName}
                      adapter={props.adapter}
                      extension={props.extension}
                    />
                  </Show>
                }
              >
                <div class="grid gap-x-6 gap-y-5 md:grid-cols-2 lg:grid-cols-1">
                  <For each={entries()}>
                    {([key, def]) => (
                      <ParamField
                        id={fieldId(key)}
                        name={key}
                        def={def}
                        value={paramValues()[key]}
                        onChange={(value) => updateParam(key, value)}
                      />
                    )}
                  </For>
                </div>
              </Show>
            </Show>
          </div>
        </Show>
      </section>
    </Show>
  )
}

function EmptyVariables(props: { hasTemplate: boolean; adapter?: string; extension?: string }) {
  return (
    <div class="space-y-1.5 text-[13px] text-muted-foreground leading-relaxed">
      <Show when={props.hasTemplate} fallback={<p>Select a template to edit its variables.</p>}>
        <p class="font-medium text-foreground">No variables yet</p>
        <p>
          <Show
            when={props.adapter === "ts"}
            fallback="Give the template's render function typed params to edit them here."
          >
            <Show
              when={/^\.m?js$/.test(props.extension ?? "")}
              fallback={
                <>
                  Type the function's argument, like <Code>{"{ name: string }"}</Code>, to edit it
                  here.
                </>
              }
            >
              Describe the function's argument, like <Code>{"@param {string} props.name"}</Code>, to
              edit it here.
            </Show>
          </Show>
        </p>
      </Show>
    </div>
  )
}

function Code(props: { children: JSX.Element }) {
  return <code class="font-mono text-foreground text-xs">{props.children}</code>
}

interface ParamFieldProps {
  id: string
  name: string
  def: ParamDef
  value: unknown
  onChange: (value: unknown) => void
}

function fieldId(...parts: (string | number)[]) {
  return ["param", ...parts].join("-").replace(/[^a-zA-Z0-9_-]/g, "-")
}

function ParamField(props: ParamFieldProps) {
  const hintId = () => (props.def.description ? `${props.id}-hint` : undefined)
  const Hint = () => (
    <Show when={props.def.description}>
      <p id={hintId()} class="text-muted-foreground text-xs leading-relaxed">
        {props.def.description}
      </p>
    </Show>
  )

  return (
    <div class="min-w-0 space-y-1.5">
      <Show
        when={props.def.type !== "list"}
        fallback={
          <span id={`${props.id}-label`} class={cn(LABEL_CLASS, "truncate")}>
            {props.name}
          </span>
        }
      >
        <label for={props.id} class={cn(LABEL_CLASS, "truncate")} title={props.def.type}>
          {props.name}
        </label>
      </Show>

      <Show
        when={props.def.type === "list" && props.def.item}
        fallback={
          <>
            <ValueInput
              id={props.id}
              describedBy={hintId()}
              def={props.def}
              value={props.value}
              onChange={props.onChange}
            />
            <Hint />
          </>
        }
      >
        {(item) => (
          <>
            <Hint />
            <ListInput
              id={props.id}
              name={props.name}
              describedBy={hintId()}
              item={item()}
              value={props.value}
              onChange={props.onChange}
            />
          </>
        )}
      </Show>
    </div>
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** The first filled-in text or number, so a closed item can be told apart from the others. */
function summarize(fields: ParamsSchema, value: unknown) {
  if (!isRecord(value)) return ""
  for (const key of Object.keys(fields)) {
    const field = value[key]
    if ((typeof field === "string" && field) || typeof field === "number") return String(field)
  }
  return ""
}

function ListInput(props: {
  id: string
  name: string
  describedBy?: string
  item: ListItemDef
  value: unknown
  onChange: (value: unknown[]) => void
}) {
  let root!: HTMLFieldSetElement
  let addButton!: HTMLButtonElement
  const items = () => (Array.isArray(props.value) ? (props.value as unknown[]) : [])
  const [openItems, setOpenItems] = createSignal<boolean[]>(untrack(() => [items().length === 1]))

  function update(index: number, value: unknown) {
    props.onChange(items().map((item, i) => (i === index ? value : item)))
  }

  function add() {
    const index = items().length
    setOpenItems((open) =>
      items()
        .map((_, i) => open[i] ?? false)
        .concat(true)
    )
    props.onChange([...items(), initialItem(props.item)])
    root.querySelectorAll<HTMLElement>("[data-list-item]")[index]?.querySelector("input")?.focus()
  }

  function remove(index: number) {
    setOpenItems((open) => open.filter((_, i) => i !== index))
    props.onChange(items().filter((_, i) => i !== index))
    // The button that had focus is gone; stay in the list instead of jumping to the page.
    const buttons = root.querySelectorAll<HTMLElement>("[data-list-remove]")
    ;(buttons[Math.min(index, buttons.length - 1)] ?? addButton).focus()
  }

  const RemoveButton = (button: { index: number }) => (
    <IconButton
      data-list-remove
      label={`Remove ${props.name} ${button.index + 1}`}
      onClick={() => remove(button.index)}
    >
      <IconX class="icon" />
    </IconButton>
  )

  return (
    <fieldset
      ref={root}
      class="m-0 min-w-0 space-y-1.5"
      aria-labelledby={`${props.id}-label`}
      aria-describedby={props.describedBy}
    >
      <Index each={items()}>
        {(value, index) => (
          <Show
            when={props.item.type === "object" && props.item.fields}
            fallback={
              <div data-list-item class="flex items-center gap-1">
                <div class="min-w-0 flex-1">
                  <ValueInput
                    id={`${props.id}-${index}`}
                    label={`${props.name} ${index + 1}`}
                    def={props.item as ParamDef}
                    value={value()}
                    onChange={(next) => update(index, next)}
                  />
                </div>
                <RemoveButton index={index} />
              </div>
            }
          >
            {(fields) => (
              <div data-list-item class="rounded-lg bg-muted">
                <div class="flex items-center gap-1 pr-1">
                  <button
                    type="button"
                    class="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg pr-1 pl-2.5 text-left text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9"
                    aria-expanded={openItems()[index] === true}
                    onClick={() =>
                      setOpenItems((open) =>
                        items().map((_, i) => (i === index ? !open[i] : open[i] === true))
                      )
                    }
                  >
                    <IconChevronRight
                      class={cn(
                        "icon text-muted-foreground transition-transform",
                        openItems()[index] && "rotate-90"
                      )}
                    />
                    <span class="min-w-0 truncate">
                      {summarize(fields(), value()) || `${props.name} ${index + 1}`}
                    </span>
                  </button>
                  <RemoveButton index={index} />
                </div>
                <Show when={openItems()[index]}>
                  <div class="space-y-4 px-3 pt-1 pb-3">
                    <For each={Object.entries(fields())}>
                      {([key, def]) => (
                        <ParamField
                          id={`${props.id}-${index}-${key}`}
                          name={key}
                          def={def}
                          value={
                            isRecord(value())
                              ? (value() as Record<string, unknown>)[key]
                              : undefined
                          }
                          onChange={(next) => {
                            const current = value()
                            update(index, withValue(isRecord(current) ? current : {}, key, next))
                          }}
                        />
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            )}
          </Show>
        )}
      </Index>
      <Button ref={addButton} variant="ghost" class="-ml-2 px-2 md:px-2" onClick={add}>
        <IconPlus class="icon" />
        Add
      </Button>
    </fieldset>
  )
}

function ValueInput(props: {
  id: string
  /** For inputs without a visible label. */
  label?: string
  describedBy?: string
  def: ParamDef
  value: unknown
  onChange: (value: unknown) => void
}) {
  // Clearing an optional field unsets it; a required one keeps an empty value.
  const canUnset = () => props.def.optional === true
  const placeholder = () => (canUnset() ? "Not set" : "Empty")

  return (
    <Show
      when={props.def.options}
      fallback={
        <>
          <Show when={props.def.type === "boolean"}>
            <div class="flex h-7 items-center gap-2.5">
              <button
                id={props.id}
                aria-label={props.label}
                type="button"
                role="switch"
                aria-checked={props.value === true}
                aria-describedby={props.describedBy}
                class={cn(
                  "after:-inset-2.5 relative inline-flex h-5 w-9 shrink-0 items-center rounded-full outline-none transition-colors after:absolute after:content-[''] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  props.value === true ? "bg-foreground" : "bg-muted-foreground/55"
                )}
                onClick={() => props.onChange(props.value !== true)}
              >
                <span
                  class={cn(
                    "inline-block size-3.5 rounded-full bg-background transition-transform",
                    props.value === true ? "translate-x-[19px]" : "translate-x-[3px]"
                  )}
                />
              </button>
              <span class="text-[13px] text-muted-foreground">
                {props.value === undefined ? "Not set" : String(props.value)}
              </span>
            </div>
          </Show>

          <Show when={props.def.type === "number"}>
            <NumberInput
              id={props.id}
              label={props.label}
              describedBy={props.describedBy}
              placeholder={placeholder()}
              value={typeof props.value === "number" ? props.value : undefined}
              onChange={(value) => props.onChange(value ?? (canUnset() ? undefined : 0))}
            />
          </Show>

          <Show when={props.def.type === "string"}>
            <input
              id={props.id}
              aria-label={props.label}
              type="text"
              aria-describedby={props.describedBy}
              value={typeof props.value === "string" ? props.value : ""}
              placeholder={placeholder()}
              class={FIELD_CLASS}
              onInput={(e) => {
                const value = e.currentTarget.value
                props.onChange(value === "" && canUnset() ? undefined : value)
              }}
            />
          </Show>
        </>
      }
    >
      {(options) => (
        <div class="relative">
          <select
            id={props.id}
            aria-label={props.label}
            aria-describedby={props.describedBy}
            class={cn(
              FIELD_CLASS,
              "cursor-pointer appearance-none pr-9 dark:[&>option]:bg-popover"
            )}
            onChange={(e) => {
              const index = Number(e.currentTarget.value)
              props.onChange(index < 0 ? undefined : options()[index])
            }}
          >
            <Show when={canUnset() || !options().includes(props.value as string)}>
              <option value={-1} selected={props.value === undefined}>
                Not set
              </option>
            </Show>
            <For each={options()}>
              {(option, index) => (
                <option value={index()} selected={props.value === option}>
                  {String(option) || "(empty)"}
                </option>
              )}
            </For>
          </select>
          <IconChevronRight class="-translate-y-1/2 icon pointer-events-none absolute top-1/2 right-3 rotate-90 text-muted-foreground" />
        </div>
      )}
    </Show>
  )
}

function NumberInput(props: {
  id: string
  label?: string
  describedBy?: string
  placeholder: string
  value: number | undefined
  onChange: (value: number | undefined) => void
}) {
  const format = (value: number | undefined) => (value === undefined ? "" : String(value))
  // Keep a text draft so intermediate states like "-", "1." or an empty field can be typed.
  const [draft, setDraft] = createSignal(untrack(() => format(props.value)))

  createEffect(
    on(
      () => props.value,
      (value) => {
        if (document.activeElement?.id === props.id && Number(draft()) === (value ?? 0)) return
        setDraft(format(value))
      },
      { defer: true }
    )
  )

  return (
    <input
      id={props.id}
      type="number"
      step="any"
      aria-label={props.label}
      aria-describedby={props.describedBy}
      value={draft()}
      placeholder={props.placeholder}
      class={cn(FIELD_CLASS, "tabular-nums")}
      onInput={(e) => {
        // While a value is half typed ("-", "1e") the browser reports badInput with an empty value.
        if (e.currentTarget.validity.badInput) return
        const raw = e.currentTarget.value.trim()
        setDraft(raw)
        props.onChange(raw === "" ? undefined : Number(raw))
      }}
      onBlur={() => setDraft(format(props.value))}
    />
  )
}
