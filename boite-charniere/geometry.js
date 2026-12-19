'use strict';
// Repère en mm : X de gauche à droite, Y de l'axe vers la façade, Z vertical.
// Le plan médian des pivots est Y=Z=0. Les contours sont nominaux avant burn.
const Geo=(()=>{
 const pi=Math.PI;
 function arc(p,cx,cy,r,a,b,n=40){
   for(let i=0;i<=n;i++){let u=a+(b-a)*i/n;p.push([cx+r*Math.cos(u),cy+r*Math.sin(u)])}
 }
 function clean(p){return p.filter(([x,y],i)=>{let q=p[(i+p.length-1)%p.length];return Math.hypot(x-q[0],y-q[1])>1e-6})}
 function area(p){return p.reduce((s,[x,y],i)=>{let q=p[(i+1)%p.length];return s+x*q[1]-y*q[0]},0)/2}
 function offset(p,k){
   if(!k)return p;
   const sign=Math.sign(area(p));
   function normal(a,b){let x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y);return [sign*y/l,-sign*x/l]}
   return p.map((a,i)=>{
     let u=normal(p[(i+p.length-1)%p.length],a),v=normal(a,p[(i+1)%p.length]);
     let f=k/(1+u[0]*v[0]+u[1]*v[1]);
     return [a[0]+(u[0]+v[0])*f,a[1]+(u[1]+v[1])*f];
   })
 }
 function bounds(p){
   let x=p.map(q=>q[0]),y=p.map(q=>q[1]),a=Math.min(...x),b=Math.min(...y);
   return {a,b,w:Math.max(...x)-a,h:Math.max(...y)-b}
 }
 // Jeux radiaux et jeu par face du carré, avant compensation du trait.
 function defaults(t){
   return {bushing:true,ring:Math.max(2*t+2,2.5*t),ear:4*t+2,fit:0,slack:.15}
 }
 // Une charnière intérieure comporte trois lames fixes et deux lames mobiles.
 // Le centre de l'axe est à l'aplomb du bord arrière, sur le plan de fermeture.
 // La vis entre dans le chant de la lame. Seul le dos est percé au laser.
 function maxPassage(t){return Math.min(3.2,Math.floor(t*8+1e-8)/10)}
 function hardware({t,pin=3,slack,screw=Math.min(2.2,maxPassage(t))}){
   const hole=pin/2+slack,R=hole+.8*t,relief=R+slack+.25;
   const step=t+.3,span=4*step+t;
   // Deux tenons symétriques autour de la vis. Garder du bois de chaque côté
   // du trou, y compris au jeu de mortaise maximal de 0,2 mm par face.
   const tab=relief+.6*t,tabHeight=.95*t;
   const gap=Math.max(1.5*t,2*screw+.3,screw+.8*t+.4);
   const center=tab+tabHeight+gap/2,end=tab+2*tabHeight+gap;
   const minHeight=end+1.65*t;
   return {pin,hole,R,relief,step,span,screw,center,tabHeight,tabs:[tab,end-tabHeight],end,minHeight}
 }
 function limits({t,bushing,fit=0,ring,slack,ear,flat=false,internal=false,pin=3,screw}){
   const ceil=v=>Math.ceil(v*100-1e-8)/100;
   const hinge=hardware({t,pin,slack,screw});
   const R=internal?hinge.R:bushing?ear/2:2*t;
   return {
     screw:[1.2,maxPassage(t)],
     // Au moins une demi-épaisseur entre l’angle du carré et le bord de la bague.
     ring:[ceil(Math.SQRT2*(t+2*fit)+t),4*t],
     ear:[ceil(Math.max(4*t,ring+2*slack+1.4*t)),6*t],
     w:[Math.max(40,internal?2*hinge.span+6*t:t*10),360],d:[Math.max(40,t*10+R),300],
     h:[Math.max(20,t*6.5,R+3.5*t,internal?hinge.minHeight:0),180],
     l:[Math.max(12,5*t,internal?hinge.minHeight:flat?0:R+slack+.45+2.5*t),100]
   }
 }
 const maxOverhang=2;
 function make(o){
   const {w,t,l,burn,play,slack,pitch,flat=false,internal=false,ring,ear,fit=0}=o;
   const {overhang=0}=o;
   if(!Number.isFinite(overhang)||overhang<0||overhang>maxOverhang)throw RangeError('Dépassement des tenons hors limites.');
   // La surlongueur est ajoutée à chaque extrémité, avant compensation du trait.
   // Les intervalles, les épaulements et les perçages gardent leurs cotes finies.
   const finger=t+overhang;
   const bushing=!internal&&!!o.bushing,hinge=hardware(o);
   const R=internal?hinge.R:bushing?ear/2:2*t,r=R+slack+.15,D=o.d-R,parts=[],sample=[],pins=[];
   const top=flat?-t/2:0,h=o.h-top;
   if(internal&&(flat||!Number.isFinite(hinge.pin)||hinge.pin<2||hinge.pin>4))throw Error('Combinaison de charnière incorrecte.');
   const taper=R+t;
   const range=limits(o);
   if(bushing && ( !Number.isFinite(ring) || !Number.isFinite(ear) || !Number.isFinite(fit) ||
       fit<0 || fit>.2 || ring<range.ring[0]-1e-8 || ring>range.ring[1]+1e-8 ||
       ear<range.ear[0]-1e-8 || ear>range.ear[1]+1e-8 || (!flat&&l<range.l[0]-1e-8) ||
       h<range.h[0]-1e-8 ))throw Error('Cotes de charnière incompatibles.');
   const hole=internal?hinge.hole:(bushing?ring/2:Math.SQRT2*t/2)+slack;
   if(internal&&(!Number.isFinite(hinge.screw)||hinge.screw<range.screw[0]||hinge.screw>range.screw[1]))throw Error('Diamètre de passage incompatible avec l’épaisseur.');
   if(internal&&(w<range.w[0]-1e-8||l<range.l[0]-1e-8||h<range.h[0]-1e-8))throw Error('Espace insuffisant pour les charnières intérieures.');
   const groups=internal?[w/4,3*w/4].map(x=>x-hinge.span/2):[];
   const recesses=groups.map(x=>[x-.3,x+hinge.span+.3]);
   const blades=groups.flatMap(start=>Array.from({length:5},(_,i)=>({x:start+i*hinge.step,lid:i%2===1})));
   if(o.h<6.5*t-1e-8||(!flat&&l<5*t-1e-8)||D<10*t-1e-8||w<10*t-1e-8)throw Error('Dimensions insuffisantes pour cette épaisseur.');
   // Même implantation des perçages sur les dos et sur l'éprouvette.
   function mounting(xs,lid){
     const sign=lid?1:-1;
     const holes=xs.map(x=>[x+t/2,sign*hinge.center,hinge.screw/2]);
     const slots=xs.flatMap(x=>hinge.tabs.map(z=>[
       x-play,(lid?z:-z-hinge.tabHeight)-play,t+2*play,hinge.tabHeight+2*play
     ]));
     return {holes,slots}
   }
   // Les intervalles sont communs aux deux faces d’un même assemblage.
   function joints(a,b){
     const n=Math.max(1,Math.floor(((b-a)/(pitch*t)+.25)/2));
     const step=(b-a)/(2*n+1);
     return Array.from({length:n},(_,i)=>[a+(1+2*i)*step,a+(2+2*i)*step])
   }
   function edge(p,vertical,from,to,base,move,list=[],extra=0){
     const at=(a,b)=>p.push(vertical?[b,a]:[a,b]);at(from,base);
     for(const pair of (from<to?list:list.slice().reverse())){
       let a=pair[0]-extra,b=pair[1]+extra;if(from>to)[a,b]=[b,a];
       at(a,base);at(a,base+move);at(b,base+move);at(b,base)
     }
     at(to,base)
   }
   function part(name,p,holes,plane,origin,lid,target=parts,slots=[]){
     p=clean(p);let contour=offset(p,burn);
     target.push({name,p,holes,plane,origin,lid,contour,box:bounds(contour),slots,
       mortises:slots.map(([x,y,a,b])=>[x+burn,y+burn,a-2*burn,b-2*burn]),
       bores:holes.map(([x,y,r])=>[x,y,r-burn])})
   }
   for(const lid of (flat?[false]:[false,true])){
     const rear=internal?0:lid?-t/2:t, z0=lid?0:-h-overhang,z1=lid?l+overhang:top;
     const rearFace=rear-overhang,frontFace=D+overhang;
     const zx=lid?l-t:-h+t, zOuter=lid?z1:z0;
     const a=rear+t,b=D-t, left=t,right=w-t;
     const across=joints(left,right),along=joints(a,b);
     const frontJ=joints(lid?0:zx,lid?zx:top),backJ=internal?frontJ:lid?joints(r+.3,zx):joints(zx,-taper);
     let p=[];
     edge(p,0,left,right,a,-finger,across);edge(p,1,a,b,right,finger,along);
     edge(p,0,right,left,b,finger,across);edge(p,1,b,a,left,-finger,along);
     part(lid?'Dessus':'Fond',p,[],'xy',lid?zx:-h,lid);
     for(const back of [false,true]){
       let j=back?backJ:frontJ, gap=slack+.15;
       const xs=internal&&back?blades.filter(v=>v.lid===lid).map(v=>v.x):[];
       const {holes,slots}=mounting(xs,lid);
       p=[];
       if(lid&&back&&!internal){
         // Tenons d'axe de section carrée, épaulement avec jeu latéral.
         p.push([-overhang,-t/2],[w+overhang,-t/2],[w+overhang,t/2],[right-gap,t/2],[right-gap,r+.25],[right,r+.25]);
         edge(p,1,r+.25,z1,right,finger,j)
       }else{
         if(lid) edge(p,0,left,right,0,hinge.relief,back?recesses:[]);
         else edge(p,0,left,right,zOuter,finger,across,play);
         edge(p,1,z0,z1,right,finger,j)
       }
       if(lid)edge(p,0,right,left,zOuter,-finger,across,play);
       else if(back&&internal)edge(p,0,right,left,0,-hinge.relief,recesses);
       else if(!back&&o.notch)arc(p,w/2,top,Math.min(w*.115,o.h*.24,15),0,-pi);
       if(lid&&back&&!internal){
         edge(p,1,z1,r+.25,left,-finger,j);
         p.push([left+gap,r+.25],[left+gap,t/2],[-overhang,t/2])
       }else edge(p,1,z1,z0,left,-finger,j);
       part((back?'Dos':'Façade')+(lid?(back&&!internal?' avec pivots':' du couvercle'):' du socle'),p,holes,'xz',back?rear:b,lid,parts,slots)
     }
     p=[];
     if(lid) {
       if(internal)p.push([rearFace,0],[frontFace,0]);
       else{p.push([rearFace,r]);arc(p,0,0,r,pi/2,0);p.push([frontFace,0])}
     }else edge(p,0,rearFace,frontFace,z0,finger,along,play);
     // Côté complémentaire : pousser le chant extérieur, garder le fond de chaque encoche.
     edge(p,1,z0,z1,frontFace,-finger,frontJ,play);
     if(lid){
       edge(p,0,frontFace,rearFace,z1,-finger,along,play);edge(p,1,z1,internal?0:r,rearFace,finger,backJ,play)
     }else{
       if(!internal)arc(p,0,0,R,Math.asin(top/R),pi*1.25,50);
       edge(p,1,internal?0:-taper,z0,rearFace,finger,backJ,play)
     }
     for(const x of [0,right])part('Flanc '+(x?'droit':'gauche')+(lid?' du couvercle':' du socle'),p,lid||internal?[]:[[0,0,hole]],'yz',x,lid)
   }
   if(flat){
     // Les tenons font partie du plateau. Les épaulements passent autour des oreilles.
     const a=t+slack+.15,b=w-a;
     part('Couvercle plat avec pivots',[[-overhang,-t/2],[w+overhang,-t/2],[w+overhang,t/2],[b,t/2],
       [b,r],[w,r],[w,D],[0,D],[0,r],[a,r],[a,t/2],[-overhang,t/2]],[],'xy',top,true)
   }
   if(internal){
     // Les talons des lames s'appuient sur les faces intérieures des deux dos.
     const {tabs,tabHeight,span,pin,end}=hinge;
     const reach=3*t,tip=end+.35*t;
     const profile=[[0,-R],[t,-R]];
     for(const z of tabs)profile.push([t,-z],[-overhang,-z],[-overhang,-z-tabHeight],[t,-z-tabHeight]);
     // L'épaulement repose sur le dos entre les deux tenons.
     profile.push([t,-tip],[reach,-tip],[reach,0]);
     for(let i=1;i<=16;i++){
       const a=pi*i/32;
       profile.push([reach*Math.cos(a),R*Math.sin(a)])
     }
     arc(profile,0,0,R,pi/2,1.5*pi,32);
     for(const {x,lid} of blades){
       const face=lid?profile.map(([y,z])=>[y,-z]).reverse():profile;
       part(lid?'Lame du couvercle':'Lame du socle',face,[[0,0,hole]],'yz',x,lid)
     }
     // Axes cylindriques du commerce : rendus en 3D uniquement.
     for(const x of groups){
       const p=[];arc(p,0,0,pin/2,0,2*pi*47/48,47);
       pins.push({p,holes:[],plane:'yz',origin:x,lid:false,length:span,hardware:true})
     }
     // Éprouvette limitée à une lame et au fragment de dos correspondant.
     const test=mounting([-t/2],false),bottom=-end-.8*t;
     part('Test • lame à deux tenons',profile,[[0,0,hole]],'',0,false,sample);
     part('Test • fixation vissée',[[-2*t,bottom],[2*t,bottom],[2*t,-hinge.relief],[-2*t,-hinge.relief]],
       test.holes,'',0,false,sample,test.slots);
   }
   // Les bagues sont solidaires des pivots. Leurs faces affleurent les flancs.
   function addRing(name,x,target){
     const radius=ring/2,outer=radius+burn,a=t/2+fit;
     const disc=[],contour=[];
     arc(disc,0,0,radius,0,2*pi*95/96,95);
     arc(contour,0,0,outer,0,2*pi*95/96,95);
     // Évidement de sens opposé au disque pour le maillage 3D.
     const square=[[-a,-a],[-a,a],[a,a],[a,-a]];
     target.push({name,plane:'yz',origin:x,lid:true,p:disc,contour,holes:[],bores:[],
       radius,outer,square,cutSide:2*(a-burn),box:{a:-outer,b:-outer,w:2*outer,h:2*outer}});
   }
   if(bushing){
     addRing('Bague gauche',0,parts);
     addRing('Bague droite',w-t,parts)
   }
   // Éprouvette avec le même trou, un pivot, un tenon et sa mortaise.
   if(!internal){
     const j=[[-1.5*t,1.5*t]];
     let q=[[-4*t,-3*t],[4*t+overhang,-3*t]];edge(q,1,-3*t,3*t,4*t+overhang,-finger,j,play);
     q.push([-4*t,3*t]);part('Test • palier',q,[[-t,0,hole]],'',0,false,sample);
     q=[[-3*t-overhang,-t/2],[-2*t,-t/2],[-2*t,-3*t]];edge(q,1,-3*t,3*t,3*t,finger,j);
     q.push([-2*t,3*t],[-2*t,t/2],[-3*t-overhang,t/2]);part('Test • pivot',q,[],'',0,false,sample);
     if(bushing)addRing('Test • bague',0,sample);
   }
   return {parts,sample,R,D,hole,pins,height:flat?h+R:h+l,base:h,cap:flat?t/2:l};
 }
 function plan(model,mode,gap){
   switch(mode){
     case 'box':return layout(model.parts,gap);
     case 'both':return layout([...model.parts,...model.sample],gap);
     case 'test':return layout(model.sample,gap);
     default:throw new Error('Plan de découpe inconnu');
   }
 }
 function layout(parts,gap=3){
   // Plusieurs largeurs candidates, sans rotation pour conserver le fil du bois.
   let sorted=parts.slice().sort((a,b)=>b.box.h-a.box.h),best;
   const max=Math.max(...parts.map(p=>p.box.w)),total=parts.reduce((s,p)=>s+p.box.w+gap,0);
   for(let limit=max;limit<=total+gap;limit+=Math.max(1,total/160)){
     let rows=[],items=[],W=0,H=0;
     for(let p of sorted){
       let {w,h,a,b}=p.box,row=rows.find(r=>r.x+w<=limit+1e-6);
       if(!row){row={x:0,y:H};rows.push(row);H+=h+gap}
       items.push({p,x:row.x-a+gap,y:row.y-b+gap,id:parts.indexOf(p)+1});
       W=Math.max(W,row.x+w);row.x+=w+gap
     }
     W+=2*gap;H+=gap;let score=W*H*(1+.19*Math.abs(Math.log(W/H/1.53)));
     if(!best||score<best.score)best={W,H,items,score}
   }
   return best;
 }
 const f=x=>+x.toFixed(5);
 function svg(sheet,labels=false){
   const {W,H,items}=sheet;let bores='',paths='',numbers='';
   for(const {p,x,y,id} of items){
     for(const [a,b,r] of p.bores)bores+='<circle cx="'+f(a+x)+'" cy="'+f(b+y)+'" r="'+f(r)+'"/>\n';
     for(const [a,b,w,h] of p.mortises||[]){
       bores+='<rect x="'+f(x+a)+'" y="'+f(y+b)+'" width="'+f(w)+'" height="'+f(h)+'"/>\n'
     }
     if(p.square){
       // SVG exact : un cercle extérieur et une ouverture carrée, non polygonisés.
       bores+='<rect id="carre-'+id+'" x="'+f(x-p.cutSide/2)+'" y="'+f(y-p.cutSide/2)+'" width="'+f(p.cutSide)+'" height="'+f(p.cutSide)+'"/>'+"\n";
       paths+='<circle id="piece-'+id+'" cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(p.outer)+'"><title>'+id+' · '+p.name+'</title></circle>'+"\n";
     }else paths+='<path id="piece-'+id+'" d="M'+p.contour.map(([a,b])=>f(a+x)+' '+f(b+y)).join('L')+'Z"><title>'+id+' · '+p.name+'</title></path>\n';
     if(labels)numbers+='<text font-size="'+(p.square?f(p.radius*.73):5)+'" x="'+f(x+p.box.a+p.box.w/2)+'" y="'+f(y+p.box.b+p.box.h/2)+'">'+id+'</text>'
   }
   return '<svg xmlns="http://www.w3.org/2000/svg" width="'+f(W)+'mm" height="'+f(H)+'mm" viewBox="0 0 '+f(W)+' '+f(H)+'">\n<g fill="none" stroke="#ff0000" stroke-width="0.1"><g id="perçages">'+bores+'</g>\n<g id="contours">'+paths+'</g></g>'+(labels?'<g fill="#2556a5" font-size="5" text-anchor="middle" dominant-baseline="central">'+numbers+'</g>':'')+'</svg>'
 }
 return {make,plan,layout,svg,area,bounds,arc,defaults,limits,maxOverhang};
})();
if(typeof module!=='undefined')module.exports=Geo;
