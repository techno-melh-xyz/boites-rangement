'use strict';
// Projection orthographique et tampon de profondeur en mémoire, sans WebGL.
function makeViewer(canvas){
 const ctx=canvas.getContext('2d'),PI=Math.PI;
 let meshes=[],options,buf,depth,ids,model;
 const grain=new Int8Array(512*512);
 let seed=81257;
 function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
   let v=y+1.6*Math.sin(x*PI/128+y*.032)+.7*Math.sin(x*PI/64+y*.072);
   grain[y*512+x]=Math.round(3*Math.sin(v*.43)+1.4*Math.cos(v*1.72)+2*Math.sin(v*.098)+4*(rand()-.5)-6*Math.max(0,Math.sin(v*.22))**10)
 }
 function build(m,o){
   model=m;options=o;
   meshes=m.parts.concat(m.pins).map((p,id)=>{
     let flat=p.p.slice(),starts=[],loops=[p.p];
     for(let [x,y,r] of p.holes){
       let circ=[];Geo.arc(circ,x,y,r,0,-2*PI*47/48,47);
       if(Geo.area(circ)*Geo.area(p.p)>0)circ.reverse();
       starts.push(flat.length);flat=flat.concat(circ);loops.push(circ)
     }
     for(let [x,z,w,h] of p.slots||[]){
       const slot=[[x,z],[x,z+h],[x+w,z+h],[x+w,z]];
       starts.push(flat.length);flat=flat.concat(slot);loops.push(slot)
     }
     if(p.square){
       starts.push(flat.length);flat=flat.concat(p.square);loops.push(p.square)
     }
     const idx=earcut(flat.flat(),starts),n=flat.length,verts=[],faces=[];
     for(let s of [0,p.length??o.t])for(let [u,v] of flat){
       let d=p.origin+s,a=p.plane==='xy'?[u,v,d]:p.plane==='xz'?[u,d,v]:[d,u,v];
       verts.push([...a,u,v])
     }
     let normal=p.plane==='xy'?[0,0,1]:p.plane==='xz'?[0,1,0]:[1,0,0];
     for(let i=0;i<idx.length;i+=3)for(let k of [0,n]){
       faces.push([idx[i]+k,idx[i+1]+k,idx[i+2]+k,normal.map(a=>k?a:-a),false])
     }
     let start=0;
     for(let loop of loops){
       for(let i=0;i<loop.length;i++){
         let a=start+i,b=start+(i+1)%loop.length,A=verts[a],B=verts[b];
         let x=B[0]-A[0],y=B[1]-A[1],z=B[2]-A[2],len=Math.hypot(x,y,z),[u,v,w]=normal;
         let f=Math.sign(Geo.area(p.p))*(p.plane==='xz'?-1:1)/len;
         let N=[(y*w-z*v)*f,(z*u-x*w)*f,(x*v-y*u)*f];
         faces.push([a,b,a+n,N,true],[a+n,b,b+n,N,true])
       }
       start+=loop.length
     }
     return {verts,faces,p,id}
   })
 }
 function draw(state,quick=false){
   let rect=canvas.getBoundingClientRect(),width=rect.width,height=rect.height;
   if(!width||!height||!meshes.length)return;
   let ratio=Math.min(quick?1.05:2.1,Math.sqrt((quick?540000:2600000)/(width*height)));
   let W=Math.round(width*ratio),H=Math.round(height*ratio);
   if(W<1||H<1)return;
   if(canvas.width!==W||canvas.height!==H||!buf){
     canvas.width=W;canvas.height=H;
     buf=ctx.createImageData(W,H);depth=new Float32Array(W*H);ids=new Uint8Array(W*H)
   }
   depth.fill(-1e8);ids.fill(0);const data=buf.data;data.fill(0);
   let a=state.az*PI/180,e=state.el*PI/180,ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
   const C=Math.cos(state.angle*PI/180),S=Math.sin(state.angle*PI/180),o=options;
   function project(x,y,z){return [x*ca-y*sa,(x*sa+y*ca)*se-z*ce,(x*sa+y*ca)*ce+z*se]}
   let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
   for(let m of meshes){
     m.v=m.verts.map(([x,y,z,u,v])=>{
       if(m.p.lid)[y,z]=[y*C-z*S,y*S+z*C];
       let [X,Y,Z]=project(x,y,z);
       minX=Math.min(minX,X);maxX=Math.max(maxX,X);minY=Math.min(minY,Y);maxY=Math.max(maxY,Y);
       return [X,Y,Z,u*4+33*m.id,v*4+m.id*78,z]
     })
   }
   // Garder le socle immobile pendant le mouvement, y compris à pleine ouverture.
   if(state.moving){
     for(let deg=0;deg<=110;deg+=2){
       const c=Math.cos(deg*PI/180),s=Math.sin(deg*PI/180);
       for(let x of [0,o.w])for(let y of [-model.R,model.D])for(let z of [-model.R,model.cap]){
         let [X,Y]=project(x,y*c-z*s,y*s+z*c);
         minX=Math.min(minX,X);maxX=Math.max(maxX,X);minY=Math.min(minY,Y);maxY=Math.max(maxY,Y);
       }
     }
   }
   let scale=Math.min(W*.78/(maxX-minX),H*.88/(maxY-minY))*state.zoom;
   let ox=(W-scale*(maxX+minX))/2+state.panX*ratio,oy=(H-scale*(maxY+minY))/2+state.panY*ratio;
   const palette=o.color==='pmma'?[170,208,225]:o.color==='isorel'?[202,151,99]:[240,201,146];
   const edge=o.color==='pmma'?[76,117,146]:[120,69,34];
   for(let m of meshes){
     for(let v of m.v){v[0]=ox+scale*v[0];v[1]=oy+scale*v[1]}
     for(let [i,j,k,[nx,ny,nz],cut] of m.faces){
       if(m.p.lid)[ny,nz]=[ny*C-nz*S,ny*S+nz*C];
       if((nx*sa+ny*ca)*ce+nz*se<.000001)continue;
       let A=m.v[i],B=m.v[j],F=m.v[k],x=A[0],y=A[1];
       let x0=Math.max(0,Math.ceil(Math.min(x,B[0],F[0]))),x1=Math.min(W-1,Math.floor(Math.max(x,B[0],F[0])));
       let y0=Math.max(0,Math.ceil(Math.min(y,B[1],F[1]))),y1=Math.min(H-1,Math.floor(Math.max(y,B[1],F[1])));
       let bx=B[0]-x,by=B[1]-y,fx=F[0]-x,fy=F[1]-y,det=bx*fy-by*fx;
       if(Math.abs(det)<.000001)continue;
       let light=.855+.25*nz+.118*ny-.103*nx;
       let col=m.p.hardware?[155,166,181]:cut?edge:palette;
       if(m.p.square&&!cut)col=palette.map(value=>value*1.12);
       if(cut)light+=.035;
       let red=light*col[0],green=light*col[1],blue=light*col[2];
       let id=1+m.id*2+(cut?1:0);
       for(let Y=y0;Y<=y1;Y++){
         let b=((x0-x)*fy-(Y-y)*fx)/det,c=((Y-y)*bx-(x0-x)*by)/det;
         for(let X=x0,q=Y*W+x0;X<=x1;X++,q++,b+=fy/det,c-=by/det){
           if(b<-.00001||c<-.00001||b+c>1.00001)continue;
           let z=A[2]+b*(B[2]-A[2])+c*(F[2]-A[2]);if(z<depth[q])continue;
           depth[q]=z;ids[q]=id;
           let u=A[3]+b*(B[3]-A[3])+c*(F[3]-A[3]),v=A[4]+b*(B[4]-A[4])+c*(F[4]-A[4]);
           let g=m.p.hardware||o.color==='pmma'?0:grain[((v&511)<<9)+(u&511)]*(cut?.55:1);
           let f=1;
           if(!cut){
             let d=m.p.plane==='xy'?Math.min(u/4-8.25*m.id,o.w-u/4+8.25*m.id,v/4-19.5*m.id,model.D-v/4+19.5*m.id):Math.min((v-78*m.id)/4+(m.p.lid?0:o.h), (m.p.lid?model.cap:0)-(v-78*m.id)/4);
             let inside=(m.id===0&&nz>0)||(m.id===5&&ny*S-nz*C>0)||(m.p.plane==='yz'&&(m.p.origin===0?nx>0:nx<0))||(m.p.plane==='xz'&&(m.p.origin>o.d/2?ny*C*(m.p.lid?1:0)+(m.p.lid?nz*S:ny)<0:(m.p.lid?ny*C+nz*S:ny)>0));
             if(inside)f=.90-.21*Math.max(0,1-Math.max(0,d-o.t)/15)**2;
             f*=.985+.025*(A[5]+b*(B[5]-A[5])+c*(F[5]-A[5]))/o.h
           }
           data[q*4]=(red+g)*f;data[q*4+1]=(green+g)*f;data[q*4+2]=(blue+g)*f;data[q*4+3]=255
         }
       }
     }
   }
   for(let q=W+1;q<ids.length-W-1;q++)if(ids[q]&&(ids[q]!==ids[q-1]||ids[q]!==ids[q-W]||depth[q]-depth[q-1]>1.6||depth[q]-depth[q-W]>1.6)){
     data[q*4]*=.75;data[q*4+1]*=.68;data[q*4+2]*=.62
   }
   ctx.putImageData(buf,0,0);
   ctx.save();ctx.globalCompositeOperation='destination-over';
   if(se>.03){
     ctx.filter='blur('+Math.min(W,H)*.026+'px)';ctx.fillStyle='rgba(47,39,25,.23)';ctx.beginPath();
     for(const [x,y] of [[0,o.internal?0:o.t],[o.w,o.internal?0:o.t],[o.w,model.D],[0,model.D]]){
       let [u,v]=project(x+2,y-2,-model.base);ctx.lineTo(ox+u*scale,oy+v*scale+ratio*4)
     }ctx.closePath();ctx.fill()
   }
   ctx.restore();
   if(state.numbers){
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+13*ratio+'px sans-serif';
     for(let m of meshes){
       if(m.p.hardware)continue;
       let qx=0,qy=0,n=0;
       for(let q=0;q<ids.length;q+=13)if((ids[q]-1>>1)===m.id){qx+=q%W;qy+=Math.floor(q/W);n++}
       if(n<50)continue;
       let x=qx/n,y=qy/n;
       ctx.fillStyle='#174ec0';ctx.beginPath();ctx.arc(x,y,11*ratio,0,PI*2);ctx.fill();ctx.fillStyle='white';ctx.fillText(m.id+1,x,y)
     }
   }
 }
 return {build,draw}
}
