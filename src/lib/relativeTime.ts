export function formatRelativeTime(ts: number, now = Date.now()): string {
  if (!Number.isFinite(ts) || !Number.isFinite(now)) return '';
  const sec = Math.max(0, Math.floor((now - ts) / 1000));
  if (sec < 60) return 'az önce';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} dk önce`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} sa önce`;
  const day = Math.floor(hour / 24);
  if (day < 7) return `${day} gün önce`;
  return new Date(ts).toLocaleDateString('tr-TR');
}
