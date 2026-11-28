// Lokale Datenbank im Browser (IndexedDB). Daten verlassen das Gerät nicht.
'use strict';

const DB_NAME = 'pfaelzerwald-entdecker';
const DB_VERSION = 2; // v2: Speicher für geplante Routen
const STORE_TOUREN = 'touren';
const STORE_ROUTEN = 'routen';

let dbPromise = null;

function dbOeffnen() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_TOUREN)) db.createObjectStore(STORE_TOUREN, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_ROUTEN)) db.createObjectStore(STORE_ROUTEN, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function dbAktion(store, modus, fn) {
  const db = await dbOeffnen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, modus);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function speicherFuer(store) {
  return {
    alle: () => dbAktion(store, 'readonly', s => s.getAll()),
    speichern: obj => dbAktion(store, 'readwrite', s => s.put(obj)),
    loeschen: id => dbAktion(store, 'readwrite', s => s.delete(id)),
  };
}

const Touren = speicherFuer(STORE_TOUREN);
const Routen = speicherFuer(STORE_ROUTEN);
