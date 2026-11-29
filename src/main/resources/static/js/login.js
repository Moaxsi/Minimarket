// Login y teclado de PIN
let usuariosAcceso = [];
let usuarioSeleccionado = null;

async function inicializarSelectoresLogin() {
    // Pide las cuentas activas y llena los dos selectores.
    const mensaje = elemento("aviso-cuentas");
    try {
        const respuesta = await pedirApi("/api/usuarios-acceso");
        if (!respuesta.ok) throw new Error();
        usuariosAcceso = await respuesta.json();
        if (!usuariosAcceso.length) {
            mensaje.textContent = "No hay cuentas activas. Contacta con la administración.";
            return;
        }
        for (const id of ["cuenta-paso-1", "cuenta-paso-2"]) {
            const selector = elemento(id);
            for (const cuenta of usuariosAcceso) {
                const opcion = document.createElement("option");
                opcion.value = cuenta.idUsuario;
                opcion.dataset.nombre = cuenta.nombre;
                const rol = nombreRol(cuenta.rol);
                opcion.dataset.detalle = rol;
                opcion.textContent = `${cuenta.nombre} · ${rol}`;
                selector.appendChild(opcion);
            }
            selector.disabled = false;
            selector.addEventListener("change", () => {
                seleccionarUsuario(Number(selector.value));
                if (usuarioSeleccionado) irAlPaso(2);
            });
        }
        seleccionarUsuario(usuariosAcceso[0].idUsuario);
        mejorarSelectores();
        elemento("continuar-cuenta").disabled = false;
        mensaje.textContent = "";
    } catch {
        mensaje.textContent = "No se pudieron cargar las cuentas. Recarga la página para volver a intentar.";
    }
}

function seleccionarUsuario(id) {
    // Sincroniza los selectores y borra el PIN anterior.
    usuarioSeleccionado = usuariosAcceso.find(cuenta => cuenta.idUsuario === id);
    elemento("cuenta-paso-1").value = id;
    elemento("cuenta-paso-2").value = id;
    actualizarSelectores();
    limpiarTodo();
    elemento("aviso-login").textContent = "";
}

function irAlPaso(numeroPaso) {
    // Cambia de pantalla y mueve el foco al control correspondiente.
    elemento("paso-1").classList.toggle("paso-activo", numeroPaso === 1);
    elemento("paso-2").classList.toggle("paso-activo", numeroPaso === 2);
    elemento("btn-volver").classList.toggle("visible", numeroPaso === 2);
    if (numeroPaso === 2) {
        elemento("input-clave").focus();
    } else {
        limpiarTodo();
        elemento("continuar-cuenta").focus();
    }
}

function limpiarTodo() {
    // Deja vacío el campo del PIN.
    const input = elemento("input-clave");
    if (input) input.value = "";
}

async function procesarIngreso(e) {
    // Valida el PIN, inicia sesión y abre la pantalla del rol.
    e.preventDefault();
    const input = elemento("input-clave");
    const mensaje = elemento("aviso-login");
    const boton = elemento("btn-submit-login");
    if (!usuarioSeleccionado || !/^[0-9]{4}$/.test(input.value)) {
        mensaje.textContent = "Ingresa los 4 dígitos de tu PIN.";
        input.focus();
        return;
    }

    boton.disabled = true;
    mensaje.textContent = "";
    try {
        const respuesta = await enviarJson("/api/login", "POST", { idUsuario: usuarioSeleccionado.idUsuario, pin: input.value });
        const datos = await respuesta.json();
        if (respuesta.ok) {
            window.location.replace(esAdministrativo(datos.user.rol) ? "index.html#productos" : "index.html#caja");
            return;
        }
        mensaje.textContent = datos.error || "No se pudo iniciar sesión.";
        limpiarTodo();
        input.focus();
    } catch {
        mensaje.textContent = "No hay conexión con el servidor. Vuelve a intentar.";
    } finally {
        boton.disabled = false;
    }
}

function mostrarAvisoOlvido(e) {
    // Indica a quién solicitar un nuevo PIN.
    e.preventDefault();
    alert("Para restablecer tu clave, solicítalo al Administrador de Minimarket Karina.");
}

document.addEventListener("DOMContentLoaded", () => {
    inicializarSelectoresLogin();
});
