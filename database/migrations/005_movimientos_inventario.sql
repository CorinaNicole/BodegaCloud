
-- =====================================================
-- BodegaCloud
-- Migración 005: Movimientos de inventario
-- PostgreSQL 18
-- =====================================================

BEGIN;

-- 1. MOVIMIENTOS DE INVENTARIO
-- Registra las entradas, salidas y ajustes de stock.
-- Todas las cantidades se expresan en la unidad base
-- del producto (UND, KG o L).

CREATE TABLE movimientos_inventario (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    producto_id BIGINT NOT NULL
        REFERENCES productos(id),

    usuario_id BIGINT NOT NULL
        REFERENCES usuarios(id),

    tipo_movimiento VARCHAR(20) NOT NULL,

    motivo VARCHAR(30) NOT NULL,

    cantidad NUMERIC(14,3) NOT NULL,

    stock_anterior NUMERIC(14,3) NOT NULL,

    stock_nuevo NUMERIC(14,3) NOT NULL,

    compra_id BIGINT
        REFERENCES compras(id),

    venta_id BIGINT
        REFERENCES ventas(id),

    observaciones TEXT,

    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Tipos permitidos
    CONSTRAINT ck_movimiento_tipo
        CHECK (
            tipo_movimiento IN (
                'ENTRADA',
                'SALIDA',
                'AJUSTE'
            )
        ),

    -- Motivos permitidos
    CONSTRAINT ck_movimiento_motivo
        CHECK (
            motivo IN (
                'COMPRA',
                'VENTA',
                'DEVOLUCION',
                'MERMA',
                'CONTEO_FISICO',
                'CORRECCION'
            )
        ),

    -- Cantidad siempre positiva
    CONSTRAINT ck_movimiento_cantidad
        CHECK (cantidad > 0),

    -- No permitir existencias negativas
    CONSTRAINT ck_movimiento_stock_anterior
        CHECK (stock_anterior >= 0),

    CONSTRAINT ck_movimiento_stock_nuevo
        CHECK (stock_nuevo >= 0),

    -- Validar el cálculo del stock
    CONSTRAINT ck_movimiento_calculo
        CHECK (
            (
                tipo_movimiento = 'ENTRADA'
                AND stock_nuevo = stock_anterior + cantidad
            )
            OR
            (
                tipo_movimiento = 'SALIDA'
                AND stock_nuevo = stock_anterior - cantidad
            )
            OR
            (
                tipo_movimiento = 'AJUSTE'
                AND (
                    stock_nuevo = stock_anterior + cantidad
                    OR stock_nuevo = stock_anterior - cantidad
                )
            )
        ),

    -- Una compra y una venta no deben asociarse
    -- simultáneamente al mismo movimiento.
    CONSTRAINT ck_movimiento_origen
        CHECK (
            compra_id IS NULL
            OR venta_id IS NULL
        )
);

-- 2. ÍNDICES

CREATE INDEX idx_movimientos_producto
    ON movimientos_inventario(producto_id);

CREATE INDEX idx_movimientos_usuario
    ON movimientos_inventario(usuario_id);

CREATE INDEX idx_movimientos_fecha
    ON movimientos_inventario(creado_en);

CREATE INDEX idx_movimientos_compra
    ON movimientos_inventario(compra_id);

CREATE INDEX idx_movimientos_venta
    ON movimientos_inventario(venta_id);

COMMIT;
