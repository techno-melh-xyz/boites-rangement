'use strict';
const $=id=>document.getElementById(id);
const icons={
 tune:'M3 6h5m4 0h9M3 17h10m4 0h4M8 4h4v4H8zM13 15h4v4h-4z',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 chevron:'M6 9l6 6 6-6',
 settings:'M10 2h4l.6 2.5 2 .9 2.2-1.3 2.5 3.2-1.5 2 .3 2.1 2.2 1.4-1.2 3.9-2.7-.1-1.5 1.6-.1 2.7-3.8 1.2-1.5-2.3-2.2-.5-2 1.5-3.1-2.7 1.3-2.3-.9-2.1L2 13v-3.9l2.7-.6 1-2.2-.5-2 3-1.7L10 4z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
 plan:'M3 3h8v8H3zM15 3h6v12h-6zM3 15h8v6H3zM15 19h6v2h-6z',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6M9 9h6v6H9z',
 expand:'M3 9V3h6m6 0h6v6M3 15v6h6m12-6v6h-6',shrink:'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
 play:'M6 3.7q0-1.7 1.6-.8l13 8.2q1.4.9 0 1.8l-13 8.2Q6 22 6 20z',pause:'M5 4h5v16H5zm9 0h5v16h-5z',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',close:'M5 5l14 14M5 19 19 5'
};
function icon(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'}
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const viewer=makeViewer($('model'));
const fields=[
 ['w','Largeur',120,40,360,.1],['d','Profondeur',88,40,300,.1],
 ['h','Hauteur du socle',54,20,180,.1],['l','Hauteur du couvercle',22,12,100,.1],
 ['pin','Diamètre des axes',3,2,4,.1],
 ['screw','Ø de passage des vis',2.2,1.2,3.2,.1],
 ['t','Épaisseur',3,2,6,.01],['burn','Compensation laser',.085,0,.2,.001],
 ['overhang','Dépassement des tenons',0,0,Geo.maxOverhang,.01],
 ['play','Jeu des encoches',.05,0,.2,.01],['slack','Jeu radial du pivot',.15,.05,.6,.01],
 ['squarePlay','Jeu du carré par face',0,0,.2,.01],['ring','Ø extérieur de la bague',8,3,24,.01],
 ['ear','Ø extérieur de l’oreille',14,8,36,.01],
 ['pitch','Largeur cible des doigts',3,1.5,6,.1],['space','Écart entre les pièces',3,1,10,.5]
];
const fmt=(n,d=2)=>n.toLocaleString('fr-FR',{maximumFractionDigits:d});
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function fill(s){s.style.setProperty('--fill',100*(s.value-s.min)/(s.max-s.min)+'%')}
let config,model,finished,displayed,sheet,frame,settle,animation=0;
let bushing=true,flatLid=false,inside=false;
const clearances={simple:.2,bagues:.15,internal:.15};
const pivotKey=()=>inside&&!flatLid?'internal':bushing?'bagues':'simple';
const state={angle:55,az:34,el:24,zoom:1,panX:0,panY:0,numbers:false,view:'3d',plan:'box'};
const planNames={box:'Boîte seule',both:'Boîte + test',test:'Test seul'};
const planOptions=[...$('planMenu').querySelectorAll('[data-plan]')];
const views={'3d':[34,24],front:[0,0],back:[180,0],side:[90,0],top:[0,90]};
function draw(quick=false){
 cancelAnimationFrame(frame);
 frame=requestAnimationFrame(()=>{
   if(state.view==='plan'){
     $('sheet').style.transform='translate('+state.panX+'px,'+state.panY+'px) scale('+state.zoom+')'
   }else{
     // Les tenons bruts sont visibles à la fermeture. Le mouvement se fait après arasage.
     const raw=config.overhang>0&&state.angle===0&&!animation;
     const next=raw?model:finished;
     if(displayed!==next){
       viewer.build(next,config);
       displayed=next
     }
     $('rawLabel').hidden=!raw;
     viewer.draw(state,quick)
   }
 });
 clearTimeout(settle);if(quick)settle=setTimeout(()=>draw(),140)
}
function setField(id,v){
 const range=$('r'+id);
 range.value=v;$(id).value=range.value;fill(range)
}
function rebuild(changed){
 const t=+$('rt').value,slack=+$('rslack').value,fit=+$('rsquarePlay').value;
 const auto=Geo.defaults(t),adjusted=[];
 const internal=inside&&!flatLid,pin=+$('rpin').value;
 const mode={flat:flatLid,internal,pin};
 // D’abord la bague, puis l’oreille, puis les dimensions qui en dépendent.
 function constrain(k,initial){
   const params={...mode,t,slack,bushing,fit,screw:+$('rscrew').value,ring:+$('rring').value,ear:+$('rear').value};
   const [min,max]=Geo.limits(params)[k];
   const input=$(k),slider=$('r'+k),factor=['ring','ear'].includes(k)?100:10;
   const v=initial??+slider.value;
   input.min=slider.min=Math.ceil(min*factor-1e-6)/factor;
   input.max=slider.max=Math.floor(max*factor+1e-6)/factor;
   setField(k,v);
   if((k!=='screw'||internal)&&(v<min-.00001||v>max+.00001))adjusted.push(k)
 }
 for(const k of ['ring','ear'])constrain(k,(changed==='t'||changed==='profile')?auto[k]:undefined);
 constrain('screw');
 for(const k of ['w','d','h','l'])constrain(k);
 if(adjusted.length)$('notice').textContent='Cotes adaptées à la charnière · '+adjusted.map(k=>fields.find(f=>f[0]===k)[1]+' '+fmt(+$(k).value)+' mm').join(', ');
 if(['t','burn'].includes(changed))$('material').value='manual';
 config=Object.fromEntries(fields.map(([k])=>[k,+$('r'+k).value]));
 Object.assign(config,mode,{bushing:bushing&&!internal,fit});
 config.notch=$('notch').checked;config.color=$('material').value;
 $('swatch').style.backgroundColor=({pmma:'#bcd9e9',isorel:'#b8885b',manual:'#c5cbd6'})[config.color]||'#edc290';
 model=Geo.make(config);
 $('rim').setAttribute('aria-pressed',!flatLid);
 $('flat').setAttribute('aria-pressed',flatLid);
 $('sidePivot').setAttribute('aria-pressed',!inside);
 $('innerPivot').setAttribute('aria-pressed',inside);
 $('hingeLocation').hidden=$('l').closest('.field').hidden=flatLid;
 $('sideSettings').hidden=internal;
 $('fixView').hidden=$('pinFields').hidden=!internal;
 $('lidInfo').textContent=flatLid?'Plateau de '+fmt(t)+' mm avec pivots intégrés. Les oreilles dépassent du plateau de '+fmt(model.R-t/2)+' mm.':
   internal?pinDescription()+'. Prévoir 10 vis, 6 pour le socle et 4 pour le couvercle. Chaque vis passe entre deux tenons.':'';
 $('bodyLabel').textContent=(flatLid?6:10)+' pièces sans les bagues';
 $('plain').setAttribute('aria-pressed',!bushing);
 $('bushed').setAttribute('aria-pressed',bushing);
 $('ringSettings').hidden=$('ringGuide').hidden=!config.bushing;
 const bore=fmt(2*model.hole,3);
 $('pivotInfo').textContent=internal?'Alésages des axes Ø '+bore+' mm · Saillie arrière '+fmt(model.R,3)+' mm. Le laser perce les dos. Prépercer le chant des lamelles à la main et tester le vissage sur l’éprouvette.':(bushing?'Bagues Ø '+fmt(config.ring)+' mm':'Tenons '+fmt(t)+' × '+fmt(t)+' mm')+' · Logements Ø '+bore+' mm';
 if(config.bushing){
   const a=t/2+fit,r=config.ring/2;
   const diagram=$('crossSection').querySelector('svg');
   const radius=model.R+.3;
   diagram.setAttribute('viewBox',[-radius,-radius,2*radius,2*radius].join(' '));
   diagram.innerHTML='<g stroke="#784b2d" stroke-width=".08"><circle r="'+model.R+'" fill="#eac494"/><circle r="'+model.hole+'" fill="white"/><circle r="'+r+'" fill="#fff1d2"/><g transform="rotate(-25)"><rect x="'+(-a)+'" y="'+(-a)+'" width="'+(2*a)+'" height="'+(2*a)+'" fill="white"/><rect x="'+(-t/2)+'" y="'+(-t/2)+'" width="'+t+'" height="'+t+'" fill="#945a33"/></g></g>';
   $('ringInfo').innerHTML='Carré de '+fmt(2*a)+' mm<br>Bague Ø '+fmt(2*r)+' mm<br>Logement Ø '+bore+' mm';
 }
 finished=config.overhang?Geo.make({...config,overhang:0}):model;
 $('sandingPreview').hidden=!config.overhang;
 $('sandingHint').textContent=config.overhang?
   'Le SVG ajoute '+fmt(config.overhang)+' mm par extrémité, charnières comprises. À 0°, la vue montre les tenons bruts. Les dimensions et le mouvement correspondent à la boîte poncée.':
   'Surépaisseur à poncer sur chaque tenon, charnières comprises. À 0 mm, les tenons affleurent.';
 updatePlan();
 draw(!!changed)
}
function pinDescription(){
 return '2 axes Ø '+fmt(config.pin)+' mm, longueur '+fmt(model.pins[0].length)+' mm chacun'
}
function boxSize(){return [config.w,config.d,model.height].map(x=>fmt(x)).join(' × ')+' mm'}
function updatePlan(){
 sheet=Geo.plan(model,state.plan,config.space);
 $('sheet').innerHTML=Geo.svg(sheet,state.numbers);
 for(const option of planOptions)option.setAttribute('aria-checked',option.dataset.plan===state.plan);
 $('planInfo').textContent=planNames[state.plan]+(config.overhang?' · Tenons +'+fmt(config.overhang)+' mm':'')+(state.plan==='both'?' · Test sur les pièces '+(model.parts.length+1)+' à '+sheet.items.length:'');
 $('export').title='Exporter le SVG · '+planNames[state.plan];
 updateInfo()
}
function updateInfo(){
 const flat=state.view==='plan';
 $('count').lastChild.textContent=(flat?sheet.items.length:model.parts.length)+' pièces';
 $('size').textContent=flat?fmt(sheet.W)+' × '+fmt(sheet.H)+' mm':boxSize()+(config.overhang?' (fini)':'');
 $('exportLabel').innerHTML=flat||state.plan==='box'?'Exporter <span>le </span>SVG':'SVG · '+planNames[state.plan];
}
for(const [id,title,v,min,max,step] of fields){
 let target=['w','d','h','l'].includes(id)?'dims':id==='overhang'?'sandingFields':['pin','screw'].includes(id)?'pinFields':id==='t'?'thick':id==='slack'?'pivotFields':['squarePlay','ring','ear'].includes(id)?'ringFields':'advancedFields';
 let unit=id==='pitch'?'× ép.':'mm';
 let block=document.createElement('div');block.className='field';
 block.innerHTML='<div class="row"><label for="'+id+'">'+title+'</label><div class="value"><input autocomplete="off" id="'+id+'" type="number" step="'+step+'" min="'+min+'" max="'+max+'" value="'+v+'" inputmode="decimal" required><span>'+unit+'</span></div></div><input autocomplete="off" id="r'+id+'" type="range" aria-label="'+title+'" min="'+min+'" max="'+max+'" value="'+v+'" step="'+step+'">';
 $(target).appendChild(block);
 let s=$('r'+id),input=$(id);fill(s);
 s.oninput=()=>{input.value=s.value;fill(s);$('notice').textContent='';rebuild(id)};
 input.onfocus=()=>input.select();
 input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
 input.onchange=()=>{
   let num=input.valueAsNumber,ok=input.validity.valid;
   setField(id,Number.isFinite(num)?num:s.value);
   $('notice').textContent=ok?'':title+' : valeur ajustée à '+fmt(+s.value,3)+' '+unit+'.';
   if(!ok){input.setCustomValidity($('notice').textContent);input.reportValidity();input.setCustomValidity('')}
   rebuild(id)
 };
 input.oninput=()=>input.setCustomValidity('')
}
function chooseMode({flat=flatLid,inner=inside,rings=bushing}){
 const previous=pivotKey();
 clearances[previous]=+$('rslack').value;
 flatLid=flat;inside=inner;bushing=rings;
 setField('slack',clearances[pivotKey()]);
 $('notice').textContent='';
 rebuild();
 if(!config.internal&&state.view==='back')view('3d');else fit()
}
$('rim').onclick=()=>chooseMode({flat:false});
$('flat').onclick=()=>chooseMode({flat:true});
$('sidePivot').onclick=()=>chooseMode({inner:false});
$('innerPivot').onclick=()=>chooseMode({inner:true});
$('plain').onclick=()=>chooseMode({rings:false});
$('bushed').onclick=()=>chooseMode({rings:true});
$('material').onchange=()=>{
 let key=$('material').value;
 if(key!=='manual'){setField('t',key==='wood4'?4:3);setField('burn',key==='pmma'?.075:.085)}
 $('notice').textContent='';rebuild(key==='manual'?undefined:'profile');
};
$('notch').onchange=()=>rebuild();
$('numbers').onchange=()=>{state.numbers=$('numbers').checked;$('sheet').innerHTML=Geo.svg(sheet,state.numbers);draw()};
function fit(){Object.assign(state,{zoom:1,panX:0,panY:0});draw()}
function mark(){
 $('fixView').textContent=state.view==='back'?'Revenir à la vue 3D':'Voir les fixations de dos';
 document.querySelectorAll('#toolbar [data-view]').forEach(b=>{let active=b.dataset.view===state.view;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active)})}
let previousAngle=55;
function view(mode){
 if(state.view==='back'&&mode!=='back'&&state.angle===0)setAngle(previousAngle,false);
 if(mode==='back'){
   stopMotion();previousAngle=state.angle;setAngle(0,false)
 }
 state.view=mode;state.moving=!!animation;let flat=mode==='plan';
 if(flat)stopMotion();else [state.az,state.el]=views[mode];
 $('model').hidden=flat;
 $('planInfo').hidden=$('sheet').hidden=!flat;$('motion').hidden=flat;
 $('tip').lastChild.textContent=flat?'Glisser pour déplacer · Molette pour zoomer':'Glisser pour pivoter · Molette pour zoomer';
 $('planButton').classList.toggle('selected',flat);
 $('stage').setAttribute('aria-label',flat?'Plan de découpe · '+planNames[state.plan]:'Boîte en 3D. Utilisez les flèches pour pivoter et les touches plus et moins pour zoomer.');
 updateInfo();mark();fit()
}
$('sandingPreview').onclick=()=>{
 stopMotion();setAngle(0,false);
 if(state.view==='plan')view('3d');
 state.moving=false;draw()
};
$('fixView').onclick=()=>view(state.view==='back'?'3d':'back');
document.querySelectorAll('#toolbar [data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
const planButton=$('planButton'),planMenu=$('planMenu');
function toggleMenu(open){
 planMenu.hidden=!open;
 planButton.setAttribute('aria-expanded',open);
 if(open)planOptions.find(b=>b.dataset.plan===state.plan).focus();
}
planButton.onclick=()=>toggleMenu(planMenu.hidden);
for(const option of planOptions)option.onclick=()=>{
 state.plan=option.dataset.plan;
 toggleMenu(false);planButton.focus();
 updatePlan();view('plan')
};
$('plans').onkeydown=e=>{
 if(e.key==='Escape'&&!planMenu.hidden){
   e.stopPropagation();toggleMenu(false);planButton.focus();return
 }
 if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
 e.preventDefault();
 const i=planOptions.indexOf(document.activeElement),n=planOptions.length;
 if(planMenu.hidden)toggleMenu(true);
 const next=e.key==='Home'?0:e.key==='End'?n-1:e.key==='ArrowDown'?(i+1)%n:(i<=0?n-1:i-1);
 planOptions[next].focus()
};
function closeOutside(e){
 if(!planMenu.hidden&&!$('plans').contains(e.target))toggleMenu(false)
}
document.addEventListener('pointerdown',closeOutside);
document.addEventListener('focusin',closeOutside);
function zoom(f){state.zoom=clamp(state.zoom*f,.35,6);draw(true)}
$('plus').onclick=()=>zoom(1.2);$('minus').onclick=()=>zoom(1/1.2);$('fit').onclick=()=>{state.moving=!!animation;fit()};
function big(){let enabled=document.body.classList.toggle('big');$('full').firstChild.innerHTML=icon(enabled?'shrink':'expand');$('full').title=enabled?'Réduire la vue':'Agrandir la vue';$('full').setAttribute('aria-label',$('full').title);draw()}
$('full').onclick=big;
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('guide').open&&document.body.classList.contains('big'))big()});
function setAngle(n,quick=true){
 state.moving=true;state.angle=n;$('angle').value=n;fill($('angle'));$('deg').textContent=Math.round(n)+'°';draw(quick)
}
function stopMotion(){cancelAnimationFrame(animation);animation=0;$('animateLid').firstChild.innerHTML=icon('play');$('animateLid').title='Animer le couvercle';$('animateLid').setAttribute('aria-label',$('animateLid').title)}
$('angle').oninput=e=>{stopMotion();setAngle(+e.target.value)};
$('animateLid').onclick=()=>{
 if(animation){stopMotion();draw();return}
 let t=performance.now(),phase=Math.acos(1-state.angle/55);
 $('animateLid').firstChild.innerHTML=icon('pause');$('animateLid').title='Pause';$('animateLid').setAttribute('aria-label','Pause');
 function step(now){setAngle(55*(1-Math.cos(phase+(now-t)*.00165)));animation=requestAnimationFrame(step)}
 animation=requestAnimationFrame(step)
};
const stage=$('stage');let pointers=new Map();
stage.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012))};
stage.oncontextmenu=e=>e.preventDefault();
stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])};
stage.onlostpointercapture=e=>{pointers.delete(e.pointerId);draw()};
function move(dx,dy,pan){
 if(pan||state.view==='plan'){state.panX+=dx;state.panY+=dy}
 else{state.az-=dx*.45;state.el=clamp(state.el+dy*.45,-90,90);state.view='3d';mark()}
 draw(true)
}
stage.onpointermove=e=>{
 let last=pointers.get(e.pointerId);if(!last)return;
 pointers.set(e.pointerId,[e.clientX,e.clientY]);
 if(pointers.size===2){
   let other=Array.from(pointers).find(([id])=>id!==e.pointerId)[1];
   zoom(Math.hypot(e.clientX-other[0],e.clientY-other[1])/Math.max(1,Math.hypot(last[0]-other[0],last[1]-other[1])))
 }else move(e.clientX-last[0],e.clientY-last[1],e.shiftKey||e.buttons!==1)
};
stage.onkeydown=e=>{
 let delta={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,15],ArrowDown:[0,-15]}[e.key];
 if(delta){e.preventDefault();move(...delta,e.shiftKey)}
 if(e.key==='+'||e.key==='=')zoom(1.2);if(e.key==='-')zoom(1/1.2)
};
$('reset').onclick=()=>{
 stopMotion();state.plan='box';bushing=true;flatLid=inside=false;clearances.simple=.2;clearances.internal=clearances.bagues=.15;setField('t',3);setField('squarePlay',0);setField('slack',.15);rebuild('profile');fields.forEach(([k,,v])=>setField(k,v));
 $('material').value='wood';$('notch').checked=true;$('numbers').checked=state.numbers=false;
 $('notice').textContent='';setAngle(55);rebuild();view('3d')
};
function download(selection=state.plan){
 const split=selection==='rings'||selection==='body';
 const doc=split?Geo.layout(model.parts.filter(p=>selection==='rings'?p.square:!p.square),config.space):sheet;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Geo.svg(doc)],{type:'image/svg+xml;charset=utf-8'}));
 const name=selection==='test'?'Essai-pivot':'Boite-charniere-'+config.w+'x'+config.d+'x'+ +model.height.toFixed(3);
 const variant=selection==='rings'?'bagues-seules':selection==='body'?'corps-sans-bagues':bushing?'avec-bagues':'simple';
 const type=config.internal?'interieures-axe-'+config.pin+'mm-passage-'+config.screw+'mm':(config.flat?'plat-':'')+variant;
 const stock=config.overhang&&selection!=='rings'?'-tenons-plus-'+config.overhang+'mm':'';
 a.download=name+'-'+config.t+'mm-'+type+stock+(selection==='both'?'-avec-test':'')+'.svg';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('justRings').onclick=()=>download('rings');
$('justBox').onclick=()=>download('body');
$('export').onclick=()=>download();
$('help').onclick=()=>{
 stopMotion();$('diagram').innerHTML=Geo.svg(Geo.plan(model,'box',config.space),true).replaceAll('id="','id="guide-');
 const {flat,internal}=config;
 const rings=flat?'7 et 8':'11 et 12';
 $('info').textContent='Encombrement fermé, charnières comprises · '+boxSize()+'. Alésages des pivots Ø '+fmt(model.hole*2,3)+' mm. '+
   (internal?pinDescription()+' et 10 vis à fournir. Passages de vis Ø '+fmt(config.screw)+' mm. Les articulations dépassent de '+fmt(model.R,3)+' mm à l’arrière.':
    flat?'Le plateau a l’épaisseur de la plaque. La hauteur du socle est mesurée sous le plateau.':'Les hauteurs se mesurent depuis la ligne de fermeture.');
 $('sandingStep').hidden=!config.overhang;
 $('sandingStep').innerHTML='<b>Prévoir le ponçage.</b> Le plan inclut '+fmt(config.overhang)+' mm à poncer sur chaque extrémité. Les dimensions indiquées sont celles de la boîte finie. Après emboîtement à sec, poncer à fleur sans entamer les parois. '+
   (internal?'Araser les deux tenons de chaque lamelle avant de poser les vis.':'Araser aussi les extrémités des pivots en conservant leur section carrée.')+' Vérifier la rotation après ponçage.';
 $('testGuide').textContent=internal?'Emboîter les deux tenons dans la plaque de test et essayer une vis entre les deux. Vérifier la tenue sans fendre la lame et tester la rotation sur un axe de Ø '+fmt(config.pin)+' mm.':
   bushing?'Découper les trois pièces de l’éprouvette. Tester le carré sur le tenon, puis faire tourner la bague dans le logement.':'Découper les deux pièces de l’éprouvette et faire tourner le tenon dans le logement.';
 $('screwStep').hidden=$('pinStep').hidden=!internal;
 if(internal){
   $('lidStep').innerHTML='<b>Préparer les deux charnières.</b> Enfiler les lames 11 à 15 sur un axe, puis 16 à 20 sur l’autre. Pour chaque groupe, alterner socle, couvercle, socle, couvercle, socle. Les trois lames du socle pointent vers le bas et les deux autres vers le haut.';
   $('baseStep').innerHTML='<b>Relier les deux dos avant de monter les flancs.</b> Poser les dos 3 et 8 à plat, faces intérieures vers le haut, découpes face à face. Laisser de la place sous les arrondis. Pour chaque groupe, engager les trois paires de tenons dans le dos 3 et les deux autres dans le dos 8 depuis l’intérieur. Vérifier l’alignement et la rotation à sec.';
   $('screwStep').innerHTML='<b>Visser depuis l’extérieur.</b> Centrer un avant-trou dans le chant de chaque lame à travers le passage du dos. Le laser ne réalise pas cet avant-trou. Adapter le foret et la vis à la matière. La profondeur totale disponible, dos compris, est de '+fmt(3*config.t)+' mm. Choisir une vis plus courte et vérifier que la tête ne recouvre pas les tenons. Visser sans forcer, six fois sur le socle et quatre fois sur le couvercle.';
   $('pinStep').innerHTML='<b>Assembler la boîte.</b> Emboîter le fond 1, la façade 2 et les flancs 4 et 5 sur le dos 3. Monter le dessus 6, la façade 7 et les flancs 9 et 10 avec le dos 8. Après essai, immobiliser chaque axe sur une seule lame extérieure du socle. Garder les lames mobiles libres.';
 }else{
   $('lidStep').innerHTML=flat?'<b>Préparer le plateau 6.</b> Orienter les deux petits tenons vers l’arrière, au-dessus du dos 3.':
     '<b>Assembler le couvercle.</b> Emboîter la façade 7, le dos 8 et les flancs 9 et 10 sur le dessus 6. Les pivots de la pièce 8 doivent dépasser de chaque côté, sous les arrondis.';
   $('ringGuide').innerHTML='<b>Poser les bagues '+rings+'.</b> Emboîter chaque bague '+(config.overhang?'à fleur du flanc en laissant dépasser le tenon ':'à fleur du tenon ')+(flat?'du plateau 6':'de la traverse 8')+'. Elle doit tourner avec lui. Si nécessaire après essai, coller uniquement le carré au tenon. Garder la périphérie libre.';
   $('baseStep').innerHTML='<b>Monter le socle.</b> Placer la façade 2 et le dos 3 sur le fond 1. Engager '+(bushing?'les deux bagues montées sur leurs tenons':'les pivots')+' dans les trous des flancs 4 et 5 avant de refermer les côtés.';
 }
 $('guide').showModal()
};
$('example').onclick=()=>{
 const mode=bushing;$('guide').close();$('reset').click();chooseMode({rings:mode});$('material').value='wood4';setField('t',4);rebuild('profile');
 for(const [k,v] of Object.entries({w:79.7,d:60,h:58.5,l:20}))setField(k,v);
 rebuild();view('3d')
};
$('close').onclick=()=>$('guide').close();
$('guide').onclick=e=>{if(e.target===$('guide')&&e.clientX<$('guide').getBoundingClientRect().left)$('guide').close()};
new ResizeObserver(()=>draw()).observe(stage);
fill($('angle'));rebuild();view('3d');
// Liens directs vers les variantes. Le bouton Réinitialiser conserve sa fonction.
const preset=new URLSearchParams(location.search);
if(preset.get('couvercle')==='plat'){
 chooseMode({flat:true,rings:preset.get('pivot')!=='simple'})
}else if(preset.get('charnieres')==='interieures'){
 chooseMode({inner:true});setAngle(90,false);view(preset.get('vue')==='dos'?'back':'3d')
}

// L’historique peut restaurer les champs sans déclencher « change ».
// Conserver les cotes, le type de pivot et l’angle ensemble lors d’un retour du portail.
function rememberBox(){
 const box={...config,inside,rings:bushing,plan:state.plan,numbers:state.numbers,angle:state.view==='back'&&state.angle===0?previousAngle:state.angle,clearances:{...clearances}};
 try{history.replaceState({...history.state,box},'')}catch{}
}
document.getElementById('menu-boites').addEventListener('click',event=>{
 if(event.target.closest('a'))rememberBox();
});
window.addEventListener('pageshow',event=>{
 if(event.persisted)return;
 const box=history.state?.box;
 if(!box)return;
 setTimeout(()=>{
   stopMotion();view('3d');
   state.plan=planOptions.some(b=>b.dataset.plan===box.plan)?box.plan:'box';
   flatLid=!!box.flat;inside=!!box.inside;bushing=box.rings??box.bushing;
   Object.assign(clearances,box.clearances);setField('pin',box.pin??3);
   for(const k of ['t','slack','squarePlay'])setField(k,box[k]);
   rebuild('profile');
   setField('screw',box.screw??2.2);setField('ring',box.ring);rebuild();
   setField('ear',box.ear);rebuild();
   for(const [k] of fields)if(box[k]!=null)setField(k,box[k]);
   $('material').value=box.color;$('notch').checked=box.notch;
   $('numbers').checked=state.numbers=box.numbers;
   $('notice').textContent='';setAngle(box.angle);rebuild();view('3d')
 },0);
});
