import { MDXContentStatic } from "@/lib/velite/mdx-renderer"
import { useParams } from "@/route-tree.gen"
import { docs } from "@velite"
import { createMemo, Show } from "solid-js"

export default function Page() {
  const params = useParams({ from: "/docs/@" })
  const slug = createMemo(() => params()["_@"])
  const doc = createMemo(() => docs.find(d => `/${d.slugAsParams}` === slug()))

  return (
    <>
      <h1>{doc()?.title}</h1>

      <div class="prose">
        <Show when={doc()?.slug} keyed>
          <MDXContentStatic code={doc()!.content} components={{}} />
        </Show>
      </div>
      <br/>
      <br/>
      <br/>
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
