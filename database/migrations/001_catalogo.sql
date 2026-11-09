
BEGIN;

CREATE TABLE categorias (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE productos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    categoria_id BIGINT NOT NULL
        REFERENCES categorias(id),
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    unidad_base VARCHAR(10) NOT NULL DEFAULT 'UND',
    stock_actual NUMERIC(14,3) NOT NULL DEFAULT 0,
    stock_minimo NUMERIC(14,3) NOT NULL DEFAULT 0,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ck_productos_unidad
        CHECK (unidad_base IN ('UND', 'KG', 'L')),

    CONSTRAINT ck_productos_stock
        CHECK (stock_actual >= 0),

    CONSTRAINT ck_productos_stock_minimo
        CHECK (stock_minimo >= 0)
);

CREATE TABLE presentaciones (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    producto_id BIGINT NOT NULL
        REFERENCES productos(id),
    nombre VARCHAR(100) NOT NULL,
    codigo_barras VARCHAR(50) UNIQUE,
    factor_conversion NUMERIC(14,3) NOT NULL,
    precio_venta NUMERIC(12,2) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,

    CONSTRAINT ck_presentaciones_factor
        CHECK (factor_conversion > 0),

    CONSTRAINT ck_presentaciones_precio
        CHECK (precio_venta >= 0),

    CONSTRAINT uq_presentacion_producto_nombre
        UNIQUE (producto_id, nombre)
);

CREATE INDEX idx_productos_categoria
    ON productos(categoria_id);

CREATE INDEX idx_presentaciones_producto
    ON presentaciones(producto_id);

COMMIT;
