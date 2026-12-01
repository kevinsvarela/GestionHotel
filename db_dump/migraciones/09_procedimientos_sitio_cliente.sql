SET NAMES utf8mb4;

DROP PROCEDURE IF EXISTS sp_obtener_tipos_publicos;
DROP PROCEDURE IF EXISTS sp_obtener_tipos_disponibles;
DROP PROCEDURE IF EXISTS sp_obtener_habitacion_libre;
DROP PROCEDURE IF EXISTS sp_obtener_tours_disponibles;

DELIMITER //

CREATE PROCEDURE sp_obtener_tipos_publicos()
BEGIN
    SELECT th.id, th.nombre, th.descripcion, th.capacidad, th.precio_noche, th.foto_url,
           GROUP_CONCAT(sh.nombre ORDER BY sh.nombre SEPARATOR ', ') AS servicios
    FROM tipos_habitacion th
    LEFT JOIN servicios_incluidos si ON si.tipo_habitacion_id = th.id
    LEFT JOIN servicios_habitacion sh ON sh.id = si.servicio_habitacion_id
    WHERE th.activo = 1
      AND EXISTS (SELECT 1 FROM habitaciones h WHERE h.tipo_habitacion_id = th.id AND h.estado = 'DISPONIBLE')
    GROUP BY th.id, th.nombre, th.descripcion, th.capacidad, th.precio_noche, th.foto_url
    ORDER BY th.precio_noche ASC;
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
                         AND rh.estado NOT IN ('CANCELADA', 'FINALIZADA')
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
                         AND rh.estado NOT IN ('CANCELADA', 'FINALIZADA')
                         AND rh.fecha_entrada < p_salida
                         AND rh.fecha_salida > p_entrada)
    ORDER BY h.piso ASC, h.numero ASC
    LIMIT 1;
END //

CREATE PROCEDURE sp_obtener_tours_disponibles(
    IN p_desde DATETIME,
    IN p_hasta DATETIME
)
BEGIN
    SELECT tp.id, tp.tour_id, t.nombre AS tour_nombre, t.descripcion, t.duracion_minutos, t.precio_persona,
           t.punto_encuentro, t.latitud, t.longitud, t.foto_url, tp.fecha_hora_inicio, tp.cupo,
           tp.cupo - COALESCE(r.reservados, 0) AS disponibles
    FROM tours_programados tp
    INNER JOIN tours t ON t.id = tp.tour_id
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

DELIMITER ;
