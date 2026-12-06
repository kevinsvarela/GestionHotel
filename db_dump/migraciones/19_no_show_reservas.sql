SET NAMES utf8mb4;

ALTER TABLE reservas_habitacion
  MODIFY estado ENUM('PENDIENTE','CONFIRMADA','EN_CURSO','FINALIZADA','CANCELADA','NO_SE_PRESENTO')
  NOT NULL DEFAULT 'PENDIENTE';

DROP PROCEDURE IF EXISTS sp_marcar_no_show;
DROP PROCEDURE IF EXISTS sp_obtener_tipos_disponibles;
DROP PROCEDURE IF EXISTS sp_obtener_habitacion_libre;

DELIMITER //

-- Las reservas sin check-in cuyo día de llegada ya terminó pasan a "No se presentó" y liberan la habitación
CREATE PROCEDURE sp_marcar_no_show(
    IN p_hoy DATE
)
BEGIN
    UPDATE reservas_habitacion
    SET estado = 'NO_SE_PRESENTO'
    WHERE estado IN ('PENDIENTE', 'CONFIRMADA')
      AND checkin_at IS NULL
      AND fecha_entrada < p_hoy;
END //

CREATE PROCEDURE sp_obtener_tipos_disponibles(
    IN p_entrada DATE,
    IN p_salida DATE,
    IN p_huespedes INT
)
BEGIN
    SELECT th.id, th.nombre, th.descripcion, th.capacidad, th.precio_noche, th.foto_url,
           (SELECT GROUP_CONCAT(sh.nombre ORDER BY sh.nombre SEPARATOR ', ')
              FROM servicios_incluidos si
              INNER JOIN servicios_habitacion sh ON sh.id = si.servicio_habitacion_id
             WHERE si.tipo_habitacion_id = th.id) AS servicios,
           COUNT(h.id) AS libres
    FROM tipos_habitacion th
    INNER JOIN habitaciones h ON h.tipo_habitacion_id = th.id AND h.estado = 'DISPONIBLE'
    WHERE th.activo = 1
      AND th.capacidad >= p_huespedes
      AND NOT EXISTS (SELECT 1 FROM reservas_habitacion rh
                       WHERE rh.habitacion_id = h.id
                         AND rh.estado NOT IN ('CANCELADA', 'FINALIZADA', 'NO_SE_PRESENTO')
                         AND rh.fecha_entrada < p_salida
                         AND rh.fecha_salida > p_entrada)
    GROUP BY th.id, th.nombre, th.descripcion, th.capacidad, th.precio_noche, th.foto_url
    ORDER BY th.precio_noche ASC;
END //

CREATE PROCEDURE sp_obtener_habitacion_libre(
    IN p_tipo_habitacion_id INT,
    IN p_entrada DATE,
    IN p_salida DATE
)
BEGIN
    SELECT h.id, h.numero
    FROM habitaciones h
    WHERE h.tipo_habitacion_id = p_tipo_habitacion_id
      AND h.estado = 'DISPONIBLE'
      AND NOT EXISTS (SELECT 1 FROM reservas_habitacion rh
                       WHERE rh.habitacion_id = h.id
                         AND rh.estado NOT IN ('CANCELADA', 'FINALIZADA', 'NO_SE_PRESENTO')
                         AND rh.fecha_entrada < p_salida
                         AND rh.fecha_salida > p_entrada)
    ORDER BY h.piso ASC, h.numero ASC
    LIMIT 1;
END //

DELIMITER ;
