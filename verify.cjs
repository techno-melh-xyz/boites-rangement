const G=require('./boite-charniere/geometry.js'), assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const earcut=vm.runInNewContext(fs.readFileSync('boite-charniere/earcut.js','utf8')+';earcut');
const defaultBox={w:120,d:88,h:54,l:22,t:3,play:.05,slack:.2,burn:.085,pitch:3,space:3,notch:true};
const sampleBox={...defaultBox,w:79.7,d:60,h:58.5,l:20,t:4};
function check(o){
 const m=G.make(o),s=G.layout(m.parts,o.space),raw=G.svg(s);
 assert.equal(m.parts.length,10);
 assert.equal((raw.match(/<path /g)||[]).length,10);assert.equal((raw.match(/<circle /g)||[]).length,2);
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
   for(let [x,y,r] of p.bores)assert(Math.abs(r+o.burn-o.slack-Math.SQRT1_2*o.t)<1e-6)
 }
 let boxes=s.items.map(({x,y,p})=>[x+p.box.a,y+p.box.b,p.box.w,p.box.h]);
 for(const [i,[x,y,w,h]] of boxes.entries()){
   assert(x>0&&y>0&&x+w<s.W&&y+h<s.H);
   for(const [u,v,a,b] of boxes.slice(0,i))assert(x+w<u||y+h<v||u+a<x||v+b<y)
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
console.log('110 configurations validées');
