#!/usr/bin/env bash
# ==============================================================================
# BodegaCloud — Script de Restauración en Base de Datos de Pruebas (Linux/Docker)
# ==============================================================================
# Restaura un archivo de respaldo en una base de datos de pruebas (bodegacloud_test).
# PROTECCIÓN: Bloquea intentos de restauración sobre la base de producción.
# ==============================================================================

set -euo pipefail

BACKUP_FILE="${1:-}"
TEST_DB_NAME="${2:-bodegacloud_test}"

if [[ -z "${BACKUP_FILE}" ]]; then
    echo "[ERROR] Debes especificar la ruta del archivo de respaldo." >&2
    echo "Uso: ./restore_test.sh <ruta_archivo.sql> [nombre_bd_pruebas]" >&2
    exit 1
fi

if [[ ! -f "${BACKUP_FILE}" ]]; then
    echo "[ERROR] El archivo de respaldo no existe: ${BACKUP_FILE}" >&2
    exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
ENV_FILE="${ROOT_DIR}/backend/.env"

if [[ ! -f "${ENV_FILE}" ]]; then
    echo "[ERROR] No se encontró el archivo: ${ENV_FILE}" >&2
    exit 1
fi

export $(grep -v '^#' "${ENV_FILE}" | xargs)

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-5432}"
DB_PROD_NAME="${DB_NAME:-bodegacloud}"
DB_USER="${DB_USER:-postgres}"

# Validación crítica de seguridad
if [[ "${TEST_DB_NAME,,}" == "${DB_PROD_NAME,,}" ]]; then
    echo "" >&2
    echo "[BLOQUEO DE SEGURIDAD] No se permite restaurar sobre la base principal: ${DB_PROD_NAME}" >&2
    echo "Especifica una base de pruebas independiente (ej. bodegacloud_test)." >&2
    exit 1
fi

echo "========================================================"
echo "  BodegaCloud - Restauración en Entorno de Pruebas"
echo "========================================================"
echo "Archivo origen:  ${BACKUP_FILE}"
echo "Base destino:    ${TEST_DB_NAME} [PRUEBAS]"
echo "Base protegida:  ${DB_PROD_NAME} [SIN MODIFICAR]"
echo "Host / Puerto:   ${DB_HOST}:${DB_PORT}"
echo "Usuario:         ${DB_USER}"
echo "========================================================"

export PGPASSWORD="${DB_PASSWORD:-}"

# Crear la base de datos de pruebas si no existe
if ! psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -lqt | cut -d \| -f 1 | grep -qw "${TEST_DB_NAME}"; then
    echo "Creando base de datos de pruebas: ${TEST_DB_NAME}..."
    createdb -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -E UTF8 "${TEST_DB_NAME}"
fi

echo "Ejecutando restauración en ${TEST_DB_NAME}..."
psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${TEST_DB_NAME}" -f "${BACKUP_FILE}" > "${SCRIPT_DIR}/last_restore_log.txt" 2>&1
STATUS=$?

unset PGPASSWORD

if [[ ${STATUS} -eq 0 ]]; then
    echo ""
    echo "[ÉXITO] Base de datos de pruebas restaurada en: ${TEST_DB_NAME}"
    echo "La base original (${DB_PROD_NAME}) permanece 100% intacta."
else
    echo "" >&2
    echo "[AVISO/ERROR] La restauración finalizó con código: ${STATUS}" >&2
    echo "Revisa el registro en: ${SCRIPT_DIR}/last_restore_log.txt" >&2
fi
