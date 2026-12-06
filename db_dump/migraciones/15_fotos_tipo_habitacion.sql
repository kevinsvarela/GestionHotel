SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS fotos_tipo_habitacion (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tipo_habitacion_id  INT UNSIGNED NOT NULL,
  foto_url            VARCHAR(255) NOT NULL,
  fecha_subida        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fotos_tipo_habitacion_tipo FOREIGN KEY (tipo_habitacion_id)
    REFERENCES tipos_habitacion (id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_fotos_tipo_habitacion_tipo (tipo_habitacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS sp_obtener_fotos_tipo_habitacion;
DROP PROCEDURE IF EXISTS sp_crear_foto_tipo_habitacion;
DROP PROCEDURE IF EXISTS sp_eliminar_foto_tipo_habitacion;

DELIMITER //

CREATE PROCEDURE sp_obtener_fotos_tipo_habitacion(IN p_tipo_id INT)
BEGIN
    SELECT id, foto_url
    FROM fotos_tipo_habitacion
    WHERE tipo_habitacion_id = p_tipo_id
    ORDER BY id DESC;
END //

CREATE PROCEDURE sp_crear_foto_tipo_habitacion(
    IN p_tipo_id INT,
    IN p_foto_url VARCHAR(255)
)
BEGIN
    INSERT INTO fotos_tipo_habitacion (tipo_habitacion_id, foto_url) VALUES (p_tipo_id, p_foto_url);
    SELECT LAST_INSERT_ID() AS id;
END //

CREATE PROCEDURE sp_eliminar_foto_tipo_habitacion(IN p_id INT)
BEGIN
    DECLARE v_url VARCHAR(255);
    SELECT foto_url INTO v_url FROM fotos_tipo_habitacion WHERE id = p_id;
    DELETE FROM fotos_tipo_habitacion WHERE id = p_id;
    SELECT ROW_COUNT() AS afectadas, v_url AS foto_url;
END //

DELIMITER ;
