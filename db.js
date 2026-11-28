// Lokale Datenbank im Browser (IndexedDB). Daten verlassen das Gerät nicht.
'use strict';

const DB_NAME = 'pfaelzerwald-entdecker';
const DB_VERSION = 1;
const STORE_TOUREN = 'touren';

let dbPromise = null;

function dbOeffnen() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_TOUREN)) {
          db.createObjectStore(STORE_TOUREN, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function dbAktion(modus, fn) {
  const db = await dbOeffnen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TOUREN, modus);
    const req = fn(tx.objectStore(STORE_TOUREN));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const Touren = {
  alle: () => dbAktion('readonly', s => s.getAll()),
  speichern: tour => dbAktion('readwrite', s => s.put(tour)),
  loeschen: id => dbAktion('readwrite', s => s.delete(id)),
};
