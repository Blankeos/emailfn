import { codeToHtml } from "shiki"
import { createResource, Show } from "solid-js"

type TemplateSourceCodeProps = {
  code: string
}

export function TemplateSourceCode(props: TemplateSourceCodeProps) {
  const [html] = createResource(
    () => props.code,
    (code) => codeToHtml(code, { lang: "tsx", theme: "one-dark-pro" })
  )

  return (
    <Show
      when={html()}
      fallback={
        <pre class="mt-4 w-full max-h-[28rem] overflow-auto rounded-lg border border-border bg-[#282c34] p-4 font-mono text-[13px] leading-relaxed text-[#abb2bf]">
          <code>{props.code}</code>
        </pre>
      }
    >
      {(highlighted) => (
        <div
          class="template-source-shiki mt-4 w-full max-h-[28rem] overflow-auto rounded-lg border border-border [&_pre]:m-0! [&_pre]:w-full [&_pre]:min-w-0 [&_pre]:rounded-lg [&_pre]:p-4 [&_pre]:text-[13px] [&_pre]:leading-relaxed [&_pre]:box-border"
          // eslint-disable-next-line solid/no-innerhtml
          innerHTML={highlighted()}
        />
      )}
    </Show>
  )
}