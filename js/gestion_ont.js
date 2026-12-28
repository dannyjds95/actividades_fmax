// Regla compartida para el nombre de red Wi-Fi: letras, números, guión bajo (_) y espacios
const REGEX_WIFI_NOMBRE = /^[a-zA-Z0-9_\s]+$/;

// Función para verificar conectividad local y redirigir a ONT o IPlanet
async function abrirOnt(url, boton) {
    if (!boton) return;

    if (!navigator.onLine) {
        alert("No está conectado a la red");
        return;
    }

    const textoOriginal = boton.dataset.textoOriginal || boton.innerText;
    boton.dataset.textoOriginal = textoOriginal;
    boton.innerText = "Verificando...";
    boton.disabled = true;

    const probarConexion = new Promise((resolve, reject) => {
        const img = new Image();
        let finalizado = false;

        const finalizar = (ok) => {
            if (finalizado) return;
            finalizado = true;
            clearTimeout(timer);
            img.onload = null;
            img.onerror = null;
            if (!ok) img.removeAttribute('src');
            if (ok) resolve();
            else reject("timeout");
        };

        const timer = setTimeout(() => {
            finalizar(false);
        }, 2000);

        img.onload = () => finalizar(true);
        img.onerror = () => finalizar(true);

        let urlBase;
        try {
            urlBase = new URL(url).origin;
        } catch (e) {
            urlBase = url.replace(/\/$/, '');
        }
        img.src = `${urlBase}/favicon.ico?_=${Date.now()}`;
    });

    try {
        await probarConexion;
        window.location.href = url;
    } catch (error) {
        alert("No está conectado a la red");
    } finally {
        boton.innerText = textoOriginal;
        boton.disabled = false;
    }
}

// Helper de copia con respaldo para navegadores móviles o contextos sin HTTPS
async function copiarTextoPortapapeles(texto) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(texto);
            return true;
        } catch (err) {
            // Cae al respaldo si el navegador revocó el foco tras el delay
        }
    }

    const temp = document.createElement('textarea');
    temp.value = texto;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.top = '-9999px';
    temp.style.left = '-9999px';
    document.body.appendChild(temp);
    temp.select();
    temp.setSelectionRange(0, temp.value.length);

    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch (err) {
        ok = false;
    }
    document.body.removeChild(temp);
    return ok;
}

// Función para copiar elementos secuencialmente al portapapeles
async function copiarSecuencial(arrayIds, boton) {
    if (!boton) return;

    const valores = arrayIds
        .map(id => document.getElementById(id)?.value.trim() || '')
        .filter(val => val !== '');

    if (valores.length === 0) return;

    const textoOriginal = boton.dataset.textoOriginal || boton.innerText;
    boton.dataset.textoOriginal = textoOriginal;
    boton.disabled = true;

    try {
        let todosOk = true;
        for (let i = 0; i < valores.length; i++) {
            const ok = await copiarTextoPortapapeles(valores[i]);
            if (!ok) todosOk = false;
            if (i < valores.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 400));
            }
        }

        if (todosOk) {
            boton.innerText = "¡Copiados!";
            boton.classList.add("copied");
            if (boton._resetTimer) clearTimeout(boton._resetTimer);
            boton._resetTimer = setTimeout(() => {
                boton.innerText = textoOriginal;
                boton.classList.remove("copied");
                boton._resetTimer = null;
            }, 1500);
        } else {
            alert("No se pudieron copiar los datos automáticamente. Cópialos manualmente.");
        }
    } finally {
        boton.disabled = false;
    }
}

async function copiarWifi(boton) {
    const nombre = (document.getElementById('wifi-name')?.value || '').trim();
    const pass = (document.getElementById('wifi-pass')?.value || '').trim();

    if (!nombre || !pass) {
        alert("Por favor, llena ambos campos (Nombre de red y Contraseña).");
        return;
    }

    if (!REGEX_WIFI_NOMBRE.test(nombre)) {
        alert("El nombre de red solo debe contener letras, números, guiones bajos (_) y espacios.");
        return;
    }

    if (pass.length < 8) {
        alert("La contraseña debe tener al menos 8 caracteres.");
        return;
    }

    await copiarSecuencial(['wifi-pass', 'wifi-name'], boton);
}

function validarInputsWifi() {
    const inputNombre = document.getElementById('wifi-name');
    const inputPass = document.getElementById('wifi-pass');
    if (!inputNombre || !inputPass) return;

    const nombreVal = inputNombre.value.trim();
    const passVal = inputPass.value.trim();

    const nombreOk = nombreVal !== '' && REGEX_WIFI_NOMBRE.test(nombreVal);
    inputNombre.classList.toggle('valid', nombreOk);
    inputNombre.classList.toggle('invalid', !nombreOk);

    const passOk = passVal.length >= 8;
    inputPass.classList.toggle('valid', passOk);
    inputPass.classList.toggle('invalid', !passOk);
}

// Inicia los campos Wi-Fi en rojo por defecto
document.addEventListener('DOMContentLoaded', validarInputsWifi);