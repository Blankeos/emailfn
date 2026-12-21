import { cva, type VariantProps } from "class-variance-authority"
import { Show, splitProps, type ValidComponent } from "solid-js"
import type { JSX } from "solid-js/jsx-runtime"
import { Dynamic } from "solid-js/web"

import { IconLoading } from "../assets/icons"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium text-sm ring-offset-background transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 not-disabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3 text-xs",
        xs: "h-8 rounded-md px-2 py-0 text-[11px]",
        lg: "h-11 px-8",
        icon: "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = VariantProps<typeof buttonVariants> & {
  loading?: boolean
  class?: string | undefined
  children?: JSX.Element
  /** Render as another element, e.g. `a` for links. Defaults to `button`. */
  as?: ValidComponent
} & Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "class" | "children" | "type"> &
  Partial<Pick<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "target" | "rel">> & {
    type?: "button" | "submit" | "reset"
  }

const Button = (props: ButtonProps) => {
  const [local, others] = splitProps(props, [
    "variant",
    "size",
    "class",
    "loading",
    "disabled",
    "children",
    "as",
  ])
  const isNativeButton = () => local.as === undefined || local.as === "button"

  return (
    <Dynamic
      component={local.as ?? "button"}
      type={isNativeButton() ? (others.type ?? "button") : undefined}
      class={buttonVariants({
        variant: local.variant,
        size: local.size,
        class: [local.loading && "disabled:cursor-progress", local.class],
      })}
      disabled={local.disabled || local.loading}
      {...others}
    >
      <Show when={local.loading}>
        <IconLoading class="mr-2 h-4 w-4" />
      </Show>
      {local.children}
    </Dynamic>
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
