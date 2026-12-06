SET NAMES utf8mb4;

-- Reservas de hospedaje: nuevo filtro por número de habitación (p_habitacion).
DROP PROCEDURE IF EXISTS sp_filtrar_reservas_habitacion;

DELIMITER //

CREATE PROCEDURE sp_filtrar_reservas_habitacion(
    IN p_codigo VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_cliente VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_habitacion VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_cliente_id INT,
    IN p_habitacion_id INT,
    IN p_estado VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_fecha_entrada DATE,
    IN p_fecha_salida DATE,
    IN p_entrada_antes_de DATE,
    IN p_salida_despues_de DATE,
    IN p_offset INT,
    IN p_limit INT
)
BEGIN
    SELECT rh.id, rh.codigo, rh.cliente_id, c.nombre AS cliente_nombre, c.apellidos AS cliente_apellidos,
           c.identificacion AS cliente_identificacion, rh.habitacion_id, h.numero AS habitacion_numero,
           th.nombre AS tipo_habitacion_nombre, rh.registrada_por, rh.fecha_entrada, rh.fecha_salida,
           rh.huespedes, rh.precio_noche, rh.total, rh.estado, rh.checkin_at, rh.checkout_at,
           COALESCE(p.pagado, 0) AS pagado,
           COUNT(*) OVER () AS total_registros
    FROM reservas_habitacion rh
    LEFT JOIN usuarios c ON c.id = rh.cliente_id
    LEFT JOIN habitaciones h ON h.id = rh.habitacion_id
    LEFT JOIN tipos_habitacion th ON th.id = h.tipo_habitacion_id
    LEFT JOIN (SELECT reserva_habitacion_id, SUM(ROUND(monto * tipo_cambio, 2)) AS pagado
                 FROM pagos WHERE estado = 'VIGENTE' AND reserva_habitacion_id IS NOT NULL
                GROUP BY reserva_habitacion_id) p ON p.reserva_habitacion_id = rh.id
    WHERE (p_codigo IS NULL OR rh.codigo LIKE CONCAT('%', p_codigo, '%'))
      AND (p_cliente IS NULL OR CONCAT(c.nombre, ' ', c.apellidos) LIKE CONCAT('%', p_cliente, '%')
           OR c.identificacion LIKE CONCAT('%', p_cliente, '%'))
      AND (p_habitacion IS NULL OR h.numero LIKE CONCAT('%', p_habitacion, '%'))
      AND (p_cliente_id IS NULL OR rh.cliente_id = p_cliente_id)
      AND (p_habitacion_id IS NULL OR rh.habitacion_id = p_habitacion_id)
      AND (p_estado IS NULL OR rh.estado = p_estado)
      AND (p_fecha_entrada IS NULL OR rh.fecha_entrada = p_fecha_entrada)
      AND (p_fecha_salida IS NULL OR rh.fecha_salida = p_fecha_salida)
      AND (p_entrada_antes_de IS NULL OR rh.fecha_entrada < p_entrada_antes_de)
      AND (p_salida_despues_de IS NULL OR rh.fecha_salida > p_salida_despues_de)
    ORDER BY rh.id DESC
    LIMIT p_limit OFFSET p_offset;
END //

DELIMITER ;
