# Minimarket

Aplicación de inventario y caja con Spring Boot, PostgreSQL y reglas de stock en SWI-Prolog.

## Despliegue en Vercel

`Dockerfile.vercel` empaqueta Java 21, la aplicación y SWI-Prolog. El contenedor activa el perfil `vercel`, que guarda las sesiones en PostgreSQL para compartirlas entre instancias. El proyecto `minimarket-marcos` de Vercel despliega producción desde la rama `main` de GitHub.

### Conexión a Supabase

En el panel de Supabase, abre **Connect → Session pooler**. Configura estas variables en el entorno **Production** de Vercel.

| Variable | Valor |
| --- | --- |
| `PGHOST` | Host del Session pooler |
| `PGPORT` | `5432`, valor predeterminado |
| `PGDATABASE` | `postgres` |
| `PGUSER` | Rol de la aplicación seguido de un punto y la referencia del proyecto |
| `PGPASSWORD` | Contraseña del rol de PostgreSQL |
| `PORT` | `8080`, valor predeterminado |

Usa un rol con acceso a las tablas, secuencias y políticas de la aplicación. Para ejecutar Spring Boot localmente contra Supabase, usa las variables `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD` con una credencial local. La URL JDBC tiene la forma `jdbc:postgresql://HOST:5432/postgres?sslmode=require`.

### Inicializar una base vacía

Para una instalación nueva, ejecuta `bash sql/inicializar-vercel.sh` con una conexión de administración y un PIN privado de cuatro dígitos en `MINIMARKET_ADMIN_PIN`. El script carga el catálogo y habilita la cuenta Dueño. La base Supabase del proyecto ya contiene el esquema y los datos.

Para una instalación local, consulta la [guía de PostgreSQL y Prolog](sql/README.md).
