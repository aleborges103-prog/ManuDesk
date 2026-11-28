/* Manaus City - mundo aberto top-down com mapa do OpenStreetMap */
(function(){
'use strict';
var $=function(i){return document.getElementById(i)};
var cv=$('cv'),ctx=cv.getContext('2d'),mini=$('mini'),mctx=mini.getContext('2d');
var DPR=Math.min(window.devicePixelRatio||1,2),W=0,H=0;
function resize(){W=window.innerWidth;H=window.innerHeight;cv.width=W*DPR;cv.height=H*DPR;cv.style.width=W+'px';cv.style.height=H+'px';
 var s=Math.round(Math.min(W,H)*0.28);mini.style.width=s+'px';mini.style.height=s+'px'}
window.addEventListener('resize',resize);resize();
var TOUCH=('ontouchstart' in window)||navigator.maxTouchPoints>0;

/* ---------------- MAPA ---------------- */
var M=null;            // mapa atual
var CELL=400;          // tamanho da célula (m)
var RW=[14,12,10,8,6.5,7]; // largura das vias por tipo
var RCOR=['#f5c542','#f0d38a','#e9e2c8','#ddd8c8','#cfcab9','#e9e2c8'];
function unflat(f){var x=f[0],y=f[1],p=[[x,y]];for(var i=2;i<f.length;i+=2){x+=f[i];y+=f[i+1];p.push([x,y])}return p}
function prepara(d){
 var m={cidade:d.cidade,names:d.names,roads:[],places:d.places||[],marcos:d.marcos||[],cells:{},nodes:{},nodeList:[],minx:1e9,miny:1e9,maxx:-1e9,maxy:-1e9};
 d.roads.forEach(function(r,ri){var pts=unflat(r[2]);m.roads.push({n:r[0],t:r[1],p:pts});
  for(var i=0;i<pts.length;i++){var p=pts[i];if(p[0]<m.minx)m.minx=p[0];if(p[1]<m.miny)m.miny=p[1];if(p[0]>m.maxx)m.maxx=p[0];if(p[1]>m.maxy)m.maxy=p[1];
   var k=p[0]+','+p[1],nd=m.nodes[k];if(!nd){nd=m.nodes[k]={x:p[0],y:p[1],nb:[],id:m.nodeList.length};m.nodeList.push(nd)}
   if(i>0){var pk=pts[i-1][0]+','+pts[i-1][1],pn=m.nodes[pk];if(pn!==nd){pn.nb.push(nd);nd.nb.push(pn)}}
   if(i>0)addSeg(m,ri,i-1,pts[i-1],p)}});
 // água
 m.water=new Path2D();(d.water||[]).forEach(function(poly){poly.forEach(function(ring){var p=unflat(ring);m.water.moveTo(p[0][0],p[0][1]);for(var i=1;i<p.length;i++)m.water.lineTo(p[i][0],p[i][1]);m.water.closePath()})});
 m.parks=new Path2D();(d.parks||[]).forEach(function(f){var p=unflat(f);m.parks.moveTo(p[0][0],p[0][1]);for(var i=1;i<p.length;i++)m.parks.lineTo(p[i][0],p[i][1]);m.parks.closePath()});
 // paths por célula e tipo
 Object.keys(m.cells).forEach(function(k){var c=m.cells[k];c.paths=[];c.labels=[];
  var byT={};c.segs.forEach(function(s){var r=m.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1];(byT[r.t]=byT[r.t]||new Path2D());byT[r.t].moveTo(a[0],a[1]);byT[r.t].lineTo(b[0],b[1])});
  [4,5,3,2,1,0].forEach(function(t){if(byT[t])c.paths.push([t,byT[t]])});
  // rótulos: segmento mais longo de cada rua nesta célula
  var best={};c.segs.forEach(function(s){var r=m.roads[s[0]];if(!m.names[r.n])return;var a=r.p[s[1]],b=r.p[s[1]+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<70)return;
   if(!best[r.n]||best[r.n].L<L)best[r.n]={L:L,a:a,b:b,t:r.t}});
  Object.keys(best).forEach(function(n){c.labels.push([m.names[n],best[n].a,best[n].b,best[n].t])})});
 m.minx-=300;m.miny-=300;m.maxx+=300;m.maxy+=300;
 m.bairros=m.places.filter(function(p){return p[3]==1});if(m.bairros.length<3)m.bairros=m.places.slice();
 m.bairros.sort(function(a,b){return a[0].localeCompare(b[0])});
 m.mini=fazMini(m);
 return m}
function addSeg(m,ri,si,a,b){var x0=Math.floor(Math.min(a[0],b[0])/CELL),x1=Math.floor(Math.max(a[0],b[0])/CELL),y0=Math.floor(Math.min(a[1],b[1])/CELL),y1=Math.floor(Math.max(a[1],b[1])/CELL);
 for(var x=x0;x<=x1;x++)for(var y=y0;y<=y1;y++){var k=x+','+y;(m.cells[k]=m.cells[k]||{segs:[]}).segs.push([ri,si])}}
function fazMini(m){var c=document.createElement('canvas'),S=900,sc=S/Math.max(m.maxx-m.minx,m.maxy-m.miny);c.width=Math.ceil((m.maxx-m.minx)*sc);c.height=Math.ceil((m.maxy-m.miny)*sc);
 var g=c.getContext('2d');g.fillStyle='#3c4632';g.fillRect(0,0,c.width,c.height);g.setTransform(sc,0,0,sc,-m.minx*sc,-m.miny*sc);
 g.fillStyle='#2e6a3a';g.fill(m.parks);g.fillStyle='#2b62a8';g.fill(m.water,'evenodd');
 m.roads.forEach(function(r){g.strokeStyle=r.t<=2?'#f5c542':'#bdb8a6';g.lineWidth=(r.t<=2?3:1.2)/sc;g.beginPath();g.moveTo(r.p[0][0],r.p[0][1]);for(var i=1;i<r.p.length;i++)g.lineTo(r.p[i][0],r.p[i][1]);g.stroke()});
 return {c:c,sc:sc}}
function celulasVisiveis(x0,y0,x1,y1,fn){var a=Math.floor(x0/CELL),b=Math.floor(x1/CELL),c=Math.floor(y0/CELL),d=Math.floor(y1/CELL);for(var x=a;x<=b;x++)for(var y=c;y<=d;y++){var k=M.cells[x+','+y];if(k)fn(k)}}
function ruaPerto(x,y,raio){var best=null,bd=raio||60;celulasVisiveis(x-bd,y-bd,x+bd,y+bd,function(c){c.segs.forEach(function(s){var r=M.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1];var dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)):0;
 var d=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);if(d<bd){bd=d;best={r:r,d:d,x:a[0]+t*dx,y:a[1]+t*dy}}})});return best}
function bairroPerto(x,y){var b=null,bd=1e12;M.places.forEach(function(p){var d=(p[1]-x)*(p[1]-x)+(p[2]-y)*(p[2]-y);if(d<bd){bd=d;b=p}});return b?b[0]:''}
var HIT=document.createElement('canvas').getContext('2d');function naAgua(x,y){return HIT.isPointInPath(M.water,x,y,'evenodd')}
function noAleatorio(cx,cy,r0,r1){for(var k=0;k<60;k++){var a=Math.random()*6.283,d=r0+Math.random()*(r1-r0),x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d,rp=ruaPerto(x,y,250);if(rp)return rp}return null}

/* ---------------- ESTADO ---------------- */
var EU={x:0,y:0,a:0,v:0,carro:null,nome:'Jogador',cor:'#ffd54a',anda:0};
var carros=[],grana=+(localStorage.getItem('mc_grana')||0),missao=null,zoom=3,mapaGrande=false,jogando=false;
var CORES=['#e11d48','#2563eb','#16a34a','#f59e0b','#ffffff','#111827','#7c3aed','#0891b2','#ea580c','#a3a3a3'];
var outros={};
var MODO3D=false;
function novoCarroIA(no){var nb=no.nb[Math.floor(Math.random()*no.nb.length)];if(!nb)return null;
 return {x:no.x,y:no.y,a:Math.atan2(nb.y-no.y,nb.x-no.x),v:8+Math.random()*7,de:no,para:nb,cor:CORES[Math.floor(Math.random()*CORES.length)],ia:true}}
function povoaTransito(){carros=carros.filter(function(c){return !c.ia||Math.hypot(c.x-EU.x,c.y-EU.y)<1000});
 var tent=0;while((carros.filter(function(c){return c.ia}).length<55||carros.filter(function(c){return Math.hypot(c.x-EU.x,c.y-EU.y)<220}).length<10)&&tent++<80){var perto=carros.filter(function(c){return Math.hypot(c.x-EU.x,c.y-EU.y)<220}).length;var rp=perto<10?noAleatorio(EU.x,EU.y,20,200):noAleatorio(EU.x,EU.y,200,900);if(!rp)break;
  var p=rp.r.p,best=p[0],bd=1e9;p.forEach(function(q){var d=Math.hypot(q[0]-rp.x,q[1]-rp.y);if(d<bd){bd=d;best=q}});var no=M.nodes[best[0]+','+best[1]];if(no&&no.nb.length){var c=novoCarroIA(no);if(c)carros.push(c)}}}
function andaIA(c,dt){var dx=c.para.x-c.x,dy=c.para.y-c.y,d=Math.hypot(dx,dy),passo=c.v*dt;
 // freia se o jogador está na frente
 var fx=Math.cos(c.a),fy=Math.sin(c.a),px=EU.x-c.x,py=EU.y-c.y,frente=px*fx+py*fy,lado=Math.abs(-px*fy+py*fx);
 if(frente>0&&frente<14&&lado<3.5)passo*=0.1;
 if(d<=passo){c.x=c.para.x;c.y=c.para.y;var op=c.para.nb.filter(function(n){return n!==c.de});if(!op.length)op=c.para.nb;var nx=op[Math.floor(Math.random()*op.length)];c.de=c.para;c.para=nx}
 else{c.x+=dx/d*passo;c.y+=dy/d*passo}
 var alvo=Math.atan2(c.para.y-c.y,c.para.x-c.x),da=((alvo-c.a+Math.PI*3)%(Math.PI*2))-Math.PI;c.a+=da*Math.min(1,dt*6)}

/* ---------------- ENTRADA ---------------- */
var K={};window.addEventListener('keydown',function(e){if(!jogando)return;K[e.key.toLowerCase()]=true;
 if(e.key=='e'||e.key=='E'||e.key=='Enter')acaoE();if(e.key=='m'||e.key=='M')novaMissao();if(e.key=='Tab'){e.preventDefault();mapaGrande=!mapaGrande}});
window.addEventListener('keyup',function(e){K[e.key.toLowerCase()]=false});
var JX=0,JY=0,RUN=false,stick=$('stick'),nub=$('nub'),stId=null;
function stickMove(t){var r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=t.clientX-cx,dy=t.clientY-cy,R=r.width/2,d=Math.hypot(dx,dy);if(d>R){dx*=R/d;dy*=R/d}
 JX=dx/R;JY=dy/R;nub.style.transform='translate('+dx+'px,'+dy+'px)'}
stick.addEventListener('touchstart',function(e){e.preventDefault();stId=e.changedTouches[0].identifier;stickMove(e.changedTouches[0])},{passive:false});
stick.addEventListener('touchmove',function(e){e.preventDefault();for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===stId)stickMove(e.changedTouches[i])},{passive:false});
function stickFim(e){for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===stId){JX=JY=0;stId=null;nub.style.transform=''}}
stick.addEventListener('touchend',stickFim);stick.addEventListener('touchcancel',stickFim);
function botao(id,ini,fim){var b=$(id);b.addEventListener('touchstart',function(e){e.preventDefault();ini()},{passive:false});if(fim)b.addEventListener('touchend',function(e){e.preventDefault();fim()},{passive:false})}
botao('bE',function(){acaoE()});botao('bRun',function(){RUN=true},function(){RUN=false});botao('bM',function(){novaMissao()});botao('bMap',function(){mapaGrande=!mapaGrande});
function entrada(){var x=JX,y=JY,run=RUN,sx=JX,giro=0;
 if(K['w']||K['arrowup'])y=-1;if(K['s']||K['arrowdown'])y=1;if(K['a']||K['arrowleft'])x=-1;if(K['d']||K['arrowright'])x=1;if(K['shift']||K[' '])run=true;
 if(K['a'])sx=-1;if(K['d'])sx=1;if(K['arrowleft'])giro=-1;if(K['arrowright'])giro=1;
 return {x:x,y:y,run:run,sx:sx,giro:giro}}
function bloqueado(x,y){return MODO3D&&window.MC3D&&MC3D.bloqueia?MC3D.bloqueia(x,y):false}

/* ---------------- AÇÕES ---------------- */
function aviso(t,ms){var m=$('msg');m.innerHTML=t;m.style.display='block';clearTimeout(aviso.t);aviso.t=setTimeout(function(){m.style.display='none'},ms||2200)}
function acaoE(){if(EU.carro){var c=EU.carro;c.ia=false;c.v=0;EU.carro=null;EU.x=c.x+Math.cos(c.a+1.57)*2.6;EU.y=c.y+Math.sin(c.a+1.57)*2.6;EU.v=0;zoom=3;return}
 var best=null,bd=8;carros.forEach(function(c){var d=Math.hypot(c.x-EU.x,c.y-EU.y);if(d<bd){bd=d;best=c}});
 if(best){best.ia=false;EU.carro=best;EU.v=best.v*0.3;EU.a=best.a;EU.x=best.x;EU.y=best.y;zoom=2;aviso('Você pegou um carro!',1400)}}
function novaMissao(){var rp=noAleatorio(EU.x,EU.y,600,2200);if(!rp){aviso('Sem destino por perto');return}
 var dist=Math.hypot(rp.x-EU.x,rp.y-EU.y),nome=M.names[rp.r.n]||'uma rua sem nome';
 missao={x:rp.x,y:rp.y,rua:nome,bairro:bairroPerto(rp.x,rp.y),premio:Math.round(dist/8)+50,fim:Date.now()+Math.max(60,dist/7)*1000};
 aviso('ENTREGA!<br><span style="font-size:3vmin">Leve até '+missao.rua+(missao.bairro?' — '+missao.bairro:'')+'</span>',3200)}
function checaMissao(){if(!missao)return;var d=Math.hypot(missao.x-EU.x,missao.y-EU.y),rest=Math.ceil((missao.fim-Date.now())/1000);
 if(d<15){grana+=missao.premio;localStorage.setItem('mc_grana',grana);aviso('ENTREGUE! +R$ '+missao.premio,2500);missao=null;return}
 if(rest<=0){aviso('Tempo esgotado!',2000);missao=null;return}
 $('missao').textContent='Entrega: '+missao.rua+' · '+Math.round(d)+' m · '+rest+'s'}

/* ---------------- FÍSICA ---------------- */
function atualiza(dt){var e=entrada();
 if(EU.carro){var c=EU.carro,acel=-e.y,max=28;
  var rp=ruaPerto(c.x,c.y,30);var naRua=rp&&rp.d<RW[rp.r.t]/2+2;if(!naRua)max=10;
  if(e.run)c.v*=Math.pow(0.15,dt);
  c.v+=acel*(acel>0?9:14)*dt;c.v*=Math.pow(0.7,dt);if(acel==0)c.v*=Math.pow(0.6,dt);
  c.v=Math.max(-7,Math.min(max,c.v));
  c.a+=e.x*Math.min(1,Math.abs(c.v)/6)*1.9*dt*(c.v<0?-1:1);
  var nx=c.x+Math.cos(c.a)*c.v*dt,ny=c.y+Math.sin(c.a)*c.v*dt;
  if(naAgua(nx,ny)||bloqueado(nx+Math.cos(c.a)*2,ny+Math.sin(c.a)*2*(1))){if(Math.abs(c.v)>8)aviso('Bateu!',700);c.v=-c.v*0.3}else{c.x=nx;c.y=ny}
  // batida com carros
  carros.forEach(function(o){if(o===c)return;var d=Math.hypot(o.x-c.x,o.y-c.y);if(d<5.5){var k=(5.5-d)/5.5;c.x-=(o.x-c.x)*k*0.5;c.y-=(o.y-c.y)*k*0.5;if(Math.abs(c.v)>8)aviso('Bateu!',700);c.v*=0.4}});
  EU.x=c.x;EU.y=c.y;EU.a=c.a;EU.v=c.v;$('vel').textContent=Math.round(Math.abs(c.v)*3.6)+' km/h'}
 else{var sp=e.run?8:4.2,mx=e.x,my=e.y,l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
  if(MODO3D){EU.a+=e.giro*2.2*dt;var fw=-e.y,st=e.sx,l3=Math.hypot(fw,st);if(l3>1){fw/=l3;st/=l3}l=l3;
   mx=Math.cos(EU.a)*fw+Math.cos(EU.a+1.5708)*st;my=Math.sin(EU.a)*fw+Math.sin(EU.a+1.5708)*st}
  if(l>0.1){var nx2=EU.x+mx*sp*dt,ny2=EU.y+my*sp*dt;
   if(!naAgua(nx2,ny2)&&!bloqueado(nx2,ny2)){EU.x=nx2;EU.y=ny2}else if(!naAgua(nx2,EU.y)&&!bloqueado(nx2,EU.y))EU.x=nx2;else if(!naAgua(EU.x,ny2)&&!bloqueado(EU.x,ny2))EU.y=ny2;
   if(!MODO3D)EU.a=Math.atan2(my,mx);EU.anda+=dt*sp}
  $('vel').textContent='a pé'}
 EU.x=Math.max(M.minx,Math.min(M.maxx,EU.x));EU.y=Math.max(M.miny,Math.min(M.maxy,EU.y));
 carros.forEach(function(c){if(c.ia)andaIA(c,dt)});
 var alvo=EU.carro?Math.max(1.1,2.2-Math.abs(EU.v)/30):2.2;zoom+=(alvo-zoom)*Math.min(1,dt*2);
 // dica de carro
 var perto=!EU.carro&&carros.some(function(c){return Math.hypot(c.x-EU.x,c.y-EU.y)<8});
 $('dica').style.display=perto?'block':'none';$('dica').textContent=TOUCH?'Toque ENTRAR para pegar o carro':'Aperte E para pegar o carro';
 $('bE').textContent=EU.carro?'SAIR':'ENTRAR'}

/* ---------------- DESENHO ---------------- */
function desenhaCarro(c,eu){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);ctx.scale(1.5,1.5);ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(-2.2,-0.85,4.8,2);
 ctx.fillStyle=c.cor;ctx.fillRect(-2.4,-1,4.8,2);ctx.fillStyle='rgba(20,30,50,.85)';ctx.fillRect(0.4,-0.8,1.1,1.6);ctx.fillRect(-1.7,-0.8,0.8,1.6);
 ctx.fillStyle='#fff7b0';ctx.fillRect(2.2,-0.9,0.25,0.5);ctx.fillRect(2.2,0.4,0.25,0.5);
 if(eu){ctx.strokeStyle='#ffd54a';ctx.lineWidth=0.25;ctx.strokeRect(-2.6,-1.2,5.2,2.4)}ctx.restore()}
function desenhaPessoa(x,y,a,cor,anda,nome){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(3.2,3.2);var s=Math.sin(anda*2)*0.35;
 ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(0.15,0.15,0.7,0.5,0,0,6.3);ctx.fill();
 ctx.fillStyle='#222';ctx.fillRect(-0.2+s,-0.45,0.5,0.25);ctx.fillRect(-0.2-s,0.2,0.5,0.25);
 ctx.fillStyle=cor;ctx.beginPath();ctx.ellipse(0,0,0.45,0.62,0,0,6.3);ctx.fill();ctx.fillStyle='#8d5a3b';ctx.beginPath();ctx.arc(0.05,0,0.3,0,6.3);ctx.fill();ctx.restore();
 if(nome){ctx.save();ctx.translate(x,y-2.2);ctx.scale(1/zoom,1/zoom);ctx.font='bold 13px Arial';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#000';ctx.strokeText(nome,0,0);ctx.fillStyle='#fff';ctx.fillText(nome,0,0);ctx.restore()}}
function desenha(){var z=zoom*Math.min(W,H)/360,cx=EU.x,cy=EU.y;
 ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#4a5a3c';ctx.fillRect(0,0,W,H);
 ctx.setTransform(DPR*z,0,0,DPR*z,DPR*(W/2-cx*z),DPR*(H/2-cy*z));
 var hw=W/2/z+40,hh=H/2/z+40,x0=cx-hw,y0=cy-hh,x1=cx+hw,y1=cy+hh;
 ctx.fillStyle='#3f7a45';ctx.fill(M.parks);ctx.fillStyle='#2b62a8';ctx.fill(M.water,'evenodd');
 var vis=[];celulasVisiveis(x0,y0,x1,y1,function(c){vis.push(c)});
 ctx.lineCap='round';ctx.lineJoin='round';
 [4,5,3,2,1,0].forEach(function(t){ctx.strokeStyle='#5b5b5b';ctx.lineWidth=RW[t]+2;vis.forEach(function(c){c.paths.forEach(function(p){if(p[0]==t)ctx.stroke(p[1])})})});
 [4,5,3,2,1,0].forEach(function(t){ctx.strokeStyle='#3a3a3e';ctx.lineWidth=RW[t];vis.forEach(function(c){c.paths.forEach(function(p){if(p[0]==t)ctx.stroke(p[1])})})});
 if(z>2.2){ctx.setLineDash([3,4]);ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=0.25;vis.forEach(function(c){c.paths.forEach(function(p){if(p[0]<=3)ctx.stroke(p[1])})});ctx.setLineDash([])}
 // marcos
 M.marcos.forEach(function(m){if(m[1]<x0||m[1]>x1||m[2]<y0||m[2]>y1)return;ctx.fillStyle='#ffd54a';ctx.beginPath();ctx.arc(m[1],m[2],3,0,6.3);ctx.fill();
  ctx.save();ctx.translate(m[1],m[2]-5);ctx.scale(1/z,1/z);ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#000';ctx.strokeText('★ '+m[0],0,0);ctx.fillStyle='#ffd54a';ctx.fillText('★ '+m[0],0,0);ctx.restore()});
 // missão
 if(missao){ctx.fillStyle='rgba(255,213,74,.35)';ctx.beginPath();ctx.arc(missao.x,missao.y,15,0,6.3);ctx.fill();ctx.strokeStyle='#ffd54a';ctx.lineWidth=1;ctx.stroke()}
 carros.forEach(function(c){if(c.x>x0&&c.x<x1&&c.y>y0&&c.y<y1)desenhaCarro(c,c===EU.carro)});
 Object.keys(outros).forEach(function(k){var o=outros[k];if(o.carro)desenhaCarro({x:o.x,y:o.y,a:o.a,cor:o.cc||'#fff'},false);if(!o.carro)desenhaPessoa(o.x,o.y,o.a,o.cor||'#0ff',o.anda||0,o.nome);else desenhaPessoa(o.x,o.y,o.a,'rgba(0,0,0,0)',0,o.nome)});
 if(!EU.carro)desenhaPessoa(EU.x,EU.y,EU.a,EU.cor,EU.anda,null);
 // nomes das ruas
 if(z>1.1){ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.textBaseline='middle';var n=0;
  vis.forEach(function(c){c.labels.forEach(function(L){if(n>70)return;var a=L[1],b=L[2],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;if(mx<x0||mx>x1||my<y0||my>y1)return;n++;
   var ang=Math.atan2(b[1]-a[1],b[0]-a[0]);if(ang>1.571)ang-=Math.PI;if(ang<-1.571)ang+=Math.PI;ctx.save();ctx.translate(mx,my);ctx.rotate(ang);ctx.scale(1/z,1/z);
   ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.85)';ctx.strokeText(L[0],0,0);ctx.fillStyle=L[3]<=2?'#ffe08a':'#fff';ctx.fillText(L[0],0,0);ctx.restore()})})}
 ctx.setTransform(DPR,0,0,DPR,0,0);
 // seta da missão
 if(missao){var dx=missao.x-cx,dy=missao.y-cy,sx=W/2+dx*z,sy=H/2+dy*z;if(sx<20||sx>W-20||sy<20||sy>H-20){var an=Math.atan2(dy,dx),r=Math.min(W,H)*0.42;
  ctx.save();ctx.translate(W/2+Math.cos(an)*r,H/2+Math.sin(an)*r);ctx.rotate(an);ctx.fillStyle='#ffd54a';ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-10,-12);ctx.lineTo(-4,0);ctx.lineTo(-10,12);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}}
 }
function desenhaMini(){var mm=M.mini,s=mini.width,big=mapaGrande;
 if(big){mini.style.width=Math.round(Math.min(W,H)*0.9)+'px';mini.style.height=mini.style.width;mini.style.right='50%';mini.style.bottom='50%';mini.style.transform='translate(50%,50%)';mini.style.borderRadius='2vmin'}
 else{var q=Math.round(Math.min(W,H)*0.28)+'px';mini.style.width=q;mini.style.height=q;mini.style.right='2vmin';mini.style.bottom='2vmin';mini.style.transform='';mini.style.borderRadius='50%'}
 var esc=big?0.35:1.3;mctx.setTransform(1,0,0,1,0,0);mctx.fillStyle='#3c4632';mctx.fillRect(0,0,s,s);
 var px=(EU.x-M.minx)*mm.sc,py=(EU.y-M.miny)*mm.sc;
 if(big){var sc2=s/Math.max(mm.c.width,mm.c.height);mctx.drawImage(mm.c,0,0,mm.c.width*sc2,mm.c.height*sc2);px*=sc2;py*=sc2}
 else{mctx.save();mctx.translate(s/2,s/2);mctx.scale(esc,esc);mctx.drawImage(mm.c,-px,-py);mctx.restore();px=s/2;py=s/2}
 function ponto(wx,wy,cor,r){var x,y;if(big){var sc2=s/Math.max(mm.c.width,mm.c.height);x=(wx-M.minx)*mm.sc*sc2;y=(wy-M.miny)*mm.sc*sc2}else{x=s/2+((wx-EU.x)*mm.sc)*esc;y=s/2+((wy-EU.y)*mm.sc)*esc}
  mctx.fillStyle=cor;mctx.beginPath();mctx.arc(x,y,r,0,6.3);mctx.fill()}
 if(missao)ponto(missao.x,missao.y,'#ffd54a',6);
 Object.keys(outros).forEach(function(k){ponto(outros[k].x,outros[k].y,'#22d3ee',5)});
 mctx.fillStyle='#fff';mctx.strokeStyle='#000';mctx.lineWidth=2;mctx.beginPath();mctx.arc(px,py,6,0,6.3);mctx.fill();mctx.stroke();
 mctx.fillStyle='#e11d48';mctx.beginPath();mctx.moveTo(px+Math.cos(EU.a)*13,py+Math.sin(EU.a)*13);mctx.lineTo(px+Math.cos(EU.a+2.5)*6,py+Math.sin(EU.a+2.5)*6);mctx.lineTo(px+Math.cos(EU.a-2.5)*6,py+Math.sin(EU.a-2.5)*6);mctx.closePath();mctx.fill()}

/* ---------------- HUD ---------------- */
var hudT=0;function hud(){var rp=ruaPerto(EU.x,EU.y,80);$('rua').textContent=rp?(M.names[rp.r.n]||'Rua sem nome'):'Fora da rua';$('bairro').textContent=bairroPerto(EU.x,EU.y)+' · '+M.cidade;
 $('grana').textContent='R$ '+grana.toLocaleString('pt-BR');if(!missao)$('missao').textContent=TOUCH?'Toque MISSÃO para uma entrega':'Aperte M para uma entrega'}

/* ---------------- LOOP ---------------- */
var ult=0,tTrans=0;function loop(t){requestAnimationFrame(loop);if(!jogando||!M)return;if(MODO3D&&!(window.MC3D&&MC3D.pronto)){ult=t;return}var dt=Math.min(0.05,(t-ult)/1000||0);ult=t;
 atualiza(dt);checaMissao();tTrans+=dt;if(tTrans>1.5){tTrans=0;povoaTransito()}hudT+=dt;if(hudT>0.4){hudT=0;hud()}
 if(MODO3D){if(window.MC3D&&MC3D.pronto)MC3D.frame(dt)}else desenha();desenhaMini();rede(dt)}
window.MC={get M(){return M},EU:EU,get carros(){return carros},get outros(){return outros},get missao(){return missao},K:K,TOUCH:TOUCH,RW:RW,CELL:CELL,
 ruaPerto:ruaPerto,bairroPerto:bairroPerto,naAgua:naAgua,unflat:unflat,aviso:aviso,acaoE:acaoE,novaMissao:novaMissao,emParque:function(x,y){return HIT.isPointInPath(M.parks,x,y)}};
requestAnimationFrame(loop);window.__dbg=function(){return {carros:carros.length,eu:[EU.x,EU.y],perto:carros.filter(function(c){return Math.hypot(c.x-EU.x,c.y-EU.y)<220}).length}};

/* ---------------- OUTRA CIDADE (OpenStreetMap ao vivo) ---------------- */
function baixaCidade(nome,cb){status('Procurando '+nome+'…');
 fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=pt-BR&q='+encodeURIComponent(nome)).then(function(r){return r.json()}).then(function(j){
  if(!j.length){status('Não achei essa cidade.');return}var lat=+j[0].lat,lon=+j[0].lon,nm=(j[0].display_name||nome).split(',')[0];baixaArea(nm,lat,lon,cb)}).catch(function(){status('Sem internet para baixar a cidade.')})}
function baixaArea(nm,lat,lon,cb){status('Baixando as ruas de '+nm+'… (pode levar 1 minuto)');
 var dl=0.045,dlo=0.045/Math.cos(lat*Math.PI/180),bb=(lat-dl)+','+(lon-dlo)+','+(lat+dl)+','+(lon+dlo);
 var q='[out:json][timeout:90];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]('+bb+');way["natural"="water"]('+bb+');way["leisure"="park"]('+bb+');node["place"~"suburb|neighbourhood|quarter"]('+bb+');node["tourism"~"attraction|museum"]['+'"name"]('+bb+'););out geom;';
 var urls=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter'],i=0;
 function tenta(){if(i>=urls.length){status('Não consegui baixar agora. Tente de novo em alguns minutos.');return}
  fetch(urls[i++],{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'}}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){cb(converte(nm,lat,lon,j))}).catch(tenta)}
 tenta()}
function converte(nm,lat0,lon0,j){var KX=111320*Math.cos(lat0*Math.PI/180),KY=110540;function P(lon,lat){return [Math.round((lon-lon0)*KX),Math.round(-(lat-lat0)*KY)]}
 function flat(pts){var o=[pts[0][0],pts[0][1]];for(var i=1;i<pts.length;i++){o.push(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])}return o}
 var T={motorway:0,trunk:0,primary:1,secondary:2,tertiary:3,unclassified:4,residential:4,living_street:4},names=[],nid={},d={cidade:nm,names:names,roads:[],places:[],water:[],parks:[],marcos:[]};
 function N(s){if(!(s in nid)){nid[s]=names.length;names.push(s)}return nid[s]}
 j.elements.forEach(function(e){var t=e.tags||{};
  if(e.type=='way'&&e.geometry){var pts=e.geometry.map(function(g){return P(g.lon,g.lat)});if(pts.length<2)return;
   if(t.highway){var ty=t.highway.indexOf('_link')>0?5:(t.highway in T?T[t.highway]:4);d.roads.push([N(t.name||''),ty,flat(pts)])}
   else if(t.natural=='water'&&pts.length>3)d.water.push([flat(pts)]);else if(t.leisure=='park'&&pts.length>3)d.parks.push(flat(pts))}
  else if(e.type=='node'&&t.name){var p=P(e.lon,e.lat);if(t.place)d.places.push([t.name,p[0],p[1],t.place=='suburb'?1:0]);else d.marcos.push([t.name,p[0],p[1]])}});
 if(!d.places.length)d.places.push(['Centro',0,0,1]);return d}

/* ---------------- MENU ---------------- */
function status(t){$('status').textContent=t}
var MAPA_ATUAL=null;
function encheRuas(m){var dl=$('ruasLista');if(!dl)return;var seen={},h='';m.names.forEach(function(n){if(n&&!seen[n]){seen[n]=1;h+='<option value="'+n.replace(/"/g,'&quot;')+'">'}});dl.innerHTML=h}
function encheBairros(m){encheRuas(m);var s=$('bairroSel');s.innerHTML='<option value="-1">Aleatório</option>';m.bairros.forEach(function(b,i){var o=document.createElement('option');o.value=i;o.textContent=b[0];s.appendChild(o)})}
function carregaManaus(){status('Carregando Manaus…');setTimeout(function(){MAPA_ATUAL=prepara(window.MAPA_PADRAO);encheBairros(MAPA_ATUAL);status('')},30)}
$('cidade').onchange=function(){$('outra').style.display=this.value=='outra'?'block':'none';if(this.value=='manaus')carregaManaus()};
$('outraNome').onchange=function(){var v=this.value.trim();if(!v)return;baixaCidade(v,function(d){MAPA_ATUAL=prepara(d);MAPA_ATUAL.raw=d;encheBairros(MAPA_ATUAL);status('Pronto: '+d.cidade+' carregada!')})};
$('nome').value=localStorage.getItem('mc_nome')||'';var _r=localStorage.getItem('mc_rua');$('ruaNasce').value=_r===null?'Rua Coronel Victor Coutinho':_r;
if(localStorage.getItem('mc_modo'))$('modo').value=localStorage.getItem('mc_modo');if(localStorage.getItem('mc_graf'))$('graf').value=localStorage.getItem('mc_graf');
if(TOUCH&&!localStorage.getItem('mc_graf'))$('graf').value='leve';
function carregaScripts(lista,cb){if(!lista.length){cb();return}var s=document.createElement('script');s.src=lista[0];s.onload=function(){carregaScripts(lista.slice(1),cb)};s.onerror=function(){status('Falha ao carregar '+lista[0]);aviso('Não deu para abrir o 3D',3000)};document.body.appendChild(s)}
function inicia3D(){var q=$('graf').value;localStorage.setItem('mc_graf',q);
 var precisa=[];if(typeof THREE=='undefined')precisa.push('three.min.js');if(!window.PREDIOS_MANAUS&&M.cidade=='Manaus'&&!M.raw)precisa.push('predios-manaus.js');if(!window.MC3D)precisa.push('game3d.js');
 carregaScripts(precisa,function(){try{MC3D.inicia(window.MC,q)}catch(err){console.error(err);aviso('Erro no 3D: '+err.message,4000)}})}
function semAcento(t){return (t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
function achaRua(m,txt,bx,by){var q=semAcento(txt);if(!q)return null;var best=null,bd=1e18;
 m.roads.forEach(function(r){var nm=semAcento(m.names[r.n]);if(!nm||nm.indexOf(q)<0)return;var p=r.p[Math.floor(r.p.length/2)],d=(p[0]-bx)*(p[0]-bx)+(p[1]-by)*(p[1]-by)+(nm==q?0:1e10);if(d<bd){bd=d;best={x:p[0],y:p[1],nome:m.names[r.n]}}});return best}
function comeca(){if(!MAPA_ATUAL){status('Escolha a cidade primeiro');return false}M=MAPA_ATUAL;
 MODO3D=$('modo').value=='3d';localStorage.setItem('mc_modo',$('modo').value);document.body.classList.toggle('m3d',MODO3D);EU.nome=($('nome').value.trim()||'Jogador').slice(0,14);localStorage.setItem('mc_nome',EU.nome);
 var bi=+$('bairroSel').value,b=bi>=0?M.bairros[bi]:M.bairros[Math.floor(Math.random()*M.bairros.length)];var rt=$('ruaNasce').value.trim();localStorage.setItem('mc_rua',rt);var rn=achaRua(M,rt,b[1],b[2]);var rp=rn?{x:rn.x,y:rn.y}:(ruaPerto(b[1],b[2],400)||noAleatorio(b[1],b[2],0,800));if(rt&&!rn)aviso('Não achei essa rua, nasceu no bairro',2500);
 EU.x=rp?rp.x:b[1];EU.y=rp?rp.y:b[2];EU.carro=null;carros=[];missao=null;povoaTransito();
 $('menu').style.display='none';$('ctl').style.display=TOUCH?'block':'none';jogando=true;if(!(rt&&!rn))aviso('Você nasceu em '+(rn?rn.nome+' — ':'')+b[0]+'!',2500);
 if(document.documentElement.requestFullscreen&&TOUCH)document.documentElement.requestFullscreen().catch(function(){});
 if(MODO3D){$('cv').style.display='none';EU.a=-1.5708;inicia3D()}else $('cv').style.display='block';return true}
$('jogar').onclick=function(){if(comeca())sozinho=true};
carregaManaus();

/* ---------------- ONLINE (PeerJS, grátis, até ~8) ---------------- */
var peer=null,conns=[],host=false,conHost=null,tRede=0,sozinho=false,codigoSala='';
function gera(){var c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',s='';for(var i=0;i<5;i++)s+=c[Math.floor(Math.random()*c.length)];return s}
function meuEstado(){return {t:'p',id:peer&&peer.id,nome:EU.nome,x:Math.round(EU.x*10)/10,y:Math.round(EU.y*10)/10,a:Math.round(EU.a*100)/100,carro:!!EU.carro,cc:EU.carro?EU.carro.cor:null,cor:EU.cor,anda:EU.anda}}
$('criar').onclick=function(){if(typeof Peer=='undefined'){status('Online indisponível');return}codigoSala=gera();status('Criando sala…');
 peer=new Peer('mcity-'+codigoSala);peer.on('open',function(){host=true;if(comeca()){$('sala').style.display='block';$('sala').textContent='SALA '+codigoSala+' · passe o código pros amigos'}});
 peer.on('error',function(e){status('Erro no online: '+(e.type||e))});
 peer.on('connection',function(c){if(conns.length>=7){c.on('open',function(){c.send({t:'cheia'});setTimeout(function(){c.close()},500)});return}
  conns.push(c);c.on('data',function(d){if(d.t=='p'){d.id=c.peer;outros[c.peer]=d}});
  c.on('open',function(){c.send({t:'w',cidade:M.cidade,outra:M.raw?M.raw.cidade:null});aviso('Alguém entrou na sala!',1500)});
  c.on('close',function(){delete outros[c.peer];conns=conns.filter(function(x){return x!==c})})})};
$('entrar').onclick=function(){var cod=$('codigo').value.trim().toUpperCase();if(cod.length<4){status('Digite o código da sala');return}if(typeof Peer=='undefined'){status('Online indisponível');return}
 status('Entrando na sala '+cod+'…');peer=new Peer();peer.on('open',function(){conHost=peer.connect('mcity-'+cod,{reliable:false});
  conHost.on('open',function(){status('Conectado!')});
  conHost.on('data',function(d){if(d.t=='w'){if(d.outra&&(!MAPA_ATUAL||d.cidade!=MAPA_ATUAL.cidade)){baixaCidade(d.outra,function(m){MAPA_ATUAL=prepara(m);MAPA_ATUAL.raw=m;encheBairros(MAPA_ATUAL);comeca();$('sala').style.display='block';$('sala').textContent='Sala '+cod})}
    else{comeca();$('sala').style.display='block';$('sala').textContent='Sala '+cod}}
   else if(d.t=='s'){var vivos={};d.p.forEach(function(o){if(o.id===peer.id)return;vivos[o.id]=1;outros[o.id]=o});Object.keys(outros).forEach(function(k){if(!vivos[k])delete outros[k]})}
   else if(d.t=='cheia')status('Sala cheia')});
  conHost.on('close',function(){aviso('A sala fechou',2500);outros={}})});
 peer.on('error',function(e){status(e.type=='peer-unavailable'?'Sala não encontrada':'Erro no online: '+(e.type||e))})};
function rede(dt){if(!peer)return;tRede+=dt;if(tRede<0.1)return;tRede=0;
 if(host){var lista=[meuEstado()];Object.keys(outros).forEach(function(k){lista.push(outros[k])});var msg={t:'s',p:lista};conns.forEach(function(c){if(c.open)c.send(msg)})}
 else if(conHost&&conHost.open)conHost.send(meuEstado());
 var n=Object.keys(outros).length;$('online').style.display=n?'block':'none';$('online').textContent=n+' amigo'+(n>1?'s':'')+' online: '+Object.keys(outros).map(function(k){return outros[k].nome}).join(', ')}
})();
