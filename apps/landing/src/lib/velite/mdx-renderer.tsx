import { run, runSync } from "@mdx-js/mdx"
import { createRenderEffect, createSignal, type JSX } from "solid-js"

// import * as runtime from 'solid-js/h/jsx-runtime' // This isn't isomorphic.
import * as runtime from "solid-jsx" // This is isomorphic.

interface MDXProps {
  code: string
  components?: Record<string, any>
}

export const MDXContent = (props: MDXProps): JSX.Element => {
  const [mdxModule, setMdxModule] = createSignal<any>()

  createRenderEffect(() => {
    ;(async () => {
      setMdxModule(await run(props.code, { ...(runtime as any), baseUrl: import.meta.url }))
    })()

    console.log("runs on server")
  })

  const Content = () => mdxModule()?.default || (() => null)

  return Content as unknown as JSX.Element
}

export const MDXContentStatic = (props: MDXProps): JSX.Element => {
  const mdxModule = runSync(props.code, { ...(runtime as any), baseUrl: import.meta.url })

  const Content = () => mdxModule.default || (() => null)

  return Content as unknown as JSX.Element
  // return <Content />
}
