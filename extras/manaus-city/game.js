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
   nd.w=Math.max(nd.w||0,RW[r[1]]);
   if(i>0){var pk=pts[i-1][0]+','+pts[i-1][1],pn=m.nodes[pk];if(pn!==nd){pn.nb.push(nd);nd.nb.push(pn)}}
   if(i>0)addSeg(m,ri,i-1,pts[i-1],p)}});
 conectaGrafo(m);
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
 m.policia=d.policia||(d===window.MAPA_PADRAO&&window.DELEGACIAS_MANAUS)||[];
 m.mini=fazMini(m);
 return m}
/* liga ruas que se cruzam/encostam sem nó comum (a simplificação do OSM tira esses nós) */
function conectaGrafo(m){var G=40,grid={},segs=[];
 m.roads.forEach(function(r,ri){for(var i=0;i<r.p.length-1;i++){var a=r.p[i],b=r.p[i+1],na=m.nodes[a[0]+','+a[1]],nb=m.nodes[b[0]+','+b[1]];if(na===nb)continue;var s={ri:ri,a:a,b:b,na:na,nb:nb,w:RW[r.t]};segs.push(s);
  var x0=Math.floor((Math.min(a[0],b[0])-3)/G),x1=Math.floor((Math.max(a[0],b[0])+3)/G),y0=Math.floor((Math.min(a[1],b[1])-3)/G),y1=Math.floor((Math.max(a[1],b[1])+3)/G);
  for(var x=x0;x<=x1;x++)for(var y=y0;y<=y1;y++){var k=x+','+y;(grid[k]||(grid[k]=[])).push(s)}}});
 function liga(p,q){if(p===q||p.nb.indexOf(q)>=0)return;p.nb.push(q);q.nb.push(p)}
 var nT=0,nX=0;
 // pontas de rua encostando no meio de outra rua (T)
 m.roads.forEach(function(r,ri){[r.p[0],r.p[r.p.length-1]].forEach(function(e){var n=m.nodes[e[0]+','+e[1]],l=grid[Math.floor(e[0]/G)+','+Math.floor(e[1]/G)];if(!n||!l)return;var best=null,bd=3.5;
  for(var i=0;i<l.length;i++){var s=l[i];if(s.ri===ri||s.na===n||s.nb===n)continue;var dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],L=dx*dx+dy*dy,t=L?((e[0]-s.a[0])*dx+(e[1]-s.a[1])*dy)/L:0;if(t<0||t>1)continue;var d=Math.hypot(e[0]-s.a[0]-t*dx,e[1]-s.a[1]-t*dy);if(d<bd){bd=d;best=s}}
  if(best&&n.nb.indexOf(best.na)<0&&n.nb.indexOf(best.nb)<0){liga(n,best.na);liga(n,best.nb);n.w=Math.max(n.w||0,best.w);nT++}})});
 // cruzamentos sem nó (X)
 Object.keys(grid).forEach(function(k){var l=grid[k],gx=+k.split(',')[0],gy=+k.split(',')[1];for(var i=0;i<l.length;i++)for(var j=i+1;j<l.length;j++){var s=l[i],u=l[j];if(s.ri===u.ri)continue;
  if(s.na===u.na||s.na===u.nb||s.nb===u.na||s.nb===u.nb)continue;var rx=s.b[0]-s.a[0],ry=s.b[1]-s.a[1],qx=u.b[0]-u.a[0],qy=u.b[1]-u.a[1],den=rx*qy-ry*qx;if(Math.abs(den)<1e-6)continue;
  var wx=u.a[0]-s.a[0],wy=u.a[1]-s.a[1],t=(wx*qy-wy*qx)/den,v=(wx*ry-wy*rx)/den;if(t<=0.001||t>=0.999||v<=0.001||v>=0.999)continue;var X=s.a[0]+rx*t,Y=s.a[1]+ry*t;if(Math.floor(X/G)!==gx||Math.floor(Y/G)!==gy)continue;
  var key=Math.round(X)+','+Math.round(Y),nd=m.nodes[key];if(!nd){nd=m.nodes[key]={x:X,y:Y,nb:[],id:m.nodeList.length,w:Math.max(s.w,u.w)};m.nodeList.push(nd)}
  liga(nd,s.na);liga(nd,s.nb);liga(nd,u.na);liga(nd,u.nb);nX++}});
 return [nT,nX]}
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
var MODO3D=false,MODOSNES=false;
function modeloAleatorio(){var r=Math.random();return r<.42?'sedan':r<.57?'hatch':r<.7?'pickup':r<.8?'taxi':r<.91?'moto':'bus'}
function novoCarroIA(no){var nb=no.nb[Math.floor(Math.random()*no.nb.length)];if(!nb)return null;
 return {x:no.x,y:no.y,a:Math.atan2(nb.y-no.y,nb.x-no.x),v:8+Math.random()*7,de:no,para:nb,cor:CORES[Math.floor(Math.random()*CORES.length)],ia:true,m:modeloAleatorio()}}
function povoaTransito(){carros=carros.filter(function(c){return !c.ia||Math.hypot(c.x-EU.x,c.y-EU.y)<1000});
 var tent=0;while((carros.filter(function(c){return c.ia}).length<55||carros.filter(function(c){return Math.hypot(c.x-EU.x,c.y-EU.y)<220}).length<10)&&tent++<80){var perto=carros.filter(function(c){return Math.hypot(c.x-EU.x,c.y-EU.y)<220}).length;var rp=perto<10?noAleatorio(EU.x,EU.y,20,200):noAleatorio(EU.x,EU.y,200,900);if(!rp)break;
  var p=rp.r.p,best=p[0],bd=1e9;p.forEach(function(q){var d=Math.hypot(q[0]-rp.x,q[1]-rp.y);if(d<bd){bd=d;best=q}});var no=M.nodes[best[0]+','+best[1]];if(no&&no.nb.length){var c=novoCarroIA(no);if(c)carros.push(c)}}}
function andaIA(c,dt){var dx=c.para.x-c.x,dy=c.para.y-c.y,d=Math.hypot(dx,dy),passo=c.v*dt;
 // freia se o jogador está na frente
 var fx=Math.cos(c.a),fy=Math.sin(c.a),px=EU.x-c.x,py=EU.y-c.y,frente=px*fx+py*fy,lado=Math.abs(-px*fy+py*fx);
 if(frente>0&&frente<14&&lado<3.5)passo*=0.1;
 else for(var q=0;q<peds.length;q++){var pp=peds[q];if(pp.st!='cruza'&&pp.st!='cai')continue;var qx=pp.x-c.x,qy=pp.y-c.y,qf=qx*fx+qy*fy;if(qf>0&&qf<12&&Math.abs(-qx*fy+qy*fx)<3){passo*=0.05;break}}
 if(d<=passo){c.x=c.para.x;c.y=c.para.y;var op=c.para.nb.filter(function(n){return n!==c.de});if(!op.length)op=c.para.nb;var nx=op[Math.floor(Math.random()*op.length)];c.de=c.para;c.para=nx}
 else{c.x+=dx/d*passo;c.y+=dy/d*passo}
 var alvo=Math.atan2(c.para.y-c.y,c.para.x-c.x),da=((alvo-c.a+Math.PI*3)%(Math.PI*2))-Math.PI;c.a+=da*Math.min(1,dt*6)}

/* ---------------- ENTRADA ---------------- */
var K={};window.addEventListener('keydown',function(e){if(!jogando)return;K[e.key.toLowerCase()]=true;
 if(e.key=='e'||e.key=='E'||e.key=='Enter')acaoE();if(listaAberta()&&/^[0-6]$/.test(e.key)){escolheLista(+e.key);return}if(e.key=='Escape'&&listaAberta()){fechaLista();return}if(e.key=='m'||e.key=='M')abreLista();if(e.key=='h'||e.key=='H')buzina();if(e.key=='Tab'){e.preventDefault();mapaGrande=!mapaGrande}});
window.addEventListener('keyup',function(e){K[e.key.toLowerCase()]=false});
var JX=0,JY=0,RUN=false,stick=$('stick'),nub=$('nub'),stId=null;
function stickMove(t){var r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=t.clientX-cx,dy=t.clientY-cy,R=r.width/2,d=Math.hypot(dx,dy);if(d>R){dx*=R/d;dy*=R/d}
 JX=dx/R;JY=dy/R;nub.style.transform='translate('+dx+'px,'+dy+'px)'}
stick.addEventListener('touchstart',function(e){e.preventDefault();stId=e.changedTouches[0].identifier;stickMove(e.changedTouches[0])},{passive:false});
stick.addEventListener('touchmove',function(e){e.preventDefault();for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===stId)stickMove(e.changedTouches[i])},{passive:false});
function stickFim(e){for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===stId){JX=JY=0;stId=null;nub.style.transform=''}}
stick.addEventListener('touchend',stickFim);stick.addEventListener('touchcancel',stickFim);
function botao(id,ini,fim){var b=$(id);b.addEventListener('touchstart',function(e){e.preventDefault();ini()},{passive:false});if(fim)b.addEventListener('touchend',function(e){e.preventDefault();fim()},{passive:false})}
botao('bE',function(){acaoE()});botao('bRun',function(){RUN=true},function(){RUN=false});botao('bM',function(){abreLista()});botao('bH',function(){buzina()});botao('bMap',function(){mapaGrande=!mapaGrande});
function entrada(){var x=JX,y=JY,run=RUN,sx=JX,giro=0;
 if(K['w']||K['arrowup'])y=-1;if(K['s']||K['arrowdown'])y=1;if(K['a']||K['arrowleft'])x=-1;if(K['d']||K['arrowright'])x=1;if(K['shift']||K[' '])run=true;
 if(K['a'])sx=-1;if(K['d'])sx=1;if(K['arrowleft'])giro=-1;if(K['arrowright'])giro=1;
 return {x:x,y:y,run:run,sx:sx,giro:giro}}
function bloqueado(x,y){return MODO3D&&window.MC3D&&MC3D.bloqueia?MC3D.bloqueia(x,y):false}

/* ---------------- AÇÕES ---------------- */
function aviso(t,ms){var m=$('msg');m.innerHTML=t;m.style.display='block';clearTimeout(aviso.t);aviso.t=setTimeout(function(){m.style.display='none'},ms||2200)}
function acaoE(){if(EU.carro){var c=EU.carro;c.ia=false;c.v=0;EU.carro=null;EU.x=c.x+Math.cos(c.a+1.57)*2.6;EU.y=c.y+Math.sin(c.a+1.57)*2.6;EU.v=0;zoom=3;return}
 var best=null,bd=8;carros.forEach(function(c){if(c.fiscal||c.policia||c.m=='policia')return;var d=Math.hypot(c.x-EU.x,c.y-EU.y);if(d<bd){bd=d;best=c}});
 if(best){best.ia=false;EU.carro=best;EU.v=best.v*0.3;EU.a=best.a;EU.x=best.x;EU.y=best.y;zoom=2;aviso('Você pegou um carro!',1400)}}
/* ---------------- PEDESTRES (NPCs nas calçadas) ---------------- */
var peds=[],tPed=0,NPED=TOUCH?50:64;
var PELE=['#f1c7a0','#e0b088','#c89060','#a86a40','#7a4a2a','#5a3420'],CABS=['#1a1210','#2a1a12','#4a2a18','#7a4a20','#c8a060','#9a9a9a','#8a2818','#1a1a2a'],
 CAMS=['#e11d48','#2563eb','#16a34a','#f59e0b','#f8f8f8','#7c3aed','#0891b2','#ea580c','#facc15','#ec4899','#84cc16','#1e293b','#14b8a6','#dc2626'],CALS=['#2f4f9f','#303038','#6a5a40','#c0c0c8','#8a2a4a','#3f6f3f','#1e3a6a','#f0f0f0'];
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function visualPed(){var r=Math.random();return {pele:pick(PELE),cab:pick(CABS),cam:pick(CAMS),cal:pick(CALS),ac:r<.14?'guarda':r<.34?'bolsa':r<.47?'bone':null,gc:pick(['#e11d48','#2563eb','#facc15','#16a34a','#111827','#f8f8f8','#f97316']),longo:Math.random()<.4}}
function segsPerto(x,y,r){var l=[];celulasVisiveis(x-r,y-r,x+r,y+r,function(c){for(var i=0;i<c.segs.length;i++)l.push(c.segs[i])});return l}
function novoPed(segs,x0,y0,r0,r1){if(!segs.length)return null;for(var k=0;k<10;k++){var s=segs[Math.floor(Math.random()*segs.length)],r=M.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1];
  var f=Math.random(),x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f,d=Math.hypot(x-x0,y-y0);if(d<r0||d>r1)continue;
  var na=M.nodes[a[0]+','+a[1]],nb=M.nodes[b[0]+','+b[1]];if(!na||!nb||na===nb)continue;var ida=Math.random()<.5;
  var p={bx:x,by:y,de:ida?na:nb,para:ida?nb:na,off:RW[r.t]/2+1.1,v:0.9+Math.random()*0.7,vis:visualPed(),st:'anda',t:0,a:0,anda:Math.random()*9,dx:0,dy:0,vx:0,vy:0,x:x,y:y,id:Math.floor(Math.random()*1e9)};
  if(Math.random()<.06)p.v=2.6;p.lat=(Math.random()<.5?1:-1)*p.off;posPed(p,1);if(naAgua(p.x,p.y))continue;return p}return null}
function posPed(p,k){var dx=p.para.x-p.de.x,dy=p.para.y-p.de.y,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L,tx=p.bx+nx*p.lat+p.dx,ty=p.by+ny*p.lat+p.dy;
 if(k>=1){p.x=tx;p.y=ty}else{p.x+=(tx-p.x)*k;p.y+=(ty-p.y)*k}}
function andaPed(p,dt){p.t+=dt;var k=Math.min(1,dt*6);
 if(p.st=='cai'){var q=Math.pow(0.03,dt);p.vx*=q;p.vy*=q;p.dx+=p.vx*dt;p.dy+=p.vy*dt;posPed(p,1);if(p.t>2.6){p.st='foge';p.t=0}return}
 if(p.st=='espera'){p.a=Math.atan2(EU.y-p.y,EU.x-p.x);p.anda=0;return}
 if(p.st=='susto'){p.dx+=p.vx*dt;p.dy+=p.vy*dt;var q2=Math.pow(0.15,dt);p.vx*=q2;p.vy*=q2;p.anda+=dt*7;if(Math.hypot(p.vx,p.vy)>0.5)p.a=Math.atan2(p.vy,p.vx);posPed(p,1);if(p.t>1.4){p.st='foge';p.t=0}return}
 var sp=p.v;if(p.st=='foge'){sp=3.8;if(p.t>2.5){p.st='anda';p.t=0}}
 var dk=Math.pow(0.6,dt);p.dx*=dk;p.dy*=dk;
 var ux=p.para.x-p.de.x,uy=p.para.y-p.de.y,uL=Math.hypot(ux,uy)||1;
 if(p.st=='cruza'){var s=p.cruzaPara>p.lat?1:-1;p.lat+=s*sp*1.15*dt;p.anda+=sp*dt;p.a=Math.atan2(ux/uL*s,-uy/uL*s);if((p.cruzaPara-p.lat)*s<=0){p.lat=p.cruzaPara;p.st='anda'}posPed(p,k);return}
 var dx=p.para.x-p.bx,dy=p.para.y-p.by,d=Math.hypot(dx,dy),passo=sp*dt,w=p.para.w||8;
 if(!p.cruzou&&p.para.nb.length>=3&&d<w/2+2.6&&d>w/2+0.8){p.cruzou=true;if(Math.random()<.4&&p.st=='anda'){p.st='cruza';p.cruzaPara=-p.lat;return}}
 if(d<=passo){p.bx=p.para.x;p.by=p.para.y;var op=p.para.nb.filter(function(n){return n!==p.de}),volta=!op.length;if(volta)op=p.para.nb;var nx=pick(op);p.de=p.para;p.para=nx;p.cruzou=false;
  var off=Math.min(p.de.w||8,p.para.w||8)/2+1.1;p.lat=(p.lat<0?-1:1)*(volta?-1:1)*off}
 else{p.bx+=dx/d*passo;p.by+=dy/d*passo}
 p.anda+=passo;p.a=Math.atan2(dy,dx);posPed(p,k)}
function reagePeds(){var cs=[];if(EU.carro)cs.push(EU.carro);if(MIS&&MIS.fiscal)cs.push(MIS.fiscal);
 for(var i=0;i<cs.length;i++){var c=cs[i],v=Math.abs(c.v);if(v<1)continue;var fx=Math.cos(c.a)*(c.v<0?-1:1),fy=Math.sin(c.a)*(c.v<0?-1:1);
  for(var j=0;j<peds.length;j++){var p=peds[j];if(p.st=='cai'||p.dentro)continue;var px=p.x-c.x,py=p.y-c.y;if(Math.abs(px)>18||Math.abs(py)>18)continue;
   var fr=px*fx+py*fy,la=-px*fy+py*fx,d=Math.hypot(px,py);
   if(d<2.1&&v>3.5){p.st='cai';p.t=0;p.vx=fx*v*0.45+(la>0?1:-1)*-fy*2;p.vy=fy*v*0.45+(la>0?1:-1)*fx*2;c.v*=0.85;if(c===EU.carro){aviso(pick(['Opa! Foi mal!','Eita! Cuidado, mano!','Égua! Olha o pedestre!']),1200);if(POL.cdPed<=0){POL.cdPed=1.2;procurado(1,'Derrubou um pedestre! A polícia vem aí.')}if(p.pass&&MIS&&MIS.tipo=='taxi'&&MIS.etapa==0){fimMis(false,'O passageiro levou um susto e desistiu!')}}}
   else if(v>8&&fr>0&&fr<v*1.4+4&&Math.abs(la)<4.5&&(p.st=='anda'||p.st=='cruza'||p.st=='foge')&&!p.pass){var sg=la>=0?1:-1;p.st='susto';p.t=0;p.vx=-fy*sg*6;p.vy=fx*sg*6}}}}
function buzina(){if(!jogando)return;if(EU.carro){bip();for(var j=0;j<peds.length;j++){var p=peds[j];if(p.pass||p.st=='cai')continue;var dx=p.x-EU.x,dy=p.y-EU.y,d=Math.hypot(dx,dy);if(d<28&&d>0.1){p.st='susto';p.t=0;p.vx=dx/d*5;p.vy=dy/d*5}}aviso('BI-BI!',600)}else aviso('Buzina só de carro',900)}
var AC=null;function bip(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();var o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;o.type='square';o.frequency.setValueAtTime(420,t);o.frequency.setValueAtTime(520,t+0.14);g.gain.setValueAtTime(0.06,t);g.gain.setValueAtTime(0,t+0.3);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+0.32)}catch(e){}}
function atualizaPeds(dt){for(var i=0;i<peds.length;i++)andaPed(peds[i],dt);reagePeds();tPed+=dt;if(tPed<0.5)return;tPed=0;
 peds=peds.filter(function(p){return p.pass||Math.hypot(p.x-EU.x,p.y-EU.y)<260});
 if(peds.length<NPED){var segs=segsPerto(EU.x,EU.y,200),r0=peds.length<NPED*0.5?10:90;for(var n=0;n<10&&peds.length<NPED;n++){var p=novoPed(segs,EU.x,EU.y,r0,200);if(p)peds.push(p)}}}

/* ---------------- MISSÕES ---------------- */
var TIPOS={
 entrega:{nome:'Entrega',cor:'#f97316',letra:'E',desc:'Leve a encomenda antes do tempo acabar'},
 taxi:{nome:'Táxi',cor:'#facc15',letra:'T',desc:'Pegue o passageiro e leve ao destino (gorjeta se for rápido)'},
 corrida:{nome:'Corrida de rua',cor:'#ef4444',letra:'C',desc:'Checkpoints numa avenida de verdade, contra o relógio'},
 moto:{nome:'Moto-entrega de açaí',cor:'#a855f7',letra:'A',desc:'Pegue a moto da loja e entregue o açaí geladinho'},
 turismo:{nome:'Turismo',cor:'#22d3ee',letra:'F',desc:'Tire fotos dos pontos turísticos da cidade'},
 fuga:{nome:'Fuga do fiscal',cor:'#3b82f6',letra:'!',desc:'Despiste o fiscal trapalhão por 40 segundos'}};
var ORDEM=['entrega','taxi','corrida','moto','turismo','fuga'];
var MIS=null,givers=[],tGiv=0,cdGiv=0;
var stats={};try{stats=JSON.parse(localStorage.getItem('mc_stats')||'{}')||{}}catch(e){}
var album={};try{album=JSON.parse(localStorage.getItem('mc_album')||'{}')||{}}catch(e){}
var HIST={
 entrega:['Dona Socorro do tacacá esqueceu a cuia de um cliente! Leve até {rua}.','Um X-Caboquinho caprichado pra {rua}. Corre antes que esfrie, mano!','Encomenda de tucumã fresquinho pra {rua}, no {bairro}. Vai lá!','Bolo de macaxeira da padaria pra uma festa na {rua}. Égua, tá atrasado!'],
 taxi:['Um passageiro tá acenando ali perto. Leva ele com cuidado!','Uma senhora com sacolas da feira precisa de corrida. Busca ela!','Um torcedor do Boi quer chegar rápido no ensaio. Pega ele!'],
 corrida:['Desafio na {rua}! Passe por todos os checkpoints antes do tempo.','A galera do grau marcou um racha de mentirinha na {rua}. Mostra quem manda!'],
 moto:['Açaí da Dona Graça: 2 litros com tapioca pra {rua}. Pega a moto da loja!','Pedido de açaí com farinha de tapioca e banana pra {rua}. De moto é mais rápido!'],
 turismo:['Uma turista do Sul quer fotos de Manaus pro Instagram. Leva ela nos pontos!','Um grupo de gringos quer conhecer a cidade. Bora tirar umas fotos pai d\'égua!'],
 fuga:['O Fiscal Zé Multinha te viu parado na calçada! Despista ele por 40 s.','Lá vem o fiscal trapalhão com o apito! Foge dele (sem bater) por 40 s.']};
function hist(t,o){var s=pick(HIST[t]);return s.replace('{rua}',o.rua||'a rua').replace('{bairro}',o.bairro||'bairro')}
function salvaGrana(){localStorage.setItem('mc_grana',grana)}
function ganha(n){grana+=n;salvaGrana()}
function destino(r0,r1){var rp=noAleatorio(EU.x,EU.y,r0,r1);if(!rp)return null;return {x:rp.x,y:rp.y,rua:M.names[rp.r.n]||'uma rua sem nome',bairro:bairroPerto(rp.x,rp.y)}}
function alvo(x,y,rotulo,extra){missao={x:x,y:y,rua:rotulo,tipo:MIS?MIS.tipo:'',cor:MIS?TIPOS[MIS.tipo].cor:'#ffd54a'};if(extra)for(var k in extra)missao[k]=extra[k]}
function fimMis(ok,msg,premio){var t=MIS&&MIS.tipo;if(MIS&&MIS.fiscal){carros=carros.filter(function(c){return c!==MIS.fiscal})}
 if(MIS&&MIS.pass&&MIS.pass.dentro){MIS.pass.dentro=false;MIS.pass.pass=false}
 if(MIS&&MIS.pass){MIS.pass.pass=false;if(MIS.pass.st=='espera')MIS.pass.st='anda'}
 if(ok&&premio){ganha(premio);stats[t]=(stats[t]||0)+1;localStorage.setItem('mc_stats',JSON.stringify(stats))}
 aviso((ok?'MISSÃO CUMPRIDA!':'MISSÃO FALHOU')+'<br><span style="font-size:2.6vmin">'+msg+(ok&&premio?' +R$ '+premio:'')+'</span>',3200);
 givers=givers.filter(function(g){return g.tipo!==t});MIS=null;missao=null;cdGiv=4}
var AVENIDAS=['Avenida Djalma Batista','Avenida Constantino Nery','Avenida Torquato Tapajós','Avenida Eduardo Ribeiro','Avenida Getúlio Vargas','Avenida Sete de Setembro','Avenida Brasil','Avenida André Araújo','Avenida Governador José Lindoso','Avenida Grande Circular','Avenida Autaz Mirim','Avenida Coronel Teixeira','Avenida do Turismo'];
function cadeiaAvenida(){var porNome={};M.roads.forEach(function(r){var n=M.names[r.n];if(n)(porNome[n]=porNome[n]||[]).push(r)});
 function distRoad(rs){var bd=1e18;rs.forEach(function(r){r.p.forEach(function(p){var d=(p[0]-EU.x)*(p[0]-EU.x)+(p[1]-EU.y)*(p[1]-EU.y);if(d<bd)bd=d})});return Math.sqrt(bd)}
 var best=null,bd=1e18;AVENIDAS.forEach(function(n){if(!porNome[n])return;var d=distRoad(porNome[n]);if(d<bd){bd=d;best=n}});
 if(!best||bd>4500){best=null;bd=1e18;Object.keys(porNome).forEach(function(n){var rs=porNome[n];if(rs[0].t>2)return;var L=0;rs.forEach(function(r){for(var i=1;i<r.p.length;i++)L+=Math.hypot(r.p[i][0]-r.p[i-1][0],r.p[i][1]-r.p[i-1][1])});if(L<1500)return;var d=distRoad(rs);if(d<bd){bd=d;best=n}})}
 if(!best)return null;var rs=porNome[best].slice(),st=null,sd=1e18;rs.forEach(function(r){r.p.forEach(function(p){var d=Math.hypot(p[0]-EU.x,p[1]-EU.y);if(d<sd){sd=d;st=r}})});
 var usados=[st],ch=st.p.slice(),L=0;function comp(){L=0;for(var i=1;i<ch.length;i++)L+=Math.hypot(ch[i][0]-ch[i-1][0],ch[i][1]-ch[i-1][1])}comp();
 function estende(fim){for(var it=0;it<60&&L<2800;it++){var e=fim?ch[ch.length-1]:ch[0],e2=fim?ch[ch.length-2]:ch[1],dx=e[0]-e2[0],dy=e[1]-e2[1],achou=null,inv=false,bdot=-2;
  rs.forEach(function(r){if(usados.indexOf(r)>=0)return;var a=r.p[0],b=r.p[r.p.length-1],q;
   if(Math.hypot(a[0]-e[0],a[1]-e[1])<2)q=[r,false,r.p[1]];else if(Math.hypot(b[0]-e[0],b[1]-e[1])<2)q=[r,true,r.p[r.p.length-2]];else return;
   var vx=q[2][0]-e[0],vy=q[2][1]-e[1],dot=(vx*dx+vy*dy)/((Math.hypot(vx,vy)*Math.hypot(dx,dy))||1);if(dot>bdot){bdot=dot;achou=q[0];inv=q[1]}});
  if(!achou||bdot<-0.3)break;usados.push(achou);var pts=achou.p.slice();if(inv)pts.reverse();
  if(fim)ch=ch.concat(pts.slice(1));else{pts.reverse();ch=pts.slice(0,-1).concat(ch)}comp()}}
 estende(true);estende(false);if(L<500)return null;
 var cps=[ch[0].slice()],acc=0;for(var i=1;i<ch.length;i++){acc+=Math.hypot(ch[i][0]-ch[i-1][0],ch[i][1]-ch[i-1][1]);if(acc>=280){cps.push(ch[i].slice());acc=0}}
 var ult=ch[ch.length-1];if(Math.hypot(ult[0]-cps[cps.length-1][0],ult[1]-cps[cps.length-1][1])>80)cps.push(ult.slice());
 var d0=Math.hypot(cps[0][0]-EU.x,cps[0][1]-EU.y),d1=Math.hypot(ult[0]-EU.x,ult[1]-EU.y);if(d1<d0)cps.reverse();
 return {nome:best,cps:cps,L:L}}
var FAMOSOS=['Teatro Amazonas','Mercado Municipal Adolpho Lisboa','Praia da Ponta Negra','Encontro das Águas','Ponte Rio Negro','Palácio Rio Negro','Catedral Metropolitana','Bosque da Ciência','Parque Municipal do Mindú','Museu da Amazônia MUSA','Palacete Provincial','Mirante Lúcia Almeida'];
function iniciaMissao(tipo){if(!jogando)return;fechaLista();if(MIS){aviso('Termine ou desista da missão atual (M)',1800);return}
 var o={},txt='';
 if(tipo=='entrega'){var d=destino(600,2200);if(!d){aviso('Sem destino por perto');return}var dist=Math.hypot(d.x-EU.x,d.y-EU.y);
  MIS={tipo:tipo,etapa:1,premio:Math.round(dist/8)+50,fim:Date.now()+Math.max(60,dist/7)*1000,dest:d};alvo(d.x,d.y,d.rua,{bairro:d.bairro});txt=hist(tipo,d)}
 else if(tipo=='taxi'){var p=null,sg=segsPerto(EU.x,EU.y,260);for(var tn=0;tn<6&&!p;tn++)p=novoPed(sg,EU.x,EU.y,40,150+tn*20);if(!p){aviso('Nenhum passageiro por perto');return}
  p.st='espera';p.pass=true;p.vis.cam='#facc15';peds.push(p);MIS={tipo:tipo,etapa:0,pass:p};alvo(p.x,p.y,'Passageiro');txt=hist(tipo,{})}
 else if(tipo=='corrida'){var c=cadeiaAvenida();if(!c){aviso('Não achei uma avenida boa para corrida');return}
  MIS={tipo:tipo,etapa:0,cps:c.cps,cp:0,nome:c.nome,L:c.L,premio:Math.round(150+c.L/10)};alvo(c.cps[0][0],c.cps[0][1],'Largada: '+c.nome);txt=hist(tipo,{rua:c.nome})}
 else if(tipo=='moto'){var m=null;if(EU.carro&&EU.carro.m=='moto')m=EU.carro;else{var rp=ruaPerto(EU.x,EU.y,80)||{x:EU.x,y:EU.y};m={x:rp.x+3,y:rp.y+2,a:0,v:0,cor:'#7c3aed',m:'moto',ia:false,loja:true};carros.push(m)}
  var d2=destino(500,1600);if(!d2){aviso('Sem destino por perto');return}MIS={tipo:tipo,etapa:m===EU.carro?1:0,moto:m,dest:d2};
  if(MIS.etapa==1)comecaMoto();else alvo(m.x,m.y,'Moto da loja');txt=hist(tipo,d2)}
 else if(tipo=='turismo'){var lst=M.marcos.filter(function(mc){return FAMOSOS.some(function(f){return mc[0].indexOf(f)>=0})});if(lst.length<3)lst=M.marcos.slice();
  if(!lst.length){aviso('Esta cidade não tem pontos turísticos no mapa');return}
  var x=EU.x,y=EU.y,rota=[],rest=lst.slice();while(rota.length<3&&rest.length){rest.sort(function(a,b){return Math.hypot(a[1]-x,a[2]-y)-Math.hypot(b[1]-x,b[2]-y)});var n=rest.shift();rota.push(n);x=n[1];y=n[2]}
  MIS={tipo:tipo,etapa:0,rota:rota,i:0,fotos:0,ganho:0};alvo(rota[0][1],rota[0][2],rota[0][0]);txt=hist(tipo,{})}
 else if(tipo=='fuga'){if(!EU.carro){aviso('Pegue um carro antes (E)!',1800);return}var b=EU.carro,bx=EU.x-Math.cos(b.a)*70,by=EU.y-Math.sin(b.a)*70,rp2=ruaPerto(bx,by,120)||{x:bx,y:by};
  var f={x:rp2.x,y:rp2.y,a:Math.atan2(EU.y-rp2.y,EU.x-rp2.x),v:0,cor:'#f8fafc',m:'fiscal',ia:false,fiscal:true};carros.push(f);MIS={tipo:tipo,etapa:1,fiscal:f,t:0,longe:0};missao=null;txt=hist(tipo,{})}
 MIS.ini=Date.now();aviso(TIPOS[tipo].nome.toUpperCase()+'!<br><span style="font-size:2.6vmin">'+txt+'</span>',4200)}
function comecaMoto(){var d=MIS.dest,dist=Math.hypot(d.x-EU.x,d.y-EU.y);MIS.etapa=1;MIS.fim=Date.now()+(dist/9+25)*1000;MIS.premio=Math.round(dist/6)+80;alvo(d.x,d.y,d.rua,{bairro:d.bairro})}
function foto(nome){var fl=$('flash');if(fl){fl.style.display='block';fl.style.opacity='1';setTimeout(function(){fl.style.opacity='0'},80);setTimeout(function(){fl.style.display='none'},500)}
 var novo=!album[nome];album[nome]=1;localStorage.setItem('mc_album',JSON.stringify(album));return novo}
function seg(ms){return Math.max(0,Math.ceil(ms/1000))}
function atualizaMissao(dt){var H=$('missao'),agora=Date.now();
 // ícones de missão pelo mapa
 tGiv+=dt;cdGiv-=dt;if(tGiv>1){tGiv=0;givers=givers.filter(function(g){return Math.hypot(g.x-EU.x,g.y-EU.y)<1500});
  ORDEM.forEach(function(t){if(givers.some(function(g){return g.tipo==t}))return;var rp=noAleatorio(EU.x,EU.y,90,520);if(rp)givers.push({tipo:t,x:rp.x,y:rp.y})})}
 if(!MIS&&cdGiv<=0)for(var i=0;i<givers.length;i++){var g=givers[i];if(Math.hypot(g.x-EU.x,g.y-EU.y)<(EU.carro?10:6)){iniciaMissao(g.tipo);break}}
 if(!MIS)return;var t=MIS.tipo,c=EU.carro,v=c?Math.abs(c.v):0;
 if(t=='entrega'){var d=Math.hypot(missao.x-EU.x,missao.y-EU.y),r=seg(MIS.fim-agora);if(d<15){fimMis(true,'Entregue! Cliente feliz.',MIS.premio);return}if(r<=0){fimMis(false,'Tempo esgotado!');return}
  H.textContent='Entrega: '+missao.rua+' · '+Math.round(d)+' m · '+r+'s'}
 else if(t=='taxi'){var p=MIS.pass;
  if(MIS.etapa==0){missao.x=p.x;missao.y=p.y;var dp=Math.hypot(p.x-EU.x,p.y-EU.y);
   if(dp<9&&c&&v<3.5){p.dentro=true;peds=peds.filter(function(q){return q!==p});var dd=destino(700,1800);if(!dd){fimMis(false,'Sem destino');return}var dist=Math.hypot(dd.x-EU.x,dd.y-EU.y);
    MIS.etapa=1;MIS.dest=dd;MIS.fim=agora+(dist/9+30)*1000;MIS.base=Math.round(dist/7)+40;alvo(dd.x,dd.y,dd.rua,{bairro:dd.bairro});aviso('Passageiro embarcou!<br><span style="font-size:2.6vmin">"Me leva na '+dd.rua+', por favor!"</span>',2600)}
   else if(dp<9&&!c&&!MIS.avisou){MIS.avisou=1;aviso('Pegue um carro para levar o passageiro! (E)',2200)}
   H.textContent='Táxi: busque o passageiro · '+Math.round(dp)+' m'+(c?'':' · pegue um carro')}
  else{var d3=Math.hypot(missao.x-EU.x,missao.y-EU.y),r3=seg(MIS.fim-agora);
   if(d3<15&&v<4){var gj=Math.round(Math.min(MIS.base*0.6,Math.max(0,(MIS.fim-agora)/1000)*0.8));p.dentro=false;p.pass=false;var np=novoPed(segsPerto(EU.x,EU.y,60),EU.x,EU.y,0,60);if(np){np.vis=p.vis;peds.push(np)}
    fimMis(true,'Corrida paga'+(gj?' + gorjeta de R$ '+gj:'')+'. "Valeu, mano!"',MIS.base+gj);return}
   if(r3<=0){p.dentro=false;fimMis(false,'"Égua, demorou! Desço aqui mesmo."');return}
   H.textContent='Táxi: '+missao.rua+' · '+Math.round(d3)+' m · '+r3+'s'+(d3<15?' · pare o carro':'')}}
 else if(t=='corrida'){var cp=MIS.cps[MIS.cp],d4=Math.hypot(cp[0]-EU.x,cp[1]-EU.y);
  if(d4<(MIS.etapa==0?20:18)&&c){if(MIS.etapa==0){MIS.etapa=1;MIS.fim=agora+(MIS.L/17+20)*1000;aviso('VALENDO! Siga os checkpoints da '+MIS.nome,1800)}MIS.cp++;
   if(MIS.cp>=MIS.cps.length){var tt=(agora-MIS.fim)/1000+MIS.L/17+20;fimMis(true,'Chegou em '+tt.toFixed(1)+' s!',MIS.premio+Math.round(seg(MIS.fim-agora)*3));return}
   var nx=MIS.cps[MIS.cp];alvo(nx[0],nx[1],MIS.nome+' · checkpoint '+(MIS.cp+1)+'/'+MIS.cps.length);if(MIS.cp>1)aviso('Checkpoint!',600)}
  else if(d4<20&&!c&&!MIS.avisou){MIS.avisou=1;aviso('Corrida é de carro! Pegue um (E)',2000)}
  if(MIS&&MIS.etapa==1&&agora>MIS.fim){fimMis(false,'O tempo acabou na '+MIS.nome+'!');return}
  if(MIS)H.textContent=MIS.etapa==0?'Corrida: vá até a largada na '+MIS.nome+' · '+Math.round(d4)+' m':'Corrida '+MIS.cp+'/'+MIS.cps.length+' · '+Math.round(d4)+' m · '+seg(MIS.fim-agora)+'s'}
 else if(t=='moto'){if(MIS.etapa==0){missao.x=MIS.moto.x;missao.y=MIS.moto.y;if(c&&c.m=='moto'){MIS.moto=c;comecaMoto();aviso('Bora! Açaí na garupa.',1500)}else H.textContent='Açaí: suba na moto da loja (E) · '+Math.round(Math.hypot(MIS.moto.x-EU.x,MIS.moto.y-EU.y))+' m'}
  if(MIS.etapa==1){var d5=Math.hypot(missao.x-EU.x,missao.y-EU.y),r5=seg(MIS.fim-agora);
   if(d5<15){if(c&&c.m=='moto'){fimMis(true,'Açaí entregue geladinho!',MIS.premio+r5*2);return}else if(!MIS.avisou){MIS.avisou=1;aviso('Entrega de açaí é de moto!',1600)}}
   if(r5<=0){fimMis(false,'O açaí derreteu! Tempo esgotado.');return}H.textContent='Açaí: '+missao.rua+' · '+Math.round(d5)+' m · '+r5+'s'+(c&&c.m=='moto'?'':' · precisa da moto')}}
 else if(t=='turismo'){var mc=MIS.rota[MIS.i],d6=Math.hypot(mc[1]-EU.x,mc[2]-EU.y),raio=naAgua(mc[1],mc[2])?260:60;
  if(d6<raio){var novo=foto(mc[0]),pts=novo?200:100;MIS.fotos++;MIS.ganho+=pts;ganha(pts);aviso('📸 FOTO: '+mc[0]+'!<br><span style="font-size:2.6vmin">+R$ '+pts+(novo?' (foto nova no álbum!)':'')+'</span>',2400);MIS.i++;
   if(MIS.i>=MIS.rota.length){fimMis(true,'Passeio completo! '+MIS.fotos+' fotos. Bônus:',150);return}var n2=MIS.rota[MIS.i];alvo(n2[1],n2[2],n2[0])}
  if(MIS)H.textContent='Turismo '+(MIS.i+1)+'/'+MIS.rota.length+': '+MIS.rota[MIS.i][0]+' · '+Math.round(Math.hypot(MIS.rota[MIS.i][1]-EU.x,MIS.rota[MIS.i][2]-EU.y))+' m'}
 else if(t=='fuga'){var f=MIS.fiscal;MIS.t+=dt;var fx=EU.x-f.x,fy=EU.y-f.y,d7=Math.hypot(fx,fy),al=Math.atan2(fy,fx),da=((al-f.a+Math.PI*3)%(Math.PI*2))-Math.PI;
  f.a+=Math.max(-2.3*dt,Math.min(2.3*dt,da));var rf=ruaPerto(f.x,f.y,30),max=(rf&&rf.d<RW[rf.r.t]/2+2)?24:11;if(MIS.t<2)max=0;if(d7<22)max=Math.min(max,v+5);
  f.v+=(max-f.v)*Math.min(1,dt*0.9);var nx2=f.x+Math.cos(f.a)*f.v*dt,ny2=f.y+Math.sin(f.a)*f.v*dt;if(!naAgua(nx2,ny2)){f.x=nx2;f.y=ny2}else{f.v*=0.3;f.a+=1.6*dt}
  if(d7<5.3&&MIS.t>2){var mu=Math.min(grana,50);grana-=mu;salvaGrana();fimMis(false,'PIIII! O fiscal te alcançou e deu uma multa de R$ '+mu+'.');return}
  if(d7>280)MIS.longe+=dt;else MIS.longe=0;if(MIS.longe>5||MIS.t>40){fimMis(true,MIS.longe>5?'Você sumiu do radar do fiscal!':'O fiscal desistiu e foi tomar um tacacá.',250);return}
  H.textContent='FUGA: despiste o fiscal · '+Math.max(0,Math.ceil(40-MIS.t))+'s · distância '+Math.round(d7)+' m'}}
/* lista de missões (M) */
function listaAberta(){var l=$('mlista');return l&&l.style.display=='block'}
function fechaLista(){var l=$('mlista');if(l)l.style.display='none'}
function abreLista(){if(!jogando)return;var l=$('mlista');if(!l)return;if(listaAberta()){fechaLista();return}
 var h='<div class="mt">MISSÕES · R$ '+grana.toLocaleString('pt-BR')+'</div>';
 ORDEM.forEach(function(t,i){var T=TIPOS[t],g=givers.filter(function(x){return x.tipo==t})[0];h+='<div class="mi" data-i="'+(i+1)+'"><b style="color:'+T.cor+'">'+(i+1)+' · '+T.nome+'</b><span>'+T.desc+(g?' · ícone a '+Math.round(Math.hypot(g.x-EU.x,g.y-EU.y))+' m':'')+' · feitas: '+(stats[t]||0)+'</span></div>'});
 if(MIS)h+='<div class="mi" data-i="0"><b style="color:#fca5a5">0 · Desistir da missão atual</b></div>';
 h+='<div class="mi" data-i="-1"><b>Fechar</b><span>'+(TOUCH?'':'Teclas 1–6 escolhem, Esc fecha')+'</span></div>';l.innerHTML=h;l.style.display='block';
 Array.prototype.forEach.call(l.querySelectorAll('.mi'),function(e){function f(ev){ev.preventDefault();escolheLista(+e.getAttribute('data-i'))}e.addEventListener('click',f);e.addEventListener('touchstart',f,{passive:false})})}
function escolheLista(i){if(i<0){fechaLista();return}if(i==0){fechaLista();if(MIS)fimMis(false,'Você desistiu.');return}var t=ORDEM[i-1];if(t)iniciaMissao(t)}

/* ---------------- FÍSICA ---------------- */
function batida(c,o){var v=Math.abs(c.v),agora=Date.now(),dx=o.x-c.x,dy=o.y-c.y,d=Math.hypot(dx,dy)||1,ind=(Math.cos(c.a)*dx+Math.sin(c.a)*dy)/d*(c.v<0?-1:1);
 if(o.policia||o.m=='policia'){if(v>5&&ind>0.3&&POL.cdPol<=0){POL.cdPol=2;procurado(1,'Bateu na viatura!')}return}
 if(v>8&&ind>0.2&&(!o._bt||agora-o._bt>3000)){o._bt=agora;POL.batidas.push(agora);POL.batidas=POL.batidas.filter(function(t){return agora-t<8000});if(POL.batidas.length>=3){POL.batidas=[];procurado(1,'Batendo em todo mundo! Chamaram a polícia.')}}}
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
  carros.forEach(function(o){if(o===c)return;var d=Math.hypot(o.x-c.x,o.y-c.y);if(d<5.5){batida(c,o);var k=(5.5-d)/5.5;c.x-=(o.x-c.x)*k*0.5;c.y-=(o.y-c.y)*k*0.5;if(Math.abs(c.v)>8)aviso('Bateu!',700);c.v*=0.4}});
  EU.x=c.x;EU.y=c.y;EU.a=c.a;EU.v=c.v;$('vel').textContent=Math.round(Math.abs(c.v)*3.6)+' km/h'}
 else{var sp=e.run?11:6.5,mx=e.x,my=e.y,l=Math.hypot(mx,my);if(l>1){mx/=l;my/=l}
  if(MODO3D){EU.a+=e.giro*2.2*dt;var fw=-e.y,st=e.sx,l3=Math.hypot(fw,st);if(l3>1){fw/=l3;st/=l3}l=l3;
   mx=Math.cos(EU.a)*fw+Math.cos(EU.a+1.5708)*st;my=Math.sin(EU.a)*fw+Math.sin(EU.a+1.5708)*st}
  if(l>0.1){var nx2=EU.x+mx*sp*dt,ny2=EU.y+my*sp*dt;
   if(!naAgua(nx2,ny2)&&!bloqueado(nx2,ny2)){EU.x=nx2;EU.y=ny2}else if(!naAgua(nx2,EU.y)&&!bloqueado(nx2,EU.y))EU.x=nx2;else if(!naAgua(EU.x,ny2)&&!bloqueado(EU.x,ny2))EU.y=ny2;
   if(!MODO3D)EU.a=Math.atan2(my,mx);EU.anda+=dt*sp}
  $('vel').textContent='a pé'}
 EU.x=Math.max(M.minx,Math.min(M.maxx,EU.x));EU.y=Math.max(M.miny,Math.min(M.maxy,EU.y));
 carros.forEach(function(c){if(c.ia)andaIA(c,dt)});
 atualizaPeds(dt);
 var alvo=EU.carro?Math.max(1.1,2.2-Math.abs(EU.v)/30):2.2;
 var perto0=0;zoom+=(alvo-zoom)*Math.min(1,dt*2);
 // dica de carro
 var perto=!EU.carro&&carros.some(function(c){return !c.policia&&c.m!='policia'&&!c.fiscal&&Math.hypot(c.x-EU.x,c.y-EU.y)<8});
 $('dica').style.display=perto?'block':'none';$('dica').textContent=TOUCH?'Toque ENTRAR para pegar o carro':'Aperte E para pegar o carro';
 $('bE').textContent=EU.carro?'SAIR':'ENTRAR'}

/* ---------------- DESENHO ---------------- */
function desenhaCarro(c,eu){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);ctx.scale(1.5,1.5);if(c.m=='moto')ctx.scale(0.5,0.45);else if(c.m=='bus')ctx.scale(2.2,1.25);else if(c.fiscal){ctx.fillStyle=(Date.now()%400<200)?'#ef4444':'#3b82f6';ctx.fillRect(-0.5,-1.4,1,2.8)}ctx.fillStyle='rgba(0,0,0,.35)';ctx.fillRect(-2.2,-0.85,4.8,2);
 ctx.fillStyle=c.cor;ctx.fillRect(-2.4,-1,4.8,2);if(c.m=='policia'){ctx.fillStyle='#1e3a8a';ctx.fillRect(-1.2,-1,1.6,2)}ctx.fillStyle='rgba(20,30,50,.85)';ctx.fillRect(0.4,-0.8,1.1,1.6);ctx.fillRect(-1.7,-0.8,0.8,1.6);
 if(c.m=='policia'){var on=Date.now()%360<180;ctx.fillStyle=on?'#ef4444':'#7f1d1d';ctx.fillRect(-0.5,-0.9,0.6,0.9);ctx.fillStyle=on?'#1e3a8a':'#60a5fa';ctx.fillRect(-0.5,0,0.6,0.9);if(c.policia){ctx.fillStyle=on?'rgba(239,68,68,.25)':'rgba(59,130,246,.25)';ctx.beginPath();ctx.arc(0,0,3.4,0,6.3);ctx.fill()}}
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
 // rota do GPS
 var rr=rotaRestante();if(rr){ctx.beginPath();ctx.moveTo(rr[0][0],rr[0][1]);for(var i=1;i<rr.length;i++)ctx.lineTo(rr[i][0],rr[i][1]);ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=5.5;ctx.stroke();ctx.strokeStyle='rgba(255,90,220,.55)';ctx.lineWidth=4;ctx.stroke();
  ctx.setLineDash([1.2,3.2]);ctx.lineDashOffset=-(Date.now()/90)%4.4;ctx.strokeStyle='#ffffff';ctx.lineWidth=1.6;ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0}
 // delegacias
 (M.policia||[]).forEach(function(p){if(p[1]<x0||p[1]>x1||p[2]<y0||p[2]>y1)return;ctx.fillStyle='#1e40af';ctx.fillRect(p[1]-3,p[2]-3,6,6);ctx.save();ctx.translate(p[1],p[2]);ctx.scale(1/z,1/z);ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.fillText('DP',0,1);ctx.restore()});
 // missão
 if(missao){ctx.fillStyle='rgba(255,213,74,.35)';ctx.beginPath();ctx.arc(missao.x,missao.y,15,0,6.3);ctx.fill();ctx.strokeStyle='#ffd54a';ctx.lineWidth=1;ctx.stroke()}
 carros.forEach(function(c){if(c.x>x0&&c.x<x1&&c.y>y0&&c.y<y1)desenhaCarro(c,c===EU.carro)});
 Object.keys(outros).forEach(function(k){var o=outros[k];if(o.carro)desenhaCarro({x:o.x,y:o.y,a:o.a,cor:o.cc||'#fff'},false);if(!o.carro)desenhaPessoa(o.x,o.y,o.a,o.cor||'#0ff',o.anda||0,o.nome);else desenhaPessoa(o.x,o.y,o.a,'rgba(0,0,0,0)',0,o.nome)});
 peds.forEach(function(p){if(p.x>x0&&p.x<x1&&p.y>y0&&p.y<y1){if(p.st=='cai'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(1.4);desenhaPessoa(0,0,0,p.vis.cam,0,null);ctx.restore()}else desenhaPessoa(p.x,p.y,p.a,p.vis.cam,p.anda,p.pass?'PASSAGEIRO':null)}});
 givers.forEach(function(g){if(!g||g.x<x0||g.x>x1||g.y<y0||g.y>y1)return;var T=TIPOS[g.tipo];ctx.fillStyle=T.cor;ctx.globalAlpha=Date.now()%800<500?1:0.6;ctx.beginPath();ctx.arc(g.x,g.y,3.2,0,6.3);ctx.fill();ctx.globalAlpha=1;ctx.save();ctx.translate(g.x,g.y);ctx.scale(1/z,1/z);ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#000';ctx.fillText(T.letra,0,1);ctx.restore()});
 if(MIS&&MIS.cps)MIS.cps.forEach(function(p,i){if(i<MIS.cp)return;ctx.strokeStyle=i==MIS.cp?'#ef4444':'rgba(239,68,68,.5)';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(p[0],p[1],8,0,6.3);ctx.stroke()});
 if(!EU.carro)desenhaPessoa(EU.x,EU.y,EU.a,EU.cor,EU.anda,null);
 // nomes das ruas
 if(z>1.1){ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.textBaseline='middle';var n=0;
  vis.forEach(function(c){c.labels.forEach(function(L){if(n>70)return;var a=L[1],b=L[2],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;if(mx<x0||mx>x1||my<y0||my>y1)return;n++;
   var ang=Math.atan2(b[1]-a[1],b[0]-a[0]);if(ang>1.571)ang-=Math.PI;if(ang<-1.571)ang+=Math.PI;ctx.save();ctx.translate(mx,my);ctx.rotate(ang);ctx.scale(1/z,1/z);
   ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.85)';ctx.strokeText(L[0],0,0);ctx.fillStyle=L[3]<=2?'#ffe08a':'#fff';ctx.fillText(L[0],0,0);ctx.restore()})})}
 ctx.setTransform(DPR,0,0,DPR,0,0);
 // seta grande do GPS junto do jogador
 if(GPS.ok){var bo=Math.abs(Math.sin(Date.now()/160))*6,R1=Math.max(34,Math.min(W,H)*0.07)+bo,ga=GPS.ang;ctx.save();ctx.translate(W/2+Math.cos(ga)*R1,H/2+Math.sin(ga)*R1-6);ctx.rotate(ga);var A=Math.max(1,Math.min(W,H)/500);ctx.scale(A,A);
  ctx.fillStyle='#ff5adc';ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(22,0);ctx.lineTo(0,-16);ctx.lineTo(0,-7);ctx.lineTo(-16,-7);ctx.lineTo(-16,7);ctx.lineTo(0,7);ctx.lineTo(0,16);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='rgba(255,255,255,.55)';ctx.fillRect(-13,-5,12,3);ctx.restore()}
 // seta da missão
 if(missao){var dx=missao.x-cx,dy=missao.y-cy,sx=W/2+dx*z,sy=H/2+dy*z;if(sx<20||sx>W-20||sy<20||sy>H-20){var an=Math.atan2(dy,dx),r=Math.min(W,H)*0.42;
  ctx.save();ctx.translate(W/2+Math.cos(an)*r,H/2+Math.sin(an)*r);ctx.rotate(an);ctx.fillStyle='#ffd54a';ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-10,-12);ctx.lineTo(-4,0);ctx.lineTo(-10,12);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()}}
 }
function desenhaMini(){var mm=M.mini,big=mapaGrande;var want=MODOSNES?96:220;if(mini.width!=want){mini.width=mini.height=want}var s=mini.width,kk=s/220;mctx.imageSmoothingEnabled=!MODOSNES;mini.style.imageRendering=MODOSNES?'pixelated':'';
 if(big){mini.style.width=Math.round(Math.min(W,H)*0.9)+'px';mini.style.height=mini.style.width;mini.style.right='50%';mini.style.bottom='50%';mini.style.transform='translate(50%,50%)';mini.style.borderRadius='2vmin'}
 else{var q=Math.round(Math.min(W,H)*0.28)+'px';mini.style.width=q;mini.style.height=q;mini.style.right='2vmin';mini.style.bottom='2vmin';mini.style.transform='';mini.style.borderRadius=MODOSNES?'0':'50%'}
 var esc=(big?0.35:1.3)*kk;mctx.setTransform(1,0,0,1,0,0);mctx.fillStyle='#3c4632';mctx.fillRect(0,0,s,s);
 var px=(EU.x-M.minx)*mm.sc,py=(EU.y-M.miny)*mm.sc;
 if(big){var sc2=s/Math.max(mm.c.width,mm.c.height);mctx.drawImage(mm.c,0,0,mm.c.width*sc2,mm.c.height*sc2);px*=sc2;py*=sc2}
 else{mctx.save();mctx.translate(s/2,s/2);mctx.scale(esc,esc);mctx.drawImage(mm.c,-px,-py);mctx.restore();px=s/2;py=s/2}
 function ponto(wx,wy,cor,r){var x,y;if(big){var sc2=s/Math.max(mm.c.width,mm.c.height);x=(wx-M.minx)*mm.sc*sc2;y=(wy-M.miny)*mm.sc*sc2}else{x=s/2+((wx-EU.x)*mm.sc)*esc;y=s/2+((wy-EU.y)*mm.sc)*esc}
  r*=Math.max(kk,0.55);mctx.fillStyle=cor;if(MODOSNES){mctx.fillRect(Math.round(x-r),Math.round(y-r),Math.ceil(r*2),Math.ceil(r*2))}else{mctx.beginPath();mctx.arc(x,y,r,0,6.3);mctx.fill()}}
 function mp(wx,wy){if(big){var sc2=s/Math.max(mm.c.width,mm.c.height);return [(wx-M.minx)*mm.sc*sc2,(wy-M.miny)*mm.sc*sc2]}return [s/2+((wx-EU.x)*mm.sc)*esc,s/2+((wy-EU.y)*mm.sc)*esc]}
 var rr=rotaRestante();if(rr){mctx.beginPath();var q0=mp(rr[0][0],rr[0][1]);mctx.moveTo(q0[0],q0[1]);for(var i=1;i<rr.length;i++){var qq=mp(rr[i][0],rr[i][1]);mctx.lineTo(qq[0],qq[1])}mctx.lineJoin='round';mctx.lineCap='round';
  mctx.strokeStyle='#000';mctx.lineWidth=(MODOSNES?3:5)*Math.max(kk,.5);mctx.stroke();mctx.strokeStyle='#ff5adc';mctx.lineWidth=(MODOSNES?1.6:3)*Math.max(kk,.5);mctx.stroke()}
 givers.forEach(function(g){if(g&&!MIS)ponto(g.x,g.y,TIPOS[g.tipo].cor,(Date.now()%800<500)?4.5:3.5)});
 (M.policia||[]).forEach(function(p){if(!big&&Math.hypot(p[1]-EU.x,p[2]-EU.y)>1600)return;ponto(p[1],p[2],'#1e40af',2.6)});
 carros.forEach(function(c){if(!c.policia)return;var on=(Date.now()+c.id%400)%400<200;ponto(c.x,c.y,on?'#ef4444':'#3b82f6',4.5)});
 if(MIS&&MIS.cps)MIS.cps.forEach(function(p,i){if(i>MIS.cp)ponto(p[0],p[1],'#fca5a5',3)});
 if(MIS&&MIS.fiscal)ponto(MIS.fiscal.x,MIS.fiscal.y,(Date.now()%400<200)?'#ef4444':'#3b82f6',5);
 if(missao)ponto(missao.x,missao.y,'#ffd54a',6);
 Object.keys(outros).forEach(function(k){ponto(outros[k].x,outros[k].y,'#22d3ee',5)});
 mctx.fillStyle='#fff';mctx.strokeStyle='#000';mctx.lineWidth=2*kk;mctx.beginPath();mctx.arc(px,py,6*Math.max(kk,.5),0,6.3);mctx.fill();mctx.stroke();var q2=Math.max(kk,.55);
 mctx.fillStyle='#e11d48';mctx.beginPath();mctx.moveTo(px+Math.cos(EU.a)*13*q2,py+Math.sin(EU.a)*13*q2);mctx.lineTo(px+Math.cos(EU.a+2.5)*6*q2,py+Math.sin(EU.a+2.5)*6*q2);mctx.lineTo(px+Math.cos(EU.a-2.5)*6*q2,py+Math.sin(EU.a-2.5)*6*q2);mctx.closePath();mctx.fill()}

/* ---------------- GPS: rota pelas ruas (A*) ---------------- */
var GPS={rota:null,ver:0,t:9,dist:0,ax:0,ay:0,ang:0,alvoX:null,alvoY:null,ok:false};
var AS={n:-1,st:0};
function asPrepara(){var n=M.nodeList.length;if(AS.n!==n||AS.M!==M){AS.n=n;AS.M=M;AS.stamp=new Int32Array(n);AS.fech=new Int32Array(n);AS.g=new Float64Array(n);AS.de=new Int32Array(n);AS.st=0}AS.st++}
function projRua(x,y,raio){var best=null,bd=raio||300;celulasVisiveis(x-bd,y-bd,x+bd,y+bd,function(c){for(var i=0;i<c.segs.length;i++){var s=c.segs[i],r=M.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1];
 var dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)):0,px=a[0]+t*dx,py=a[1]+t*dy,d=Math.hypot(x-px,y-py);
 if(d<bd){var na=M.nodes[a[0]+','+a[1]],nb=M.nodes[b[0]+','+b[1]];if(na&&nb){bd=d;best={a:na,b:nb,x:px,y:py,d:d}}}}});return best}
// heap binário simples (f, id)
var HF=[],HI=[];
function hPush(f,id){var i=HF.length;HF.push(f);HI.push(id);while(i>0){var p=(i-1)>>1;if(HF[p]<=f)break;HF[i]=HF[p];HI[i]=HI[p];i=p}HF[i]=f;HI[i]=id}
function hPop(){var id=HI[0],lf=HF.pop(),li=HI.pop(),n=HF.length;if(n){var i=0;while(true){var l=i*2+1,r=l+1,m=i;var fm=lf;if(l<n&&HF[l]<fm){m=l;fm=HF[l]}if(r<n&&HF[r]<fm){m=r}if(m===i)break;HF[i]=HF[m];HI[i]=HI[m];i=m}HF[i]=lf;HI[i]=li}return id}
// menor caminho pelas ruas de (x0,y0) até (x1,y1). Devolve lista de pontos [[x,y],...] ou null
function caminhoRuas(x0,y0,x1,y1,cap){var s=projRua(x0,y0,400),e=projRua(x1,y1,400);if(!s||!e)return null;
 if((s.a===e.a&&s.b===e.b)||(s.a===e.b&&s.b===e.a))return [[x0,y0],[s.x,s.y],[e.x,e.y],[x1,y1]];
 asPrepara();HF.length=0;HI.length=0;var st=AS.st,G=AS.g,D=AS.de,S=AS.stamp,FE=AS.fech,ex=e.x,ey=e.y;
 function abre(n,g,de){if(S[n.id]===st&&G[n.id]<=g)return;S[n.id]=st;G[n.id]=g;D[n.id]=de;hPush(g+Math.hypot(n.x-ex,n.y-ey),n.id)}
 abre(s.a,Math.hypot(s.a.x-s.x,s.a.y-s.y),-1);abre(s.b,Math.hypot(s.b.x-s.x,s.b.y-s.y),-1);
 var extra={},melhor=1e18,fim=-1,exp=0;extra[e.a.id]=Math.hypot(e.a.x-ex,e.a.y-ey);extra[e.b.id]=Math.hypot(e.b.x-ex,e.b.y-ey);
 while(HF.length){if(HF[0]>=melhor)break;var id=hPop();if(FE[id]===st)continue;FE[id]=st;if(++exp>(cap||30000))break;var n=M.nodeList[id],g=G[id];
  if(id in extra){var tot=g+extra[id];if(tot<melhor){melhor=tot;fim=id}}
  for(var k=0;k<n.nb.length;k++){var q=n.nb[k];if(FE[q.id]===st)continue;abre(q,g+Math.hypot(q.x-n.x,q.y-n.y),id)}}
 if(fim<0)return null;var lst=[],c=fim,guard=0;while(c>=0&&guard++<100000){var nn=M.nodeList[c];lst.push([nn.x,nn.y]);c=D[c]}lst.reverse();
 return [[x0,y0],[s.x,s.y]].concat(lst,[[e.x,e.y],[x1,y1]])}
function cumRota(r){var cum=[0];for(var i=1;i<r.length;i++)cum.push(cum[i-1]+Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]));r.cum=cum;r.L=cum[cum.length-1];return r}
function pertoRota(r,x,y){var bd=1e18,bi=0,bt=0;for(var i=0;i<r.length-1;i++){var a=r[i],b=r[i+1],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)):0,d=Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);if(d<bd-0.01){bd=d;bi=i;bt=t}}
 return {i:bi,t:bt,d:bd,s:r.cum[bi]+(r.cum[bi+1]-r.cum[bi])*bt}}
function pontoNaRota(r,s){s=Math.max(0,Math.min(r.L,s));for(var i=0;i<r.length-1;i++){if(r.cum[i+1]>=s){var L=r.cum[i+1]-r.cum[i],t=L?(s-r.cum[i])/L:0;return [r[i][0]+(r[i+1][0]-r[i][0])*t,r[i][1]+(r[i+1][1]-r[i][1])*t]}}return r[r.length-1].slice()}
function atualizaGPS(dt){var m=missao;if(!m){if(GPS.rota){GPS.rota=null;GPS.ver++}GPS.ok=false;GPS.alvoX=null;$('gps').style.display='none';return}
 GPS.t+=dt;var mudou=GPS.alvoX===null||Math.hypot(m.x-GPS.alvoX,m.y-GPS.alvoY)>20,pr=GPS.rota?pertoRota(GPS.rota,EU.x,EU.y):null;
 if(mudou||!pr||pr.d>40||GPS.t>1.5){GPS.t=0;GPS.alvoX=m.x;GPS.alvoY=m.y;var reta=Math.hypot(m.x-EU.x,m.y-EU.y),r=null;
  if(reta>30)r=caminhoRuas(EU.x,EU.y,m.x,m.y,30000);if(!r)r=[[EU.x,EU.y],[m.x,m.y]];
  // tira pontos repetidos
  var lim=[r[0]];for(var i=1;i<r.length;i++){var u=lim[lim.length-1];if(Math.abs(r[i][0]-u[0])+Math.abs(r[i][1]-u[1])>0.3)lim.push(r[i])}if(lim.length<2)lim.push([m.x,m.y]);
  GPS.rota=cumRota(lim);GPS.ver++;pr=pertoRota(GPS.rota,EU.x,EU.y)}
 var p=pontoNaRota(GPS.rota,pr.s+40);GPS.ax=p[0];GPS.ay=p[1];if(Math.hypot(p[0]-EU.x,p[1]-EU.y)<2){GPS.ax=m.x;GPS.ay=m.y}GPS.ang=Math.atan2(GPS.ay-EU.y,GPS.ax-EU.x);GPS.dist=Math.max(0,GPS.rota.L-pr.s);GPS.ok=true;GPS.s=pr.s;
 var g=$('gps');g.style.display='block';g.textContent='Siga a seta: '+fmtDist(GPS.dist)}
function rotaRestante(){if(!GPS.ok||!GPS.rota)return null;var r=GPS.rota,out=[pontoNaRota(r,GPS.s)];for(var i=1;i<r.length;i++)if(r.cum[i]>GPS.s+0.5)out.push(r[i]);return out.length>1?out:null}
function fmtDist(d){return d<1000?Math.round(d/10)*10+' m':(d/1000).toFixed(1).replace('.',',')+' km'}

/* ---------------- POLÍCIA / PROCURADO (cartoon, sem violência) ---------------- */
var POL={nivel:0,busca:0,visto:false,tPreso:0,tela:0,batidas:[],cdPed:0,cdPol:0,tSir:0,tSpawn:0,tVis:0};
function procurado(n,msg){if(!jogando)return;var antes=POL.nivel;POL.nivel=Math.min(5,POL.nivel+n);POL.busca=0;if(POL.nivel>antes){POL.tSpawn=Math.min(POL.tSpawn,0.4);aviso('PROCURADO! Nível '+POL.nivel+'<br><span style="font-size:2.4vmin">'+msg+'</span>',2000);somSirene();hudPol()}}
function somSirene(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();var o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime;o.type='square';o.frequency.setValueAtTime(760,t);o.frequency.setValueAtTime(980,t+0.16);g.gain.setValueAtTime(0.025,t);g.gain.setValueAtTime(0,t+0.32);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+0.34)}catch(e){}}
function delegaciaPerto(x,y){var l=(M.policia||[]),b=null,bd=1e18;l.forEach(function(p){var d=Math.hypot(p[1]-x,p[2]-y);if(d<bd){bd=d;b=p}});
 if(b)return {nome:b[0],x:b[1],y:b[2]};var bb=null;bd=1e18;(M.bairros.length?M.bairros:M.places).forEach(function(p){var d=Math.hypot(p[1]-x,p[2]-y);if(d<bd){bd=d;bb=p}});
 return bb?{nome:'Delegacia do '+bb[0],x:bb[1],y:bb[2]}:{nome:'Delegacia',x:x,y:y}}
function novaViatura(){var r0=110,r1=230,cx=EU.x,cy=EU.y;if(POL.nivel>=4&&EU.carro&&Math.abs(EU.v)>8){cx+=Math.cos(EU.a)*170;cy+=Math.sin(EU.a)*170;r0=0;r1=90}
 for(var k=0;k<6;k++){var rp=noAleatorio(cx,cy,r0,r1);if(!rp)continue;if(Math.hypot(rp.x-EU.x,rp.y-EU.y)<70)continue;
  var c={x:rp.x,y:rp.y,a:Math.atan2(EU.y-rp.y,EU.x-rp.x),v:0,cor:'#f8fafc',m:'policia',ia:false,policia:true,rota:null,tR:Math.random()*0.5,wi:1,t:0,id:Math.floor(Math.random()*1e9)};carros.push(c);return c}return null}
function atualizaPolicia(dt){POL.cdPed-=dt;POL.cdPol-=dt;var pol=carros.filter(function(c){return c.policia}),alvoN=[0,1,2,3,4,6][POL.nivel];
 if(POL.nivel>0&&pol.length<alvoN){POL.tSpawn-=dt;if(POL.tSpawn<=0){POL.tSpawn=pol.length?2.2:0.5;var nv=novaViatura();if(nv)pol.push(nv)}}
 var vx=EU.carro?Math.cos(EU.a)*EU.v:0,vy=EU.carro?Math.sin(EU.a)*EU.v:0,vjog=EU.carro?Math.abs(EU.v):0,visto=false,perto=false,dMin=1e9,remover=[];
 pol.forEach(function(p,ix){p.t+=dt;var dx=EU.x-p.x,dy=EU.y-p.y,d=Math.hypot(dx,dy);if(d<dMin)dMin=d;
  if(d>750||(POL.nivel==0&&(d>160||p.t>25))||(ix>=alvoN&&POL.nivel>0&&d>260)){remover.push(p);return}
  var tx,ty;
  if(POL.nivel==0){tx=p.x-dx/(d||1)*100;ty=p.y-dy/(d||1)*100}           // vai embora
  else{tx=EU.x;ty=EU.y;if(POL.nivel>=3&&d>10){var lead=Math.min(2.4,d/22);tx+=vx*lead;ty+=vy*lead}  // tenta fechar a frente
   if(POL.nivel>=3&&d<14&&vjog>3){tx=EU.x+vx*0.8;ty=EU.y+vy*0.8}}
  var ax=tx,ay=ty;
  if(POL.nivel>0&&d>45){p.tR-=dt;if(p.tR<=0||!p.rota){p.tR=1.1+Math.random()*0.5;p.rota=caminhoRuas(p.x,p.y,tx,ty,5000);p.wi=1}
   if(p.rota&&d<130&&cumRota(p.rota).L>d*2.6)p.rota=null;
   if(p.rota){while(p.wi<p.rota.length-1&&Math.hypot(p.rota[p.wi][0]-p.x,p.rota[p.wi][1]-p.y)<7)p.wi++;ax=p.rota[p.wi][0];ay=p.rota[p.wi][1]}}
  var al=Math.atan2(ay-p.y,ax-p.x),da=((al-p.a+Math.PI*3)%(Math.PI*2))-Math.PI,giro=(Math.abs(p.v)<6?3.4:2.5)*dt;p.a+=Math.max(-giro,Math.min(giro,da));
  var rf=ruaPerto(p.x,p.y,30),naRua=rf&&rf.d<RW[rf.r.t]/2+2,vmax=naRua?(16+POL.nivel*3.2):11;if(POL.nivel==0)vmax=12;if(Math.abs(da)>0.9)vmax*=0.45;if(p.t<1)vmax*=p.t;
  if(POL.nivel>0&&d<10)vmax=Math.min(vmax,vjog+2.5+(d>6?3:0));
  p.v+=(vmax-p.v)*Math.min(1,dt*1.3);var nx=p.x+Math.cos(p.a)*p.v*dt,ny=p.y+Math.sin(p.a)*p.v*dt;
  if(naAgua(nx,ny)||bloqueado(nx+Math.cos(p.a)*2,ny+Math.sin(p.a)*2)){p.v*=0.3;p.a+=1.8*dt;p.rota=null}else{p.x=nx;p.y=ny}
  // empurra para não atravessar carros e o jogador
  for(var q=0;q<carros.length;q++){var o=carros[q];if(o===p)continue;var ox=p.x-o.x,oy=p.y-o.y,od=Math.hypot(ox,oy),lim=o===EU.carro?5.2:4.8;if(od<lim&&od>0.01){var kk=(lim-od);p.x+=ox/od*kk*0.6;p.y+=oy/od*kk*0.6;if(o!==EU.carro)p.v*=0.85}}
  if(!EU.carro&&d<1.9&&d>0.01){p.x-=dx/d*(1.9-d);p.y-=dy/d*(1.9-d);p.v*=0.5}
  d=Math.hypot(EU.x-p.x,EU.y-p.y);
  if(POL.nivel>0){if(d<180&&!obstruido(p.x,p.y,EU.x,EU.y))visto=true;if(d<(EU.carro?6.6:4.2))perto=true}});
 if(remover.length)carros=carros.filter(function(c){return remover.indexOf(c)<0});
 POL.visto=visto;
 if(POL.nivel>0){if(visto)POL.busca=0;else{POL.busca+=dt;if(POL.busca>=20){POL.nivel--;POL.busca=0;aviso(POL.nivel?'A polícia está perdendo seu rastro… (nível '+POL.nivel+')':'Você despistou a polícia!',1800);hudPol()}}
  if(perto&&vjog<4){POL.tPreso+=dt;if(POL.tPreso>=2){preso();return}}else POL.tPreso=Math.max(0,POL.tPreso-dt*1.5);
  POL.tSir-=dt;if(dMin<170&&POL.tSir<=0){POL.tSir=0.75;somSirene()}}
 else POL.tPreso=0}
function obstruido(x0,y0,x1,y1){if(!MODO3D)return false;for(var i=1;i<10;i++){var t=i/10;if(bloqueado(x0+(x1-x0)*t,y0+(y1-y0)*t))return true}return false}
function preso(){var multa=Math.min(grana,Math.max(20,Math.round(grana*0.1)));grana-=multa;salvaGrana();
 if(MIS)fimMis(false,'Você foi preso.');var dl=delegaciaPerto(EU.x,EU.y);
 if(EU.carro){var c=EU.carro;EU.carro=null;carros=carros.filter(function(x){return x!==c})}
 carros=carros.filter(function(x){return !x.policia&&x.m!='policia'});POL.nivel=0;POL.busca=0;POL.tPreso=0;POL.batidas=[];POL.tSpawn=0;
 var rp=ruaPerto(dl.x,dl.y,250)||{x:dl.x,y:dl.y};EU.x=rp.x;EU.y=rp.y;EU.v=0;zoom=3;
 var rv=ruaPerto(rp.x+6,rp.y+6,40);if(rv)carros.push({x:rv.x,y:rv.y,a:0.4,v:0,cor:'#f8fafc',m:'policia',ia:false,estacionada:true});
 peds=[];povoaTransito();GPS.rota=null;GPS.ver++;POL.presos=(POL.presos||0)+1;POL.ultMulta=multa;POL.ultDel=dl.nome;
 $('msg').style.display='none';var t=$('preso');t.innerHTML='<div class="pt">PRESO!</div><div class="ps">Multa: R$ '+multa.toLocaleString('pt-BR')+'</div><div class="ps">Você foi levado para: '+dl.nome+'</div><div class="pz">"Eita, mano! Dirige com cuidado da próxima vez."</div>';t.style.display='block';POL.tela=3.4;hudPol()}
var ESTR={};function estrelaURL(cheia){if(ESTR[cheia])return ESTR[cheia];var rows=['....#....','...#o#...','...#o#...','####o####','#ooooooo#','.#ooooo#.','..#ooo#..','.#oo#oo#.','.#o#.#o#.','##.....##'],c=document.createElement('canvas');c.width=9;c.height=10;var g=c.getContext('2d');
 rows.forEach(function(r,y){for(var x=0;x<9;x++){if(r[x]=='#'){g.fillStyle='#101018';g.fillRect(x,y,1,1)}else if(r[x]=='o'){g.fillStyle=cheia?(y<4?'#fff6a0':'#ffd23a'):'#5a5a70';g.fillRect(x,y,1,1)}}});ESTR[cheia]=c.toDataURL();return ESTR[cheia]}
var hudPolN=-1,hudPolF=-1;function hudPol(){var e=$('estrelas');if(!e)return;var pisca=POL.nivel>0&&POL.busca>0.6&&Math.floor(Date.now()/250)%2==0,key=POL.nivel*10+(pisca?1:0);
 if(key!==hudPolN){hudPolN=key;if(!POL.nivel){e.style.display='none'}else{var h='';for(var i=0;i<5;i++)h+='<img src="'+estrelaURL(i<POL.nivel&&!pisca)+'">';e.innerHTML=h;e.style.display='block'}}
 var s=$('polst');if(!s)return;var txt=POL.nivel?(POL.tPreso>0.15?'PARE! A polícia está te pegando!':POL.busca>0.6?'Procurando você… '+Math.ceil(20-POL.busca)+'s':'Polícia na sua cola!'):'';if(s.textContent!==txt)s.textContent=txt;s.style.display=txt?'block':'none'}

/* ---------------- HUD ---------------- */
var hudT=0;function hud(){var rp=ruaPerto(EU.x,EU.y,80);$('rua').textContent=rp?(M.names[rp.r.n]||'Rua sem nome'):'Fora da rua';$('bairro').textContent=bairroPerto(EU.x,EU.y)+' · '+M.cidade;
 $('grana').textContent='R$ '+grana.toLocaleString('pt-BR');if(!MIS)$('missao').textContent=TOUCH?'Toque MISSÃO ou entre num ícone':'Aperte M (missões) ou entre num ícone'}

/* ---------------- LOOP ---------------- */
var ult=0,tTrans=0;function loop(t){requestAnimationFrame(loop);if(!jogando||!M)return;if(MODO3D&&!(window.MC3D&&MC3D.pronto)){ult=t;return}if(MODOSNES&&!(window.MCSNES&&MCSNES.pronto)){ult=t;return}var dt=Math.min(0.05,(t-ult)/1000||0);ult=t;
 if(POL.tela>0){POL.tela-=dt;if(POL.tela<=0)$('preso').style.display='none'}else{atualiza(dt);atualizaMissao(dt);atualizaPolicia(dt)}atualizaGPS(dt);hudPol();tTrans+=dt;if(tTrans>1.5){tTrans=0;povoaTransito()}hudT+=dt;if(hudT>0.4){hudT=0;hud()}
 if(MODO3D){if(window.MC3D&&MC3D.pronto)MC3D.frame(dt)}else if(MODOSNES)MCSNES.frame(dt);else desenha();desenhaMini();rede(dt)}
window.MC={get M(){return M},EU:EU,get carros(){return carros},get outros(){return outros},get missao(){return missao},get peds(){return peds},get givers(){return givers},get MIS(){return MIS},TIPOS:TIPOS,get grana(){return grana},set grana(v){grana=v;salvaGrana()},GPS:GPS,POL:POL,rotaRestante:function(){return rotaRestante()},preso:preso,procurado:procurado,caminhoRuas:caminhoRuas,delegaciaPerto:delegaciaPerto,fmtDist:fmtDist,iniciaMissao:iniciaMissao,buzina:buzina,celulasVisiveis:celulasVisiveis,modelo:function(c){return c.m||(c.m=modeloAleatorio())},K:K,TOUCH:TOUCH,RW:RW,CELL:CELL,
 ruaPerto:ruaPerto,bairroPerto:bairroPerto,naAgua:naAgua,unflat:unflat,aviso:aviso,acaoE:acaoE,novaMissao:function(){iniciaMissao("entrega")},abreLista:abreLista,emParque:function(x,y){return HIT.isPointInPath(M.parks,x,y)}};
requestAnimationFrame(loop);window.__dbg=function(){return {carros:carros.length,eu:[EU.x,EU.y],perto:carros.filter(function(c){return Math.hypot(c.x-EU.x,c.y-EU.y)<220}).length}};

/* ---------------- OUTRA CIDADE (OpenStreetMap ao vivo) ---------------- */
function baixaCidade(nome,cb){status('Procurando '+nome+'…');
 fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=pt-BR&q='+encodeURIComponent(nome)).then(function(r){return r.json()}).then(function(j){
  if(!j.length){status('Não achei essa cidade.');return}var lat=+j[0].lat,lon=+j[0].lon,nm=(j[0].display_name||nome).split(',')[0];baixaArea(nm,lat,lon,cb)}).catch(function(){status('Sem internet para baixar a cidade.')})}
function baixaArea(nm,lat,lon,cb){status('Baixando as ruas de '+nm+'… (pode levar 1 minuto)');
 var dl=0.045,dlo=0.045/Math.cos(lat*Math.PI/180),bb=(lat-dl)+','+(lon-dlo)+','+(lat+dl)+','+(lon+dlo);
 var q='[out:json][timeout:90];(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]('+bb+');way["natural"="water"]('+bb+');way["leisure"="park"]('+bb+');node["place"~"suburb|neighbourhood|quarter"]('+bb+');node["tourism"~"attraction|museum"]['+'"name"]('+bb+');nwr["amenity"="police"]('+bb+'););out geom;';
 var urls=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter'],i=0;
 function tenta(){if(i>=urls.length){status('Não consegui baixar agora. Tente de novo em alguns minutos.');return}
  fetch(urls[i++],{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'}}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){cb(converte(nm,lat,lon,j))}).catch(tenta)}
 tenta()}
function converte(nm,lat0,lon0,j){var KX=111320*Math.cos(lat0*Math.PI/180),KY=110540;function P(lon,lat){return [Math.round((lon-lon0)*KX),Math.round(-(lat-lat0)*KY)]}
 function flat(pts){var o=[pts[0][0],pts[0][1]];for(var i=1;i<pts.length;i++){o.push(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])}return o}
 var T={motorway:0,trunk:0,primary:1,secondary:2,tertiary:3,unclassified:4,residential:4,living_street:4},names=[],nid={},d={cidade:nm,names:names,roads:[],places:[],water:[],parks:[],marcos:[],policia:[]};
 function N(s){if(!(s in nid)){nid[s]=names.length;names.push(s)}return nid[s]}
 j.elements.forEach(function(e){var t=e.tags||{};
  if(t.amenity=='police'){var la=e.lat,lo=e.lon;if(la==null&&e.center){la=e.center.lat;lo=e.center.lon}if(la==null&&e.geometry&&e.geometry.length){la=0;lo=0;e.geometry.forEach(function(g){la+=g.lat;lo+=g.lon});la/=e.geometry.length;lo/=e.geometry.length}
   if(la!=null){var pp=P(lo,la);d.policia.push([t.name||'Delegacia',pp[0],pp[1]])}return}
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
(function(){var mo=localStorage.getItem('mc_modo');$('modo').value=(mo=='2d'||mo=='3d'||mo=='snes')?mo:'snes';var gf=localStorage.getItem('mc_graf');if(gf=='ps1'){gf='normal';localStorage.setItem('mc_graf','normal')}$('graf').value=(gf=='normal'||gf=='leve'||gf=='ps1')?gf:'normal';
 function vg(){$('linGraf').style.display=$('modo').value=='3d'?'block':'none'}$('modo').addEventListener('change',vg);vg()})();
function carregaScripts(lista,cb){if(!lista.length){cb();return}var s=document.createElement('script');s.src=lista[0];s.onload=function(){carregaScripts(lista.slice(1),cb)};s.onerror=function(){status('Falha ao carregar '+lista[0]);aviso('Não deu para abrir o 3D',3000)};document.body.appendChild(s)}
function iniciaSnes(){var precisa=[];if(!window.PREDIOS_MANAUS&&M.cidade=='Manaus'&&!M.raw)precisa.push('predios-manaus.js');if(!window.MCSNES)precisa.push('snes.js');
 carregaScripts(precisa,function(){try{MCSNES.inicia(window.MC)}catch(err){console.error(err);aviso('Erro no modo SNES: '+err.message,4000)}})}
function inicia3D(){var q=$('graf').value;localStorage.setItem('mc_graf',q);
 var precisa=[];if(typeof THREE=='undefined')precisa.push('three.min.js');if(!window.PREDIOS_MANAUS&&M.cidade=='Manaus'&&!M.raw)precisa.push('predios-manaus.js');if(!window.MC3D)precisa.push('game3d.js');
 carregaScripts(precisa,function(){try{MC3D.inicia(window.MC,q)}catch(err){console.error(err);aviso('Erro no 3D: '+err.message,4000)}})}
function semAcento(t){return (t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
function achaRua(m,txt,bx,by){var q=semAcento(txt);if(!q)return null;var best=null,bd=1e18;
 m.roads.forEach(function(r){var nm=semAcento(m.names[r.n]);if(!nm||nm.indexOf(q)<0)return;var p=r.p[Math.floor(r.p.length/2)],d=(p[0]-bx)*(p[0]-bx)+(p[1]-by)*(p[1]-by)+(nm==q?0:1e10);if(d<bd){bd=d;best={x:p[0],y:p[1],nome:m.names[r.n]}}});return best}
function comeca(){if(!MAPA_ATUAL){status('Escolha a cidade primeiro');return false}M=MAPA_ATUAL;
 MODO3D=$('modo').value=='3d';MODOSNES=$('modo').value=='snes';document.body.classList.toggle('snes',MODOSNES);localStorage.setItem('mc_modo',$('modo').value);document.body.classList.toggle('m3d',MODO3D);EU.nome=($('nome').value.trim()||'Jogador').slice(0,14);localStorage.setItem('mc_nome',EU.nome);
 var bi=+$('bairroSel').value,b=bi>=0?M.bairros[bi]:M.bairros[Math.floor(Math.random()*M.bairros.length)];var rt=$('ruaNasce').value.trim();localStorage.setItem('mc_rua',rt);var rn=achaRua(M,rt,b[1],b[2]);var rp=rn?{x:rn.x,y:rn.y}:(ruaPerto(b[1],b[2],400)||noAleatorio(b[1],b[2],0,800));if(rt&&!rn)aviso('Não achei essa rua, nasceu no bairro',2500);
 EU.x=rp?rp.x:b[1];EU.y=rp?rp.y:b[2];EU.carro=null;carros=[];missao=null;MIS=null;peds=[];givers=[];POL.nivel=0;POL.busca=0;POL.tPreso=0;POL.tela=0;GPS.rota=null;GPS.alvoX=null;povoaTransito();
 $('menu').style.display='none';$('ctl').style.display=TOUCH?'block':'none';jogando=true;if(!(rt&&!rn))aviso('Você nasceu em '+(rn?rn.nome+' — ':'')+b[0]+'!',2500);
 if(document.documentElement.requestFullscreen&&TOUCH)document.documentElement.requestFullscreen().catch(function(){});
 if(MODO3D){$('cv').style.display='none';EU.a=-1.5708;inicia3D()}else{$('cv').style.display='block';if(MODOSNES)iniciaSnes()}return true}
$('jogar').onclick=function(){if(comeca())sozinho=true};
carregaManaus();

/* ---------------- ONLINE (PeerJS, grátis, até ~8) ---------------- */
var peer=null,conns=[],host=false,conHost=null,tRede=0,sozinho=false,codigoSala='';
function gera(){var c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',s='';for(var i=0;i<5;i++)s+=c[Math.floor(Math.random()*c.length)];return s}
function meuEstado(){return {t:'p',id:peer&&peer.id,nome:EU.nome,x:Math.round(EU.x*10)/10,y:Math.round(EU.y*10)/10,a:Math.round(EU.a*100)/100,carro:!!EU.carro,cc:EU.carro?EU.carro.cor:null,cm:EU.carro?EU.carro.m:null,cor:EU.cor,anda:EU.anda}}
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
