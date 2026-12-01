# Gestion-Hotel
Proyecto Final Desarrollo de Software IV

## Configuración local

Los archivos con claves no se suben al repositorio. Antes de levantar Docker por primera vez, copie las plantillas:

```
Copy-Item Business/.env.example Business/.env
Copy-Item Data/.env.example Data/.env
Copy-Item db_password.txt.example db_password.txt
```

La clave de `db_password.txt` debe ser la misma que `DB_PASSW` en `Data/.env`. Cambie `KEY` y `KEY_REF` por llaves propias. Después:

```
docker compose up -d --build
```
