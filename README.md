# Minimarket

Aplicación de inventario y caja con Spring Boot, PostgreSQL y reglas de stock en SWI-Prolog.

## Despliegue en Vercel

`Dockerfile.vercel` empaqueta Java 21, la aplicación y SWI-Prolog. Importa el repositorio en Vercel y configura `PORT=8080` en el entorno del proyecto. El contenedor activa el perfil `vercel`, que guarda las sesiones en PostgreSQL para compartirlas entre instancias.

1. Conecta una base nueva de PostgreSQL al proyecto. El contenedor lee `PGHOST`, `PGDATABASE`, `PGUSER` y `PGPASSWORD` de las variables de Vercel.
2. Desde la terminal, exporta esas variables para la conexión directa a la base. Define en privado un PIN nuevo de cuatro dígitos en `MINIMARKET_ADMIN_PIN` y ejecuta `bash sql/inicializar-vercel.sh`. El script carga el catálogo y habilita solo la cuenta Dueño con ese PIN.
3. Despliega en producción. El enlace abre la pantalla de acceso. El Dueño puede crear cuentas de cajero desde el sistema.

Para una instalación local, consulta la [guía de PostgreSQL y Prolog](sql/README.md).
