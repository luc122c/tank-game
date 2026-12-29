export const safeJsonSerializer = {
  read<T>(value: string): T {
    try {
      return JSON.parse(value) as T
    } catch {
      return null as T
    }
  },
  write<T>(value: T): string {
    return JSON.stringify(value)
  },
}
