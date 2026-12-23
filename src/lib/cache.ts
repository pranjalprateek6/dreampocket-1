/** Last answer for each address, so returning to a screen shows it at once while it refreshes. */
const cache = new Map<string, unknown>();
export const readCache = <T>(path: string) => cache.get(path) as T | undefined;
export const writeCache = (path: string, data: unknown) => void cache.set(path, data);
export const clearCache = () => cache.clear();
