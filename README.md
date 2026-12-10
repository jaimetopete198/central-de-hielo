# Central de Hielo

Sistema de pedidos para el negocio de hielo en bolsa (5, 3, 2 y 1 kg).

## Quién entra y qué ve

| Quién | Cómo entra | Qué ve |
|---|---|---|
| Cliente | Su QR o su código (ej. `MAR-482`) | Pedir, Mis pedidos, Automático por día |
| Producción | Código `PRO-…` | Bolsas pedidas hoy y clientes por preparar o entregar, sin precios |
| Administrador | Código `ADM-…` | Hoy, Calendario, Clientes y Producción; ve ventas, no costos ni ganancia |
| Dueño | Panel principal | Todo, más Administrar (precios, equipo y datos) |

## Un dominio, tres entradas

| Dirección | Para quién |
|---|---|
| `cliente.centralice.app/?code=SU-CODIGO` | Clientes (el enlace de su QR) |
| `admin.centralice.app` | Dueño |
| `equipo.centralice.app` | Empleados |

La página detecta la dirección y muestra solo lo que le toca a cada quien. En cualquier otra dirección (GitHub Pages o tu Mac) se ve el prototipo con los tres botones. Para probar una entrada sin el dominio: `?app=cliente`, `?app=admin` o `?app=equipo`.

El botón "Copiar enlace" de cada cliente da la dirección correcta para su QR.

## Perfiles

- **Clientes** (pestaña Clientes): crear, editar y eliminar; zona (o una zona nueva), teléfono, dirección, si tiene congelador con sensor de peso o altura, y código propio u automático.
- **Empleados** (Administrar → Equipo, solo el dueño): agregar, cambiar nombre o puesto (Producción o Administrador) y quitar. Al quitar a alguien su código deja de funcionar.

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
- `mobile.css`: ajustes solo para celular (barra de pestañas abajo, calendario con lista de la semana); la computadora no cambia
- `core.js`: datos, cálculos y arranque
- `client.js`, `client-more.js`: vista del cliente
- `admin.js`, `admin-panels.js`, `admin-ops.js`: panel del dueño y del administrador
- `staff.js`: entrada de empleados y vista de producción

## Siguiente paso

1. Mover el hospedaje a Cloudflare Pages o Vercel (aceptan varios subdominios en un mismo proyecto) y apuntar `cliente`, `admin` y `equipo` del dominio.
2. Agregar contraseña al panel del dueño y a los empleados.
3. Conectar una base de datos compartida (por ejemplo Supabase, que tiene plan gratis con Postgres). Así todos los aparatos ven los mismos pedidos al momento, cada quien entra con su cuenta y los datos quedan guardados fuera del navegador.
