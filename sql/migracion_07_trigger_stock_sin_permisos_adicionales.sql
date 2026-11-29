-- Repara la devolución de stock al eliminar ventas con un usuario restringido.
-- Conserva el trigger existente, los datos y los permisos de las funciones.
BEGIN;

CREATE OR REPLACE FUNCTION public.sincronizar_estado_producto()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path TO pg_catalog AS $$
BEGIN
    NEW.estado := CASE WHEN COALESCE(NEW.stock, 0) <= 0 THEN 'Agotado'
                       WHEN NEW.stock <= 10 THEN 'Stock bajo'
                       ELSE 'Disponible' END;
    RETURN NEW;
END;
$$;

COMMIT;
