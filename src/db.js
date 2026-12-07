/**
 * Base local de Parques y Jardines.
 * En la aplicación de escritorio se usa SQLite. Si no está disponible,
 * los registros se guardan en IndexedDB del mismo equipo.
 */

import { LOCALIDADES_VALLE } from './data/localidades-valle.js';
import { normalizarTexto } from './ui.js';

const DB_NAME = 'sqlite:parques_jardines.db';
const IDB_NAME = 'parques_jardines_idb';
const IDB_VERSION = 1;
const IDB_STORES = ['podas', 'pipas', 'localidades'];

const ESTATUS = ['Pendiente', 'Programado', 'Realizado'];

let sqlite = null;
let sqliteListo = false;
let idbPromise = null;
let listo = null;

export function generateUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function normalizarEstatus(value) {
  const texto = String(value || '').trim().toLowerCase();
  return ESTATUS.find((item) => item.toLowerCase() === texto) || 'Pendiente';
}

export function normalizarTipo(value) {
  return String(value || '').trim() === 'Comunidad' ? 'Comunidad' : 'Cabecera municipal';
}

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

function getIDB() {
  if (!idbPromise) {
    idbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of IDB_STORES) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return idbPromise;
}

async function idbPut(store, record) {
  try {
    const db = await getIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    return true;
  } catch (err) {
    console.warn(`[IDB] put ${store}:`, err);
    return false;
  }
}

async function idbGetAll(store) {
  try {
    const db = await getIDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch (err) {
    console.warn(`[IDB] getAll ${store}:`, err);
    return [];
  }
}

async function idbDelete(store, id) {
  try {
    const db = await getIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch (err) {
    console.warn(`[IDB] delete ${store}:`, err);
    return false;
  }
}

async function crearTablas() {
  const sentencias = [
    `CREATE TABLE IF NOT EXISTS podas (
      id TEXT PRIMARY KEY,
      numero_permiso TEXT,
      cantidad_arboles INTEGER NOT NULL DEFAULT 1,
      nombre_solicitante TEXT NOT NULL,
      telefono TEXT,
      direccion TEXT NOT NULL,
      fecha_recepcion TEXT NOT NULL,
      fecha_programada TEXT,
      estatus TEXT NOT NULL,
      observaciones TEXT,
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS pipas (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      telefono TEXT,
      direccion TEXT NOT NULL,
      tipo_localidad TEXT,
      colonia_comunidad TEXT,
      fecha_solicitud TEXT NOT NULL,
      fecha_programada TEXT,
      estatus TEXT NOT NULL,
      observaciones TEXT,
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS localidades (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      tipo TEXT NOT NULL,
      created_at TEXT,
      updated_at TEXT
    );`,
  ];
  for (const query of sentencias) {
    await sqlite.execute(query);
  }
}

async function boot() {
  const invoke = window.__TAURI__?.core?.invoke;
  if (typeof invoke === 'function') {
    try {
      const dbPath = await invoke('plugin:sql|load', { db: DB_NAME, options: {} });
      sqlite = {
        execute(query, values = []) {
          return invoke('plugin:sql|execute', { db: dbPath, query, values });
        },
        select(query, values = []) {
          return invoke('plugin:sql|select', { db: dbPath, query, values });
        },
      };
      await crearTablas();
      sqliteListo = true;
    } catch (err) {
      console.warn('[DB] SQLite no disponible, se usa el respaldo local:', err);
      sqliteListo = false;
      sqlite = null;
    }
  }
  await getIDB();
}

export function initDatabase() {
  if (!listo) listo = boot();
  return listo;
}

function ordenarAgenda(rows, fechaBase) {
  const rango = { Pendiente: 0, Programado: 1, Realizado: 2 };
  return rows.slice().sort((a, b) => {
    const ra = rango[a.estatus] ?? 9;
    const rb = rango[b.estatus] ?? 9;
    if (ra !== rb) return ra - rb;
    const da = a.fecha_programada || a[fechaBase] || '';
    const db = b.fecha_programada || b[fechaBase] || '';
    if (ra === 2) return db.localeCompare(da);
    return da.localeCompare(db);
  });
}

async function guardar(tabla, record, sql, values) {
  let sqliteOk = false;
  if (sqliteListo) {
    try {
      await sqlite.execute(sql, values);
      sqliteOk = true;
    } catch (err) {
      console.error(`[DB] No se pudo guardar en ${tabla}:`, err);
    }
  }
  const idbOk = await idbPut(tabla, record);
  if (!sqliteOk && !idbOk) {
    throw new Error('No se pudo guardar el registro.');
  }
  return record;
}

async function listar(tabla, ordenar) {
  if (sqliteListo) {
    try {
      const rows = await sqlite.select(`SELECT * FROM ${tabla};`);
      if (Array.isArray(rows)) return ordenar(rows);
    } catch (err) {
      console.error(`[DB] No se pudo leer ${tabla}:`, err);
    }
  }
  return ordenar(await idbGetAll(tabla));
}

async function borrar(tabla, id) {
  if (sqliteListo) {
    try {
      await sqlite.execute(`DELETE FROM ${tabla} WHERE id = $1;`, [id]);
    } catch (err) {
      console.error(`[DB] No se pudo eliminar en ${tabla}:`, err);
    }
  }
  await idbDelete(tabla, id);
}

function podaRecord(data, id) {
  const cantidad = parseInt(data.cantidad_arboles ?? data.cantidadArboles, 10);
  return {
    id,
    numero_permiso: normalizarTexto(data.numero_permiso ?? data.numeroPermiso, true),
    cantidad_arboles: Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 1,
    nombre_solicitante: normalizarTexto(data.nombre_solicitante ?? data.nombreSolicitante, true),
    telefono: normalizarTexto(data.telefono, true),
    direccion: normalizarTexto(data.direccion, true),
    fecha_recepcion: String(data.fecha_recepcion ?? data.fechaRecepcion ?? '').trim(),
    fecha_programada: String(data.fecha_programada ?? data.fechaProgramada ?? '').trim(),
    estatus: normalizarEstatus(data.estatus),
    observaciones: normalizarTexto(data.observaciones, true),
    created_at: data.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function savePoda(data) {
  const id = data.id && String(data.id).includes('-') ? data.id : generateUUID();
  const record = podaRecord(data, id);
  return guardar(
    'podas',
    record,
    `INSERT OR REPLACE INTO podas (
      id, numero_permiso, cantidad_arboles, nombre_solicitante, telefono, direccion,
      fecha_recepcion, fecha_programada, estatus, observaciones, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);`,
    [
      record.id,
      record.numero_permiso,
      record.cantidad_arboles,
      record.nombre_solicitante,
      record.telefono,
      record.direccion,
      record.fecha_recepcion,
      record.fecha_programada,
      record.estatus,
      record.observaciones,
      record.created_at,
      record.updated_at,
    ]
  );
}

export function getAllPodas() {
  return listar('podas', (rows) => ordenarAgenda(rows, 'fecha_recepcion'));
}

export function deletePoda(id) {
  return borrar('podas', id);
}

function pipaRecord(data, id) {
  return {
    id,
    nombre: normalizarTexto(data.nombre, true),
    telefono: normalizarTexto(data.telefono, true),
    direccion: normalizarTexto(data.direccion, true),
    tipo_localidad: normalizarTipo(data.tipo_localidad ?? data.tipoLocalidad),
    colonia_comunidad: normalizarTexto(data.colonia_comunidad ?? data.colonia, true),
    fecha_solicitud: String(data.fecha_solicitud ?? data.fechaSolicitud ?? '').trim(),
    fecha_programada: String(data.fecha_programada ?? data.fechaProgramada ?? '').trim(),
    estatus: normalizarEstatus(data.estatus),
    observaciones: normalizarTexto(data.observaciones, true),
    created_at: data.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function savePipa(data) {
  const id = data.id && String(data.id).includes('-') ? data.id : generateUUID();
  const record = pipaRecord(data, id);
  return guardar(
    'pipas',
    record,
    `INSERT OR REPLACE INTO pipas (
      id, nombre, telefono, direccion, tipo_localidad, colonia_comunidad,
      fecha_solicitud, fecha_programada, estatus, observaciones, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);`,
    [
      record.id,
      record.nombre,
      record.telefono,
      record.direccion,
      record.tipo_localidad,
      record.colonia_comunidad,
      record.fecha_solicitud,
      record.fecha_programada,
      record.estatus,
      record.observaciones,
      record.created_at,
      record.updated_at,
    ]
  );
}

export function getAllPipas() {
  return listar('pipas', (rows) => ordenarAgenda(rows, 'fecha_solicitud'));
}

export function deletePipa(id) {
  return borrar('pipas', id);
}

async function localidadesPropias() {
  if (sqliteListo) {
    try {
      const rows = await sqlite.select('SELECT * FROM localidades ORDER BY nombre ASC;');
      if (Array.isArray(rows)) return rows;
    } catch (err) {
      console.error('[DB] No se pudieron leer las localidades:', err);
    }
  }
  const rows = await idbGetAll('localidades');
  rows.sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'));
  return rows;
}

export async function searchLocalidades(query, tipo = null) {
  const q = fold(query);
  const tipoFiltro = tipo ? normalizarTipo(tipo) : null;
  const propias = await localidadesPropias();
  const vistos = new Set();
  const lista = [];

  for (const item of [...propias, ...LOCALIDADES_VALLE]) {
    const nombre = normalizarTexto(item.nombre, true);
    const tipoItem = normalizarTipo(item.tipo);
    const clave = `${fold(nombre)}|${tipoItem}`;
    if (!nombre || vistos.has(clave)) continue;
    if (tipoFiltro && tipoItem !== tipoFiltro) continue;
    if (q && !fold(nombre).includes(q)) continue;
    vistos.add(clave);
    lista.push({ nombre, tipo: tipoItem });
  }

  lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return lista.slice(0, 12);
}

export async function findOrCreateLocalidad(nombre, tipo) {
  const limpio = normalizarTexto(nombre, true);
  const tipoItem = normalizarTipo(tipo);
  if (!limpio) return null;

  const coincidencias = await searchLocalidades(limpio, tipoItem);
  const exacta = coincidencias.find((item) => fold(item.nombre) === fold(limpio) && item.tipo === tipoItem);
  if (exacta) return exacta;

  const ahora = new Date().toISOString();
  const record = {
    id: generateUUID(),
    nombre: limpio,
    tipo: tipoItem,
    created_at: ahora,
    updated_at: ahora,
  };
  await guardar(
    'localidades',
    record,
    `INSERT INTO localidades (id, nombre, tipo, created_at, updated_at) VALUES ($1,$2,$3,$4,$5);`,
    [record.id, record.nombre, record.tipo, record.created_at, record.updated_at]
  );
  return record;
}
