import type { User } from "./example.imp"

export default function main(options: {
  title: string
  user: User
  count: number
  nested: {
    enabled: boolean
    tags: string[]
  }
}) {
  console.log(options.title)
}
