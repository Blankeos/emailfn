import { docs } from "@velite"
import { createMemo, Show } from "solid-js"
import { CopyPageButton } from "@/components/copy-page-button"
import { MDXContentStatic } from "@/lib/velite/mdx-content"
import { MDXContext } from "@/lib/velite/mdx-context"
import { useParams } from "@/route-tree.gen"

export default function Page() {
  const params = useParams({ from: "/docs/@" })
  const slug = createMemo(() => params()["_@"])
  const doc = createMemo(() => docs.find((d) => `/${d.slugAsParams}` === slug()))

  return (
    <>
      <div class="mb-5 flex items-center justify-between">
        <h1 class="font-bold text-2xl">{doc()?.title}</h1>

        <CopyPageButton markdown={doc()?.rawMarkdown ?? ""} />
      </div>

      <div class="prose">
        <Show when={doc()?.slug} keyed>
          <MDXContext>
            <MDXContentStatic code={doc()!.content} />
          </MDXContext>
        </Show>
      </div>
      <br />
      <br />
      <br />
      {/*{doc()?.content}*/}
      {/*{js}*/}
      {/*<Dynamic
        component={Function('return ' + js)()}
      />*/}

      {/*{JSON.stringify(doc()?.content)}*/}
      {/*<Dynamic
        component={Function(
          'arguments',
          doc()?.content || 'return null'
        )}
      />*/}
      {/*{doc()?.content}*/}

      {/*<Streamdown>
        {doc.content}
      </Streamdown>*/}
    </>
  )
}
