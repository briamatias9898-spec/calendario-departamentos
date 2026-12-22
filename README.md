# Calendario de departamentos

Página web que muestra la ocupación de los departamentos leyendo sus calendarios de Airbnb (se actualiza aproximadamente cada 15 minutos).

## Configuración (una sola vez)
1. **Settings > General > Danger Zone > Change visibility**: público (necesario para GitHub Pages gratis).
2. **Settings > Secrets and variables > Actions > New repository secret**: nombre `CALENDARIOS`, una línea por departamento:

       Nombre del departamento | https://www.airbnb.com.pe/calendar/ical/...ics

3. **Settings > Pages > Build and deployment > Source**: `GitHub Actions`.
4. **Actions > Actualizar calendario > Run workflow**.

Los links de los calendarios son privados: van solo en el secreto, nunca en los archivos.
Para cambiar un nombre, edita el secreto y ejecuta el flujo de nuevo.
GitHub pausa las tareas programadas tras 60 días sin cambios en el repositorio; se reactivan en la pestaña Actions.

## Reservas externas
El botón **+ Reserva externa** guarda en `externas.json` (solo departamento y fechas; el archivo es público).
Para guardar se necesita una llave de GitHub (fine-grained token) limitada a este repositorio, con permiso **Contents: Read and write**.
La llave se queda en tu navegador: nunca la escribas en un archivo del repositorio. No bloquea fechas en Airbnb.
