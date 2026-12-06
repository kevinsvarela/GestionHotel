SET NAMES utf8mb4;

-- Bitácora de acciones: quién hizo qué y cuándo. Solo se inserta y se consulta; nunca se edita ni se borra.
CREATE TABLE IF NOT EXISTS bitacora (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fecha_hora     DATETIME      NOT NULL,
  usuario_id     INT UNSIGNED  NULL,
  usuario_nombre VARCHAR(220)  NULL,
  rol_id         INT UNSIGNED  NULL,
  accion         VARCHAR(40)   NOT NULL,
  modulo         VARCHAR(40)   NOT NULL,
  registro_id    VARCHAR(30)   NULL,
  metodo_http    VARCHAR(10)   NOT NULL,
  ruta           VARCHAR(200)  NOT NULL,
  resultado      ENUM('EXITO','FALLO') NOT NULL,
  codigo_http    SMALLINT UNSIGNED NOT NULL,
  ip             VARCHAR(45)   NULL,
  INDEX idx_bitacora_fecha (fecha_hora),
  INDEX idx_bitacora_usuario (usuario_id),
  INDEX idx_bitacora_modulo (modulo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP TRIGGER IF EXISTS trg_bitacora_no_editar;
DROP TRIGGER IF EXISTS trg_bitacora_no_borrar;
DROP PROCEDURE IF EXISTS sp_registrar_bitacora;
DROP PROCEDURE IF EXISTS sp_filtrar_bitacora;

DELIMITER //

CREATE TRIGGER trg_bitacora_no_editar BEFORE UPDATE ON bitacora
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La bitácora no se puede modificar.';
END //

CREATE TRIGGER trg_bitacora_no_borrar BEFORE DELETE ON bitacora
FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'La bitácora no se puede borrar.';
END //

-- Si no se conoce el id (inicio de sesión), se busca al usuario por el correo o el nombre de usuario escrito
CREATE PROCEDURE sp_registrar_bitacora(
    IN p_fecha_hora DATETIME,
    IN p_usuario_id INT,
    IN p_usuario_texto VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_rol_id INT,
    IN p_accion VARCHAR(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_modulo VARCHAR(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_registro_id VARCHAR(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_metodo_http VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_ruta VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_resultado VARCHAR(5) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_codigo_http INT,
    IN p_ip VARCHAR(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
BEGIN
    DECLARE v_id INT UNSIGNED DEFAULT p_usuario_id;
    DECLARE v_rol INT UNSIGNED DEFAULT p_rol_id;
    DECLARE v_nombre VARCHAR(220) DEFAULT NULL;

    IF v_id IS NULL AND p_usuario_texto IS NOT NULL THEN
        SELECT id INTO v_id FROM usuarios
         WHERE email = p_usuario_texto OR username = p_usuario_texto
         LIMIT 1;
    END IF;

    IF v_id IS NOT NULL THEN
        SELECT CONCAT(nombre, ' ', apellidos), COALESCE(v_rol, rol_id) INTO v_nombre, v_rol
          FROM usuarios WHERE id = v_id;
    END IF;

    -- Si el usuario no existe se guarda lo que se escribió, para ver intentos con cuentas desconocidas
    IF v_nombre IS NULL THEN
        SET v_nombre = p_usuario_texto;
    END IF;

    INSERT INTO bitacora (fecha_hora, usuario_id, usuario_nombre, rol_id, accion, modulo, registro_id,
                          metodo_http, ruta, resultado, codigo_http, ip)
    VALUES (p_fecha_hora, v_id, v_nombre, v_rol, p_accion, p_modulo, p_registro_id,
            p_metodo_http, p_ruta, p_resultado, p_codigo_http, p_ip);
END //

CREATE PROCEDURE sp_filtrar_bitacora(
    IN p_usuario VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_modulo VARCHAR(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_accion VARCHAR(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_resultado VARCHAR(5) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_desde DATE,
    IN p_hasta DATE,
    IN p_offset INT,
    IN p_limit INT
)
BEGIN
    SELECT b.id, b.fecha_hora, b.usuario_id, b.usuario_nombre, b.rol_id, r.nombre AS rol_nombre,
           b.accion, b.modulo, b.registro_id, b.metodo_http, b.ruta, b.resultado, b.codigo_http, b.ip,
           COUNT(*) OVER () AS total_registros
    FROM bitacora b
    LEFT JOIN roles r ON r.id = b.rol_id
    WHERE (p_usuario IS NULL OR b.usuario_nombre LIKE CONCAT('%', p_usuario, '%'))
      AND (p_modulo IS NULL OR b.modulo = p_modulo)
      AND (p_accion IS NULL OR b.accion = p_accion)
      AND (p_resultado IS NULL OR b.resultado = p_resultado)
      AND (p_desde IS NULL OR b.fecha_hora >= p_desde)
      AND (p_hasta IS NULL OR b.fecha_hora < DATE_ADD(p_hasta, INTERVAL 1 DAY))
    ORDER BY b.fecha_hora DESC, b.id DESC
    LIMIT p_limit OFFSET p_offset;
END //

DELIMITER ;
