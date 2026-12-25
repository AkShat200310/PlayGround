(()=>{'use strict';
const canvas=document.getElementById('canvas'),ctx=canvas.getContext('2d',{alpha:false});
let W,H,dpr=1,mouse={x:0,y:0,down:false},tool='rain',rain=55,erosion=.5,brush=18,raining=true,cycles=0,frame=0;
const N=96,cells=new Float32Array(N*N),water=new Float32Array(N*N),sediment=new Float32Array(N*N),nextWater=new Float32Array(N*N),nextSediment=new Float32Array(N*N);let img;
function noise(x,y){return Math.sin(x*.19+y*.13)*.5+Math.sin(x*.07-y*.11)*.7+Math.sin((x+y)*.035)*.9+Math.cos(x*.23-y*.21)*.28}
function reset(){for(let y=0;y<N;y++)for(let x=0;x<N;x++){let dx=(x-N*.5)/(N*.5),dy=(y-N*.48)/(N*.5),b=Math.max(0,1-Math.sqrt(dx*dx+dy*dy));let h=.45+b*.9+noise(x,y)*.32-2.1*dx*dx*.15;cells[y*N+x]=Math.max(.05,h)}cycles=0;water.fill(0);sediment.fill(0)}
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0);img=ctx.createImageData(N,N);if(innerWidth<720)document.body.classList.add('mobile')}addEventListener('resize',resize);resize();reset();
function idx(x,y){return y*N+x}function clamp(v,a,b){return v<a?a:v>b?b:v}
function update(){if(raining&&rain>0){let amount=rain/100*.006;if(Math.random()<.18){let cx=Math.random()*N,cy=Math.random()*N;for(let y=0;y<N;y++)for(let x=0;x<N;x++){let d=(x-cx)*(x-cx)+(y-cy)*(y-cy);if(d<brush*brush*.55)water[idx(x,y)]+=amount*(1-d/(brush*brush*.55))}}else for(let i=0;i<N*N;i++)if(Math.random()<.016)water[i]+=amount}
nextWater.set(water);nextSediment.set(sediment);
for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){let i=idx(x,y),w=water[i],h=cells[i]+w;if(w<.0001)continue;let best=i,bestH=h,bestD=0;for(let yy=-1;yy<=1;yy++)for(let xx=-1;xx<=1;xx++){if(!xx&&!yy)continue;let j=idx(x+xx,y+yy),dh=cells[j]+water[j];if(dh<bestH){best=j;bestH=dh}}
 if(best===i){let capacity=.012+erosion*.018;clet=clamp(w*capacity,.001,.045);let deposit=clamp(sediment[i]*.08,.001,.025);sediment[i]-=clet*.18;if(cells[i]>-2){cells[i]-=clet*erosion*.065;sediment[i]+=clet*.28}continue}
 let j=best,flow=Math.min(w*.42,.12);nextWater[i]-=flow;nextWater[j]+=flow;let transported=sediment[i]*.55+flow*erosion*.12;nextSediment[i]-=sediment[i]*.55;nextSediment[j]+=transported}
water.set(nextWater);sediment.set(nextSediment);for(let i=0;i<N*N;i++){water[i]=clamp(water[i],0,.7);sediment[i]=clamp(sediment[i],0,.4)}cycles++;
}
function sculpt(){if(!mouse.down)return;const r=brush,gx=clamp((mouse.x/W-.5)*N*1.0+N*.5,0,N),gy=clamp((mouse.y/H-.55)*N*.75+N*.46,0,N);for(let y=Math.max(0,Math.floor(gy-r));y<Math.min(N,Math.ceil(gy+r));y++)for(let x=Math.max(0,Math.floor(gx-r));x<Math.min(N,Math.ceil(gx+r));x++){let d=Math.hypot(x-gx,y-gy);if(d<r){let f=(1-d/r)*.012,i=idx(x,y);if(tool==='raise')cells[i]+=f;else if(tool==='lower')cells[i]-=f;else if(tool==='rain')water[i]+=rain/100*.015}}}
function render(){ctx.fillStyle='#10151d';ctx.fillRect(0,0,W,H);const scale=Math.min(W*.72,N);const size=Math.min(W*.78,H*.72);const ox=(W-size)/2,oy=H*.57-size*.5;
 // render color height field with iso-like perspective
 for(let y=0;y<N;y++){for(let x=0;x<N;x++){let i=idx(x,y),h=cells[i],w=water[i];let r,g,b;if(w>.018){r=49+Math.min(w*180,40);g=105+Math.min(w*230,55);b=132+Math.min(w*180,70)}else if(h<.38){r=87;g=119;b=105}else if(h<.8){r=118;g=142;b=122}else if(h<1.18){r=151;g=151;b=124}else{r=190;g=181;b=150}img.data[i*4]=r;img.data[i*4+1]=g;img.data[i*4+2]=b;img.data[i*4+3]=255}}
const temp=document.createElement('canvas');temp.width=N;temp.height=N;temp.getContext('2d').putImageData(img,0,0);const sx=ox,sy=oy;
ctx.save();ctx.beginPath();ctx.ellipse(W/2,H*.57,size*.53,size*.37,0,0,7);ctx.clip();ctx.translate(W/2,H*.57);ctx.rotate(-.08);ctx.translate(-W/2,-H*.57);ctx.drawImage(temp,sx,sy,size,size);ctx.restore();
 // land contour curves
ctx.save();ctx.globalAlpha=.12;ctx.strokeStyle='#e6eee7';ctx.lineWidth=.7;for(let l=1;l<9;l++){ctx.beginPath();for(let x=0;x<N;x+=2){let y=35+Math.sin(x*.08+l)*13+l*7;let px=sx+x/N*size,py=sy+y/N*size;x?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.stroke()}ctx.restore();
 // cursor
if(mouse.x||mouse.y){ctx.beginPath();ctx.arc(mouse.x,mouse.y,brush*1.7,0,7);ctx.strokeStyle=tool==='raise'?'rgba(205,220,199,.8)':tool==='lower'?'rgba(235,174,154,.8)':'rgba(155,205,193,.8)';ctx.lineWidth=1;ctx.stroke()}}
function loop(){frame++;update();sculpt();render();requestAnimationFrame(loop)}reset();loop();
canvas.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY});canvas.addEventListener('pointerdown',e=>{mouse.down=true;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointerup',()=>mouse.down=false);canvas.addEventListener('pointerleave',()=>mouse.down=false);
document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;document.querySelectorAll('.tool').forEach(x=>x.classList.toggle('active',x===b));document.getElementById('status').textContent=tool==='rain'?'Rainfall active':tool==='raise'?'Raise terrain':'Lower terrain'});
const rainEl=document.getElementById('rain'),erosEl=document.getElementById('erosion'),brushEl=document.getElementById('brush');rainEl.oninput=()=>{rain=+rainEl.value;document.getElementById('rainOut').value=rain+'%';document.getElementById('rainOut').textContent=rain+'%'};erosEl.oninput=()=>{erosion=+erosEl.value/100;document.getElementById('erosionOut').textContent=erosEl.value+'%'};brushEl.oninput=()=>{brush=+brushEl.value;document.getElementById('brushOut').textContent=brush<14?'Small':brush<24?'Medium':'Large'};
document.getElementById('reset').onclick=()=>reset();document.getElementById('pause').onclick=e=>{raining=!raining;e.target.textContent=raining?'Pause rain':'Resume rain';document.getElementById('status').textContent=raining?'Rainfall active':'Simulation paused'};
})();
