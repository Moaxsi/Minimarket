/* Navegación rápida y resumen calculado sobre el mismo catálogo que la tabla. */
const km = id => document.getElementById(id);
const rail = km('km-sidebar'), root = document.documentElement;
km('km-date').textContent = new Intl.DateTimeFormat('es-PE',{weekday:'long',day:'numeric',month:'long',timeZone:'America/Lima'}).format(new Date());
const fold = rail.querySelector('.km-fold'), mobile = document.querySelector('.km-mobile');
function menuMovil(open) {
    root.classList.toggle('km-menu-open',open);
    mobile.setAttribute('aria-expanded',String(open));
}
fold.onclick = () => {
    const compact = root.classList.toggle('km-compact');
    fold.setAttribute('aria-expanded',String(!compact));
    fold.title = compact ? 'Expandir menú' : 'Contraer menú';
    fold.setAttribute('aria-label', fold.title);
};
mobile.onclick = () => menuMovil(!root.classList.contains('km-menu-open'));
document.addEventListener('click', e => { if (!rail.contains(e.target) && !mobile.contains(e.target)) menuMovil(false); });
rail.querySelectorAll('nav a').forEach(a => { a.title=a.textContent.trim(); a.setAttribute("aria-label",a.title); a.onclick=()=>menuMovil(false); });
const toolsBar = document.querySelector('.km-tools');
toolsBar.append(rail.querySelector('.boton-tema'));
const palette=km('km-command'), query=km('km-query');
function matches() {
    const normal = s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const links=[...rail.querySelectorAll('nav a')].filter(a=>!a.hidden && normal(a.title).includes(normal(query.value)));
    km('km-matches').replaceChildren(...links.map(a=>{
        const link=document.createElement('a'); link.href=a.hash; link.textContent=a.title; link.onclick=()=>palette.close();return link;
    }));
    if (!links.length) km('km-matches').textContent='No se encontraron módulos.';
}
function buscar(){if(!perfilActual || !esAdministrativo(perfilActual.rol)) return;query.value='';matches();palette.showModal();query.focus();}
km('km-find').onclick=buscar;
query.oninput=matches;
query.onkeydown=e=>{if(e.key==='Enter') km('km-matches').querySelector('a')?.click();};
document.addEventListener('keydown',e=>{
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='k' && !document.querySelector('dialog[open]')) {e.preventDefault();buscar();}
    if(e.key==='Escape' && root.classList.contains('km-menu-open')){menuMovil(false);mobile.focus();}
});
let categoriaActual=0, resumen=[];
function ficha(){
    const c=resumen[categoriaActual];
    km('km-category').textContent=c?.nombre || 'Sin categorías';
    km('km-items').textContent=c ? c.productos+' referencias' : '';
    km('km-stock').textContent=c ? c.stock.toLocaleString('es-PE')+' uds.' : '';
    km('km-position').textContent=c ? (categoriaActual+1)+' / '+resumen.length : '';
    km('km-dots').replaceChildren(...resumen.map((_,i)=>{const d=document.createElement('i');d.classList.toggle('on',i===categoriaActual);return d;}));
    km('km-prev').disabled=km('km-next').disabled=resumen.length<2;
}
let giroCategoria;
function avanzar(n){
    if(resumen.length<2)return;
    categoriaActual=(categoriaActual+n+resumen.length)%resumen.length; ficha();
    giroCategoria?.cancel();
    if (movimientoReducido.matches) return;
    giroCategoria = km('km-card').animate([
        { transform: `translateX(${n * 16}px) scale(.97)`, opacity: .64 },
        { transform: 'none', opacity: 1 }
    ], { duration: 380, easing: 'cubic-bezier(.2,.88,.24,1)' });
}
km('km-prev').onclick=()=>avanzar(-1);km('km-next').onclick=()=>avanzar(1);
let touchX;km('km-card').onpointerdown=e=>{touchX=e.clientX;e.currentTarget.setPointerCapture(e.pointerId);};
km('km-card').onpointerup=e=>{if(Math.abs(e.clientX-touchX)>45)avanzar(e.clientX<touchX?1:-1);};
window.actualizarResumenInventario=()=>{
    const grupos=new Map(categoriasCargadas.map(c=>[c.idCategoria??c.id_categoria,{nombre:c.nombre,productos:0,stock:0}]));
    for(const p of inventarioProductos){
        const id=p.idCategoria??p.id_categoria;
        if(!grupos.has(id))grupos.set(id,{nombre:obtenerNombreCategoria(id),productos:0,stock:0});
        const g=grupos.get(id);g.productos++;g.stock+=Number(p.stock)||0;
    }
    resumen=[...grupos.values()];categoriaActual=Math.min(categoriaActual,Math.max(0,resumen.length-1));ficha();
    const total=resumen.reduce((n,g)=>n+g.stock,0),max=Math.max(1,...resumen.map(g=>g.stock));
    km('km-stock-total').textContent=total.toLocaleString('es-PE')+' uds.';
    km('km-bars').replaceChildren(...resumen.map(g=>{
        const row=document.createElement('div'),label=document.createElement('span'),track=document.createElement('i'),value=document.createElement('b');
        label.textContent=g.nombre;value.textContent=g.stock.toLocaleString('es-PE');track.style.setProperty('--stock',String(g.stock/max));
        row.append(label,track,value);return row;
    }));
    if(!resumen.length)km('km-bars').textContent='No hay existencias registradas.';
};

const volverArriba = km('volver-arriba');
let actualizarScrollPendiente = false;
function actualizarVolverArriba() {
    volverArriba.hidden = !document.body.classList.contains('page-caja') || window.scrollY < 480;
    actualizarScrollPendiente = false;
}
window.addEventListener('scroll', () => {
    if (actualizarScrollPendiente) return;
    actualizarScrollPendiente = true;
    requestAnimationFrame(actualizarVolverArriba);
}, { passive: true });
volverArriba.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: movimientoReducido.matches ? 'instant' : 'smooth' });
    km('vista-caja').querySelector('h1').focus({ preventScroll: true });
});
window.addEventListener('hashchange', actualizarVolverArriba);
