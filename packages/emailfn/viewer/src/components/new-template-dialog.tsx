import { createEffect, createSignal, For, Show } from "solid-js"
import type { ViewerApi } from "../api"
import { IconCheck, IconX } from "../assets/icons"
import { cn } from "../utils/cn"
import { Button, IconButton } from "./button"
import { FIELD_CLASS, LABEL_CLASS } from "./field"

type Starter = {
  id: string
  label: string
  description: string
}

interface NewTemplateDialogProps {
  open: boolean
  starters: Starter[]
  /** Added to names typed without one, e.g. `.ts`. */
  extension: string
  /** Extensions that can be typed. */
  extensions: string[]
  create: NonNullable<ViewerApi["create"]>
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
    const extension = props.extensions.find((item) => typed.toLowerCase().endsWith(item))
    const key = extension ? typed.slice(0, -extension.length) : typed
    return `${key || "name"}${extension ?? props.extension}`
  }

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault()
    if (isSubmitting()) return

    setIsSubmitting(true)
    setError(null)

    try {
      const template = await props.create({ name: name(), starter: starter() })
      await props.onCreated(template)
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
      class="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-popover p-0 text-foreground shadow-popover backdrop:bg-black/40 open:animate-pop"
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
      <form onSubmit={handleSubmit} class="space-y-6 p-5">
        <div class="flex items-center justify-between">
          <h2 id="new-template-title" class="font-medium text-[15px]">
            New template
          </h2>
          <IconButton
            class="-my-2 -mr-2"
            label="Close"
            disabled={isSubmitting()}
            onClick={requestClose}
          >
            <IconX class="icon" />
          </IconButton>
        </div>

        <div class="space-y-1.5">
          <label for="new-template-name" class={LABEL_CLASS}>
            File name
          </label>
          <input
            ref={nameInputRef}
            id="new-template-name"
            type="text"
            required
            autocomplete="off"
            autocapitalize="off"
            spellcheck={false}
            placeholder="marketing/launch"
            value={name()}
            aria-invalid={error() ? true : undefined}
            aria-describedby={error() ? "new-template-error" : "new-template-hint"}
            onInput={(e) => {
              setName(e.currentTarget.value)
              setError(null)
            }}
            class={FIELD_CLASS}
          />
          <Show
            when={error()}
            fallback={
              <p id="new-template-hint" class="text-muted-foreground text-xs">
                Creates <code class="break-all font-mono text-foreground">{previewKey()}</code>
              </p>
            }
          >
            <p id="new-template-error" class="text-destructive text-xs" role="alert">
              {error()}
            </p>
          </Show>
        </div>

        <Show when={props.starters.length > 1}>
          <div class="-mx-2 space-y-0.5" role="radiogroup" aria-label="Start from">
            <p class={cn(LABEL_CLASS, "px-2 pb-1")}>Start from</p>
            <For each={props.starters}>
              {(item) => (
                <label
                  class={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    starter() === item.id && "bg-accent hover:bg-accent"
                  )}
                >
                  <input
                    type="radio"
                    name="starter"
                    value={item.id}
                    class="sr-only"
                    checked={starter() === item.id}
                    onChange={() => setStarter(item.id)}
                  />
                  <span class="min-w-0 flex-1">
                    <span class="block font-medium text-[13px]">{item.label}</span>
                    <span class="block text-muted-foreground text-xs">{item.description}</span>
                  </span>
                  <Show when={starter() === item.id}>
                    <IconCheck class="icon" />
                  </Show>
                </label>
              )}
            </For>
          </div>
        </Show>

        <div class="flex justify-end gap-1.5">
          <Button variant="ghost" disabled={isSubmitting()} onClick={requestClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting()} disabled={isSubmitting()}>
            Create
          </Button>
        </div>
      </form>
    </dialog>
  )
}
