# Gestion-Hotel
Proyecto Final Desarrollo de Software IV

## Configuración local

No hace falta copiar ni configurar nada: el entorno se levanta con

```
docker-compose up -d
```

Si `Business/.env` o `Data/.env` no existen, Docker usa las plantillas `Business/.env.example` y `Data/.env.example`, que traen valores de desarrollo. La clave inicial de MySQL es la de `db_password.txt.example` y coincide con `DB_PASSW` de `Data/.env.example`.

Para usar claves propias, copie las plantillas a `Business/.env` y `Data/.env` (no se suben al repositorio) y cambie `KEY` y `KEY_REF`. Si cambia la clave de MySQL, cámbiela también en `db_password.txt.example` antes de levantar la base por primera vez.

Sitio, API y documentación en desarrollo:

- Sitio y sistema: http://localhost
- API: http://localhost:9090/api
- Swagger: http://localhost:9090/api/docs/
