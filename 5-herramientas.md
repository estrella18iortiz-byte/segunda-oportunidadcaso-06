# Misión 5. Herramientas

**Decisión:** el flujo se construye con **Google Apps Script**, usando Google Drive, Google Sheets y Gmail.

---

## 1. Matriz ponderada

Las tres opciones salen de la lista del maestro (revisada en noviembre de 2026).
Calificación del 1 (malo) al 5 (excelente). Puntaje = calificación × peso.

| Criterio | Peso | Google Apps Script | Make | Python + GitHub Actions |
|---|---|---|---|---|
| Corre sola en la nube, sin mi computadora | 25 % | 5 | 5 | 4 (el horario puede retrasarse) |
| El plan gratuito alcanza para el caso | 20 % | 5 | 3 (1,000 créditos al mes) | 5 |
| Fácil de aprender y de explicar en la defensa | 20 % | 4 | 4 | 2 (más código y credenciales de Google) |
| Se conecta con hojas de cálculo y correo | 15 % | 5 (integrado) | 5 | 3 (necesita librerías y una cuenta de servicio) |
| El código llega a GitHub | 10 % | 4 (con clasp) | 3 (export JSON a mano) | 5 (es el mismo repo) |
| Control de errores y duplicados | 10 % | 5 | 3 | 5 |
| **Total** | **100 %** | **4.70** | **4.00** | **3.85** |

**Cálculo de Apps Script:** 5×0.25 + 5×0.20 + 4×0.20 + 5×0.15 + 4×0.10 + 5×0.10 = 1.25 + 1.00 + 0.80 + 0.75 + 0.40 + 0.50 = **4.70**

### ¿Alcanza el plan gratuito de Apps Script? (consultado el 5 de diciembre de 2026)

Con una cuenta de Gmail normal ([cuotas oficiales de Apps Script](https://developers.google.com/apps-script/guides/services/quotas)):

| Límite gratuito | Lo que usa el caso | ¿Alcanza? |
|---|---|---|
| 100 destinatarios de correo al día | 4 pedidos (1 por proveedor) + 1 aviso de excepciones ≈ 5 al día | Sí |
| 6 minutos por ejecución | 150 ventas se procesan en segundos | Sí |
| 90 minutos al día de ejecución por activadores | Revisar la carpeta cada 5 min = 288 revisiones × ≈ 3 s ≈ 15 min | Sí |
| Activador por tiempo: mínimo cada 1 minuto | Se usa cada 5 minutos | Sí |

**¿Por qué no Make?** Cada operación gasta créditos; con 150 ventas al día y varios pasos por venta, los 1,000 créditos al mes no alcanzan.
**¿Por qué no Python + GitHub Actions?** Funcionaría, pero hay que manejar credenciales de Google con una cuenta de servicio y escribir más código; además el horario de GitHub Actions puede retrasarse.

---

## 2. Ficha del stack

Versiones consultadas en la terminal (`node --version`, `npm --version`, `git --version`, `clasp --version`) y en la configuración del proyecto de Apps Script.

| Pieza | Tipo | Versión | Qué hace en mi proyecto | Alternativa descartada |
|---|---|---|---|---|
| Google Apps Script | Servicio (plataforma en la nube) | Entorno V8 | Ejecuta el flujo en la nube: lee las ventas, descuenta inventario, arma pedidos | Make, Python + GitHub Actions |
| JavaScript | Lenguaje de programación | ECMAScript 2015+ (motor V8 de Apps Script) | Lenguaje en el que se escribe el código del flujo | Python |
| Activador por tiempo de Apps Script | Servicio | Integrado en Apps Script | Revisa la carpeta de entrada cada 5 minutos (disparador del P1) | Activador al enviar un formulario |
| Google Drive (DriveApp) | Servicio / API | Servicio integrado de Apps Script | Carpeta `ventas_entrada` donde llega el CSV; luego lo mueve a `ventas_procesadas` | Recibir el CSV como adjunto de correo |
| Google Sheets (SpreadsheetApp) | Servicio / API | Servicio integrado de Apps Script | Guarda inventario, recetas, ventas procesadas, excepciones, pedidos y bitácora | Archivos CSV en Drive |
| Gmail (MailApp) | Servicio / API | Servicio integrado de Apps Script | Envía los pedidos a proveedores y el aviso de excepciones al gerente | Mensajes por Telegram |
| CSV | Formato de datos | RFC 4180 | Formato del archivo de ventas del día (`folio_venta, fecha, platillo, cantidad`) | Excel (.xlsx) |
| clasp | Herramienta (CLI) | 3.4.1 | Copia el código de Apps Script a mi computadora para subirlo a GitHub | Copiar y pegar el código a mano |
| Node.js | Entorno de ejecución | 24.21.0 | Lo necesita clasp para funcionar | – |
| npm | Herramienta (gestor de paquetes) | 11.19.0 | Instala clasp | – |
| Git | Herramienta | 2.56.0 | Control de versiones: ramas, commits y pull requests | Subir archivos por la web de GitHub |
| GitHub | Servicio | – | Repositorio, tablero (Projects) e issues | GitLab |

---

## 3. Decisiones de diseño

### Decisión 1. ¿Cómo evito duplicados si el flujo corre dos veces? (obligatoria)

| | |
|---|---|
| **Qué había que decidir** | Cómo hacer que, si entran los mismos datos dos veces, no se descuente doble el inventario ni se manden dos pedidos. |
| **Opciones** | a) Borrar el archivo después de procesarlo. b) Guardar el nombre del archivo ya procesado. c) Guardar la **clave única de cada registro** y revisarla antes de procesar. |
| **Elección** | **c)** En el P1, cada venta se identifica por su `folio_venta`; antes de descontar, se busca en la hoja `ventas_procesadas`; si ya está, se ignora. En el P2, antes de pedir un insumo se revisa la hoja `pedidos`; si ya tiene un pedido con estado `pendiente`, no se vuelve a pedir. Además, un candado (`LockService`) evita que dos ejecuciones corran al mismo tiempo. |
| **Consecuencia** | Funciona aunque el mismo folio venga en otro archivo o el maestro vuelva a subir los mismos datos. La hoja `ventas_procesadas` crece con cada venta, pero para el tamaño de la fonda no es problema. |

### Decisión 2. ¿Qué dispara el Proceso 1?

| | |
|---|---|
| **Qué había que decidir** | Cómo arranca el flujo sin que nadie lo active a mano. |
| **Opciones** | a) Un correo con el CSV adjunto. b) Un formulario de Google. c) **Un archivo CSV en una carpeta de Drive**, revisada por un activador por tiempo. |
| **Elección** | **c)** El cajero (o el maestro con sus datos ocultos) deja el CSV en la carpeta `ventas_entrada`; un activador revisa la carpeta cada 5 minutos y procesa los archivos nuevos. |
| **Consecuencia** | Es fácil de probar: se sube el archivo y se cierra la computadora. El flujo puede tardar hasta 5 minutos en arrancar. Un archivo dañado o que no es CSV se aparta como excepción y se mueve a otra carpeta. |

### Decisión 3. ¿Dónde se guardan los datos?

| | |
|---|---|
| **Qué había que decidir** | Dónde viven el inventario, las recetas, las excepciones, los pedidos y la bitácora. |
| **Opciones** | a) Archivos CSV en Drive. b) Una base de datos. c) **Una hoja de cálculo de Google con una pestaña por tabla**. |
| **Elección** | **c)** Una hoja `Fonda Doña Sofi` con las pestañas `inventario`, `recetas`, `ventas_procesadas`, `excepciones`, `pedidos` y `bitacora`. |
| **Consecuencia** | El gerente puede ver el inventario y los pedidos sin saber programar, y Apps Script la lee directamente. El paso del P1 al P2 es directo: al terminar el P1, el mismo código llama al P2 con la lista de insumos que quedaron en o bajo su punto de reorden. |

---

## 4. Cómo queda el flujo (resumen)

```
CSV en carpeta ventas_entrada
        │  (activador cada 5 min)
        ▼
P1: validar → excepciones / folio repetido → receta × merma × conversión → descontar inventario
        │  (al terminar, llama solo al P2 con los insumos en o bajo su reorden)
        ▼
P2: ¿pedido pendiente? → cantidad a pedir → agrupar por proveedor → correo a cada proveedor
        │
        ▼
Bitácora: fecha, registro, paso y resultado de cada ejecución
```

Las contraseñas no se necesitan: Apps Script usa la cuenta de Google de la dueña con los permisos que ella autoriza. Los correos de los proveedores (inventados) se guardan en las **propiedades del script**, no en el código.
