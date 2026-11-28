const formRegistro=document.querySelector('#registro'), avisoRegistro=document.querySelector('#aviso'), botonRegistro=formRegistro.querySelector('button');
leerPerfil().then(perfil=>{
    if(!perfil)return;
    if(perfil.rol!=='DUENO'){location.replace('index.html');return;}
    botonRegistro.disabled=false;
}).catch(()=>avisoRegistro.textContent='No se pudo verificar tu sesión. Recarga la página.');
formRegistro.onsubmit=async e=>{
    e.preventDefault();if(botonRegistro.disabled)return;
    botonRegistro.disabled=true;avisoRegistro.textContent='';
    try{
        const r=await enviarJson('/api/cuentas','POST',Object.fromEntries(new FormData(formRegistro)));
        if(r.ok){location.replace('index.html#permisos');return;}
        const d=await r.json();avisoRegistro.textContent=d.error || d.detail || 'No se pudo crear la cuenta. Revisa los campos.';
    }catch{avisoRegistro.textContent='No hay conexión. Vuelve a intentar.';}
    finally{botonRegistro.disabled=false;}
};
