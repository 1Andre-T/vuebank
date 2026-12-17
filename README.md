# VueBank — Banca por Internet (Vue 3 + TypeScript + Firebase)

Aplicación web de banca digital desarrollada con Vue 3 (Composition API), TypeScript, Pinia, Vue Router, Tailwind CSS, VeeValidate + Zod, Axios y Firebase (Authentication, Firestore y Hosting).

## Funcionalidades Principales
- **Autenticación y Roles:** Inicio de sesión con Firebase Auth y control de acceso por rol (`client`, `analyst`, `admin`).
- **Seguridad de Sesión:** Cierre automático tras 5 minutos de inactividad con alerta previa al minuto 4.
- **Posición Consolidada y Movimientos:** Saldos en céntimos enteros (`PEN` y `USD`), ocultamiento de saldos persistente en `localStorage`, filtros por cuenta, tipo y periodo (7, 30, 90 días) con paginación.
- **Transferencias en 3 Pasos:** Validación con VeeValidate + Zod y ejecución atómica con `runTransaction`. Operaciones mayores a `S/ 5,000.00` o `US$ 1,500.00` quedan pendientes para aprobación del analista.
- **Bandeja del Analista (`/approvals`):** Revisión, aprobación atómica o rechazo con motivo.
- **Tipo de Cambio:** Consumo de `https://open.er-api.com/v6/latest/USD` mediante Axios con caché en Pinia (TTL 15 min) y conversor `USD ↔ PEN`.

## Usuarios de Prueba
*(Usa la contraseña que registraste en Firebase Authentication)*

| Rol | Correo | Acceso |
| :--- | :--- | :--- |
| Cliente 1 | `cliente1@vuebank.pe` | Resumen, Movimientos y Transferencias |
| Cliente 2 | `cliente2@vuebank.pe` | Resumen, Movimientos y Transferencias |
| Analista | `analista@vuebank.pe` | Bandeja de Aprobaciones (`/approvals`) |
| Administrador | `admin@vuebank.pe` | Vista operativa administrativa |

## Ejecución Local
```bash
npm install
npm run dev