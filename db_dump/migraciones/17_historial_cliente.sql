SET NAMES utf8mb4;

DROP PROCEDURE IF EXISTS sp_historial_cliente_hospedaje;
DROP PROCEDURE IF EXISTS sp_historial_cliente_tours;
DROP PROCEDURE IF EXISTS sp_historial_cliente_pagos;

DELIMITER //

#Reservas de hospedaje del cliente con lo pagado y el saldo (en colones, solo pagos vigentes)
CREATE PROCEDURE sp_historial_cliente_hospedaje(
    IN p_cliente_id INT UNSIGNED
)
BEGIN
    SELECT rh.id, rh.codigo, h.numero AS habitacion, th.nombre AS tipo,
           rh.fecha_entrada, rh.fecha_salida, rh.estado, rh.total,
           COALESCE(p.pagado, 0) AS pagado,
           CASE WHEN rh.estado = 'CANCELADA' THEN 0 ELSE GREATEST(rh.total - COALESCE(p.pagado, 0), 0) END AS saldo
    FROM reservas_habitacion rh
    INNER JOIN habitaciones h ON h.id = rh.habitacion_id
    INNER JOIN tipos_habitacion th ON th.id = h.tipo_habitacion_id
    LEFT JOIN (SELECT reserva_habitacion_id, SUM(ROUND(monto * tipo_cambio, 2)) AS pagado
                 FROM pagos WHERE estado = 'VIGENTE' AND reserva_habitacion_id IS NOT NULL
                GROUP BY reserva_habitacion_id) p ON p.reserva_habitacion_id = rh.id
    WHERE rh.cliente_id = p_cliente_id
    ORDER BY rh.fecha_entrada DESC, rh.id DESC;
END //

CREATE PROCEDURE sp_historial_cliente_tours(
    IN p_cliente_id INT UNSIGNED
)
BEGIN
    SELECT rt.id, rt.codigo, t.nombre AS tour, tp.fecha_hora_inicio, rt.personas, rt.estado, rt.total,
           COALESCE(p.pagado, 0) AS pagado,
           CASE WHEN rt.estado = 'CANCELADA' THEN 0 ELSE GREATEST(rt.total - COALESCE(p.pagado, 0), 0) END AS saldo
    FROM reservas_tour rt
    INNER JOIN tours_programados tp ON tp.id = rt.tour_programado_id
    INNER JOIN tours t ON t.id = tp.tour_id
    LEFT JOIN (SELECT reserva_tour_id, SUM(ROUND(monto * tipo_cambio, 2)) AS pagado
                 FROM pagos WHERE estado = 'VIGENTE' AND reserva_tour_id IS NOT NULL
                GROUP BY reserva_tour_id) p ON p.reserva_tour_id = rt.id
    WHERE rt.cliente_id = p_cliente_id
    ORDER BY tp.fecha_hora_inicio DESC, rt.id DESC;
END //

CREATE PROCEDURE sp_historial_cliente_pagos(
    IN p_cliente_id INT UNSIGNED
)
BEGIN
    SELECT pg.id, COALESCE(rh.codigo, rt.codigo) AS codigo_reserva,
           CASE WHEN pg.reserva_habitacion_id IS NOT NULL THEN 'HABITACION' ELSE 'TOUR' END AS tipo,
           pg.monto, pg.moneda, pg.tipo_cambio, pg.metodo, pg.referencia, pg.pagado_at, pg.estado
    FROM pagos pg
    LEFT JOIN reservas_habitacion rh ON rh.id = pg.reserva_habitacion_id
    LEFT JOIN reservas_tour rt ON rt.id = pg.reserva_tour_id
    WHERE rh.cliente_id = p_cliente_id OR rt.cliente_id = p_cliente_id
    ORDER BY pg.pagado_at DESC, pg.id DESC;
END //

DELIMITER ;
