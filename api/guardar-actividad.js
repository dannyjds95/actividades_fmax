const mysql = require('mysql2/promise');

module.exports = async (req, res) => {
    // Configuración completa de cabeceras CORS
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
    res.setHeader(
        'Access-Control-Allow-Headers',
        'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
    );

    // Responder inmediatamente con 200 OK a la verificación PREFLIGHT (OPTIONS)
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ status: 'error', message: 'Método no permitido' });
    }

    let connection;
    try {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
        
        const {
            user_id, act_cliente, act_fecha, cuad_id, act_sector,
            act_tipo, act_forma, act_cantidad, act_valor, act_fibra,
            act_pred, act_pred_valor, act_ac, act_ac_valor,
            act_excedente, act_excedente_valor, act_total,
            act_detalle, act_valores_cobrados
        } = body;

        if (!user_id) {
            return res.status(400).json({ status: 'error', message: 'Falta ID de usuario' });
        }

        connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'gateway01.us-east-1.prod.aws.tidbcloud.com',
            port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 4000,
            user: process.env.DB_USER || '2ji5HdpY4sfmZMo.root',
            password: process.env.DB_PASSWORD || 'tQPdtsQdqHSASOp6',
            database: process.env.DB_NAME || 'actividades2',
            ssl: { rejectUnauthorized: false }
        });

        // 🎯 1. PRIORIDAD: Usar el cuad_id seleccionado en el formulario
        let finalCuadId = null;
        const parsedCuadId = parseInt(cuad_id, 10);

        if (!isNaN(parsedCuadId) && parsedCuadId > 0) {
            finalCuadId = parsedCuadId;
        } else {
            // Respaldo: Solo si no llegó cuad_id desde el formulario, consultamos el del usuario
            const [userRows] = await connection.execute(
                'SELECT cuad_id FROM usuarios WHERE user_id = ?',
                [user_id]
            );
            if (userRows.length > 0 && userRows[0].cuad_id !== null) {
                finalCuadId = userRows[0].cuad_id;
            }
        }

        // Helpers para evitar NaN o undefined en MySQL
        const toNum = (val, fallback = 0) => {
            const n = parseFloat(val);
            return isNaN(n) ? fallback : n;
        };

        const toInt = (val, fallback = 0) => {
            const n = parseInt(val, 10);
            return isNaN(n) ? fallback : n;
        };

        // 2. Insertar la actividad asegurando el cuad_id correcto
        const query = `
            INSERT INTO actividad_detalle (
                user_id, act_cliente, act_fecha, cuad_id, act_sector,
                act_tipo, act_forma, act_cantidad, act_valor, act_fibra,
                act_pred, act_pred_valor, act_ac, act_ac_valor,
                act_excedente, act_excedente_valor, act_total,
                act_detalle, act_valores_cobrados
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const values = [
            Number(user_id),
            act_cliente || '',
            act_fecha,
            finalCuadId,
            act_sector || '',
            act_tipo || '',
            act_forma || '',
            toInt(act_cantidad, 1),
            toNum(act_valor, 0),
            toInt(act_fibra, 0),
            toInt(act_pred, 0),
            toNum(act_pred_valor, 0),
            toInt(act_ac, 0),
            toNum(act_ac_valor, 0),
            toInt(act_excedente, 0),
            toNum(act_excedente_valor, 0),
            toNum(act_total, 0),
            act_detalle || '',
            toNum(act_valores_cobrados, 0)
        ];

        await connection.execute(query, values);

        return res.status(200).json({ 
            status: 'success', 
            message: 'Actividad registrada correctamente',
            cuad_id_guardado: finalCuadId 
        });

    } catch (error) {
        console.error('Error en guardar-actividad:', error);
        return res.status(500).json({ status: 'error', message: error.message });
    } finally {
        if (connection) await connection.end();
    }
};