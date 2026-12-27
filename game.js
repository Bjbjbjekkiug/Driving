const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d');
const $=s=>document.querySelector(s);let W=0,H=0,dpr=1,playing=false,crashed=false,steer=0,carX=0,speed=0,distance=0,best=+(localStorage.getItem('wacky-best')||0),last=0,spawn=0,traffic=[],particles=[],soundOn=true,audio;
$('#best').innerHTML=`${String(best).padStart(4,'0')} <i>m</i>`;
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}window.addEventListener('resize',resize);resize();
function rand(a,b){return a+Math.random()*(b-a)}function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function poly(points,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();ctx.fill()}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function drawCar(x,y,w,h,color,player=false,variant=0){
  // soft shadow and chunky toy-car body
  ellipse(x+w*.52,y+h*.94,w*.57,h*.13,'#23365135');
  rounded(x+w*.08,y+h*.22,w*.84,h*.68,w*.16,color);
  rounded(x+w*.17,y+h*.06,w*.66,h*.48,w*.18,color);
  poly([[x+w*.21,y+h*.42],[x+w*.29,y+h*.15],[x+w*.7,y+h*.15],[x+w*.79,y+h*.42]],'#bde7ed');
  poly([[x+w*.5,y+h*.15],[x+w*.5,y+h*.42],[x+w*.21,y+h*.42],[x+w*.29,y+h*.15]],'#d3f4f3');
  rounded(x+w*.08,y+h*.66,w*.15,h*.13,3,'#ffe679');rounded(x+w*.77,y+h*.66,w*.15,h*.13,3,'#ffe679');
  rounded(x+w*.1,y+h*.82,w*.17,h*.16,3,'#34374a');rounded(x+w*.73,y+h*.82,w*.17,h*.16,3,'#34374a');
  // silly little driver face
  if(!player){ellipse(x+w*.39,y+h*.31,w*.025,h*.038,'#27334b');ellipse(x+w*.61,y+h*.31,w*.025,h*.038,'#27334b');ctx.strokeStyle='#27334b';ctx.lineWidth=Math.max(1,w*.018);ctx.beginPath();ctx.arc(x+w*.5,y+h*.35,w*.07,.2,Math.PI-.2);ctx.stroke();if(variant%3===0){rounded(x+w*.23,y+h*.01,w*.54,h*.1,7,'#fff2c4')}}
  else {rounded(x+w*.26,y+h*.03,w*.48,h*.12,5,'#252b43');ellipse(x+w*.5,y+h*.4,w*.08,h*.045,'#fff');ellipse(x+w*.5,y+h*.4,w*.018,h*.035,'#f16d59');}
}
function sky(){let g=ctx.createLinearGradient(0,0,0,H*.57);g.addColorStop(0,'#9ee0fa');g.addColorStop(1,'#d6f5ff');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ellipse(W*.78,H*.17,34,34,'#ffdc74');ellipse(W*.78,H*.17,42,42,'#ffdc7440');
  // puffy clouds
  for(const [x,y,s] of [[.15,.2,1],[.48,.12,.7],[.91,.3,.8]]){let cx=W*x,cy=H*y;ellipse(cx,cy,35*s,12*s,'#fff9');ellipse(cx-17*s,cy-8*s,17*s,13*s,'#fff9');ellipse(cx+4*s,cy-12*s,22*s,16*s,'#fff9');ellipse(cx+23*s,cy-4*s,16*s,11*s,'#fff9')}
  ctx.fillStyle='#83cb79';ctx.fillRect(0,H*.54,W,H*.46);ctx.fillStyle='#6fbd70';ctx.fillRect(0,H*.65,W,H*.35);
  // distant rounded hills
  for(let i=0;i<8;i++){let x=i*W/6-50;ellipse(x,H*.57,90,38,'#80c879')}
}
function scene(dt){sky();const horizon=H*.48,van=W*.52,roadBottom=Math.min(W*.91,H*.94),roadTop=Math.min(W*.11,H*.16);let phase=distance*.008;
  // roadside grass dashes flow past
  for(let i=0;i<18;i++){let z=(i/18+phase%1/1)%1,y=horizon+z*(H-horizon),scale=.25+z*1.5;let x=(i%2?W*.12:W*.88)+(i%2?-1:1)*Math.sin(phase+i)*10;ellipse(x,y,2*scale,1*scale,'#e9f5a9')}
  poly([[van-roadTop/2,horizon],[van+roadTop/2,horizon],[van+roadBottom/2,H],[van-roadBottom/2,H]],'#42475b');
  poly([[van-roadTop/2-7,horizon],[van-roadTop/2,horizon],[van-roadBottom/2,H],[van-roadBottom/2-12,H]],'#fff3d0');poly([[van+roadTop/2,horizon],[van+roadTop/2+7,horizon],[van+roadBottom/2+12,H],[van+roadBottom/2,H]],'#fff3d0');
  // lane dashes
  for(let lane=-1;lane<=1;lane++){if(lane===0)continue;for(let i=0;i<10;i++){let z=(i/10+phase*.75)%1,y=horizon+z*(H-horizon),half=roadTop/2+z*(roadBottom-roadTop)/2,x=van+lane*half/1.5;let dh=2+z*30,dw=1+z*4;rounded(x-dw/2,y,dw,dh,2,'#fff8d8')}}
  // playful road signs
  if(W>600){let x=W*.87,y=H*.48;rounded(x,y,42,31,7,'#fef7db');ctx.strokeStyle='#31374c';ctx.lineWidth=2;ctx.strokeRect(x,y,42,31);ctx.fillStyle='#ef7057';ctx.font='900 8px Nunito';ctx.textAlign='center';ctx.fillText('HONK!',x+21,y+19)}
  traffic.sort((a,b)=>a.z-b.z);for(const c of traffic){let y=horizon+c.z*(H-horizon),half=roadTop/2+c.z*(roadBottom-roadTop)/2,x=van+c.lane*half*.53;let cw=(18+c.z*49),ch=cw*1.18;drawCar(x-cw/2,y-ch*.75,cw,ch,c.color,false,c.kind)}
  let playerW=Math.min(76,W*.105),playerH=playerW*1.22,px=van+carX*roadBottom*.265;ctx.save();ctx.translate(px,H*.83+Math.sin(performance.now()*.009)*2);ctx.rotate(steer*.105+Math.sin(performance.now()*.006)*.018);drawCar(-playerW/2,-playerH/2,playerW,playerH,'#f06f58',true);ctx.restore();
  for(const p of particles){p.y+=p.vy*dt;p.x+=p.vx*dt;p.life-=dt;ctx.save();ctx.globalAlpha=Math.max(0,p.life);ctx.translate(p.x,p.y);ctx.rotate(p.rot+p.life*4);ctx.fillStyle=p.color;ctx.fillRect(-4,-4,8,8);ctx.restore()}
}
const colors=['#56b6d8','#fac94b','#a87ad8','#70c893','#f08c64','#ed7c9d'];
function update(dt){if(playing){speed=Math.min(142,speed+dt*5);distance+=dt*speed*.25;carX=clamp(carX+steer*dt*1.6,-1.12,1.12);spawn-=dt;if(spawn<=0){traffic.push({z:0,lane:Math.floor(rand(-1,2)),color:colors[Math.floor(Math.random()*colors.length)],kind:Math.floor(Math.random()*5)});spawn=rand(.72,1.3)*Math.max(.55,1-speed/260)}for(const c of traffic)c.z+=dt*(.18+speed*.0016);traffic=traffic.filter(c=>c.z<1.12);for(const c of traffic){if(c.z>.79&&c.z<.98&&Math.abs(c.lane-carX)<.34){crash();break}}}particles=particles.filter(p=>p.life>0);$('#distance').innerHTML=`${String(Math.floor(distance)).padStart(4,'0')} <i>m</i>`;$('#speed').textContent=Math.round(speed)}
function loop(t){let dt=Math.min((t-last)/1000||0,.04);last=t;update(dt);ctx.clearRect(0,0,W,H);scene(dt);requestAnimationFrame(loop)}requestAnimationFrame(loop);
function start(){distance=0;speed=38;traffic=[];particles=[];carX=0;spawn=.8;playing=true;crashed=false;$('#intro').classList.add('hidden');$('#crash').classList.add('hidden')}
function crash(){if(!playing)return;playing=false;crashed=true;for(let i=0;i<42;i++)particles.push({x:W*.52+rand(-35,35),y:H*.83+rand(-30,25),vx:rand(-180,180),vy:rand(-270,100),life:rand(.7,1.5),rot:rand(0,6),color:colors[i%colors.length]});let score=Math.floor(distance);$('#finalDistance').textContent=`${score} m`;if(score>best){best=score;localStorage.setItem('wacky-best',best);$('#best').innerHTML=`${String(best).padStart(4,'0')} <i>m</i>`}setTimeout(()=>{$('#crash').classList.remove('hidden')},400);if(soundOn)beep(120,.18)}
function beep(freq,duration){try{audio ||= new AudioContext();let o=audio.createOscillator(),g=audio.createGain();o.type='square';o.frequency.value=freq;g.gain.setValueAtTime(.045,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch{}}
$('#start').onclick=start;$('#retry').onclick=start;$('#sound').onclick=()=>{soundOn=!soundOn;$('#sound').textContent=soundOn?'🔊':'🔇'};
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight',' ','a','d','A','D'].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft'||e.key==='a'||e.key==='A')steer=-1;if(e.key==='ArrowRight'||e.key==='d'||e.key==='D')steer=1;if(e.key===' '&&crashed)start()});window.addEventListener('keyup',e=>{if(['ArrowLeft','ArrowRight','a','d','A','D'].includes(e.key))steer=0});canvas.addEventListener('pointerdown',e=>{if(!playing)return;steer=e.clientX<W/2?-1:1});window.addEventListener('pointerup',()=>steer=0);canvas.addEventListener('pointerleave',()=>steer=0);
