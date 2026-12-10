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
- **Empleados** (Administrar → Equipo, solo el dueño): agregar con nombre y primer apellido (el código queda como `PRO-ROSAJI-201` o `ADM-CARLOSRU-3108`: puesto, nombre, dos letras del apellido y un número),, cambiar nombre o puesto (Producción o Administrador) y quitar. Al quitar a alguien su código deja de funcionar.

## Datos

En **centralice.app** los datos viven en **Supabase** (proyecto `central-de-hielo`): todos los aparatos ven lo mismo y los cambios aparecen solos en el panel. En cualquier otra dirección (GitHub Pages, `pages.dev` o tu Mac) la página es el prototipo y guarda en el navegador.

- `config.js`: dirección del proyecto y llave pública (es pública a propósito; la seguridad la ponen las reglas de la base).
- `cloud.js`: guarda y lee en Supabase; el resto de la app no sabe de dónde vienen los datos.
- `supabase/schema.sql` y `supabase/owner.sql`: tablas, reglas y funciones. Se pueden volver a correr en el editor SQL sin romper nada.

**Entrar:** el dueño y los administradores usan correo y contraseña en `admin.centralice.app` (los administradores crean su cuenta con el código `ADM-…` que les da el dueño). Producción entra con su código en `equipo.centralice.app`. Los clientes, con su QR.

Para probar la nube en tu Mac: `?app=admin&cloud=1`.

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

1. Hospedaje: Cloudflare Pages (proyecto `central-de-hielo`, se publica solo con cada cambio en `main`).
2. Para invitar administradores hace falta un remitente de correo propio en Supabase (por ejemplo Resend, gratis): el correo gratuito de Supabase solo llega a la cuenta del dueño.
