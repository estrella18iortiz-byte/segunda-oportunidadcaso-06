# Misión 6 · Cambio del cliente (revisión 2)

## 1. Lo que pidió el cliente

> «La Verdulería pasa todos los días. Si pido el doble del punto de reorden, la verdura se me echa a perder antes de usarla. Para la verdura quiero pedir menos; con lo demás sigan igual.»
> — Doña Sofi, revisión 2 (9 de diciembre de 2026)

En la revisión 2 el docente dejó que cada quien inventara el cambio del cliente. Escogí este porque cambia una regla del P2, toca la hoja, el código, los planos y las pruebas, y se puede comprobar con números.

## 2. Regla antes y después

| | Regla RN-05 · cantidad a pedir |
|---|---|
| **Antes** | (2 × punto de reorden) − existencia, redondeada hacia arriba |
| **Después** | (**factor de pedido** × punto de reorden) − existencia, redondeada hacia arriba. Verdulería: factor **1.5**. Los demás proveedores: factor vacío = **2** (como antes) |

**Ejemplo:** jitomate con existencia 2.745 kg y punto de reorden 3 kg.

| Regla | Cálculo | Se pide |
|---|---|---|
| Antes | ⌈2 × 3 − 2.745⌉ = ⌈3.255⌉ | 4 kg |
| Después | ⌈1.5 × 3 − 2.745⌉ = ⌈1.755⌉ | **2 kg** |

## 3. Cómo lo evalué

| Opción | Ventaja | Desventaja | ¿La elegí? |
|---|---|---|---|
| A. Escribir en el código «si es Verdulería, 1.5» | Es una sola línea | Si Doña Sofi cambia de idea otra vez hay que tocar el código y volver a probar; el nombre del proveedor quedaría escrito a mano en el código | No |
| B. Una columna `factor_pedido` en la hoja `inventario` | Doña Sofi o el gerente pueden cambiar el factor en la hoja sin tocar el código; la regla sigue en una sola función (`cantidadAPedir`) | Hay que agregar la columna en la hoja de la nube | **Sí** |

Para no romper lo que ya funcionaba, si la columna no existe o está vacía se usa **2**, que es la regla de antes. Así la hoja vieja sigue funcionando aunque todavía no tenga la columna.

## 4. Qué afectó

| Dónde | Qué cambió |
|---|---|
| Hoja `inventario` (nube) y [`datos/inventario.csv`](datos/inventario.csv) | Columna nueva `factor_pedido`: 1.5 en los 5 insumos de la Verdulería y vacía en los demás |
| [`flujo/Codigo.gs`](flujo/Codigo.gs) | Constante `FACTOR_PEDIDO_NORMAL = 2`; `leerInventario()` lee la columna `factor_pedido`; `cantidadAPedir()` usa `insumo.factor` en lugar del 2 fijo |
| [`3-requisitos.md`](3-requisitos.md) | Nuevo texto de RN-05 |
| [`4-planos.md`](4-planos.md) | CU-09, clase `Insumo` (atributo `factor_pedido`), diagrama de actividades y trazabilidad de RF-12 |
| [`pruebas/`](pruebas/README.md) | Prueba 07 nueva (`ventas_prueba_07.csv` + `inventario_prueba_07.csv`) y pruebas T-18a, T-18b y T-18c |
| [`7-calidad.md`](7-calidad.md) | Filas T-18 en la matriz de pruebas |
| [`datos/README.md`](datos/README.md) | Descripción de la columna nueva |

**Qué NO cambió:** el P1 (descuento de insumos, merma y unidades), el punto de reorden (RN-04), la agrupación por proveedor (RN-06), los duplicados (RN-07, RN-08), las excepciones y la bitácora.

## 5. Cómo lo apliqué

1. Rama `cambio-regla` desde `main`.
2. Agregué la columna `factor_pedido` a `datos/inventario.csv`.
3. Cambié `leerInventario()` y `cantidadAPedir()` en `flujo/Codigo.gs`.
4. Agregué la prueba 07 y corrí `npm test`: **27 de 27 pasan**. Las 24 pruebas de antes siguen pasando y hay 3 nuevas:
   - **T-18a:** jitomate con factor 1.5 → pide **2 kg** (antes eran 4).
   - **T-18b:** en la misma corrida, el bistec (factor vacío) sigue pidiendo **4 kg**.
   - **T-18c:** una hoja **sin** la columna `factor_pedido` sigue pidiendo con 2× (no rompe lo anterior).
5. En la nube: pegué el código nuevo en Apps Script, agregué la columna `factor_pedido` en la hoja `inventario` (1.5 en la Verdulería), puse el jitomate en 3.2 y subí `ventas_prueba_07.csv` a `ventas_entrada`. El activador lo corrió solo.
6. Pull request a `main`.

## 6. Prueba en la nube

| Qué | Esperado | Obtenido |
|---|---|---|
| Correo a la Verdulería | «Jitomate: 2 kg» | Correo «Fonda Doña Sofi · Pedido P-20261209-165450-1» con «Jitomate: 2 kg» (9-dic 4:54 p.m.) |
| Bistec (Carnicería) | Bajó al reorden, pero ya tenía un pedido `pendiente` de la mañana | Bistec 2 → 1.333 kg; bitácora «P2 ya pedido · Tiene un pedido pendiente, no se vuelve a pedir» (RN-08 sigue funcionando) |
| Hoja `pedidos` | 1 fila nueva `pendiente` | `P-20261209-165450-1 · Verduleria · Jitomate · 2 · kg · pendiente` |
| Hoja `inventario` | Jitomate 3.2 → 2.745 kg | 2.745 |
| Bitácora | Corrida completa | Ejecución `20261209-165450`: «P2 · Recibe: Bistec de res (1.333 kg), Jitomate (2.745 kg)» … «fin · Terminado» |
