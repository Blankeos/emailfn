import { createEffect, createSignal, For, Show } from "solid-js"
import { IconFilePlus, IconLoading, IconX } from "../assets/icons"
import { cn } from "../utils/cn"
import { Button } from "./button"

type Starter = {
  id: string
  label: string
  description: string
}

interface NewTemplateDialogProps {
  open: boolean
  starters: Starter[]
  /** File extension of the active adapter, e.g. `.ts`. */
  extension: string
  onClose: () => void
  /** Called after the dialog has closed, once native focus restoration has finished. */
  onAfterClose?: () => void
  onCreated: (template: string) => void | Promise<void>
}

export function NewTemplateDialog(props: NewTemplateDialogProps) {
  let dialogRef!: HTMLDialogElement
  let nameInputRef!: HTMLInputElement
  const [name, setName] = createSignal("")
  const [starter, setStarter] = createSignal("welcome")
  const [error, setError] = createSignal<string | null>(null)
  const [isSubmitting, setIsSubmitting] = createSignal(false)

  createEffect(() => {
    if (props.open) {
      setName("")
      setError(null)
      setIsSubmitting(false)
      setStarter(props.starters[0]?.id ?? "welcome")
      if (dialogRef && !dialogRef.open) {
        dialogRef.showModal()
        queueMicrotask(() => nameInputRef?.focus())
      }
    } else if (dialogRef?.open) {
      dialogRef.close()
    }
  })

  function requestClose() {
    if (!isSubmitting()) dialogRef.close()
  }

  const previewKey = () => {
    const typed = name().trim().replace(/^\/+/, "")
    const key = typed.endsWith(props.extension) ? typed.slice(0, -props.extension.length) : typed
    return `${key || "name"}${props.extension}`
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault()
    if (isSubmitting()) return

    setIsSubmitting(true)
    setError(null)

    try {
      const res = await fetch("/api/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name(), starter: starter() }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || `Could not create template (${res.status})`)
      }
      await props.onCreated(data.template)
      dialogRef.close()
      props.onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop clicks close the dialog; the keyboard path is the native cancel event.
    <dialog
      ref={dialogRef}
      class="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px] open:animate-flyUpAndScale"
      aria-labelledby="new-template-title"
      onClose={() => {
        props.onClose()
        props.onAfterClose?.()
      }}
      onCancel={(e) => {
        // Escape should not dismiss the dialog while a create request is in flight.
        e.preventDefault()
        requestClose()
      }}
      onClick={(e) => {
        if (e.target === dialogRef) requestClose()
      }}
    >
      <form onSubmit={handleSubmit} class="flex flex-col">
        <div class="flex items-start justify-between gap-4 border-border border-b px-5 py-4">
          <div class="flex items-start gap-3">
            <span class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50">
              <IconFilePlus class="size-4" />
            </span>
            <div class="space-y-1">
              <h2 id="new-template-title" class="font-semibold text-sm tracking-tight">
                New template
              </h2>
              <p class="text-muted-foreground text-xs leading-relaxed">
                Starts from a small example you can edit.
              </p>
            </div>
          </div>
          <button
            type="button"
            class="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 sm:size-7"
            aria-label="Close dialog"
            disabled={isSubmitting()}
            onClick={requestClose}
          >
            <IconX class="size-4" />
          </button>
        </div>

        <div class="space-y-4 px-5 py-4">
          <div class="space-y-1.5">
            <label for="new-template-name" class="font-medium text-xs">
              File name
            </label>
            <input
              ref={nameInputRef}
              id="new-template-name"
              type="text"
              required
              autocomplete="off"
              spellcheck={false}
              placeholder="welcome or marketing/launch"
              value={name()}
              aria-invalid={error() ? true : undefined}
              aria-describedby={error() ? "new-template-error" : undefined}
              onInput={(e) => {
                setName(e.currentTarget.value)
                setError(null)
              }}
              class="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring aria-invalid:border-destructive sm:h-9"
            />
            <p class="text-[11px] text-muted-foreground">
              Creates{" "}
              <code class="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px] text-foreground">
                {previewKey()}
              </code>{" "}
              in your templates folder.
            </p>
          </div>

          <Show when={props.starters.length > 1}>
            <div class="space-y-1.5">
              <span class="font-medium text-xs">Starter</span>
              <div
                class="grid grid-cols-1 gap-2 sm:grid-cols-2"
                role="radiogroup"
                aria-label="Starter"
              >
                <For each={props.starters}>
                  {(item) => (
                    <label
                      class={cn(
                        "relative flex cursor-pointer flex-col gap-0.5 rounded-lg border border-border p-3 outline-none transition-colors hover:bg-accent/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                        starter() === item.id && "border-foreground bg-accent hover:bg-accent"
                      )}
                    >
                      <input
                        type="radio"
                        name="starter"
                        value={item.id}
                        class="peer sr-only"
                        checked={starter() === item.id}
                        onChange={() => setStarter(item.id)}
                      />
                      <span class="font-medium text-xs">{item.label}</span>
                      <span class="text-[11px] text-muted-foreground leading-relaxed">
                        {item.description}
                      </span>
                      <span
                        class={cn(
                          "absolute top-2.5 right-2.5 size-2 rounded-full border border-border transition-colors",
                          starter() === item.id && "border-foreground bg-foreground"
                        )}
                        aria-hidden="true"
                      />
                    </label>
                  )}
                </For>
              </div>
            </div>
          </Show>

          <Show when={error()}>
            <div
              id="new-template-error"
              class="rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-destructive text-xs leading-relaxed"
              role="alert"
            >
              {error()}
            </div>
          </Show>
        </div>

        <div class="flex items-center justify-end gap-2 border-border border-t bg-muted/30 px-5 py-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="h-10 sm:h-8"
            disabled={isSubmitting()}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" class="h-10 sm:h-8" disabled={isSubmitting()}>
            <Show when={isSubmitting()} fallback={<IconFilePlus class="size-3.5" />}>
              <IconLoading class="size-3.5 animate-spin" />
            </Show>
            {isSubmitting() ? "Creating…" : "Create template"}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
