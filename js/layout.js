document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn =
        document.getElementById('toggleSidebar') ||
        document.querySelector('.toggle-sidebar-btn');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebarOverlay');

    if (!sidebar) return;

    const actualizarTooltips = (abierto) => {
        sidebar.querySelectorAll('.nav-item, .btn-logout-sidebar').forEach(item => {
            const label = item.querySelector('.nav-label');
            if (!label) return;

            const texto = label.textContent.trim();
            if (!texto) return;

            if (abierto) {
                if (item.dataset.autoTitle === 'true') {
                    item.removeAttribute('title');
                }
            } else if (!item.getAttribute('title') || item.dataset.autoTitle === 'true') {
                item.setAttribute('title', texto);
                item.dataset.autoTitle = 'true';
            }

            if (!item.getAttribute('aria-label')) {
                item.setAttribute('aria-label', texto);
            }
        });
    };

    const setMenuAbierto = (abierto) => {
        sidebar.classList.toggle('active', abierto);
        if (overlay) overlay.classList.toggle('active', abierto);
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(abierto));
        actualizarTooltips(abierto);
    };

    const cerrarMenu = () => setMenuAbierto(false);

    // Arrancar siempre cerrado (solo iconos) y limpiar la clase antigua si quedara
    sidebar.classList.remove('collapsed');
    cerrarMenu();

    // Abrir / cerrar menú lateral en cualquier tamaño de pantalla (PC y móvil)
    if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            setMenuAbierto(!sidebar.classList.contains('active'));
        });
    }

    // Cerrar al hacer clic en el fondo oscuro
    if (overlay) {
        overlay.addEventListener('click', cerrarMenu);
    }

    // Respaldo: cerrar al hacer clic fuera si alguna vista no incluye #sidebarOverlay
    document.addEventListener('click', (e) => {
        if (
            sidebar.classList.contains('active') &&
            !sidebar.contains(e.target) &&
            (!toggleBtn || !toggleBtn.contains(e.target))
        ) {
            cerrarMenu();
        }
    });

    // Cerrar al hacer clic en un enlace del menú
    sidebar.querySelectorAll('.nav-item').forEach(link => {
        link.addEventListener('click', cerrarMenu);
    });

    // Cerrar con la tecla Escape y devolver el foco al botón
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sidebar.classList.contains('active')) {
            cerrarMenu();
            if (toggleBtn) toggleBtn.focus();
        }
    });
});