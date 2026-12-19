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
console.log(tested+' configurations validées pour les trois plans');
