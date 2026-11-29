BEGIN;

CREATE OR REPLACE FUNCTION estado_por_stock(unidades integer)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE WHEN COALESCE(unidades, 0) <= 0 THEN 'Agotado'
                WHEN unidades <= 10 THEN 'Stock bajo'
                ELSE 'Disponible' END;
$$;

CREATE OR REPLACE FUNCTION sincronizar_estado_producto()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    -- El trigger no depende de permisos EXECUTE sobre otra función.
    NEW.estado := CASE WHEN COALESCE(NEW.stock, 0) <= 0 THEN 'Agotado'
                       WHEN NEW.stock <= 10 THEN 'Stock bajo'
                       ELSE 'Disponible' END;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER productos_estado_stock
BEFORE INSERT OR UPDATE OF stock, estado ON productos
FOR EACH ROW EXECUTE FUNCTION sincronizar_estado_producto();

UPDATE productos SET estado = estado_por_stock(stock)
WHERE estado IS DISTINCT FROM estado_por_stock(stock);

COMMIT;
