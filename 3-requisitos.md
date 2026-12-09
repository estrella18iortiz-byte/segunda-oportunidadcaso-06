# Misión 3. Requisitos

**Cliente:** Fonda Doña Sofi · **Caso 06:** Restaurante

Los datos de ejemplo (inventario y recetas) están en [`datos/`](datos/README.md).

**Entrada del Proceso 1:** archivo de ventas del día (CSV) con una fila por venta:
`folio_venta, fecha, platillo, cantidad`.
**Responsable:** el gerente de la fonda; recibe los avisos de excepciones y la copia de los pedidos.

---

## 1. Reglas de negocio

Las reglas son **del negocio** (cómo trabaja la fonda), no del sistema. Los requisitos las cumplen.

| ID | Regla |
|---|---|
| **RN-01** | **Restricción 1 (unidades):** las recetas están en gramos; el inventario en kg o piezas. Para descontar: kg = gramos ÷ 1000; piezas = gramos ÷ gramos por pieza. |
| **RN-02** | **Restricción 2 (merma):** cada insumo tiene su % de merma. Lo que se gasta en realidad es: gramos reales = gramos de receta ÷ (1 − merma). |
| **RN-03** | Lo que se descuenta de un insumo = gramos de receta × órdenes vendidas, con merma (RN-02) y convertido (RN-01). |
| **RN-04** | Un insumo llega a su punto de reorden cuando su existencia es **menor o igual** a su punto de reorden. |
| **RN-05** | Cantidad a pedir = (factor de pedido × punto de reorden) − existencia, redondeada hacia arriba a kg o pieza entera. El factor está en la columna `factor_pedido` del inventario: la Verdulería tiene 1.5 y si está vacío se usa 2. *(Cambiada en la revisión 2, ver [6-cambio.md](6-cambio.md). Antes: 2 × punto de reorden − existencia.)* |
| **RN-06** | Los pedidos se agrupan por proveedor: un solo pedido por proveedor con todos sus insumos que llegaron al punto de reorden. |
| **RN-07** | Cada venta se identifica por su `folio_venta`. Un folio ya procesado no se vuelve a descontar. |
| **RN-08** | No se genera otro pedido de un insumo que ya tiene un pedido pendiente (no surtido). |
| **RN-09** | Una venta es válida si tiene todos sus campos, la fecha tiene formato AAAA-MM-DD, la cantidad es un entero mayor que 0 y el platillo existe en las recetas. |
| **RN-10** | La existencia nunca puede quedar negativa. |

---

## 2. Requisitos funcionales

| ID | Requisito | Tipo | Regla relacionada | Se cumple si… |
|---|---|---|---|---|
| **RF-01** | El sistema inicia el Proceso 1 solo cuando llega el archivo de ventas del día. | Funcional · P1 | – | Al subir un archivo de ventas, la bitácora registra el inicio del P1 en menos de 10 min sin que nadie lo dispare a mano. |
| **RF-02** | El sistema valida cada venta antes de procesarla. | Funcional · P1 | RN-09 | Con un archivo de 10 ventas, 2 de ellas con cantidad vacía y con platillo inexistente, se procesan 8 y las 2 se marcan como inválidas. |
| **RF-03** | El sistema aparta las ventas inválidas en una lista de excepciones con su motivo, y el resto sigue. | Funcional · P1 | RN-09 | Cada venta inválida aparece en la hoja de excepciones con su folio y motivo, y las ventas válidas del mismo archivo sí se descuentan. |
| **RF-04** | El sistema avisa por correo al gerente cuando hay excepciones. | Funcional · P1 | – | Si hay al menos 1 excepción, el gerente recibe un correo con la lista de folios y motivos; si no hay, no recibe correo. |
| **RF-05** | El sistema ignora las ventas cuyo folio ya fue procesado. | Funcional · P1 | RN-07 | Al cargar dos veces el mismo archivo, la existencia de cada insumo es la misma que después de la primera carga. |
| **RF-06** | El sistema calcula los insumos usados por cada venta según la receta del platillo. | Funcional · P1 | RN-03 | 10 órdenes de tacos de bistec dan 1,200 g de bistec, 900 g de tortilla y 200 g de cebolla (antes de merma). |
| **RF-07** | El sistema aplica el % de merma de cada insumo. | Funcional · P1 | RN-02 | 1,200 g de bistec con 10 % de merma dan 1,333.3 g. |
| **RF-08** | El sistema convierte los gramos a la unidad del inventario (kg o pieza). | Funcional · P1 | RN-01 | 1,333.3 g de bistec dan 1.333 kg; 300 g de lechuga con 20 % de merma dan 0.75 piezas. |
| **RF-09** | El sistema descuenta del inventario los insumos usados. | Funcional · P1 | RN-03, RN-10 | Con existencia de bistec de 8 kg y 10 órdenes de tacos, la existencia queda en 6.667 kg. |
| **RF-10** | Si una venta dejaría un insumo en negativo, el sistema no la descuenta y la aparta como excepción «existencia insuficiente». | Funcional · P1 | RN-10 | Con 1 kg de bistec y 10 órdenes de tacos (1.333 kg), la existencia sigue en 1 kg y la venta aparece en excepciones. |
| **RF-11** | Al terminar el Proceso 1, el sistema inicia solo el Proceso 2 con los insumos que quedaron en o bajo su punto de reorden. | Funcional · Paso P1 → P2 | RN-04 | Si después del P1 el bistec queda en 2.5 kg (reorden 3 kg), la bitácora muestra que el P2 arrancó sin intervención y recibió el bistec. Si ninguno llegó, el P2 no genera pedidos. |
| **RF-12** | El sistema calcula la cantidad a pedir de cada insumo. | Funcional · P2 | RN-05 | Bistec con existencia 2.5 kg y reorden 3 kg: pedido de (6 − 2.5) = 3.5 → **4 kg**. |
| **RF-13** | El sistema arma un pedido por proveedor con todos sus insumos a pedir y lo envía por correo al proveedor con copia al gerente. | Funcional · P2 | RN-06 | Si bistec y pollo (Carnicería) y queso (Cremería) llegan al reorden, se envían exactamente 2 correos: uno a Carnicería con 2 insumos y uno a Cremería con 1. |
| **RF-14** | El sistema no repite pedidos de insumos que ya tienen un pedido pendiente. | Funcional · P2 | RN-08 | Al correr el flujo dos veces con los mismos datos, cada proveedor recibe un solo correo de pedido. |

---

## 3. Requisitos no funcionales (ISO/IEC 25010)

| ID | Requisito | Atributo ISO/IEC 25010 | Se cumple si… |
|---|---|---|---|
| **RNF-01** | Un registro con error no detiene el flujo; los dos procesos terminan solos en la nube. | **Fiabilidad** (tolerancia a fallos) | Con un archivo que trae ventas correctas, con error y duplicadas, el flujo llega hasta los pedidos sin que nadie lo toque y la bitácora marca «terminado». |
| **RNF-02** | Las contraseñas y claves (correo, hojas) se guardan en los secretos de la herramienta, nunca en el código ni en el repositorio. | **Seguridad** (confidencialidad) | Buscar en el repositorio palabras como `password`, `token` o `key` no muestra ningún valor real. |
| **RNF-03** | Cada ejecución deja en la bitácora la fecha, el registro, el paso y el resultado, para encontrar fallas. | **Mantenibilidad** (analizabilidad) | Después de una ejecución, la bitácora tiene una fila por cada paso con esos 4 datos, y con ella se identifica en qué paso falló una ejecución con error. |
| **RNF-04** | El flujo procesa un día normal de ventas en poco tiempo. | **Eficiencia de desempeño** (comportamiento en el tiempo) | Un archivo de 150 ventas se procesa (P1 + P2) en menos de 5 minutos desde que llega. |
