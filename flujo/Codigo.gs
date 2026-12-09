/**
 * Caso 06 · Restaurante · Fonda Doña Sofi
 * Proceso 1: descuenta del inventario los insumos de las ventas del día.
 * Proceso 2: cuando un insumo llega a su punto de reorden, manda un pedido por
 *             proveedor (correo con copia al gerente) y lo guarda en "pedidos".
 *
 * Disparador: un activador por tiempo ejecuta revisarCarpeta() cada 5 minutos.
 * Si hay un CSV en la carpeta "ventas_entrada", lo procesa.
 */

// ---------- Configuración ----------
const CARPETA_ENTRADA = 'ventas_entrada';
const CARPETA_PROCESADAS = 'ventas_procesadas';
const CARPETA_ERROR = 'ventas_con_error';
const ENCABEZADOS_VENTAS = ['folio_venta', 'fecha', 'platillo', 'cantidad'];
const FACTOR_PEDIDO_NORMAL = 2;   // RN-05: si la columna factor_pedido está vacía, se pide 2 × reorden − existencia

// Buffers: se juntan las filas y se escriben al final (más rápido)
let BITACORA = [];
let EXCEPCIONES = [];
let YA_AVISADAS = new Set();   // excepciones avisadas en corridas anteriores (no se repiten)

// =====================================================================
// 1. INSTALAR EL ACTIVADOR (se ejecuta UNA vez, a mano)
// =====================================================================
function instalarActivador() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'revisarCarpeta')
    .forEach(t => ScriptApp.deleteTrigger(t));          // evita activadores repetidos
  ScriptApp.newTrigger('revisarCarpeta').timeBased().everyMinutes(5).create();
  Logger.log('Activador instalado: revisarCarpeta() cada 5 minutos.');
}

// =====================================================================
// 2. DISPARADOR: revisa la carpeta de entrada
// =====================================================================
function revisarCarpeta() {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(10000)) return;                 // ya hay otra ejecución corriendo
  try {
    const entrada = obtenerCarpeta(CARPETA_ENTRADA);
    const archivos = entrada.getFiles();
    if (!archivos.hasNext()) return;                   // no hay nada nuevo: termina sin escribir

    const ejecucion = Utilities.formatDate(new Date(), SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'yyyyMMdd-HHmmss');   // misma zona horaria que la hoja
    BITACORA = [];
    EXCEPCIONES = [];
    YA_AVISADAS = leerExcepcionesAvisadas();
    registrar(ejecucion, '-', 'disparador', 'Inicia P1');

    while (archivos.hasNext()) {
      const archivo = archivos.next();
      try {
        procesarArchivo(archivo, ejecucion);
      } catch (e) {                                    // un archivo con falla no detiene a los demás (RNF-01)
        apartarArchivo(archivo, ejecucion, 'Error al procesar el archivo: ' + e.message);
      }
    }

    // Paso P1 → P2: insumos que quedaron en o bajo su punto de reorden (RN-04, RF-11)
    const bajos = Object.values(leerInventario()).filter(i => i.existencia <= i.reorden);
    registrar(ejecucion, '-', 'fin P1', bajos.length + ' insumo(s) en o bajo su punto de reorden');
    procesoP2(bajos, ejecucion);

    avisarExcepciones(ejecucion);
    registrar(ejecucion, '-', 'fin', 'Terminado');
  } catch (e) {
    registrar('-', '-', 'error general', e.message);
  } finally {
    guardarBitacoraYExcepciones();
    candado.releaseLock();
  }
}

// =====================================================================
// 3. PROCESO 1: un archivo de ventas
// =====================================================================
function procesarArchivo(archivo, ejecucion) {
  const nombre = archivo.getName();

  // ¿Es CSV? (archivo con otro formato → excepción)
  if (!nombre.toLowerCase().endsWith('.csv')) {
    apartarArchivo(archivo, ejecucion, 'El archivo no es CSV');
    return;
  }

  // ¿Se puede leer? (archivo dañado → excepción)
  let filas;
  try {
    const texto = archivo.getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/, '');   // quita el BOM que agrega Excel
    filas = Utilities.parseCsv(texto);
  } catch (e) {
    apartarArchivo(archivo, ejecucion, 'Archivo dañado: no se pudo leer');
    return;
  }

  // ¿Trae los encabezados correctos?
  const encabezados = (filas[0] || []).map(c => c.trim().toLowerCase());
  if (ENCABEZADOS_VENTAS.some((e, i) => encabezados[i] !== e)) {
    apartarArchivo(archivo, ejecucion, 'Encabezados incorrectos: se esperaba ' + ENCABEZADOS_VENTAS.join(','));
    return;
  }

  const hoja = SpreadsheetApp.getActiveSpreadsheet();
  const inventario = leerInventario();
  const recetas = leerRecetas();
  const folios = leerFoliosProcesados();
  const nuevasProcesadas = [];
  const ahora = new Date();

  registrar(ejecucion, nombre, 'leer archivo', (filas.length - 1) + ' venta(s)');

  for (let r = 1; r < filas.length; r++) {
    const [folio, fecha, platillo, cantidadTxt] = filas[r].map(c => (c || '').trim());
    if (!folio && !fecha && !platillo && !cantidadTxt) continue;   // fila vacía

    // Validación (RN-09, RF-02, RF-03)
    const motivo = validarVenta(folio, fecha, platillo, cantidadTxt, recetas);
    if (motivo) {
      excepcion(ejecucion, nombre, folio || '(sin folio)', motivo);
      continue;
    }

    // Duplicados (RN-07, RF-05)
    if (folios.has(folio)) {
      registrar(ejecucion, folio, 'duplicado', 'Folio ya procesado, se ignora');
      continue;
    }

    // Cálculo: receta × cantidad, con merma y conversión (RF-06, RF-07, RF-08)
    const cantidad = Number(cantidadTxt);
    let consumo;
    try {
      consumo = calcularConsumo(recetas[clave(platillo)], cantidad, inventario);
    } catch (e) {                                      // p. ej. receta con un insumo que no existe (RNF-01)
      excepcion(ejecucion, nombre, folio, e.message);
      continue;
    }

    // ¿Alcanza la existencia? (RN-10, RF-10)
    const falta = Object.keys(consumo).filter(k => inventario[k].existencia < consumo[k]);
    if (falta.length) {
      excepcion(ejecucion, nombre, folio, 'Existencia insuficiente de: ' + falta.map(k => inventario[k].nombre).join(', '));
      continue;
    }

    // Descontar (RF-09)
    Object.keys(consumo).forEach(k => {
      inventario[k].existencia = redondear(inventario[k].existencia - consumo[k]);
    });
    folios.add(folio);
    nuevasProcesadas.push([folio, fecha, platillo, cantidad, nombre, ahora]);
    registrar(ejecucion, folio, 'descontar', platillo + ' × ' + cantidad + ' OK');
  }

  // Guardar todo de una vez
  guardarExistencias(inventario);
  if (nuevasProcesadas.length) {
    const hp = hoja.getSheetByName('ventas_procesadas');
    hp.getRange(hp.getLastRow() + 1, 1, nuevasProcesadas.length, 6).setValues(nuevasProcesadas);
  }

  archivo.moveTo(obtenerCarpeta(CARPETA_PROCESADAS));
  registrar(ejecucion, nombre, 'mover archivo', nuevasProcesadas.length + ' venta(s) descontadas; archivo a ' + CARPETA_PROCESADAS);
}

// ---------- Validación de una venta (RN-09) ----------
function validarVenta(folio, fecha, platillo, cantidadTxt, recetas) {
  if (!folio || !fecha || !platillo || !cantidadTxt) return 'Campo vacío';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(new Date(fecha + 'T00:00:00'))) return 'Fecha con formato equivocado (se espera AAAA-MM-DD): ' + fecha;
  if (!/^\d+$/.test(cantidadTxt) || Number(cantidadTxt) <= 0) return 'Cantidad no válida: ' + cantidadTxt;
  if (!recetas[clave(platillo)]) return 'Platillo que no existe en las recetas: ' + platillo;
  return '';
}

// ---------- Cálculo del consumo de una venta ----------
// Devuelve { insumo: cantidad en la unidad del inventario }
function calcularConsumo(receta, cantidad, inventario) {
  const consumo = {};
  receta.forEach(ing => {
    const ins = inventario[clave(ing.insumo)];
    if (!ins) throw new Error('El insumo "' + ing.insumo + '" de la receta no está en el inventario');
    const gramos = ing.gramos * cantidad;                       // RN-03
    const gramosReales = gramos / (1 - ins.merma / 100);        // RN-02 (merma)
    const enUnidad = ins.unidad === 'kg'                        // RN-01 (unidades)
      ? gramosReales / 1000
      : gramosReales / ins.gPorPieza;
    const k = clave(ing.insumo);
    consumo[k] = (consumo[k] || 0) + enUnidad;
  });
  return consumo;
}

// =====================================================================
// 4. PROCESO 2: pedidos a proveedores (arranca solo al terminar el P1)
// =====================================================================
function procesoP2(insumosBajos, ejecucion) {
  if (!insumosBajos.length) {
    registrar(ejecucion, '-', 'P2', 'No hay insumos por pedir');
    return;
  }
  registrar(ejecucion, '-', 'P2', 'Recibe: ' + insumosBajos.map(i => i.nombre + ' (' + i.existencia + ' ' + i.unidad + ')').join(', '));

  // Agrupar por proveedor los insumos que NO tienen pedido pendiente (RN-06, RN-08)
  const pendientes = leerPedidosPendientes();
  const porProveedor = {};
  insumosBajos.forEach(i => {
    if (pendientes.has(clave(i.nombre))) {
      registrar(ejecucion, i.nombre, 'P2 ya pedido', 'Tiene un pedido pendiente, no se vuelve a pedir');
      return;
    }
    (porProveedor[i.proveedor] = porProveedor[i.proveedor] || [])
      .push({ insumo: i.nombre, cantidad: cantidadAPedir(i), unidad: i.unidad });
  });

  // Un correo por proveedor (RF-13)
  const nuevos = [];
  Object.keys(porProveedor).forEach((proveedor, n) => {
    const lineas = porProveedor[proveedor];
    const id = 'P-' + ejecucion + '-' + (n + 1);
    const correo = correoProveedor(proveedor);
    if (!correo) {                                     // se avisa y se reintenta en la siguiente corrida
      excepcion(ejecucion, 'pedidos', proveedor, 'Proveedor sin correo en las propiedades del script (' + nombrePropiedad(proveedor) + ')');
      return;
    }
    try {
      enviarPedido(id, proveedor, correo, lineas);
    } catch (e) {
      excepcion(ejecucion, 'pedidos', proveedor, 'No se pudo enviar el pedido: ' + e.message);
      return;
    }
    const hoy = new Date();
    lineas.forEach(l => nuevos.push([id, hoy, proveedor, l.insumo, l.cantidad, l.unidad, 'pendiente']));
    registrar(ejecucion, id, 'P2 pedido', proveedor + ': ' + lineas.map(l => l.cantidad + ' ' + l.unidad + ' de ' + l.insumo).join(', '));
  });

  if (nuevos.length) {
    const hp = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('pedidos');
    hp.getRange(hp.getLastRow() + 1, 1, nuevos.length, 7).setValues(nuevos);
  }
  registrar(ejecucion, '-', 'fin P2', Object.keys(porProveedor).length + ' proveedor(es) por pedir, ' + nuevos.length + ' línea(s) guardadas en pedidos');
}

// Cantidad a pedir (RN-05, cambiada en la revisión 2):
// (factor_pedido × punto de reorden) − existencia, hacia arriba a kg o pieza entera.
// El factor sale de la hoja inventario; vacío = 2 (la regla de antes).
function cantidadAPedir(insumo) {
  return Math.ceil(redondear(insumo.factor * insumo.reorden - insumo.existencia));
}

function enviarPedido(id, proveedor, correo, lineas) {
  const lista = lineas.map(l => '• ' + l.insumo + ': ' + l.cantidad + ' ' + l.unidad).join('\n');
  MailApp.sendEmail(correo,
    'Fonda Doña Sofi · Pedido ' + id,
    'Hola, ' + proveedor + ':\n\nLes pedimos lo siguiente:\n\n' + lista +
    '\n\nGracias.\nFonda Doña Sofi',
    { cc: correoGerente() });
}

// Insumos con un pedido en estado "pendiente" (RN-08). El gerente cambia el estado a "surtido" al recibirlo.
function leerPedidosPendientes() {
  const datos = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('pedidos').getDataRange().getValues();
  const enc = datos[0].map(String);
  const cInsumo = enc.indexOf('insumo');
  const cEstado = enc.indexOf('estado');
  const pendientes = new Set();
  for (let r = 1; r < datos.length; r++) {
    if (clave(datos[r][cEstado]) === 'pendiente') pendientes.add(clave(datos[r][cInsumo]));
  }
  return pendientes;
}

// El correo de cada proveedor vive en las propiedades del script, no en el código (RNF-02)
// Ejemplo: "Tortilleria/molino" → CORREO_TORTILLERIA_MOLINO
function nombrePropiedad(proveedor) {
  return 'CORREO_' + clave(proveedor).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function correoProveedor(proveedor) {
  return PropertiesService.getScriptProperties().getProperty(nombrePropiedad(proveedor));
}

// =====================================================================
// 5. LECTURA Y ESCRITURA DE LA HOJA
// =====================================================================
function leerInventario() {
  const datos = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('inventario').getDataRange().getValues();
  const enc = datos[0].map(String);
  const col = n => enc.indexOf(n);
  const inv = {};
  for (let r = 1; r < datos.length; r++) {
    const f = datos[r];
    if (!f[col('insumo')]) continue;
    inv[clave(f[col('insumo')])] = {
      nombre: String(f[col('insumo')]),
      fila: r + 1,
      unidad: String(f[col('unidad')]).trim().toLowerCase(),
      gPorPieza: Number(f[col('g_por_pieza')]) || 0,
      merma: Number(f[col('merma_pct')]) || 0,
      existencia: Number(f[col('existencia')]) || 0,
      reorden: Number(f[col('punto_reorden')]) || 0,
      factor: Number(f[col('factor_pedido')]) || FACTOR_PEDIDO_NORMAL,   // si no hay columna o está vacía → 2
      proveedor: String(f[col('proveedor')])
    };
  }
  return inv;
}

function guardarExistencias(inventario) {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('inventario');
  const col = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0].indexOf('existencia') + 1;
  Object.values(inventario).forEach(i => hoja.getRange(i.fila, col).setValue(i.existencia));
}

function leerRecetas() {
  const datos = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('recetas').getDataRange().getValues();
  const recetas = {};
  for (let r = 1; r < datos.length; r++) {
    const [platillo, insumo, gramos] = datos[r];
    if (!platillo) continue;
    const k = clave(platillo);
    (recetas[k] = recetas[k] || []).push({ insumo: String(insumo), gramos: Number(gramos) });
  }
  return recetas;
}

function leerFoliosProcesados() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('ventas_procesadas');
  if (hoja.getLastRow() < 2) return new Set();
  return new Set(hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues().map(f => String(f[0]).trim()));
}

// =====================================================================
// 6. EXCEPCIONES, AVISOS Y BITÁCORA
// =====================================================================
// Clave de una excepción: así se sabe si ya se avisó (una sola función para las dos lecturas)
function claveExcepcion(archivo, folio, motivo) {
  return (folio === '(archivo completo)' ? archivo : folio) + '|' + motivo;
}

function excepcion(ejecucion, archivo, folio, motivo) {
  const k = claveExcepcion(archivo, folio, motivo);
  if (YA_AVISADAS.has(k)) {                         // no duplicar avisos
    registrar(ejecucion, folio, 'excepción repetida', 'Ya se había avisado: ' + motivo);
    return;
  }
  YA_AVISADAS.add(k);
  EXCEPCIONES.push([new Date(), archivo, folio, motivo, 'sí']);
  registrar(ejecucion, folio, 'excepción', motivo);
}

function apartarArchivo(archivo, ejecucion, motivo) {
  excepcion(ejecucion, archivo.getName(), '(archivo completo)', motivo);
  archivo.moveTo(obtenerCarpeta(CARPETA_ERROR));
}

function leerExcepcionesAvisadas() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('excepciones');
  if (hoja.getLastRow() < 2) return new Set();
  return new Set(hoja.getRange(2, 2, hoja.getLastRow() - 1, 3).getValues()
    .map(([archivo, folio, motivo]) => claveExcepcion(archivo, String(folio), String(motivo))));
}

// Aviso al gerente (RF-04): solo si hubo excepciones
function avisarExcepciones(ejecucion) {
  if (!EXCEPCIONES.length) return;
  const correo = correoGerente();
  const lista = EXCEPCIONES.map(e => '• ' + e[2] + ' (' + e[1] + '): ' + e[3]).join('\n');
  MailApp.sendEmail(correo,
    'Fonda Doña Sofi · ' + EXCEPCIONES.length + ' excepción(es) en las ventas',
    'Ejecución ' + ejecucion + '\n\nEstas ventas se apartaron y NO se descontaron:\n\n' + lista +
    '\n\nEl resto de las ventas sí se procesó. Detalle en la pestaña "excepciones".');
  registrar(ejecucion, '-', 'aviso', 'Correo de excepciones enviado al gerente');
}

function correoGerente() {
  return PropertiesService.getScriptProperties().getProperty('CORREO_GERENTE')
    || Session.getEffectiveUser().getEmail();
}

function registrar(ejecucion, registro, paso, resultado) {
  BITACORA.push([new Date(), ejecucion, registro, paso, resultado]);
}

function guardarBitacoraYExcepciones() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (EXCEPCIONES.length) {
    const he = ss.getSheetByName('excepciones');
    he.getRange(he.getLastRow() + 1, 1, EXCEPCIONES.length, 5).setValues(EXCEPCIONES);
  }
  if (BITACORA.length) {
    const hb = ss.getSheetByName('bitacora');
    hb.getRange(hb.getLastRow() + 1, 1, BITACORA.length, 5).setValues(BITACORA);
  }
}

// =====================================================================
// 7. AYUDANTES
// =====================================================================
function obtenerCarpeta(nombre) {
  const it = DriveApp.getFoldersByName(nombre);
  if (!it.hasNext()) throw new Error('No existe la carpeta "' + nombre + '" en Drive');
  return it.next();
}

// Compara nombres sin importar mayúsculas, acentos ni espacios extra
function clave(texto) {
  return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function redondear(n) {
  return Math.round(n * 1000) / 1000;
}
