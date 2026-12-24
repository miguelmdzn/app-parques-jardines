/**
 * Base local de Parques y Jardines.
 * En la aplicación de escritorio se usa SQLite. Si no está disponible,
 * los registros se guardan en IndexedDB del mismo equipo.
 */

import { LOCALIDADES_VALLE } from './data/localidades-valle.js';
import { normalizarTexto } from './ui.js';

const DB_NAME = 'sqlite:parques_jardines.db';
const IDB_NAME = 'parques_jardines_idb';
const IDB_VERSION = 4;
const IDB_STORES = [
  'podas', 'pipas', 'localidades', 'personal', 'gasolina', 'adquisiciones', 'requisiciones',
  'vehiculos', 'bitacoras_gasolina', 'periodos_combustible', 'movimientos_combustible',
];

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

function normalizarTipoPoda(value) {
  return String(value || '').trim() === 'Localidad' ? 'Localidad' : 'Valle de Santiago';
}

function normalizarTipoSolicitud(value) {
  return String(value || '').trim().toLowerCase() === 'bienestar' ? 'Bienestar' : 'Normal';
}

function normalizarServicio(value) {
  const texto = String(value || '').trim().toLowerCase();
  if (texto === 'tala') return 'Tala';
  if (texto === 'desbroce') return 'Desbroce';
  return 'Poda';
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
      tipo_localidad TEXT,
      colonia_comunidad TEXT,
      tipo_servicio TEXT,
      tipo_solicitud TEXT,
      fecha_recepcion TEXT NOT NULL,
      fecha_programada TEXT,
      estatus TEXT NOT NULL,
      observaciones TEXT,
      turno_atencion TEXT,
      fecha_atencion TEXT,
      foto1 TEXT,
      foto2 TEXT,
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
    `CREATE TABLE IF NOT EXISTS personal (
      id TEXT PRIMARY KEY,
      nombres TEXT,
      apellido1 TEXT,
      apellido2 TEXT,
      cargo TEXT,
      numero_trabajador TEXT,
      numero_checador TEXT,
      estatus TEXT NOT NULL,
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS gasolina (
      id TEXT PRIMARY KEY,
      fecha TEXT NOT NULL,
      numero_ticket TEXT,
      vehiculo TEXT NOT NULL,
      comision TEXT,
      litros REAL NOT NULL,
      importe REAL NOT NULL,
      km_anterior TEXT,
      km_actual TEXT,
      observaciones TEXT,
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS adquisiciones (
      id TEXT PRIMARY KEY,
      fecha TEXT NOT NULL,
      proveedor TEXT,
      descripcion TEXT NOT NULL,
      cantidad REAL NOT NULL,
      unidad TEXT,
      precio_unitario REAL,
      importe REAL,
      estatus TEXT NOT NULL,
      observaciones TEXT,
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS requisiciones (
      id TEXT PRIMARY KEY,
      proveedor TEXT,
      direccion TEXT,
      lugar TEXT,
      aut_presupuestal TEXT,
      no_partida TEXT,
      no_prov TEXT,
      fecha TEXT,
      objetivo TEXT,
      elaboro TEXT,
      autorizo_dep TEXT,
      autorizo_adq TEXT,
      iva_tasa TEXT,
      iva_manual TEXT,
      total_manual TEXT,
      dap INTEGER NOT NULL DEFAULT 0,
      ret_isr REAL,
      red_cedular REAL,
      subtotal REAL,
      iva REAL,
      total REAL,
      lineas_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS vehiculos (
      id TEXT PRIMARY KEY,
      numero_serie TEXT NOT NULL,
      placas TEXT,
      marca TEXT,
      modelo TEXT,
      anio INTEGER,
      descripcion TEXT,
      num_resguardo TEXT,
      responsable_bien TEXT,
      estado TEXT NOT NULL DEFAULT 'Activo',
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS bitacoras_gasolina (
      id TEXT PRIMARY KEY,
      fecha_ticket TEXT,
      numero_ticket TEXT,
      lugar_comision TEXT,
      litros REAL,
      importe INTEGER,
      km_anterior INTEGER,
      km_actual INTEGER,
      nivel_antes_cargar TEXT,
      nivel_despues_carga TEXT,
      vehiculo_id TEXT NOT NULL,
      observaciones TEXT,
      created_at TEXT,
      updated_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS periodos_combustible (
      id TEXT PRIMARY KEY,
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT NOT NULL,
      vehiculo_inicial_id TEXT NOT NULL,
      presupuesto_inicial INTEGER NOT NULL DEFAULT 450000,
      sobrante INTEGER,
      estado TEXT NOT NULL,
      created_at TEXT,
      closed_at TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS movimientos_combustible (
      id TEXT PRIMARY KEY,
      periodo_id TEXT NOT NULL,
      vehiculo_origen_id TEXT NOT NULL,
      vehiculo_destino_id TEXT NOT NULL,
      importe INTEGER NOT NULL,
      fecha_movimiento TEXT NOT NULL,
      observaciones TEXT,
      created_at TEXT
    );`,
  ];
  for (const query of sentencias) {
    await sqlite.execute(query);
  }
  const columnas = [
    'ALTER TABLE podas ADD COLUMN tipo_localidad TEXT',
    'ALTER TABLE podas ADD COLUMN colonia_comunidad TEXT',
    'ALTER TABLE podas ADD COLUMN tipo_servicio TEXT',
    'ALTER TABLE podas ADD COLUMN tipo_solicitud TEXT',
    'ALTER TABLE pipas ADD COLUMN pipa_utilizada TEXT',
    'ALTER TABLE pipas ADD COLUMN cantidad_viajes INTEGER',
    'ALTER TABLE podas ADD COLUMN turno_atencion TEXT',
    'ALTER TABLE podas ADD COLUMN fecha_atencion TEXT',
    'ALTER TABLE podas ADD COLUMN foto1 TEXT',
    'ALTER TABLE podas ADD COLUMN foto2 TEXT',
  ];
  for (const query of columnas) {
    try {
      await sqlite.execute(query);
    } catch {
      /* La columna ya existe en bases creadas antes. */
    }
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
  const servicio = normalizarServicio(data.tipo_servicio ?? data.tipoServicio);
  const cantidad = parseInt(data.cantidad_arboles ?? data.cantidadArboles, 10);
  const cantidadValida = Number.isFinite(cantidad) && cantidad > 0;
  return {
    id,
    numero_permiso: normalizarTexto(data.numero_permiso ?? data.numeroPermiso, true),
    cantidad_arboles: cantidadValida ? cantidad : (servicio === 'Desbroce' ? 0 : 1),
    nombre_solicitante: normalizarTexto(data.nombre_solicitante ?? data.nombreSolicitante, true),
    telefono: normalizarTexto(data.telefono, true),
    direccion: normalizarTexto(data.direccion, true),
    tipo_localidad: normalizarTipoPoda(data.tipo_localidad ?? data.tipoLocalidad),
    colonia_comunidad: normalizarTexto(data.colonia_comunidad ?? data.colonia, true),
    tipo_servicio: servicio,
    tipo_solicitud: normalizarTipoSolicitud(data.tipo_solicitud ?? data.tipoSolicitud),
    fecha_recepcion: String(data.fecha_recepcion ?? data.fechaRecepcion ?? '').trim(),
    fecha_programada: String(data.fecha_programada ?? data.fechaProgramada ?? '').trim(),
    estatus: normalizarEstatus(data.estatus),
    observaciones: normalizarTexto(data.observaciones, true),
    turno_atencion: normalizarTurno(data.turno_atencion ?? data.turnoAtencion),
    fecha_atencion: String(data.fecha_atencion ?? data.fechaAtencion ?? '').trim(),
    foto1: String(data.foto1 || '').trim(),
    foto2: String(data.foto2 || '').trim(),
    created_at: data.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function normalizarTurno(value) {
  const texto = String(value || '').trim().toLowerCase();
  if (texto === 'vespertino') return 'Vespertino';
  if (texto === 'matutino') return 'Matutino';
  return '';
}

export async function savePoda(data) {
  const id = data.id && String(data.id).includes('-') ? data.id : generateUUID();
  const record = podaRecord(data, id);
  return guardar(
    'podas',
    record,
    `INSERT OR REPLACE INTO podas (
      id, numero_permiso, cantidad_arboles, nombre_solicitante, telefono, direccion,
      tipo_localidad, colonia_comunidad, tipo_servicio, tipo_solicitud,
      fecha_recepcion, fecha_programada, estatus, observaciones,
      turno_atencion, fecha_atencion, foto1, foto2, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20);`,
    [
      record.id,
      record.numero_permiso,
      record.cantidad_arboles,
      record.nombre_solicitante,
      record.telefono,
      record.direccion,
      record.tipo_localidad,
      record.colonia_comunidad,
      record.tipo_servicio,
      record.tipo_solicitud,
      record.fecha_recepcion,
      record.fecha_programada,
      record.estatus,
      record.observaciones,
      record.turno_atencion,
      record.fecha_atencion,
      record.foto1,
      record.foto2,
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
  const pipa = normalizarTexto(data.pipa_utilizada ?? data.pipaUtilizada, true);
  const viajes = parseInt(data.cantidad_viajes ?? data.cantidadViajes, 10);
  const fecha = String(data.fecha_solicitud ?? data.fecha ?? data.fechaSolicitud ?? '').trim();
  return {
    id,
    nombre: normalizarTexto(data.nombre, true) || pipa || 'SERVICIO DE PIPA',
    telefono: normalizarTexto(data.telefono, true),
    direccion: normalizarTexto(data.direccion, true),
    tipo_localidad: data.tipo_localidad || data.tipoLocalidad
      ? normalizarTipo(data.tipo_localidad ?? data.tipoLocalidad)
      : '',
    colonia_comunidad: normalizarTexto(data.colonia_comunidad ?? data.colonia, true),
    fecha_solicitud: fecha,
    fecha_programada: '',
    estatus: 'Realizado',
    observaciones: normalizarTexto(data.observaciones, true),
    pipa_utilizada: pipa,
    cantidad_viajes: Number.isFinite(viajes) && viajes > 0 ? viajes : 0,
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
      fecha_solicitud, fecha_programada, estatus, observaciones, pipa_utilizada, cantidad_viajes, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14);`,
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
      record.pipa_utilizada,
      record.cantidad_viajes,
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

function idRegistro(data) {
  return data.id && String(data.id).includes('-') ? data.id : generateUUID();
}

function sello(data) {
  return {
    created_at: data.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function numeroPositivo(value) {
  const n = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

const ESTATUS_PERSONAL = ['Activo', 'Inactivo'];
const ESTATUS_COMPRA = ['Pendiente', 'Solicitado', 'Recibido'];

function normalizarLista(value, lista, defecto) {
  const texto = String(value || '').trim().toLowerCase();
  return lista.find((item) => item.toLowerCase() === texto) || defecto;
}

function personalRecord(data, id) {
  return {
    id,
    nombres: normalizarTexto(data.nombres, true),
    apellido1: normalizarTexto(data.apellido1, true),
    apellido2: normalizarTexto(data.apellido2, true),
    cargo: normalizarTexto(data.cargo, true),
    numero_trabajador: normalizarTexto(data.numero_trabajador ?? data.numeroTrabajador, true),
    numero_checador: normalizarTexto(data.numero_checador ?? data.numeroChecador, true),
    estatus: normalizarLista(data.estatus, ESTATUS_PERSONAL, 'Activo'),
    ...sello(data),
  };
}

export async function savePersonal(data) {
  const record = personalRecord(data, idRegistro(data));
  return guardar(
    'personal',
    record,
    `INSERT OR REPLACE INTO personal (
      id, nombres, apellido1, apellido2, cargo, numero_trabajador, numero_checador, estatus, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);`,
    [
      record.id, record.nombres, record.apellido1, record.apellido2, record.cargo,
      record.numero_trabajador, record.numero_checador, record.estatus, record.created_at, record.updated_at,
    ]
  );
}

export function getAllPersonal() {
  return listar('personal', (rows) => rows.slice().sort((a, b) => {
    const ea = a.estatus === 'Activo' ? 0 : 1;
    const eb = b.estatus === 'Activo' ? 0 : 1;
    if (ea !== eb) return ea - eb;
    return nombrePersonal(a).localeCompare(nombrePersonal(b), 'es');
  }));
}

export function deletePersonal(id) {
  return borrar('personal', id);
}

export function nombrePersonal(row) {
  return [row?.nombres, row?.apellido1, row?.apellido2].filter(Boolean).join(' ').trim();
}

function gasolinaRecord(data, id) {
  return {
    id,
    fecha: String(data.fecha || '').trim(),
    numero_ticket: normalizarTexto(data.numero_ticket ?? data.numeroTicket, true),
    vehiculo: normalizarTexto(data.vehiculo, true),
    comision: normalizarTexto(data.comision, true),
    litros: numeroPositivo(data.litros),
    importe: numeroPositivo(data.importe),
    km_anterior: normalizarTexto(data.km_anterior ?? data.kmAnterior, true),
    km_actual: normalizarTexto(data.km_actual ?? data.kmActual, true),
    observaciones: normalizarTexto(data.observaciones, true),
    ...sello(data),
  };
}

export async function saveGasolina(data) {
  const record = gasolinaRecord(data, idRegistro(data));
  return guardar(
    'gasolina',
    record,
    `INSERT OR REPLACE INTO gasolina (
      id, fecha, numero_ticket, vehiculo, comision, litros, importe, km_anterior, km_actual, observaciones, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);`,
    [
      record.id, record.fecha, record.numero_ticket, record.vehiculo, record.comision,
      record.litros, record.importe, record.km_anterior, record.km_actual, record.observaciones,
      record.created_at, record.updated_at,
    ]
  );
}

export function getAllGasolina() {
  return listar('gasolina', (rows) => rows.slice().sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))));
}

export function deleteGasolina(id) {
  return borrar('gasolina', id);
}

function compraRecord(data, id) {
  const cantidad = numeroPositivo(data.cantidad);
  const precio = numeroPositivo(data.precio_unitario ?? data.precioUnitario);
  return {
    id,
    fecha: String(data.fecha || '').trim(),
    proveedor: normalizarTexto(data.proveedor, true),
    descripcion: normalizarTexto(data.descripcion, true),
    cantidad,
    unidad: normalizarTexto(data.unidad, true),
    precio_unitario: precio,
    importe: Math.round(cantidad * precio * 100) / 100,
    estatus: normalizarLista(data.estatus, ESTATUS_COMPRA, 'Pendiente'),
    observaciones: normalizarTexto(data.observaciones, true),
    ...sello(data),
  };
}

export async function saveAdquisicion(data) {
  const record = compraRecord(data, idRegistro(data));
  return guardar(
    'adquisiciones',
    record,
    `INSERT OR REPLACE INTO adquisiciones (
      id, fecha, proveedor, descripcion, cantidad, unidad, precio_unitario, importe, estatus, observaciones, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);`,
    [
      record.id, record.fecha, record.proveedor, record.descripcion, record.cantidad, record.unidad,
      record.precio_unitario, record.importe, record.estatus, record.observaciones, record.created_at, record.updated_at,
    ]
  );
}

export function getAllAdquisiciones() {
  const rango = { Pendiente: 0, Solicitado: 1, Recibido: 2 };
  return listar('adquisiciones', (rows) => rows.slice().sort((a, b) => {
    const ea = rango[a.estatus] ?? 9;
    const eb = rango[b.estatus] ?? 9;
    if (ea !== eb) return ea - eb;
    return String(b.fecha || '').localeCompare(String(a.fecha || ''));
  }));
}

export function deleteAdquisicion(id) {
  return borrar('adquisiciones', id);
}

function textoRequi(valor) {
  return String(valor ?? '').trim();
}

function numeroRequi(valor) {
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function hidratarRequisicion(row) {
  if (!row) return null;
  let lineas = [];
  try {
    const parsed = typeof row.lineas === 'object' && Array.isArray(row.lineas)
      ? row.lineas
      : JSON.parse(row.lineas_json || row.lineasJson || '[]');
    lineas = Array.isArray(parsed) ? parsed : [];
  } catch {
    lineas = [];
  }
  return {
    ...row,
    dap: Number(row.dap) === 1 || row.dap === true,
    lineas,
  };
}

function requisicionRecord(data, id) {
  const lineas = Array.isArray(data.lineas) ? data.lineas : [];
  return {
    id,
    proveedor: textoRequi(data.proveedor),
    direccion: textoRequi(data.direccion),
    lugar: textoRequi(data.lugar),
    aut_presupuestal: textoRequi(data.aut_presupuestal || data.aut),
    no_partida: textoRequi(data.no_partida || data.partida),
    no_prov: textoRequi(data.no_prov || data.noProv),
    fecha: textoRequi(data.fecha),
    objetivo: textoRequi(data.objetivo),
    elaboro: textoRequi(data.elaboro),
    autorizo_dep: textoRequi(data.autorizo_dep || data.autorizoDep),
    autorizo_adq: textoRequi(data.autorizo_adq || data.autorizoAdq),
    iva_tasa: textoRequi(data.iva_tasa || data.ivaTasa) || '16',
    iva_manual: textoRequi(data.iva_manual || data.ivaManual),
    total_manual: textoRequi(data.total_manual || data.totalManual),
    dap: data.dap ? 1 : 0,
    ret_isr: numeroRequi(data.ret_isr ?? data.retIsr) ?? 0,
    red_cedular: numeroRequi(data.red_cedular ?? data.redCedular) ?? 0,
    subtotal: numeroRequi(data.subtotal),
    iva: numeroRequi(data.iva),
    total: numeroRequi(data.total),
    lineas_json: JSON.stringify(lineas),
    lineas,
    ...sello(data),
  };
}

export async function saveRequisicion(data) {
  const record = requisicionRecord(data, idRegistro(data));
  const guardado = await guardar(
    'requisiciones',
    record,
    `INSERT OR REPLACE INTO requisiciones (
      id, proveedor, direccion, lugar, aut_presupuestal, no_partida, no_prov, fecha,
      objetivo, elaboro, autorizo_dep, autorizo_adq, iva_tasa, iva_manual, total_manual,
      dap, ret_isr, red_cedular, subtotal, iva, total, lineas_json, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24);`,
    [
      record.id, record.proveedor, record.direccion, record.lugar, record.aut_presupuestal,
      record.no_partida, record.no_prov, record.fecha, record.objetivo, record.elaboro,
      record.autorizo_dep, record.autorizo_adq, record.iva_tasa, record.iva_manual,
      record.total_manual, record.dap, record.ret_isr, record.red_cedular, record.subtotal,
      record.iva, record.total, record.lineas_json, record.created_at, record.updated_at,
    ]
  );
  return hidratarRequisicion(guardado);
}

export function getAllRequisiciones() {
  return listar('requisiciones', (rows) => rows
    .map(hidratarRequisicion)
    .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))
      || String(b.created_at || '').localeCompare(String(a.created_at || ''))));
}

export async function getRequisicionById(id) {
  if (!id) return null;
  const todas = await getAllRequisiciones();
  return todas.find((fila) => fila.id === id) || null;
}

export function deleteRequisicion(id) {
  return borrar('requisiciones', id);
}

export function usarSqlite() {
  return sqliteListo ? sqlite : null;
}

export function idbGuardar(tabla, record) {
  return idbPut(tabla, record);
}

export function idbTodos(tabla) {
  return idbGetAll(tabla);
}

export function idbQuitar(tabla, id) {
  return idbDelete(tabla, id);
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
