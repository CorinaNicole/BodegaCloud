
-- =====================================================
-- BodegaCloud
-- Migración 003: Proveedores y compras
-- PostgreSQL 18
-- =====================================================

BEGIN;

-- 1. PROVEEDORES
-- Empresas o personas que abastecen la bodega.

CREATE TABLE proveedores (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    ruc VARCHAR(11) UNIQUE,
    telefono VARCHAR(20),
    email VARCHAR(150),
    direccion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ck_proveedores_ruc
        CHECK (ruc IS NULL OR ruc ~ '^[0-9]{11}$')
);

-- 2. COMPRAS
-- Cabecera de cada compra realizada a un proveedor.

CREATE TABLE compras (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    proveedor_id BIGINT NOT NULL
        REFERENCES proveedores(id),

    usuario_id BIGINT NOT NULL
        REFERENCES usuarios(id),

    fecha_compra TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    tipo_comprobante VARCHAR(20) NOT NULL DEFAULT 'NINGUNO',
    numero_comprobante VARCHAR(50),

    total NUMERIC(12,2) NOT NULL DEFAULT 0,

    estado VARCHAR(20) NOT NULL DEFAULT 'REGISTRADA',
    observaciones TEXT,

    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ck_compras_total
        CHECK (total >= 0),

    CONSTRAINT ck_compras_comprobante
        CHECK (
            tipo_comprobante IN (
                'NINGUNO',
                'BOLETA',
                'FACTURA',
                'OTRO'
            )
        ),

    CONSTRAINT ck_compras_estado
        CHECK (
            estado IN (
                'REGISTRADA',
                'ANULADA'
            )
        )
);

-- 3. DETALLE DE COMPRAS
-- Productos y presentaciones adquiridos.

CREATE TABLE detalle_compras (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    compra_id BIGINT NOT NULL
        REFERENCES compras(id),

    presentacion_id BIGINT NOT NULL
        REFERENCES presentaciones(id),

    cantidad NUMERIC(14,3) NOT NULL,

    costo_unitario NUMERIC(12,2) NOT NULL,

    subtotal NUMERIC(12,2)
        GENERATED ALWAYS AS (
            ROUND(cantidad * costo_unitario, 2)
        ) STORED,

    CONSTRAINT ck_detalle_compras_cantidad
        CHECK (cantidad > 0),

    CONSTRAINT ck_detalle_compras_costo
        CHECK (costo_unitario >= 0)
);

-- 4. ÍNDICES

CREATE INDEX idx_compras_proveedor
    ON compras(proveedor_id);

CREATE INDEX idx_compras_usuario
    ON compras(usuario_id);

CREATE INDEX idx_compras_fecha
    ON compras(fecha_compra);

CREATE INDEX idx_detalle_compras_compra
    ON detalle_compras(compra_id);

CREATE INDEX idx_detalle_compras_presentacion
    ON detalle_compras(presentacion_id);

COMMIT;
