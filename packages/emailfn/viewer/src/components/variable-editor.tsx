import { Collapsible } from "@kobalte/core/collapsible"
import { createSignal, createResource, Show, For, createEffect } from "solid-js"
import type { ParamsSchema } from "../types"

interface VariableEditorProps {
  templateName: string | null
  onParamsChange: (params: Record<string, any>) => void
}

export function VariableEditor(props: VariableEditorProps) {
  const [isOpen, setIsOpen] = createSignal(true)
  const [panelHeight, setPanelHeight] = createSignal(220)

  function startResize(e: MouseEvent) {
    e.preventDefault()
    const startY = e.clientY
    const startHeight = panelHeight()

    const onMove = (event: MouseEvent) => {
      const delta = startY - event.clientY
      const nextHeight = Math.min(420, Math.max(120, startHeight + delta))
      setPanelHeight(nextHeight)
    }

    const onUp = () => {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }

    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
  }

  // Fetch schema when template changes
  const [schemaData] = createResource(
    () => props.templateName,
    async (name) => {
      if (!name) return null
      const res = await fetch(`/api/params?template=${name}`)
      if (!res.ok) return null
      return (await res.json()) as ParamsSchema
    }
  )

  // Track current param values
  const [paramValues, setParamValues] = createSignal<Record<string, any>>({})

  // Initialize defaults when schema loads
  createEffect(() => {
    const s = schemaData()
    if (s) {
      const init: Record<string, any> = {}
      for (const [key, def] of Object.entries(s)) {
        init[key] = def.default ?? (def.type === "string" ? "" : def.type === "number" ? 0 : false)
      }
      setParamValues(init)
      props.onParamsChange(init)
    }
  })

  function updateParam(key: string, value: any) {
    setParamValues((prev) => ({ ...prev, [key]: value }))
    // Notify parent to re-render
    props.onParamsChange({ ...paramValues(), [key]: value })
  }

  const schema = () => schemaData()
  const params = () => paramValues()

  return (
    <Collapsible open={isOpen()} onOpenChange={setIsOpen}>
      {/* Drag handle / header */}
      <div
        class="flex cursor-row-resize items-center justify-between border-t bg-muted/30 px-4 py-1"
        style={{ "user-select": "none" }}
        onMouseDown={startResize}
      >
        <div class="flex items-center gap-2">
          <Collapsible.Trigger class="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground">
            <svg
              class={`h-3 w-3 transition-transform ${isOpen() ? "rotate-90" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M9 18l6-6-6-6" />
            </svg>
            Variables
          </Collapsible.Trigger>
          <Show when={schema() && Object.keys(schema()!).length > 0}>
            <span class="text-muted-foreground text-[10px]">
              {Object.keys(schema()!).length} param{Object.keys(schema()!).length !== 1 ? "s" : ""}
            </span>
          </Show>
        </div>
      </div>

      <Collapsible.Content>
        <div
          class="overflow-y-auto border-t bg-card px-4 py-3"
          style={{ height: `${panelHeight()}px` }}
        >
          <Show
            when={schema() && Object.keys(schema()!).length > 0}
            fallback={
              <p class="py-4 text-center text-xs text-muted-foreground">
                <Show
                  when={props.templateName}
                  fallback="Select a template to edit variables"
                >
                  No params schema found. Export a type ending in <code class="rounded bg-muted px-1 font-mono text-[10px]">Props</code>.
                </Show>
              </p>
            }
          >
            <div class="space-y-3">
              <For each={Object.entries(schema()!)}>
                {([key, def]) => (
                  <ParamInput
                    name={key}
                    def={def}
                    value={params()[key]}
                    onChange={(v) => updateParam(key, v)}
                  />
                )}
              </For>
            </div>
          </Show>
        </div>
      </Collapsible.Content>
    </Collapsible>
  )
}

interface ParamInputProps {
  name: string
  def: { type: "string" | "number" | "boolean"; default?: any }
  value: any
  onChange: (value: any) => void
}

function ParamInput(props: ParamInputProps) {
  const id = `param-${props.name}`
  return (
    <div class="flex items-center justify-between gap-3">
      <label
        for={id}
        class="flex shrink-0 items-center gap-1.5 text-xs font-medium text-foreground"
      >
        <span>{props.name}</span>
        <span class="rounded bg-muted px-1 font-mono text-[10px] text-muted-foreground">
          {props.def.type}
        </span>
      </label>

      <Show when={props.def.type === "boolean"}>
        <button
          id={id}
          type="button"
          class={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
            props.value
              ? "border-primary bg-primary"
              : "border-input bg-muted hover:bg-muted/80"
          }`}
          onClick={() => props.onChange(!props.value)}
          role="switch"
          aria-checked={props.value}
        >
          <span
            class={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
              props.value ? "translate-x-[18px]" : "translate-x-[2px]"
            }`}
          />
        </button>
      </Show>

      <Show when={props.def.type === "number"}>
        <input
          id={id}
          type="number"
          value={props.value ?? 0}
          onInput={(e) => props.onChange(Number(e.currentTarget.value))}
          class="h-8 w-24 rounded-md border border-input bg-background px-2 text-right text-xs tabular-nums focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </Show>

      <Show when={props.def.type === "string"}>
        <input
          id={id}
          type="text"
          value={props.value ?? ""}
          onInput={(e) => props.onChange(e.currentTarget.value)}
          placeholder={props.def.default ? `Default: ${props.def.default}` : "Enter value..."}
          class="h-8 flex-1 rounded-md border border-input bg-background px-2 text-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </Show>
    </div>
  )
}
