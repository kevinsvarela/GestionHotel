SET NAMES utf8mb4;

-- Marca cuándo se envió el correo de confirmación de cada reserva, para que se envíe una sola vez.
-- Las reservas que ya existen quedan marcadas con la fecha 2000-01-01 (ya notificadas): nunca se les enviará nada.
ALTER TABLE reservas_habitacion ADD COLUMN correo_enviado_at DATETIME NULL;
ALTER TABLE reservas_tour ADD COLUMN correo_enviado_at DATETIME NULL;

UPDATE reservas_habitacion SET correo_enviado_at = '2000-01-01 00:00:00' WHERE correo_enviado_at IS NULL;
UPDATE reservas_tour SET correo_enviado_at = '2000-01-01 00:00:00' WHERE correo_enviado_at IS NULL;

DROP PROCEDURE IF EXISTS sp_reclamar_correo_reserva;
DROP PROCEDURE IF EXISTS sp_liberar_correo_reserva;

DELIMITER //

-- Devuelve reclamada = 1 solo la primera vez: así dos peticiones a la vez no mandan dos correos
CREATE PROCEDURE sp_reclamar_correo_reserva(
    IN p_tipo VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_id INT
)
BEGIN
    DECLARE v_filas INT DEFAULT 0;

    IF p_tipo = 'HABITACION' THEN
        UPDATE reservas_habitacion SET correo_enviado_at = NOW()
         WHERE id = p_id AND correo_enviado_at IS NULL;
        SET v_filas = ROW_COUNT();
    ELSEIF p_tipo = 'TOUR' THEN
        UPDATE reservas_tour SET correo_enviado_at = NOW()
         WHERE id = p_id AND correo_enviado_at IS NULL;
        SET v_filas = ROW_COUNT();
    END IF;

    SELECT v_filas AS reclamada;
END //

-- Si el envío falla se libera la marca, pero nunca la de las reservas anteriores a esta migración (2000-01-01)
CREATE PROCEDURE sp_liberar_correo_reserva(
    IN p_tipo VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_id INT
)
BEGIN
    IF p_tipo = 'HABITACION' THEN
        UPDATE reservas_habitacion SET correo_enviado_at = NULL
         WHERE id = p_id AND correo_enviado_at > '2000-01-01 00:00:00';
    ELSEIF p_tipo = 'TOUR' THEN
        UPDATE reservas_tour SET correo_enviado_at = NULL
         WHERE id = p_id AND correo_enviado_at > '2000-01-01 00:00:00';
    END IF;
END //

DELIMITER ;
