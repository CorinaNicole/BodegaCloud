-- =====================================================
-- BodegaCloud
-- Migración 006: Sesiones de caja y movimientos
-- PostgreSQL 18
-- =====================================================

BEGIN;

-- 1. SESIONES DE CAJA
-- Registra turnos de caja, fondo de apertura y arqueo de cierre.

CREATE TABLE IF NOT EXISTS sesiones_caja (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    usuario_id BIGINT NOT NULL
        REFERENCES usuarios(id),

    fecha_apertura TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    monto_inicial NUMERIC(12,2) NOT NULL,

    estado VARCHAR(10) NOT NULL DEFAULT 'ABIERTA',

    fecha_cierre TIMESTAMPTZ,

    efectivo_esperado NUMERIC(12,2),

    efectivo_contado NUMERIC(12,2),

    diferencia NUMERIC(12,2),

    observaciones TEXT,

    CONSTRAINT sesiones_caja_estado_check
        CHECK (estado IN ('ABIERTA', 'CERRADA')),

    CONSTRAINT sesiones_caja_monto_inicial_check
        CHECK (monto_inicial >= 0),

    CONSTRAINT cierre_caja_valido
        CHECK (
            (
                estado = 'ABIERTA'
                AND fecha_cierre IS NULL
                AND efectivo_esperado IS NULL
                AND efectivo_contado IS NULL
                AND diferencia IS NULL
            )
            OR
            (
                estado = 'CERRADA'
                AND fecha_cierre IS NOT NULL
                AND efectivo_esperado IS NOT NULL
                AND efectivo_contado IS NOT NULL
                AND diferencia IS NOT NULL
            )
        )
);

-- Índice único parcial: impide que un usuario tenga más de una sesión ABIERTA a la vez
CREATE UNIQUE INDEX IF NOT EXISTS idx_caja_abierta_usuario
    ON sesiones_caja(usuario_id)
    WHERE estado = 'ABIERTA';

CREATE INDEX IF NOT EXISTS idx_sesiones_caja_usuario
    ON sesiones_caja(usuario_id);

CREATE INDEX IF NOT EXISTS idx_sesiones_caja_fecha
    ON sesiones_caja(fecha_apertura);

-- 2. MOVIMIENTOS DE CAJA
-- Registra ingresos y retiros de efectivo de la gaveta durante el turno.

CREATE TABLE IF NOT EXISTS movimientos_caja (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sesion_caja_id BIGINT NOT NULL
        REFERENCES sesiones_caja(id),

    usuario_id BIGINT NOT NULL
        REFERENCES usuarios(id),

    tipo_movimiento VARCHAR(10) NOT NULL,

    monto NUMERIC(12,2) NOT NULL,

    motivo VARCHAR(150) NOT NULL,

    observaciones TEXT,

    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT movimientos_caja_tipo_movimiento_check
        CHECK (tipo_movimiento IN ('INGRESO', 'RETIRO')),

    CONSTRAINT movimientos_caja_monto_check
        CHECK (monto > 0),

    CONSTRAINT movimientos_caja_motivo_check
        CHECK (LENGTH(TRIM(motivo)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_movimientos_caja_sesion
    ON movimientos_caja(sesion_caja_id);

CREATE INDEX IF NOT EXISTS idx_movimientos_caja_usuario
    ON movimientos_caja(usuario_id);

CREATE INDEX IF NOT EXISTS idx_movimientos_caja_fecha
    ON movimientos_caja(creado_en);

-- 3. VINCULACIÓN CON VENTAS
-- Atribuye las ventas registradas a la sesión de caja activa.

ALTER TABLE ventas
    ADD COLUMN IF NOT EXISTS sesion_caja_id BIGINT
    REFERENCES sesiones_caja(id);

CREATE INDEX IF NOT EXISTS idx_ventas_sesion_caja
    ON ventas(sesion_caja_id);

COMMIT;
