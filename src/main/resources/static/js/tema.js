const raizTema = document.documentElement;
const claveTema = "minimarket_tema";
const movimientoReducido = matchMedia("(prefers-reduced-motion: reduce)");
let transicionTema;

try {
    raizTema.dataset.theme = localStorage.getItem(claveTema)
        || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
} catch {
    raizTema.dataset.theme = "light";
}

function actualizarBotonTema() {
    // Actualiza el texto y las etiquetas del botón de tema.
    const oscuro = raizTema.dataset.theme === "dark";
    const etiqueta = oscuro ? "Activar modo claro" : "Activar modo oscuro";
    document.querySelectorAll(".boton-tema").forEach(boton => {
        boton.title = etiqueta;
        boton.setAttribute("aria-label", etiqueta);
    });
    const texto = document.getElementById("tema-actual");
    if (texto) texto.textContent = oscuro ? "Modo oscuro" : "Modo claro";
}

async function cambiarTema(boton) {
    // Alterna el color y usa la animación si está disponible.
    if (transicionTema) return;
    const destino = raizTema.dataset.theme === "dark" ? "light" : "dark";
    function aplicarTema() {
        // Guarda el tema elegido y avisa al resto de la interfaz.
        raizTema.dataset.theme = destino;
        try { localStorage.setItem(claveTema, destino); } catch {}
        actualizarBotonTema();
        document.dispatchEvent(new Event("tema-cambiado"));
    }

    if (!document.startViewTransition || movimientoReducido.matches || boton.closest("dialog[open]")) {
        aplicarTema();
        return;
    }

    const rect = boton.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    raizTema.style.setProperty('--tema-x', x + 'px');
    raizTema.style.setProperty('--tema-y', y + 'px');
    raizTema.style.setProperty('--tema-radio', radio + 'px');
    raizTema.classList.add("tema-en-transicion");
    transicionTema = document.startViewTransition(aplicarTema);
    try {
        // La clase permanece hasta que el navegador retire ambas capturas.
        await transicionTema.finished;
    } catch {
        aplicarTema();
    } finally {
        raizTema.classList.remove("tema-en-transicion");
        transicionTema = null;
    }
}

document.addEventListener("DOMContentLoaded", actualizarBotonTema);
window.addEventListener("storage", evento => {
    if (evento.key === claveTema && ["light", "dark"].includes(evento.newValue)) {
        raizTema.dataset.theme = evento.newValue;
        actualizarBotonTema();
        document.dispatchEvent(new Event("tema-cambiado"));
    }
});
