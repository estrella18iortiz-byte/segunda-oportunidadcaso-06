# Misión 7. Calidad

**Cliente:** Fonda Doña Sofi · **Caso 06:** Restaurante

Las pruebas se corren de dos formas:

- **Local (repetible):** `npm test` corre el código real de `flujo/Codigo.gs` con Drive, Sheets y Gmail simulados ([`pruebas/correr_pruebas.js`](pruebas/correr_pruebas.js)). Resultado actual: **24 de 24 pruebas pasan**.
- **En la nube:** se sube el CSV a la carpeta `ventas_entrada` de Drive, el activador lo procesa solo y se revisan la hoja **Fonda Doña Sofi**, Gmail y la bitácora.

---

## 1. Matriz de pruebas

«Obtenido» dice qué se vio en la nube cuando la prueba se corrió ahí, y si no, el resultado de `npm test`.

| Prueba | Requisito | Entrada | Esperado | Obtenido | Pasa |
|---|---|---|---|---|---|
| T-01 | RF-01 | `ventas_prueba_01.csv` en `ventas_entrada` | Bitácora «Inicia P1» sin dispararlo a mano | **Nube (6-dic):** bitácora «disparador · Inicia P1» y el archivo pasó a `ventas_procesadas` | Sí |
| T-02 | RF-02 | Prueba 01 (10 filas) | 5 ventas válidas en `ventas_procesadas` | **Nube:** 5 filas (V-0001 a V-0005) | Sí |
| T-03 | RF-03 | Prueba 01 | 4 excepciones con su motivo; el resto sí se descuenta | **Nube:** V-0006 «Platillo que no existe: Pozole», V-0007 «Campo vacío», V-0008 «Fecha con formato equivocado», V-0009 «Cantidad no válida: -1» | Sí |
| T-03b | RF-03 | `ventas_prueba_04.txt` y `ventas_prueba_05.csv` (encabezados equivocados) | Ambos a `ventas_con_error` con excepción; el CSV bueno sí se procesa | Local: igual que lo esperado | Sí |
| T-03c | RF-02, RF-03 | `ventas_prueba_06_bom.csv` (CSV de Excel con BOM y CRLF) | 2 ventas procesadas, 0 excepciones | Local: igual que lo esperado | Sí |
| T-04a | RF-04 | Prueba 01 | 1 correo al gerente con los 4 folios | **Nube:** correo «Fonda Doña Sofi · 4 excepción(es) en las ventas» (ejecución 20261206-005032) | Sí |
| T-04b | RF-04 | Prueba 01 por segunda vez | Sin correo nuevo; bitácora «excepción repetida» | **Nube (7-dic, 2 corridas):** 4 «excepción repetida» por corrida y ningún correo nuevo | Sí |
| T-04c | RF-04 | Prueba 03 (sin errores) | 0 correos de excepciones | **Nube (9-dic):** la bitácora no tiene el paso «aviso», así que no se mandó correo de excepciones | Sí |
| T-05a | RF-05 | Prueba 01 (V-0002 viene dos veces) | El segundo V-0002 se ignora | **Nube:** bitácora «V-0002 · duplicado» y fideo en 7 (no en 2) | Sí |
| T-05b | RF-05 | Prueba 01 por segunda vez | Existencias sin cambio y los folios salen como «duplicado» | **Nube (7-dic):** «0 venta(s) descontadas», inventario igual | Sí |
| T-06 | RF-06, RF-07, RF-08 | V-0001: 40 tacos | 4,800 g ÷ 0.90 = 5.333 kg de bistec; lechuga en piezas | **Nube:** bistec 8 → 2.667 kg; lechuga 7.1 piezas | Sí |
| T-07 | RF-09 | Prueba 01 | Existencias de [`pruebas/README.md`](pruebas/README.md) | **Nube:** las 12 existencias coinciden (bistec 2.667, chicharrón 4.326, pollo 7.412, tortilla 7.825, masa 10.064, queso 2.548, crema 2.765, jitomate 5.046, cebolla 3.695, tomate verde 4.348, lechuga 7.1, fideo 7) | Sí |
| T-08 | RF-10 | `ventas_prueba_02.csv`: 100 tacos con 8 kg de bistec | Excepción «Existencia insuficiente»; el bistec sigue en 8 | Local: igual que lo esperado | Sí |
| T-09 | RF-11 | Prueba 01 | El P2 arranca solo con el bistec | **Nube:** bitácora «P2 · Recibe: Bistec de res (2.667 kg)» | Sí |
| T-10 | RF-12 | `ventas_prueba_03.csv` sobre el inventario de la nube (bistec 2.667) | Bistec 2 kg → pedir 2×3 − 2 = **4 kg** | **Nube (9-dic 05:19):** fila `P-20261209-051950-1 · Carniceria · Bistec de res · 4 · kg · pendiente` | Sí |
| T-11 | RF-13 | Prueba 03 con `inventario_prueba_03.csv` | 2 correos: Carnicería (bistec y pollo) y Cremería (queso), copia al gerente | Local: 2 correos con 2 y 1 insumos. **Nube:** 1 correo a Carnicería con copia al gerente (solo el bistec estaba bajo) | Sí |
| T-12a/c | RF-14 | Prueba 01 y prueba 03 por segunda vez | Sin correo nuevo; bitácora «P2 ya pedido» | Local: igual que lo esperado | Sí |
| T-12b | RF-14 | El gerente marca el pedido como «surtido» | Se puede volver a pedir | Local: igual que lo esperado | Sí |
| T-13 | RNF-01 | Prueba 01 (correctas, con error y duplicadas) | Llega a «Terminado» | **Nube:** «fin · Terminado» en las 4 corridas | Sí |
| T-14 | RNF-02 | Revisar todo el repositorio | Sin contraseñas, tokens ni correos reales | Local: 0 hallazgos | Sí |
| T-15 | RNF-03 | Bitácora de cada corrida | Cada fila con fecha, registro, paso y resultado | **Nube:** 63 filas, todas con los 4 datos | Sí |
| T-16 | RNF-04 | `ventas_prueba_150.csv` | 150 ventas procesadas, 0 excepciones | Local: 150/150 en milisegundos. Ver medición en la sección 3 | Sí |
| T-18a/b | RF-12 (cambio de la revisión 2) | `ventas_prueba_07.csv` con `inventario_prueba_07.csv` | Jitomate 2.745 kg, factor 1.5 → ⌈4.5 − 2.745⌉ = **2 kg**; bistec con factor vacío sigue en **4 kg** | Local: igual que lo esperado. **Nube (9-dic 16:54):** correo a Verdulería «Jitomate: 2 kg» y fila `P-20261209-165450-1 · Verduleria · Jitomate · 2 · kg · pendiente`; el bistec ya tenía pedido pendiente → «P2 ya pedido» | Sí |
| T-18c | RF-12 (cambio) | Prueba 03 con una hoja sin la columna `factor_pedido` | Sigue pidiendo con 2× (queso 2 kg) | Local: igual que lo esperado | Sí |
| T-17 | RNF-01, RNF-03 | Borrar la propiedad `CORREO_CARNICERIA` | Excepción «Proveedor sin correo…», no se guarda el pedido y se reintenta | Local: igual que lo esperado | Sí |

---

## 2. Defectos encontrados

| # | Defecto | Cómo se encontró | Causa | Corrección | Commit |
|---|---|---|---|---|---|
| D-01 | Las primeras 4 corridas terminaron en «error general: No cuentas con el permiso para llamar a DriveApp.getFoldersByName» | Bitácora, filas 2 a 5 (5-dic) | El activador corrió antes de autorizar los permisos de Drive del script | Se ejecutó `instalarActivador()` a mano y se aceptaron los permisos; la siguiente corrida terminó bien | Sin commit: corrección de configuración en Apps Script |
| D-02 | Si una receta tiene un insumo que no está en el inventario, `calcularConsumo()` lanza un error y **se detiene todo el archivo** | Revisión de código contra RNF-01 | El error no se atrapaba por venta | `try / catch` por venta (la venta va a excepciones) y por archivo (el archivo va a `ventas_con_error`) | `b2b102b` |
| D-03 | La clave de una excepción se armaba igual en dos lugares | Revisión de código («sin repetir lógica») | Código copiado en `excepcion()` y `leerExcepcionesAvisadas()` | Una sola función `claveExcepcion()` | `b2b102b` |
| D-04 | La ejecución `20261206-0050` aparecía con fecha `5/12/2026` | Bitácora en la nube | El id usaba la zona `America/Mexico_City` escrita en el código, distinta de la de la hoja | El id usa `getSpreadsheetTimeZone()`; la hoja quedó en Ciudad de México. Comprobado: `20261209-0519` con fecha `9/12/2026` | `1b28efe` |
| D-05 | El BOM y el rango de acentos eran caracteres invisibles que se pierden al copiar el código a Apps Script; un CSV guardado con Excel daría «Encabezados incorrectos» | Revisión del código pegado en Apps Script | Caracteres especiales escritos tal cual en el código | Se escriben como `﻿` y `̀-ͯ`; se agregó la prueba 06 | `d0c2394` |
| D-06 | Solo quedaba la propiedad `CORREO_VERDULERIA`; faltaban las otras 4 | Revisión de Configuración del proyecto | Al capturarlas se escribió encima de la misma fila | Se capturaron las 5 propiedades en filas separadas. Si vuelve a pasar, la bitácora lo marca como «Proveedor sin correo» (T-17) | Sin commit: configuración |
| D-07 | La prueba T-15 fallaba aunque la bitácora estaba bien | `npm test` | `instanceof Date` no funciona entre contextos de `vm` en Node | Se revisa el tipo con `Object.prototype.toString` | `b2b102b` |

---

## 3. ISO/IEC 25010: evaluación de los requisitos no funcionales

| RNF | Atributo | Medición | Resultado | ¿Cumple? |
|---|---|---|---|---|
| RNF-01 | Fiabilidad (tolerancia a fallos) | De los registros enviados, ¿cuántos terminaron en su lugar correcto (descontado, excepción o duplicado)? | Nube, prueba 01: **10 de 10** (5 descontados, 4 excepciones, 1 duplicado). Local, prueba 150: **150 de 150**. Las 4 corridas de la nube llegaron a «Terminado» | Sí |
| RNF-02 | Seguridad (confidencialidad) | Valores secretos o correos reales dentro del repositorio (T-14) | **0**. Los 5 correos están en las propiedades del script y Apps Script usa la cuenta de la dueña, sin contraseñas | Sí |
| RNF-03 | Mantenibilidad (analizabilidad) | % de filas de bitácora con los 4 datos, y si una falla se puede ubicar solo con la bitácora | **100 %** de 63 filas en la nube. D-01 (permiso de Drive) se ubicó con la bitácora; en T-17 la bitácora nombra la propiedad que falta | Sí |
| RNF-04 | Eficiencia de desempeño (tiempo) | Tiempo desde que llega el archivo hasta «Terminado» | Nube, prueba 03: archivo subido a las **5:14**, pedido enviado a las **5:19**: **≈ 5 min**, casi todo es la espera del activador (cada 5 min). Procesar 150 ventas toma milisegundos en local, porque las hojas se leen y escriben en bloque | Sí (≤ 5 min de espera + segundos de proceso) |

---

## 4. Indicadores antes y después

Comparados con los datos de la [Misión 2](2-negocio.md).

| Indicador | Antes (a mano) | Después (automatizado) | Mejora |
|---|---|---|---|
| Tiempo por operación (cierre diario) | ≈ 91 min | ≈ 5 min del gerente para revisar el correo de excepciones; el flujo corre solo | ≈ **−95 %** (≈ 37 h al mes) |
| Errores de cálculo | ≈ 21 al mes (2 % de 1,040 cálculos) | **0** en las pruebas: las 12 existencias de la prueba 01 coinciden en la nube y pasan 24 de 24 pruebas locales | **−100 %** en las pruebas |
| Propio: tiempo desde la venta hasta que el proveedor recibe el pedido | Al final del cierre: ≈ 91 min, y solo si no se olvida | **≈ 5 min** (5:14 → 5:19); sin pedidos duplicados en la segunda corrida | ≈ **−95 %** |

---

## 5. Revisión de código

| Punto | Qué se encontró | Qué se hizo | Commit |
|---|---|---|---|
| Lógica repetida | La clave de excepción en dos funciones (D-03) y el correo del gerente que también lo necesitaba el P2 | `claveExcepcion()` y `correoGerente()` en una sola función cada una. Las reglas RN-01 a RN-05 viven en `calcularConsumo()` y `cantidadAPedir()` | `b2b102b` |
| Archivos sin uso | Ninguno: `datos/` lo usan las pruebas, `img/` la Misión 2 y `pruebas/*.csv` el script de pruebas | – | – |
| Secretos expuestos | Ninguno. Los correos están en las propiedades del script; T-14 revisa el repo en cada `npm test` | Se agregó `.gitignore` para `.clasprc.json` y `.clasp.json` | `b2b102b` |
| Versiones distintas a la ficha | No había archivo de versiones | `package.json` con Node 24.21.0, npm 11.19.0 y clasp 3.4.1, iguales a la ficha de la Misión 5 | `b2b102b` |
| Caracteres invisibles | BOM y acentos escritos tal cual (D-05) | Se escriben con `\u` | `d0c2394` |
