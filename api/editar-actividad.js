const mysql = require('mysql2/promise');

module.exports = async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'PUT,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Content-Type');

    if (req.method === 'OPTIONS') return res.status(200).end();

    if (req.method !== 'PUT' && req.method !== 'POST') {
        return res.status(405).json({ status: 'error', message: 'Método no permitido' });
    }

    let body = {};
    try {
        body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    } catch (e) {
        return res.status(400).json({ status: 'error', message: 'JSON inválido en la petición.' });
    }

    // Helpers para sanitización numérica estricta (evita NaN y undefined)
    const toNum = (val, fallback = 0) => {
        if (val === undefined || val === null || val === '') return fallback;
        const n = Number(val);
        return isNaN(n) ? fallback : n;
    };

    const toCuadId = (val) => {
        if (val === undefined || val === null || val === '') return null;
        const n = parseInt(val, 10);
        return (!isNaN(n) && n > 0) ? n : null;
    };

    // Extraer campos
    const act_id = body.act_id || body.id;
    const act_fecha = body.act_fecha || body.fecha || null;
    const cuad_id = toCuadId(body.cuad_id);

    const act_cliente = body.act_cliente || body.cliente || 'NO DEFINIDO';
    // null si viene vacío para que COALESCE conserve el sector anterior si ya existía
    const act_sector = (body.act_sector || body.sector) ? String(body.act_sector || body.sector).trim() : null;
    const act_tipo = body.act_tipo || body.tipo || 'INSTALACION';
    const act_forma = body.act_forma || body.forma || 'NORMAL';

    // Valores calculados
    const act_cantidad = toNum(body.act_cantidad ?? body.cantidad, 1);
    const act_valor = toNum(body.act_valor ?? body.valor, 0);
    const act_fibra = toNum(body.act_fibra ?? body.fibra, 0);
    const act_excedente = toNum(body.act_excedente ?? body.excedente, 0);
    const act_excedente_valor = toNum(body.act_excedente_valor, 0);
    const act_pred = toNum(body.act_pred ?? body.pt_red, 0);
    const act_pred_valor = toNum(body.act_pred_valor, 0);
    const act_ac = toNum(body.act_ac ?? body.ac, 0);
    const act_ac_valor = toNum(body.act_ac_valor, 0);

    // 🎯 TOTAL CALCULADO
    const act_total = toNum(body.act_total ?? body.total ?? body.total_actividad, 0);

    const act_valores_cobrados = toNum(body.act_valores_cobrados ?? body.valores_cobrados, 0);
    const act_detalle = body.act_detalle || body.detalle || '';

    if (!act_id) {
        return res.status(400).json({ status: 'error', message: 'ID de actividad requerido para actualizar.' });
    }

    let connection;
    try {
        connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'gateway01.us-east-1.prod.aws.tidbcloud.com',
            port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 4000,
            user: process.env.DB_USER || '2ji5HdpY4sfmZMo.root',
            password: process.env.DB_PASSWORD || 'tQPdtsQdqHSASOp6',
            database: process.env.DB_NAME || 'actividades2',
            ssl: { rejectUnauthorized: false }
        });

        const query = `
            UPDATE actividad_detalle 
            SET 
                act_fecha = COALESCE(?, act_fecha),
                cuad_id = COALESCE(?, cuad_id),
                act_cliente = ?,
                act_sector = COALESCE(?, act_sector),
                act_tipo = ?,
                act_forma = ?,
                act_cantidad = ?,
                act_valor = ?,
                act_fibra = ?,
                act_excedente = ?,
                act_excedente_valor = ?,
                act_pred = ?,
                act_pred_valor = ?,
                act_ac = ?,
                act_ac_valor = ?,
                act_total = ?,                 
                act_valores_cobrados = ?,
                act_detalle = ?
            WHERE act_id = ?
        `;

        const [result] = await connection.execute(query, [
            act_fecha,
            cuad_id,
            act_cliente,
            act_sector,
            act_tipo,
            act_forma,
            act_cantidad,
            act_valor,
            act_fibra,
            act_excedente,
            act_excedente_valor,
            act_pred,
            act_pred_valor,
            act_ac,
            act_ac_valor,
            act_total,                       
            act_valores_cobrados,
            act_detalle,
            Number(act_id)
        ]);

        return res.status(200).json({
            status: 'success',
            message: 'Actividad actualizada exitosamente.',
            affectedRows: result.affectedRows,
            cuad_id_actualizado: cuad_id
        });

    } catch (err) {
        console.error('Error al editar actividad:', err.message);
        return res.status(500).json({ status: 'error', message: err.message });
    } finally {
        if (connection) {
            try { await connection.end(); } catch (e) {}
        }
    }
};