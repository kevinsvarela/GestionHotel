#!/bin/sh
set -e

PORT="${PORT:-80}"
sed -ri "s/^Listen [0-9]+/Listen ${PORT}/" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-enabled/000-default.conf

if [ -z "$KEY" ] && [ -n "$KEY_FILE" ] && [ -f "$KEY_FILE" ]; then
    KEY="$(tr -d '\r\n' < "$KEY_FILE")"
fi
KEY="$(printf '%s' "$KEY" | tr -d '\r\n')"
KEY_REF="$(printf '%s' "$KEY_REF" | tr -d '\r\n')"
INTERNAL_KEY="$(printf '%s' "$INTERNAL_KEY" | tr -d '\r\n')"
CORS_ALLOWED_ORIGINS="${CORS_ALLOWED_ORIGINS:-$CORS_ALLOWED_ORIGIN}"
if [ -z "$KEY" ]; then
    KEY="$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/')"
    echo "[negocio] AVISO: no se definió KEY; se generó una llave temporal." >&2
    echo "[negocio]        Los tokens dejarán de ser válidos al reiniciar el contenedor." >&2
fi

ENV_FILE=/var/www/html/.env
{
    echo "KEY='${KEY}'"
    [ -n "$KEY_REF" ] && echo "KEY_REF='${KEY_REF}'"
    echo "API_DATA='${API_DATA:-http://webdatos/api}'"
    echo "API_TIMEOUT='${API_TIMEOUT:-5}'"
    echo "JWT_TTL='${JWT_TTL:-3600}'"
    echo "JWT_REF_TTL='${JWT_REF_TTL:-604800}'"
    echo "APP_TIMEZONE='${APP_TIMEZONE:-America/Costa_Rica}'"
    [ -n "$CORS_ALLOWED_ORIGINS" ] && echo "CORS_ALLOWED_ORIGINS='${CORS_ALLOWED_ORIGINS}'"
    [ -n "$INTERNAL_KEY" ] && echo "INTERNAL_KEY='${INTERNAL_KEY}'"
    true
} > "$ENV_FILE"
chown www-data:www-data "$ENV_FILE"
chmod 640 "$ENV_FILE"

mkdir -p /var/www/html/fotos
chown www-data:www-data /var/www/html/fotos

echo "[negocio] Escuchando en el puerto ${PORT}; capa de datos: ${API_DATA:-http://webdatos/api}"
exec docker-php-entrypoint "$@"
