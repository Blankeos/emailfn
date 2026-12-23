// Written by Carlo, (it's not shadcn).
/** biome-ignore-all lint/a11y/useKeyWithClickEvents: tree rows are buttons; folder rows toggle on click */
/** biome-ignore-all lint/a11y/noStaticElementInteractions: tree wrapper has no click handler */
// It's a very very simpler implementation of @headless-tree/react.
// Less boilerplate, much simpler features (i.e. no dragging), much easier to use for our usecase

import { type Accessor, createEffect, createResource, createSignal, For, Show } from "solid-js"
import { createStore } from "solid-js/store"
import { IconFileTextSpark, IconFolder, IconFolderOpen, IconLoading } from "../assets/icons"
import { cn } from "../utils/cn"

export const _generatePlaceholderData = (): FileNode<unknown> => {
  return {
    name: "root",
    type: "folder",
    path: "/",
    children: [
      {
        name: "amalg",
        type: "folder",
        path: "/amalg",
        children: [
          {
            name: "commodities_v1",
            type: "folder",
            path: "/amalg/commodities_v1",
            children: [
              {
                name: "api_commodities_v1_Aluminum.zip",
                type: "file",
                path: "/amalg/commodities_v1/api_commodities_v1_Aluminum.zip",
              },
              {
                name: "api_commodities_v1_Coal.zip",
                type: "file",
                path: "/amalg/commodities_v1/api_commodities_v1_Coal.zip",
              },
              {
                name: "api_commodities_v1_Coke.zip",
                type: "file",
                path: "/amalg/commodities_v1/api_commodities_v1_Coke.zip",
              },
            ],
          },
          {
            name: "gics_v1",
            type: "folder",
            path: "/amalg/gics_v1",
            children: [],
          },
          {
            name: "sach",
            type: "folder",
            path: "/amalg/sach",
            children: [],
          },
        ],
      },
      {
        name: "basic_v1",
        type: "folder",
        path: "/basic_v1",
        children: [],
      },
      {
        name: "basic_v1_old",
        type: "folder",
        path: "/basic_v1_old",
        children: [],
      },
      {
        name: "brightdata",
        type: "folder",
        path: "/brightdata",
        children: [
          {
            name: "daily_files",
            type: "folder",
            path: "/brightdata/daily_files",
            children: [],
          },
        ],
      },
    ],
  }
}

export interface FileNode<TMeta> {
  name: string
  type: "file" | "folder"
  path: string
  /** Note: can be stale when inside functions like `onFolderClick` */
  children?: FileNode<TMeta>[]
  /** Note: can be stale when inside functions like `onFolderClick` */
  content?: string
  /** Note: can be stale when inside functions like `onFolderClick` */
  language?: string
  /** Note: can be stale when inside functions like `onFolderClick` */
  metadata?: TMeta
}

export const useSimpleFileTree = <TMeta,>(params: {
  query?: {
    /**
     * The path that will be used to query the file structure. Whenever this changes, the queryFn will be called.
     * You should maybe pass "/" if this is the root.
     */
    queryInputPath: string
    /** @param queryInputPath - the same path you passed. */
    queryFn: (queryInputPath: string) => Promise<FileNode<TMeta>[]>
    enabled?: boolean
  }
}) => {
  const [fileStructure, setFileStructure] = createStore<FileNode<TMeta>>({
    name: "root",
    path: "/",
    type: "folder",
    children: [],
  })
  /**
   * The currently selected file or folder node.
   * 📢 NOTE on STALE VALUES: The `children` property of this node might be outdated if the folder's children have been dynamically loaded/updated
   * after this node was selected, as the state only stores the node at the time of selection.
   * Use `findNodeByPath` on the `fileStructure` to get the most up-to-date version of the node.
   */
  const [selectedNode, setSelectedNode] = createSignal<FileNode<TMeta> | null>(null)
  const [expandedFolders, setExpandedFolders] = createSignal<Set<string>>(new Set())
  // Paths with a fetch currently in flight
  const [loadingPaths, setLoadingPaths] = createSignal<Set<string>>(new Set())

  const findNodeByPath = (targetPath: string): FileNode<TMeta> | undefined => {
    if (!fileStructure) {
      return undefined
    }

    const traverse = (node: FileNode<TMeta>): FileNode<TMeta> | undefined => {
      if (node.path === targetPath) {
        return node
      }

      if (node.children) {
        for (const child of node.children) {
          const found = traverse(child)
          if (found) {
            return found
          }
        }
      }
      return undefined
    }

    return traverse(fileStructure)
  }

  const getBreadcrumbs = (targetPath: string): FileNode<TMeta>[] => {
    if (!fileStructure) return []

    const breadcrumbs: FileNode<TMeta>[] = []
    const targetParts = targetPath.split("/").filter(Boolean)
    let current: FileNode<TMeta> | undefined = fileStructure

    // Always include root if path starts with "/"
    if (targetPath.startsWith("/")) {
      breadcrumbs.push(fileStructure)
    }

    for (let i = 0; i < targetParts.length; i++) {
      const part = targetParts[i]
      if (!current || !current.children) break

      const child: any = current.children.find((c) => c.name === part)
      if (child) {
        breadcrumbs.push(child)
        current = child
      } else {
        break
      }
    }

    return breadcrumbs
  }

  const toggleFolder = (path: string) => {
    setExpandedFolders((prevExpandedFolders) => {
      const newSet = new Set(prevExpandedFolders)
      if (newSet.has(path)) {
        newSet.delete(path)
      } else {
        newSet.add(path)
      }
      return newSet
    })
  }

  // New function to manage loading paths
  const setLoadingPath = (path: string, isLoading: boolean) => {
    setLoadingPaths((prevLoadingPaths) => {
      const newSet = new Set(prevLoadingPaths)
      if (isLoading) {
        newSet.add(path)
      } else {
        newSet.delete(path)
      }
      return newSet
    })
  }

  const updateFileStructureChildren = (parentPath: string, newChildren: FileNode<TMeta>[]) => {
    setFileStructure((prevStructure) => {
      // If no initial structure, this is the first load.
      // For the initial query, if prevStructure is undefined and parentPath is the root (""),
      // we create the initial root node with the provided children.
      if (!prevStructure) {
        // Assuming parentPath will be "" for the initial root query
        return {
          name: "root", // Default name for the virtual root node
          type: "folder",
          path: parentPath, // The root path is assumed to be ""
          children: newChildren,
        }
      }

      const findAndUpdate = (node: FileNode<TMeta>): FileNode<TMeta> => {
        // Check if the current node is the target parent folder.
        // The root path is now consistently ""
        const isTargetNode = node.path === parentPath

        if (isTargetNode && node.type === "folder") {
          // Found the parent folder, update its children.
          return { ...node, children: newChildren }
        }

        // If the node has children, recursively search within them.
        if (node.children) {
          return {
            ...node,
            children: node.children.map(findAndUpdate),
          }
        }

        // Return the node as is if no match or no children to traverse.
        return node
      }

      return findAndUpdate(prevStructure)
    })
  }

  // Use createResource for the initial file structure load
  const [queryData, { refetch }] = createResource(
    () => (params.query?.enabled === false ? undefined : params.query?.queryInputPath),
    async (queryInputPath) => {
      if (!params.query?.queryFn) {
        // This case indicates a missing queryFn, which `enabled` should prevent or be handled by the caller.
        throw new Error("queryFn is not provided for initial file structure fetch.")
      }

      setLoadingPath(queryInputPath, true)

      try {
        const queryResult = await params.query.queryFn(queryInputPath)
        return {
          queryInputPath,
          queryResult,
        }
      } finally {
        setLoadingPath(queryInputPath, false)
      }
    }
  )
  // Like onSuccess: So that even if query is from cache, it will still sync to the fileStructure state.
  createEffect(() => {
    if (queryData()) {
      updateFileStructureChildren(queryData()!.queryInputPath, queryData()!.queryResult)
    }
  })

  return {
    fileStructure,
    setInitialFileStructure: setFileStructure,
    /** 📢 NOTE: CAN BE STALE. The children can be stale, but the path is never, so just use findNodeByPath to get the up-to-date. */
    selectedNode,
    setSelectedNode,
    expandedFolders,
    setExpandedFolders,
    toggleFolder,
    loadingPaths,
    setLoadingPath,
    findNodeByPath,
    getBreadcrumbs,
    queryData,
    refetch,
  }
}

function isAString(string?: string | null): string is string {
  return typeof string === "string"
}

export const SimpleFileTree = <TMeta,>(props: {
  initialNode: FileNode<TMeta> | undefined
  expandedFolders: Accessor<Set<string>>
  loadingPaths: Accessor<Set<string>>
  toggleFolder: (path: string) => void

  selectedNode: Accessor<FileNode<TMeta> | null>
  setSelectedNode: (node: FileNode<TMeta> | null) => void

  onFolderClick?: (node: FileNode<TMeta>) => void
  onFolderOrFileSelect?: (node: FileNode<TMeta>) => void

  displayFiles?: boolean
  showRoot?: boolean

  // Only used recursively inside this component.
  _depth?: number
}) => {
  const depth = () => props._depth ?? 0
  const showRoot = () => props.showRoot ?? false
  const leftOffset = () => (props.showRoot === false ? -12 : 0)

  const isRoot = () => depth() === 0
  const isExpanded = () =>
    isAString(props.initialNode?.path)
      ? props.expandedFolders().has(props.initialNode!.path)
      : false
  const isLoading = () =>
    isAString(props.initialNode?.path) ? props.loadingPaths().has(props.initialNode!.path) : false
  const isSelected = () => props.selectedNode()?.path === props.initialNode?.path

  return (
    <div class="w-full">
      <Show when={!isRoot() || showRoot()}>
        <button
          type="button"
          data-sidebar-row="true"
          data-sidebar-path={props.initialNode?.path}
          aria-expanded={props.initialNode?.type === "folder" ? isExpanded() : undefined}
          aria-current={props.initialNode?.type === "file" && isSelected() ? "true" : undefined}
          title={props.initialNode?.path}
          class={cn(
            "flex w-full min-w-max shrink-0 cursor-pointer items-center gap-2 rounded-md border border-transparent px-2 py-2.5 text-left transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99] md:py-1.5",
            isSelected() && "border-border bg-foreground text-background hover:bg-foreground/90"
          )}
          style={{ "padding-left": `${leftOffset() + depth() * 12 + 8}px` }}
          onKeyDown={(e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || props.initialNode?.type !== "folder") return
            if (e.key === "ArrowRight" && !isExpanded()) {
              e.preventDefault()
              props.toggleFolder(props.initialNode.path)
            } else if (e.key === "ArrowLeft" && isExpanded()) {
              e.preventDefault()
              props.toggleFolder(props.initialNode.path)
            }
          }}
          onClick={() => {
            if (props.initialNode) {
              props.onFolderOrFileSelect?.(props.initialNode)

              if (props.initialNode.type === "folder") {
                if (!isRoot() || showRoot()) {
                  props.toggleFolder(props.initialNode.path)
                }
                props.onFolderClick?.(props.initialNode)
              }
            }
          }}
        >
          <Show
            when={props.initialNode?.type === "folder"}
            fallback={
              <>
                <IconFileTextSpark class="size-4 shrink-0" />
              </>
            }
          >
            <Show when={isExpanded()} fallback={<IconFolder class="size-4 shrink-0" />}>
              <IconFolderOpen class="size-4 shrink-0" />
            </Show>
          </Show>
          <Show when={isLoading()}>
            <IconLoading class="h-3 w-3 shrink-0" />
          </Show>
          <span class="shrink-0 select-none whitespace-nowrap text-[13px]">
            {props.initialNode?.name}
          </span>
        </button>
      </Show>
      <Show when={props.initialNode?.type === "folder" && (isExpanded() || isRoot())}>
        <div>
          <Show
            when={props.initialNode?.children && props.initialNode.children.length > 0}
            fallback={
              <div
                class="select-none whitespace-nowrap px-2 py-1 text-muted-foreground text-xs italic"
                style={{
                  "padding-left": `${(depth() + (isRoot() && !showRoot() ? 0 : 1)) * 12 + 8}px`,
                }}
              >
                {isLoading() ? "Fetching contents..." : "Empty"}
              </div>
            }
          >
            <For
              each={props.initialNode?.children?.filter((child) => {
                if (props.displayFiles === false && child.type === "file") {
                  return false
                }
                return true
              })}
            >
              {(child) => (
                <SimpleFileTree
                  initialNode={child}
                  _depth={depth() + 1}
                  expandedFolders={props.expandedFolders}
                  loadingPaths={props.loadingPaths}
                  toggleFolder={props.toggleFolder}
                  onFolderClick={props.onFolderClick}
                  selectedNode={props.selectedNode}
                  setSelectedNode={props.setSelectedNode}
                  onFolderOrFileSelect={props.onFolderOrFileSelect}
                  displayFiles={props.displayFiles}
                  showRoot={showRoot()}
                />
              )}
            </For>
          </Show>
        </div>
      </Show>
    </div>
  )
}

export const SimpleFileTreeLoading = () => {
  return (
    <div class="space-y-1">
      {/* Level 0 */}
      <div
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1"
        style={{ "padding-left": `8px` }}
      >
        <div class="h-4 w-4 shrink-0 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />{" "}
        {/* Icon placeholder */}
        <div class="h-4 w-32 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />{" "}
        {/* Text placeholder */}
      </div>
      {/* Level 1 */}
      <div
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1"
        style={{ "padding-left": `${1 * 12 + 8}px` }}
      >
        <div class="h-4 w-4 shrink-0 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
        <div class="h-4 w-28 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
      </div>
      <div
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1"
        style={{ "padding-left": `${1 * 12 + 8}px` }}
      >
        <div class="h-4 w-4 shrink-0 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
        <div class="h-4 w-24 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
      </div>
      {/* Level 2 */}
      <div
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1"
        style={{ "padding-left": `${2 * 12 + 8}px` }}
      >
        <div class="h-4 w-4 shrink-0 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
        <div class="h-4 w-20 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
      </div>
      <div
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1"
        style={{ "padding-left": `${2 * 12 + 8}px` }}
      >
        <div class="h-4 w-4 shrink-0 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
        <div class="h-4 w-24 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
      </div>
      {/* Level 1 again */}
      <div
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1"
        style={{ "padding-left": `${1 * 12 + 8}px` }}
      >
        <div class="h-4 w-4 shrink-0 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
        <div class="h-4 w-32 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
      </div>
      <div
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1"
        style={{ "padding-left": `${1 * 12 + 8}px` }}
      >
        <div class="h-4 w-4 shrink-0 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
        <div class="h-4 w-20 animate-pulse rounded-sm bg-gray-200 dark:bg-gray-700" />
      </div>
    </div>
  )
}
