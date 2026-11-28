#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")"

if [[ ! ${MINIMARKET_ADMIN_PIN:-} =~ ^[0-9]{4}$ ]]; then
    echo 'Define MINIMARKET_ADMIN_PIN con un PIN nuevo de cuatro dígitos.' >&2
    exit 1
fi

for variable in PGHOST PGDATABASE PGUSER; do
    if [[ -z ${!variable:-} ]]; then
        echo "Define $variable para conectar a la base nueva." >&2
        exit 1
    fi
done

export PGSSLMODE=${PGSSLMODE:-require}
{
    cat <<'SQL'
SELECT pg_advisory_xact_lock(hashtext('minimarket.inicializacion'));
DO $$
BEGIN
    IF to_regclass('public.usuarios') IS NOT NULL THEN
        RAISE EXCEPTION 'La base ya contiene Minimarket. Usa una base vacía.';
    END IF;
END;
$$;
SQL
    sed '1{/^CREATE DATABASE minimarket;$/d;}' migracion_00_inicio.sql
    for archivo in migracion_0{1,2,3,4,5,6}_*.sql; do
        sed -e '/^BEGIN;$/d' -e '/^COMMIT;$/d' "$archivo"
    done
    cat <<'SQL'
\getenv pin_nuevo MINIMARKET_ADMIN_PIN
UPDATE usuarios AS u
SET pin_hash = crypt(
        CASE WHEN r.nombre = 'DUENO' THEN :'pin_nuevo' ELSE encode(gen_random_bytes(16), 'hex') END,
        gen_salt('bf', 12)),
    estado = CASE WHEN r.nombre = 'DUENO' THEN 'Activo' ELSE 'Inactivo' END,
    nombre_completo = CASE WHEN r.nombre = 'DUENO' THEN 'Dueño' ELSE u.nombre_completo END,
    usuario_login = CASE WHEN r.nombre = 'DUENO' THEN 'dueno' ELSE u.usuario_login END
FROM roles AS r
WHERE u.id_rol = r.id_rol;
SQL
} | psql --no-psqlrc --no-password --set=ON_ERROR_STOP=1 --single-transaction --file=-
