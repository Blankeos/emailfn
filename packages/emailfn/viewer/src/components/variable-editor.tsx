import { Collapsible } from "@kobalte/core/collapsible"
import { createSignal, createResource, Show, For, createEffect } from "solid-js"
import type { ParamsSchema } from "../types"
import { IconAdjustments, IconChevronRight } from "../assets/icons"
import { cn } from "../utils/cn"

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

  const [schemaData] = createResource(
    () => props.templateName,
    async (name) => {
      if (!name) return null
      const res = await fetch(`/api/params?template=${name}`)
      if (!res.ok) return null
      return (await res.json()) as ParamsSchema
    }
  )

  const [paramValues, setParamValues] = createSignal<Record<string, any>>({})

  createEffect(() => {
    const s = schemaData()
    if (s) {
      const init: Record<string, any> = {}
      for (const [key, def] of Object.entries(s)) {
        init[key] = def.example ?? def.default ?? (def.type === "string" ? "" : def.type === "number" ? 0 : false)
      }
      setParamValues(init)
      props.onParamsChange(init)
    }
  })

  function updateParam(key: string, value: any) {
    setParamValues((prev) => ({ ...prev, [key]: value }))
    props.onParamsChange({ ...paramValues(), [key]: value })
  }

  const schema = () => schemaData()
  const params = () => paramValues()

  return (
    <Collapsible open={isOpen()} onOpenChange={setIsOpen}>
      <div
        class="flex cursor-row-resize items-center justify-between border-t border-border bg-card px-4 py-2"
        style={{ "user-select": "none" }}
        onMouseDown={startResize}
      >
        <div class="flex items-center gap-2">
          <Collapsible.Trigger class="flex items-center gap-2 text-xs font-medium text-foreground hover:opacity-80">
            <IconChevronRight
              class={cn("size-3.5 text-muted-foreground transition-transform", isOpen() && "rotate-90")}
            />
            <IconAdjustments class="size-3.5 text-muted-foreground" />
            Variables
          </Collapsible.Trigger>
          <Show when={schema() && Object.keys(schema()!).length > 0}>
            <span class="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
              {Object.keys(schema()!).length}
            </span>
          </Show>
        </div>
      </div>

      <Collapsible.Content>
        <div
          class="overflow-y-auto border-t border-border bg-background px-4 py-4"
          style={{ height: `${panelHeight()}px` }}
        >
          <Show
            when={schema() && Object.keys(schema()!).length > 0}
            fallback={
              <p class="py-6 text-center text-xs text-muted-foreground">
                <Show
                  when={props.templateName}
                  fallback="Select a template to edit variables"
                >
                  No params schema. Export a type ending in{" "}
                  <code class="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                    Props
                  </code>
                  .
                </Show>
              </p>
            }
          >
            <div class="mx-auto max-w-full space-y-4 md:max-w-3xl">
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
  def: { type: "string" | "number" | "boolean"; default?: any; example?: any }
  value: any
  onChange: (value: any) => void
}

function ParamInput(props: ParamInputProps) {
  const id = `param-${props.name}`
  return (
    <div class="grid grid-cols-1 items-center gap-4 border-b border-border pb-4 min-[480px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] last:border-0 last:pb-0">
      <label for={id} class="flex min-w-0 flex-col gap-1">
        <span class="truncate text-xs font-medium text-foreground">{props.name}</span>
        <span class="w-fit rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          {props.def.type}
        </span>
      </label>

      <Show when={props.def.type === "boolean"}>
        <button
          id={id}
          type="button"
          class={`relative ml-auto inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-md border transition-colors ${
            props.value
              ? "border-foreground bg-foreground"
              : "border-input bg-muted hover:bg-muted/80"
          }`}
          onClick={() => props.onChange(!props.value)}
          role="switch"
          aria-checked={props.value}
        >
          <span
            class={`inline-block size-4 transform rounded-sm bg-background shadow-sm transition-transform ${
              props.value ? "translate-x-[22px]" : "translate-x-1"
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
          class="ml-auto h-9 w-full max-w-[8rem] rounded-md border border-input bg-card px-2 text-right font-mono text-xs tabular-nums outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </Show>

      <Show when={props.def.type === "string"}>
        <input
          id={id}
          type="text"
          value={props.value ?? ""}
          onInput={(e) => props.onChange(e.currentTarget.value)}
          placeholder={props.def.example ? `Example: ${props.def.example}` : props.def.default ? `Default: ${props.def.default}` : "Enter value…"}
          class="h-9 w-full rounded-md border border-input bg-card px-3 font-mono text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </Show>
    </div>
  )
}