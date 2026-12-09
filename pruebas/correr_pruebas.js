/**
 * Corre las pruebas del flujo en la computadora, sin tocar la nube.
 *
 *   npm test        (o:  node pruebas/correr_pruebas.js)
 *
 * Carga el código REAL de flujo/Codigo.gs y le da versiones de prueba de los
 * servicios de Google (Drive, Sheets, Gmail, LockService, Utilities, Properties).
 * La hoja empieza con datos/inventario.csv y datos/recetas.csv (o el inventario
 * que pida cada prueba) y los CSV de entrada son los de esta carpeta.
 * Los correos son inventados (@ejemplo.com) y solo existen dentro de la prueba.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const leer = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const CODIGO = leer('flujo/Codigo.gs');

// ---------------------------------------------------------------- CSV
function parseCsv(texto) {
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}
const tablaCsv = rel => parseCsv(leer(rel).trim()).map(f => f.map(v => (v !== '' && !isNaN(v) ? Number(v) : v)));

// ---------------------------------------------------------------- Mundo simulado
function crearMundo({ inventario = 'datos/inventario.csv', propiedades } = {}) {
  const hojas = {
    inventario: tablaCsv(inventario),
    recetas: tablaCsv('datos/recetas.csv'),
    ventas_procesadas: [['folio_venta', 'fecha', 'platillo', 'cantidad', 'archivo', 'procesada_en']],
    excepciones: [['fecha_hora', 'archivo', 'folio_venta', 'motivo', 'avisado']],
    pedidos: [['id_pedido', 'fecha', 'proveedor', 'insumo', 'cantidad', 'unidad', 'estado']],
    bitacora: [['fecha_hora', 'ejecucion', 'registro', 'paso', 'resultado']]
  };
  const carpetas = { ventas_entrada: [], ventas_procesadas: [], ventas_con_error: [] };
  const correos = [];
  const props = propiedades || {
    CORREO_GERENTE: 'gerente@ejemplo.com',
    CORREO_CARNICERIA: 'carniceria@ejemplo.com',
    CORREO_TORTILLERIA_MOLINO: 'tortilleria@ejemplo.com',
    CORREO_CREMERIA: 'cremeria@ejemplo.com',
    CORREO_VERDULERIA: 'verduleria@ejemplo.com'
  };
  let reloj = 0;

  const hoja = nombre => {
    const d = hojas[nombre];
    if (!d) return null;
    const rango = (r, c, nr = 1, nc = 1) => ({
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (d[r - 1 + i] || [])[c - 1 + j] ?? '')),
      setValues: vals => vals.forEach((f, i) => { d[r - 1 + i] = d[r - 1 + i] || []; f.forEach((v, j) => { d[r - 1 + i][c - 1 + j] = v; }); }),
      setValue: v => { d[r - 1] = d[r - 1] || []; d[r - 1][c - 1] = v; }
    });
    return {
      getDataRange: () => rango(1, 1, d.length, Math.max(...d.map(f => f.length))),
      getRange: rango,
      getLastRow: () => d.length,
      getLastColumn: () => Math.max(...d.map(f => f.length))
    };
  };
  const iterador = lista => { const l = lista.slice(); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
  const carpeta = nombre => ({
    nombre,
    getFiles: () => iterador(carpetas[nombre])
  });
  const archivo = (nombre, texto) => {
    const f = {
      getName: () => nombre,
      getBlob: () => ({ getDataAsString: () => texto }),
      moveTo: dest => {
        Object.values(carpetas).forEach(l => { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); });
        carpetas[dest.nombre].push(f);
      }
    };
    return f;
  };

  const contexto = {
    console,
    Logger: { log: () => {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: hoja, getSpreadsheetTimeZone: () => 'America/Mexico_City' }) },
    DriveApp: { getFoldersByName: n => iterador(carpetas[n] ? [carpeta(n)] : []) },
    MailApp: { sendEmail: (para, asunto, cuerpo, opciones = {}) => correos.push({ para, asunto, cuerpo, cc: opciones.cc }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'duena@ejemplo.com' }) },
    ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => {} }) }) }) },
    Utilities: {
      parseCsv,
      formatDate: () => '20261208-0800' + String(reloj++).padStart(2, '0')
    }
  };
  vm.createContext(contexto);
  vm.runInContext(CODIGO, contexto, { filename: 'Codigo.gs' });

  return {
    hojas, carpetas, correos, props,
    subir: (rel, nombre) => carpetas.ventas_entrada.push(archivo(nombre || path.basename(rel), leer(rel))),
    correr: () => vm.runInContext('revisarCarpeta()', contexto),
    existencia: insumo => {
      const inv = hojas.inventario, c = inv[0].indexOf('existencia');
      return inv.find(f => f[0] === insumo)[c];
    },
    bitacora: () => hojas.bitacora.slice(1).map(f => f[3] + ' · ' + f[4]),
    filas: nombre => hojas[nombre].length - 1
  };
}

// ---------------------------------------------------------------- Mini marco de pruebas
const resultados = [];
function prueba(id, requisito, nombre, fn) {
  try { fn(); resultados.push({ id, requisito, nombre, pasa: true }); }
  catch (e) { resultados.push({ id, requisito, nombre, pasa: false, error: e.message }); }
}
function igual(obtenido, esperado, que) {
  if (obtenido !== esperado) throw new Error(que + ': se esperaba ' + JSON.stringify(esperado) + ', se obtuvo ' + JSON.stringify(obtenido));
}
function cerca(obtenido, esperado, que) {
  if (Math.abs(obtenido - esperado) > 0.0011) throw new Error(que + ': se esperaba ' + esperado + ', se obtuvo ' + obtenido);
}
function contiene(lista, texto, que) {
  if (!lista.some(l => l.includes(texto))) throw new Error(que + ': no aparece «' + texto + '»');
}

// ================================================================ PRUEBA 01
// Ventas correctas, con error, duplicadas y con acentos. Inventario inicial de datos/.
{
  const m = crearMundo();
  m.subir('pruebas/ventas_prueba_01.csv');
  m.correr();
  const correosExc = () => m.correos.filter(c => c.asunto.includes('excepción'));
  const pedidos = () => m.correos.filter(c => c.asunto.includes('Pedido'));

  prueba('T-01', 'RF-01', 'El archivo en ventas_entrada dispara el P1', () => {
    contiene(m.bitacora(), 'disparador · Inicia P1', 'bitácora');
    igual(m.carpetas.ventas_procesadas.length, 1, 'archivo movido a ventas_procesadas');
  });
  prueba('T-02', 'RF-02', 'Se procesan 5 ventas válidas y se rechazan 4', () => {
    igual(m.filas('ventas_procesadas'), 5, 'filas en ventas_procesadas');
  });
  prueba('T-03', 'RF-03', 'Las 4 inválidas quedan en excepciones con su motivo', () => {
    igual(m.filas('excepciones'), 4, 'filas en excepciones');
    const motivos = m.hojas.excepciones.slice(1).map(f => f[2] + ' ' + f[3]);
    contiene(motivos, 'V-0006 Platillo que no existe', 'V-0006');
    contiene(motivos, 'V-0007 Campo vacío', 'V-0007');
    contiene(motivos, 'V-0008 Fecha con formato equivocado', 'V-0008');
    contiene(motivos, 'V-0009 Cantidad no válida', 'V-0009');
  });
  prueba('T-04a', 'RF-04', 'El gerente recibe 1 correo de excepciones', () => {
    igual(correosExc().length, 1, 'correos de excepciones');
    igual(correosExc()[0].para, 'gerente@ejemplo.com', 'destinatario');
  });
  prueba('T-05a', 'RF-05', 'El folio V-0002 repetido se ignora', () => {
    contiene(m.bitacora(), 'duplicado · Folio ya procesado', 'bitácora');
    cerca(m.existencia('Fideo (paquete)'), 7, 'fideo (solo 1 vez 20 sopas)');
  });
  prueba('T-06', 'RF-06 RF-07 RF-08', 'Receta × merma × conversión (bistec en kg, lechuga en piezas)', () => {
    cerca(8 - m.existencia('Bistec de res'), 5.333, 'bistec descontado (4,800 g ÷ 0.90 ÷ 1000)');
    cerca(m.existencia('Lechuga'), 7.1, 'lechuga en piezas');
  });
  prueba('T-07', 'RF-09', 'Existencias finales de la prueba 01', () => {
    const esperado = {
      'Bistec de res': 2.667, 'Chicharron prensado': 4.326, 'Pechuga de pollo': 7.412, 'Tortilla de maiz': 7.825,
      'Masa de maiz': 10.064, 'Queso fresco': 2.548, 'Crema': 2.765, 'Jitomate': 5.046, 'Cebolla': 3.695,
      'Tomate verde': 4.348, 'Lechuga': 7.1, 'Fideo (paquete)': 7
    };
    Object.entries(esperado).forEach(([k, v]) => cerca(m.existencia(k), v, k));
  });
  prueba('T-09', 'RF-11', 'Al terminar el P1 arranca solo el P2 con el bistec', () => {
    contiene(m.bitacora(), 'P2 · Recibe: Bistec de res', 'bitácora');
  });
  prueba('T-10', 'RF-12', 'Bistec 2.667 kg con reorden 3 → pedir 4 kg', () => {
    igual(m.filas('pedidos'), 1, 'filas en pedidos');
    const p = m.hojas.pedidos[1];
    igual(p[2] + '|' + p[3] + '|' + p[4] + '|' + p[5] + '|' + p[6], 'Carniceria|Bistec de res|4|kg|pendiente', 'pedido');
    igual(pedidos().length, 1, 'correos de pedido');
    igual(pedidos()[0].para, 'carniceria@ejemplo.com', 'destinatario');
    igual(pedidos()[0].cc, 'gerente@ejemplo.com', 'copia al gerente');
  });
  prueba('T-13', 'RNF-01', 'Con errores y duplicados el flujo llega a «Terminado»', () => {
    contiene(m.bitacora(), 'fin · Terminado', 'bitácora');
  });
  prueba('T-15', 'RNF-03', 'Cada fila de la bitácora tiene fecha, registro, paso y resultado', () => {
    m.hojas.bitacora.slice(1).forEach((f, i) => {
      if (Object.prototype.toString.call(f[0]) !== '[object Date]' || !f[2] || !f[3] || !f[4]) throw new Error('fila ' + (i + 2) + ' incompleta: ' + JSON.stringify(f));
    });
  });

  // Segunda corrida con el mismo archivo
  const antes = JSON.stringify(m.hojas.inventario);
  const nCorreos = m.correos.length;
  m.carpetas.ventas_entrada.push(...m.carpetas.ventas_procesadas.splice(0));
  m.correr();
  prueba('T-05b', 'RF-05', 'Segunda corrida: existencias iguales y 5 folios «duplicado»', () => {
    igual(JSON.stringify(m.hojas.inventario), antes, 'inventario');
    igual(m.filas('ventas_procesadas'), 5, 'ventas_procesadas');
    igual(m.bitacora().filter(l => l.startsWith('duplicado')).length, 1 + 6, 'duplicados (1 de la 1.ª corrida + 6 de la 2.ª)');
  });
  prueba('T-04b', 'RF-04', 'Segunda corrida: excepciones repetidas sin correo nuevo', () => {
    igual(m.filas('excepciones'), 4, 'excepciones');
    igual(m.bitacora().filter(l => l.startsWith('excepción repetida')).length, 4, 'excepciones repetidas');
  });
  prueba('T-12a', 'RF-14', 'Segunda corrida: no se repite el pedido del bistec', () => {
    igual(m.correos.length, nCorreos, 'correos nuevos');
    igual(m.filas('pedidos'), 1, 'pedidos');
    contiene(m.bitacora(), 'P2 ya pedido · Tiene un pedido pendiente', 'bitácora');
  });

  // El gerente marca el pedido como surtido → el siguiente día sí se puede volver a pedir
  m.hojas.pedidos[1][6] = 'surtido';
  m.carpetas.ventas_entrada.push(...m.carpetas.ventas_procesadas.splice(0));
  m.correr();
  prueba('T-12b', 'RF-14', 'Un pedido «surtido» ya no bloquea pedir de nuevo', () => {
    igual(m.filas('pedidos'), 2, 'pedidos');
  });
}

// ================================================================ PRUEBA 02 · existencia insuficiente
{
  const m = crearMundo();
  m.subir('pruebas/ventas_prueba_02.csv');
  m.correr();
  prueba('T-08', 'RF-10', '100 tacos piden 13.333 kg de bistec y solo hay 8: no se descuenta', () => {
    cerca(m.existencia('Bistec de res'), 8, 'bistec sin cambio');
    contiene(m.hojas.excepciones.slice(1).map(f => f[2] + ' ' + f[3]), 'V-0201 Existencia insuficiente de: Bistec de res', 'excepción');
    cerca(m.existencia('Fideo (paquete)'), 11.5, 'la otra venta (V-0202) sí se descuenta');
  });
}

// ================================================================ PRUEBA 03 · pedidos agrupados por proveedor
{
  const m = crearMundo({ inventario: 'pruebas/inventario_prueba_03.csv' });
  m.subir('pruebas/ventas_prueba_03.csv');
  m.correr();
  const pedidos = m.correos.filter(c => c.asunto.includes('Pedido'));
  prueba('T-11', 'RF-13', 'Bistec y pollo (Carnicería) + queso (Cremería) → exactamente 2 correos', () => {
    igual(pedidos.length, 2, 'correos de pedido');
    const carn = pedidos.find(c => c.para === 'carniceria@ejemplo.com');
    const crem = pedidos.find(c => c.para === 'cremeria@ejemplo.com');
    if (!carn || !crem) throw new Error('faltan correos: ' + pedidos.map(c => c.para).join(', '));
    igual((carn.cuerpo.match(/• /g) || []).length, 2, 'insumos en el pedido de Carnicería');
    igual((crem.cuerpo.match(/• /g) || []).length, 1, 'insumos en el pedido de Cremería');
    if (!carn.cuerpo.includes('Bistec de res: 4 kg') || !carn.cuerpo.includes('Pechuga de pollo: 4 kg')) throw new Error('cantidades Carnicería: ' + carn.cuerpo);
    if (!crem.cuerpo.includes('Queso fresco: 2 kg')) throw new Error('cantidad Cremería: ' + crem.cuerpo);
  });
  prueba('T-04c', 'RF-04', 'Sin excepciones no se manda correo al gerente', () => {
    igual(m.correos.filter(c => c.asunto.includes('excepción')).length, 0, 'correos de excepciones');
  });
  m.carpetas.ventas_entrada.push(...m.carpetas.ventas_procesadas.splice(0));
  m.correr();
  prueba('T-12c', 'RF-14', 'Segunda corrida de la prueba 03: cada proveedor recibió un solo correo', () => {
    igual(m.correos.filter(c => c.asunto.includes('Pedido')).length, 2, 'correos de pedido en total');
    igual(m.filas('pedidos'), 3, 'filas en pedidos');
  });
}

// ================================================================ PRUEBA 07 · cambio de regla (revisión 2): factor por proveedor
// La Verdulería tiene factor_pedido 1.5; Carnicería lo tiene vacío (→ 2, la regla de antes).
{
  const m = crearMundo({ inventario: 'pruebas/inventario_prueba_07.csv' });
  m.subir('pruebas/ventas_prueba_07.csv');
  m.correr();
  const pedidos = m.correos.filter(c => c.asunto.includes('Pedido'));
  const verd = pedidos.find(c => c.para === 'verduleria@ejemplo.com');
  const carn = pedidos.find(c => c.para === 'carniceria@ejemplo.com');
  prueba('T-18a', 'RF-12 (cambio)', 'Jitomate 2.745 kg, reorden 3, factor 1.5 → ⌈4.5 − 2.745⌉ = 2 kg (antes eran 4)', () => {
    cerca(m.existencia('Jitomate'), 2.745, 'jitomate después de 5 sopas');
    if (!verd || !verd.cuerpo.includes('Jitomate: 2 kg')) throw new Error('pedido Verdulería: ' + (verd ? verd.cuerpo : 'no llegó'));
  });
  prueba('T-18b', 'RF-12 (cambio)', 'En la misma corrida, el bistec (factor vacío) sigue con 2×: pedir 4 kg', () => {
    if (!carn || !carn.cuerpo.includes('Bistec de res: 4 kg')) throw new Error('pedido Carnicería: ' + (carn ? carn.cuerpo : 'no llegó'));
  });
  prueba('T-18c', 'RF-12 (cambio)', 'Una hoja sin la columna factor_pedido sigue funcionando con 2× (prueba 03 sin cambios)', () => {
    const viejo = crearMundo({ inventario: 'pruebas/inventario_prueba_03.csv' });
    igual(viejo.hojas.inventario[0].includes('factor_pedido'), false, 'la hoja de la prueba 03 no tiene la columna');
    viejo.subir('pruebas/ventas_prueba_03.csv');
    viejo.correr();
    contiene(viejo.correos.map(c => c.cuerpo), 'Queso fresco: 2 kg', 'pedido de queso con 2×');
  });
}

// ================================================================ PRUEBA 04 y 05 · archivos con otro formato
{
  const m = crearMundo();
  m.subir('pruebas/ventas_prueba_04.txt');
  m.subir('pruebas/ventas_prueba_05.csv');
  m.subir('pruebas/ventas_prueba_02.csv');
  m.correr();
  prueba('T-03b', 'RF-03', 'Archivo .txt y CSV con encabezados equivocados van a ventas_con_error; el resto sigue', () => {
    igual(m.carpetas.ventas_con_error.map(f => f.getName()).sort().join(','), 'ventas_prueba_04.txt,ventas_prueba_05.csv', 'ventas_con_error');
    contiene(m.hojas.excepciones.slice(1).map(f => f[3]), 'El archivo no es CSV', 'excepción .txt');
    contiene(m.hojas.excepciones.slice(1).map(f => f[3]), 'Encabezados incorrectos', 'excepción encabezados');
    igual(m.carpetas.ventas_procesadas.length, 1, 'el CSV bueno sí se procesó');
  });
}

// ================================================================ PRUEBA 06 · CSV guardado con Excel (BOM, CRLF y mayúsculas/acentos)
{
  const m = crearMundo();
  m.subir('pruebas/ventas_prueba_06_bom.csv');
  m.correr();
  prueba('T-03c', 'RF-02 RF-03', 'CSV de Excel con BOM y fin de línea Windows se lee bien', () => {
    igual(m.filas('excepciones'), 0, 'excepciones');
    igual(m.filas('ventas_procesadas'), 2, 'ventas procesadas');
  });
}

// ================================================================ Falla provocada · proveedor sin correo
{
  const m = crearMundo();
  delete m.props.CORREO_CARNICERIA;
  m.subir('pruebas/ventas_prueba_01.csv');
  m.correr();
  prueba('T-17', 'RNF-01 RNF-03', 'Sin el correo de Carnicería: excepción en bitácora, no se guarda pedido y se reintenta', () => {
    igual(m.filas('pedidos'), 0, 'pedidos guardados');
    contiene(m.bitacora(), 'excepción · Proveedor sin correo en las propiedades del script (CORREO_CARNICERIA)', 'bitácora');
    contiene(m.bitacora(), 'fin · Terminado', 'el flujo terminó');
    m.props.CORREO_CARNICERIA = 'carniceria@ejemplo.com';
    m.carpetas.ventas_entrada.push(...m.carpetas.ventas_procesadas.splice(0));
    m.correr();
    igual(m.filas('pedidos'), 1, 'pedido guardado al corregir la propiedad');
  });
}

// ================================================================ RNF-04 · 150 ventas
{
  const m = crearMundo();
  m.subir('pruebas/ventas_prueba_150.csv');
  const t0 = Date.now();
  m.correr();
  const ms = Date.now() - t0;
  prueba('T-16', 'RNF-04', '150 ventas se procesan completas (P1 + P2)', () => {
    igual(m.filas('ventas_procesadas'), 150, 'ventas procesadas');
    igual(m.filas('excepciones'), 0, 'excepciones');
    contiene(m.bitacora(), 'fin · Terminado', 'bitácora');
  });
  resultados[resultados.length - 1].nombre += ' (local: ' + ms + ' ms; en la nube se mide con la bitácora)';
}

// ================================================================ RNF-02 · sin secretos en el repo
prueba('T-14', 'RNF-02', 'El repositorio no tiene contraseñas, tokens ni correos reales', () => {
  const malos = [];
  const revisar = dir => fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    if (['.git', 'node_modules'].includes(e.name)) return;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return revisar(p);
    if (/\.(png|drawio)$/.test(e.name)) return;
    const t = fs.readFileSync(p, 'utf8');
    (t.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [])
      .filter(c => !/@ejemplo\.com$|@anthropic\.com$|^noreply@/.test(c)).forEach(c => malos.push(e.name + ': ' + c));
    (t.match(/(password|token|api[_-]?key|secret)\s*[:=]\s*['"][^'"]+['"]/gi) || []).forEach(c => malos.push(e.name + ': ' + c));
  });
  revisar(RAIZ);
  if (malos.length) throw new Error(malos.join('; '));
});

// ---------------------------------------------------------------- Reporte
console.log('\n| Prueba | Requisito | Qué revisa | Pasa |\n|---|---|---|---|');
resultados.forEach(r => console.log('| ' + r.id + ' | ' + r.requisito + ' | ' + r.nombre + ' | ' + (r.pasa ? 'Sí' : 'NO') + ' |'));
const fallas = resultados.filter(r => !r.pasa);
fallas.forEach(r => console.log('\n✗ ' + r.id + ': ' + r.error));
console.log('\n' + (resultados.length - fallas.length) + ' de ' + resultados.length + ' pruebas pasan.');
process.exitCode = fallas.length ? 1 : 0;
