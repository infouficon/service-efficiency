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
  /** Sends a waiting save of `key` now; resolves when every save of `key` has answered (failed ones included). */
  flush(key: string): Promise<void>;
}

interface KeySaves {
  seq: number;
  timer?: ReturnType<typeof setTimeout>;
  send?: () => void;
  chain: Promise<void>;
}

export function createLatestSaves(delayMs: number): LatestSaves {
  const keys = new Map<string, KeySaves>();

  return {
    edit(key, save, apply) {
      let k = keys.get(key);
      if (!k) {
        k = { seq: 0, chain: Promise.resolve() };
        keys.set(key, k);
      }
      const ks = k;
      const seq = ++ks.seq;
      clearTimeout(ks.timer);
      ks.send = () => {
        ks.send = undefined;
        ks.chain = ks.chain.then(async () => {
          if (seq !== ks.seq) return; // a newer value has its own save
          try {
            const reply = await save();
            if (seq === ks.seq) apply(reply);
          } catch {
            // the screen keeps what was typed; the next edit or step saves again
          }
        });
      };
      ks.timer = setTimeout(() => {
        ks.timer = undefined;
        ks.send?.();
      }, delayMs);
    },

    flush(key) {
      const ks = keys.get(key);
      if (!ks) return Promise.resolve();
      if (ks.timer) {
        clearTimeout(ks.timer);
        ks.timer = undefined;
        ks.send?.();
      }
      return ks.chain;
    },
  };
}
