// Busca por ID el elemento que se va a leer o actualizar.
function elemento(id) {
    return document.getElementById(id);
}

// Escribe en un indicador cuando este existe en la página.
function mostrarIndicador(id, valor) {
    const indicador = elemento(id);
    if (indicador) indicador.innerText = valor;
}

// Envía los datos de un formulario en formato JSON.
function enviarJson(url, metodo, datos) {
    return pedirApi(url, {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
    });
}

// La cookie de sesión viaja automáticamente al mismo servidor.
async function pedirApi(url, opciones = {}) {
    // Añade la cabecera de la aplicación y avisa cuando cambian los datos.
    opciones.headers = { ...opciones.headers, "X-Minimarket": "1" };
    const respuesta = await fetch(url, opciones);
    if (respuesta.status === 401 && url !== "/api/login") {
        window.location.replace("login.html");
    }
    if (respuesta.ok && opciones.method && opciones.method !== "GET") {
        document.dispatchEvent(new Event("datos-actualizados"));
    }
    return respuesta;
}

// Una lectura anterior a una venta o edición nunca sustituye a la más reciente.
let ultimaConsultaCatalogo = 0;
async function consultarCatalogo() {
    const consulta = ++ultimaConsultaCatalogo;
    const respuesta = await pedirApi("/api/productos", { cache: "no-store" });
    if (!respuesta.ok) throw new Error("No se pudo consultar el catálogo.");
    const productos = await respuesta.json();
    return consulta === ultimaConsultaCatalogo ? productos : null;
}

async function leerPerfil() {
    // Consulta el usuario de la sesión actual.
    const respuesta = await pedirApi("/api/sesion");
    if (!respuesta.ok) return null;
    return respuesta.json();
}

async function salir() {
    // Cierra la sesión en el servidor y vuelve al login.
    try {
        const respuesta = await pedirApi("/api/logout", { method: "POST" });
        if (!respuesta.ok) throw new Error();
        window.location.replace("login.html");
    } catch {
        alert("No se pudo cerrar la sesión. Vuelve a intentar.");
    }
}

function escaparTexto(valor) {
    // Protege el texto que se inserta en fragmentos HTML.
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[caracter]);
}

function filtrarPin(campo) {
    // Conserva hasta cuatro dígitos en el campo.
    campo.value = campo.value.replace(/\D/g, "").slice(0, 4);
}

function esAdministrativo(rol) { return rol === "DUENO" || rol === "ADMIN"; }

function nombreRol(rol) {
    // Traduce el rol a la etiqueta que se muestra en pantalla.
    return { DUENO: "Dueño", ADMIN: "Administrador", CAJERO: "Cajero" }[rol] || rol;
}

let perfilActual = null;

function abrirConfiguracion(e) {
    // Muestra el perfil y prepara el formulario de cambio de PIN.
    e?.preventDefault();
    cerrarMenuUsuario();
    if (!perfilActual) return;
    const dialogo = document.getElementById("configuracion-usuario");
    dialogo.querySelector("form").reset();
    dialogo.querySelector("[role=status]").textContent = "";
    dialogo.querySelector(".perfil-config-nombre").textContent = perfilActual.nombre;
    dialogo.querySelector(".perfil-config-avatar").textContent = perfilActual.nombre[0].toUpperCase();
    dialogo.querySelector(".perfil-config-rol").textContent = nombreRol(perfilActual.rol);
    dialogo.showModal();
}

async function guardarPinPersonal(e) {
    // Comprueba la confirmación y envía el nuevo PIN.
    e.preventDefault();
    const formulario = e.currentTarget;
    const estado = formulario.querySelector("[role=status]");
    const boton = formulario.querySelector('[type="submit"]');
    const pinActual = formulario.elements.pinActual.value;
    const nuevoPin = formulario.elements.nuevoPin.value;
    if (nuevoPin !== formulario.elements.confirmarPin.value) {
        estado.textContent = "Los PIN nuevos deben coincidir.";
        formulario.elements.confirmarPin.focus();
        return;
    }
    boton.disabled = true;
    try {
        const respuesta = await enviarJson("/api/perfil/pin", "PUT", { pinActual, nuevoPin });
        if (respuesta.ok) {
            formulario.reset();
            estado.textContent = "Tu PIN se actualizó correctamente.";
        } else {
            const datos = await respuesta.json();
            estado.textContent = datos.error || "No se pudo actualizar tu PIN.";
        }
    } catch {
        estado.textContent = "No hay conexión. Vuelve a intentar.";
    } finally {
        boton.disabled = false;
    }
}

function cerrarMenuUsuario() {
    // Oculta el menú y actualiza el estado del botón.
    document.getElementById("dropdown-perfil")?.classList.remove("abierto");
    document.querySelector(".usuario-perfil-tarjeta")?.setAttribute("aria-expanded", "false");
}

function conmutarMenuUsuario() {
    // Alterna el menú de perfil al pulsar el botón.
    const abierto = document.getElementById("dropdown-perfil").classList.toggle("abierto");
    document.querySelector(".usuario-perfil-tarjeta").setAttribute("aria-expanded", String(abierto));
}

document.addEventListener("click", evento => {
    if (!evento.target.closest(".bloque-perfil-contenedor")) cerrarMenuUsuario();
});
document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && document.getElementById("dropdown-perfil")?.classList.contains("abierto")) {
        cerrarMenuUsuario();
        document.querySelector(".usuario-perfil-tarjeta").focus();
    }
});

function cerrarSesion(e) {
    // Cancela el enlace y cierra la sesión en el servidor.
    e.preventDefault();
    salir();
}
