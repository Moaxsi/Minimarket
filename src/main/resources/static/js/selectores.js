// Conservamos el select para los formularios; el usuario interactúa con esta lista propia.
const selectoresMejorados = [];
function cerrarSelectores() {
    // Cierra todos los selectores personalizados.
    selectoresMejorados.forEach(control => control.cerrar());
}
function actualizarSelectores() {
    // Sincroniza sus botones con los campos del formulario.
    selectoresMejorados.forEach(control => control.actualizar());
}
let secuenciaSelector = 0;
function etiquetaControl(campo) {
    const label = campo.labels[0];
    // Solo el texto de la etiqueta, sin las opciones ni el calendario anidado.
    return campo.getAttribute('aria-label') || (label && [...label.childNodes]
        .filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim()) || 'Seleccionar';
}
function colocarPanelPropio(panel, boton) {
    const rect = boton.getBoundingClientRect();
    const ancho = Math.min(panel.classList.contains('calendario-propio') ? 344 : Math.max(rect.width, 220), innerWidth - 24);
    const abajo = innerHeight - rect.bottom - 16;
    const arriba = abajo < Math.min(panel.scrollHeight, 320) && rect.top > abajo;
    Object.assign(panel.style, {
        width: ancho + 'px', left: Math.max(12, Math.min(rect.left, innerWidth - ancho - 12)) + 'px',
        top: arriba ? 'auto' : Math.max(12, rect.bottom + 6) + 'px',
        bottom: arriba ? Math.max(12, innerHeight - rect.top + 6) + 'px' : 'auto',
        maxHeight: Math.max(80, (arriba ? rect.top : abajo) - 12) + 'px'
    });
}
function mostrarPanelPropio(panel, boton) {
    panel.hidden = false;
    if (panel.showPopover) panel.showPopover();
    colocarPanelPropio(panel, boton);
}
function ocultarPanelPropio(panel) {
    if (panel.hidePopover && panel.matches(':popover-open')) panel.hidePopover();
    panel.hidden = true;
}
function mejorarSelectores() {
    // Conecta cada select con su lista visible y los controles de teclado.
    document.querySelectorAll('select:not([data-mejorado="true"])').forEach(select => {
        select.dataset.mejorado = 'true';
        const cuenta = select.closest('.selector-cuenta');
        const envoltura = document.createElement('div');
        envoltura.className = 'selector-propio' + (cuenta ? ' selector-con-avatar' : '');
        select.before(envoltura);
        envoltura.append(select);
        select.hidden = true;
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'selector-disparador';
        boton.setAttribute('role', 'combobox');
        boton.setAttribute('aria-haspopup', 'listbox');
        boton.setAttribute('aria-expanded', 'false');
        const etiqueta = etiquetaControl(select);
        boton.setAttribute('aria-label', etiqueta);
        const lista = document.createElement('div');
        lista.className = 'selector-opciones';
        lista.id = 'selector-opciones-' + ++secuenciaSelector;
        if (lista.showPopover) lista.setAttribute('popover', 'manual');
        lista.setAttribute('role', 'listbox');
        lista.setAttribute('aria-label', etiqueta);
        lista.hidden = true;
        boton.setAttribute('aria-controls', lista.id);
        envoltura.append(boton, lista);
        let indice = 0;
        let busqueda = '';
        let ultimoCaracter = 0;
        function contenido(opcion) {
            // Prepara el texto y, en el login, el avatar de la cuenta.
            if (!opcion) return 'Seleccionar';
            if (!cuenta) return escaparTexto(opcion.textContent);
            const nombre = opcion.dataset.nombre || opcion.textContent;
            return `<span class="selector-avatar" aria-hidden="true">${escaparTexto(nombre.slice(0, 2).toUpperCase())}</span><span class="selector-identidad"><strong>${escaparTexto(nombre)}</strong><small>${escaparTexto(opcion.dataset.detalle || '')}</small></span>`;
        }
        function actualizar() {
            // Refleja la opción seleccionada y el estado del campo.
            boton.innerHTML = contenido(select.selectedOptions[0]) + '<span class="selector-flecha" aria-hidden="true"></span>';
            boton.disabled = select.disabled;
        }
        function cerrar() {
            // Oculta la lista y actualiza sus atributos de accesibilidad.
            ocultarPanelPropio(lista);
            boton.setAttribute('aria-expanded', 'false');
            boton.removeAttribute('aria-activedescendant');
            envoltura.classList.remove('selector-abierto');
        }
        function resaltar() {
            // Enfoca visualmente la opción y la mantiene dentro de la lista.
            lista.querySelectorAll('[role=option]').forEach((opcion, i) => opcion.classList.toggle('opcion-enfocada', i === indice));
            const activa = lista.children[indice];
            if (activa) {
                boton.setAttribute('aria-activedescendant', activa.id);
                activa.scrollIntoView({ block: 'nearest' });
            }
        }
        function elegir(i) {
            // Cambia la opción del formulario y devuelve el foco al botón.
            if (!select.options[i] || select.options[i].disabled) return;
            select.selectedIndex = i;
            select.dispatchEvent(new Event('input', { bubbles: true }));
            select.dispatchEvent(new Event('change', { bubbles: true }));
            actualizar();
            cerrar();
            boton.focus({ preventScroll: true });
        }
        function abrir() {
            // Dibuja la lista y la coloca según el espacio disponible.
            cerrarSelectores();
            cerrarCalendarios();
            lista.replaceChildren();
            Array.from(select.options).forEach((opcion, i) => {
                const fila = document.createElement('div');
                fila.id = lista.id + '-' + i;
                fila.setAttribute('role', 'option');
                fila.setAttribute('aria-selected', String(opcion.selected));
                fila.setAttribute('aria-disabled', String(opcion.disabled));
                fila.innerHTML = contenido(opcion);
                fila.addEventListener('mousedown', evento => evento.preventDefault());
                fila.addEventListener('click', () => elegir(i));
                lista.append(fila);
            });
            indice = Math.max(0, select.selectedIndex);
            envoltura.classList.add('selector-abierto');
            boton.setAttribute('aria-expanded', 'true');
            mostrarPanelPropio(lista, boton);
            resaltar();
        }
        boton.addEventListener('click', () => lista.hidden ? abrir() : cerrar());
        boton.addEventListener('keydown', evento => {
            if (evento.key === 'Escape' && !lista.hidden) {
                evento.preventDefault(); evento.stopPropagation(); cerrar(); return;
            }
            if (evento.key === 'Tab') { cerrar(); return; }
            if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(evento.key)) {
                evento.preventDefault();
                if (lista.hidden) { abrir(); return; }
                if (evento.key === 'Enter' || evento.key === ' ') { elegir(indice); return; }
                const habilitadas = Array.from(select.options).map((o, i) => o.disabled ? -1 : i).filter(i => i >= 0);
                if (evento.key === 'Home') indice = habilitadas[0];
                else if (evento.key === 'End') indice = habilitadas.at(-1);
                else {
                    const paso = evento.key === 'ArrowDown' ? 1 : -1;
                    indice = habilitadas[Math.max(0, Math.min(habilitadas.length - 1, habilitadas.indexOf(indice) + paso))];
                }
                resaltar();
            } else if (evento.key.length === 1 && !evento.ctrlKey && !evento.metaKey) {
                evento.preventDefault();
                if (lista.hidden) abrir();
                busqueda = Date.now() - ultimoCaracter > 700 ? evento.key : busqueda + evento.key;
                ultimoCaracter = Date.now();
                const encontrado = Array.from(select.options).findIndex(opcion => !opcion.disabled && opcion.textContent.toLocaleLowerCase().startsWith(busqueda.toLocaleLowerCase()));
                if (encontrado >= 0) { indice = encontrado; resaltar(); }
            }
        });
        select.addEventListener('change', actualizar);
        select.addEventListener('invalid', evento => { evento.preventDefault(); boton.focus(); abrir(); });
        select.form?.addEventListener('reset', () => setTimeout(actualizar, 0));
        new MutationObserver(actualizar).observe(select, { childList: true, subtree: true, attributes: true });
        selectoresMejorados.push({ cerrar, actualizar });
        actualizar();
    });
}
document.addEventListener('click', evento => {
    if (!evento.target.closest('.selector-propio')) cerrarSelectores();
});
document.addEventListener('focusin', evento => {
    if (!evento.target.closest('.selector-propio')) cerrarSelectores();
});
window.addEventListener('resize', () => { cerrarSelectores(); cerrarCalendarios(); });
window.addEventListener('scroll', evento => {
    if (evento.target instanceof Element && evento.target.closest('.selector-opciones, .calendario-propio')) return;
    cerrarSelectores(); cerrarCalendarios();
}, true);

// El valor ISO del campo original sigue siendo la única fuente para formularios y filtros.
const calendariosPropios = new Set();
function cerrarCalendarios() { calendariosPropios.forEach(c => c.cerrar()); }
function fechaLocalCalendario(valor) { return new Date(valor + 'T12:00:00Z'); }
function isoCalendario(fecha) { return fecha.toISOString().slice(0, 10); }
function hoyCalendario() {
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    return ['year', 'month', 'day'].map(t => partes.find(p => p.type === t).value).join('-');
}
function moverMesCalendario(valor, meses) {
    const fecha = fechaLocalCalendario(valor), dia = fecha.getUTCDate();
    fecha.setUTCDate(1);
    fecha.setUTCMonth(fecha.getUTCMonth() + meses);
    const ultimo = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, 0)).getUTCDate();
    fecha.setUTCDate(Math.min(dia, ultimo));
    return isoCalendario(fecha);
}
function mejorarFechas() {
    document.querySelectorAll('input[type="date"]:not([data-calendario])').forEach(campo => {
        campo.dataset.calendario = 'true';
        const etiqueta = etiquetaControl(campo);
        const envoltura = document.createElement('div');
        envoltura.className = 'fecha-propia';
        campo.before(envoltura);
        envoltura.append(campo);
        campo.hidden = true;
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'selector-disparador fecha-disparador';
        boton.setAttribute('aria-haspopup', 'dialog');
        boton.setAttribute('aria-expanded', 'false');
        const panel = document.createElement('div');
        panel.className = 'calendario-propio';
        panel.id = 'calendario-' + ++secuenciaSelector;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', 'Elegir fecha: ' + etiqueta);
        if (panel.showPopover) panel.setAttribute('popover', 'manual');
        panel.hidden = true;
        boton.setAttribute('aria-controls', panel.id);
        panel.innerHTML = `<div class="calendario-cabecera">
            <button type="button" data-meses="-12" aria-label="Año anterior">«</button>
            <button type="button" data-meses="-1" aria-label="Mes anterior">‹</button>
            <strong class="calendario-mes" aria-live="polite"></strong>
            <button type="button" data-meses="1" aria-label="Mes siguiente">›</button>
            <button type="button" data-meses="12" aria-label="Año siguiente">»</button>
            </div><table role="grid" aria-label="Días del mes"><thead><tr>
            <th scope="col" abbr="Lunes">L</th><th scope="col" abbr="Martes">M</th><th scope="col" abbr="Miércoles">X</th><th scope="col" abbr="Jueves">J</th><th scope="col" abbr="Viernes">V</th><th scope="col" abbr="Sábado">S</th><th scope="col" abbr="Domingo">D</th>
            </tr></thead><tbody></tbody></table>
            <div class="calendario-pie"><button type="button" data-hoy>Hoy</button><button type="button" data-borrar>Limpiar</button><button type="button" data-cerrar>Cerrar</button></div>
            <p class="calendario-ayuda">Flechas: cambiar día. Re Pág y Av Pág: cambiar mes.</p>`;
        envoltura.append(boton, panel);
        let activa = campo.value || hoyCalendario();
        const habilitada = valor => (!campo.min || valor >= campo.min) && (!campo.max || valor <= campo.max);
        const acotar = valor => campo.min && valor < campo.min ? campo.min : campo.max && valor > campo.max ? campo.max : valor;
        function actualizar() {
            const texto = campo.value ? campo.value.split('-').reverse().join('/') : 'Elegir fecha';
            boton.textContent = texto;
            boton.setAttribute('aria-label', etiqueta + ': ' + texto);
            boton.setAttribute('aria-required', String(campo.required));
            boton.disabled = campo.disabled;
            if (campo.validity.valid) boton.removeAttribute('aria-invalid');
            if (!panel.hidden) dibujar();
        }
        function cerrar() {
            ocultarPanelPropio(panel);
            boton.setAttribute('aria-expanded', 'false');
        }
        function devolverFoco() { cerrar(); boton.focus({ preventScroll: true }); }
        function elegir(valor) {
            if (valor && !habilitada(valor)) return;
            campo.value = valor;
            campo.dispatchEvent(new Event('input', { bubbles: true }));
            campo.dispatchEvent(new Event('change', { bubbles: true }));
            actualizar(); devolverFoco();
        }
        function enfocarDia() { panel.querySelector(`[data-fecha="${activa}"]`)?.focus({ preventScroll: true }); }
        function dibujar() {
            const fecha = fechaLocalCalendario(activa), mes = fecha.getUTCMonth(), anio = fecha.getUTCFullYear();
            const titulo = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(fecha);
            panel.querySelector('.calendario-mes').textContent = titulo;
            panel.querySelector('table').setAttribute('aria-label', titulo);
            const inicio = new Date(Date.UTC(anio, mes, 1));
            inicio.setUTCDate(1 - (inicio.getUTCDay() + 6) % 7);
            const cuerpo = panel.querySelector('tbody'); cuerpo.replaceChildren();
            for (let semana = 0; semana < 6; semana++) {
                const fila = cuerpo.insertRow();
                for (let dia = 0; dia < 7; dia++) {
                    const celda = fila.insertCell(), valor = isoCalendario(inicio);
                    celda.setAttribute('aria-selected', String(valor === campo.value));
                    const b = document.createElement('button'); b.type = 'button'; b.dataset.fecha = valor;
                    b.textContent = inicio.getUTCDate(); b.tabIndex = valor === activa ? 0 : -1;
                    b.disabled = !habilitada(valor);
                    b.classList.toggle('otro-mes', inicio.getUTCMonth() !== mes);
                    b.setAttribute('aria-label', new Intl.DateTimeFormat('es-PE', { dateStyle: 'full', timeZone: 'UTC' }).format(inicio));
                    if (valor === hoyCalendario()) b.setAttribute('aria-current', 'date');
                    b.addEventListener('click', () => elegir(valor)); celda.append(b);
                    inicio.setUTCDate(inicio.getUTCDate() + 1);
                }
            }
            panel.querySelector('[data-hoy]').disabled = !habilitada(hoyCalendario());
            panel.querySelector('[data-borrar]').hidden = campo.required;
        }
        function abrir() {
            if (campo.disabled) return;
            cerrarSelectores(); cerrarCalendarios();
            activa = acotar(campo.value || hoyCalendario());
            dibujar(); mostrarPanelPropio(panel, boton);
            boton.setAttribute('aria-expanded', 'true'); enfocarDia();
        }
        boton.addEventListener('click', () => panel.hidden ? abrir() : devolverFoco());
        panel.querySelectorAll('[data-meses]').forEach(b => b.addEventListener('click', () => {
            activa = acotar(moverMesCalendario(activa, Number(b.dataset.meses))); dibujar(); colocarPanelPropio(panel, boton);
        }));
        panel.querySelector('[data-hoy]').addEventListener('click', () => elegir(hoyCalendario()));
        panel.querySelector('[data-borrar]').addEventListener('click', () => elegir(''));
        panel.querySelector('[data-cerrar]').addEventListener('click', devolverFoco);
        panel.addEventListener('keydown', evento => {
            if (evento.key === 'Escape') { evento.preventDefault(); evento.stopPropagation(); devolverFoco(); return; }
            if (!evento.target.dataset.fecha) return;
            let siguiente = activa;
            const pasos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
            if (evento.key in pasos) {
                const fecha = fechaLocalCalendario(activa); fecha.setUTCDate(fecha.getUTCDate() + pasos[evento.key]); siguiente = isoCalendario(fecha);
            } else if (['PageUp', 'PageDown'].includes(evento.key)) {
                siguiente = moverMesCalendario(activa, (evento.key === 'PageUp' ? -1 : 1) * (evento.shiftKey ? 12 : 1));
            } else if (['Home', 'End'].includes(evento.key)) {
                const fecha = fechaLocalCalendario(activa), dia = (fecha.getUTCDay() + 6) % 7;
                fecha.setUTCDate(fecha.getUTCDate() - dia + (evento.key === 'End' ? 6 : 0)); siguiente = isoCalendario(fecha);
            } else return;
            evento.preventDefault(); activa = acotar(siguiente); dibujar(); enfocarDia();
        });
        campo.addEventListener('change', actualizar);
        campo.addEventListener('invalid', evento => { evento.preventDefault(); boton.setAttribute('aria-invalid', 'true'); boton.focus(); abrir(); });
        campo.form?.addEventListener('reset', () => setTimeout(actualizar, 0));
        new MutationObserver(actualizar).observe(campo, { attributes: true, attributeFilter: ['min', 'max', 'disabled', 'required', 'value'] });
        const control = { cerrar, actualizar, envoltura };
        calendariosPropios.add(control); actualizar();
    });
}
document.addEventListener('click', evento => {
    if (!evento.target.closest('.fecha-propia')) cerrarCalendarios();
});
document.addEventListener('focusin', evento => {
    if (!evento.target.closest('.fecha-propia')) cerrarCalendarios();
});
function prepararControlesPropios() { mejorarSelectores(); mejorarFechas(); }
document.addEventListener('DOMContentLoaded', () => {
    prepararControlesPropios();
    new MutationObserver(cambios => {
        if (cambios.some(c => [...c.addedNodes].some(n => n instanceof Element &&
            (n.matches('select, input[type="date"]') || n.querySelector('select, input[type="date"]'))))) prepararControlesPropios();
    }).observe(document.body, { childList: true, subtree: true });
});
