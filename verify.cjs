const G=require('./boite-charniere/geometry.js'), assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const earcut=vm.runInNewContext(fs.readFileSync('boite-charniere/earcut.js','utf8')+';earcut');
const defaultBox={w:120,d:88,h:54,l:22,t:3,play:.05,slack:.2,burn:.085,pitch:3,space:3,notch:true};
const sampleBox={...defaultBox,w:79.7,d:60,h:58.5,l:20,t:4};
let tested=0;
function checkLayout(s,space){
 const gap=space-1e-6;
 let boxes=s.items.map(({x,y,p})=>[x+p.box.a,y+p.box.b,p.box.w,p.box.h]);
 for(const [i,[x,y,w,h]] of boxes.entries()){
   assert(x>0&&y>0&&x+w<s.W&&y+h<s.H);
   for(const [u,v,a,b] of boxes.slice(0,i))assert(x+w+gap<=u||y+h+gap<=v||u+a+gap<=x||v+b+gap<=y)
 }
}
function check(o){
 tested++;
 const m=G.make(o),s=G.plan(m,'box',o.space),raw=G.svg(s);
 const count=o.bushing?2:0;
 assert.equal(m.parts.length,10+count);
 assert.equal(m.sample.length,o.bushing?3:2);
 const test=G.plan(m,'test',o.space),coupon=G.svg(test);
 const both=G.plan(m,'both',o.space);
 for(const [sheet,parts] of [[s,m.parts],[test,m.sample],[both,[...m.parts,...m.sample]]]){
   const svg=G.svg(sheet);
   assert.equal(sheet.items.length,parts.length);
   assert.equal(new Set(sheet.items.map(item=>item.id)).size,parts.length);
   assert.equal((svg.match(/id="piece-/g)||[]).length,parts.length);
   assert.equal((G.svg(sheet,true).match(/<text /g)||[]).length,parts.length);
   assert(!/NaN|undefined|Infinity|<text/.test(svg));
   for(const {p,id} of sheet.items)assert.equal(p,parts[id-1]);
   checkLayout(sheet,o.space)
 }
 assert.equal((coupon.match(/<rect /g)||[]).length,count/2);
 assert.equal((coupon.match(/<circle /g)||[]).length,1+count/2);
 assert.equal((raw.match(/<rect /g)||[]).length,count);
 if(o.bushing){
   assert(Math.abs(m.R*2-o.ear)<1e-8);
   assert(Math.abs(m.hole-o.ring/2-o.slack)<1e-8);
   assert(m.R-m.hole>=o.t*.7-1e-8);
   assert.deepEqual(m.parts.slice(10).map(p=>p.origin),[0,o.w-o.t]);
   for(const p of [m.parts[10],m.parts[11],m.sample[2]]){
     assert(p.lid&&p.plane==='yz');
     assert.equal(p.radius,o.ring/2);
     assert(Math.abs(p.outer-o.burn-p.radius)<1e-8);
     assert(Math.abs(p.cutSide+2*o.burn-o.t-2*o.fit)<1e-8);
     assert(p.radius-(o.t/2+o.fit)*Math.SQRT2>=o.t/2-1e-8);
     const flat=p.p.concat(p.square).flat(),holes=[p.p.length];
     assert(earcut.deviation(flat,holes,2,earcut(flat,holes))<1e-7);
   }
   assert(raw.includes('width="'+ +(o.t+2*o.fit-2*o.burn).toFixed(5)+'"'));
   assert(raw.indexOf('<rect ')<raw.indexOf('id="contours"'));
 }

 assert.equal((raw.match(/<path /g)||[]).length,10);assert.equal((raw.match(/<circle /g)||[]).length,2+count);
 assert(!/NaN|undefined|Infinity|<text/.test(raw));
 for(let p of m.parts.concat(m.sample)){
   for(let poly of [p.p,p.contour]){
     const flat=poly.flat(),tris=earcut(flat);
     assert(earcut.deviation(flat,null,2,tris)<1e-6,p.name);
     assert(G.area(poly)>0);
     for(let i=0;i<poly.length;i++){
       let a=poly[i],b=poly[(i+1)%poly.length];
       assert(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-7)
     }
   }
   for(let [x,y,r] of p.bores)assert(Math.abs(r+o.burn-m.hole)<1e-6)
 }
 // Rotation du flanc autour de l'axe du palier et passage contre la traverse.
 for(let deg=0;deg<=110;deg++){
   let c=Math.cos(deg*Math.PI/180),z=Math.sin(deg*Math.PI/180);
   for(let [x,y] of m.parts[8].p){
     let u=x*c-y*z,v=x*z+y*c;
     // Enveloppe extérieure du flanc réel à la hauteur v.
     if(v< -1e-7){
       let lo=Infinity,wall=m.parts[3].p;
       for(let i=0;i<wall.length;i++){
         let [a,b]=wall[i],[d,e]=wall[(i+1)%wall.length];
         if((b>v)!==(e>v))lo=Math.min(lo,a+(d-a)*(v-b)/(e-b));
       }
       assert(u<lo-1e-6,JSON.stringify({deg,x,y,u,v,lo}));
     }
     assert(Math.hypot(u,v)>m.R+.1)
   }
   for(let x of [-o.t/2,o.t/2])for(let y of [-o.t/2,o.t/2]){
     let u=x*c-y*z,v=x*z+y*c;
     assert(Math.hypot(u,v)<m.hole&&u<o.t)
   }
 }
}
check(defaultBox);check(sampleBox);
for(let t of [2,2.01,2.75,3,3.98,4,5,5.75,6])for(let pitch of [1.5,3,6])for(let burn of [0,.2])for(let small of [true,false]){
 const ceil=x=>Math.ceil(x*10)/10;
 check({...defaultBox,t,pitch,burn,slack:small?.6:.05,play:small?.2:0,w:small?ceil(Math.max(40,t*10)):360,d:small?ceil(Math.max(40,t*12)):300,h:small?ceil(Math.max(20,6.5*t)):180,l:small?ceil(Math.max(12,5*t)):100,notch:small})
}
for(const o of [defaultBox,sampleBox])check({...o,...G.defaults(o.t)});
for(let t of [2,2.01,2.75,3,3.98,4,5,5.75,6])for(let pitch of [1.5,3,6])for(let burn of [0,.2])for(let small of [true,false]){
 const o={...defaultBox,t,pitch,burn,...G.defaults(t),slack:small?.6:.05,play:small?.2:0,fit:small?.2:0};
 for(let extreme of [0,1]){
   o.ring=G.limits(o).ring[extreme];
   o.ear=G.limits(o).ear[extreme];
   const bounds=G.limits(o);
   for(const k of ['w','d','h','l'])o[k]=small?Math.ceil(bounds[k][0]*10-1e-8)/10:bounds[k][1];
   check(o)
 }
}
assert.throws(()=>G.make({...defaultBox,...G.defaults(3),ring:4}));
assert.throws(()=>G.make({...defaultBox,...G.defaults(3),ear:8}));
// Intersection d'une section mobile avec une zone matérielle du socle.
// Une arête en contact à la fermeture est autorisée.
function intersects(poly,y0,y1,z0,z1){
 for(const [axis,limit,sign] of [[0,y0,1],[0,y1,-1],[1,z0,1],[1,z1,-1]]){
   const out=[];
   for(let i=0;i<poly.length;i++){
     const a=poly[i],b=poly[(i+1)%poly.length];
     const u=(a[axis]-limit)*sign-1e-7,v=(b[axis]-limit)*sign-1e-7;
     if(u>0)out.push(a);
     if((u>0)!==(v>0))out.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)));
   }
   if(!out.length)return false;
   poly=out
 }
 return Math.abs(G.area(poly))>1e-9
}
function checkNew(o){
 tested++;
 const m=G.make(o),n=o.internal?20:o.bushing?8:6;
 const k=o.bushing?3:2;
 assert.equal(m.parts.length,n);
 assert.equal(m.sample.length,k);
 for(const [mode,count] of [['box',n],['both',n+k],['test',k]]){
   const sheet=G.plan(m,mode,o.space),raw=G.svg(sheet);
   checkLayout(sheet,o.space);
   assert.equal((raw.match(/id="piece-/g)||[]).length,count);
   assert.equal((G.svg(sheet,true).match(/<text /g)||[]).length,count);
   assert(!/NaN|undefined|Infinity|<text/.test(raw));
   if(o.internal){
     const num=mode==='box'?10:mode==='test'?1:11;
     assert.equal((raw.match(/<rect /g)||[]).length,2*num);
     assert.equal((raw.match(/<circle /g)||[]).length,2*num)
   }
 }
 for(const p of [...m.parts,...m.sample]){
   for(const poly of [p.p,p.contour]){
     const flat=poly.flat();
     assert(G.area(poly)>0&&earcut.deviation(flat,null,2,earcut(flat))<1e-6,p.name)
   }
   const loops=[p.p];
   for(const [y,z,r] of p.holes){
     const c=[];G.arc(c,y,z,r,0,-2*Math.PI*47/48,47);loops.push(c)
   }
   if(p.square)loops.push(p.square);
   for(const [x,y,w,h] of p.slots||[])loops.push([[x,y],[x,y+h],[x+w,y+h],[x+w,y]]);
   const indices=[],points=[];
   for(const loop of loops){if(points.length)indices.push(points.length/2);points.push(...loop.flat())}
   assert(earcut.deviation(points,indices,2,earcut(points,indices))<1e-6,p.name)
 }
 const {t}=o,plate=m.parts[5],eps=1e-7;
 const same=(a,b)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b);
 if(o.internal){
   assert.equal(m.pins.length,2);
   const screw=o.screw??Math.min(2.2,G.limits(o).screw[1]);
   for(const [wall,n] of [[m.parts[2],6],[m.parts[7],4],[m.sample[1],1]]){
     assert.equal(wall.slots.length,2*n);
     assert.equal(wall.holes.length,n);
     for(const [i,[x,z,r]] of wall.holes.entries()){
       same(r,screw/2);same(wall.bores[i][2],r-o.burn);
       const slots=wall.slots.filter(([a])=>Math.abs(a+o.play+t/2-x)<eps).sort((a,b)=>a[1]-b[1]);
       assert.equal(slots.length,2);
       const lower=slots[0][1]+slots[0][3],upper=slots[1][1];
       same(z,(lower+upper)/2);
       assert(z-r>lower&&z+r<upper);
       for(const [u,v,w,h] of slots){
         same(x,u+w/2);
         if(wall===m.sample[1])assert(v>wall.p[0][1]&&v+h<wall.p[2][1]);
         else assert(v>t-o.h&&v+h<o.l-t)
       }
     }
   }
   same(m.hole,o.pin/2+o.slack);
   for(const [i,p] of m.parts.slice(10).entries()){
     const pin=m.pins[Math.floor(i/5)],wall=m.parts[p.lid?7:2];
     assert.equal(p.lid,i%5%2===1);
     same(p.origin,pin.origin+(i%5)*(t+.3));
     same(pin.length,5*t+1.2);
     const matching=wall.slots.map((slot,j)=>j).filter(j=>Math.abs(wall.slots[j][0]+o.play-p.origin)<eps);
     assert.equal(matching.length,2);
     for(const j of matching){
       const [x,y,w,h]=wall.slots[j];
       const [a,b,c,d]=wall.mortises[j];
       same(w,t+2*o.play);same(c,w-2*o.burn);same(d,h-2*o.burn);
       same(a,x+o.burn);same(b,y+o.burn);
       for(const z of [y+o.play,y+h-o.play])assert(p.p.some(([u,v])=>Math.abs(u)<eps&&Math.abs(v-z)<eps))
     }
     const screwAxis=wall.holes.find(([x])=>Math.abs(x-p.origin-t/2)<eps);
     assert(screwAxis);
     const z=screwAxis[1];
     assert(p.p.some(([u,v],j)=>Math.abs(u-t)<eps&&Math.abs(p.p[j+1]?.[0]-t)<eps&&
       Math.min(v,p.p[j+1][1])<z&&Math.max(v,p.p[j+1][1])>z));
     same(Math.max(...p.p.map(([u])=>u)),3*t);
     assert(p.p.every(([u,v])=>v<o.l-t&&v>t-o.h));
     same(p.bores[0][2],m.hole-o.burn)
   }
   same(m.sample[1].mortises[0][2],m.parts[2].mortises[0][2])
 }else{
   assert.equal(m.pins.length,0);
   same(plate.origin,-t/2);same(m.height,o.h+t/2+m.R);
   assert.equal(m.parts.filter(p=>p.square).length,o.bushing?2:0);
   for(const x of [0,o.w])for(const y of [-t/2,t/2])
     assert(plate.p.some(([u,v])=>u===x&&v===y));
   assert(t/Math.sqrt(2)<m.hole);
   assert(m.parts[3].holes.length===1)
 }
 for(let deg=0;deg<=110;deg++){
   const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180);
   const rotate=([y,z])=>[y*c-z*s,y*s+z*c];
   if(o.internal){
     const recess=Math.abs(m.parts[2].p.find(([x,z])=>Math.abs(x-m.pins[0].origin+.3)<eps&&z<0)[1]);
     const mobile=m.parts[11].p.map(rotate);
     // Symétrie des lames et des deux dégagements de dos.
     assert(!intersects(mobile,0,t,-o.h,-recess));
     assert(!intersects(mobile,0,m.D,-o.h,-o.h+t));
     assert(!intersects(mobile,m.D-t,m.D,-o.h,0));
     const cap=[[0,0],[m.D,0],[m.D,o.l],[0,o.l]].map(rotate);
     assert(!intersects(cap,0,m.D,-o.h,0))
   }else{
     const slab=y=>[[y,-t/2],[m.D,-t/2],[m.D,t/2],[y,t/2]].map(rotate);
     assert(!intersects(slab(-t/2),t,m.D,-m.base,-t/2));
     const shoulder=plate.p[4][1];
     assert(shoulder>m.R);
     assert(!intersects(slab(shoulder),-m.R,m.D,-m.base,-t/2))
   }
 }
}
for(const t of [2,2.01,2.75,3,3.98,4,5,5.75,6])for(const small of [true,false])for(const extreme of [true,false]){
 for(const mode of [{flat:true,bushing:false},{flat:true,bushing:true},{internal:true,bushing:false,pin:extreme?4:2}]){
   const o={...defaultBox,...G.defaults(t),t,...mode,pitch:small?6:1.5,burn:extreme?.2:0,slack:extreme?.6:.05,play:extreme?.2:0,space:small?1:10,notch:small};
   if(o.internal)o.screw=G.limits(o).screw[extreme?1:0];
   const bounds=G.limits(o);
   for(const key of ['w','d','h','l'])o[key]=small?Math.ceil(bounds[key][0]*10-1e-8)/10:bounds[key][1];
   checkNew(o)
 }
}
checkNew({...defaultBox,internal:true,pin:3,slack:.15});
for(const t of [2,2.1,2.75,3,3.98,4,5,6]){
 const o={...defaultBox,t,internal:true,pin:3,slack:.15,play:.2};
 for(let k=12;k<=Math.round(G.limits(o).screw[1]*10);k++){
   o.screw=k/10;
   const limits=G.limits(o);
   o.l=Math.ceil(limits.l[0]*10-1e-8)/10;
   o.h=Math.ceil(limits.h[0]*10-1e-8)/10;
   checkNew(o);
   assert.throws(()=>G.make({...o,l:o.l-.1}));
   assert.throws(()=>G.make({...o,h:o.h-.1}))
 }
}
for(const screw of [0,1.1,2.5,NaN])assert.throws(()=>G.make({...defaultBox,internal:true,pin:3,screw}));
checkNew({...sampleBox,flat:true,...G.defaults(4)});
assert.throws(()=>G.make({...defaultBox,flat:true,internal:true}));
assert.throws(()=>G.make({...defaultBox,internal:true,pin:6}));
// Le dépassement ne déplace ni les assemblages ni les cadres de référence.
function checkOverhang(o){
 const stock=o.overhang,nominal=G.make({...o,overhang:0}),raw=G.make(o);
 const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' ≠ '+b);
 const extent=(p,axis)=>p.p.map(v=>v[axis]);
 const range=(p,axis,lo,hi)=>{near(Math.min(...extent(p,axis)),lo);near(Math.max(...extent(p,axis)),hi)};
 const {w,t}=o;
 tested++;
 for(const k of ['R','D','hole','height','base','cap','pins'])assert.deepEqual(raw[k],nominal[k]);
 for(const k of ['parts','sample'])for(const [i,p] of raw[k].entries()){
   const ref=nominal[k][i];
   for(const key of ['origin','holes','bores','slots','mortises','square','cutSide','plane','lid'])assert.deepEqual(p[key],ref[key]);
   if(p.square||(o.internal&&k==='sample'&&i===1))assert.deepEqual(p,ref);
   else assert(G.area(p.p)>G.area(ref.p),p.name);
   for(const poly of [p.p,p.contour]){
     const flat=poly.flat();
     assert(flat.every(Number.isFinite));
     assert(earcut.deviation(flat,null,2,earcut(flat))<1e-6,p.name)
   }
 }
 for(const i of [0,1,2,5,...o.flat?[]:[6,7]])range(raw.parts[i],0,-stock,w+stock);
 for(const i of [0,...o.flat?[]:[5]]){
   const ref=G.bounds(nominal.parts[i].p);
   range(raw.parts[i],1,ref.b-stock,ref.b+ref.h+stock)
 }
 for(const i of [3,4,...o.flat?[]:[8,9]]){
   const p=raw.parts[i],ref=nominal.parts[i];
   near(Math.max(...extent(p,0)),raw.D+stock);
   if(p.lid)near(Math.max(...extent(p,1)),o.l+stock);
   else near(Math.min(...extent(p,1)),-raw.base-stock);
   // Les fonds d'encoche en façade et les intervalles sont conservés.
   for(const [j,[y,z]] of ref.p.entries())if(Math.abs(y-raw.D+t)<1e-7){
     near(p.p[j][0],y);near(p.p[j][1],z)
   }
 }
 if(o.internal){
   for(const blade of [...raw.parts.slice(10),raw.sample[0]]){
     const tips=blade.p.filter(([u])=>Math.abs(u+stock)<1e-7);
     assert.equal(tips.length,4);
     for(const [,v] of tips)assert(blade.p.some(([u,z])=>Math.abs(u-t)<1e-7&&Math.abs(z-v)<1e-7))
   }
 }else{
   const pivot=raw.parts[o.flat?5:7];
   for(const x of [-stock,w+stock])for(const z of [-t/2,t/2])
     assert(pivot.p.some(([u,v])=>Math.abs(u-x)<1e-7&&v===z));
   range(raw.sample[1],0,-3*t-stock,4*t+stock);
   near(Math.max(...extent(raw.sample[0],0)),4*t+stock)
 }
 for(const mode of ['box','test','both']){
   const sheet=G.plan(raw,mode,o.space),svg=G.svg(sheet);
   checkLayout(sheet,o.space);
   assert(!/NaN|undefined|Infinity|<text/.test(svg));
   assert.notEqual(svg,G.svg(G.plan(nominal,mode,o.space)))
 }
}
for(const t of [2,3,4,6])for(const overhang of [.01,.25,.5,1,1.01,1.5,1.99,2]){
 for(const mode of [{},{...G.defaults(t)},{flat:true},{flat:true,...G.defaults(t)},{internal:true,pin:3}]){
   const o={...defaultBox,...mode,t,overhang,burn:overhang===.01?.2:.085,play:.2};
   for(const key of ['h','l','d','w'])o[key]=Math.ceil(G.limits(o)[key][0]*10-1e-8)/10;
   checkOverhang(o)
 }
}
for(const overhang of [-.01,2.01,NaN,Infinity])assert.throws(()=>G.make({...defaultBox,overhang}),RangeError);
console.log(tested+' configurations validées pour les trois plans');
