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
