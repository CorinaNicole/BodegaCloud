-- =====================================================
-- BodegaCloud
-- Migración 007: Configuración comercial del negocio
-- PostgreSQL 18
-- =====================================================

BEGIN;

CREATE TABLE IF NOT EXISTS configuracion_negocio (
    id INT PRIMARY KEY DEFAULT 1,
    nombre_comercial VARCHAR(150) NOT NULL DEFAULT 'Bodega Principal',
    ruc VARCHAR(11),
    direccion TEXT,
    telefono VARCHAR(30),
    email VARCHAR(150),
    texto_ticket TEXT DEFAULT 'TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO',
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ck_configuracion_unica
        CHECK (id = 1),

    CONSTRAINT ck_configuracion_ruc
        CHECK (ruc IS NULL OR ruc ~ '^[0-9]{11}$')
);

-- Insertar la fila de configuración inicial con valores provisionales oficiales (sin datos ficticios)
INSERT INTO configuracion_negocio (id, nombre_comercial, ruc, direccion, telefono, email, texto_ticket)
VALUES (
    1,
    'BodegaCloud',
    NULL,
    NULL,
    NULL,
    NULL,
    'TICKET INTERNO DE VENTA — NO VÁLIDO COMO COMPROBANTE TRIBUTARIO'
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
