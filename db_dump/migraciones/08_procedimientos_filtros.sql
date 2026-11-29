SET NAMES utf8mb4;

DROP PROCEDURE IF EXISTS sp_filtrar_reservas_habitacion;
DROP PROCEDURE IF EXISTS sp_filtrar_reservas_tour;
DROP PROCEDURE IF EXISTS sp_filtrar_tours_programados;
DROP PROCEDURE IF EXISTS sp_filtrar_pagos;

DELIMITER //

CREATE PROCEDURE sp_filtrar_reservas_habitacion(
    IN p_codigo VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_cliente VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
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

CREATE PROCEDURE sp_filtrar_tours_programados(
    IN p_tour_id INT,
    IN p_tour VARCHAR(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_guia_id INT,
    IN p_estado VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_fecha DATE,
    IN p_inicio_hoy DATETIME,
    IN p_offset INT,
    IN p_limit INT
)
BEGIN
    SELECT tp.id, tp.tour_id, t.nombre AS tour_nombre, t.precio_persona, t.duracion_minutos, t.punto_encuentro,
           tp.guia_id, g.nombre AS guia_nombre, tp.fecha_hora_inicio, tp.cupo, tp.estado,
           COALESCE(r.reservados, 0) AS reservados,
           COUNT(*) OVER () AS total_registros
    FROM tours_programados tp
    INNER JOIN tours t ON t.id = tp.tour_id
    LEFT JOIN guias g ON g.id = tp.guia_id
    LEFT JOIN (SELECT tour_programado_id, SUM(personas) AS reservados
                 FROM reservas_tour WHERE estado <> 'CANCELADA'
                GROUP BY tour_programado_id) r ON r.tour_programado_id = tp.id
    WHERE (p_tour_id IS NULL OR tp.tour_id = p_tour_id)
      AND (p_tour IS NULL OR t.nombre LIKE CONCAT('%', p_tour, '%'))
      AND (p_guia_id IS NULL OR tp.guia_id = p_guia_id)
      AND (p_estado IS NULL OR tp.estado = p_estado)
      AND (p_fecha IS NULL OR DATE(tp.fecha_hora_inicio) = p_fecha)
    ORDER BY tp.fecha_hora_inicio < p_inicio_hoy,
             CASE WHEN tp.fecha_hora_inicio >= p_inicio_hoy THEN tp.fecha_hora_inicio END ASC,
             tp.fecha_hora_inicio DESC
    LIMIT p_limit OFFSET p_offset;
END //

CREATE PROCEDURE sp_filtrar_pagos(
    IN p_reserva_habitacion_id INT,
    IN p_reserva_tour_id INT,
    IN p_registrado_por INT,
    IN p_moneda VARCHAR(3) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_metodo VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_referencia VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_fecha DATE,
    IN p_estado VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_codigo VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_cliente VARCHAR(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
    IN p_offset INT,
    IN p_limit INT
)
BEGIN
    SELECT pg.id, pg.reserva_habitacion_id, pg.reserva_tour_id, pg.registrado_por, pg.monto, pg.moneda,
           pg.tipo_cambio, pg.metodo, pg.referencia, pg.pagado_at, pg.estado, pg.anulado_at, pg.motivo_anulacion,
           CONCAT(reg.nombre, ' ', reg.apellidos) AS registrado_por_nombre,
           CONCAT(anu.nombre, ' ', anu.apellidos) AS anulado_por_nombre,
           COALESCE(rh.codigo, rt.codigo) AS codigo_reserva,
           c.nombre AS cliente_nombre, c.apellidos AS cliente_apellidos,
           COUNT(*) OVER () AS total_registros
    FROM pagos pg
    LEFT JOIN reservas_habitacion rh ON rh.id = pg.reserva_habitacion_id
    LEFT JOIN reservas_tour rt ON rt.id = pg.reserva_tour_id
    LEFT JOIN usuarios c ON c.id = COALESCE(rh.cliente_id, rt.cliente_id)
    LEFT JOIN usuarios reg ON reg.id = pg.registrado_por
    LEFT JOIN usuarios anu ON anu.id = pg.anulado_por
    WHERE (p_reserva_habitacion_id IS NULL OR pg.reserva_habitacion_id = p_reserva_habitacion_id)
      AND (p_reserva_tour_id IS NULL OR pg.reserva_tour_id = p_reserva_tour_id)
      AND (p_registrado_por IS NULL OR pg.registrado_por = p_registrado_por)
      AND (p_moneda IS NULL OR pg.moneda = p_moneda)
      AND (p_metodo IS NULL OR pg.metodo = p_metodo)
      AND (p_referencia IS NULL OR pg.referencia LIKE CONCAT('%', p_referencia, '%'))
      AND (p_fecha IS NULL OR DATE(pg.pagado_at) = p_fecha)
      AND (p_estado IS NULL OR pg.estado = p_estado)
      AND (p_codigo IS NULL OR rh.codigo LIKE CONCAT('%', p_codigo, '%') OR rt.codigo LIKE CONCAT('%', p_codigo, '%'))
      AND (p_cliente IS NULL OR CONCAT(c.nombre, ' ', c.apellidos) LIKE CONCAT('%', p_cliente, '%')
           OR c.identificacion LIKE CONCAT('%', p_cliente, '%'))
    ORDER BY pg.id DESC
    LIMIT p_limit OFFSET p_offset;
END //

DELIMITER ;
