import { useClipboard } from "bagon-hooks"
import {
  IconCheck,
  IconChevronDown,
  IconClaude,
  IconCopy,
  IconMarkdownLine,
  IconOpenAI,
} from "@/assets/icons"
import { Button } from "./ui/button"
import { DropdownMenuComp } from "./ui/dropdown-menu"

export function CopyPageButton(props: { markdown: string }) {
  const { copied, copy } = useClipboard()
  return (
    <div class="flex rounded-lg bg-black/10 p-[1.5px]">
      <Button
        variant="secondary"
        size="sm"
        class="h-[28px] rounded-r-none"
        onClick={() => copy(props.markdown)}
      >
        {copied() ? <IconCheck /> : <IconCopy />}
        {copied() ? "Copied!" : "Copy page"}
      </Button>
      <DropdownMenuComp
        options={[
          {
            type: "item",
            itemDisplay: (
              <span class="flex items-center gap-1">
                <IconMarkdownLine /> Copy page as Markdown for LLMs
              </span>
            ),
            // itemTip: <IconFileTextSpark />,
            itemOnSelect: () => {
              copy(props.markdown || "")
            },
          },
          {
            type: "item",
            itemDisplay: (
              <span class="flex items-center gap-1">
                <IconOpenAI /> Open in ChatGPT
              </span>
            ),
            // itemTip: <IconArrowUpRight />,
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
              <span class="flex items-center gap-1">
                <IconClaude /> Open in Claude
              </span>
            ),
            // itemTip: <IconArrowUpRight />,
            itemOnSelect: () => {
              window.open(
                `https://claude.ai/new?q=Read%20from%20${encodeURIComponent(window.location.href)}%20so%20I%20can%20ask%20questions%20about%20it.`,
                "_blank"
              )
            },
          },
        ]}
      >
        <Button as="div" size="icon" variant="secondary" class="size-[28px] rounded-l-none">
          <IconChevronDown class="size-4" />
        </Button>
      </DropdownMenuComp>
    </div>
  )
}
