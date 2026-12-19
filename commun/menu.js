// Ce script classique se charge également en local, depuis n'importe quelle application.
(()=>{
  'use strict';
  const base=new URL('../',document.currentScript.src);
  const moodle='https://enseignement.techno-melh.xyz/local/appaccess/';
  const root=document.getElementById('menu-boites');
  const current=root.dataset.dossier||'';
  const fallback=[{label:'Boîte à charnière',folder:'boite-charniere'}];
  const key='melh.boites.menu.v1:'+base.pathname;
  const slug=/^[a-z][a-z0-9_-]{0,62}$/;
  function validate(items){
    if(!Array.isArray(items)||items.length>30)throw Error('Menu incorrect');
    const seen=new Set();
    return items.map(({label,folder})=>{
      if(typeof label!=='string'||!label.trim()||[...label].length>60||/[<>\p{C}]/u.test(label)||
         typeof folder!=='string'||!slug.test(folder)||folder==='commun'||seen.has(folder))throw Error('Entrée incorrecte');
      seen.add(folder);
      return {label:label.trim(),folder};
    });
  }
  function cached(){
    try{
      const data=JSON.parse(localStorage.getItem(key));
      if(data.time>Date.now()-7*86400000)return validate(data.items);
    }catch{}
    return fallback;
  }
  root.innerHTML=`<div class="menu-row">
   <a class="menu-brand"><svg viewBox="0 0 42 42" fill="none" stroke="white" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect width="42" height="42" rx="11" fill="#3269f0" stroke="none"/><path d="M8 16 21 9l13 7-13 7zM8 16v13l13 7 13-7V16M21 23v13M8 22l13 7 13-7" transform="translate(0 -1.5)"/></svg>Fablab des Loges</a>
   <div role="navigation" aria-label="Boîtes de rangement" class="menu-nav"></div>
   <a class="menu-admin" target="_blank" rel="noopener noreferrer" aria-label="Administration Moodle" title="Modifier le menu avec un compte administrateur Moodle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5Z"/><path d="m8 12 3 3 5-6"/></svg><span>Administration Moodle</span></a>
  </div>
  <dialog aria-labelledby="titre-menu-moodle"><strong id="titre-menu-moodle">Administration du menu</strong><p>Le service du menu ne répond pas. Vérifie la connexion et la mise à jour du plugin Moodle local_appaccess en version 0.6.0 ou ultérieure.</p>
  <a target="_blank" rel="noopener noreferrer">Ouvrir l’éditeur dans Moodle</a>
  <form method="dialog"><button value="retry">Réessayer</button><button value="close">Fermer</button></form></dialog>`;
  const admin=root.querySelector('.menu-admin'),dialog=root.querySelector('dialog'),nav=root.querySelector('.menu-nav');
  root.querySelector('.menu-brand').href=new URL('index.html',base);
  admin.href=dialog.querySelector('a').href=moodle+'boites_manage.php';
  function draw(items){
    const links=[{folder:'',label:'Accueil'},...items].map(({label,folder})=>{
      const a=document.createElement('a');
      a.textContent=label;
      a.href=new URL((folder?folder+'/':'')+'index.html',base);
      if(folder===current)a.setAttribute('aria-current','page');
      return a;
    });
    nav.replaceChildren(...links);
    const active=nav.querySelector('[aria-current]');
    if(active)nav.scrollLeft=Math.max(0,active.offsetLeft-nav.offsetLeft+active.offsetWidth-nav.clientWidth);
    if(!current&&window.showBoxes)window.showBoxes(items,base);
    if(current){
      const title=items.find(i=>i.folder===current)?.label;
      const heading=document.querySelector('header h1');
      if(heading&&title){heading.textContent=title;document.title=title+' · Fablab des Loges'}
    }
  }
  let online=null,pending,items=cached();
  async function load(){
    if(pending)return pending;
    pending=(async()=>{
      try{
        const response=await fetch(moodle+'boites_menu.php',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(6000)});
        if(!response.ok)throw Error('Service indisponible');
        const next=validate((await response.json()).items);
        online=true;
        try{localStorage.setItem(key,JSON.stringify({time:Date.now(),items:next}))}catch{}
        if(JSON.stringify(next)!==JSON.stringify(items)){items=next;draw(items)}
      }catch{online=false}
    })();
    await pending;pending=null;
  }
  admin.addEventListener('click',e=>{if(online===false){e.preventDefault();dialog.showModal()}});
  dialog.addEventListener('close',async()=>{
    if(dialog.returnValue==='retry'){await load();if(online)location.assign(admin.href);else dialog.showModal()}
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
  window.addEventListener('focus',load);
  window.addEventListener('pageshow',e=>{if(e.persisted)load()});
  draw(items);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>draw(items),{once:true});
  load();
})();
