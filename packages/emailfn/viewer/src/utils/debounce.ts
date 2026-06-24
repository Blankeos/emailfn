/** Utility for debouncing browser callbacks. */
export type DebouncedFunction<A extends unknown[], R> = ((...args: A) => Promise<R>) & {
  cancel: () => void
}

export function debounce<A extends unknown[], R>(
  callback: (...args: A) => R | Promise<R>,
  wait: number
): DebouncedFunction<A, R> {
  let timeoutId: number | null = null

  const debouncedFunction = ((...args: A): Promise<R> => {
    return new Promise((resolve, reject) => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId)
      }

      timeoutId = window.setTimeout(async () => {
        timeoutId = null
        try {
          const result = await callback(...args)
          resolve(result)
        } catch (error) {
          reject(error)
        }
      }, wait)
    })
  }) as DebouncedFunction<A, R>

  debouncedFunction.cancel = () => {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId)
      timeoutId = null
    }
  }

  return debouncedFunction
}
