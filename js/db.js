// db.js – DLSS v2.0 IndexedDB layer
const DB_NAME = 'dlss_v2';
const DB_VERSION = 2;
let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (db) { resolve(db); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      // Projects
      if (!d.objectStoreNames.contains('projects')) {
        const ps = d.createObjectStore('projects', { keyPath: 'id', autoIncrement: true });
        ps.createIndex('projectNo', 'projectNo', { unique: false });
      }
      // Routes (NEW in v2)
      if (!d.objectStoreNames.contains('routes')) {
        const rs = d.createObjectStore('routes', { keyPath: 'id', autoIncrement: true });
        rs.createIndex('projectId',     'projectId',     { unique: false });
        rs.createIndex('parentRouteId', 'parentRouteId', { unique: false });
      }
      // Poles
      if (!d.objectStoreNames.contains('poles')) {
        const pol = d.createObjectStore('poles', { keyPath: 'id', autoIncrement: true });
        pol.createIndex('routeId',   'routeId',   { unique: false });
        pol.createIndex('projectId', 'projectId', { unique: false });
        pol.createIndex('sequence',  'sequence',  { unique: false });
      }
      // Guys (NEW in v2 – separate store for manual override support)
      if (!d.objectStoreNames.contains('guys')) {
        const gs = d.createObjectStore('guys', { keyPath: 'id', autoIncrement: true });
        gs.createIndex('poleId',    'poleId',    { unique: false });
        gs.createIndex('projectId', 'projectId', { unique: false });
      }
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror  = () => reject(req.error);
  });
}

function dbGetAll(store, indexName, indexValue) {
  return openDB().then(d => new Promise((res, rej) => {
    const tx  = d.transaction(store, 'readonly');
    const os  = tx.objectStore(store);
    const req = (indexName && indexValue !== undefined)
      ? os.index(indexName).getAll(indexValue)
      : os.getAll();
    req.onsuccess = () => res(req.result);
    req.onerror   = () => rej(req.error);
  }));
}
function dbGet(store, id) {
  return openDB().then(d => new Promise((res, rej) => {
    const req = d.transaction(store, 'readonly').objectStore(store).get(id);
    req.onsuccess = () => res(req.result);
    req.onerror   = () => rej(req.error);
  }));
}
function dbPut(store, obj) {
  return openDB().then(d => new Promise((res, rej) => {
    const req = d.transaction(store, 'readwrite').objectStore(store).put(obj);
    req.onsuccess = () => res(req.result);
    req.onerror   = () => rej(req.error);
  }));
}
function dbDelete(store, id) {
  return openDB().then(d => new Promise((res, rej) => {
    const req = d.transaction(store, 'readwrite').objectStore(store).delete(id);
    req.onsuccess = () => res();
    req.onerror   = () => rej(req.error);
  }));
}

const ProjectsDB = {
  getAll: ()    => dbGetAll('projects'),
  get:    (id)  => dbGet('projects', id),
  save:   (obj) => dbPut('projects', obj),
  delete: (id)  => dbDelete('projects', id)
};

const RoutesDB = {
  getByProject: (pid)  => dbGetAll('routes', 'projectId', pid),
  getChildren:  (rid)  => dbGetAll('routes', 'parentRouteId', rid),
  get:          (id)   => dbGet('routes', id),
  save:         (obj)  => dbPut('routes', obj),
  delete:       (id)   => dbDelete('routes', id)
};

const PolesDB = {
  getByRoute:   (rid)  => dbGetAll('poles', 'routeId', rid),
  getByProject: (pid)  => dbGetAll('poles', 'projectId', pid),
  get:          (id)   => dbGet('poles', id),
  save:         (obj)  => dbPut('poles', obj),
  delete:       (id)   => dbDelete('poles', id)
};

const GuysDB = {
  getByPole:    (pid)  => dbGetAll('guys', 'poleId', pid),
  getByProject: (pid)  => dbGetAll('guys', 'projectId', pid),
  get:          (id)   => dbGet('guys', id),
  save:         (obj)  => dbPut('guys', obj),
  delete:       (id)   => dbDelete('guys', id)
};
