SET NAMES utf8mb4;

DROP PROCEDURE IF EXISTS sp_mapa_habitaciones;
DROP PROCEDURE IF EXISTS sp_mapa_reservas;

DELIMITER //

CREATE PROCEDURE sp_mapa_habitaciones()
BEGIN
    SELECT h.id, h.numero, h.piso, h.estado, th.nombre AS tipo
    FROM habitaciones h
    INNER JOIN tipos_habitacion th ON th.id = h.tipo_habitacion_id
    ORDER BY h.piso, h.numero;
END //

CREATE PROCEDURE sp_mapa_reservas(
    IN p_desde DATE,
    IN p_hasta DATE
)
BEGIN
    SELECT rh.id, rh.codigo, rh.habitacion_id, CONCAT(c.nombre, ' ', c.apellidos) AS cliente,
           rh.fecha_entrada, rh.fecha_salida, rh.estado
    FROM reservas_habitacion rh
    INNER JOIN usuarios c ON c.id = rh.cliente_id
    WHERE rh.estado IN ('PENDIENTE', 'CONFIRMADA', 'EN_CURSO')
      AND rh.fecha_entrada <= p_hasta AND rh.fecha_salida > p_desde
    ORDER BY rh.habitacion_id, rh.fecha_entrada;
END //

DELIMITER ;
