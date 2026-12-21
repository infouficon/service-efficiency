/**
 * SES-60: the server tells the page the moment anything changed (`GET /api/realtime/events`, server-sent events), so a list
 * refreshes at once instead of at the next poll. `onChange` is called for each `changed`; `onState(true|false)` tells whether
 * the line is open, so the caller can poll fast while it is down and only as a safety net while it is up. The browser
 * re-connects by itself; the server closes the line every 10 minutes on purpose (it signs in again then).
 */
export function openChangeStream(onChange: () => void, onState: (open: boolean) => void): () => void {
  if (typeof EventSource === 'undefined') return () => undefined;
  const source = new EventSource('/api/realtime/events', { withCredentials: true });
  source.onopen = () => onState(true);
  source.onerror = () => onState(false);
  source.addEventListener('changed', onChange);
  return () => {
    source.close();
    onState(false);
  };
}
