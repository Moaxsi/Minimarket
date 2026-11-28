-- Ejecutar después de migracion_02_administracion.sql.
-- La cuenta existente karina pasa a Dueño sin cambiar su PIN.
BEGIN;
LOCK TABLE roles IN EXCLUSIVE MODE;
LOCK TABLE usuarios IN EXCLUSIVE MODE;
-- Las primeras migraciones insertan roles con identificadores explícitos.
SELECT setval(pg_get_serial_sequence('roles', 'id_rol'), GREATEST((SELECT MAX(id_rol) FROM roles), 1));
INSERT INTO roles(nombre) VALUES ('DUENO') ON CONFLICT (nombre) DO NOTHING;
DO $$
DECLARE cuenta INTEGER;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM usuarios u JOIN roles r ON r.id_rol=u.id_rol WHERE r.nombre='DUENO') THEN
        SELECT u.id_usuario INTO cuenta FROM usuarios u JOIN roles r ON r.id_rol=u.id_rol
        WHERE u.usuario_login='karina' AND u.estado='Activo' AND r.nombre='ADMIN';
        IF cuenta IS NULL THEN RAISE EXCEPTION 'No se encontró la cuenta administradora karina para asignar el dueño.'; END IF;
        UPDATE usuarios SET id_rol=(SELECT id_rol FROM roles WHERE nombre='DUENO'), version_sesion=version_sesion+1 WHERE id_usuario=cuenta;
        INSERT INTO auditoria(fecha,id_usuario,usuario,accion,entidad,id_entidad,detalle)
        SELECT timezone('America/Lima', now()),id_usuario,nombre_completo,'ROL','Usuario',id_usuario,
            'La cuenta titular pasó de Administrador a Dueño al activar la gestión de roles.' FROM usuarios WHERE id_usuario=cuenta;
    END IF;
END $$;
COMMIT;
