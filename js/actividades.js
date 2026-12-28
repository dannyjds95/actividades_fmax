// ===================================================
// 1. CONFIGURACIÓN GLOBAL Y AUXILIARES
// ===================================================
const BASE_URL = window.location.hostname.includes('vercel.app')
    ? ''
    : 'https://actividades-fmax-9ysb.vercel.app';

window.actividadesCargadas = [];

const formatFecha = (fechaStr) => {
    if (!fechaStr) return '';
    return String(fechaStr).split('T')[0];
};

function getBadgeClass(tipo) {
    const t = String(tipo || '').toUpperCase();
    if (t.includes('INSTALAC')) return 'badge-instalacion';
    if (t.includes('VISITA')) return 'badge-visita';
    if (t.includes('TRASLADO')) return 'badge-traslado';
    return 'badge-default';
}

// ===================================================
// 2. INICIALIZACIÓN Y EVENTOS
// ===================================================
document.addEventListener('DOMContentLoaded', () => {
    const selectPeriodo = document.getElementById('select_periodo');
    const fechaDesde = document.getElementById('fecha_desde');
    const fechaHasta = document.getElementById('fecha_hasta');
    const filterTipo = document.getElementById('filter_tipo');
    const filterCliente = document.getElementById('filter_cliente');
    const filterCobradas = document.getElementById('filter_cobradas');
    const filtroCuadrilla = document.getElementById('filtro_cuadrilla');

    // Cargar selector de períodos y auto-seleccionar el período actual
    if (typeof cargarPeriodos === 'function' && selectPeriodo) {
        cargarPeriodos(selectPeriodo);
    }

    // Cargar dinámicamente las cuadrillas desde /api/cuadrillas
    cargarFiltroCuadrillas(filtroCuadrilla);

    // Evento al cambiar de período en el select
    if (selectPeriodo) {
        selectPeriodo.addEventListener('change', (e) => {
            const opt = e.target.options[e.target.selectedIndex];
            if (opt && opt.dataset.inicio && opt.dataset.fin) {
                if (fechaDesde) fechaDesde.value = opt.dataset.inicio;
                if (fechaHasta) fechaHasta.value = opt.dataset.fin;
                cargarActividades();
            }
        });
    }

    // Filtros dinámicos inmediatos para selectores y fechas (incluye cuadrilla)
    [fechaDesde, fechaHasta, filterTipo, filterCobradas, filtroCuadrilla].forEach(el => {
        if (el) el.addEventListener('change', cargarActividades);
    });

    // Búsqueda por cliente en tiempo real con debounce (300ms)
    let timeoutCliente;
    if (filterCliente) {
        filterCliente.addEventListener('input', () => {
            clearTimeout(timeoutCliente);
            timeoutCliente = setTimeout(cargarActividades, 300);
        });

        // Prevenir recarga de página al presionar Enter en la casilla de cliente
        const formulario = filterCliente.closest('form');
        if (formulario) {
            formulario.addEventListener('submit', (e) => e.preventDefault());
        }
    }
});

// Función para llenar el select de filtro de cuadrillas
async function cargarFiltroCuadrillas(selectFiltro) {
    if (!selectFiltro) return;

    try {
        const res = await fetch(`${BASE_URL}/api/cuadrillas`);
        if (!res.ok) throw new Error(`Error HTTP ${res.status} al cargar cuadrillas`);
        const data = await res.json();

        if (data.status === 'success' && Array.isArray(data.cuadrillas)) {
            selectFiltro.innerHTML = '<option value="">TODAS</option>';
            data.cuadrillas.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.cuad_id;
                opt.textContent = c.cuad_nombre;
                selectFiltro.appendChild(opt);
            });
        }
    } catch (err) {
        console.error('Error cargando filtro de cuadrillas:', err);
    }
}
// ===================================================
// 3. CARGA DE DATOS (API)
// ===================================================
async function cargarPeriodos(selectPeriodo) {
    try {
        const res = await fetch(`${BASE_URL}/api/obtener-periodos`);
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();

        if (data.status === 'success' && Array.isArray(data.periodos)) {
            selectPeriodo.innerHTML = '<option value="">Seleccione un período...</option>';

            // Fecha local YYYY-MM-DD (evita desfase UTC)
            const now = new Date();
            const hoy = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            let actualIdx = -1;

            data.periodos.forEach((p, index) => {
                const opt = document.createElement('option');
                const inicio = formatFecha(p.fecha_inicio);
                const fin = formatFecha(p.fecha_final);

                opt.value = p.id;
                opt.textContent = `${inicio} a ${fin}`;
                opt.dataset.inicio = inicio;
                opt.dataset.fin = fin;
                selectPeriodo.appendChild(opt);

                if (hoy >= inicio && hoy <= fin) {
                    actualIdx = index + 1; // +1 por la opción inicial
                }
            });

            // Seleccionar período actual (o el primero disponible)
            const selIndex = actualIdx !== -1 ? actualIdx : (data.periodos.length > 0 ? 1 : 0);

            if (selectPeriodo.options[selIndex]) {
                selectPeriodo.selectedIndex = selIndex;
                const optSel = selectPeriodo.options[selIndex];

                const inputDesde = document.getElementById('fecha_desde');
                const inputHasta = document.getElementById('fecha_hasta');
                if (inputDesde) inputDesde.value = optSel.dataset.inicio || '';
                if (inputHasta) inputHasta.value = optSel.dataset.fin || '';

                cargarActividades();
            }
        }
    } catch (err) {
        console.error('Error al obtener períodos:', err);
        selectPeriodo.innerHTML = '<option value="">Error al cargar períodos</option>';
    }
}

// Helper para escapar texto en HTML y atributos
function escaparHTML(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Función auxiliar para actualizar los valores en los elementos del DOM del Resumen
function actualizarResumenTotales(totalAct, excM, excV, ptRed, cantAc, totalM, cobradosM) {
    const elTotalAct = document.getElementById('sum_total_actividades');
    const elExc = document.getElementById('sum_total_excedente');
    const elPtRed = document.getElementById('sum_puntos_red');
    const elAc = document.getElementById('sum_cantidad_ac');
    const elTotalMonto = document.getElementById('sum_total_monto');
    const elCobrados = document.getElementById('sum_valores_cobrados');

    if (elTotalAct) elTotalAct.textContent = totalAct;
    if (elExc) elExc.textContent = `${excM} m ($${excV.toFixed(2)})`;
    if (elPtRed) elPtRed.textContent = ptRed;
    if (elAc) elAc.textContent = cantAc;
    if (elTotalMonto) elTotalMonto.textContent = `$${totalM.toFixed(2)}`;
    if (elCobrados) elCobrados.textContent = `$${cobradosM.toFixed(2)}`;
}

async function cargarActividades() {
    const tbody = document.getElementById('tbl_actividades_body');
    const txtTotal = document.getElementById('txt_total_registros');

    if (!tbody) return;

    // Evita que una respuesta lenta de un filtro anterior pise los resultados más recientes
    cargarActividades._seq = (cargarActividades._seq || 0) + 1;
    const solicitudActual = cargarActividades._seq;

    // 1. Obtener datos de sesión guardados en localStorage
    let userId = localStorage.getItem('user_id') || '';
    let userCargo = localStorage.getItem('user_cargo') || '';

    // Respaldo: intentar leer desde el objeto 'usuario_sesion'
    if (!userId || !userCargo) {
        try {
            const sesion = JSON.parse(localStorage.getItem('usuario_sesion') || '{}');
            userId = userId || sesion.user_id || sesion.id || '';
            userCargo = userCargo || sesion.user_cargo || sesion.cargo || '';
        } catch (e) {
            console.warn('No se pudo parsear usuario_sesion', e);
        }
    }

    // 2. Obtener y normalizar valores de los filtros (incluye cuadrilla)
    const inicio = document.getElementById('fecha_desde')?.value || '';
    const fin = document.getElementById('fecha_hasta')?.value || '';
    const tipo = (document.getElementById('filter_tipo')?.value || '').trim();
    const cliente = (document.getElementById('filter_cliente')?.value || '').trim();
    const cobradas = (document.getElementById('filter_cobradas')?.value || '').trim().toLowerCase();
    const cuadId = (document.getElementById('filtro_cuadrilla')?.value || '').trim();

    const tipoParam = tipo.toUpperCase() === 'TODOS' ? '' : tipo;
    const cuadIdParam = cuadId.toUpperCase() === 'TODAS' ? '' : cuadId;
    const cobradasParam = (cobradas === 'si' || cobradas === 'no') ? cobradas : '';

    tbody.innerHTML = '<tr><td colspan="9" class="text-center">Buscando registros...</td></tr>';

    try {
        // 3. Incluir filtros normalizados + sesión en los parámetros de la URL
        const queryParams = new URLSearchParams({
            inicio,
            fin,
            tipo: tipoParam,
            cliente,
            cobradas: cobradasParam,
            cuad_id: cuadIdParam,
            user_id: userId,
            user_cargo: userCargo
        });

        const res = await fetch(`${BASE_URL}/api/obtener-actividades?${queryParams}`);
        if (solicitudActual !== cargarActividades._seq) return;

        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();
        if (solicitudActual !== cargarActividades._seq) return;

        if (data.status === 'success' && Array.isArray(data.actividades)) {
            let lista = data.actividades;

            // Respaldo Frontend: asegurar que todos los filtros apliquen aunque la API no filtre alguno
            if (cuadIdParam !== '') {
                lista = lista.filter(item =>
                    item.cuad_id !== null &&
                    item.cuad_id !== undefined &&
                    String(item.cuad_id) === String(cuadIdParam)
                );
            }

            if (cliente !== '') {
                const queryCliente = cliente.toLowerCase();
                lista = lista.filter(item =>
                    (item.act_cliente || '').toLowerCase().includes(queryCliente)
                );
            }

            if (tipoParam !== '') {
                const tipoUpper = tipoParam.toUpperCase();
                lista = lista.filter(item =>
                    (item.act_tipo || '').toUpperCase() === tipoUpper
                );
            }

            if (cobradasParam === 'si') {
                lista = lista.filter(item => (parseFloat(item.act_valores_cobrados) || 0) > 0);
            } else if (cobradasParam === 'no') {
                lista = lista.filter(item => (parseFloat(item.act_valores_cobrados) || 0) === 0);
            }

            // Mantiene los objetos completos (incluye act_forma y act_fibra) para modales y reportes
            window.actividadesCargadas = lista;

            if (txtTotal) {
                txtTotal.textContent = `${lista.length} ${lista.length === 1 ? 'registro' : 'registros'}`;
            }

            if (lista.length === 0) {
                tbody.innerHTML = '<tr><td colspan="9" class="text-center">No se encontraron registros para estos filtros.</td></tr>';
                actualizarResumenTotales(0, 0, 0, 0, 0, 0, 0);
                return;
            }

            // Variables acumuladoras para los totales filtrados
            let sumActividades = 0;
            let sumExcedenteMetros = 0;
            let sumExcedenteValor = 0;
            let sumPtRed = 0;
            let sumAc = 0;
            let sumTotalMonto = 0;
            let sumValoresCobrados = 0;

            // 4. Renderizar las 9 filas visibles y calcular sumatorias
            tbody.innerHTML = lista.map(item => {
                const idReg = parseInt(item.id ?? item.act_id, 10) || 0;

                const cantAct = parseFloat(item.act_cantidad) || 1;
                const excMetros = parseFloat(item.act_excedente) || 0;
                const excedenteMonto = parseFloat(item.act_excedente_valor) || 0;
                const excedenteValorFormatted = excedenteMonto.toFixed(2);

                const numPtRed = parseFloat(item.act_pred ?? item.act_pt_red) || 0;
                const numAc = parseFloat(item.act_ac) || 0;

                const tieneTotalValido = item.act_total !== null && item.act_total !== undefined && item.act_total !== '';
                const totalMontoNum = tieneTotalValido
                    ? (parseFloat(item.act_total) || 0)
                    : (parseFloat(item.act_valor) || 0);
                const totalMontoFormatted = totalMontoNum.toFixed(2);

                const cobradoNum = parseFloat(item.act_valores_cobrados) || 0;
                const valorCobradoFormatted = cobradoNum.toFixed(2);

                // Sanitización de valores HTML (consistente entre badge y data-tipo)
                const detalleLimpio = escaparHTML(item.act_detalle || item.detalle || '');
                const tipoTexto = item.act_tipo || 'GENERAL';
                const tipoLimpio = escaparHTML(tipoTexto);
                const clienteLimpio = escaparHTML(item.act_cliente || 'N/A');

                // Sumatorias acumuladas
                sumActividades += cantAct;
                sumExcedenteMetros += excMetros;
                sumExcedenteValor += excedenteMonto;
                sumPtRed += numPtRed;
                sumAc += numAc;
                sumTotalMonto += totalMontoNum;
                sumValoresCobrados += cobradoNum;

                const fechaFormateada = typeof formatFecha === 'function'
                    ? formatFecha(item.act_fecha)
                    : (item.act_fecha ? String(item.act_fecha).split('T')[0] : '');

                const claseBadge = typeof getBadgeClass === 'function'
                    ? getBadgeClass(item.act_tipo)
                    : 'badge-default';

                return `
    <tr data-cuad-id="${escaparHTML(item.cuad_id ?? '')}" data-detalle="${detalleLimpio}" data-cobrado="${valorCobradoFormatted}" data-tipo="${tipoLimpio}">
        <td class="col-fecha text-center">${escaparHTML(fechaFormateada)}</td>
        <td class="col-cliente">${clienteLimpio}</td>
        <td class="text-center"><span class="badge-tipo ${claseBadge}">${tipoLimpio}</span></td>
        <td class="text-center">
            ${excMetros} m
            ${excedenteMonto > 0
                        ? `<span class="badge-excedente">($${excedenteValorFormatted})</span>`
                        : `<span class="val-zero">($${excedenteValorFormatted})</span>`}
        </td>
        <td class="text-center">${numPtRed}</td>
        <td class="text-center">${numAc}</td>
        <td class="text-right"><b>$${totalMontoFormatted}</b></td>
        <td class="text-center">
            ${cobradoNum > 0
                        ? `<span class="badge-cobrado">$${valorCobradoFormatted}</span>`
                        : `<span class="val-zero">$${valorCobradoFormatted}</span>`}
        </td>
        <td class="text-center">
            <div class="action-buttons">
                <button class="btn-action btn-view" onclick="verDetalleActividad(${idReg})" title="Ver Detalle">🔍</button>
                <button class="btn-action btn-edit" onclick="editarActividad(${idReg})">Editar</button>
                <button class="btn-action btn-delete" onclick="eliminarActividad(${idReg})">Eliminar</button>
            </div>
        </td>
    </tr>
    `;
            }).join('');

            // 5. Actualizar la tarjeta de resumen en el DOM
            actualizarResumenTotales(
                sumActividades,
                sumExcedenteMetros,
                sumExcedenteValor,
                sumPtRed,
                sumAc,
                sumTotalMonto,
                sumValoresCobrados
            );

        } else {
            window.actividadesCargadas = [];
            if (txtTotal) txtTotal.textContent = '0 registros';
            tbody.innerHTML = '<tr><td colspan="9" class="text-center">No se pudieron obtener los datos.</td></tr>';
            actualizarResumenTotales(0, 0, 0, 0, 0, 0, 0);
        }
    } catch (err) {
        if (solicitudActual !== cargarActividades._seq) return;
        window.actividadesCargadas = [];
        console.error('Error al cargar lista de actividades:', err);
        if (txtTotal) txtTotal.textContent = '0 registros';
        tbody.innerHTML = '<tr><td colspan="9" class="text-center text-red">Error al conectar con la base de datos.</td></tr>';
        actualizarResumenTotales(0, 0, 0, 0, 0, 0, 0);
    }
}
// ===================================================
// 4. ACCIONES DE REGISTRO
// ===================================================

// Función para eliminar un registro con confirmación
async function eliminarActividad(idActividad) {
    if (!idActividad) {
        alert('ID de registro no válido.');
        return;
    }

    // Confirmación previa antes de eliminar
    const confirmacion = confirm(`¿Estás seguro de que deseas eliminar la actividad #${idActividad}? Esta acción no se puede deshacer.`);
    if (!confirmacion) return;

    try {
        const res = await fetch(`${BASE_URL}/api/eliminar-actividad?id=${idActividad}`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();

        if (data.status === 'success') {
            alert('✅ Registro eliminado con éxito.');
            // Recargar la tabla y los totales inmediatamente
            cargarActividades();
        } else {
            alert(`⚠️ Error: ${data.message || 'No se pudo eliminar el registro.'}`);
        }

    } catch (err) {
        console.error('Error al intentar eliminar actividad:', err);
        alert('❌ Ocurrió un error al conectar con el servidor para eliminar el registro.');
    }
}

function vaciarFiltros() {
    // 1. Limpiar campos de texto y selects (incluye filtro_cuadrilla)
    const filterTipo = document.getElementById('filter_tipo');
    const filterCliente = document.getElementById('filter_cliente');
    const filterCobradas = document.getElementById('filter_cobradas');
    const filtroCuadrilla = document.getElementById('filtro_cuadrilla');

    const resetSelect = (el) => {
        if (!el) return;
        if (el.options.length > 0) {
            el.selectedIndex = 0;
        } else {
            el.value = '';
        }
    };

    resetSelect(filterTipo);
    resetSelect(filterCobradas);
    resetSelect(filtroCuadrilla);
    if (filterCliente) filterCliente.value = '';

    // 2. Restablecer el selector al Período Actual usando la fecha local (evita desfase UTC)
    const selectPeriodo = document.getElementById('select_periodo');
    const fechaDesde = document.getElementById('fecha_desde');
    const fechaHasta = document.getElementById('fecha_hasta');

    if (selectPeriodo && selectPeriodo.options.length > 0) {
        const now = new Date();
        const hoy = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        let actualIdx = -1;

        // Buscar qué opción abarca la fecha actual
        for (let i = 0; i < selectPeriodo.options.length; i++) {
            const opt = selectPeriodo.options[i];
            if (opt.dataset.inicio && opt.dataset.fin && hoy >= opt.dataset.inicio && hoy <= opt.dataset.fin) {
                actualIdx = i;
                break;
            }
        }

        // Si se encuentra el período actual se selecciona, sino el primero disponible
        const selIndex = actualIdx !== -1 ? actualIdx : (selectPeriodo.options.length > 1 ? 1 : 0);
        selectPeriodo.selectedIndex = selIndex;

        // Asignar las fechas desde/hasta del período seleccionado (o limpiar si no existen)
        const optSel = selectPeriodo.options[selIndex];
        if (optSel && optSel.dataset.inicio && optSel.dataset.fin) {
            if (fechaDesde) fechaDesde.value = optSel.dataset.inicio;
            if (fechaHasta) fechaHasta.value = optSel.dataset.fin;
        } else {
            if (fechaDesde) fechaDesde.value = '';
            if (fechaHasta) fechaHasta.value = '';
        }
    } else {
        if (fechaDesde) fechaDesde.value = '';
        if (fechaHasta) fechaHasta.value = '';
    }

    // 3. Consultar las actividades con los filtros limpios
    cargarActividades();
}

function abrirModalDetalle(tipoMetrica) {
    const modal = document.getElementById('modal_detalle_metrica');
    const titulo = document.getElementById('modal_detalle_titulo');
    const thead = document.getElementById('tbl_detalle_metrica_head');
    const tbody = document.getElementById('tbl_detalle_metrica_body');

    if (!modal || !tbody || !thead) return;

    const baseLista = Array.isArray(window.actividadesCargadas)
        ? window.actividadesCargadas
        : [];

    // Helpers numéricos consistentes con cargarActividades()
    const obtenerTotal = (item) => {
        const tieneTotal = item.act_total !== null && item.act_total !== undefined && item.act_total !== '';
        return tieneTotal
            ? (parseFloat(item.act_total) || 0)
            : (parseFloat(item.act_valor) || 0);
    };
    const obtenerPtRed = (item) => parseFloat(item.act_pred ?? item.act_pt_red) || 0;
    const obtenerAc = (item) => parseFloat(item.act_ac) || 0;
    const obtenerCobrado = (item) => parseFloat(item.act_valores_cobrados) || 0;
    const obtenerExcedenteM = (item) => parseFloat(item.act_excedente) || 0;
    const obtenerExcedenteVal = (item) => parseFloat(item.act_excedente_valor) || 0;

    let registrosFiltrados = [];
    let tituloTexto = '';
    let nombreColumnaMetrica = '';
    let obtenerValorMetrica = () => '';

    // Filtrado y configuración dinámica según la tarjeta seleccionada
    switch (tipoMetrica) {
        case 'excedente':
            tituloTexto = 'Actividades con Excedente';
            nombreColumnaMetrica = 'Excedente';
            registrosFiltrados = baseLista.filter(item =>
                obtenerExcedenteM(item) > 0 || obtenerExcedenteVal(item) > 0
            );
            obtenerValorMetrica = (item) => {
                const m = obtenerExcedenteM(item);
                const val = obtenerExcedenteVal(item).toFixed(2);
                return `<span class="badge-excedente">${m} m ($${val})</span>`;
            };
            break;

        case 'pt_red':
            tituloTexto = 'Actividades con Puntos de Red';
            nombreColumnaMetrica = 'Puntos de Red';
            registrosFiltrados = baseLista.filter(item => obtenerPtRed(item) > 0);
            obtenerValorMetrica = (item) => `<b>${obtenerPtRed(item)}</b>`;
            break;

        case 'ac':
            tituloTexto = 'Actividades con AC Instalados';
            nombreColumnaMetrica = 'AC Instalados';
            registrosFiltrados = baseLista.filter(item => obtenerAc(item) > 0);
            obtenerValorMetrica = (item) => `<b>${obtenerAc(item)}</b>`;
            break;

        case 'cobrados':
            tituloTexto = 'Actividades con Valores Cobrados';
            nombreColumnaMetrica = 'Valores Cobrados';
            registrosFiltrados = baseLista.filter(item => obtenerCobrado(item) > 0);
            obtenerValorMetrica = (item) => {
                const val = obtenerCobrado(item).toFixed(2);
                return `<span class="badge-cobrado">$${val}</span>`;
            };
            break;

        case 'monto_total':
            tituloTexto = 'Actividades con Monto Total';
            nombreColumnaMetrica = 'Monto Total';
            registrosFiltrados = baseLista.filter(item => obtenerTotal(item) > 0);
            obtenerValorMetrica = (item) => `<b>$${obtenerTotal(item).toFixed(2)}</b>`;
            break;

        case 'totales':
        default:
            tituloTexto = 'Todas las Actividades del Período';
            nombreColumnaMetrica = 'Cantidad / Fibra';
            registrosFiltrados = [...baseLista];
            obtenerValorMetrica = (item) => {
                const cant = parseFloat(item.act_cantidad) || 1;
                const fibra = parseFloat(item.act_fibra) || 0;
                return `${cant} act (${fibra} m)`;
            };
            break;
    }

    if (titulo) {
        if (tipoMetrica === 'totales' || !tipoMetrica) {
            const totalAct = registrosFiltrados.reduce(
                (acc, item) => acc + (parseFloat(item.act_cantidad) || 1),
                0
            );
            titulo.textContent = totalAct !== registrosFiltrados.length
                ? `${tituloTexto} (${registrosFiltrados.length} reg. / ${totalAct} act.)`
                : `${tituloTexto} (${registrosFiltrados.length})`;
        } else {
            titulo.textContent = `${tituloTexto} (${registrosFiltrados.length})`;
        }
    }

    // 1. Construir únicamente las cabeceras necesarias
    thead.innerHTML = `
        <tr>
            <th class="text-center">Fecha</th>
            <th>Cliente</th>
            <th class="text-center">Tipo</th>
            <th class="text-center">${nombreColumnaMetrica}</th>
        </tr>
    `;

    // 2. Renderizar los datos limpios y sanitizados
    if (registrosFiltrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center">No hay registros que coincidan con esta métrica.</td></tr>';
    } else {
        tbody.innerHTML = registrosFiltrados.map(item => {
            const fechaFormateada = typeof formatFecha === 'function'
                ? formatFecha(item.act_fecha)
                : (item.act_fecha ? String(item.act_fecha).split('T')[0] : '');

            const claseBadge = typeof getBadgeClass === 'function'
                ? getBadgeClass(item.act_tipo)
                : 'badge-default';

            const clienteLimpio = escaparHTML(item.act_cliente || 'N/A');
            const tipoLimpio = escaparHTML(item.act_tipo || 'GENERAL');

            return `
                <tr>
                    <td class="text-center">${escaparHTML(fechaFormateada)}</td>
                    <td>${clienteLimpio}</td>
                    <td class="text-center"><span class="badge-tipo ${claseBadge}">${tipoLimpio}</span></td>
                    <td class="text-center">${obtenerValorMetrica(item)}</td>
                </tr>
            `;
        }).join('');
    }

    // Mostrar el modal centrado
    modal.classList.add('active');
}

function cerrarModalDetalle() {
    const modal = document.getElementById('modal_detalle_metrica');
    if (modal) modal.classList.remove('active');
}

// Permitir cerrar modal con la tecla ESC
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarModalDetalle();
});


// Función para abrir y armar el modal de detalle completo
function verDetalleActividad(idActividad) {
    const item = (window.actividadesCargadas || []).find(act => (act.id || act.act_id) == idActividad);
    if (!item) return;

    const modal = document.getElementById('modal_ver_actividad');
    const container = document.getElementById('actividad_detalle_body');
    if (!modal || !container) return;

    // Formateo de valores
    const fecha = typeof formatFecha === 'function' ? formatFecha(item.act_fecha) : (item.act_fecha ? String(item.act_fecha).split('T')[0] : 'N/A');
    const claseBadge = typeof getBadgeClass === 'function' ? getBadgeClass(item.act_tipo) : 'badge-default';

    const excMetros = parseFloat(item.act_excedente || 0);
    const excMonto = parseFloat(item.act_excedente_valor || 0);
    const ptRed = parseFloat(item.act_pred || item.act_pt_red || 0);
    const numAc = parseFloat(item.act_ac || 0);
    const cobrados = parseFloat(item.act_valores_cobrados || 0);
    const totalMonto = parseFloat(item.act_total !== null && item.act_total !== undefined ? item.act_total : (item.act_valor || 0));

    // Nombre de cuadrilla (muestra nombre si existe en el objeto o el ID)
    const cuadrillaNombre = item.cuad_nombre || (item.cuad_id ? `Cuadrilla #${item.cuad_id}` : 'No asignada');

    // Construcción dinámica de campos condicionales
    let camposOpcionalesHTML = '';

    if (excMetros > 0 || excMonto > 0) {
        camposOpcionalesHTML += `
            <div class="detail-item">
                <span class="detail-label">Excedente</span>
                <span class="detail-value text-blue"><b>${excMetros} m</b> ($${excMonto.toFixed(2)})</span>
            </div>`;
    }

    if (ptRed > 0) {
        camposOpcionalesHTML += `
            <div class="detail-item">
                <span class="detail-label">Puntos de Red</span>
                <span class="detail-value"><b>${ptRed}</b></span>
            </div>`;
    }

    if (numAc > 0) {
        camposOpcionalesHTML += `
            <div class="detail-item">
                <span class="detail-label">AC Instalados</span>
                <span class="detail-value"><b>${numAc}</b></span>
            </div>`;
    }

    if (cobrados > 0) {
        camposOpcionalesHTML += `
            <div class="detail-item highlight-green">
                <span class="detail-label">Valores Cobrados</span>
                <span class="detail-value text-green"><b>$${cobrados.toFixed(2)}</b></span>
            </div>`;
    }

    container.innerHTML = `
        <div class="detail-grid">
            <div class="detail-item">
                <span class="detail-label">Fecha</span>
                <span class="detail-value">${fecha}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Cuadrilla</span>
                <span class="detail-value"><b>${cuadrillaNombre}</b></span>
            </div>

            <div class="detail-item col-span-2">
                <span class="detail-label">Cliente</span>
                <span class="detail-value strong">${item.act_cliente || 'N/A'}</span>
            </div>

            <div class="detail-item">
                <span class="detail-label">Tipo</span>
                <span class="detail-value"><span class="badge-tipo ${claseBadge}">${item.act_tipo || 'GENERAL'}</span></span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Forma</span>
                <span class="detail-value">${item.act_forma || 'NORMAL'}</span>
            </div>

            <div class="detail-item col-span-2">
                <span class="detail-label">Cantidad Fibra</span>
                <span class="detail-value">${item.act_fibra || 0} m</span>
            </div>

            ${camposOpcionalesHTML}

            ${item.act_detalle ? `
            <div class="detail-item col-span-2 detail-box">
                <span class="detail-label">Detalle / Observaciones</span>
                <p class="detail-text">${item.act_detalle}</p>
            </div>` : ''}

            <div class="detail-item highlight-blue col-span-2">
                <span class="detail-label">Valor Actividad</span>
                <span class="detail-value price-tag">$${totalMonto.toFixed(2)}</span>
            </div>
        </div>
    `;

    modal.classList.add('active');
}

function cerrarModalVerActividad() {
    const modal = document.getElementById('modal_ver_actividad');
    if (modal) modal.classList.remove('active');
}

// Cerrar con Escape o clic en fondo
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cerrarModalVerActividad();
});


// Abrir modal en modo "Nueva Actividad"
function abrirModalNuevo() {
    const form = document.getElementById('form_actividad');
    if (form) form.reset();

    document.getElementById('form_act_id').value = '';
    document.getElementById('modal_titulo').textContent = 'Registrar Actividad';

    // Fecha predeterminada de hoy
    const hoy = new Date().toISOString().split('T')[0];
    document.getElementById('act_fecha').value = hoy;

    abrirModal();
}

// Se dispara al hacer clic en el botón Editar de la tabla
// Redirige a la página del formulario pasando el ID en la URL
function editarActividad(idActividad) {
    if (!idActividad) {
        alert('ID de registro no válido.');
        return;
    }
    // Redirección directa al formulario con el parámetro de edición
    window.location.href = `act_propia.html?editId=${idActividad}`;
}

// 2. Enviar actualización o creación según exista el ID
async function guardarActividad(e) {
    if (e) e.preventDefault();

    const act_id = document.getElementById('form_act_id').value;

    const payload = {
        act_id: act_id ? Number(act_id) : null,
        act_fecha: document.getElementById('act_fecha').value,
        cuad_id: Number(document.getElementById('cuad_id').value || 1),
        act_cliente: document.getElementById('act_cliente').value.trim(),
        act_sector: document.getElementById('act_sector').value.trim(),
        act_tipo: document.getElementById('act_tipo').value,
        act_forma: document.getElementById('act_forma').value.trim(),
        act_fibra: parseFloat(document.getElementById('act_fibra').value || 0),
        act_excedente: parseFloat(document.getElementById('act_excedente').value || 0),
        act_pred: parseInt(document.getElementById('act_pred').value || 0, 10),
        act_ac: parseInt(document.getElementById('act_ac').value || 0, 10),
        act_valores_cobrados: parseFloat(document.getElementById('act_valores_cobrados').value || 0),
        act_detalle: document.getElementById('act_detalle').value.trim()
    };

    const isEdit = Boolean(act_id);
    const url = isEdit ? `${BASE_URL}/api/editar-actividad` : `${BASE_URL}/api/guardar-actividad`;
    const method = isEdit ? 'PUT' : 'POST';

    try {
        const res = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();

        if (data.status === 'success') {
            alert(isEdit ? '✅ Actividad actualizada correctamente.' : '✅ Actividad registrada con éxito.');
            cerrarModal();
            cargarActividades(); // Recargar tabla y métricas superiores
        } else {
            alert(`⚠️ Error: ${data.message || 'No se pudo guardar la actividad.'}`);
        }
    } catch (err) {
        console.error('Error al guardar actividad:', err);
        alert('❌ Error de conexión al intentar guardar la actividad.');
    }
}

function abrirModal() {
    const modal = document.getElementById('modal_actividad');
    if (modal) modal.classList.add('active');
}

function cerrarModal() {
    const modal = document.getElementById('modal_actividad');
    if (modal) modal.classList.remove('active');
}

// Función para Generar un Reporte PDF Elegante con los Filtros Visibles
// Función para Generar el Reporte PDF capturando dinámicamente la tabla visible
function generarReportePDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert("⚠️ La librería jsPDF aún se está cargando. Por favor, reintenta en un momento.");
        return;
    }

    const lista = Array.isArray(window.actividadesCargadas) ? window.actividadesCargadas : [];
    if (lista.length === 0) {
        alert("⚠️ No hay actividades para exportar con los filtros actuales.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const totalPagesExp = '{total_pages_count_string}';

    // 1. Obtener datos de sesión y filtros (IDs directos)
    let userSession = {};
    try {
        userSession = JSON.parse(localStorage.getItem('usuario_sesion') || '{}');
    } catch (e) {}

    const usuarioNombre =
        userSession.nombre ||
        userSession.user_nombre ||
        userSession.usuario ||
        localStorage.getItem('user_nombre') ||
        'Técnico';

    const fechaDesde = document.getElementById('fecha_desde')?.value || '---';
    const fechaHasta = document.getElementById('fecha_hasta')?.value || '---';

    const filtroCuadrillaEl = document.getElementById('filtro_cuadrilla');
    const cuadVal = (filtroCuadrillaEl ? filtroCuadrillaEl.value : '').trim();
    const esTodasCuadrillas = !cuadVal || cuadVal.toUpperCase() === 'TODAS';
    const cuadrillaTexto = esTodasCuadrillas
        ? 'TODAS'
        : (filtroCuadrillaEl.options[filtroCuadrillaEl.selectedIndex]?.textContent.trim() || `Cuadrilla ${cuadVal}`);

    // Mapa id -> nombre armado desde el select ya cargado
    const mapaCuadrillas = {};
    if (filtroCuadrillaEl) {
        Array.from(filtroCuadrillaEl.options).forEach(opt => {
            if (opt.value && opt.value.toUpperCase() !== 'TODAS') {
                mapaCuadrillas[String(opt.value)] = opt.textContent.trim();
            }
        });
    }

    const resolverCuadrilla = (item) => {
        if (item.cuad_nombre && String(item.cuad_nombre).trim() !== '') return String(item.cuad_nombre).trim();
        if (item.cuadrilla_nombre && String(item.cuadrilla_nombre).trim() !== '') return String(item.cuadrilla_nombre).trim();
        if (item.cuadrilla && String(item.cuadrilla).trim() !== '') return String(item.cuadrilla).trim();
        const key = item.cuad_id !== null && item.cuad_id !== undefined ? String(item.cuad_id) : '';
        return mapaCuadrillas[key] || 'SIN ASIGNAR';
    };

    // Etiquetas de otros filtros activos (solo si aplican)
    const tipoFiltro = (document.getElementById('filter_tipo')?.value || '').trim();
    const clienteFiltro = (document.getElementById('filter_cliente')?.value || '').trim();
    const cobradasFiltro = (document.getElementById('filter_cobradas')?.value || '').trim().toLowerCase();
    const filtrosExtra = [];
    if (tipoFiltro && tipoFiltro.toUpperCase() !== 'TODOS') filtrosExtra.push(`Tipo: ${tipoFiltro}`);
    if (clienteFiltro) filtrosExtra.push(`Cliente: "${clienteFiltro}"`);
    if (cobradasFiltro === 'si') filtrosExtra.push('Solo cobradas');
    if (cobradasFiltro === 'no') filtrosExtra.push('Solo no cobradas');

    // Helper para evitar decimales flotantes en metros (ej. 74.000000001 -> 74)
    const fmtNum = (n) => Number(Number(n || 0).toFixed(2));

    // 2. Construir filas y calcular KPIs reales desde window.actividadesCargadas
    let totalActividades = 0;
    let sumaFibra = 0;
    let sumaExcedenteMetros = 0;
    let sumaExcedenteValor = 0;
    let sumaPuntosRed = 0;
    let sumaEquiposAC = 0;
    let sumaMontoTotal = 0;
    let sumaValoresCobrados = 0;

    const tableBody = lista.map(item => {
        const fecha = typeof formatFecha === 'function'
            ? formatFecha(item.act_fecha)
            : (item.act_fecha ? String(item.act_fecha).split('T')[0] : '');

        const cantAct = parseFloat(item.act_cantidad) || 1;
        const fibra = parseFloat(item.act_fibra) || 0;
        const excM = parseFloat(item.act_excedente) || 0;
        const excVal = parseFloat(item.act_excedente_valor) || 0;
        const ptRed = parseFloat(item.act_pred ?? item.act_pt_red) || 0;
        const ac = parseFloat(item.act_ac) || 0;

        const tieneTotal = item.act_total !== null && item.act_total !== undefined && item.act_total !== '';
        const total = tieneTotal ? (parseFloat(item.act_total) || 0) : (parseFloat(item.act_valor) || 0);
        const cobrado = parseFloat(item.act_valores_cobrados) || 0;

        // Acumular sumatorias
        totalActividades += cantAct;
        sumaFibra += fibra;
        sumaExcedenteMetros += excM;
        sumaExcedenteValor += excVal;
        sumaPuntosRed += ptRed;
        sumaEquiposAC += ac;
        sumaMontoTotal += total;
        sumaValoresCobrados += cobrado;

        return [
            fecha,
            ...(esTodasCuadrillas ? [resolverCuadrilla(item)] : []),
            item.act_cliente || 'N/A',
            item.act_tipo || 'GENERAL',
            item.act_forma || 'NORMAL',
            `${fmtNum(fibra)} m`,
            {
                content: `${fmtNum(excM)} m ($${excVal.toFixed(2)})`,
                styles: excVal > 0 ? { textColor: [30, 64, 175], fontStyle: 'bold' } : { textColor: [100, 116, 139] }
            },
            String(ptRed),
            String(ac),
            `$${total.toFixed(2)}`,
            {
                content: `$${cobrado.toFixed(2)}`,
                styles: cobrado > 0 ? { textColor: [21, 128, 61], fontStyle: 'bold' } : { textColor: [100, 116, 139] }
            }
        ];
    });

    // 3. ENCABEZADO CORPORATIVO (Banner + línea de acento azul)
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 297, 22, 'F');
    doc.setFillColor(37, 99, 235); // #2563eb (azul del sistema)
    doc.rect(0, 22, 297, 1.5, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('REPORTE DE ACTIVIDADES', 14, 12.5);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('SISTEMA DE GESTIÓN TÉCNICA - FMAX', 283, 12.5, { align: 'right' });

    // Metadatos: 3 líneas apiladas a la izquierda + Fecha de Emisión a la derecha
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const fechaImpresion = new Date().toLocaleString('es-EC');

    // Línea 1
    doc.text(`Generado por: ${usuarioNombre}`, 14, 29.5);
    doc.text(`Fecha de Emisión: ${fechaImpresion}`, 283, 29.5, { align: 'right' });

    // Línea 2 (debajo de Generado por)
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(esTodasCuadrillas ? 51 : 30, esTodasCuadrillas ? 65 : 64, esTodasCuadrillas ? 85 : 175);
    doc.text(`Cuadrilla: ${cuadrillaTexto}`, 14, 34.5);

    // Línea 3 (debajo de Cuadrilla)
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(`Período: ${fechaDesde} al ${fechaHasta}`, 14, 39.5);

    // Posición dinámica de las tarjetas KPI (sin solaparse con las 3 líneas)
    let kpiY = 44;
    if (filtrosExtra.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(`Filtros aplicados: ${filtrosExtra.join('  |  ')}`, 14, 44.5);
        kpiY = 48.5;
    }

    // 4. TARJETAS DE RESUMEN DISTRIBUIDAS AL 100% DEL ANCHO (269 mm)
    const boxX = 14;
    const boxW = 269;
    const boxH = 16;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(boxX, kpiY, boxW, boxH, 2, 2, 'FD');

    const kpis = [
        { label: 'TOTAL ACTIVIDADES', val: String(totalActividades), color: [15, 23, 42] },
        { label: 'MONTO TOTAL', val: `$${sumaMontoTotal.toFixed(2)}`, color: [37, 99, 235] },
        {
            label: 'EXCEDENTE FIBRA',
            val: `${fmtNum(sumaExcedenteMetros)} m ($${sumaExcedenteValor.toFixed(2)})`,
            color: sumaExcedenteValor > 0 ? [30, 64, 175] : [15, 23, 42]
        },
        { label: 'PUNTOS DE RED', val: String(sumaPuntosRed), color: [15, 23, 42] },
        { label: 'EQUIPOS AC', val: String(sumaEquiposAC), color: [15, 23, 42] },
        { label: 'VALORES COBRADOS', val: `$${sumaValoresCobrados.toFixed(2)}`, color: [21, 128, 61] }
    ];

    const colW = boxW / kpis.length;
    kpis.forEach((kpi, idx) => {
        if (idx > 0) {
            const sepX = boxX + idx * colW;
            doc.setDrawColor(226, 232, 240);
            doc.line(sepX, kpiY + 3, sepX, kpiY + boxH - 3);
        }

        const centerX = boxX + (idx * colW) + (colW / 2);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(100, 116, 139);
        doc.text(kpi.label, centerX, kpiY + 5.5, { align: 'center' });

        doc.setFontSize(10);
        doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
        doc.text(kpi.val, centerX, kpiY + 12, { align: 'center' });
    });

    // 5. CONFIGURACIÓN DINÁMICA DE COLUMNAS (Suma exacta: 269 mm)
    const encabezados = esTodasCuadrillas
        ? [['FECHA', 'CUADRILLA', 'CLIENTE', 'TIPO', 'FORMA', 'FIBRA', 'EXCEDENTE', 'PT. RED', 'AC', 'TOTAL', 'V. COBRADOS']]
        : [['FECHA', 'CLIENTE', 'TIPO', 'FORMA', 'FIBRA', 'EXCEDENTE', 'PT. RED', 'AC', 'TOTAL', 'V. COBRADOS']];

    const columnStyles = esTodasCuadrillas
        ? {
            0: { cellWidth: 20, halign: 'center' },
            1: { cellWidth: 34, halign: 'left' },
            2: { cellWidth: 56, halign: 'left' },
            3: { cellWidth: 23, halign: 'center' },
            4: { cellWidth: 22, halign: 'center' },
            5: { cellWidth: 15, halign: 'center' },
            6: { cellWidth: 26, halign: 'center' },
            7: { cellWidth: 15, halign: 'center' },
            8: { cellWidth: 12, halign: 'center' },
            9: { cellWidth: 21, halign: 'right', fontStyle: 'bold' },
            10: { cellWidth: 25, halign: 'right' }
        }
        : {
            0: { cellWidth: 21, halign: 'center' },
            1: { cellWidth: 71, halign: 'left' },
            2: { cellWidth: 26, halign: 'center' },
            3: { cellWidth: 30, halign: 'center' },
            4: { cellWidth: 17, halign: 'center' },
            5: { cellWidth: 27, halign: 'center' },
            6: { cellWidth: 16, halign: 'center' },
            7: { cellWidth: 13, halign: 'center' },
            8: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
            9: { cellWidth: 26, halign: 'right' }
        };

    const tableFoot = [[
        { content: 'TOTALES', colSpan: esTodasCuadrillas ? 5 : 4, styles: { halign: 'right' } },
        `${fmtNum(sumaFibra)} m`,
        `${fmtNum(sumaExcedenteMetros)} m ($${sumaExcedenteValor.toFixed(2)})`,
        String(sumaPuntosRed),
        String(sumaEquiposAC),
        `$${sumaMontoTotal.toFixed(2)}`,
        `$${sumaValoresCobrados.toFixed(2)}`
    ]];

    // 6. RENDERIZAR TABLA CON JSPDF-AUTOTABLE
    doc.autoTable({
        startY: kpiY + boxH + 4,
        tableWidth: 269,
        head: encabezados,
        body: tableBody,
        foot: tableFoot,
        showFoot: 'lastPage',
        theme: 'grid',
        styles: {
            font: 'helvetica',
            fontSize: 7.5,
            cellPadding: 2.2,
            textColor: [30, 41, 59],
            lineColor: [226, 232, 240],
            lineWidth: 0.2,
            valign: 'middle'
        },
        headStyles: {
            fillColor: [15, 23, 42],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 7.2
        },
        footStyles: {
            fillColor: [241, 245, 249],
            textColor: [15, 23, 42],
            fontStyle: 'bold',
            fontSize: 7.5
        },
        columnStyles,
        alternateRowStyles: {
            fillColor: [248, 250, 252]
        },
        margin: { top: 14, left: 14, right: 14, bottom: 16 },
        // Alinear encabezados y totales con la alineación de su columna
        didParseCell: function (data) {
            if (data.section === 'head') {
                const colStyle = columnStyles[data.column.index];
                if (colStyle && colStyle.halign) data.cell.styles.halign = colStyle.halign;
            }
            if (data.section === 'foot' && data.column.index >= (esTodasCuadrillas ? 5 : 4)) {
                const colStyle = columnStyles[data.column.index];
                if (colStyle && colStyle.halign) data.cell.styles.halign = colStyle.halign;
            }
        },
        didDrawPage: function (data) {
            const pageNum = data.pageNumber || doc.internal.getNumberOfPages();
            doc.setDrawColor(226, 232, 240);
            doc.setLineWidth(0.2);
            doc.line(14, 197, 283, 197);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(148, 163, 184);
            doc.text(`Documento generado automáticamente | Cuadrilla: ${cuadrillaTexto}`, 14, 202);
            doc.text(`Página ${pageNum} de ${totalPagesExp}`, 283, 202, { align: 'right' });
        }
    });

    if (typeof doc.putTotalPages === 'function') {
        doc.putTotalPages(totalPagesExp);
    }

    // 7. DESCARGAR ARCHIVO CON NOMBRE DE CUADRILLA Y FECHAS
    const slugCuadrilla = cuadrillaTexto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'TODAS';

    doc.save(`Reporte_Actividades_${slugCuadrilla}_${fechaDesde}_al_${fechaHasta}.pdf`);
}

// Vincular al botón de Reporte PDF
document.addEventListener('DOMContentLoaded', () => {
    const btnExportPDF = document.getElementById('btnExportPDF');
    if (btnExportPDF) {
        btnExportPDF.addEventListener('click', generarReportePDF);
    }
});


// Función para Generar el Reporte Excel Dividido en Secciones (Instalaciones y Traslados)
// Función para Generar el Reporte Excel solo con Valores Cobrados (> 0)
async function generarReporteExcel() {
    if (!window.ExcelJS) {
        alert("⚠️ La librería ExcelJS aún se está cargando. Por favor, reintenta en un momento.");
        return;
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('REPORTES');

    // 1. Configuración de ancho de columnas
    worksheet.columns = [
        { key: 'index', width: 8 },      // Columna A (#)
        { key: 'fecha', width: 22 },     // Columna B (FECHA)
        { key: 'cliente', width: 45 },   // Columna C (CLIENTE)
        { key: 'detalle', width: 35 },   // Columna D (DETALLE DE LO COBRADO)
        { key: 'valor', width: 18 }      // Columna E (VALOR COBRADO)
    ];

    // Estilos de bordes y paletas de colores
    const borderStyle = {
        top: { style: 'thin', color: { argb: 'FF000000' } },
        left: { style: 'thin', color: { argb: 'FF000000' } },
        bottom: { style: 'thin', color: { argb: 'FF000000' } },
        right: { style: 'thin', color: { argb: 'FF000000' } }
    };

    // Azul pastel para Instalaciones (#DCE6F1)
    const fillAzul = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFDCE6F1' }
    };

    // Verde pastel para Traslados (#E2EFDA)
    const fillVerde = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2EFDA' }
    };

    // 2. CLASIFICAR LAS FILAS VISIBLES DE LA TABLA
    const instalaciones = [];
    const traslados = [];
    const otrasActividades = [];

    const filasTabla = document.querySelectorAll('tbody tr');

    filasTabla.forEach(row => {
        if (row.style.display === 'none' || row.cells.length < 5) return;

        const cols = Array.from(row.cells).map(cell => cell.textContent.trim().replace(/\s+/g, ' '));

        // Extraer valor cobrado
        const rawValor = row.getAttribute('data-cobrado') || row.dataset.cobrado || cols[9] || '0';
        const valorCobrado = parseFloat(String(rawValor).replace(/[^0-9.-]+/g, "")) || 0;

        // 🎯 FILTRO CLAVE: Omitir registros si no tienen valor cobrado (> 0)
        if (valorCobrado <= 0) return;

        const fecha = cols[0] || '';
        const cliente = cols[1] || '';
        let tipo = (row.getAttribute('data-tipo') || cols[2] || '').toUpperCase();

        let detalleTexto = row.getAttribute('data-detalle') || row.dataset.detalle || '---';
        if (!detalleTexto || detalleTexto === 'undefined' || detalleTexto === 'null') {
            detalleTexto = '---';
        }

        const itemData = { fecha, cliente, detalle: detalleTexto, valor: valorCobrado };

        if (tipo.includes('INSTALAC')) {
            instalaciones.push(itemData);
        } else if (tipo.includes('TRASLAD')) {
            traslados.push(itemData);
        } else {
            otrasActividades.push(itemData);
        }
    });

    // Validar si hay al menos un registro con cobro para exportar
    if (instalaciones.length === 0 && traslados.length === 0 && otrasActividades.length === 0) {
        alert("⚠️ No hay registros con valores cobrados (> $0.00) para exportar.");
        return;
    }

    // 3. FUNCIÓN AUXILIAR PARA DIBUJAR CADA SECCIÓN
    function construirSeccion(titulo, headerFechaLabel, totalLabel, listaDatos, fillEstilo) {
        // Añadir espacio si ya existe una tabla previa
        if (worksheet.lastRow && worksheet.lastRow.number > 0) {
            worksheet.addRow([]);
            worksheet.addRow([]);
        }

        const startRowIndex = worksheet.lastRow ? worksheet.lastRow.number + 1 : 1;

        // Banner Superior
        worksheet.mergeCells(`A${startRowIndex}:E${startRowIndex}`);
        const titleCell = worksheet.getCell(`A${startRowIndex}`);
        titleCell.value = titulo;
        titleCell.font = { name: 'Calibri', size: 11, bold: true };
        titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        titleCell.fill = fillEstilo;

        ['A', 'B', 'C', 'D', 'E'].forEach(col => {
            worksheet.getCell(`${col}${startRowIndex}`).border = borderStyle;
        });

        // Encabezados
        const headers = ['#', headerFechaLabel, 'CLIENTE', 'DETALLE DE LO COBRADO', 'VALOR\nCOBRADO'];
        const headerRow = worksheet.addRow(headers);
        headerRow.height = 28;

        headerRow.eachCell((cell) => {
            cell.font = { name: 'Calibri', size: 10, bold: true };
            cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            cell.border = borderStyle;
        });

        // Filas de Datos con Cobro
        let sumaSeccion = 0;

        listaDatos.forEach((item, idx) => {
            sumaSeccion += item.valor;

            const dataRow = worksheet.addRow([
                idx + 1,
                item.fecha,
                item.cliente,
                item.detalle,
                item.valor
            ]);

            dataRow.height = 22;

            dataRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' }; // #
            dataRow.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' }; // Fecha
            dataRow.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' }; // Cliente
            dataRow.getCell(4).alignment = { horizontal: 'center', vertical: 'middle' }; // Detalle

            const cellValor = dataRow.getCell(5);
            cellValor.alignment = { horizontal: 'right', vertical: 'middle' };
            cellValor.numFmt = '"$"#,##0.00;("$"#,##0.00);"-"';

            dataRow.eachCell({ includeEmpty: true }, (cell) => {
                cell.font = { name: 'Calibri', size: 10 };
                cell.border = borderStyle;
            });
        });

        // Fila Final de Suma Total
        const totalRowIndex = worksheet.lastRow.number + 1;

        worksheet.mergeCells(`A${totalRowIndex}:D${totalRowIndex}`);
        const labelTotalCell = worksheet.getCell(`A${totalRowIndex}`);
        labelTotalCell.value = totalLabel;
        labelTotalCell.font = { name: 'Calibri', size: 10, bold: true };
        labelTotalCell.alignment = { horizontal: 'center', vertical: 'middle' };
        labelTotalCell.fill = fillEstilo;

        ['A', 'B', 'C', 'D'].forEach(col => {
            worksheet.getCell(`${col}${totalRowIndex}`).border = borderStyle;
            worksheet.getCell(`${col}${totalRowIndex}`).fill = fillEstilo;
        });

        const valueTotalCell = worksheet.getCell(`E${totalRowIndex}`);
        valueTotalCell.value = sumaSeccion;
        valueTotalCell.font = { name: 'Calibri', size: 10, bold: true };
        valueTotalCell.alignment = { horizontal: 'right', vertical: 'middle' };
        valueTotalCell.numFmt = '"$"#,##0.00;("$"#,##0.00);"-"';
        valueTotalCell.fill = fillEstilo;
        valueTotalCell.border = borderStyle;

        worksheet.getRow(totalRowIndex).height = 24;
    }

    // 4. GENERAR SOLO LAS SECCIONES QUE TENGAN REGISTROS COBRADOS
    if (instalaciones.length > 0) {
        construirSeccion(
            'INSTALACIONES',
            'FECHA DE\nINSTALACIÓN',
            'TOTAL DE INSTALACIÓN',
            instalaciones,
            fillAzul
        );
    }

    if (traslados.length > 0) {
        construirSeccion(
            'TRASLADOS',
            'FECHA DE\nTRASLADOS',
            'TOTAL DE TRASLADOS',
            traslados,
            fillVerde
        );
    }

    if (otrasActividades.length > 0) {
        construirSeccion(
            'OTRAS ACTIVIDADES',
            'FECHA DE\nACTIVIDAD',
            'TOTAL DE OTRAS ACTIVIDADES',
            otrasActividades,
            fillAzul
        );
    }

    // 5. DESCARGAR EL ARCHIVO EXCEL
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `Reporte_Valores_Cobrados_${new Date().toISOString().split('T')[0]}.xlsx`);
}

// Vincular al botón de Reporte Excel
document.addEventListener('DOMContentLoaded', () => {
    const btnExportExcel = document.getElementById('btnExportExcel');
    if (btnExportExcel) {
        btnExportExcel.addEventListener('click', generarReporteExcel);
    }
});