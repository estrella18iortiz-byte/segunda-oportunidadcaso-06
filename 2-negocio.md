# Misión 2. El negocio

**Cliente:** Fonda Doña Sofi (negocio y datos inventados).
Fonda pequeña de comida mexicana casera, abierta de lunes a sábado de 8:00 a.m. a 6:00 p.m., con 6 empleados.
Platillos: tacos, sopa, enchiladas, gorditas y sopes.

---

## 1. Lienzo de modelo de negocio

| Bloque | Fonda Doña Sofi |
|---|---|
| **1. Segmentos de clientes** | Trabajadores de oficinas y talleres cercanos, estudiantes y familias de la colonia |
| **2. Propuesta de valor** | Comida mexicana casera (tacos, sopas, enchiladas, gorditas y sopes), rápida, abundante y a precio accesible |
| **3. Canales** | Venta en el local, para llevar y pedidos por WhatsApp |
| **4. Relación con clientes** | Trato personal, clientes frecuentes y promoción de comida corrida (sopa + plato fuerte) |
| **5. Fuentes de ingreso** | Venta de platillos y bebidas, cobrada en efectivo y con tarjeta |
| **6. Recursos clave** | Cocina y equipo, cocineras, **recetas estandarizadas** e **inventario de insumos** (masa, carne, pollo, queso, verduras, tortillas) |
| **7. Actividades clave** | Preparar y vender platillos, **descontar los insumos usados del inventario** y **hacer pedidos a proveedores** |
| **8. Socios clave** | **Proveedores:** carnicería (res, pollo, chorizo), tortillería y molino (masa, tortillas), cremería (queso, crema) y verdulería (jitomate, cebolla, lechuga) |
| **9. Estructura de costos** | Insumos (el gasto más grande), sueldos, renta, gas y luz, y **merma** (desperdicio de insumos) |

**Relación con la automatización:** el Proceso 1 cuida el inventario (bloque 6) y hace la actividad de descontar insumos (bloque 7). El Proceso 2 hace los pedidos (bloque 7) a los proveedores (bloque 8). Al controlar la merma se reducen los costos (bloque 9).

---

## 2. Diagrama BPMN del proceso actual (AS-IS)

Hecho en diagrams.net. El archivo editable está en [`img/bpmn-as-is.drawio`](img/bpmn-as-is.drawio).

![BPMN AS-IS de la Fonda Doña Sofi](img/bpmn-as-is.png)

**Participantes (carriles):** Cajero, Encargado de almacén, Gerente y Proveedor.

- **Proceso 1 (descontar inventario):** el encargado busca la receta de cada platillo, calcula los gramos usados, suma la merma, convierte a kg o piezas, resta del inventario y compara con el punto de reorden.
- **Proceso 2 (pedidos a proveedores):** si algún insumo llegó a su punto de reorden, se hace la lista de faltantes, el gerente la separa por proveedor y envía los pedidos por WhatsApp o llamada.

Hoy todo se hace a mano, con libreta y calculadora.

---

## 3. Datos del proceso actual

Como el caso es ficticio, cada número se justifica con una estimación explicada paso a paso.

### Dato 1. Operaciones al mes

Una operación es **el cierre diario**: se descuentan los insumos de lo vendido (Proceso 1) y se hacen los pedidos que hagan falta (Proceso 2).

| Paso | Cálculo | Resultado |
|---|---|---|
| Días que abre al mes | 6 días × 4.33 semanas | 26 días |
| Cierres al mes | 1 cierre × 26 días | **26 cierres** |
| Platillos al día | Desayuno ≈ 50 + comida ≈ 100 | 150 platillos |
| Platillos al mes | 150 × 26 | **3,900 platillos** |
| Pedidos al mes | 4 proveedores × 2 pedidos por semana × 4.33 semanas | **≈ 35 pedidos** |

### Dato 2. Tiempo de cada operación a mano

| Tarea | Cálculo | Tiempo |
|---|---|---|
| Contar platillos vendidos por tipo | Revisar las notas del día | 10 min |
| Calcular insumos usados | 21 renglones de receta (5 platillos, `recetas.csv`) = 21 cálculos × 1.5 min | 32 min |
| Actualizar el inventario | 12 insumos × 1 min | 12 min |
| Revisar punto de reorden | 12 insumos × 0.5 min | 6 min |
| Armar y enviar pedidos | 4 proveedores × 5 min | 20 min |
| **Total por cierre** | | **≈ 80 min** |

**Al mes:** 80 min × 26 cierres = 2,080 min ≈ **34.7 horas**.

### Dato 3. Errores

| Paso | Cálculo | Resultado |
|---|---|---|
| Cálculos a mano por cierre | 21 conversiones + 12 actualizaciones | 33 |
| Cálculos a mano al mes | 33 × 26 | 858 |
| Errores estimados | Se supone 1 error por cada 50 cálculos (2 %): olvidar la merma, confundir gramos con kilos o escribir mal un número | 858 × 0.02 ≈ **17 errores al mes** |

**Consecuencia:** pedidos de más (dinero tirado) o de menos (se acaba un insumo y no se puede vender un platillo).

### Resumen

| Dato | Valor actual (a mano) |
|---|---|
| Operaciones al mes | 26 cierres (3,900 platillos y ≈ 35 pedidos) |
| Tiempo por operación | ≈ 80 min (≈ 34.7 h al mes) |
| Errores | ≈ 17 al mes (2 %) |

---

## 4. Ahorro mensual con la automatización

**Fuente del sueldo:** salario mínimo general 2026 de **$315.04 pesos diarios**, vigente desde el 1 de enero de 2026 (CONASAMI).
- [EY México: incremento a los salarios mínimos 2026](https://www.ey.com/es_mx/technical/tax/boletines-fiscales/incremento-salarios-minimos-2026), consultado el 4 de diciembre de 2026.
- [Milenio: salario mínimo 2026](https://amp.milenio.com/comunidad/salario-minimo-2026-cuanto-pagan-dia-semana-mes-mexico), consultado el 4 de diciembre de 2026.

Se usa el salario mínimo porque es lo menos que se puede pagar legalmente a un empleado formal; así el ahorro queda calculado de forma conservadora.

| Paso | Cálculo | Resultado |
|---|---|---|
| Sueldo por hora | $315.04 ÷ 8 h | $39.38 |
| Horas al mes a mano | 80 min × 26 | 34.7 h |
| Horas que quedan con la automatización | Revisar el correo de excepciones: 5 min × 26 | 2.2 h |
| Horas ahorradas | 34.7 − 2.2 | **32.5 h al mes** |
| **Ahorro en dinero** | 32.5 h × $39.38 | **≈ $1,280 al mes** |
| Ahorro al año | $1,280 × 12 | ≈ $15,360 |

**Otros beneficios:** los errores bajan de ≈ 17 al mes a casi 0, porque el flujo siempre convierte las unidades y aplica la merma; no se olvidan pedidos; y el encargado usa las horas ahorradas en otras tareas. La herramienta se usará en su plan gratuito (ver Misión 5), así que no agrega costo.
