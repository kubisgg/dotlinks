export function starParts(rating) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  return { full, half, empty: 5 - full - (half ? 1 : 0) };
}

// The feed only has the watch date, so minutes and hours come from when the entry was logged.
// The days check keeps an old film logged today from showing "2h ago".
export function timeAgo(watched, logged) {
  const today = new Date().setHours(0, 0, 0, 0);
  const days = Math.round((today - Date.parse(`${watched}T00:00`)) / 86400000);
  const hours = (Date.now() - Date.parse(logged)) / 3600000;
  if (days <= 1 && hours < 1) return `${Math.max(1, Math.floor(hours * 60))}m ago`;
  if (days <= 1 && hours < 24) return `${Math.floor(hours)}h ago`;
  if (days <= 0) return "today";
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

// Resolves to the film, or null when there is no request, it fails, or it
// takes longer than ms.
export function filmWithin(request, ms) {
  if (!request) return Promise.resolve(null);
  let timer;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(resolve, ms, null);
  });
  return Promise.race([request.catch(() => null), deadline]).finally(() =>
    clearTimeout(timer),
  );
}
