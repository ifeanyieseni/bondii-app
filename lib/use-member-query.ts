import { useConvexAuth, usePaginatedQuery, useQuery, type OptionalRestArgsOrSkip } from "convex/react"
import type { PaginatedQueryArgs, PaginatedQueryItem, PaginatedQueryReference } from "convex/react"
import type { FunctionArgs, FunctionReference } from "convex/server"
import { useEffect } from "react"

/** A live query for signed-in members. Waits until the sign-in is ready. */
export function useMemberQuery<Query extends FunctionReference<"query">>(
  query: Query,
  args: FunctionArgs<Query> | "skip"
) {
  const { isAuthenticated } = useConvexAuth()
  const ready = [isAuthenticated ? args : "skip"] as unknown as OptionalRestArgsOrSkip<Query>
  return useQuery(query, ...ready)
}

/**
 * A live list, a page at a time. The server leaves out people you shouldn't see,
 * which can empty a page, so this keeps loading until there is something to show.
 */
export function useMemberPages<Query extends PaginatedQueryReference>(
  query: Query,
  args: PaginatedQueryArgs<Query> | "skip",
  pageSize: number
) {
  const { isAuthenticated } = useConvexAuth()
  const { results, status, loadMore } = usePaginatedQuery(query, isAuthenticated ? args : "skip", {
    initialNumItems: pageSize,
  })
  const isShort = status === "CanLoadMore" && results.length < Math.min(pageSize, 6)

  useEffect(() => {
    if (isShort) loadMore(pageSize)
  }, [isShort, loadMore, pageSize])

  return {
    results: results as PaginatedQueryItem<Query>[],
    isLoading: status === "LoadingFirstPage" || (results.length === 0 && status !== "Exhausted"),
    hasMore: status !== "Exhausted",
    isLoadingMore: status === "LoadingMore",
    loadMore: () => loadMore(pageSize),
  }
}
