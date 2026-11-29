#!/usr/bin/env bash
# ==============================================================================
# BodegaCloud — Script de Respaldo Automatizado de PostgreSQL (Linux / Docker)
# ==============================================================================
# Genera un volcado completo de la base de datos con marca de tiempo.
# No expone contraseñas en pantalla y valida el estado de salida de pg_dump.
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${ROOT_DIR}/backend/.env"
BACKUP_DIR="${ROOT_DIR}/database/backups"

if [[ ! -f "${ENV_FILE}" ]]; then
    echo "[ERROR] No se encontró el archivo de entorno: ${ENV_FILE}" >&2
    exit 1
fi

mkdir -p "${BACKUP_DIR}"

# Cargar variables de entorno ignorando comentarios
export $(grep -v '^#' "${ENV_FILE}" | xargs)

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-bodegacloud}"
DB_USER="${DB_USER:-postgres}"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/bodegacloud_${TIMESTAMP}.sql"

echo "========================================================"
echo "  BodegaCloud - Respaldo de Base de Datos (Linux/Docker)"
echo "========================================================"
echo "Host:       ${DB_HOST}:${DB_PORT}"
echo "Base datos: ${DB_NAME}"
echo "Usuario:    ${DB_USER}"
echo "Destino:    ${BACKUP_FILE}"
echo "--------------------------------------------------------"

export PGPASSWORD="${DB_PASSWORD:-}"

if pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -F p -b -v --no-owner --no-acl "${DB_NAME}" > "${BACKUP_FILE}" 2> "${BACKUP_DIR}/last_backup_log.txt"; then
    unset PGPASSWORD
    echo ""
    echo "[ÉXITO] Respaldo generado correctamente."
    echo "Archivo SQL: $(basename "${BACKUP_FILE}") ($(du -h "${BACKUP_FILE}" | cut -f1))"
    echo "Ubicación: ${BACKUP_FILE}"

    # Respaldo de imágenes personalizadas de productos
    if [ -d "$ROOT_DIR/backend/uploads" ]; then
        UPLOADS_TAR="$BACKUP_DIR/bodegacloud_uploads_${TIMESTAMP}.tar.gz"
        tar -czf "$UPLOADS_TAR" -C "$ROOT_DIR/backend" uploads 2>/dev/null || true
        if [ -f "$UPLOADS_TAR" ]; then
            echo "Archivo Imágenes: $(basename "$UPLOADS_TAR")"
        fi
    fi
else
    STATUS=$?
    unset PGPASSWORD
    echo ""
    echo "[ERROR] Ocurrió un error al generar el respaldo con pg_dump (Código: ${STATUS})." >&2
    echo "Revisa el registro en: ${BACKUP_DIR}/last_backup_log.txt" >&2
    rm -f "${BACKUP_FILE}"
    exit ${STATUS}
fi
