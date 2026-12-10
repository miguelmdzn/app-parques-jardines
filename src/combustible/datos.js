/**
 * Catálogo, bitácoras y presupuesto semanal.
 * Las bitácoras no mueven el presupuesto. El saldo se calcula
 * con los $4,500.00 iniciales y las transferencias.
 */

import { generateUUID, idbGuardar, idbQuitar, idbTodos, initDatabase, usarSqlite } from '../db.js';

const PRESUPUESTO = 450000;

function limpio(valor) {
  return String(valor ?? '').trim();
}

function mayus(valor) {
  return limpio(valor).toLocaleUpperCase('es-MX');
}

function ahora() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function fechaIso(valor) {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor)
    && Number(valor.slice(5, 7)) >= 1 && Number(valor.slice(5, 7)) <= 12
    && Number(valor.slice(8, 10)) >= 1 && Number(valor.slice(8, 10)) <= 31;
}

async function listo() {
  await initDatabase();
  return usarSqlite();
}

async function exec(sql, values) {
  const db = await listo();
  if (!db) return false;
  try {
    await db.execute(sql, values);
    return true;
  } catch (err) {
    console.error(err);
    return false;
  }
}

async function select(sql, values) {
  const db = await listo();
  if (!db) return null;
  try {
    const rows = await db.select(sql, values);
    return Array.isArray(rows) ? rows : null;
  } catch (err) {
    console.error(err);
    return null;
  }
}

function ordenVehiculos(rows) {
  return rows.slice().sort((a, b) => {
    const ea = a.estado === 'Activo' ? 0 : 1;
    const eb = b.estado === 'Activo' ? 0 : 1;
    if (ea !== eb) return ea - eb;
    const placas = String(a.placas || '').localeCompare(String(b.placas || ''), 'es', { sensitivity: 'base' });
    if (placas) return placas;
    return String(a.numero_serie || '').localeCompare(String(b.numero_serie || ''), 'es', { sensitivity: 'base' });
  });
}

export async function getAllVehiculos() {
  const rows = await select(
    `SELECT * FROM vehiculos
     ORDER BY CASE WHEN estado = 'Activo' THEN 0 ELSE 1 END, placas, numero_serie;`
  );
  if (rows) return rows;
  return ordenVehiculos(await idbTodos('vehiculos'));
}

async function getVehiculo(id) {
  const rows = await select('SELECT * FROM vehiculos WHERE id = $1 LIMIT 1;', [id]);
  if (rows) return rows[0] || null;
  const todos = await idbTodos('vehiculos');
  return todos.find((v) => v.id === id) || null;
}

function vehiculoRecord(data, id) {
  const anioTexto = limpio(data.anio);
  const anio = anioTexto ? Number(anioTexto) : null;
  return {
    id,
    numero_serie: mayus(data.numero_serie),
    placas: mayus(data.placas),
    marca: mayus(data.marca),
    modelo: mayus(data.modelo),
    anio: Number.isInteger(anio) ? anio : null,
    descripcion: mayus(data.descripcion),
    num_resguardo: mayus(data.num_resguardo),
    responsable_bien: mayus(data.responsable_bien),
    estado: limpio(data.estado) === 'Inactivo' ? 'Inactivo' : 'Activo',
  };
}

export async function saveVehiculo(data, editing = false) {
  const id = editing ? data.id : generateUUID();
  const record = vehiculoRecord(data, id);
  if (!record.id) throw new Error('No se encontró el vehículo para editarlo.');
  if (!record.numero_serie) throw new Error('Indica el número de serie.');
  if (record.anio !== null && (record.anio < 1950 || record.anio > 2100)) {
    throw new Error('El año del vehículo queda fuera de rango.');
  }
  const previo = editing ? await getVehiculo(record.id) : null;
  if (editing && !previo) throw new Error('No se encontró el vehículo para editarlo.');
  const todos = await getAllVehiculos();
  if (todos.some((v) => v.numero_serie === record.numero_serie && v.id !== record.id)) {
    throw new Error('Ya existe un vehículo con ese número de serie.');
  }
  const guardado = {
    ...record,
    created_at: previo?.created_at || ahora(),
    updated_at: ahora(),
  };
  const ok = await exec(
    `INSERT OR REPLACE INTO vehiculos (
      id, numero_serie, placas, marca, modelo, anio, descripcion,
      num_resguardo, responsable_bien, estado, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);`,
    [
      guardado.id, guardado.numero_serie, guardado.placas, guardado.marca, guardado.modelo,
      guardado.anio, guardado.descripcion, guardado.num_resguardo, guardado.responsable_bien,
      guardado.estado, guardado.created_at, guardado.updated_at,
    ]
  );
  const idbOk = await idbGuardar('vehiculos', guardado);
  if (!ok && !idbOk) throw new Error('No se pudo guardar el vehículo.');
  return guardado;
}

export async function deleteVehiculo(id) {
  const periodos = await todosPeriodos();
  const movimientos = await todosMovimientos();
  const usado = periodos.some((p) => p.vehiculo_inicial_id === id)
    || movimientos.some((m) => m.vehiculo_origen_id === id || m.vehiculo_destino_id === id);
  if (usado) {
    throw new Error('Este vehículo tiene ajustes de combustible. Elimina esos periodos antes de borrar la unidad.');
  }
  const cargas = await todasBitacoras();
  for (const row of cargas.filter((item) => item.vehiculo_id === id)) {
    await exec('DELETE FROM bitacoras_gasolina WHERE id = $1;', [row.id]);
    await idbQuitar('bitacoras_gasolina', row.id);
  }
  await exec('DELETE FROM vehiculos WHERE id = $1;', [id]);
  await idbQuitar('vehiculos', id);
}

const CAMPOS_VEHICULO = ['placas', 'numero_serie', 'marca', 'modelo', 'responsable_bien', 'num_resguardo', 'descripcion'];

export async function listVehiculosPage({ estado = 'Activo', texto = '', limit = 10, offset = 0 } = {}) {
  const q = texto.trim().toLowerCase();
  const rows = (await getAllVehiculos()).filter((v) => {
    if (estado && v.estado !== estado) return false;
    if (!q) return true;
    return CAMPOS_VEHICULO.some((campo) => String(v[campo] || '').toLowerCase().includes(q));
  });
  return { rows: rows.slice(offset, offset + limit), total: rows.length, stats: {} };
}

async function todasBitacoras() {
  const rows = await select('SELECT * FROM bitacoras_gasolina;');
  if (rows) return rows;
  return idbTodos('bitacoras_gasolina');
}

function unirVehiculo(row, vehiculos) {
  const vehiculo = vehiculos.find((v) => v.id === row.vehiculo_id);
  if (!vehiculo) return row;
  return {
    ...vehiculo,
    ...row,
    placas: row.placas || vehiculo.placas,
    marca: row.marca || vehiculo.marca,
    numero_serie: row.numero_serie || vehiculo.numero_serie,
    vehiculo_estado: vehiculo.estado,
  };
}

export async function getBitacorasGasolina(filtros = {}) {
  const filtro = {
    vehiculoId: limpio(filtros.vehiculoId),
    desde: limpio(filtros.desde),
    hasta: limpio(filtros.hasta),
    ticket: limpio(filtros.ticket),
  };
  const sql = await select(
    `SELECT b.*, v.placas, v.marca, v.modelo, v.anio, v.descripcion, v.num_resguardo,
            v.responsable_bien, v.numero_serie, v.estado AS vehiculo_estado
     FROM bitacoras_gasolina b
     JOIN vehiculos v ON v.id = b.vehiculo_id
     WHERE ($1 = '' OR b.vehiculo_id = $1)
       AND ($2 = '' OR b.fecha_ticket >= $2)
       AND ($3 = '' OR b.fecha_ticket <= $3)
       AND ($4 = '' OR b.numero_ticket LIKE '%' || $4 || '%')
     ORDER BY b.fecha_ticket ASC, b.created_at ASC;`,
    [filtro.vehiculoId, filtro.desde, filtro.hasta, filtro.ticket]
  );
  if (sql) return sql;
  const vehiculos = await getAllVehiculos();
  return (await todasBitacoras())
    .filter((row) => {
      if (filtro.vehiculoId && row.vehiculo_id !== filtro.vehiculoId) return false;
      if (filtro.desde && String(row.fecha_ticket || '') < filtro.desde) return false;
      if (filtro.hasta && String(row.fecha_ticket || '') > filtro.hasta) return false;
      if (filtro.ticket && !String(row.numero_ticket || '').toLowerCase().includes(filtro.ticket.toLowerCase())) return false;
      return true;
    })
    .map((row) => unirVehiculo(row, vehiculos))
    .sort((a, b) => String(a.fecha_ticket).localeCompare(String(b.fecha_ticket)) || String(a.created_at).localeCompare(String(b.created_at)));
}

function bitacoraRecord(data, id) {
  return {
    id,
    fecha_ticket: limpio(data.fecha_ticket),
    numero_ticket: mayus(data.numero_ticket),
    lugar_comision: mayus(data.lugar_comision),
    litros: data.litros,
    importe: data.importe,
    km_anterior: data.km_anterior ?? null,
    km_actual: data.km_actual ?? null,
    nivel_antes_cargar: limpio(data.nivel_antes_cargar) || 'Vacio',
    nivel_despues_carga: limpio(data.nivel_despues_carga) || 'Vacio',
    vehiculo_id: limpio(data.vehiculo_id),
    observaciones: mayus(data.observaciones),
  };
}

export async function saveBitacoraGasolina(data) {
  const editing = Boolean(data.id);
  const id = editing ? data.id : generateUUID();
  const record = bitacoraRecord(data, id);
  if (!record.vehiculo_id) throw new Error('Selecciona el vehículo.');
  if (!record.fecha_ticket) throw new Error('Indica la fecha del ticket.');
  if (!record.numero_ticket) throw new Error('Indica el número de ticket.');
  if (!(record.litros > 0)) throw new Error('Indica los litros cargados.');
  if (!(record.importe > 0)) throw new Error('Indica el importe del ticket.');
  const vehiculo = await getVehiculo(record.vehiculo_id);
  if (!vehiculo) throw new Error('El vehículo no está en el catálogo.');
  const previa = editing ? (await todasBitacoras()).find((row) => row.id === id) : null;
  const guardado = {
    ...record,
    created_at: previa?.created_at || data.created_at || ahora(),
    updated_at: ahora(),
  };
  const ok = await exec(
    `INSERT OR REPLACE INTO bitacoras_gasolina (
      id, fecha_ticket, numero_ticket, lugar_comision, litros, importe,
      km_anterior, km_actual, nivel_antes_cargar, nivel_despues_carga,
      vehiculo_id, observaciones, created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14);`,
    [
      guardado.id, guardado.fecha_ticket, guardado.numero_ticket, guardado.lugar_comision,
      guardado.litros, guardado.importe, guardado.km_anterior, guardado.km_actual,
      guardado.nivel_antes_cargar, guardado.nivel_despues_carga, guardado.vehiculo_id,
      guardado.observaciones, guardado.created_at, guardado.updated_at,
    ]
  );
  const idbOk = await idbGuardar('bitacoras_gasolina', guardado);
  if (!ok && !idbOk) throw new Error('No se pudo guardar la bitácora.');
  return guardado;
}

export async function deleteBitacoraGasolina(id) {
  await exec('DELETE FROM bitacoras_gasolina WHERE id = $1;', [id]);
  await idbQuitar('bitacoras_gasolina', id);
}

export async function listBitacorasPage({ texto = '', limit = 10, offset = 0 } = {}) {
  const q = texto.trim().toLowerCase();
  const rows = (await getBitacorasGasolina()).filter((row) => {
    if (!q) return true;
    return [row.numero_ticket, row.placas, row.numero_serie, row.lugar_comision, row.observaciones, row.marca, row.fecha_ticket]
      .some((valor) => String(valor || '').toLowerCase().includes(q));
  });
  return {
    rows: rows.slice(offset, offset + limit),
    total: rows.length,
    stats: {
      litros: rows.reduce((acc, row) => acc + (Number(row.litros) || 0), 0),
      importe: rows.reduce((acc, row) => acc + (Number(row.importe) || 0), 0),
    },
  };
}

export async function ultimasCargasVehiculo(vehiculoId, limite = 2) {
  if (!vehiculoId) return [];
  const n = Math.max(1, Math.floor(Number(limite) || 2));
  const rows = await getBitacorasGasolina({ vehiculoId });
  return rows
    .sort((a, b) => String(b.fecha_ticket || '').localeCompare(String(a.fecha_ticket || ''))
      || String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, n);
}

async function todosPeriodos() {
  const rows = await select('SELECT * FROM periodos_combustible;');
  if (rows) return rows;
  return idbTodos('periodos_combustible');
}

async function todosMovimientos() {
  const rows = await select('SELECT * FROM movimientos_combustible;');
  if (rows) return rows;
  return idbTodos('movimientos_combustible');
}

async function guardarPeriodo(row) {
  const ok = await exec(
    `INSERT OR REPLACE INTO periodos_combustible (
      id, fecha_inicio, fecha_fin, vehiculo_inicial_id, presupuesto_inicial,
      sobrante, estado, created_at, closed_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9);`,
    [
      row.id, row.fecha_inicio, row.fecha_fin, row.vehiculo_inicial_id, row.presupuesto_inicial,
      row.sobrante ?? null, row.estado, row.created_at, row.closed_at ?? null,
    ]
  );
  const idbOk = await idbGuardar('periodos_combustible', row);
  if (!ok && !idbOk) throw new Error('No se pudo guardar el periodo.');
}

async function guardarMovimiento(row) {
  const ok = await exec(
    `INSERT OR REPLACE INTO movimientos_combustible (
      id, periodo_id, vehiculo_origen_id, vehiculo_destino_id, importe,
      fecha_movimiento, observaciones, created_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8);`,
    [
      row.id, row.periodo_id, row.vehiculo_origen_id, row.vehiculo_destino_id, row.importe,
      row.fecha_movimiento, row.observaciones || '', row.created_at,
    ]
  );
  const idbOk = await idbGuardar('movimientos_combustible', row);
  if (!ok && !idbOk) throw new Error('No se pudo guardar la transferencia.');
}

function ordenMovimientos(rows) {
  return rows.slice().sort((a, b) => String(a.fecha_movimiento).localeCompare(String(b.fecha_movimiento))
    || String(a.created_at || '').localeCompare(String(b.created_at || ''))
    || String(a.id).localeCompare(String(b.id)));
}

function placasDe(vehiculos, id) {
  return vehiculos.find((v) => v.id === id)?.placas || '';
}

function saldoVehiculo(periodo, movimientos, vehiculoId) {
  let saldo = vehiculoId === periodo.vehiculo_inicial_id ? Number(periodo.presupuesto_inicial) : 0;
  for (const mov of movimientos) {
    if (mov.vehiculo_destino_id === vehiculoId) saldo += Number(mov.importe);
    if (mov.vehiculo_origen_id === vehiculoId) saldo -= Number(mov.importe);
  }
  return saldo;
}

function columnasAjuste(inicialId, presupuesto, movimientos, vehiculos) {
  const running = new Map([[inicialId, presupuesto]]);
  const placas = new Map();
  const firstOut = new Map();
  const firstIn = new Map();
  const sumOut = new Map();
  const sumIn = new Map();
  const ordenOut = [];
  const ordenIn = [];
  for (const mov of movimientos) {
    placas.set(mov.origen_id, mov.origen_placas);
    placas.set(mov.destino_id, mov.destino_placas);
    const saldoOrigen = running.get(mov.origen_id) || 0;
    const saldoDestino = running.get(mov.destino_id) || 0;
    if (!firstOut.has(mov.origen_id)) {
      firstOut.set(mov.origen_id, saldoOrigen);
      ordenOut.push(mov.origen_id);
    }
    if (!firstIn.has(mov.destino_id)) {
      firstIn.set(mov.destino_id, saldoDestino);
      ordenIn.push(mov.destino_id);
    }
    sumOut.set(mov.origen_id, (sumOut.get(mov.origen_id) || 0) + mov.importe);
    sumIn.set(mov.destino_id, (sumIn.get(mov.destino_id) || 0) + mov.importe);
    running.set(mov.origen_id, saldoOrigen - mov.importe);
    running.set(mov.destino_id, saldoDestino + mov.importe);
  }
  const columna = (id, first, sum) => ({
    vehiculoId: id,
    placas: placas.get(id) || placasDe(vehiculos, id),
    saldoCentavos: first.get(id),
    montoCentavos: sum.get(id),
  });
  return {
    restar: ordenOut.map((id) => columna(id, firstOut, sumOut)),
    sumar: ordenIn.map((id) => columna(id, firstIn, sumIn)),
  };
}

function asegurarSaldos(periodo, movimientos) {
  const running = new Map([[periodo.vehiculo_inicial_id, Number(periodo.presupuesto_inicial)]]);
  for (const mov of ordenMovimientos(movimientos)) {
    const saldoOrigen = running.get(mov.vehiculo_origen_id) || 0;
    if (Number(mov.importe) > saldoOrigen) {
      throw new Error('El cambio deja un saldo negativo en la cadena de transferencias.');
    }
    running.set(mov.vehiculo_origen_id, saldoOrigen - Number(mov.importe));
    running.set(mov.vehiculo_destino_id, (running.get(mov.vehiculo_destino_id) || 0) + Number(mov.importe));
  }
}

async function armarDetalle(periodoId) {
  const periodoRow = (await todosPeriodos()).find((p) => p.id === periodoId);
  if (!periodoRow) throw new Error('No se encontró el periodo.');
  const vehiculos = await getAllVehiculos();
  const movimientos = ordenMovimientos((await todosMovimientos()).filter((m) => m.periodo_id === periodoId));
  const movimientosJson = movimientos.map((m) => ({
    id: m.id,
    origenId: m.vehiculo_origen_id,
    origenPlacas: placasDe(vehiculos, m.vehiculo_origen_id) || m.vehiculo_origen_id,
    destinoId: m.vehiculo_destino_id,
    destinoPlacas: placasDe(vehiculos, m.vehiculo_destino_id) || m.vehiculo_destino_id,
    importeCentavos: Number(m.importe),
    fechaMovimiento: m.fecha_movimiento,
    observaciones: m.observaciones || '',
    createdAt: m.created_at,
  }));
  const vista = movimientosJson.map((m) => ({
    origen_id: m.origenId,
    origen_placas: m.origenPlacas,
    destino_id: m.destinoId,
    destino_placas: m.destinoPlacas,
    importe: m.importeCentavos,
  }));
  let disponible = 0;
  const saldos = ordenVehiculos(vehiculos).map((v) => {
    const saldoCentavos = saldoVehiculo(periodoRow, movimientos, v.id);
    disponible += saldoCentavos;
    return {
      vehiculoId: v.id,
      placas: v.placas || '',
      marca: v.marca || '',
      estado: v.estado || 'Activo',
      saldoCentavos,
    };
  });
  const columnas = columnasAjuste(periodoRow.vehiculo_inicial_id, Number(periodoRow.presupuesto_inicial), vista, vehiculos);
  return {
    periodo: {
      id: periodoRow.id,
      fechaInicio: periodoRow.fecha_inicio,
      fechaFin: periodoRow.fecha_fin,
      vehiculoInicialId: periodoRow.vehiculo_inicial_id,
      vehiculoInicialPlacas: placasDe(vehiculos, periodoRow.vehiculo_inicial_id),
      presupuestoCentavos: Number(periodoRow.presupuesto_inicial),
      sobranteCentavos: periodoRow.sobrante == null || periodoRow.sobrante === '' ? null : Number(periodoRow.sobrante),
      estado: periodoRow.estado,
      createdAt: periodoRow.created_at,
      closedAt: periodoRow.closed_at || null,
    },
    movimientos: movimientosJson,
    saldos,
    restar: columnas.restar,
    sumar: columnas.sumar,
    disponibleCentavos: disponible,
  };
}

export async function listarPeriodos() {
  const vehiculos = await getAllVehiculos();
  const rows = await todosPeriodos();
  return rows
    .slice()
    .sort((a, b) => String(b.fecha_inicio).localeCompare(String(a.fecha_inicio))
      || String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .map((p) => ({
      id: p.id,
      fechaInicio: p.fecha_inicio,
      fechaFin: p.fecha_fin,
      vehiculoInicialId: p.vehiculo_inicial_id,
      vehiculoInicialPlacas: placasDe(vehiculos, p.vehiculo_inicial_id),
      presupuestoCentavos: Number(p.presupuesto_inicial),
      sobranteCentavos: p.sobrante == null || p.sobrante === '' ? null : Number(p.sobrante),
      estado: p.estado,
      createdAt: p.created_at,
      closedAt: p.closed_at || null,
    }));
}

export function detallePeriodo(periodoId) {
  return armarDetalle(String(periodoId || '').trim());
}

export async function abrirPeriodo(payload) {
  const inicio = limpio(payload.fechaInicio);
  const fin = limpio(payload.fechaFin);
  const vehiculo = limpio(payload.vehiculoInicialId);
  if (!fechaIso(inicio) || !fechaIso(fin)) throw new Error('Indica la fecha de inicio y la fecha de fin de la semana.');
  if (fin < inicio) throw new Error('La fecha final queda antes de la fecha inicial.');
  if (!vehiculo) throw new Error('Selecciona el vehículo que recibe el presupuesto.');
  const abiertos = (await todosPeriodos()).filter((p) => p.estado === 'ABIERTO');
  if (abiertos.length) throw new Error('Ya hay un periodo abierto. Ciérralo para iniciar la siguiente semana.');
  const unidad = await getVehiculo(vehiculo);
  if (!unidad) throw new Error('El vehículo no está en el catálogo.');
  if (unidad.estado !== 'Activo') throw new Error('El vehículo que recibe el presupuesto debe estar activo.');
  const row = {
    id: generateUUID(),
    fecha_inicio: inicio,
    fecha_fin: fin,
    vehiculo_inicial_id: vehiculo,
    presupuesto_inicial: PRESUPUESTO,
    sobrante: null,
    estado: 'ABIERTO',
    created_at: ahora(),
    closed_at: null,
  };
  await guardarPeriodo(row);
  return armarDetalle(row.id);
}

export async function transferirCombustible(payload) {
  const periodoId = limpio(payload.periodoId);
  const origen = limpio(payload.vehiculoOrigenId);
  const destino = limpio(payload.vehiculoDestinoId);
  const fecha = limpio(payload.fechaMovimiento);
  const obs = limpio(payload.observaciones);
  if (!periodoId) throw new Error('Selecciona el periodo.');
  if (!origen || !destino) throw new Error('Selecciona el vehículo de origen y el de destino.');
  if (origen === destino) throw new Error('El origen y el destino son el mismo vehículo.');
  if (!(Number(payload.importeCentavos) > 0)) throw new Error('El importe de la transferencia debe ser mayor a cero.');
  if (!fechaIso(fecha)) throw new Error('Indica la fecha del movimiento.');
  const periodo = (await todosPeriodos()).find((p) => p.id === periodoId);
  if (!periodo) throw new Error('No se encontró el periodo.');
  if (periodo.estado !== 'ABIERTO') throw new Error('El periodo está cerrado. Sus movimientos quedan como quedaron.');
  if (fecha < periodo.fecha_inicio || fecha > periodo.fecha_fin) {
    throw new Error('La fecha del movimiento queda fuera de la semana del periodo.');
  }
  if (!(await getVehiculo(origen)) || !(await getVehiculo(destino))) {
    throw new Error('Uno de los vehículos no está en el catálogo.');
  }
  const movimientos = (await todosMovimientos()).filter((m) => m.periodo_id === periodoId);
  const disponible = saldoVehiculo(periodo, movimientos, origen);
  if (Number(payload.importeCentavos) > disponible) {
    throw new Error('El importe supera el saldo disponible del vehículo de origen.');
  }
  await guardarMovimiento({
    id: generateUUID(),
    periodo_id: periodoId,
    vehiculo_origen_id: origen,
    vehiculo_destino_id: destino,
    importe: Number(payload.importeCentavos),
    fecha_movimiento: fecha,
    observaciones: obs,
    created_at: ahora(),
  });
  return armarDetalle(periodoId);
}

export async function editarMovimiento(payload) {
  const id = limpio(payload.id);
  const origen = limpio(payload.vehiculoOrigenId);
  const destino = limpio(payload.vehiculoDestinoId);
  const fecha = limpio(payload.fechaMovimiento);
  const obs = limpio(payload.observaciones);
  if (!id) throw new Error('Selecciona el movimiento.');
  if (!origen || !destino || origen === destino) throw new Error('El origen y el destino deben ser dos vehículos distintos.');
  if (!(Number(payload.importeCentavos) > 0)) throw new Error('El importe de la transferencia debe ser mayor a cero.');
  if (!fechaIso(fecha)) throw new Error('Indica la fecha del movimiento.');
  const actual = (await todosMovimientos()).find((m) => m.id === id);
  if (!actual) throw new Error('No se encontró el movimiento.');
  const periodo = (await todosPeriodos()).find((p) => p.id === actual.periodo_id);
  if (!periodo) throw new Error('No se encontró el movimiento.');
  if (periodo.estado !== 'ABIERTO') throw new Error('El periodo está cerrado. Sus movimientos quedan como quedaron.');
  if (fecha < periodo.fecha_inicio || fecha > periodo.fecha_fin) {
    throw new Error('La fecha del movimiento queda fuera de la semana del periodo.');
  }
  if (!(await getVehiculo(origen)) || !(await getVehiculo(destino))) {
    throw new Error('Uno de los vehículos no está en el catálogo.');
  }
  const propuesto = {
    ...actual,
    vehiculo_origen_id: origen,
    vehiculo_destino_id: destino,
    importe: Number(payload.importeCentavos),
    fecha_movimiento: fecha,
    observaciones: obs,
  };
  const cadena = (await todosMovimientos())
    .filter((m) => m.periodo_id === periodo.id)
    .map((m) => (m.id === id ? propuesto : m));
  asegurarSaldos(periodo, cadena);
  await guardarMovimiento(propuesto);
  return armarDetalle(periodo.id);
}

export async function eliminarMovimiento(movimientoId) {
  const id = limpio(movimientoId);
  const actual = (await todosMovimientos()).find((m) => m.id === id);
  if (!actual) throw new Error('No se encontró el movimiento.');
  const periodo = (await todosPeriodos()).find((p) => p.id === actual.periodo_id);
  if (!periodo || periodo.estado !== 'ABIERTO') {
    throw new Error('El periodo está cerrado. Sus movimientos quedan como quedaron.');
  }
  await exec('DELETE FROM movimientos_combustible WHERE id = $1;', [id]);
  await idbQuitar('movimientos_combustible', id);
  const cadena = (await todosMovimientos()).filter((m) => m.periodo_id === periodo.id);
  asegurarSaldos(periodo, cadena);
  return armarDetalle(periodo.id);
}

export async function eliminarPeriodo(periodoId) {
  const id = limpio(periodoId);
  const periodo = (await todosPeriodos()).find((p) => p.id === id);
  if (!periodo) throw new Error('No se encontró el periodo.');
  const movimientos = (await todosMovimientos()).filter((m) => m.periodo_id === id);
  for (const mov of movimientos) {
    await exec('DELETE FROM movimientos_combustible WHERE id = $1;', [mov.id]);
    await idbQuitar('movimientos_combustible', mov.id);
  }
  await exec('DELETE FROM periodos_combustible WHERE id = $1;', [id]);
  await idbQuitar('periodos_combustible', id);
}

export async function cerrarPeriodo(periodoId) {
  const id = limpio(periodoId);
  if (!id) throw new Error('Selecciona el periodo.');
  const periodo = (await todosPeriodos()).find((p) => p.id === id);
  if (!periodo || periodo.estado !== 'ABIERTO') throw new Error('El periodo ya está cerrado.');
  const vehiculos = await getAllVehiculos();
  const movimientos = (await todosMovimientos()).filter((m) => m.periodo_id === id);
  const sobrante = vehiculos.reduce((acc, v) => acc + saldoVehiculo(periodo, movimientos, v.id), 0);
  await guardarPeriodo({
    ...periodo,
    estado: 'CERRADO',
    sobrante,
    closed_at: ahora(),
  });
  return armarDetalle(id);
}
