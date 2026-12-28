import crypto from 'node:crypto';

/**
 * Lightweight, Firestore-compatible in-memory store with real-time onSnapshot
 * subscriptions and serialized transactions.
 *
 * Used automatically as a zero-config fallback when Cloud Firestore is not
 * provisioned or accessible in the current runtime environment (e.g., an
 * imported Google AI Studio Build preview/deployment without Firestore enabled,
 * or local development without GCP credentials). Since AI Studio / Starter Tier
 * Cloud Run runs max=1 instance, all players share this single real-time store.
 */
export function createMemoryFirestore() {
  // Map<"collection/docId", object>
  const docs = new Map();
  // Map<"collection/docId/subcol", Array<{ id: string, data: object }>>
  const subcols = new Map();
  // Map<"collection/docId", Set<Function>>
  const docListeners = new Map();
  // Map<"collection/docId/subcol", Set<{ limit: number, cb: Function }>>
  const subcolListeners = new Map();

  let txTail = Promise.resolve();

  function cloneValue(val) {
    if (val === null || val === undefined) return val;
    if (typeof val === 'object') {
      // Convert Firestore FieldValue.serverTimestamp() sentinel to numeric ms timestamp
      if (val.constructor && val.constructor.name === 'ServerTimestampTransform') {
        return Date.now();
      }
      if (Array.isArray(val)) return val.map(cloneValue);
      const out = {};
      for (const [k, v] of Object.entries(val)) {
        if (v !== undefined) out[k] = cloneValue(v);
      }
      return out;
    }
    return val;
  }

  function makeDocSnap(id, raw) {
    const exists = raw !== undefined;
    return {
      id,
      exists,
      data() {
        return exists ? structuredClone(raw) : undefined;
      },
    };
  }

  function notifyDoc(key, id) {
    const listeners = docListeners.get(key);
    if (!listeners || listeners.size === 0) return;
    const raw = docs.get(key);
    for (const cb of [...listeners]) {
      try {
        cb(makeDocSnap(id, raw));
      } catch {
        // Ignore listener errors
      }
    }
  }

  function buildSubcolQuerySnap(subKey, limitCount = 40) {
    const list = subcols.get(subKey) || [];
    const sorted = [...list]
      .sort((a, b) => (Number(b.data.createdAt) || 0) - (Number(a.data.createdAt) || 0))
      .slice(0, limitCount);
    return {
      docs: sorted.map((item) => ({
        id: item.id,
        data: () => structuredClone(item.data),
      })),
    };
  }

  function notifySubcol(subKey) {
    const listeners = subcolListeners.get(subKey);
    if (!listeners || listeners.size === 0) return;
    for (const entry of [...listeners]) {
      try {
        entry.cb(buildSubcolQuerySnap(subKey, entry.limit));
      } catch {
        // Ignore listener errors
      }
    }
  }

  function makeSubcollectionRef(parentKey, subName) {
    const subKey = `${parentKey}/${subName}`;
    return {
      async add(data) {
        const id = `m_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const cleaned = cloneValue(data);
        if (!cleaned.createdAt || typeof cleaned.createdAt !== 'number') {
          cleaned.createdAt = Date.now();
        }
        const list = subcols.get(subKey) || [];
        list.push({ id, data: cleaned });
        if (list.length > 100) list.splice(0, list.length - 100);
        subcols.set(subKey, list);
        notifySubcol(subKey);
        return { id };
      },
      orderBy(_field, _dir = 'desc') {
        const makeQuery = (lim = 40) => ({
          limit(n) {
            return makeQuery(n);
          },
          async get() {
            return buildSubcolQuerySnap(subKey, lim);
          },
          onSnapshot(cb) {
            const entry = { limit: lim, cb };
            if (!subcolListeners.has(subKey)) subcolListeners.set(subKey, new Set());
            subcolListeners.get(subKey).add(entry);
            queueMicrotask(() => {
              if (subcolListeners.get(subKey)?.has(entry)) {
                cb(buildSubcolQuerySnap(subKey, lim));
              }
            });
            return () => {
              subcolListeners.get(subKey)?.delete(entry);
            };
          },
        });
        return makeQuery(40);
      },
    };
  }

  function makeDocRef(colName, docId) {
    const key = `${colName}/${docId}`;
    return {
      _col: colName,
      _id: docId,
      _key: key,
      async get() {
        return makeDocSnap(docId, docs.get(key));
      },
      onSnapshot(cb) {
        if (!docListeners.has(key)) docListeners.set(key, new Set());
        docListeners.get(key).add(cb);
        queueMicrotask(() => {
          if (docListeners.get(key)?.has(cb)) {
            cb(makeDocSnap(docId, docs.get(key)));
          }
        });
        return () => {
          docListeners.get(key)?.delete(cb);
        };
      },
      collection(subName) {
        return makeSubcollectionRef(key, subName);
      },
    };
  }

  function makeCollectionRef(colName) {
    const filters = [];
    let limitCount = Infinity;

    const queryObj = {
      doc(docId) {
        return makeDocRef(colName, String(docId));
      },
      where(field, op, value) {
        filters.push({ field, op, value });
        return queryObj;
      },
      limit(n) {
        limitCount = Number(n) || Infinity;
        return queryObj;
      },
      async get() {
        const prefix = `${colName}/`;
        const matched = [];
        for (const [key, raw] of docs.entries()) {
          if (!key.startsWith(prefix)) continue;
          const id = key.slice(prefix.length);
          let ok = true;
          for (const f of filters) {
            if (f.op === '==' && raw[f.field] !== f.value) {
              ok = false;
              break;
            }
          }
          if (ok) {
            matched.push({
              id,
              data: () => structuredClone(raw),
            });
          }
          if (matched.length >= limitCount) break;
        }
        return { docs: matched };
      },
    };
    return queryObj;
  }

  return {
    collection(colName) {
      return makeCollectionRef(colName);
    },
    batch() {
      const ops = [];
      return {
        set(ref, data) {
          ops.push({ type: 'set', ref, data: cloneValue(data) });
        },
        delete(ref) {
          ops.push({ type: 'delete', ref });
        },
        async commit() {
          for (const op of ops) {
            if (op.type === 'set') {
              docs.set(op.ref._key, op.data);
            } else if (op.type === 'delete') {
              docs.delete(op.ref._key);
              subcols.delete(`${op.ref._key}/messages`);
            }
          }
          for (const op of ops) {
            notifyDoc(op.ref._key, op.ref._id);
          }
        },
      };
    },
    runTransaction(fn) {
      const run = txTail.then(async () => {
        const writes = [];
        const tx = {
          async get(ref) {
            return makeDocSnap(ref._id, docs.get(ref._key));
          },
          set(ref, data) {
            writes.push({ type: 'set', ref, data: cloneValue(data) });
          },
          delete(ref) {
            writes.push({ type: 'delete', ref });
          },
        };
        const result = await fn(tx);
        for (const w of writes) {
          if (w.type === 'set') {
            docs.set(w.ref._key, w.data);
          } else if (w.type === 'delete') {
            docs.delete(w.ref._key);
            subcols.delete(`${w.ref._key}/messages`);
          }
        }
        for (const w of writes) {
          notifyDoc(w.ref._key, w.ref._id);
        }
        return result;
      });
      // Keep queue alive even if a transaction throws an expected validation error
      txTail = run.catch(() => {});
      return run;
    },
  };
}
