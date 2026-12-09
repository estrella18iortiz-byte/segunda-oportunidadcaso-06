# Misión 4. Planos

**Cliente:** Fonda Doña Sofi · **Caso 06:** Restaurante

Todos los diagramas están en Mermaid. Usan los mismos nombres que el código (`flujo/Codigo.gs`), la hoja **Fonda Doña Sofi** y los requisitos de [`3-requisitos.md`](3-requisitos.md).

---

## 1. Casos de uso

Actores humanos: **Cajero** (deja el CSV de ventas) y **Gerente** (recibe avisos y copia de pedidos).
Actores de sistema: **Activador por tiempo** (cada 5 min), **Google Drive**, **Google Sheets**, **Gmail** y **Proveedor** (recibe el pedido por correo).

```mermaid
flowchart LR
    Cajero([👤 Cajero])
    Gerente([👤 Gerente])
    Activador([⏱ Activador por tiempo])
    Proveedor([🏪 Proveedor])
    Gmail([✉ Gmail])

    subgraph S["Sistema · Apps Script «Fonda Doña Sofi P1»"]
        direction TB
        subgraph P1["Proceso 1 · Descontar inventario"]
            CU01((CU-01 Dejar archivo de ventas))
            CU02((CU-02 Revisar carpeta de entrada))
            CU03((CU-03 Validar venta))
            CU04((CU-04 Ignorar folio duplicado))
            CU05((CU-05 Calcular consumo con merma y conversión))
            CU06((CU-06 Descontar inventario))
            CU07((CU-07 Apartar excepción y avisar))
        end
        subgraph P2["Proceso 2 · Pedidos a proveedores"]
            CU08((CU-08 Detectar insumos en punto de reorden))
            CU09((CU-09 Calcular cantidad a pedir))
            CU10((CU-10 Agrupar y enviar pedido por proveedor))
            CU11((CU-11 Evitar pedido duplicado))
        end
        CU12((CU-12 Registrar en bitácora))
    end

    Cajero --- CU01
    Activador --- CU02
    CU02 -. include .-> CU03
    CU03 -. extend: venta inválida .-> CU07
    CU03 -. include .-> CU04
    CU04 -. include .-> CU05
    CU05 -. include .-> CU06
    CU06 -. extend: existencia insuficiente .-> CU07
    CU06 -. include: fin del P1 .-> CU08
    CU08 -. include .-> CU11
    CU11 -. include .-> CU09
    CU09 -. include .-> CU10
    CU07 --- Gerente
    CU10 --- Proveedor
    CU10 --- Gerente
    CU07 --- Gmail
    CU10 --- Gmail
    CU02 -. include .-> CU12
```

| Caso de uso | Qué hace | Actor |
|---|---|---|
| CU-01 | El cajero deja el CSV del día en la carpeta `ventas_entrada` | Cajero |
| CU-02 | Cada 5 min el activador ejecuta `revisarCarpeta()`; si hay archivo, arranca el P1 | Activador |
| CU-03 | Revisa campos, fecha, cantidad y que el platillo exista (RN-09) | Sistema |
| CU-04 | Si el folio ya está en `ventas_procesadas`, lo ignora (RN-07) | Sistema |
| CU-05 | Receta × cantidad, ÷ (1 − merma), convertido a kg o pieza (RN-01, RN-02, RN-03) | Sistema |
| CU-06 | Resta de la existencia; nunca deja negativos (RN-10) | Sistema |
| CU-07 | Guarda la excepción con su motivo y manda un correo al gerente | Gerente, Gmail |
| CU-08 | Al terminar el P1 busca insumos con existencia ≤ punto de reorden y llama al P2 (RN-04) | Sistema |
| CU-09 | Cantidad = factor × reorden − existencia, hacia arriba; factor 1.5 en Verdulería y 2 en los demás (RN-05) | Sistema |
| CU-10 | Un correo por proveedor con todos sus insumos, copia al gerente (RN-06) | Proveedor, Gerente, Gmail |
| CU-11 | No pide un insumo que ya tiene pedido `pendiente` (RN-08) | Sistema |
| CU-12 | Deja fecha, registro, paso y resultado de cada paso | Sistema |

---

## 2. Diagrama de clases

Cada clase es una pestaña de la hoja o un objeto del código. Los tipos son los de JavaScript / Google Sheets.

```mermaid
classDiagram
    direction LR

    class ArchivoVentas {
        +String nombre
        +String carpeta
        +Date fechaSubida
        +leerFilas() Venta[]
        +mover(carpeta: String) void
    }

    class Venta {
        +String folio_venta
        +Date fecha
        +String platillo
        +Integer cantidad
        +String archivo
        +Date procesada_en
        +validar() String
    }

    class Platillo {
        +String nombre
    }

    class LineaReceta {
        +String platillo
        +String insumo
        +Number gramos_por_orden
    }

    class Insumo {
        +String insumo
        +String unidad  «kg | pieza»
        +Number g_por_pieza
        +Number merma_pct
        +Number existencia
        +Number punto_reorden
        +String proveedor
        +Number factor_pedido
        +convertir(gramos: Number) Number
        +enReorden() Boolean
        +cantidadAPedir() Integer
    }

    class Proveedor {
        +String nombre
        +String correo  «propiedad del script»
    }

    class Pedido {
        +String id_pedido
        +Date fecha
        +String proveedor
        +String insumo
        +Integer cantidad
        +String unidad
        +String estado  «pendiente | surtido»
    }

    class Excepcion {
        +Date fecha_hora
        +String archivo
        +String folio_venta
        +String motivo
        +String avisado
    }

    class RegistroBitacora {
        +Date fecha_hora
        +String ejecucion
        +String registro
        +String paso
        +String resultado
    }

    class Ejecucion {
        +String id  «yyyyMMdd-HHmmss»
        +revisarCarpeta() void
        +procesoP2(insumosBajos: Insumo[]) void
    }

    ArchivoVentas "1" *-- "0..*" Venta : contiene
    Venta "0..*" --> "1" Platillo : vende
    Platillo "1" *-- "1..*" LineaReceta : receta
    LineaReceta "0..*" --> "1" Insumo : usa
    Insumo "1..*" --> "1" Proveedor : lo surte
    Proveedor "1" --> "0..*" Pedido : recibe
    Pedido "0..*" --> "1" Insumo : pide
    Venta "1" --> "0..1" Excepcion : si es inválida
    ArchivoVentas "1" --> "0..1" Excepcion : si está dañado
    Ejecucion "1" --> "0..*" ArchivoVentas : procesa
    Ejecucion "1" *-- "1..*" RegistroBitacora : deja
    Ejecucion "1" --> "0..*" Pedido : genera
```

**Dónde vive cada clase:** `Venta` → pestaña `ventas_procesadas` · `LineaReceta` → `recetas` · `Insumo` → `inventario` · `Pedido` → `pedidos` · `Excepcion` → `excepciones` · `RegistroBitacora` → `bitacora` · `Proveedor.correo` → propiedades del script (`CORREO_CARNICERIA`, `CORREO_TORTILLERIA_MOLINO`, `CORREO_CREMERIA`, `CORREO_VERDULERIA`) · `ArchivoVentas` → Drive.

---

## 3. Diagrama de actividades del TO-BE

El punto donde el **Proceso 1 dispara al Proceso 2** está marcado en naranja.

```mermaid
flowchart TD
    A([Inicio: activador cada 5 min]) --> B{¿Hay otra ejecución corriendo?<br/>LockService}
    B -- Sí --> Z0([Termina sin hacer nada])
    B -- No --> C{¿Hay archivos en<br/>ventas_entrada?}
    C -- No --> Z0
    C -- Sí --> D[Bitácora: Inicia P1]

    subgraph P1["PROCESO 1 · por cada archivo"]
        D --> E{¿Es .csv y se puede leer<br/>con los encabezados correctos?}
        E -- No --> E1[Excepción «archivo completo»<br/>y mover a ventas_con_error]
        E -- Sí --> F[Leer siguiente venta]
        F --> G{¿Venta válida?<br/>RN-09}
        G -- No --> G1[Excepción con motivo]
        G -- Sí --> H{¿Folio ya procesado?<br/>RN-07}
        H -- Sí --> H1[Bitácora: duplicado, se ignora]
        H -- No --> I[Calcular consumo:<br/>gramos × cantidad ÷ 1 − merma<br/>→ kg o piezas]
        I --> J{¿Alcanza la existencia?<br/>RN-10}
        J -- No --> J1[Excepción «existencia insuficiente»]
        J -- Sí --> K[Descontar inventario<br/>y guardar folio]
        G1 --> L
        H1 --> L
        J1 --> L
        K --> L{¿Quedan ventas?}
        L -- Sí --> F
        L -- No --> M[Guardar existencias y<br/>mover archivo a ventas_procesadas]
    end

    E1 --> N
    M --> N{¿Quedan archivos?}
    N -- Sí --> E
    N -- No --> O[Buscar insumos con<br/>existencia ≤ punto_reorden]
    O --> P1P2[["⚡ P1 dispara P2:<br/>procesoP2(insumosBajos)"]]

    subgraph P2["PROCESO 2 · pedidos"]
        P1P2 --> Q{¿Hay insumos bajos?}
        Q -- No --> Q1[Bitácora: no hay insumos por pedir]
        Q -- Sí --> R{¿El insumo ya tiene<br/>pedido pendiente? RN-08}
        R -- Sí --> R1[Bitácora: ya pedido, se omite]
        R -- No --> S[Cantidad = factor × reorden − existencia<br/>redondeada hacia arriba RN-05]
        S --> T[Agrupar por proveedor RN-06]
        R1 --> T
        T --> U{¿El proveedor tiene correo<br/>en las propiedades?}
        U -- No --> U1[Excepción «proveedor sin correo»]
        U -- Sí --> V[Enviar un correo al proveedor<br/>con copia al gerente]
        V --> W[Guardar filas en pedidos<br/>con estado «pendiente»]
    end

    Q1 --> X
    U1 --> X
    W --> X{¿Hubo excepciones nuevas?}
    X -- Sí --> X1[Correo al gerente con folios y motivos]
    X -- No --> Y
    X1 --> Y[Bitácora: Terminado<br/>guardar bitácora y excepciones]
    Y --> Z([Fin])

    style P1P2 fill:#f59e0b,stroke:#b45309,color:#000
```

---

## 4. Diagrama de secuencia de un escenario de error

**Escenario:** llega `ventas_prueba_01.csv` y la venta **V-0006** pide «Pozole», que no está en las recetas. La venta se aparta, el gerente recibe el aviso y las demás ventas sí se descuentan.

```mermaid
sequenceDiagram
    autonumber
    actor Cajero
    participant Drive as Google Drive<br/>(ventas_entrada)
    participant Act as Activador<br/>(cada 5 min)
    participant Flujo as Codigo.gs
    participant Hoja as Google Sheets<br/>(Fonda Doña Sofi)
    participant Gmail
    actor Gerente

    Cajero->>Drive: Sube ventas_prueba_01.csv
    Act->>Flujo: revisarCarpeta()
    Flujo->>Flujo: LockService.tryLock()
    Flujo->>Drive: ¿Hay archivos?
    Drive-->>Flujo: ventas_prueba_01.csv
    Flujo->>Hoja: Lee inventario, recetas, ventas_procesadas, excepciones
    Flujo->>Flujo: Bitácora «Inicia P1»

    loop Cada venta del archivo
        Flujo->>Flujo: validarVenta(folio, fecha, platillo, cantidad)
        alt V-0006 · platillo «Pozole» no existe
            Flujo->>Flujo: excepcion(V-0006, «Platillo que no existe en las recetas: Pozole»)
            Note over Flujo: La venta NO se descuenta<br/>y el ciclo sigue con la siguiente
        else Venta válida (V-0001…V-0005)
            Flujo->>Flujo: calcularConsumo() con merma y conversión
            Flujo->>Flujo: Descuenta existencia y guarda folio
        end
    end

    Flujo->>Hoja: Guarda existencias y ventas_procesadas
    Flujo->>Drive: Mueve el archivo a ventas_procesadas
    Flujo->>Flujo: procesoP2(insumos en reorden)
    Flujo->>Gmail: avisarExcepciones()
    Gmail->>Gerente: «4 excepción(es) en las ventas» (V-0006 Pozole, V-0007, V-0008, V-0009)
    Flujo->>Hoja: Escribe filas en excepciones (avisado = sí)
    Flujo->>Hoja: Escribe filas en bitacora (… «excepción» … «Terminado»)
    Flujo->>Flujo: releaseLock()

    Note over Flujo,Gerente: Segunda corrida con el mismo archivo:<br/>V-0006 ya está en excepciones → bitácora «excepción repetida»<br/>y NO se manda otro correo
```

---

## 5. Tabla de trazabilidad

Cada requisito llega hasta una prueba. Los archivos de prueba están en [`pruebas/`](pruebas/README.md).

| Requisito | Caso de uso | Clase | Paso del flujo (función en `Codigo.gs`) | Prueba |
|---|---|---|---|---|
| RF-01 Inicia P1 al llegar el archivo | CU-01, CU-02 | ArchivoVentas, Ejecucion | `instalarActivador()` → `revisarCarpeta()` | T-01 · subir `ventas_prueba_01.csv`; bitácora «Inicia P1» en ≤ 5 min |
| RF-02 Valida cada venta | CU-03 | Venta | `validarVenta()` | T-02 · prueba 01: 5 válidas, 4 inválidas |
| RF-03 Aparta inválidas con motivo | CU-07 | Excepcion | `excepcion()`, `apartarArchivo()` | T-03 · prueba 01: 4 filas en `excepciones`; prueba 04: archivo no CSV a `ventas_con_error` |
| RF-04 Avisa al gerente | CU-07 | Excepcion | `avisarExcepciones()` | T-04 · prueba 01: 1 correo; prueba 03 (sin errores): 0 correos |
| RF-05 Ignora folios procesados | CU-04 | Venta | `leerFoliosProcesados()` + revisión en `procesarArchivo()` | T-05 · prueba 01: V-0002 repetido se ignora; segunda corrida sin cambios |
| RF-06 Insumos según receta | CU-05 | LineaReceta, Platillo | `calcularConsumo()` (RN-03) | T-06 · V-0001: 40 tacos = 4,800 g de bistec antes de merma |
| RF-07 Aplica merma | CU-05 | Insumo | `calcularConsumo()` (RN-02) | T-06 · 4,800 g ÷ 0.90 = 5,333.3 g |
| RF-08 Convierte a kg o pieza | CU-05 | Insumo | `calcularConsumo()` (RN-01) | T-06 · bistec 5.333 kg; lechuga en piezas (7.1) |
| RF-09 Descuenta inventario | CU-06 | Insumo | `procesarArchivo()` → `guardarExistencias()` | T-07 · existencias finales de la prueba 01 |
| RF-10 No deja negativos | CU-06, CU-07 | Insumo, Excepcion | revisión `falta` en `procesarArchivo()` | T-08 · prueba 02: venta que no alcanza queda en excepciones y la existencia no cambia |
| RF-11 P1 dispara P2 | CU-08 | Ejecucion, Insumo | `revisarCarpeta()` → `procesoP2(bajos)` | T-09 · prueba 01: bitácora «P2 · Recibe: Bistec de res» |
| RF-12 Cantidad a pedir | CU-09 | Insumo, Pedido | `cantidadAPedir()` (RN-05) | T-10 · bistec 2.667 kg, reorden 3 → 3.333 → **4 kg** · T-18a/b/c · jitomate con factor 1.5 → **2 kg** (cambio de la revisión 2) |
| RF-13 Un pedido por proveedor | CU-10 | Proveedor, Pedido | `procesoP2()` → `enviarPedido()` (RN-06) | T-11 · prueba 03: 2 correos (Carnicería con 2 insumos, Cremería con 1) |
| RF-14 No repite pedidos | CU-11 | Pedido | `leerPedidosPendientes()` (RN-08) | T-12 · segunda corrida de la prueba 03: 0 correos nuevos |
| RNF-01 Fiabilidad | CU-02 … CU-12 | Ejecucion | `try / catch` por archivo y por venta | T-13 · prueba 01: llega a «Terminado» con errores y duplicados |
| RNF-02 Seguridad | CU-07, CU-10 | Proveedor | `PropertiesService` (correos fuera del código) | T-14 · buscar `password`, `token`, `key`, `@` en el repo: sin valores reales |
| RNF-03 Mantenibilidad | CU-12 | RegistroBitacora | `registrar()`, `guardarBitacoraYExcepciones()` | T-15 · cada paso deja fecha, registro, paso y resultado |
| RNF-04 Eficiencia | CU-02 … CU-10 | Ejecucion | lectura y escritura en bloque | T-16 · `ventas_prueba_150.csv` (150 ventas) en < 5 min |

Ningún requisito queda sin prueba: RF-01 a RF-14 y RNF-01 a RNF-04 tienen al menos una.
