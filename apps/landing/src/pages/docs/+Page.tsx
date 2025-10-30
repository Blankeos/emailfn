import getTitle from "@/utils/get-title"
import { For } from "solid-js"
import { useMetadata } from "vike-metadata-solid"
import { usePageContext } from "vike-solid/usePageContext"
import { docs } from "../../../.velite"

export default function Page() {
  const pageContext = usePageContext()
  const slug = pageContext.routeParams["*"] || ""
  const doc = docs.find((d) => d.slugAsParams === slug)

  if (doc) {
    useMetadata({
      title: getTitle(doc.title),
    })

    // Render the doc content
    const module = eval(`(${doc.content})`)
    const Content = module.default

    return (
      <div class="mx-auto max-w-4xl p-6">
        <Content />
      </div>
    )
  } else {
    // Render the index page
    useMetadata({
      title: getTitle("Documentation"),
    })

    return (
      <div class="max-w-4xl space-y-8">
        <div>
          <h1 class="scroll-m-20 text-4xl font-extrabold tracking-tight lg:text-5xl">
            EmailMaker Documentation
          </h1>
          <p class="leading-7 [&:not(:first-child)]:mt-6">
            EmailMaker is a powerful CLI tool for developing and testing email templates using
            TypeScript/JavaScript functions.
          </p>
        </div>

        <section>
          <h2 class="scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">
            Overview
          </h2>
          <p class="leading-7 [&:not(:first-child)]:mt-6">
            EmailMaker provides a local development server with hot reload and a web interface for
            previewing your email templates. Templates are written as simple functions that return
            HTML strings.
          </p>
        </section>

        <section>
          <h2 class="scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">
            Key Features
          </h2>
          <ul class="my-6 ml-6 list-disc [&>li]:mt-2">
            <li>Hot reload for instant preview</li>
            <li>Web-based interface with Solid.js</li>
            <li>TypeScript/JavaScript support</li>
            <li>Storyboard-like experience for template development</li>
            <li>Registry of copy-pasteable templates</li>
          </ul>
        </section>

        <section>
          <h2 class="scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">
            Quick Start
          </h2>
          <p class="leading-7 [&:not(:first-child)]:mt-6">
            Get started with the main command:
          </p>
          <div class="my-6 w-full overflow-y-auto rounded-md border">
            <pre class="mt-0 p-4">
              <code>emailmaker dev</code>
            </pre>
          </div>
          <p class="leading-7 [&:not(:first-child)]:mt-6">
            This starts the development server at <code class="relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm">localhost:3333</code> with templates loaded
            from the <code class="relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm">./emails</code> directory.
          </p>
        </section>

        <section>
          <h2 class="scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">
            Navigation
          </h2>
          <ul class="my-6 ml-6 space-y-2 list-none">
            <For each={docs}>
              {(doc) => (
                <li>
                  <a
                    href={`/docs/${doc.slugAsParams}`}
                    class="text-primary underline-offset-4 hover:underline"
                  >
                    {doc.title}
                  </a>
                </li>
              )}
            </For>
          </ul>
        </section>
      </div>
    )
  }
}
