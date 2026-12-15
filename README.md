# Personalizador de Links y Panel de Seguimiento

Aplicación full-stack en **Next.js + TypeScript + SQLite** (`node:sqlite`, sin servidor externo) para generar enlaces personalizados vinculados a correos electrónicos y registrar aperturas.

## Vistas

1. **Vista pública (`/` y `/<slug-personalizado>`)**
   - Cualquier enlace personalizado lleva a una sola vista que muestra **"Perdiste el test"**.
   - Si el enlace existe en la base de datos SQLite, la apertura se registra automáticamente en el servidor (destinatario, correo asociado, fecha/hora, dispositivo/navegador e IP).

2. **Panel de administración (`/admin`)**
   - Permite crear links personalizados (individuales o en lote para varios correos).
   - Muestra el historial de aperturas (quién abrió el link, desde qué correo, cuándo y desde qué dispositivo).
   - Permite buscar registros, copiar enlaces, eliminar enlaces y exportar el reporte en CSV.

## Requisitos

- Node.js 22.5+ (probado con Node 24)

## Uso

```bash
npm install
npm run dev
```

- Panel de administración: `http://localhost:3000/admin`
- Vista pública: `http://localhost:3000/<tu-slug>`

La base de datos SQLite se crea automáticamente en `data/tracker.db`.
