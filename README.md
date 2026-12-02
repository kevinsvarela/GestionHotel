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

## Aplicación web en modo desarrollo y app Android

Docker instala por su cuenta las dependencias de Angular dentro de la imagen, así que para levantar el sistema no hace falta nada más. Para trabajar en el código de Angular o generar la app Android sí hay que instalarlas en la computadora, porque la carpeta `node_modules` no se sube al repositorio. Se necesitan Node.js, pnpm (`npm install -g pnpm`) y Angular CLI, y para la app, Android Studio.

Desde la carpeta `Presentation`, la primera vez y cada vez que cambie `package.json`:

```
pnpm install
```

Servidor de desarrollo de Angular (abre http://localhost:4200):

```
ng s -o
```

App Android (compila Angular, copia el resultado al proyecto de Capacitor y abre Android Studio):

```
pnpm run android
```

En Android Studio, el instalador se genera con **Build → Generate App Bundles or APKs → Generate APKs**. La app usa la API publicada en https://hotelcaribe.duckdns.org/api, así que no necesita Docker encendido.
