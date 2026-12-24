import { codeToHtml } from "shiki"
import { createResource, Show } from "solid-js"
import { codeTheme } from "@/utils/code-theme"

export function TemplateSourceCode(props: { code: string }) {
  const [html] = createResource(
    () => props.code,
    (code) => codeToHtml(code, { lang: "ts", theme: codeTheme })
  )

  return (
    <div class="max-h-[32rem] overflow-auto px-6 pt-4 pb-7 font-mono text-[13px] leading-[1.65] md:px-8 [&_pre]:outline-none">
      <Show when={html()} fallback={<pre>{props.code}</pre>}>
        {(highlighted) => <div innerHTML={highlighted()} />}
      </Show>
    </div>
  )
}
