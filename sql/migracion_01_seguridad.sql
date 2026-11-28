-- Ejecutar en la base de Minimarket después de tener las tablas de la migración 00.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
    cuentas_para_restaurar integer;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'usuarios' AND column_name = 'codigo_pin'
    ) THEN
        LOCK TABLE usuarios IN ACCESS EXCLUSIVE MODE;
        ALTER TABLE usuarios ADD COLUMN pin_hash VARCHAR(60);
        SELECT count(*) INTO cuentas_para_restaurar
        FROM usuarios WHERE codigo_pin !~ '^[0-9]{4}$';

        UPDATE usuarios
        SET pin_hash = crypt(
            CASE WHEN codigo_pin ~ '^[0-9]{4}$' THEN codigo_pin
                 ELSE encode(gen_random_bytes(32), 'hex') END,
            gen_salt('bf', 12)
        );

        ALTER TABLE usuarios ALTER COLUMN pin_hash SET NOT NULL;
        ALTER TABLE usuarios DROP COLUMN codigo_pin;
        RAISE NOTICE 'Cuentas que requieren asignar un nuevo PIN de 4 dígitos: %', cuentas_para_restaurar;
    END IF;
END $$;

ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS intentos_fallidos INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS bloqueado_hasta TIMESTAMP;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS version_sesion BIGINT NOT NULL DEFAULT 0;

-- Respeta la numeración histórica aunque se hayan eliminado ventas.
LOCK TABLE ventas IN ACCESS EXCLUSIVE MODE;
CREATE SEQUENCE IF NOT EXISTS ventas_numero_correlativo_seq;
ALTER SEQUENCE ventas_numero_correlativo_seq OWNED BY ventas.numero_correlativo;
ALTER TABLE ventas ALTER COLUMN numero_correlativo SET DEFAULT nextval('ventas_numero_correlativo_seq');
SELECT setval(
    'ventas_numero_correlativo_seq',
    GREATEST(
        COALESCE((SELECT MAX(numero_correlativo) FROM ventas), 0) + 1,
        (SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END FROM ventas_numero_correlativo_seq)
    ),
    false
);

COMMIT;
