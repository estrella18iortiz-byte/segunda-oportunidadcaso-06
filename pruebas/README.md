# Pruebas

## Prueba 01 · `ventas_prueba_01.csv`

Inventario inicial: el de `datos/inventario.csv`.

| Folio | Qué prueba | Resultado esperado |
|---|---|---|
| V-0001 | 40 órdenes de tacos | Se descuenta; el bistec queda en 2.667 kg (≤ 3 → pasa al P2) |
| V-0002 | 20 sopas de fideo | Se descuenta: 5 paquetes de fideo (queda en 7) |
| V-0003 | 5 enchiladas | Se descuenta: 0.588 kg de pollo (queda en 7.412) |
| V-0004 | Platillo con acento («chicharrón») | Se reconoce igual y se descuenta |
| V-0005 | 4 sopes | Se descuenta: lechuga queda en 7.1 piezas (junto con V-0004) |
| V-0006 | Platillo que no existe (Pozole) | Excepción «Platillo que no existe» |
| V-0007 | Cantidad vacía | Excepción «Campo vacío» |
| V-0008 | Fecha 07/12/2026 | Excepción «Fecha con formato equivocado» |
| V-0002 (repetido) | Folio duplicado | Se ignora (bitácora: «duplicado») |
| V-0009 | Cantidad -1 | Excepción «Cantidad no válida» |

**Existencias esperadas al final:** bistec 2.667 · chicharrón 4.326 · pollo 7.412 · tortilla 7.825 · masa 10.064 · queso 2.548 · crema 2.765 · jitomate 5.046 · cebolla 3.695 · tomate verde 4.348 · lechuga 7.1 · fideo 7
(± 0.001 por redondeo).

**Además:** 4 filas en `excepciones`, 1 correo de excepciones al gerente, 5 filas en `ventas_procesadas`, el archivo pasa a `ventas_procesadas` y la bitácora muestra «P2 · Recibe: Bistec de res».

**Segunda corrida (mismo archivo):** las existencias no cambian; los 5 folios salen como «duplicado»; las 4 excepciones salen como «excepción repetida» y **no** se manda otro correo.

---

## Cómo correr todas las pruebas (se pueden repetir)

```
npm test
```

(o `node pruebas/correr_pruebas.js`). El script carga el código real de `flujo/Codigo.gs`, simula Drive, Sheets y Gmail, y revisa cada requisito. Al final imprime la tabla de resultados y cuántas pruebas pasan. Los correos de la prueba son inventados (`@ejemplo.com`).

## Prueba 02 · `ventas_prueba_02.csv` · existencia insuficiente (RF-10)

| Folio | Qué prueba | Resultado esperado |
|---|---|---|
| V-0201 | 100 tacos: piden 13.333 kg de bistec y solo hay 8 | Excepción «Existencia insuficiente de: Bistec de res»; el bistec sigue en 8 |
| V-0202 | 2 sopas de fideo | Se descuenta: fideo queda en 11.5 |

## Prueba 03 · `ventas_prueba_03.csv` + `inventario_prueba_03.csv` · pedidos por proveedor (RF-13, RF-14)

Inventario inicial: bistec 3.5, pollo 3.5 y queso 1.1 (el resto igual que `datos/`).

| Folio | Qué prueba | Resultado esperado |
|---|---|---|
| V-0301 | 5 tacos | Bistec queda en 2.833 (≤ 3) → pedir ⌈6 − 2.833⌉ = **4 kg** |
| V-0302 | 5 enchiladas | Pollo 2.912 (≤ 3) → **4 kg**; queso 0.942 (≤ 1) → ⌈2 − 0.942⌉ = **2 kg** |

**Esperado:** exactamente 2 correos de pedido: Carnicería (bistec y pollo) y Cremería (queso), con copia al gerente; 3 filas en `pedidos` con estado `pendiente`; 0 correos de excepciones.
**Segunda corrida:** 0 correos nuevos; la bitácora dice «P2 ya pedido».

## Prueba 07 · `ventas_prueba_07.csv` + `inventario_prueba_07.csv` · cambio de regla de la revisión 2

Inventario inicial: el de `datos/` (con la columna `factor_pedido`: 1.5 en Verdulería, vacío en los demás), pero con bistec 3.5 y jitomate 3.2.

| Folio | Qué prueba | Resultado esperado |
|---|---|---|
| V-0701 | 5 tacos | Bistec queda en 2.833 (≤ 3), factor vacío → 2 → ⌈6 − 2.833⌉ = **4 kg** (igual que antes) |
| V-0702 | 5 sopas de fideo | Jitomate: 400 g ÷ 0.88 = 0.455 kg → queda en 2.745 (≤ 3), factor 1.5 → ⌈4.5 − 2.745⌉ = **2 kg** (con la regla vieja eran 4 kg) |

**Esperado:** 2 correos de pedido: Carnicería (bistec 4 kg) y Verdulería (jitomate 2 kg).
**T-18c:** la prueba 03 usa una hoja **sin** la columna `factor_pedido` y sigue pidiendo con 2×: el cambio no rompe lo que ya funcionaba.

## Prueba del video · `ventas_video.csv`

Se corre sobre el inventario que tenía la nube el 9-dic después de la prueba 07 (bistec y jitomate ya con pedido `pendiente`).

| Folio | Qué prueba | Resultado esperado |
|---|---|---|
| V-0901 | 28 gorditas de chicharrón (con acento) | Chicharrón 4.326 → 1.968 (≤ 2) → pedido a Carnicería: ⌈2 × 2 − 1.968⌉ = **3 kg** |
| V-0902 | 4 sopas de fideo | Fideo 5.75 → 4.75 (≤ 5) → pedido a Verdulería con factor 1.5: ⌈7.5 − 4.75⌉ = **3 piezas** |
| V-0903 | 2 enchiladas | Se descuenta |
| V-0904 | Tamales | Excepción «Platillo que no existe» |
| V-0905 | Cantidad 0 | Excepción «Cantidad no válida» |
| V-0906 | Fecha 10/12/2026 | Excepción «Fecha con formato equivocado» |
| V-0901 (repetido) | Folio duplicado | Se ignora |

**Esperado:** 3 ventas descontadas, 3 excepciones, 1 correo al gerente con las 3 excepciones, 2 correos de pedido (Carnicería: chicharrón 3 kg; Verdulería: fideo 3 piezas), bistec y jitomate «P2 ya pedido», bitácora hasta «fin · Terminado».

## Prueba 04 y 05 · archivos con otro formato (RF-03)

| Archivo | Qué prueba | Resultado esperado |
|---|---|---|
| `ventas_prueba_04.txt` | No es CSV | Va a `ventas_con_error`; excepción «El archivo no es CSV» |
| `ventas_prueba_05.csv` | Encabezados equivocados | Va a `ventas_con_error`; excepción «Encabezados incorrectos» |

Los demás archivos de la misma corrida sí se procesan.

## Prueba 150 · `ventas_prueba_150.csv` · eficiencia (RNF-04)

150 ventas de 1 orden (30 de cada platillo). Todas se procesan, 0 excepciones, y la bitácora marca «Terminado». En la nube el tiempo se mide con la hora de la primera y la última fila de la bitácora.

## Falla provocada · proveedor sin correo

Si se borra la propiedad `CORREO_CARNICERIA`, el pedido no se envía ni se guarda, la bitácora muestra «Proveedor sin correo en las propiedades del script (CORREO_CARNICERIA)» y el flujo termina. Al volver a poner la propiedad, la siguiente corrida sí manda el pedido.

## Propiedades del script que usa el flujo

`CORREO_GERENTE`, `CORREO_CARNICERIA`, `CORREO_TORTILLERIA_MOLINO`, `CORREO_CREMERIA`, `CORREO_VERDULERIA` (Apps Script → Configuración del proyecto → Propiedades de la secuencia de comandos). Los valores no se suben al repositorio.

## Prueba 06 · `ventas_prueba_06_bom.csv` · CSV guardado con Excel

El archivo empieza con el carácter invisible BOM, usa fin de línea de Windows y trae «Gorditas de Chicharrón» con mayúscula y acento. **Esperado:** las 2 ventas se procesan y hay 0 excepciones.
