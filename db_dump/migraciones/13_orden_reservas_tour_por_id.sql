SET NAMES utf8mb4;

DROP PROCEDURE IF EXISTS sp_filtrar_reservas_tour;

DELIMITER //

CREATE PROCEDURE sp_filtrar_reservas_tour(
    IN p_codigo VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_tour_programado_id INT,
    IN p_cliente_id INT,
    IN p_estado VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_cliente VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_tour VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_fecha DATE,
    IN p_offset INT,
    IN p_limit INT
)
BEGIN
    SELECT rt.id, rt.codigo, rt.tour_programado_id, t.nombre AS tour_nombre, tp.fecha_hora_inicio,
           tp.estado AS salida_estado, rt.cliente_id, c.nombre AS cliente_nombre, c.apellidos AS cliente_apellidos,
           c.identificacion AS cliente_identificacion, rt.personas, rt.precio_persona, rt.total, rt.estado,
           COALESCE(p.pagado, 0) AS pagado,
           COUNT(*) OVER () AS total_registros
    FROM reservas_tour rt
    LEFT JOIN tours_programados tp ON tp.id = rt.tour_programado_id
    LEFT JOIN tours t ON t.id = tp.tour_id
    LEFT JOIN usuarios c ON c.id = rt.cliente_id
    LEFT JOIN (SELECT reserva_tour_id, SUM(ROUND(monto * tipo_cambio, 2)) AS pagado
                 FROM pagos WHERE estado = 'VIGENTE' AND reserva_tour_id IS NOT NULL
                GROUP BY reserva_tour_id) p ON p.reserva_tour_id = rt.id
    WHERE (p_codigo IS NULL OR rt.codigo LIKE CONCAT('%', p_codigo, '%'))
      AND (p_tour_programado_id IS NULL OR rt.tour_programado_id = p_tour_programado_id)
      AND (p_cliente_id IS NULL OR rt.cliente_id = p_cliente_id)
      AND (p_estado IS NULL OR rt.estado = p_estado)
      AND (p_cliente IS NULL OR CONCAT(c.nombre, ' ', c.apellidos) LIKE CONCAT('%', p_cliente, '%')
           OR c.identificacion LIKE CONCAT('%', p_cliente, '%'))
      AND (p_tour IS NULL OR t.nombre LIKE CONCAT('%', p_tour, '%'))
      AND (p_fecha IS NULL OR DATE(tp.fecha_hora_inicio) = p_fecha)
    ORDER BY rt.id DESC
    LIMIT p_limit OFFSET p_offset;
END //

DELIMITER ;
