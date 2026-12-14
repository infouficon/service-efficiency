/**
 * D207: saves of something being typed into (an order's selection), so that the newest value always wins.
 *
 * One save per keystroke raced: replies came back out of order and an older reply put back what had already been typed
 * over (4900 became 49), and the database could end on the older value too. Here the saves of one key go one at a
 * time, only the newest value is sent once typing pauses for `delayMs`, and a reply is applied only when nothing newer
 * was typed since.
 */
export interface LatestSaves {
  /** A new value of `key`: `save` sends it once typing pauses, `apply` takes its reply if it is still the newest. */
  edit<R>(key: string, save: () => Promise<R>, apply: (reply: R) => void): void;
  /**
   * Before a step that relies on what the server holds: sends a waiting save now (or the newest one again if it
   * failed) and waits for every save of `key`. Rejects with the save's error when the newest value could not be saved.
   */
  flush(key: string): Promise<void>;
  /** Sends every waiting save now (the page is being hidden or closed). */
  sendAll(): void;
}

interface KeySaves {
  seq: number;
  timer?: ReturnType<typeof setTimeout>;
  send?: () => void;
  /** the newest value's save failed: sending it again */
  retry?: () => void;
  error?: unknown;
  chain: Promise<void>;
}

export function createLatestSaves(delayMs: number): LatestSaves {
  const keys = new Map<string, KeySaves>();

  const sendNow = (ks: KeySaves) => {
    if (!ks.timer) return;
    clearTimeout(ks.timer);
    ks.timer = undefined;
    ks.send?.();
  };

  return {
    edit(key, save, apply) {
      let k = keys.get(key);
      if (!k) {
        k = { seq: 0, chain: Promise.resolve() };
        keys.set(key, k);
      }
      const ks = k;
      const seq = ++ks.seq;
      ks.retry = undefined;
      ks.error = undefined;
      clearTimeout(ks.timer);
      const send = () => {
        ks.send = undefined;
        ks.chain = ks.chain.then(async () => {
          if (seq !== ks.seq) return; // a newer value has its own save
          try {
            const reply = await save();
            if (seq === ks.seq) {
              ks.retry = undefined;
              ks.error = undefined;
              apply(reply);
            }
          } catch (err) {
            // the screen keeps what was typed; the next edit, step or confirm sends it again
            if (seq === ks.seq) {
              ks.retry = send;
              ks.error = err;
            }
          }
        });
      };
      ks.send = send;
      ks.timer = setTimeout(() => {
        ks.timer = undefined;
        ks.send?.();
      }, delayMs);
    },

    async flush(key) {
      const ks = keys.get(key);
      if (!ks) return;
      sendNow(ks);
      const retry = ks.retry;
      if (retry) {
        ks.retry = undefined;
        retry();
      }
      await ks.chain;
      if (ks.retry) throw ks.error instanceof Error ? ks.error : new Error('บันทึกข้อมูลออเดอร์ไม่สำเร็จ กรุณาลองใหม่');
    },

    sendAll() {
      for (const ks of keys.values()) sendNow(ks);
    },
  };
}
