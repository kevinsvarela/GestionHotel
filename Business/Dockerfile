FROM php:8.5-apache

WORKDIR /var/www/html

RUN a2enmod rewrite actions headers

RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer

ARG COMPOSER_DEV=0

COPY ./Business/composer.json ./Business/composer.lock ./
RUN if [ "$COMPOSER_DEV" = "1" ]; then \
        composer install --no-interaction --prefer-dist --no-autoloader; \
    else \
        composer install --no-dev --no-interaction --prefer-dist --no-autoloader; \
    fi

COPY ./Business/public ./public
COPY ./Business/src ./src
COPY ./Business/tests ./tests
COPY ./Business/phpunit.xml ./

RUN if [ "$COMPOSER_DEV" = "1" ]; then composer dump-autoload --optimize; \
    else composer dump-autoload --optimize --no-dev; fi

RUN sed -i 's#DocumentRoot.*$#DocumentRoot /var/www/html/public#' /etc/apache2/sites-enabled/000-default.conf

COPY ./Business/docker-entrypoint.sh /usr/local/bin/app-entrypoint
RUN sed -i 's/\r$//' /usr/local/bin/app-entrypoint && chmod +x /usr/local/bin/app-entrypoint

ENV PORT=80
EXPOSE 80

ENTRYPOINT ["app-entrypoint"]
CMD ["apache2-foreground"]
