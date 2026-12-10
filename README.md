# Central de Hielo

Sistema de pedidos para el negocio de hielo en bolsa (5, 3, 2 y 1 kg).

## Quién entra y qué ve

| Quién | Cómo entra | Qué ve |
|---|---|---|
| Cliente | Su QR o su código (ej. `MAR-482`) | Pedir, Mis pedidos, Automático por día |
| Producción | Código `PRO-…` | Bolsas pedidas hoy y clientes por preparar o entregar, sin precios |
| Administrador | Código `ADM-…` | Hoy, Calendario, Clientes y Producción; ve ventas, no costos ni ganancia |
| Dueño | Panel principal | Todo, más Administrar (precios, equipo y datos) |

El enlace de cada cliente es `https://<la página>/?code=SU-CODIGO`. Con ese enlace se hace su QR.

## Datos

Hoy los datos se guardan **en el navegador de cada aparato**. Sirve para probar, pero el pedido que hace un cliente en su celular no le llega al dueño en otra computadora. Para eso falta conectar una base de datos en línea (ver "Siguiente paso").

En **Administrar → Tus datos** puedes:

- descargar pedidos, clientes y producción en archivos que abre Excel (CSV);
- bajar un respaldo completo (`.json`) y restaurarlo después;
- empezar en limpio, sin los datos de ejemplo, o volver a ellos.

## Abrirlo en tu Mac

```bash
cd ~/Documents/central-de-hielo
python3 -m http.server 4180
```

Luego abre http://localhost:4180

## Archivos

- `index.html`: la página
- `base.css`, `admin.css`: estilos
- `core.js`: datos, cálculos y arranque
- `client.js`, `client-more.js`: vista del cliente
- `admin.js`, `admin-panels.js`, `admin-ops.js`: panel del dueño y del administrador
- `staff.js`: entrada de empleados y vista de producción

## Siguiente paso

Conectar una base de datos compartida (por ejemplo Supabase, que tiene plan gratis con Postgres). Así todos los aparatos ven los mismos pedidos al momento, cada quien entra con su cuenta y los datos quedan guardados fuera del navegador.
