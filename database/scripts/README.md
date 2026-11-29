# Procedimiento de Respaldo y Restauración — BodegaCloud

Este directorio contiene las herramientas y procedimientos para generar copias de seguridad de la base de datos PostgreSQL de BodegaCloud y validar restauraciones en entornos de pruebas aislados, protegiendo las credenciales y garantizando la integridad de los datos comerciales.

---

## 1. Generación de Respaldos (Backup)

Los respaldos generan volcados consistentes en formato SQL con fecha y hora (`bodegacloud_YYYYMMDD_HHMMSS.sql`) en el directorio `database/backups/`. Las contraseñas se leen directamente de `backend/.env` y nunca se imprimen en consola ni en registros.

### En Windows (PowerShell / Símbolo del sistema)
```cmd
cd database\scripts
backup.bat
```

### En Linux / Mac
```bash
cd database/scripts
chmod +x backup.sh restore_test.sh
./backup.sh
```

### En Contenedor Docker (Docker Compose)
Si PostgreSQL se ejecuta dentro de un contenedor Docker llamado `bodegacloud-postgres`:
```bash
docker exec -t bodegacloud-postgres pg_dump -U postgres -F p -b --no-owner --no-acl bodegacloud > database/backups/bodegacloud_$(date +%Y%m%d_%H%M%S).sql
```

---

## 2. Restauración en Base de Datos de Pruebas (Restore Test)

> [!CAUTION]
> **Protección de datos productivos:**
> Los scripts rechazan automáticamente cualquier intento de restaurar sobre la base de datos principal (`bodegacloud`). La restauración solo se permite sobre una base de datos de pruebas (por defecto `bodegacloud_test`).

### En Windows:
```cmd
cd database\scripts
restore_test.bat ..\backups\bodegacloud_20261124_014000.sql bodegacloud_test
```

### En Linux / Mac:
```bash
cd database/scripts
./restore_test.sh ../backups/bodegacloud_20261124_014000.sql bodegacloud_test
```

### En Contenedor Docker:
```bash
# 1. Crear base de pruebas en el contenedor si no existe
docker exec -i bodegacloud-postgres createdb -U postgres -E UTF8 bodegacloud_test

# 2. Restaurar el volcado en la base de pruebas
docker exec -i bodegacloud-postgres psql -U postgres -d bodegacloud_test < database/backups/bodegacloud_20261124_014000.sql
```

---

## 3. Políticas de Retención Recomendadas

1. **Respaldos diarios locales:** Conservar las últimas 7 copias en `database/backups/`.
2. **Respaldos semanales:** Conservar 4 semanas de copias en almacenamiento secundario cifrado.
3. **Resguardo externo (Cloud):** Sincronizar semanalmente hacia un bucket de almacenamiento seguro (ej. Cloudflare R2 o AWS S3 Glacier).
