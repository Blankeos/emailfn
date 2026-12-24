import type { JSX } from "solid-js"
import { Dynamic } from "solid-js/web"
import {
  IconBlood,
  IconCSharp,
  IconDart,
  IconGo,
  IconJava,
  IconPhp,
  IconPython,
  IconRuby,
  IconRust,
  IconTypeScript,
} from "@/assets/icons"
import { cn } from "@/utils/cn"

/**
 * One-color marks from Simple Icons (CC0). Java is Duke, OpenJDK's mascot, because Oracle's coffee
 * cup needs a license. `scale` evens out how big each mark looks: Go and PHP are wide and short.
 * `color` is the brand's own. Rust and Duke are black, so they take the text color. Blood is a plain
 * letter, not its logo.
 */
const logos = {
  typescript: { icon: IconTypeScript, scale: 0.86, color: "#3178c6" },
  python: { icon: IconPython, scale: 0.96, color: "#3776ab" },
  go: { icon: IconGo, scale: 1.2, color: "#00add8" },
  rust: { icon: IconRust, scale: 1.04, color: "currentColor" },
  ruby: { icon: IconRuby, scale: 0.86, color: "#cc342d" },
  php: { icon: IconPhp, scale: 1.12, color: "#777bb4" },
  java: { icon: IconJava, scale: 1.04, color: "currentColor" },
  csharp: { icon: IconCSharp, scale: 0.98, color: "#9b4f96" },
  blood: { icon: IconBlood, scale: 0.94, color: "currentColor" },
  dart: { icon: IconDart, scale: 0.9, color: "#0175c2" },
} satisfies Record<string, { icon: unknown; scale: number; color: string }>

export type LanguageId = keyof typeof logos

export function isLanguageId(id: string): id is LanguageId {
  return Object.keys(logos).includes(id)
}

/** Decorative: always put it next to the language's name. Set its size with `text-*`. */
export function LanguageLogo(props: { language: LanguageId; colored?: boolean; class?: string }) {
  const logo = () => logos[props.language]
  const style = (): JSX.CSSProperties => ({
    scale: logo().scale,
    color: props.colored ? logo().color : undefined,
  })
  return (
    <Dynamic
      component={logo().icon}
      aria-hidden="true"
      class={cn("size-[1em] shrink-0 transition-colors", props.class)}
      style={style()}
    />
  )
}
