export interface Orderable {
  id: string;
}

/** Sabitlenenler önce (kendi içinde order'a göre), sonra order sırası, order'da olmayanlar orijinal sırayla sonda. */
export function orderPlaylists<T extends Orderable>(items: readonly T[], order: readonly string[], pins: readonly string[]): T[] {
  const pinSet = new Set(pins);
  const rank = new Map<string, number>();
  order.forEach((id, i) => { if (!rank.has(id)) rank.set(id, i); });
  const arranged = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const ra = rank.get(a.item.id);
      const rb = rank.get(b.item.id);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return a.index - b.index;
    })
    .map((x) => x.item);
  return [...arranged.filter((p) => pinSet.has(p.id)), ...arranged.filter((p) => !pinSet.has(p.id))];
}

/** `id`'yi mevcut sıralı id listesinde toIndex'e taşır; yeni tam sıra döner. */
export function moveId(ids: readonly string[], id: string, toIndex: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const next = ids.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(next.length, toIndex)), 0, id);
  return next;
}
