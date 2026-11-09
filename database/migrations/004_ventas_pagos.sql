
-- =====================================================
-- BodegaCloud
-- Migración 004: Ventas, detalle de ventas y pagos
-- PostgreSQL 18
-- =====================================================

BEGIN;

-- 1. VENTAS
-- Registra cada venta realizada en la bodega.

CREATE TABLE ventas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    usuario_id BIGINT NOT NULL
        REFERENCES usuarios(id),

    fecha_venta TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
    descuento NUMERIC(12,2) NOT NULL DEFAULT 0,
    total NUMERIC(12,2) NOT NULL DEFAULT 0,

    estado VARCHAR(20) NOT NULL DEFAULT 'REGISTRADA',

    observaciones TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ck_ventas_subtotal
        CHECK (subtotal >= 0),

    CONSTRAINT ck_ventas_descuento
        CHECK (descuento >= 0),

    CONSTRAINT ck_ventas_total
        CHECK (total >= 0),

    CONSTRAINT ck_ventas_estado
        CHECK (estado IN ('REGISTRADA', 'ANULADA')),

    CONSTRAINT ck_ventas_calculo
        CHECK (total = subtotal - descuento)
);

-- 2. DETALLE DE VENTAS
-- Guarda los productos vendidos y sus presentaciones.

CREATE TABLE detalle_ventas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    venta_id BIGINT NOT NULL
        REFERENCES ventas(id),

    presentacion_id BIGINT NOT NULL
        REFERENCES presentaciones(id),

    cantidad NUMERIC(14,3) NOT NULL,

    precio_unitario NUMERIC(12,2) NOT NULL,

    subtotal NUMERIC(12,2)
        GENERATED ALWAYS AS (
            ROUND(cantidad * precio_unitario, 2)
        ) STORED,

    CONSTRAINT ck_detalle_ventas_cantidad
        CHECK (cantidad > 0),

    CONSTRAINT ck_detalle_ventas_precio
        CHECK (precio_unitario >= 0)
);

-- 3. PAGOS
-- Permite registrar pagos en efectivo, Yape y Plin.

CREATE TABLE pagos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    venta_id BIGINT NOT NULL
        REFERENCES ventas(id),

    metodo_pago VARCHAR(20) NOT NULL,

    monto NUMERIC(12,2) NOT NULL,

    referencia VARCHAR(100),

    fecha_pago TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ck_pagos_metodo
        CHECK (
            metodo_pago IN (
                'EFECTIVO',
                'YAPE',
                'PLIN'
            )
        ),

    CONSTRAINT ck_pagos_monto
        CHECK (monto > 0)
);

-- 4. ÍNDICES

CREATE INDEX idx_ventas_usuario
    ON ventas(usuario_id);

CREATE INDEX idx_ventas_fecha
    ON ventas(fecha_venta);

CREATE INDEX idx_detalle_ventas_venta
    ON detalle_ventas(venta_id);

CREATE INDEX idx_detalle_ventas_presentacion
    ON detalle_ventas(presentacion_id);

CREATE INDEX idx_pagos_venta
    ON pagos(venta_id);

COMMIT;
