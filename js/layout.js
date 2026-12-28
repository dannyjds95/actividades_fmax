document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn = document.getElementById('toggleSidebar');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebarOverlay');

    if (!sidebar) return;

    const cerrarMenu = () => {
        sidebar.classList.remove('active');
        if (overlay) overlay.classList.remove('active');
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    };

    // Asegurar que el menú arranque siempre cerrado (y limpiar clase antigua si quedara)
    sidebar.classList.remove('collapsed');
    cerrarMenu();

    // Abrir / cerrar menú lateral en cualquier tamaño de pantalla (PC y móvil)
    if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const abierto = sidebar.classList.toggle('active');
            if (overlay) overlay.classList.toggle('active', abierto);
            toggleBtn.setAttribute('aria-expanded', String(abierto));
        });
    }

    // Cerrar al hacer clic en el fondo oscuro
    if (overlay) {
        overlay.addEventListener('click', cerrarMenu);
    }

    // Cerrar al hacer clic en un enlace del menú
    sidebar.querySelectorAll('.nav-item').forEach(link => {
        link.addEventListener('click', cerrarMenu);
    });

    // Cerrar con la tecla Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sidebar.classList.contains('active')) {
            cerrarMenu();
        }
    });
});