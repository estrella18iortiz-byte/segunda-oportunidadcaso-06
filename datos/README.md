# Datos de la Fonda Doña Sofi

Datos de ejemplo (inventados) para los dos procesos del caso 06.

## Archivos

| Archivo | Qué guarda | Lo usa |
|---|---|---|
| `inventario.csv` | Insumos: unidad (kg o pieza), gramos por pieza, % de merma, existencia actual, punto de reorden, proveedor y factor de pedido (vacío = 2; Verdulería 1.5) | P1 (descuenta existencia) y P2 (revisa punto de reorden y calcula cuánto pedir) |
| `recetas.csv` | Gramos de cada insumo por orden de cada platillo | P1 |

## Restricción 1: merma

Al limpiar o preparar un insumo se pierde una parte, así que se gasta más de lo que pide la receta:

```
gramos reales = gramos de receta ÷ (1 − merma)
```

Ejemplo: 120 g de bistec con 10 % de merma → 120 ÷ 0.90 = 133.3 g.

## Restricción 2: unidades

Las recetas están en gramos; el inventario en kg o piezas:

- **kg:** gramos reales ÷ 1000
- **pieza:** gramos reales ÷ g_por_pieza

## Ejemplo completo (P1 → P2)

Se venden 10 órdenes de tacos de bistec:

1. 120 g × 10 = 1,200 g
2. Con merma: 1,200 ÷ 0.90 = 1,333.3 g
3. En kg: 1,333.3 ÷ 1000 = **1.333 kg** que se descuentan de la existencia
4. Si la existencia queda por debajo del punto de reorden (3 kg), el bistec entra al pedido de la **Carnicería** (P2 agrupa por proveedor).
