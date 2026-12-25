(()=>{'use strict';
const canvas=document.getElementById('canvas'),ctx=canvas.getContext('2d',{alpha:false});
let W,H,dpr=1,mouse={x:0,y:0,down:false,button:0,px:0,py:0},tool='raise',levels=5,elevation=18,brush=18;
let camX=0,camY=0,zoom=1,orbit=.68,time=0,rayleigh=true,sunElevation=.62,ibl=true,iblIntensity=.75,crepuscular=true,rayIntensity=.38;
const N=128,cells=new Float32Array(N*N),detail=new Uint8Array(N*N);
function rndNoise(x,y){return Math.sin(x*.071+y*.053)*.55+Math.sin(x*.161-y*.137)*.31+Math.cos((x+y)*.033)*.8+Math.sin(x*.029)*.45}
function reset(){for(let y=0;y<N;y++)for(let x=0;x<N;x++){let dx=(x-N*.5)/N,dy=(y-N*.5)/N,r=Math.sqrt(dx*dx+dy*dy);let h=.38+rndNoise(x,y)*.32-Math.max(0,r-.28)*1.7+Math.max(0,.38-r)*.48;cells[y*N+x]=h*.9+.18}updateLevels()}function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0);if(innerWidth<720)document.body.classList.add('mobile')}addEventListener('resize',resize);resize();reset();
function clamp(v,a,b){return v<a?a:v>b?b:v}function idx(x,y){return y*N+x}function point(x,y,z){const dx=x-camX,dy=y-camY,rx=dx*Math.cos(orbit)-dy*Math.sin(orbit),ry=dx*Math.sin(orbit)+dy*Math.cos(orbit);const scale=Math.min(W,H)*.0065*zoom;return{x:W*.5+rx*scale,y:H*.58+(ry*.48-z*.22)*scale,s:scale}}
function updateLevels(){detail.fill(0);for(let y=0;y<N;y++)for(let x=0;x<N;x++){let dx=Math.abs(x-N/2),dy=Math.abs(y-N/2),d=Math.max(dx,dy);let lvl=0;if(d<N*.42)lvl=1;if(d<N*.32)lvl=2;if(d<N*.22)lvl=3;if(d<N*.12)lvl=4;detail[idx(x,y)]=lvl}}
function terrainPoint(gx,gy){let ix=clamp(gx+N*.5|0,0,N-1),iy=clamp(gy+N*.5|0,0,N-1);return point(gx,gy,cells[idx(ix,iy)]*elevation)}
let splat=true;let paintBiome=0;
function smooth(v){v=clamp(v,0,1);return v*v*(3-2*v)}
function solarDirection(){let azimuth=orbit+.18;return{x:Math.cos(azimuth)*.55,y:Math.sin(azimuth)*.55,z:clamp(.28+sunElevation*.72,0,1)}}
function terrainSlope(gx,gy){
  let ix=clamp(gx+N*.5|0,1,N-2),iy=clamp(gy+N*.5|0,1,N-2);
  let c=cells[idx(ix,iy)],lx=cells[idx(ix-1,iy)],rx=cells[idx(ix+1,iy)],uy=cells[idx(ix,iy-1)],dy=cells[idx(ix,iy+1)];
  return Math.hypot((rx-lx)*.5,(dy-uy)*.5);
}
function biomeWeights(gx,gy){
  let ix=clamp(gx+N*.5|0,0,N-1),iy=clamp(gy+N*.5|0,0,N-1),h=cells[idx(ix,iy)],s=terrainSlope(gx,gy);
  let rock=smooth((s-.018)/.075),snow=smooth((h-.78)/.09),sand=smooth((.30-h)/.08);
  if(paintBiome===1)rock=1;else if(paintBiome===2)snow=1;else if(paintBiome===3)sand=1;
  if(paintBiome===0){
    let grass=1-Math.max(rock,snow,sand)*.72;
    let sum=grass+rock+snow+sand;return[grass/sum,rock/sum,snow/sum,sand/sum];
  }
  let weights=[0,0,0,0];weights[paintBiome===1?1:paintBiome===2?2:3]=1;return weights;
}
function splatColor(gx,gy){
  if(!splat)return '#789387';
  let w=biomeWeights(gx,gy),grain=(Math.sin(gx*12.9898+gy*78.233)*43758.5453)%1;
  if(grain<0)grain=-grain;
  let layers=[[74,112,67],[126,119,98],[214,218,205],[183,159,104]];
  let shade=(grain-.5)*7;
  let r=0,g=0,b=0;for(let i=0;i<4;i++){r+=w[i]*layers[i][0];g+=w[i]*layers[i][1];b+=w[i]*layers[i][2]}
  r+=shade;g+=shade*.7;b+=shade*.35;
  if(ibl){
   let ix=clamp(gx+N*.5|0,1,N-2),iy=clamp(gy+N*.5|0,1,N-2);
   let lx=cells[idx(ix-1,iy)],rx=cells[idx(ix+1,iy)],uy=cells[idx(ix,iy-1)],dy=cells[idx(ix,iy+1)];
   let sx=lx-rx,sy=uy-dy,sz=.42,nLen=Math.hypot(sx,sy,sz)||1;
   let nx=sx/nLen,ny=sy/nLen,nz=sz/nLen;
   let skyDir=solarDirection(),ndl=Math.max(0,nx*skyDir.x+ny*skyDir.y+nz*skyDir.z);
   let half=Math.hypot(nx-skyDir.x,ny-skyDir.y,nz-skyDir.z)||1;
   let reflection=Math.pow(clamp(1-half*.5,0,1),18*(1.35-w[1]*.25));
   let diffuse=.72+iblIntensity*.36*ndl;
   r*=diffuse*(.96+.04*sunElevation);g*=diffuse*(.98+.04*sunElevation);b*=diffuse*(1+.02*sunElevation);
   let spec=iblIntensity*reflection*(w[1]*.65+w[2]*.25+w[3]*.18);
   r+=245*spec*.38;g+=235*spec*.48;b+=210*spec*.62;
  }
  return`rgb(${clamp(r,0,255)|0},${clamp(g,0,255)|0},${clamp(b,0,255)|0})`;
}
function drawLevel(l){let step=2**(levels-l);if(step>32)step=32;for(let gy=-N/2-camY%step;gy<N/2-camY%step;gy+=step){for(let gx=-N/2-camX%step;gx<N/2-camX%step;gx+=step){let a=terrainPoint(gx,gy),b=terrainPoint(gx+step,gy),c=terrainPoint(gx+step,gy+step),d=terrainPoint(gx,gy+step);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.closePath();ctx.fillStyle=splatColor(gx,gy);ctx.globalAlpha=.86+(levels-l)*.025;ctx.fill();ctx.globalAlpha=1}}}
function render(){ctx.fillStyle='#111820';ctx.fillRect(0,0,W,H);
 let sky=ctx.createLinearGradient(0,0,0,H*.68);
 if(rayleigh){
  let zenithBlend=clamp(sunElevation*.55+.15,0,1),horizon=clamp(1-sunElevation*.7,0,1);
  sky.addColorStop(0,`rgb(${35+20*horizon|0},${78+35*zenithBlend|0},${155+60*zenithBlend|0})`);
  sky.addColorStop(.62,`rgb(${92+75*horizon|0},${132+65*horizon|0},${190-25*horizon|0})`);
  sky.addColorStop(1,`rgb(${205+35*horizon|0},${178+18*horizon|0},${137+10*horizon|0})`);
 }else{sky.addColorStop(0,'#263343');sky.addColorStop(.7,'#718176');sky.addColorStop(1,'#a4a799')}
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,H*.62);
 if(rayleigh){
  let sunX=W*(.24+sunElevation*.52),sunY=H*(.28-sunElevation*.16),r=Math.max(10,Math.min(W,H)*.022);
  let halo=ctx.createRadialGradient(sunX,sunY,0,sunX,sunY,r*4);halo.addColorStop(0,'rgba(255,244,210,.72)');halo.addColorStop(.18,'rgba(255,220,150,.24)');halo.addColorStop(1,'rgba(255,190,110,0)');ctx.fillStyle=halo;ctx.beginPath();ctx.arc(sunX,sunY,r*4,0,7);ctx.fill();
 }
 // soft distant contour bands
ctx.globalAlpha=.12;ctx.strokeStyle='#d9e3dc';ctx.lineWidth=1;for(let i=0;i<7;i++){ctx.beginPath();ctx.ellipse(W*.5,H*.48-i*18,W*.45-i*28,H*.16-i*5,-.05,Math.PI*1.05,Math.PI*1.95);ctx.stroke()}ctx.globalAlpha=1;
for(let l=0;l<levels;l++)drawLevel(l);
 // level ring overlays
ctx.save();ctx.translate(W*.5,H*.58);ctx.strokeStyle='rgba(224,239,230,.16)';ctx.lineWidth=1;for(let l=0;l<levels;l++){let r=(l+1)*(Math.min(W,H)*.055)*zoom;ctx.beginPath();ctx.ellipse(0,0,r,r*.55,0,0,7);ctx.stroke()}ctx.restore();
 // cursor brush
if(mouse.x||mouse.y){ctx.beginPath();ctx.arc(mouse.x,mouse.y,brush*zoom,0,7);ctx.strokeStyle=paintBiome?'rgba(255,220,175,.95)':tool==='raise'?'rgba(205,230,211,.9)':'rgba(238,190,169,.9)';ctx.lineWidth=1.5;ctx.stroke()}
}
function sculpt(){if(!mouse.down||mouse.button!==0)return;let cx=(mouse.x-W*.5)/(Math.min(W,H)*.0065*zoom)+camX,cy=((mouse.y-H*.58)/(Math.min(W,H)*.0065*zoom*.48)+camY);let gx=Math.round(cx+N*.5),gy=Math.round(cy+N*.5);for(let y=Math.max(0,gy-brush);y<Math.min(N,gy+brush);y++)for(let x=Math.max(0,gx-brush);x<Math.min(N,gx+brush);x++){let d=Math.hypot(x-gx,y-gy);if(d<brush){let f=(1-d/brush)*.007*(elevation/18);let i=idx(x,y);cells[i]+=tool==='raise'?f:-f}}}
function loop(){time++;sculpt();render();requestAnimationFrame(loop)}reset();loop();
function setPointer(e){mouse.px=mouse.x;mouse.py=mouse.y;mouse.x=e.clientX;mouse.y=e.clientY}
canvas.addEventListener('pointerdown',e=>{mouse.down=true;mouse.button=e.button;setPointer(e);canvas.setPointerCapture(e.pointerId);canvas.style.cursor=e.button===2?'grabbing':'crosshair'});canvas.addEventListener('pointermove',e=>{setPointer(e);if(mouse.down&&mouse.button===2){camX-= (mouse.x-mouse.px)/40/zoom;camY-= (mouse.y-mouse.py)/40/zoom}else if(mouse.down&&e.shiftKey){orbit+=(mouse.x-mouse.px)*.004}});canvas.addEventListener('pointerup',()=>{mouse.down=false;canvas.style.cursor='grab'});canvas.addEventListener('pointerleave',()=>mouse.down=false);canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*(e.deltaY>0?.9:1.1),.55,2.5)}, {passive:false});
document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;document.querySelectorAll('.tool').forEach(x=>x.classList.toggle('active',x===b))});
document.querySelectorAll('[data-biome]').forEach(b=>b.onclick=()=>{paintBiome=+b.dataset.biome;splat=paintBiome===0?true:splat;document.querySelectorAll('[data-biome]').forEach(x=>x.classList.toggle('active',x===b))});
document.getElementById('textureToggle').oninput=e=>{splat=e.target.checked};
document.getElementById('rayleighToggle').oninput=e=>{rayleigh=e.target.checked};
document.getElementById('sunElev').oninput=e=>{sunElevation=+e.target.value/100;document.getElementById('sunOut').textContent=sunElevation<.35?'Low':sunElevation<.72?'Mid':'High'};
document.getElementById('iblToggle').oninput=e=>{ibl=e.target.checked};
document.getElementById('iblStrength').oninput=e=>{iblIntensity=+e.target.value/100;document.getElementById('iblOut').textContent=Math.round(iblIntensity*100)+'%'};
const detailEl=document.getElementById('detail'),elevEl=document.getElementById('elev'),brushEl=document.getElementById('brush');detailEl.oninput=()=>{levels=+detailEl.value;document.getElementById('detailOut').textContent=levels+' levels';updateLevels();renderLevelList()};elevEl.oninput=()=>{elevation=+elevEl.value;document.getElementById('elevOut').textContent=elevation};brushEl.oninput=()=>{brush=+brushEl.value;document.getElementById('brushOut').textContent=brush<14?'Small':brush<26?'Medium':'Large'};
document.getElementById('reset').onclick=()=>reset();document.getElementById('center').onclick=()=>{camX=0;camY=0;zoom=1;orbit=.68};
function renderLevelList(){let el=document.getElementById('levelList');el.innerHTML='';for(let i=0;i<levels;i++){let row=document.createElement('div');row.className='level';row.innerHTML=`<span>Level ${i}</span><i>${2**i*4} m</i>`;el.appendChild(row)}}renderLevelList();
})();
