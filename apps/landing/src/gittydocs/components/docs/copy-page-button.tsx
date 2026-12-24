import { useClipboard } from "bagon-hooks"
import {
  IconAnthropic,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconMarkdownLine,
  IconOpenAI,
} from "@/assets/icons"
import { Button } from "@/components/ui/button"
import { DropdownMenuComp } from "@/components/ui/dropdown-menu"

export function CopyPageButton(props: { markdown: string }) {
  const { copied, copy } = useClipboard()
  return (
    <div class="flex shrink-0 gap-px">
      <Button
        variant="secondary"
        size="sm"
        class="w-[7.5rem] shrink-0 justify-start gap-2 rounded-r-none"
        onClick={() => copy(props.markdown)}
      >
        {copied() ? <IconCheck class="size-4 shrink-0" /> : <IconCopy class="size-4 shrink-0" />}
        <span class="w-[70px] text-left">{copied() ? "Copied!" : "Copy page"}</span>
      </Button>
      <DropdownMenuComp
        triggerProps={{ class: "flex rounded-r-lg", "aria-label": "More ways to use this page" }}
        options={[
          {
            type: "item",
            itemDisplay: (
              <span class="flex items-center gap-2.5">
                <IconMarkdownLine class="size-4 shrink-0" /> Copy page as Markdown for LLMs
              </span>
            ),
            itemOnSelect: () => {
              copy(props.markdown || "")
            },
          },
          {
            type: "item",
            itemDisplay: (
              <span class="flex items-center gap-2.5">
                <IconOpenAI class="size-4 shrink-0" /> Open in ChatGPT
              </span>
            ),
            itemOnSelect: () => {
              window.open(
                `https://chatgpt.com/?hints=search&prompt=Read+from+${encodeURIComponent(window.location.href)}+so+I+can+ask+questions+about+it.`,
                "_blank"
              )
            },
          },
          {
            type: "item",
            itemDisplay: (
              <span class="flex items-center gap-2.5">
                <IconAnthropic class="size-4 shrink-0" /> Open in Claude
              </span>
            ),
            itemOnSelect: () => {
              window.open(
                `https://claude.ai/new?q=Read%20from%20${encodeURIComponent(window.location.href)}%20so%20I%20can%20ask%20questions%20about%20it.`,
                "_blank"
              )
            },
          },
        ]}
      >
        <Button as="div" size="sm" variant="secondary" class="w-9 shrink-0 rounded-l-none px-0!">
          <IconChevronDown class="size-4 shrink-0" />
        </Button>
      </DropdownMenuComp>
    </div>
  )
}
