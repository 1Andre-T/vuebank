# VueBank — Banca por Internet (Vue 3 + TypeScript + Firebase)

## Despliegue en Producción
- **Aplicación en vivo:** https://vuebank-33690.web.app

Aplicación web de banca digital desarrollada con Vue 3 (Composition API), TypeScript, Pinia, Vue Router, Tailwind CSS, VeeValidate + Zod, Axios y Firebase (Authentication, Firestore y Hosting).

## Funcionalidades Principales
- **Autenticación y Roles:** Inicio de sesión con Firebase Auth y control de acceso por rol (`client`, `analyst`, `admin`).
- **Seguridad de Sesión:** Cierre automático tras 5 minutos de inactividad con alerta previa al minuto 4.
- **Posición Consolidada y Movimientos:** Saldos en céntimos enteros (`PEN` y `USD`), ocultamiento de saldos persistente en `localStorage`, filtros por cuenta, tipo y periodo (7, 30, 90 días) con paginación.
- **Transferencias en 3 Pasos:** Validación con VeeValidate + Zod y ejecución atómica con `runTransaction`. Operaciones mayores a `S/ 5,000.00` o `US$ 1,500.00` quedan pendientes para aprobación del analista.
- **Bandeja del Analista (`/approvals`):** Revisión, aprobación atómica o rechazo con motivo.
- **Tipo de Cambio:** Consumo de `[https://open.er-api.com/v6/latest/USD](https://open.er-api.com/v6/latest/USD)` mediante Axios con caché en Pinia (TTL 15 min) y conversor `USD ↔ PEN`.

## Usuarios de Prueba
**Contraseña:** `VueBank123`

| Rol | Correo | Acceso |
| :--- | :--- | :--- |
| Cliente 1 | `cliente1@vuebank.pe` | Resumen, Movimientos y Transferencias |
| Cliente 2 | `cliente2@vuebank.pe` | Resumen, Movimientos y Transferencias |
| Analista | `analista@vuebank.pe` | Bandeja de Aprobaciones (`/approvals`) |
| Administrador | `admin@vuebank.pe` | Sesión con rol administrativo (`admin`) |

*Nota: los roles internos (`analista` y `admin`) no tienen cuentas bancarias propias en los datos semilla, por lo que su Resumen aparece vacío; el flujo operativo del analista se realiza en `/approvals`.*

## Ejecución Local
```bash
npm install
npm run dev
```