SET NAMES utf8mb4;

DROP PROCEDURE IF EXISTS sp_obtener_llegadas_dia;
DROP PROCEDURE IF EXISTS sp_obtener_salidas_dia;

DELIMITER //

CREATE PROCEDURE sp_obtener_llegadas_dia(
    IN p_fecha DATE
)
BEGIN
    SELECT rh.id, rh.codigo, CONCAT(c.nombre, ' ', c.apellidos) AS cliente, h.numero AS habitacion,
           th.nombre AS tipo, rh.huespedes, rh.fecha_salida, rh.estado, rh.checkin_at, rh.total, COALESCE(p.pagado, 0) AS pagado
    FROM reservas_habitacion rh
    INNER JOIN usuarios c ON c.id = rh.cliente_id
    INNER JOIN habitaciones h ON h.id = rh.habitacion_id
    INNER JOIN tipos_habitacion th ON th.id = h.tipo_habitacion_id
    LEFT JOIN (SELECT reserva_habitacion_id, SUM(ROUND(monto * tipo_cambio, 2)) AS pagado
                 FROM pagos WHERE estado = 'VIGENTE' AND reserva_habitacion_id IS NOT NULL
                GROUP BY reserva_habitacion_id) p ON p.reserva_habitacion_id = rh.id
    WHERE rh.fecha_entrada = p_fecha AND rh.estado IN ('PENDIENTE', 'CONFIRMADA', 'EN_CURSO')
    ORDER BY rh.estado = 'EN_CURSO', h.numero;
END //

CREATE PROCEDURE sp_obtener_salidas_dia(
    IN p_fecha DATE
)
BEGIN
    SELECT rh.id, rh.codigo, CONCAT(c.nombre, ' ', c.apellidos) AS cliente, h.numero AS habitacion,
           th.nombre AS tipo, rh.huespedes, rh.fecha_entrada, rh.estado, rh.checkout_at, rh.total, COALESCE(p.pagado, 0) AS pagado
    FROM reservas_habitacion rh
    INNER JOIN usuarios c ON c.id = rh.cliente_id
    INNER JOIN habitaciones h ON h.id = rh.habitacion_id
    INNER JOIN tipos_habitacion th ON th.id = h.tipo_habitacion_id
    LEFT JOIN (SELECT reserva_habitacion_id, SUM(ROUND(monto * tipo_cambio, 2)) AS pagado
                 FROM pagos WHERE estado = 'VIGENTE' AND reserva_habitacion_id IS NOT NULL
                GROUP BY reserva_habitacion_id) p ON p.reserva_habitacion_id = rh.id
    WHERE rh.fecha_salida = p_fecha AND rh.estado IN ('EN_CURSO', 'FINALIZADA')
    ORDER BY rh.estado = 'FINALIZADA', h.numero;
END //

DELIMITER ;
