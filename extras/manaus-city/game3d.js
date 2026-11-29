/* Manaus City - Modo 3D (primeira pessoa) com three.js (build clássico, sem módulos) */
(function(){
'use strict';
var T=window.THREE,MC=null,M=null,EU=null,CELL=400,RW=null,Q=null,QN='normal';
var QUAL={leve:{raio:380,fog0:90,fog1:380,pr:1},normal:{raio:620,fog0:160,fog1:620,pr:1.5},ps1:{raio:420,fog0:60,fog1:330,pr:1}};var PS1=false,PSW=320,PSH=240;
function ps1Tam(){var a=window.innerWidth/window.innerHeight;PSH=240;PSW=Math.round(240*a)}
var renderer=null,scene=null,camera=null,chao=null,mundoFixo=null,cv3=null;
var chunks={},fila=[],predPorCel={},hashCol={},HG=25,procFeito={},nomesNo={};
var mats={},texJanela=null,pitch=0,travado=false,tChunk=0,tPlaca=0,tMarco=0,camSnap=true,ultCarro=null;
var fitaMat=null,tracoMat=null,fita=null,traco=null,fitaVer=-1,seta3=null,viat=[],matVerm=null,matAzul=null,matApag=null,instCorpo=null,instEscuro=null,instPed=null,instCab=null,MAXP=90,eixoX=null,qP=null,MAXC=140,pessoas={},placas=[],cacheTex={},nCacheTex=0,marcos3=[],coluna=null,anel=null;
var $=function(i){return document.getElementById(i)};

/* ---------- utilidades ---------- */
function cor(h){return new T.Color(h)} // já convertida para linear
function rng(seed){var a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;var t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function hash2(a,b){var h=Math.imul(a|0,73856093)^Math.imul(b|0,19349663);return h>>>0}
function GB(uv){this.p=[];this.c=[];this.uv=uv?[]:null}
GB.prototype.v=function(x,y,z,c,u,w){this.p.push(x,y,z);this.c.push(c.r,c.g,c.b);if(this.uv)this.uv.push(u||0,w||0)};
GB.prototype.tri=function(a,b,c,k){this.v(a[0],a[1],a[2],k,a[3],a[4]);this.v(b[0],b[1],b[2],k,b[3],b[4]);this.v(c[0],c[1],c[2],k,c[3],c[4])};
GB.prototype.quad=function(a,b,c,d,k){this.tri(a,b,c,k);this.tri(a,c,d,k)};
GB.prototype.geo=function(){if(!this.p.length)return null;var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));if(this.uv)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g};
// faixa plana entre a e b (coords do mapa: x,y -> three x,z)
function faixa(gb,ax,ay,bx,by,hw,y,k){var dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);if(L<0.01)return;var nx=-dy/L*hw,ny=dx/L*hw;
 gb.quad([ax+nx,y,ay+ny],[bx+nx,y,by+ny],[bx-nx,y,by-ny],[ax-nx,y,ay-ny],k)}
function disco(gb,x,z,r,y,k){var n=8,a0=[x+r,y,z];for(var i=1;i<n-1;i++){var a1=i*6.2832/n,a2=(i+1)*6.2832/n;gb.tri(a0,[x+Math.cos(a1)*r,y,z+Math.sin(a1)*r],[x+Math.cos(a2)*r,y,z+Math.sin(a2)*r],k)}}
function addHash(b){var a=Math.floor(b.x0/HG),c=Math.floor(b.x1/HG),d=Math.floor(b.y0/HG),e=Math.floor(b.y1/HG);for(var x=a;x<=c;x++)for(var y=d;y<=e;y++){var k=x+','+y;(hashCol[k]=hashCol[k]||[]).push(b)}}
function dentro(pts,x,y){var r=false;for(var i=0,j=pts.length-1;i<pts.length;j=i++){var xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];if(((yi>y)!=(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))r=!r}return r}
function bloqueia(x,y){var l=hashCol[Math.floor(x/HG)+','+Math.floor(y/HG)];if(!l)return false;for(var i=0;i<l.length;i++){var b=l[i];if(x<b.x0-0.3||x>b.x1+0.3||y<b.y0-0.3||y>b.y1+0.3)continue;if(dentro(b.pts,x,y))return true}return false}
function ocupado(x0,y0,x1,y1){var a=Math.floor(x0/HG),c=Math.floor(x1/HG),d=Math.floor(y0/HG),e=Math.floor(y1/HG);for(var x=a;x<=c;x++)for(var y=d;y<=e;y++){var l=hashCol[x+','+y];if(!l)continue;for(var i=0;i<l.length;i++){var b=l[i];if(b.x1>x0&&b.x0<x1&&b.y1>y0&&b.y0<y1)return true}}return false}
function caixaB(pts,h,tipo){var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;pts.forEach(function(p){if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1]});return {pts:pts,h:h,x0:x0,y0:y0,x1:x1,y1:y1,tipo:tipo}}

/* ---------- texturas ---------- */
function fazTexJanela(){var c=document.createElement('canvas');c.width=c.height=64;var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,64,64);
 g.fillStyle='#e8e8e8';g.fillRect(0,58,64,6);g.fillStyle='#4a5868';g.fillRect(14,16,36,30);g.fillStyle='#7d8fa3';g.fillRect(14,16,36,8);g.fillStyle='#d0d0d0';g.fillRect(12,46,40,3);
 var t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function texTexto(linhas,fundo,frente,borda){var key=linhas.join('|')+fundo;if(cacheTex[key])return cacheTex[key];
 if(nCacheTex>90){Object.keys(cacheTex).forEach(function(k){cacheTex[k].tex.dispose()});cacheTex={};nCacheTex=0}
 var c=document.createElement('canvas'),g=c.getContext('2d'),fs=34;g.font='bold '+fs+'px Arial';var w=0;linhas.forEach(function(l){w=Math.max(w,g.measureText(l).width)});
 c.width=Math.min(1024,Math.ceil(w+28));c.height=linhas.length*(fs+12)+12;g=c.getContext('2d');g.font='bold '+fs+'px Arial';g.textBaseline='middle';g.textAlign='center';
 if(fundo){g.fillStyle=borda||'#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle=fundo;g.fillRect(4,4,c.width-8,c.height-8)}
 linhas.forEach(function(l,i){var y=12+i*(fs+12)+fs/2;if(!fundo){g.lineWidth=7;g.strokeStyle='rgba(0,0,0,.85)';g.strokeText(l,c.width/2,y)}g.fillStyle=frente||'#fff';g.fillText(l,c.width/2,y,c.width-12)});
 var t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.generateMipmaps=false;var r={tex:t,asp:c.width/c.height};cacheTex[key]=r;nCacheTex++;return r}
function rotulo(linhas,altura,fundo,frente,semNevoa){var t=texTexto(linhas,fundo,frente);var m=new T.SpriteMaterial({map:t.tex,fog:!semNevoa,depthWrite:false});var s=new T.Sprite(m);s.scale.set(altura*t.asp,altura,1);return s}

/* ---------- inicialização ---------- */
function inicia(mc,qual){MC=mc;M=mc.M;EU=mc.EU;CELL=mc.CELL;RW=mc.RW;QN=QUAL[qual]?qual:'normal';Q=QUAL[QN];PS1=QN=='ps1';
 if(PS1&&!T.__ps1){T.__ps1=1;T.ShaderChunk.project_vertex+='\n gl_Position.xy=floor(gl_Position.xy/gl_Position.w*vec2(80.0,60.0)+0.5)/vec2(80.0,60.0)*gl_Position.w;';
  var _ct=T.CanvasTexture;T.CanvasTexture=function(c,a,b,d,e,f,h,i,j){var t=new _ct(c,a,b,d,e,f,h,i,j);t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.generateMipmaps=false;return t};T.CanvasTexture.prototype=_ct.prototype}
 if(!renderer)criaRenderer();
 limpaMundo();
 preparaDados();
 montaFixo();
 camSnap=true;pitch=0;viraRua();
 atualizaChunks(true);while(fila.length)constroiChunk(fila.shift());
 window.MC3D.pronto=true;
 $('seta3d').style.display='none';
 if(!MC.TOUCH)$('trava').style.display='block'}
function criaRenderer(){
 var aa=!MC.TOUCH&&QN=='normal'&&!PS1;renderer=new T.WebGLRenderer({antialias:aa,powerPreference:'high-performance'});
 var dpr=window.devicePixelRatio||1;renderer.setPixelRatio(Math.min(dpr,MC.TOUCH?(QN=='leve'?1:1.5):(QN=='leve'?1:2)));
 if(PS1){ps1Tam();renderer.setPixelRatio(1);renderer.setSize(PSW,PSH,false)}else renderer.setSize(window.innerWidth,window.innerHeight);cv3=renderer.domElement;if(PS1){cv3.style.width='100%';cv3.style.height='100%';cv3.style.imageRendering='pixelated'}cv3.id='cv3';document.body.insertBefore(cv3,$('cv'));
 scene=new T.Scene();var ceu=cor('#a8d4f0');scene.background=ceu;scene.fog=new T.Fog(ceu,Q.fog0,Q.fog1);
 camera=new T.PerspectiveCamera(72,window.innerWidth/window.innerHeight,0.25,Q.fog1+40);camera.rotation.order='YXZ';
 scene.add(new T.HemisphereLight(cor('#dff1ff'),cor('#6b5a45'),1.9));
 var sol=new T.DirectionalLight(cor('#fff4dc'),2.1);sol.position.set(0.45,1,0.3);scene.add(sol);
 chao=new T.Mesh(new T.PlaneGeometry(4000,4000),new T.MeshLambertMaterial({color:cor('#86906a')}));chao.rotation.x=-Math.PI/2;scene.add(chao);
 texJanela=fazTexJanela();
 function L(o,po){var m=new T.MeshLambertMaterial(o);if(po){m.polygonOffset=true;m.polygonOffsetFactor=po;m.polygonOffsetUnits=po*2}return m}
 mats.parque=L({color:cor('#4f8a3c'),side:T.DoubleSide},-1);mats.agua=L({color:cor('#3a78b8'),side:T.DoubleSide},-2);
 mats.calcada=L({vertexColors:true,side:T.DoubleSide},-3);mats.asfalto=L({vertexColors:true,side:T.DoubleSide},-4);mats.faixa=L({vertexColors:true,side:T.DoubleSide},-5);
 mats.predio=new T.MeshLambertMaterial({vertexColors:true,map:texJanela,side:T.DoubleSide});
 // carros instanciados
 var gc=new GB(),gb=cor('#ffffff');function caixa(g,cx,cy,cz,sx,sy,sz,k){var x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz-sz/2,z1=cz+sz/2;
  g.quad([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],k);g.quad([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],k);g.quad([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],k);
  g.quad([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],k);g.quad([x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],k)}
 caixa(gc,0,0.78,0,4.4,0.75,1.9,gb);caixa(gc,-0.25,1.47,0,2.3,0.64,1.66,gb);
 var ge=new GB(),pr=cor('#1b232c'),pn=cor('#151515'),fa=cor('#fff6b0'),la=cor('#c81e1e');caixa(ge,-0.25,1.43,0,2.36,0.42,1.72,pr);
 [[1.35,0.95],[-1.35,0.95],[1.35,-0.95],[-1.35,-0.95]].forEach(function(w){caixa(ge,w[0],0.38,w[1],0.76,0.76,0.32,pn)});
 caixa(ge,2.21,0.86,0.62,0.04,0.2,0.36,fa);caixa(ge,2.21,0.86,-0.62,0.04,0.2,0.36,fa);caixa(ge,-2.21,0.9,0.65,0.04,0.18,0.3,la);caixa(ge,-2.21,0.9,-0.65,0.04,0.18,0.3,la);
 instCorpo=new T.InstancedMesh(gc.geo(),new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide}),MAXC);instCorpo.frustumCulled=false;instCorpo.count=0;
 instCorpo.setColorAt(0,new T.Color(1,1,1));scene.add(instCorpo);
 instEscuro=new T.InstancedMesh(ge.geo(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),MAXC);instEscuro.frustumCulled=false;instEscuro.count=0;scene.add(instEscuro);
 instPed=new T.InstancedMesh(new T.CapsuleGeometry(0.28,0.85,3,6),new T.MeshLambertMaterial({color:0xffffff}),MAXP);instPed.frustumCulled=false;instPed.count=0;instPed.setColorAt(0,new T.Color(1,1,1));scene.add(instPed);
 instCab=new T.InstancedMesh(new T.SphereGeometry(0.2,8,6),new T.MeshLambertMaterial({color:0xffffff}),MAXP);instCab.frustumCulled=false;instCab.count=0;instCab.setColorAt(0,new T.Color(1,1,1));scene.add(instCab);
 // coluna da missão
 coluna=new T.Mesh(new T.CylinderGeometry(3.2,3.2,90,20,1,true),new T.MeshBasicMaterial({color:0xffc400,transparent:true,opacity:0.6,depthWrite:false,fog:false,side:T.DoubleSide}));
 coluna.position.y=45;coluna.visible=false;scene.add(coluna);
 anel=new T.Mesh(new T.RingGeometry(9,15,32),new T.MeshBasicMaterial({color:0xffd54a,transparent:true,opacity:0.6,depthWrite:false,side:T.DoubleSide}));anel.rotation.x=-Math.PI/2;anel.position.y=0.3;anel.visible=false;scene.add(anel);
 // GPS: fita no chão + seta 3D
 fitaMat=new T.MeshBasicMaterial({color:0xff4fd8,transparent:true,opacity:0.7,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 tracoMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.9,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1.5,polygonOffsetUnits:-3});
 seta3=new T.Group();var mS=new T.MeshBasicMaterial({color:cor('#ff4fd8'),side:T.DoubleSide});
 var sh=new T.Shape();sh.moveTo(1.3,0);sh.lineTo(0.1,-0.95);sh.lineTo(0.1,-0.42);sh.lineTo(-1.2,-0.42);sh.lineTo(-1.2,0.42);sh.lineTo(0.1,0.42);sh.lineTo(0.1,0.95);sh.closePath();
 var gS=new T.ExtrudeGeometry(sh,{depth:0.28,bevelEnabled:false});gS.rotateX(Math.PI/2);gS.translate(0,0.14,0);var ms=new T.Mesh(gS,mS);seta3.add(ms);var ed=new T.LineSegments(new T.EdgesGeometry(gS),new T.LineBasicMaterial({color:0x2a0828}));seta3.add(ed);seta3.visible=false;scene.add(seta3);
 // viaturas: faixa azul + giroflex
 var gF=new T.BoxGeometry(4.46,0.26,1.94),gL=new T.BoxGeometry(0.34,0.2,0.62),mAz=new T.MeshLambertMaterial({color:cor('#1e3a8a')});
 matVerm=new T.MeshBasicMaterial({color:0xff2020});matAzul=new T.MeshBasicMaterial({color:0x2050ff});matApag=new T.MeshBasicMaterial({color:0x401010});
 for(var vi=0;vi<9;vi++){var gv=new T.Group(),f=new T.Mesh(gF,mAz);f.position.y=0.92;gv.add(f);var l1=new T.Mesh(gL,matVerm);l1.position.set(-0.25,1.89,0.36);var l2=new T.Mesh(gL,matAzul);l2.position.set(-0.25,1.89,-0.36);gv.add(l1);gv.add(l2);gv.userData.l=[l1,l2];gv.visible=false;scene.add(gv);viat.push(gv)}
 // placas de rua
 var poste=new T.CylinderGeometry(0.06,0.06,3.1,6),mp=new T.MeshLambertMaterial({color:cor('#5d6670')});
 for(var i=0;i<7;i++){var g=new T.Group(),p=new T.Mesh(poste,mp);p.position.y=1.5;g.add(p);g.visible=false;g.userData.txt='';scene.add(g);placas.push(g)}
 controles();
 window.addEventListener('resize',function(){if(!renderer)return;if(PS1){ps1Tam();renderer.setSize(PSW,PSH,false)}else renderer.setSize(window.innerWidth,window.innerHeight);camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix()})}
function limpaMundo(){Object.keys(chunks).forEach(descarrega);chunks={};fila=[];hashCol={};procFeito={};predPorCel={};nomesNo={};
 if(mundoFixo){scene.remove(mundoFixo);mundoFixo.traverse(function(o){if(o.geometry)o.geometry.dispose()});mundoFixo=null}
 Object.keys(pessoas).forEach(function(k){scene.remove(pessoas[k]);delete pessoas[k]});marcos3=[]}
function preparaDados(){
 // prédios do OSM (só Manaus embutida)
 if(window.PREDIOS_MANAUS&&M.cidade=='Manaus'&&!M.raw){var B=window.PREDIOS_MANAUS.b;
  for(var i=0;i<B.length;i++){var f=B[i],x=f[1],y=f[2],pts=[[x,y]],sx=x,sy=y;for(var j=3;j<f.length;j+=2){x+=f[j];y+=f[j+1];pts.push([x,y]);sx+=x;sy+=y}
   var n=pts.length,b=caixaB(pts,f[0],0);b.cor=i;addHash(b);var k=Math.floor(sx/n/CELL)+','+Math.floor(sy/n/CELL);(predPorCel[k]=predPorCel[k]||[]).push(b)}}
 // nomes nos cruzamentos
 M.roads.forEach(function(r){if(!M.names[r.n])return;r.p.forEach(function(p){var k=p[0]+','+p[1],l=nomesNo[k]||(nomesNo[k]=[]);if(l.indexOf(r.n)<0)l.push(r.n)})})}
function montaFixo(){mundoFixo=new T.Group();scene.add(mundoFixo);var raw=M.raw||window.MAPA_PADRAO;
 function mescla(lista){var pos=[];lista.forEach(function(g){var n=g.index?g.toNonIndexed():g;var a=n.attributes.position.array;for(var i=0;i<a.length;i++)pos.push(a[i])});
  if(!pos.length)return null;var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g}
 function forma(rings){var s=null;rings.forEach(function(f,i){var p=MC.unflat(f);if(p.length<3)return;var v=p.map(function(q){return new T.Vector2(q[0],-q[1])});
  if(i==0)s=new T.Shape(v);else if(s)s.holes.push(new T.Path(v))});return s}
 var ga=[],gp=[];
 (raw.water||[]).forEach(function(poly){try{var s=forma(Array.isArray(poly[0])?poly:[poly]);if(s)ga.push(new T.ShapeGeometry(s))}catch(e){}});
 (raw.parks||[]).forEach(function(f){try{var s=forma([f]);if(s)gp.push(new T.ShapeGeometry(s))}catch(e){}});
 var a=mescla(ga);if(a){a.rotateX(-Math.PI/2);var ma=new T.Mesh(a,mats.agua);ma.position.y=0.06;mundoFixo.add(ma)}
 var p=mescla(gp);if(p){p.rotateX(-Math.PI/2);var mpq=new T.Mesh(p,mats.parque);mpq.position.y=0.04;mundoFixo.add(mpq)}
 ga.concat(gp).forEach(function(g){g.dispose()});
 // marcos
 var pg=new T.CylinderGeometry(0.35,0.35,16,8),pm=new T.MeshLambertMaterial({color:cor('#ffd54a'),emissive:cor('#5a4300')});
 (M.marcos||[]).forEach(function(m){var g=new T.Group(),po=new T.Mesh(pg,pm);po.position.y=8;g.add(po);var s=rotulo(['★ '+m[0]],5,null,'#ffd54a',true);s.position.y=19.5;g.add(s);
  g.position.set(m[1],0,m[2]);g.visible=false;mundoFixo.add(g);marcos3.push(g)})}

function viraRua(){var c=M.cells[Math.floor(EU.x/CELL)+','+Math.floor(EU.y/CELL)];if(!c)return;var bd=1e9,ang=null;
 c.segs.forEach(function(s){var r=M.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((EU.x-a[0])*dx+(EU.y-a[1])*dy)/L)):0,d=Math.hypot(EU.x-a[0]-t*dx,EU.y-a[1]-t*dy);
  if(d<bd&&L>4){bd=d;ang=Math.atan2(dy,dx)}});if(ang!==null)EU.a=ang}
/* ---------- chunks ---------- */
function distCel(cx,cy,x,y){var x0=cx*CELL,y0=cy*CELL,dx=Math.max(x0-x,0,x-(x0+CELL)),dy=Math.max(y0-y,0,y-(y0+CELL));return Math.hypot(dx,dy)}
function atualizaChunks(){var R=Q.raio,x=EU.x,y=EU.y,a=Math.floor((x-R)/CELL),b=Math.floor((x+R)/CELL),c=Math.floor((y-R)/CELL),d=Math.floor((y+R)/CELL);
 for(var i=a;i<=b;i++)for(var j=c;j<=d;j++){var k=i+','+j;if(chunks[k]||fila.indexOf(k)>=0)continue;if(distCel(i,j,x,y)<R)fila.push(k)}
 fila.sort(function(p,q){var A=p.split(','),B=q.split(',');return distCel(+A[0],+A[1],x,y)-distCel(+B[0],+B[1],x,y)});
 fila=fila.filter(function(k){var A=k.split(',');return distCel(+A[0],+A[1],x,y)<R+60});
 Object.keys(chunks).forEach(function(k){var A=k.split(',');if(distCel(+A[0],+A[1],x,y)>R+180)descarrega(k)})}
function descarrega(k){var c=chunks[k];if(!c)return;c.objs.forEach(function(o){scene.remove(o);o.geometry.dispose()});delete chunks[k]}
var PAL=['#f2efe6','#e8dcc4','#d9d4cc','#f0dccb','#cfd8dc','#e9e4d4','#f5e6c8','#d7ccc8','#c8d6c0','#f3d9b1','#dfe7ef','#eadbd0'].map(cor);
var TETO=['#8a8a8a','#a0522d','#9e9e9e','#7b6f63','#b5651d','#6d6d6d'].map(cor),VIDRO=['#9fb6c8','#8fa9bd','#b6c4cf','#a7b8a8'].map(cor);
function constroiChunk(k){var A=k.split(','),cx=+A[0],cy=+A[1],cel=M.cells[k],objs=[];chunks[k]={objs:objs,inter:[]};
 var gCal=new GB(),gAsf=new GB(),gFx=new GB(),gPr=new GB(true);
 var cCal=cor('#b8b2a4'),cAsf=cor('#3c3d42'),cAsf2=cor('#34353a'),cBr=cor('#f4f4f4'),cAm=cor('#f2c230');
 if(cel){var vistos={};
  cel.segs.forEach(function(s){var r=M.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;if(Math.floor(mx/CELL)!=cx||Math.floor(my/CELL)!=cy)return;
   var hw=RW[r.t]/2,ka=r.t<=2?cAsf2:cAsf;faixa(gCal,a[0],a[1],b[0],b[1],hw+1.8,0.1,cCal);faixa(gAsf,a[0],a[1],b[0],b[1],hw,0.14,ka);
   disco(gCal,a[0],a[1],hw+1.8,0.1,cCal);disco(gCal,b[0],b[1],hw+1.8,0.1,cCal);disco(gAsf,a[0],a[1],hw,0.14,ka);disco(gAsf,b[0],b[1],hw,0.14,ka);
   if(r.t<=3){var dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,kk=r.t<=1?cAm:cBr;for(var t=1;t+3<L;t+=7.5){faixa(gFx,a[0]+ux*t,a[1]+uy*t,a[0]+ux*(t+3),a[1]+uy*(t+3),0.09,0.17,kk)}}});
  // cruzamentos para placas
  cel.segs.forEach(function(s){var r=M.roads[s[0]];[r.p[s[1]],r.p[s[1]+1]].forEach(function(p){if(Math.floor(p[0]/CELL)!=cx||Math.floor(p[1]/CELL)!=cy)return;var key=p[0]+','+p[1];if(vistos[key])return;vistos[key]=1;
   var nd=M.nodes[key],nm=nomesNo[key];if(nd&&nd.nb.length>=3&&nm&&nm.length){var w=0;cel.segs.forEach(function(){});chunks[k].inter.push({x:p[0],y:p[1],n:nm,w:RW[r.t]})}})})}
 // prédios OSM
 (predPorCel[k]||[]).forEach(function(b){predio(gPr,b)});
 // prédios procedurais + árvores
 if(!procFeito[k])procFeito[k]=geraProc(cx,cy);procFeito[k].forEach(function(b){if(b.arv)arvore(gPr,b.x,b.y,b.h);else predio(gPr,b)});
 [[gCal,mats.calcada],[gAsf,mats.asfalto],[gFx,mats.faixa],[gPr,mats.predio]].forEach(function(z){var g=z[0].geo();if(!g)return;var m=new T.Mesh(g,z[1]);m.matrixAutoUpdate=false;scene.add(m);objs.push(m)})}
function predio(gb,b){var pts=b.pts,n=pts.length,h=b.h,r=rng(b.cor!=null?b.cor*2654435761:hash2(Math.round(b.x0),Math.round(b.y0)));
 var alto=h>=18,kp=alto?VIDRO[Math.floor(r()*VIDRO.length)]:PAL[Math.floor(r()*PAL.length)],kt=alto?cor('#9a9a9a'):TETO[Math.floor(r()*TETO.length)];
 if(b.tipo==1)kp=PAL[Math.floor(r()*PAL.length)];
 var andares=Math.max(1,Math.round(h/3));
 for(var i=0;i<n;i++){var p=pts[i],q=pts[(i+1)%n],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<0.2)continue;var u1=Math.max(1,Math.round(L/4));
  gb.quad([p[0],0,p[1],0,0],[q[0],0,q[1],u1,0],[q[0],h,q[1],u1,andares],[p[0],h,p[1],0,andares],kp)}
 // teto
 var cont=pts.map(function(p){return new T.Vector2(p[0],p[1])});var tr;try{tr=T.ShapeUtils.triangulateShape(cont,[])}catch(e){tr=[]}
 for(var j=0;j<tr.length;j++){var a=pts[tr[j][0]],bq=pts[tr[j][1]],c=pts[tr[j][2]];gb.tri([a[0],h,a[1],0.03,0.03],[bq[0],h,bq[1],0.03,0.03],[c[0],h,c[1],0.03,0.03],kt)}}
var cTr=cor('#6b4a2b'),cFo=[cor('#2f6b2a'),cor('#3c7d32'),cor('#2a5e2c')];
function arvore(gb,x,y,h){var u=[0.03,0.03];var t=0.25,yt=h*0.35;
 gb.quad([x-t,0,y-t,0.03,0.03],[x+t,0,y-t,0.03,0.03],[x+t,yt,y-t,0.03,0.03],[x-t,yt,y-t,0.03,0.03],cTr);gb.quad([x-t,0,y+t,0.03,0.03],[x-t,yt,y+t,0.03,0.03],[x+t,yt,y+t,0.03,0.03],[x+t,0,y+t,0.03,0.03],cTr);
 var r=h*0.33,k=cFo[(Math.abs(Math.round(x*7+y*3)))%3],top=[x,h,y,0.03,0.03];for(var i=0;i<6;i++){var a1=i*1.0472,a2=(i+1)*1.0472;
  gb.tri([x+Math.cos(a1)*r,yt,y+Math.sin(a1)*r,0.03,0.03],[x+Math.cos(a2)*r,yt,y+Math.sin(a2)*r,0.03,0.03],top,k)}}
// grade de vias (2 m) para não construir em cima da rua
function geraProc(cx,cy){var out=[],R=2,X0=cx*CELL-20,Y0=cy*CELL-20,N=Math.ceil((CELL+40)/R),grade=new Uint8Array(N*N),segs=[],vistos={};
 for(var i=cx-1;i<=cx+1;i++)for(var j=cy-1;j<=cy+1;j++){var c=M.cells[i+','+j];if(!c)continue;c.segs.forEach(function(s){var key=s[0]+'_'+s[1];if(vistos[key])return;vistos[key]=1;segs.push(s)})}
 segs.forEach(function(s){var r=M.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1],m=RW[r.t]/2+1.3,dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;
  var gx0=Math.max(0,Math.floor((Math.min(a[0],b[0])-m-X0)/R)),gx1=Math.min(N-1,Math.floor((Math.max(a[0],b[0])+m-X0)/R)),gy0=Math.max(0,Math.floor((Math.min(a[1],b[1])-m-Y0)/R)),gy1=Math.min(N-1,Math.floor((Math.max(a[1],b[1])+m-Y0)/R));
  for(var gx=gx0;gx<=gx1;gx++)for(var gy=gy0;gy<=gy1;gy++){var px=X0+(gx+0.5)*R,py=Y0+(gy+0.5)*R,t=L2?Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/L2)):0;
   if(Math.hypot(px-a[0]-t*dx,py-a[1]-t*dy)<m)grade[gx*N+gy]=1}});
 function livreRua(pts){var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;pts.forEach(function(p){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])});
  for(var x=x0;x<=x1;x+=1.5)for(var y=y0;y<=y1;y+=1.5){if(!dentro(pts,x,y))continue;var gx=Math.floor((x-X0)/R),gy=Math.floor((y-Y0)/R);if(gx<0||gy<0||gx>=N||gy>=N)return false;if(grade[gx*N+gy])return false}return true}
 // a célula tem água/parque?
 var temAgua=false,temParque=false;for(var a=0;a<=8;a++)for(var b=0;b<=8;b++){var sx=cx*CELL+a*CELL/8,sy=cy*CELL+b*CELL/8;if(!temAgua&&MC.naAgua(sx,sy))temAgua=true;if(!temParque&&MC.emParque(sx,sy))temParque=true}
 function proibido(x,y){return (temAgua&&MC.naAgua(x,y))||(temParque&&MC.emParque(x,y))}
 segs.forEach(function(s){var r=M.roads[s[0]];if(r.t<3)return;var a=r.p[s[1]],b=r.p[s[1]+1],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L<14)return;
  var ux=dx/L,uy=dy/L,nx=-uy,ny=ux,rd=rng(hash2(s[0]*131+7,s[1]*977+3)),hw=RW[r.t]/2;
  for(var t=5+rd()*4;t<L-6;){var fr=6+rd()*5,pr=8+rd()*8,andares=1+Math.floor(rd()*rd()*3.2),lado=[-1,1];
   for(var li=0;li<2;li++){var sd=lado[li],rec=hw+3.4+rd()*2,cxx=a[0]+ux*(t+fr/2)+nx*sd*(rec+pr/2),cyy=a[1]+uy*(t+fr/2)+ny*sd*(rec+pr/2);
    if(Math.floor(cxx/CELL)!=cx||Math.floor(cyy/CELL)!=cy)continue;
    var ex=ux*fr/2,ey=uy*fr/2,qx=nx*pr/2,qy=ny*pr/2,pts=[[cxx-ex-qx,cyy-ey-qy],[cxx+ex-qx,cyy+ey-qy],[cxx+ex+qx,cyy+ey+qy],[cxx-ex+qx,cyy-ey+qy]];
    var bb=caixaB(pts,andares*3+0.4,1);if(ocupado(bb.x0-0.8,bb.y0-0.8,bb.x1+0.8,bb.y1+0.8))continue;if(proibido(cxx,cyy)||!livreRua(pts))continue;
    bb.cor=null;addHash(bb);out.push(bb);
    // árvore na calçada às vezes
    if(rd()<0.25){var tx=a[0]+ux*(t+fr/2)+nx*sd*(hw+1.2),ty=a[1]+uy*(t+fr/2)+ny*sd*(hw+1.2);if(!proibido(tx,ty))out.push({arv:1,x:tx,y:ty,h:5+rd()*3})}}
   t+=fr+1+rd()*3}});
 // árvores nos parques
 if(temParque){var rp=rng(hash2(cx*31+5,cy*17+11));for(var i2=0;i2<70;i2++){var x=cx*CELL+rp()*CELL,y=cy*CELL+rp()*CELL;if(MC.emParque(x,y)&&!(temAgua&&MC.naAgua(x,y))){var gx=Math.floor((x-X0)/R),gy=Math.floor((y-Y0)/R);if(!grade[gx*N+gy])out.push({arv:1,x:x,y:y,h:6+rp()*6})}}}
 return out}

/* ---------- controles de olhar ---------- */
function controles(){
 cv3.addEventListener('click',function(){if(MC.TOUCH||travado)return;try{var p=cv3.requestPointerLock();if(p&&p.catch)p.catch(function(){})}catch(e){}});
 document.addEventListener('pointerlockchange',function(){travado=document.pointerLockElement===cv3;$('trava').style.display=(!travado&&!MC.TOUCH&&window.MC3D.pronto)?'block':'none'});
 var arr=false,lx=0,ly=0;
 cv3.addEventListener('mousedown',function(e){arr=true;lx=e.clientX;ly=e.clientY});window.addEventListener('mouseup',function(){arr=false});
 document.addEventListener('mousemove',function(e){if(!window.MC3D.pronto)return;var dx,dy;if(travado){dx=e.movementX||0;dy=e.movementY||0}else if(arr){dx=e.clientX-lx;dy=e.clientY-ly;lx=e.clientX;ly=e.clientY}else return;olha(dx*0.0024,dy*0.0024)});
 var tid=null,tx=0,ty=0;
 cv3.addEventListener('touchstart',function(e){e.preventDefault();for(var i=0;i<e.changedTouches.length;i++){var t=e.changedTouches[i];if(tid===null&&t.clientX>window.innerWidth*0.4){tid=t.identifier;tx=t.clientX;ty=t.clientY}}},{passive:false});
 cv3.addEventListener('touchmove',function(e){e.preventDefault();for(var i=0;i<e.changedTouches.length;i++){var t=e.changedTouches[i];if(t.identifier===tid){olha((t.clientX-tx)*0.006,(t.clientY-ty)*0.006);tx=t.clientX;ty=t.clientY}}},{passive:false});
 function fim(e){for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===tid)tid=null}
 cv3.addEventListener('touchend',fim);cv3.addEventListener('touchcancel',fim)}
var orbita=0,tMax=0;
function olha(dx,dy){if(EU.carro){orbita+=dx;return}EU.a+=dx;pitch=Math.max(-1.35,Math.min(1.35,pitch-dy))}

/* ---------- quadro ---------- */
var bX=new T.Vector3(),bY=new T.Vector3(),bZ=new T.Vector3(),vTmp=new T.Vector3(),vAlvo=new T.Vector3(),mTmp=new T.Matrix4(),qTmp=new T.Quaternion(),eixoY=new T.Vector3(0,1,0),sUm=new T.Vector3(1,1,1),cTmp=new T.Color();
function frame(dt){M=MC.M;
 tChunk+=dt;if(tChunk>0.5){tChunk=0;atualizaChunks()}if(fila.length){var t0=performance.now();constroiChunk(fila.shift());var tc=performance.now()-t0;tMax=Math.max(tMax,tc)}
 chao.position.set(Math.round(EU.x/50)*50,0,Math.round(EU.y/50)*50);
 var c=EU.carro,yaw;
 if(c){if(ultCarro!==c){camSnap=true;ultCarro=c;orbita=0}orbita*=Math.pow(0.15,dt);var ang=c.a+orbita;var dx=Math.cos(ang),dz=Math.sin(ang);
  vAlvo.set(c.x-dx*9,4.2,c.y-dz*9);var k=camSnap?1:1-Math.exp(-dt*5);camera.position.lerp(vAlvo,k);camSnap=false;
  camera.lookAt(c.x+dx*4,1.4,c.y+dz*4);camera.fov=68+Math.min(14,Math.abs(c.v)*0.45);yaw=ang}
 else{if(ultCarro){ultCarro=null;pitch=0}var bob=Math.sin(EU.anda*2.2)*0.035;camera.position.set(EU.x,1.7+bob,EU.y);camera.rotation.set(pitch,-EU.a-Math.PI/2,0,'YXZ');camera.fov=72;yaw=EU.a}
 camera.updateProjectionMatrix();
 $('mira').style.display=c?'none':'block';if(!MC.TOUCH)$('trava').style.display=(!travado&&!c)?'block':'none';
 // carros
 var n=0,R2=Math.pow(Q.raio+60,2);
 function poe(x,y,a,cr){if(n>=MAXC)return;var ddx=x-EU.x,ddy=y-EU.y;if(ddx*ddx+ddy*ddy>R2)return;qTmp.setFromAxisAngle(eixoY,-a);vTmp.set(x,0,y);mTmp.compose(vTmp,qTmp,sUm);
  instCorpo.setMatrixAt(n,mTmp);instEscuro.setMatrixAt(n,mTmp);cTmp.set(cr||'#ffffff');instCorpo.setColorAt(n,cTmp);n++}
 MC.carros.forEach(function(o){poe(o.x,o.y,o.a,o.cor)});
 var outros=MC.outros,vivos={};Object.keys(outros).forEach(function(id){var o=outros[id];vivos[id]=1;if(o.carro)poe(o.x,o.y,o.a,o.cc);pessoa(id,o)});
 Object.keys(pessoas).forEach(function(id){if(!vivos[id]){scene.remove(pessoas[id]);delete pessoas[id]}});
 instCorpo.count=n;instEscuro.count=n;instCorpo.instanceMatrix.needsUpdate=true;instEscuro.instanceMatrix.needsUpdate=true;if(instCorpo.instanceColor)instCorpo.instanceColor.needsUpdate=true;
 // pedestres (NPCs)
 if(instPed){if(!eixoX){eixoX=new T.Vector3(1,0,0);qP=new T.Quaternion()}var np=0,RP=Math.pow(Math.min(Q.raio,180),2);MC.peds.forEach(function(p){if(np>=MAXP)return;var ddx=p.x-EU.x,ddy=p.y-EU.y;if(ddx*ddx+ddy*ddy>RP)return;
  var cai=p.st=='cai',bob=cai?0:Math.abs(Math.sin(p.anda*3))*0.06;qTmp.setFromAxisAngle(eixoY,-p.a);if(cai){qP.setFromAxisAngle(eixoX,Math.PI/2);qTmp.multiply(qP)}
  vTmp.set(p.x,cai?0.3:0.72+bob,p.y);mTmp.compose(vTmp,qTmp,sUm);instPed.setMatrixAt(np,mTmp);cTmp.set(p.vis.cam);instPed.setColorAt(np,cTmp);
  if(cai)vTmp.set(p.x+Math.cos(p.a+1.57)*0.0+Math.cos(p.a)*0.9,0.25,p.y+Math.sin(p.a)*0.9);else vTmp.set(p.x,1.5+bob,p.y);qTmp.set(0,0,0,1);mTmp.compose(vTmp,qTmp,sUm);instCab.setMatrixAt(np,mTmp);cTmp.set(p.vis.pele);instCab.setColorAt(np,cTmp);np++});
  instPed.count=np;instCab.count=np;instPed.instanceMatrix.needsUpdate=true;instCab.instanceMatrix.needsUpdate=true;if(instPed.instanceColor)instPed.instanceColor.needsUpdate=true;if(instCab.instanceColor)instCab.instanceColor.needsUpdate=true}
 // missão
 var mi=MC.missao,seta=$('seta3d');
 if(mi){var mdx=mi.x-EU.x,mdy=mi.y-EU.y,d=Math.hypot(mdx,mdy),lim=Q.fog1*0.85,f=d>lim?lim/d:1;coluna.visible=true;coluna.position.set(EU.x+mdx*f,45,EU.y+mdy*f);var sc=f<1?1+(1-f)*1.5:1;coluna.scale.set(sc,1,sc);
  anel.visible=d<lim;anel.position.set(mi.x,0.3,mi.y);anel.rotation.z+=dt;
  var G2=MC.GPS,rel=(G2&&G2.ok?G2.ang:Math.atan2(mdy,mdx))-yaw;seta.style.display='block';seta.style.transform='rotate('+rel+'rad)'}
 else{coluna.visible=false;anel.visible=false;seta.style.display='none'}
 // GPS
 var G=MC.GPS;if(G&&G.ver!==fitaVer){fitaVer=G.ver;fazFita()}
 if(G&&G.ok){seta3.visible=true;var bob=Math.abs(Math.sin(performance.now()/170))*0.35;if(c){seta3.position.set(c.x+Math.cos(c.a)*1.5,3.5+bob,c.y+Math.sin(c.a)*1.5)}else{seta3.position.set(EU.x+Math.cos(EU.a)*3.4,1.05+bob*0.5,EU.y+Math.sin(EU.a)*3.4)}seta3.scale.setScalar(c?1.2:0.55);
  // gira a seta em torno do próprio eixo para a face ficar virada para a câmera
  var cfx=seta3.position.x-camera.position.x,cfz=seta3.position.z-camera.position.z,cfl=Math.hypot(cfx,cfz)||1,afast=Math.max(0,(Math.cos(G.ang)*cfx+Math.sin(G.ang)*cfz)/cfl),pit=0.75*afast,cp=Math.cos(pit),
   fx=Math.cos(G.ang)*cp,fy=Math.sin(pit),fz=Math.sin(G.ang)*cp,vx=camera.position.x-seta3.position.x,vy=camera.position.y-seta3.position.y,vz=camera.position.z-seta3.position.z,dp=vx*fx+vy*fy+vz*fz;vx-=dp*fx;vy-=dp*fy;vz-=dp*fz;var nl=Math.hypot(vx,vy,vz)||1;vx/=nl;vy/=nl;vz/=nl;
    bX.set(fx,fy,fz);bY.set(vx,vy,vz);bZ.crossVectors(bX,bY).normalize();bY.crossVectors(bZ,bX).normalize();mTmp.makeBasis(bX,bY,bZ);seta3.quaternion.setFromRotationMatrix(mTmp)}
 else seta3.visible=false;
 // viaturas
 var iv=0,on=Math.floor(performance.now()/140)%2;MC.carros.forEach(function(o){if(o.m!='policia'||iv>=viat.length)return;var ddx=o.x-EU.x,ddy=o.y-EU.y;if(ddx*ddx+ddy*ddy>R2)return;var g=viat[iv++];g.visible=true;g.position.set(o.x,0,o.y);g.rotation.y=-o.a;
  var pis=o.policia;g.userData.l[0].material=pis?(on?matVerm:matApag):matVerm;g.userData.l[1].material=pis?(on?matApag:matAzul):matAzul});for(;iv<viat.length;iv++)viat[iv].visible=false;
 // marcos e placas
 tMarco+=dt;if(tMarco>0.6){tMarco=0;var F2=Math.pow(Q.fog1+150,2);marcos3.forEach(function(g){var ddx=g.position.x-EU.x,ddz=g.position.z-EU.y;g.visible=ddx*ddx+ddz*ddz<F2})}
 tPlaca+=dt;if(tPlaca>0.7){tPlaca=0;atualizaPlacas()}
 renderer.render(scene,camera)}
function fazFita(){if(fita){scene.remove(fita);fita.geometry.dispose();fita=null}if(traco){scene.remove(traco);traco.geometry.dispose();traco=null}
 var r=MC.GPS&&MC.GPS.rota;if(!r||r.length<2)return;var p=[],q=[],L=0,acc=0;
 for(var i=0;i<r.length-1&&L<2500;i++){var a=r[i],b=r[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<0.05)continue;var nx=-dy/l*1.1,ny=dx/l*1.1,y=0.26;
  p.push(a[0]+nx,y,a[1]+ny, b[0]+nx,y,b[1]+ny, b[0]-nx,y,b[1]-ny, a[0]+nx,y,a[1]+ny, b[0]-nx,y,b[1]-ny, a[0]-nx,y,a[1]-ny);
  // setinhas brancas a cada 8 m
  for(var u=(8-acc%8)%8;u<l;u+=8){var cx=a[0]+dx*u/l,cy=a[1]+dy*u/l,fx=dx/l,fy=dy/l,sx=-fy,sy=fx,y2=0.29;
   p.length;q.push(cx+fx*1.0,y2,cy+fy*1.0, cx-fx*0.6+sx*0.8,y2,cy-fy*0.6+sy*0.8, cx-fx*0.2,y2,cy-fy*0.2, cx+fx*1.0,y2,cy+fy*1.0, cx-fx*0.2,y2,cy-fy*0.2, cx-fx*0.6-sx*0.8,y2,cy-fy*0.6-sy*0.8)}
  acc+=l;L+=l}
 if(p.length){var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));fita=new T.Mesh(g,fitaMat);fita.frustumCulled=false;fita.renderOrder=2;scene.add(fita)}
 if(q.length){var g2=new T.BufferGeometry();g2.setAttribute('position',new T.Float32BufferAttribute(q,3));traco=new T.Mesh(g2,tracoMat);traco.frustumCulled=false;traco.renderOrder=3;scene.add(traco)}}
function pessoa(id,o){var g=pessoas[id];
 if(!g){g=new T.Group();var corpo=new T.Mesh(new T.CapsuleGeometry(0.32,1.05,4,8),new T.MeshLambertMaterial({color:cor(o.cor||'#22d3ee')}));corpo.position.y=0.85;g.add(corpo);
  var cab=new T.Mesh(new T.SphereGeometry(0.22,10,8),new T.MeshLambertMaterial({color:cor('#8d5a3b')}));cab.position.y=1.72;g.add(cab);g.userData.corpo=corpo;g.userData.cab=cab;
  var s=rotulo([o.nome||'Amigo'],0.55,null,'#ffffff',true);s.position.y=2.35;g.add(s);g.userData.nome=s;scene.add(g);pessoas[id]=g}
 g.position.set(o.x,0,o.y);g.rotation.y=-(o.a||0);g.userData.corpo.visible=g.userData.cab.visible=!o.carro;g.userData.nome.position.y=o.carro?2.9:2.35}
function atualizaPlacas(){var lista=[];Object.keys(chunks).forEach(function(k){chunks[k].inter.forEach(function(it){var d=Math.hypot(it.x-EU.x,it.y-EU.y);if(d<150)lista.push([d,it])})});
 lista.sort(function(a,b){return a[0]-b[0]});var esc=[];lista=lista.filter(function(e){var it=e[1],t=it.n.slice(0,2).sort().join();for(var i=0;i<esc.length;i++){var o=esc[i];if(Math.hypot(o.x-it.x,o.y-it.y)<(o.t==t?60:14))return false}esc.push({x:it.x,y:it.y,t:t});return true});
 for(var i=0;i<placas.length;i++){var g=placas[i],it=lista[i]&&lista[i][1];if(!it){g.visible=false;continue}
  var ns=it.n.slice(0,2).map(function(n){var s=M.names[n];return s.length>26?s.slice(0,25)+'…':s}),txt=ns.join('|');
  if(g.userData.txt!==txt){if(g.userData.spr){g.remove(g.userData.spr);g.userData.spr.material.dispose()}var s=rotulo(ns,0.62*ns.length+0.12,'#1d4ed8','#ffffff');s.position.y=3.05+0.31*ns.length;g.add(s);g.userData.spr=s;g.userData.txt=txt}
  var off=it.w/2+1.6;g.position.set(it.x+off*0.7071,0,it.y+off*0.7071);g.visible=true}}

window.MC3D={get seta(){return seta3},get cam(){return camera},inicia:inicia,frame:frame,bloqueia:function(x,y){return bloqueia(x,y)},pronto:false,
 dbg:function(){return {chunks:Object.keys(chunks).length,fila:fila.length,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,geoms:renderer.info.memory.geometries,chunkMaxMs:Math.round(tMax)}}};
})();
