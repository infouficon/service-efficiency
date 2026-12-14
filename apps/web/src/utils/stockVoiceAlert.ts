import { useEffect, useState } from 'react';

/**
 * Voice alerts (SES-54, SES-64): the people who act on a waiting order are not watching the screen, so while it waits the
 * page speaks it out, again every `STOCK_ALERT_INTERVAL_MS`, until it is taken.
 * - SES-54, stock page: an order waiting for somebody to press "start".
 * - SES-64, staff page of an account with the STOCK role (the counter with the printer): a new order sent to stock from
 *   another device, whose order sheet still has to be printed here. It stops when stock takes the order (SES keeps no
 *   "printed" mark).
 */
export const STOCK_ALERT_INTERVAL_MS = 10_000;

/** "A012" is read letter by letter and digit by digit, so "012" is not heard as "twelve". */
function spellQueue(queue: string): string {
  return queue.trim().split('').join(' ');
}

/** What the stock page says for the orders still waiting; `null` when nothing waits. One order is named, several are counted. */
export function stockAlertPhrase(waiting: { queue: string }[]): string | null {
  if (waiting.length === 0) return null;
  if (waiting.length === 1) return `ออเดอร์ ${spellQueue(waiting[0].queue)} โปรดรับงาน`;
  return `มี ${waiting.length} ออเดอร์รอรับงาน`;
}

/** SES-64: what the staff page says for new orders whose sheet waits to be printed; `null` when none. */
export function printAlertPhrase(waiting: { queue: string }[]): string | null {
  if (waiting.length === 0) return null;
  if (waiting.length === 1) return `ออเดอร์ ${spellQueue(waiting[0].queue)} รอพิมพ์ใบออเดอร์`;
  return `มี ${waiting.length} ออเดอร์รอพิมพ์ใบออเดอร์`;
}

/**
 * Speaks `phrase` now and every 10 s while it stays the same and the switch is on; `null` is silence. The switch is on by
 * default and kept on this device under `storageKey`. Browsers only allow speech after the person has touched the page,
 * so the first tap or key press anywhere unlocks it.
 */
export function useVoiceAlert(phrase: string | null, storageKey: string) {
  const [on, setOn] = useState(() => localStorage.getItem(storageKey) !== 'off');
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const unlock = () => {
      const silent = new SpeechSynthesisUtterance(' ');
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);
  useEffect(() => {
    if (!on || !phrase || !('speechSynthesis' in window)) return;
    const say = () => {
      const u = new SpeechSynthesisUtterance(phrase);
      u.lang = 'th-TH';
      window.speechSynthesis.speak(u);
    };
    say();
    const timer = window.setInterval(say, STOCK_ALERT_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
      window.speechSynthesis.cancel();
    };
  }, [on, phrase]);
  const toggle = () => {
    const next = !on;
    setOn(next);
    localStorage.setItem(storageKey, next ? 'on' : 'off');
    // the tap is the gesture browsers require before a page may speak: say something now, so it is heard working
    if (next && 'speechSynthesis' in window) {
      const hello = new SpeechSynthesisUtterance('เปิดเสียงแจ้งเตือนแล้ว');
      hello.lang = 'th-TH';
      window.speechSynthesis.speak(hello);
    }
  };
  return { on, toggle };
}
