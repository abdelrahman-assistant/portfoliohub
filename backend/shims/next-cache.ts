/** `next/cache` shim: the backend has no Next cache to invalidate. */
export function revalidatePath(_path?: string, _type?: 'page' | 'layout') {}
export function revalidateTag(_tag?: string) {}
export function unstable_noStore() {}
export function unstable_cache<T extends (...args: never[]) => unknown>(fn: T): T {
  return fn
}
