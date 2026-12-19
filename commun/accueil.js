'use strict';
let observer;
function showBoxes(items,base){
  observer?.disconnect();
  const list=document.getElementById('catalogue');
  list.replaceChildren();
  if(!items.length)list.textContent='Aucun modèle publié pour le moment.';
  for(const {folder,label} of items){
    const row=document.createElement('article');
    const hinge=folder==='boite-charniere';
    if(hinge){
      row.className='hinge';
      row.append(document.getElementById('hinge').content.cloneNode(true));
    }else{
      row.innerHTML='<h2></h2><a>Ouvrir le générateur</a>';
    }
    row.querySelector('h2').textContent=label;
    row.querySelector('a').href=new URL(folder+'/index.html',base);
    list.append(row);
    if(hinge&&typeof makeViewer==='function')preview(row);
  }
}
function preview(row){
  const c=row.querySelector('canvas'),s=row.querySelector('input'),out=row.querySelector('output');
  const o={w:120,d:88,h:54,l:22,t:3,play:.05,...Geo.defaults(3),burn:.085,pitch:3,notch:true,color:'wood'};
  const state={az:34,el:24,angle:55,zoom:1,panX:0,panY:0};
  const v=makeViewer(c);
  v.build(Geo.make(o),o);
  const draw=()=>v.draw(state);
  observer=new ResizeObserver(draw);observer.observe(c);
  s.oninput=()=>{state.angle=+s.value;out.value=s.value+'°';draw()};
  let x,y;
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY};
  c.onpointermove=e=>{
    if(!c.hasPointerCapture(e.pointerId))return;
    state.az+=(x-e.clientX)*.5;state.el=Math.max(-85,Math.min(85,state.el+(e.clientY-y)*.5));
    x=e.clientX;y=e.clientY;draw()
  };
}
