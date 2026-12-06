SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS fotos_tour (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tour_id       INT UNSIGNED NOT NULL,
  usuario_id    INT UNSIGNED NOT NULL,
  foto_url      VARCHAR(255) NOT NULL,
  estado        ENUM('PENDIENTE','APROBADA','RECHAZADA') NOT NULL DEFAULT 'PENDIENTE',
  fecha_subida  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fotos_tour_tour FOREIGN KEY (tour_id)
    REFERENCES tours (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_fotos_tour_usuario FOREIGN KEY (usuario_id)
    REFERENCES usuarios (id) ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_fotos_tour_tour_estado (tour_id, estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DROP PROCEDURE IF EXISTS sp_obtener_tours_disponibles;
DROP PROCEDURE IF EXISTS sp_obtener_tour_publico;
DROP PROCEDURE IF EXISTS sp_obtener_fotos_tour;
DROP PROCEDURE IF EXISTS sp_crear_foto_tour;
DROP PROCEDURE IF EXISTS sp_obtener_fotos_pendientes;
DROP PROCEDURE IF EXISTS sp_resolver_foto_tour;

DELIMITER //

CREATE PROCEDURE sp_obtener_tours_disponibles(
    IN p_desde DATETIME,
    IN p_hasta DATETIME
)
BEGIN
    SELECT tp.id, tp.tour_id, t.nombre AS tour_nombre, t.descripcion, t.duracion_minutos, t.precio_persona,
           t.punto_encuentro, t.latitud, t.longitud, t.foto_url, tp.fecha_hora_inicio, tp.cupo,
           tp.cupo - COALESCE(r.reservados, 0) AS disponibles,
           g.nombre AS guia_nombre,
           (SELECT GROUP_CONCAT(i.nombre ORDER BY i.nombre SEPARATOR ', ')
              FROM idiomas_guia ig
              INNER JOIN idiomas i ON i.id = ig.idioma_id
             WHERE ig.guia_id = tp.guia_id) AS idiomas
    FROM tours_programados tp
    INNER JOIN tours t ON t.id = tp.tour_id
    LEFT JOIN guias g ON g.id = tp.guia_id
    LEFT JOIN (SELECT tour_programado_id, SUM(personas) AS reservados
                 FROM reservas_tour WHERE estado <> 'CANCELADA'
                GROUP BY tour_programado_id) r ON r.tour_programado_id = tp.id
    WHERE tp.estado = 'PROGRAMADO'
      AND t.activo = 1
      AND tp.fecha_hora_inicio > p_desde
      AND tp.fecha_hora_inicio <= p_hasta
      AND tp.cupo - COALESCE(r.reservados, 0) > 0
    ORDER BY tp.fecha_hora_inicio ASC;
END //

CREATE PROCEDURE sp_obtener_tour_publico(IN p_tour_id INT)
BEGIN
    SELECT t.id, t.nombre, t.descripcion, t.duracion_minutos, t.precio_persona,
           t.punto_encuentro, t.latitud, t.longitud, t.foto_url
    FROM tours t
    WHERE t.id = p_tour_id AND t.activo = 1;
END //

CREATE PROCEDURE sp_obtener_fotos_tour(IN p_tour_id INT)
BEGIN
    SELECT id, foto_url
    FROM fotos_tour
    WHERE tour_id = p_tour_id AND estado = 'APROBADA'
    ORDER BY id DESC;
END //

CREATE PROCEDURE sp_crear_foto_tour(
    IN p_tour_id INT,
    IN p_usuario_id INT,
    IN p_foto_url VARCHAR(255)
)
BEGIN
    INSERT INTO fotos_tour (tour_id, usuario_id, foto_url) VALUES (p_tour_id, p_usuario_id, p_foto_url);
    SELECT LAST_INSERT_ID() AS id;
END //

CREATE PROCEDURE sp_obtener_fotos_pendientes()
BEGIN
    SELECT f.id, f.tour_id, t.nombre AS tour_nombre, f.foto_url, f.fecha_subida,
           CONCAT(u.nombre, ' ', u.apellidos) AS usuario_nombre
    FROM fotos_tour f
    INNER JOIN tours t ON t.id = f.tour_id
    INNER JOIN usuarios u ON u.id = f.usuario_id
    WHERE f.estado = 'PENDIENTE'
    ORDER BY f.id ASC;
END //

CREATE PROCEDURE sp_resolver_foto_tour(
    IN p_id INT,
    IN p_estado VARCHAR(10)
)
BEGIN
    UPDATE fotos_tour SET estado = p_estado WHERE id = p_id AND estado = 'PENDIENTE';
    SELECT ROW_COUNT() AS afectadas;
END //

DELIMITER ;
