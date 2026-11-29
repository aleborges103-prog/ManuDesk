/* Manaus City — visual Super Nintendo (16-bit).
   Só o desenho muda: física, trânsito, pedestres, missões e online são os do game.js. */
(function(){
'use strict';
var MC,M,EU,RW,CELL,P=3,TS=160,TPX=TS*P;
var cv,ctx,buf,bg,wcv,wg,F=3,T=0,camX=0,camY=0,mapaDe=null,pronto=false;
var tiles={},nTiles=0,MAXT=('ontouchstart' in window)?26:40,frameN=0;
var cellData={},bIdx={},waterPolys=[],parkPolys=[];
var HIT=document.createElement('canvas').getContext('2d');
var parts=[],skids=[],lastV=0,lastA=0,offRoad=false,tOff=0,andaPrev={},genStamp=1;
var PAT={},SPR={},WAT=[];
var SW=[2.6,2.6,2.3,2,1.6,1.6];
function mk(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;var g=c.getContext('2d');g.imageSmoothingEnabled=false;return {c:c,g:g}}
function hash(a,b,c){var h=Math.imul((a|0)^0x5bd1e995,0x27d4eb2d)^Math.imul((b|0)+0x165667b1,0x9e3779b1)^Math.imul((c|0)+0x3c6ef372,0x85ebca6b);h=Math.imul(h^(h>>>15),0x2c1b3c6d);h=Math.imul(h^(h>>>12),0x297a2d39);h^=h>>>15;return (h>>>0)/4294967296}
function rgb(h){h=h.replace('#','');if(h.length==3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];var n=parseInt(h,16);return [n>>16&255,n>>8&255,n&255]}
function sh(h,f){var c=rgb(h);return '#'+c.map(function(v){v=Math.round(f>=0?v+(255-v)*f:v*(1+f));v=Math.max(0,Math.min(255,v));return (v<16?'0':'')+v.toString(16)}).join('')}
function mod(a,n){return ((a%n)+n)%n}
function R(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function pixEllipse(g,cx,cy,rx,ry,c){g.fillStyle=c;for(var y=-Math.floor(ry);y<=Math.floor(ry);y++){var w=Math.round(rx*Math.sqrt(Math.max(0,1-(y*y)/(ry*ry))));if(w>0)g.fillRect(Math.round(cx-w),Math.round(cy+y),w*2,1)}}

/* ---------------- PADRÕES (tiles 16-bit) ---------------- */
function noise(o,w,h,list,seed){var g=o.g;for(var y=0;y<h;y++)for(var x=0;x<w;x++){var r=hash(x,y,seed),acc=0;for(var i=0;i<list.length;i++){acc+=list[i][1];if(r<acc){g.fillStyle=list[i][0];g.fillRect(x,y,1,1);break}}}}
function gramaTile(base,d1,l1,d2,flores,seed){var o=mk(64,64),g=o.g;R(g,0,0,64,64,base);noise(o,64,64,[[d1,.13],[l1,.07]],seed);
 for(var k=0;k<34;k++){var x=2+Math.floor(hash(k,1,seed)*60),y=2+Math.floor(hash(k,2,seed)*60);R(g,x,y,1,1,d2);R(g,x-1,y-1,1,1,d1);R(g,x+1,y-1,1,1,d1);R(g,x,y-1,1,1,l1)}
 for(var f=0;f<flores;f++){var fx=3+Math.floor(hash(f,3,seed)*58),fy=3+Math.floor(hash(f,4,seed)*58),fc=['#f8f8f8','#f8e050','#f07080','#c8a0f8'][f%4];
  R(g,fx-1,fy,1,1,fc);R(g,fx+1,fy,1,1,fc);R(g,fx,fy-1,1,1,fc);R(g,fx,fy+1,1,1,fc);R(g,fx,fy,1,1,f%4==1?'#f89030':'#f8d030');R(g,fx+1,fy+1,1,1,d2)}
 return o.c}
function fazPadroes(){
 PAT.grass=wg.createPattern(gramaTile('#4aa443','#3d9039','#5cba4e','#2f7a33',3,11),'repeat');
 PAT.park=wg.createPattern(gramaTile('#3a8f3e','#2f7d35','#4aa548','#24662c',3,12),'repeat');
 var o=mk(32,32);R(o.g,0,0,32,32,'#52525d');noise(o,32,32,[['#5c5c68',.13],['#474751',.13],['#686874',.03]],13);PAT.asph=wg.createPattern(o.c,'repeat');
 o=mk(16,16);R(o.g,0,0,16,16,'#d2cbb9');noise(o,16,16,[['#c4bdab',.12],['#ddd7c6',.06]],14);for(var i=0;i<16;i++){R(o.g,i,0,1,1,'#b2ab99');R(o.g,0,i,1,1,'#b2ab99');R(o.g,i,8,1,1,'#bcb5a3');R(o.g,8,i,1,1,'#bcb5a3')}PAT.side=wg.createPattern(o.c,'repeat');
 o=mk(16,16);R(o.g,0,0,16,16,'#c4beb0');noise(o,16,16,[['#b8b2a4',.14],['#cec8ba',.06]],19);for(var i3=0;i3<16;i3++){R(o.g,i3,0,1,1,'#aca696');R(o.g,0,i3,1,1,'#aca696')}PAT.calc=wg.createPattern(o.c,'repeat');
 o=mk(16,16);R(o.g,0,0,16,16,'#b9875a');noise(o,16,16,[['#a87850',.18],['#c8986a',.08]],15);PAT.terra=wg.createPattern(o.c,'repeat');
 function telha(base){var o=mk(8,8),g=o.g;for(var y=0;y<8;y++){var r=y%4,c=r==0?sh(base,.28):r==3?sh(base,-.32):base;R(g,0,y,8,1,c)}R(g,0,1,1,2,sh(base,-.22));R(g,4,5,1,2,sh(base,-.22));R(g,2,0,1,1,sh(base,.45));R(g,6,4,1,1,sh(base,.45));return wg.createPattern(o.c,'repeat')}
 function ondulado(base,p){var o=mk(p*2,6),g=o.g;for(var x=0;x<p*2;x++){var r=x%p,c=r==0?sh(base,.3):r==p-1?sh(base,-.25):base;R(g,x,0,1,6,c)}R(g,1,3,1,1,sh(base,-.1));return wg.createPattern(o.c,'repeat')}
 function laje(base,seed){var o=mk(16,16);R(o.g,0,0,16,16,base);noise(o,16,16,[[sh(base,-.07),.16],[sh(base,.08),.08],[sh(base,-.18),.02]],seed);return wg.createPattern(o.c,'repeat')}
 PAT.roof={clay:telha('#c4502e'),clay2:telha('#d46d34'),clay3:telha('#a8402c'),fibro:ondulado('#9ca3aa',3),tin:ondulado('#4f80c4',3),green:ondulado('#4f9a5c',3),laje:laje('#b4afa4',16),dark:laje('#868990',17),white:laje('#dcdad2',18)};
 PAT.walls=['#f2e3a0','#f2b8b0','#a8d0e8','#b8e0a8','#f4f0e8','#f5c890','#d8c0e8','#e8e8e8','#f8d8a8','#a8e0d0'].map(function(c){var o=mk(4,4),g=o.g;R(g,0,0,4,4,c);R(g,1,1,2,1,'#2e3a58');R(g,0,3,4,1,sh(c,-.14));return wg.createPattern(o.c,'repeat')});
 o=mk(4,3);R(o.g,0,0,4,3,'#7aa2cc');R(o.g,3,0,1,3,'#56789e');R(o.g,0,2,4,1,'#a8c8e8');R(o.g,1,0,1,1,'#c8e0f8');PAT.glass=wg.createPattern(o.c,'repeat');
 // água animada (3 quadros)
 WAT=[];for(var f=0;f<3;f++){var w=mk(64,64),g=w.g;R(g,0,0,64,64,'#2557a8');noise(w,64,64,[['#204d98',.12],['#2a60b4',.06]],20);
  for(var k=0;k<16;k++){var x0=Math.floor(hash(k,1,21)*64),y0=2+Math.floor(hash(k,2,21)*60),len=3+Math.floor(hash(k,3,21)*4),shf=(k%2?-1:1)*f*2;
   for(var i2=0;i2<len;i2++){var px=mod(x0+i2+shf,64);R(g,px,y0,1,1,i2==1||i2==2?'#7cb0ec':'#4a84d0');R(g,px,y0+1,1,1,'#1c4790')}}
  for(var s=0;s<3;s++){var sx=2+Math.floor(hash(s,f,22)*60),sy=2+Math.floor(hash(s,f+9,22)*60);R(g,sx,sy,1,1,'#f4fbff');R(g,sx-1,sy,1,1,'#a8d4f8');R(g,sx+1,sy,1,1,'#a8d4f8');R(g,sx,sy-1,1,1,'#a8d4f8');R(g,sx,sy+1,1,1,'#a8d4f8')}
  WAT.push(bg.createPattern(w.c,'repeat'))}
}

/* ---------------- SPRITES ---------------- */
function contorno(c,cor){var w=c.width,h=c.height,g=c.getContext('2d'),d=g.getImageData(0,0,w,h),a=d.data,o=new Uint8ClampedArray(a),rc=rgb(cor);
 for(var y=0;y<h;y++)for(var x=0;x<w;x++){var i=(y*w+x)*4;if(a[i+3]>0)continue;var viz=(x>0&&a[i-4+3]>0)||(x<w-1&&a[i+4+3]>0)||(y>0&&a[i-w*4+3]>0)||(y<h-1&&a[i+w*4+3]>0);if(viz){o[i]=rc[0];o[i+1]=rc[1];o[i+2]=rc[2];o[i+3]=255}}
 d.data.set(o);g.putImageData(d,0,0);return c}
function gridSprite(rows,pal){var h=rows.length,w=rows[0].length,o=mk(w+2,h+2);for(var y=0;y<h;y++)for(var x=0;x<w;x++){var ch=rows[y][x];if(ch!='.'&&pal[ch]){R(o.g,x+1,y+1,1,1,pal[ch])}}return contorno(o.c,'#1a1220')}
var PG={d:["..HHHHHH..",".HHHhhHHH.",".HHHHHHHH.",".HSSSSSSH.",".HSESSESH.","..SSSSSS..","...sSSs...","..TTTTTT..",".STTTTTTS.",".STtTTtTS.","..tTTTTt..","..PPPPPP..","..PP..PP..","..BB..BB.."],
 u:["..HHHHHH..",".HHHhhHHH.",".HHHHHHHH.",".HHHHHHHH.",".HHHHHHHH.","..HHHHHH..","...sSSs...","..TTTTTT..",".STTTTTTS.",".STtTTtTS.","..tTTTTt..","..PPPPPP..","..PP..PP..","..BB..BB.."],
 r:["...HHHHH..","..HHHhhHH.","..HHHHHHH.","..HHHSSSS.","..HHSSSES.","...SSSSSS.","....sSS...","...TTTT...","...TTTTS..","...TtTTS..","...tTTt...","...PPPP...","....PP....","....BB...."]};
var PW={d:[["..PP..BB..","..BB......"],["..BB..PP..","......BB.."]],u:[["..PP..BB..","..BB......"],["..BB..PP..","......BB.."]],r:[["...PP.PP..","..BB...BB."],["....PPP...","...BB.B..."]]};
function pessoaSpr(v,dir,fr,extra){var key='p|'+v.pele+v.cab+v.cam+v.cal+(v.longo?1:0)+(v.ac||'')+v.gc+'|'+dir+fr+(extra||'');if(SPR[key])return SPR[key];
 var d=dir=='l'?'r':dir,rows=PG[d].slice();if(fr>0){var w=PW[d][fr-1];rows[12]=w[0];rows[13]=w[1]}
 if(v.longo&&d!='u'){rows=rows.slice();if(d=='d'){rows[5]='.HSSSSSSH.';rows[6]='.H.sSSs.H.'}else{rows[5]='..HSSSSSS.';rows[6]='..H.sSS...'}}
 if(v.longo&&d=='u'){rows=rows.slice();rows[6]='..HHHHHH..'}
 if(extra=='aceno'){rows=rows.slice();if(d=='r'){rows[6]='....sSS.S.';rows[7]='...TTTTS..'}else{rows[5]=rows[5].slice(0,8)+'S.';rows[6]=rows[6].slice(0,8)+'S.';rows[7]=rows[7].slice(0,8)+'S.'}}
 var pal={H:v.cab,h:sh(v.cab,.25),S:v.pele,s:sh(v.pele,-.2),E:'#1a1010',T:v.cam,t:sh(v.cam,-.3),P:v.cal,B:'#202024'};
 if(v.ac=='bone'){rows=rows.slice();rows[0]=rows[0].replace(/H/g,'C');rows[1]=rows[1].replace(/[Hh]/g,'C');if(d=='d')rows[2]='CCCCCCCCCC'.slice(0,1)+'CCCCCCCC'+'.';pal.C=v.gc}
 var c=gridSprite(rows,pal);if(dir=='l'){var m=mk(c.width,c.height);m.g.translate(c.width,0);m.g.scale(-1,1);m.g.drawImage(c,0,0);c=m.c}
 if(v.ac=='bolsa'){var g=c.getContext('2d'),bx=dir=='r'?3:dir=='l'?c.width-5:c.width-3;R(g,bx,9,2,3,'#7a4a20');R(g,bx,9,2,1,'#a06a30')}
 SPR[key]=c;return c}
function guardaChuva(cor){var k='gc|'+cor;if(SPR[k])return SPR[k];var o=mk(14,8),g=o.g;pixEllipse(g,7,4,6.5,3.5,cor);R(g,2,2,4,1,sh(cor,.4));R(g,1,5,12,1,sh(cor,-.3));R(g,7,1,1,1,'#ddd');SPR[k]=contorno(o.c,'#1a1220');return SPR[k]}
function caido(v){var k='cai|'+v.cam+v.pele+v.cab;if(SPR[k])return SPR[k];var s=pessoaSpr(v,'r',0),o=mk(s.height,s.width);o.g.translate(s.height,0);o.g.rotate(Math.PI/2);o.g.drawImage(s,0,0);SPR[k]=o.c;return o.c}
function estrelinhas(){if(SPR.est)return SPR.est;var o=mk(5,5);R(o.g,2,0,1,5,'#ffe040');R(o.g,0,2,5,1,'#ffe040');R(o.g,2,2,1,1,'#fff');SPR.est=o.c;return o.c}
// carros: desenho base virado para +x
function carroBase(m,cor){var O='#14141c',G='#26324a',D=sh(cor,-.42),L=sh(cor,.38),o,g;
 if(m=='moto'){o=mk(11,7);g=o.g;R(g,0,3,2,1,'#151518');R(g,9,3,2,1,'#151518');R(g,2,2,7,3,O);R(g,3,3,5,1,cor);R(g,8,1,1,5,'#3a3a44');R(g,10,3,1,1,'#fff2a0');
  R(g,3,1,3,5,'#1e3a8a');R(g,3,1,3,1,'#2a4aa8');R(g,4,2,3,3,'#e8e8e8');R(g,6,3,1,1,'#202838');R(g,4,2,1,1,'#ffffff');return o.c}
 if(m=='bus'){o=mk(36,12);g=o.g;R(g,0,1,36,10,O);R(g,1,2,34,8,'#e8e6dc');R(g,1,2,34,1,cor);R(g,1,9,34,1,cor);
  for(var x=4;x<31;x+=4){R(g,x,3,3,1,G);R(g,x,8,3,1,G)}R(g,33,3,2,6,G);R(g,34,4,1,1,'#9cc0e8');R(g,1,3,1,6,G);R(g,9,4,6,4,'#b4b4bc');R(g,10,5,4,2,'#8a8a94');R(g,21,4,6,4,'#b4b4bc');R(g,22,5,4,2,'#8a8a94');
  R(g,2,4,3,4,'#d8d6cc');R(g,5,0,3,1,'#151518');R(g,27,0,3,1,'#151518');R(g,5,11,3,1,'#151518');R(g,27,11,3,1,'#151518');R(g,35,3,1,1,'#fff6b0');R(g,35,8,1,1,'#fff6b0');R(g,0,3,1,1,'#e02828');R(g,0,8,1,1,'#e02828');return o.c}
 var w=m=='pickup'?18:m=='hatch'?14:16;if(m=='taxi'){cor='#f4f4ee';D='#b8b8b0';L='#ffffff'}if(m=='fiscal'||m=='policia'){cor='#f8fafc';D='#a8b0c0';L='#ffffff'}
 o=mk(w,9);g=o.g;var f=w-16;R(g,2,0,3,9,'#18181c');R(g,w-5,0,3,9,'#18181c');R(g,0,1,w,7,O);R(g,1,2,w-2,5,cor);R(g,1,6,w-2,1,D);R(g,1,2,w-2,1,L);
 if(m=='pickup'){R(g,1,3,8,3,sh(cor,-.55));R(g,1,4,8,1,sh(cor,-.4));R(g,9,2,1,5,D);R(g,12,2,2,5,G);R(g,10,3,2,3,sh(cor,.15));R(g,13,3,1,1,'#9cc0e8');R(g,15,3,2,1,L)}
 else{var rr=m=='hatch'?2:3;R(g,rr,2,2,5,G);R(g,9+f,2,2,5,G);R(g,rr+2,3,9+f-rr-2,3,sh(cor,.16));R(g,10+f,3,1,1,'#9cc0e8');R(g,12+f,3,2,1,L);R(g,9+f,1,1,1,cor);R(g,9+f,7,1,1,cor)}
 if(m=='taxi'){R(g,6,3,3,3,'#f8c818');R(g,7,4,1,1,'#c02020');R(g,1,4,w-2,1,'#2a8a3a')}
 if(m=='policia'){R(g,5,1,5,1,'#1e3a8a');R(g,5,7,5,1,'#1e3a8a');R(g,5,2,5,1,'#2a4ab8');R(g,5,6,5,1,'#2a4ab8');R(g,1,4,w-2,1,'#1e3a8a');R(g,w-3,3,1,3,'#1e3a8a')}
 if(m=='fiscal'){R(g,6,2,1,5,'#e02828');R(g,7,2,1,5,'#2a5ae0');R(g,1,4,w-2,1,'#2a5ae0');R(g,12,4,2,1,'#2a5ae0')}
 R(g,w-1,2,1,1,'#fff6b0');R(g,w-1,6,1,1,'#fff6b0');R(g,0,2,1,1,'#e02828');R(g,0,6,1,1,'#e02828');return o.c}
function quadros(src){var w=src.width,h=src.height,S=Math.ceil(Math.hypot(w,h))+2,out=[];
 for(var i=0;i<16;i++){var a=i/16*Math.PI*2,t=mk(S,S);t.g.translate(S/2,S/2);t.g.rotate(a);t.g.drawImage(src,-Math.round(w/2),-Math.round(h/2));
  var s=mk(S,S);s.g.drawImage(t.c,0,0);s.g.globalCompositeOperation='source-in';R(s.g,0,0,S,S,'rgba(0,0,0,.38)');
  var c=mk(S+2,S+3);c.g.drawImage(s.c,1,2);c.g.drawImage(t.c,0,0);out.push(c.c)}out.S=S;return out}
function carroQ(m,cor,a){var k='c|'+m+'|'+cor;var q=SPR[k]||(SPR[k]=quadros(carroBase(m,cor)));return q[mod(Math.round(a/(Math.PI*2)*16),16)]}
function sirene(on){var k='sir'+on;if(SPR[k])return SPR[k];var o=mk(4,2);R(o.g,0,0,2,2,on?'#ff4040':'#801818');R(o.g,2,0,2,2,on?'#304080':'#60a0ff');SPR[k]=o.c;return o.c}
function arvore(r,tipo,v){var k='t|'+r+tipo+v;if(SPR[k])return SPR[k];var pal=tipo=='j'?[['#0f2e18','#1a4a24','#245e2c','#33783a','#56963e'],['#12301a','#1d5028','#2a6a30','#3e8a3c','#6aa848']][v%2]:[['#173d1f','#24602c','#2f7d34','#4a9e3c','#7cc455'],['#1d3d18','#2e6a26','#3c8a2e','#5aaa3a','#8ccc50']][v%2];
 var d=r*2+3,o=mk(d,d),g=o.g,c=r+1;for(var y=0;y<d;y++)for(var x=0;x<d;x++){var dx=x-c+0.5,dy=y-c+0.5,an=Math.atan2(dy,dx),rr=r*(0.86+0.14*Math.sin(an*5+v*1.7)),di=Math.hypot(dx,dy);if(di>rr)continue;
  var lu=(-dx-dy)/(r*1.5)+(hash(x,y,v+r*7)-0.5)*0.5,col=lu>0.55?pal[4]:lu>0.15?pal[3]:lu>-0.35?pal[2]:pal[1];if(di>rr-1)col=pal[0];R(g,x,y,1,1,col)}
 SPR[k]=o.c;return o.c}
function palmeira(v){var k='palm'+v;if(SPR[k])return SPR[k];var o=mk(19,19),g=o.g;for(var i=0;i<7;i++){var a=i/7*Math.PI*2+v;for(var t=1;t<9;t++){var x=9+Math.cos(a)*t,y=9+Math.sin(a)*t+(t*t)/28;R(g,Math.round(x),Math.round(y),1,1,t<4?'#5aa83a':'#3c8a2e');if(t>2&&t<8)R(g,Math.round(x+Math.sin(a)),Math.round(y-Math.cos(a)),1,1,'#2a6a26')}}
 R(g,8,8,3,3,'#7a5a2a');R(g,9,8,1,1,'#a07a3a');SPR[k]=contorno(o.c,'#14301a');return SPR[k]}
function poste(){if(SPR.poste)return SPR.poste;var o=mk(7,15),g=o.g;R(g,2,13,3,2,'#3a3f4a');R(g,3,3,1,11,'#6a7080');R(g,4,3,1,10,'#4a5060');R(g,3,2,3,1,'#6a7080');R(g,5,2,2,2,'#8a8f9a');R(g,5,3,2,1,'#fff4b0');SPR.poste=o.c;return o.c}
function posteLuz(){if(SPR.pl)return SPR.pl;var o=mk(9,17),g=o.g;R(g,4,2,1,15,'#7a5a3a');R(g,5,3,1,13,'#5a4028');R(g,0,3,9,1,'#5a4028');R(g,0,2,1,1,'#e8e8e8');R(g,8,2,1,1,'#e8e8e8');R(g,4,1,1,1,'#e8e8e8');SPR.pl=o.c;return o.c}
function pontoOnibus(){if(SPR.po)return SPR.po;var o=mk(16,10),g=o.g;R(g,0,0,16,5,'#2a5aa8');R(g,1,1,14,3,'#4a8ad0');R(g,1,1,14,1,'#8ac0f0');R(g,1,5,1,4,'#5a6070');R(g,14,5,1,4,'#5a6070');R(g,3,6,10,2,'#8a5a30');R(g,3,6,10,1,'#b07a40');SPR.po=contorno(o.c,'#141420');return SPR.po}
function placaMarco(){if(SPR.pm)return SPR.pm;var o=mk(13,16),g=o.g;R(g,6,9,1,7,'#7a5a3a');R(g,0,0,13,10,'#203078');R(g,1,1,11,8,'#3050b8');
 var st=['......*......','.....***.....','..*********..','...*******...','....**.**....','...*.....*...'];st.forEach(function(row,y){for(var x=0;x<13;x++)if(row[x]=='*')R(g,x,y+2,1,1,'#ffd84a')});SPR.pm=contorno(o.c,'#101020');return SPR.pm}
function setaMissao(cor){var k='seta'+cor;if(SPR[k])return SPR[k];var rows=['.XXXXXXX.','.XxxxxxX.','.XxxxxxX.','XXxxxxxXX','.XxxxxxX.','..XxxxX..','...XxX...','....X....'],o=mk(9,8);
 rows.forEach(function(r,y){for(var x=0;x<9;x++){if(r[x]=='X')R(o.g,x,y,1,1,sh(cor,-.25));else if(r[x]=='x')R(o.g,x,y,1,1,y<3?sh(cor,.35):cor)}});SPR[k]=contorno(o.c,'#101010');return SPR[k]}
function setaLado(){if(SPR.sl)return SPR.sl;var rows=['XX......','XxXX....','XxxxXX..','XxxxxxXX','XxxxxxXX','XxxxXX..','XxXX....','XX......'],o=mk(8,8);rows.forEach(function(r,y){for(var x=0;x<8;x++){if(r[x]=='X')R(o.g,x,y,1,1,'#c8a020');else if(r[x]=='x')R(o.g,x,y,1,1,'#ffe060')}});SPR.sl=contorno(o.c,'#101010');return SPR.sl}
function iconeGiver(tipo,cor,letra){var k='gv'+tipo;if(SPR[k])return SPR[k];var o=mk(13,13),g=o.g;R(g,1,0,11,13,sh(cor,-.35));R(g,0,1,13,11,sh(cor,-.35));R(g,1,1,11,11,cor);R(g,1,1,11,2,sh(cor,.4));R(g,2,10,10,1,sh(cor,-.2));
 var L={E:['XXXX','X...','XXX.','X...','XXXX'],T:['XXXXX','..X..','..X..','..X..','..X..'],C:['.XXX','X...','X...','X...','.XXX'],A:['.XX.','X..X','XXXX','X..X','X..X'],F:['XXXX','X...','XXX.','X...','X...'],'!':['.X.','.X.','.X.','...','.X.'],P:['XXX.','X..X','XXX.','X...','X...']}[letra];
 var lw=L[0].length,ox=Math.floor((13-lw)/2);L.forEach(function(r,y){for(var x=0;x<lw;x++)if(r[x]=='X'){R(g,ox+x+1,y+5,1,1,'#101018');R(g,ox+x,y+4,1,1,'#ffffff')}});
 SPR[k]=contorno(o.c,'#0a0a14');return SPR[k]}
function setaGPS(a){if(!SPR.sgps){var Wd=28,Hd=21,o=mk(Wd,Hd),c=10,hx=15;
 for(var y=0;y<Hd;y++)for(var x=0;x<Wd;x++){var dy=Math.abs(y-c),dentro=x<hx?(dy<=4&&x>=1):(dy<=10-(x-hx)*10/12);if(!dentro)continue;var cor=y<c-1?'#ff6ae0':y>c+2?'#c0309c':'#ff4fd8';R(o.g,x,y,1,1,cor)}
 R(o.g,3,c-3,11,2,'#ffd8f6');R(o.g,hx+1,c-6,2,3,'#ffd8f6');SPR.sgps=quadros(contorno(o.c,'#2a0828'))}
 return SPR.sgps[mod(Math.round(a/(Math.PI*2)*16),16)]}
function bandeira(){if(SPR.bd)return SPR.bd;var o=mk(10,16),g=o.g;R(g,1,0,1,16,'#d8d8d8');for(var y=0;y<6;y++)for(var x=0;x<8;x++)R(g,2+x,y,1,1,((x>>1)+(y>>1))%2?'#101010':'#f8f8f8');SPR.bd=contorno(o.c,'#202020');return SPR.bd}

/* ---------------- PREPARO DO MAPA ---------------- */
function prepara(){tiles={};nTiles=0;cellData={};bIdx={};waterPolys=[];parkPolys=[];
 var raw=M.raw||window.MAPA_PADRAO;
 function bbox(pts){var a=1e9,b=1e9,c=-1e9,d=-1e9;pts.forEach(function(p){if(p[0]<a)a=p[0];if(p[1]<b)b=p[1];if(p[0]>c)c=p[0];if(p[1]>d)d=p[1]});return [a,b,c,d]}
 (raw.water||[]).forEach(function(poly){var rings=Array.isArray(poly[0])?poly:[poly],path=new Path2D(),bb=null;rings.forEach(function(r){var p=MC.unflat(r);if(p.length<3)return;var b=bbox(p);if(!bb)bb=b;else bb=[Math.min(bb[0],b[0]),Math.min(bb[1],b[1]),Math.max(bb[2],b[2]),Math.max(bb[3],b[3])];
  path.moveTo(p[0][0],p[0][1]);for(var i=1;i<p.length;i++)path.lineTo(p[i][0],p[i][1]);path.closePath()});if(bb)waterPolys.push({p:path,b:bb})});
 (raw.parks||[]).forEach(function(f){var p=MC.unflat(f);if(p.length<3)return;var path=new Path2D();path.moveTo(p[0][0],p[0][1]);for(var i=1;i<p.length;i++)path.lineTo(p[i][0],p[i][1]);path.closePath();parkPolys.push({p:path,b:bbox(p)})});
 if(window.PREDIOS_MANAUS&&M.cidade=='Manaus'&&!M.raw){var B=window.PREDIOS_MANAUS.b;
  for(var i=0;i<B.length;i++){var f=B[i],x=f[1],y=f[2],pts=[[x,y]];for(var j=3;j<f.length;j+=2){x+=f[j];y+=f[j+1];pts.push([x,y])}addPredio(pts,f[0],i)}}}
function area(pts){var a=0;for(var i=0,j=pts.length-1;i<pts.length;j=i++)a+=(pts[j][0]+pts[i][0])*(pts[j][1]-pts[i][1]);return Math.abs(a/2)}
function novoPredio(pts,h,id){var b=[1e9,1e9,-1e9,-1e9];pts.forEach(function(p){if(p[0]<b[0])b[0]=p[0];if(p[1]<b[1])b[1]=p[1];if(p[0]>b[2])b[2]=p[0];if(p[1]>b[3])b[3]=p[1]});
 var o={pts:pts,h:h,id:id,b:b,ar:area(pts)};estilo(o);return o}
function addPredio(pts,h,id){var o=novoPredio(pts,h,id),b=o.b;for(var cx=Math.floor(b[0]/CELL);cx<=Math.floor(b[2]/CELL);cx++)for(var cy=Math.floor(b[1]/CELL);cy<=Math.floor(b[3]/CELL);cy++){var k=cx+','+cy;(bIdx[k]=bIdx[k]||[]).push(o)}}
function estilo(o){var r=hash(o.id,7,1),r2=hash(o.id,8,2),a=o.ar,fl=Math.max(1,Math.round(o.h/3));o.fl=fl;o.wh=Math.min(16,2+fl*2);o.wall=Math.floor(r2*10);o.itens=[];
 if(fl>=5){o.roof=r<.5?'laje':r<.8?'dark':'white';o.glass=r2<.6;o.it='ac'}
 else if(a<230){o.roof=r<.3?'clay':r<.45?'clay2':r<.55?'clay3':r<.82?'fibro':r<.93?'tin':'laje';o.gable=o.roof.indexOf('clay')==0;o.it=hash(o.id,9,3)<.55?'tank':(o.roof=='laje'?'tank':'')}
 else if(a<2500){o.roof=r<.45?'laje':r<.7?'fibro':r<.88?'tin':r<.95?'green':'white';o.it='mix'}
 else{o.roof=r<.45?'tin':r<.8?'laje':'dark';o.it='big'}}

/* ---------------- CÉLULAS: casas, árvores, postes, decalques ---------------- */
function segInfo(s){var r=M.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return {ri:s[0],t:r.t,a:a,b:b,L:L,ux:dx/L,uy:dy/L,w:RW[r.t]}}
function distSeg(x,y,s){var t=((x-s.a[0])*s.ux+(y-s.a[1])*s.uy);t=Math.max(0,Math.min(s.L,t));return Math.hypot(x-s.a[0]-s.ux*t,y-s.a[1]-s.uy*t)}
function emAgua(x,y){for(var i=0;i<waterPolys.length;i++){var w=waterPolys[i];if(x>=w.b[0]&&x<=w.b[2]&&y>=w.b[1]&&y<=w.b[3]&&HIT.isPointInPath(w.p,x,y,'evenodd'))return true}return false}
function emParque(x,y){for(var i=0;i<parkPolys.length;i++){var w=parkPolys[i];if(x>=w.b[0]&&x<=w.b[2]&&y>=w.b[1]&&y<=w.b[3]&&HIT.isPointInPath(w.p,x,y))return true}return false}
function cel(cx,cy){var k=cx+','+cy;if(cellData[k])return cellData[k];var X0=cx*CELL,Y0=cy*CELL,X1=X0+CELL,Y1=Y0+CELL;
 var d={b:(bIdx[k]||[]).slice(),props:[],dec:[],par:[]};cellData[k]=d;
 // segmentos locais (3x3) com grade de busca
 var loc=[],vis={},G=50,grid={};for(var ix=cx-1;ix<=cx+1;ix++)for(var iy=cy-1;iy<=cy+1;iy++){var c=M.cells[ix+','+iy];if(!c)continue;c.segs.forEach(function(s){var kk=s[0]*100000+s[1];if(vis[kk])return;vis[kk]=1;var si=segInfo(s);loc.push(si);
  var gx0=Math.floor((Math.min(si.a[0],si.b[0])-14)/G),gx1=Math.floor((Math.max(si.a[0],si.b[0])+14)/G),gy0=Math.floor((Math.min(si.a[1],si.b[1])-14)/G),gy1=Math.floor((Math.max(si.a[1],si.b[1])+14)/G);
  for(var gx=gx0;gx<=gx1;gx++)for(var gy=gy0;gy<=gy1;gy++){var gk=gx+','+gy;(grid[gk]=grid[gk]||[]).push(si)}})}
 function pertoRua(x,y,m,ign){var l=grid[Math.floor(x/G)+','+Math.floor(y/G)];if(!l)return false;for(var i=0;i<l.length;i++){var s=l[i];if(s.ri===ign)continue;if(distSeg(x,y,s)-s.w/2<m)return true}return false}
 var bviz=[];for(var ix2=cx-1;ix2<=cx+1;ix2++)for(var iy2=cy-1;iy2<=cy+1;iy2++){var bl=bIdx[ix2+','+iy2];if(bl)bl.forEach(function(b){if(bviz.indexOf(b)<0)bviz.push(b)})}
 function emPredio(x,y,m){for(var i=0;i<bviz.length;i++){var b=bviz[i].b;if(x>b[0]-m&&x<b[2]+m&&y>b[1]-m&&y<b[3]+m)return true}return false}
 function dentro(x,y){return x>=X0&&x<X1&&y>=Y0&&y<Y1}
 var casas=[];function livre(x,y,r){for(var i=0;i<casas.length;i++){var c=casas[i];if(Math.hypot(c.cx-x,c.cy-y)<(c.r+r)*0.82)return false}return true}
 var minhas=(M.cells[k]||{segs:[]}).segs.map(segInfo);
 minhas.forEach(function(s,si){var nx=-s.uy,ny=s.ux,sid=s.ri*1000+Math.round(s.a[0]*7+s.a[1]*13),t=s.t,ang=Math.atan2(s.uy,s.ux);
  // decalques: faixa de pedestres, bueiros, rachaduras, buracos
  [[s.a,0],[s.b,1]].forEach(function(e){var nd=M.nodes[e[0][0]+','+e[0][1]];if(!nd||nd.nb.length<3)return;if(!(t<=3||nd.w>=10))return;var dd=(nd.w||8)/2+1.8;if(s.L<dd*2+2)return;
   var px=e[1]?s.b[0]-s.ux*dd:s.a[0]+s.ux*dd,py=e[1]?s.b[1]-s.uy*dd:s.a[1]+s.uy*dd;if(dentro(px,py))d.dec.push({k:'z',x:px,y:py,a:ang,w:s.w})});
  for(var q=0;q<Math.floor(s.L/22);q++){var h=hash(sid,q,5),pos=(q+0.5)*22,px2=s.a[0]+s.ux*pos,py2=s.a[1]+s.uy*pos,lat=(hash(sid,q,6)-0.5)*s.w*0.6,X=px2+nx*lat,Y=py2+ny*lat;if(!dentro(X,Y))continue;
   if(h<.18)d.dec.push({k:'m',x:X,y:Y});else if(h<.42)d.dec.push({k:'c',x:X,y:Y,s:sid+q});else if(h<.47&&t>=3)d.dec.push({k:'b',x:X,y:Y,s:sid+q})}
  // mobiliário
  var lados=[1,-1];
  if(t<=3)for(var q2=0;q2*28<s.L;q2++){var lado=(q2%2?1:-1),pos2=q2*28+8;if(pos2>s.L-4)break;var o2=s.w/2+0.7,X2=s.a[0]+s.ux*pos2+nx*o2*lado,Y2=s.a[1]+s.uy*pos2+ny*o2*lado;if(dentro(X2,Y2)&&!pertoRua(X2,Y2,0.3,s.ri))d.props.push({k:'lamp',x:X2,y:Y2})}
  if(t==4)for(var q3=0;q3*34<s.L;q3++){var pos3=q3*34+12;if(pos3>s.L-4)break;var o3=s.w/2+0.6,X3=s.a[0]+s.ux*pos3+nx*o3,Y3=s.a[1]+s.uy*pos3+ny*o3;if(dentro(X3,Y3)&&!pertoRua(X3,Y3,0.3,s.ri)&&hash(sid,q3,7)<.7)d.props.push({k:'pole',x:X3,y:Y3})}
  if(t<=2&&s.L>50&&hash(sid,1,8)<.3){var lado4=hash(sid,2,8)<.5?1:-1,o4=s.w/2+1.4,X4=s.a[0]+s.ux*s.L/2+nx*o4*lado4,Y4=s.a[1]+s.uy*s.L/2+ny*o4*lado4;if(dentro(X4,Y4)&&!pertoRua(X4,Y4,1,s.ri))d.props.push({k:'bus',x:X4,y:Y4,a:ang})}
  if(t>=3)lados.forEach(function(lado){for(var q4=0;q4*15<s.L;q4++){var pos4=q4*15+7;if(pos4>s.L-5)break;var hh=hash(sid*3+lado,q4,9);if(hh>.4)continue;var o5=s.w/2+SW[t]+0.9,X5=s.a[0]+s.ux*pos4+nx*o5*lado,Y5=s.a[1]+s.uy*pos4+ny*o5*lado;
   if(!dentro(X5,Y5)||pertoRua(X5,Y5,1.5,s.ri)||emPredio(X5,Y5,0.5))continue;d.props.push(hh<.12?{k:'palm',x:X5,y:Y5,v:Math.floor(hh*100)%5}:{k:'tree',x:X5,y:Y5,r:7+Math.floor(hash(sid,q4,10)*4),v:q4%2,j:0})}});
  // carros estacionados (ruas residenciais)
  if(t>=3)lados.forEach(function(lado){for(var q5=1;q5*9<s.L-10;q5++){if(hash(sid*5+lado,q5,11)>.11)continue;var pos5=q5*9,o6=s.w/2-1.15,X6=s.a[0]+s.ux*pos5+nx*o6*lado,Y6=s.a[1]+s.uy*pos5+ny*o6*lado;if(!dentro(X6,Y6)||pertoRua(X6,Y6,0.2,s.ri))continue;
   var ms=['sedan','hatch','pickup','sedan','hatch'],cs=['#e11d48','#2563eb','#16a34a','#f59e0b','#ffffff','#111827','#7c3aed','#a3a3a3','#c0c0c0'];d.par.push({x:X6,y:Y6,a:ang+(lado<0?Math.PI:0),m:ms[Math.floor(hash(sid,q5,12)*5)],c:cs[Math.floor(hash(sid,q5,13)*9)]})}});
  // casinhas procedurais
  if(t>=2&&t<=4)lados.forEach(function(lado){var com=t<=2,pos6=4+hash(sid,lado,14)*4;while(pos6<s.L-4){var w=com?12+hash(sid,pos6|0,15)*6:8+hash(sid,pos6|0,15)*4,dep=com?12+hash(sid,pos6|0,16)*5:8+hash(sid,pos6|0,16)*4,cpos=pos6+w/2;if(cpos>s.L-3)break;
   var off=s.w/2+SW[t]+1.2+dep/2,X7=s.a[0]+s.ux*cpos+nx*off*lado,Y7=s.a[1]+s.uy*cpos+ny*off*lado,rr=Math.hypot(w,dep)/2;pos6+=w+(hash(sid,pos6|0,17)<.15?6:0.4);
   if(!dentro(X7,Y7))continue;if(hash(sid,pos6|0,18)<.08)continue;if(pertoRua(X7,Y7,rr*0.92,s.ri)||emPredio(X7,Y7,rr*0.6)||!livre(X7,Y7,rr)||emAgua(X7,Y7)||emParque(X7,Y7))continue;
   var ux=s.ux,uy=s.uy,hw=w/2,hd=dep/2,pts=[[X7-ux*hw-nx*hd,Y7-uy*hw-ny*hd],[X7+ux*hw-nx*hd,Y7+uy*hw-ny*hd],[X7+ux*hw+nx*hd,Y7+uy*hw+ny*hd],[X7-ux*hw+nx*hd,Y7-uy*hw+ny*hd]];
   var fl=com?(hash(sid,pos6|0,19)<.5?2:3):(hash(sid,pos6|0,19)<.65?1:2),b=novoPredio(pts,fl*3,9000000+Math.floor(hash(X7|0,Y7|0,20)*9e8));b.cx=X7;b.cy=Y7;b.r=rr;casas.push(b);d.b.push(b);
   var offB=off;for(var row=1;row<3&&!com;row++){if(hash(sid,(pos6|0)+row*31,21)>(row==1?.75:.45))break;var dep2=7+hash(sid,(pos6|0)+row,22)*4,w2=w*(0.7+hash(sid,(pos6|0)+row,23)*0.3);offB+=dep/2+2+dep2/2;dep=dep2;
    var X9=s.a[0]+s.ux*cpos+nx*offB*lado,Y9=s.a[1]+s.uy*cpos+ny*offB*lado,r9=Math.hypot(w2,dep2)/2;if(!dentro(X9,Y9)||pertoRua(X9,Y9,r9*0.92,s.ri)||emPredio(X9,Y9,r9*0.6)||!livre(X9,Y9,r9)||emAgua(X9,Y9)||emParque(X9,Y9))break;
    var h2=w2/2,d2=dep2/2,pt2=[[X9-ux*h2-nx*d2,Y9-uy*h2-ny*d2],[X9+ux*h2-nx*d2,Y9+uy*h2-ny*d2],[X9+ux*h2+nx*d2,Y9+uy*h2+ny*d2],[X9-ux*h2+nx*d2,Y9-uy*h2+ny*d2]];
    var b2=novoPredio(pt2,(hash(sid,row,24)<.7?1:2)*3,9000000+Math.floor(hash(X9|0,Y9|0,25)*9e8));b2.cx=X9;b2.cy=Y9;b2.r=r9;casas.push(b2);d.b.push(b2)}}});
 });
 // parques: árvores
 parkPolys.forEach(function(pp){var b=pp.b;if(b[2]<X0||b[0]>X1||b[3]<Y0||b[1]>Y1)return;for(var x=Math.max(X0,Math.floor(b[0]/7)*7);x<Math.min(X1,b[2]);x+=7)for(var y=Math.max(Y0,Math.floor(b[1]/7)*7);y<Math.min(Y1,b[3]);y+=7){
  var h=hash(x,y,30);if(h>.5)continue;var X=x+hash(x,y,31)*6,Y=y+hash(x,y,32)*6;if(!HIT.isPointInPath(pp.p,X,Y)||pertoRua(X,Y,2.5)||emAgua(X,Y))continue;d.props.push({k:'tree',x:X,y:Y,r:8+Math.floor(hash(x,y,33)*5),v:Math.floor(h*10)%2,j:0})}});
 // floresta amazônica longe das ruas
 var GM=8,N=CELL/GM,mk2=mk(N+2,N+2),mg=mk2.g;mg.setTransform(1/GM,0,0,1/GM,-X0/GM+1,-Y0/GM+1);mg.strokeStyle='#000';mg.lineCap='round';mg.lineWidth=110;mg.beginPath();loc.forEach(function(s){mg.moveTo(s.a[0],s.a[1]);mg.lineTo(s.b[0],s.b[1])});mg.stroke();
 mg.fillStyle='#000';waterPolys.forEach(function(w){if(w.b[2]<X0||w.b[0]>X1||w.b[3]<Y0||w.b[1]>Y1)return;mg.fill(w.p,'evenodd')});parkPolys.forEach(function(w){if(w.b[2]<X0||w.b[0]>X1||w.b[3]<Y0||w.b[1]>Y1)return;mg.fill(w.p)});
 bviz.forEach(function(b){mg.fillRect(b.b[0]-4,b.b[1]-4,b.b[2]-b.b[0]+8,b.b[3]-b.b[1]+8)});
 var id=mg.getImageData(1,1,N,N).data;for(var gy=0;gy<N;gy++)for(var gx=0;gx<N;gx++){if(id[(gy*N+gx)*4+3]>40)continue;var X8=X0+gx*GM+hash(gx+cx*99,gy+cy*99,40)*GM,Y8=Y0+gy*GM+hash(gx+cx*99,gy+cy*99,41)*GM;
  d.props.push({k:'tree',x:X8,y:Y8,r:10+Math.floor(hash(gx,gy,42+cx)*5),v:Math.floor(hash(gx,gy,43+cy)*4),j:1})}
 d.props.sort(function(a,b){return a.y-b.y});return d}

/* ---------------- TILE (cache 160 m x 160 m em pixels) ---------------- */
function tile(i,j,agora){var k=i+','+j,t=tiles[k];if(t){t.u=frameN;return t.c}if(!agora)return null;var t0=performance.now();var c=fazTile(i,j);tiles[k]={c:c,u:frameN};nTiles++;
 if(nTiles>MAXT){var ks=Object.keys(tiles).sort(function(a,b){return tiles[a].u-tiles[b].u});for(var q=0;q<ks.length&&nTiles>MAXT;q++){if(tiles[ks[q]].u>=frameN-1)continue;delete tiles[ks[q]];nTiles--}}
 MCSNES.ultMs=performance.now()-t0;return c}
function fazTile(i,j){var X0=i*TS,Y0=j*TS,X1=X0+TS,Y1=Y0+TS,g=wg,MG=30;genStamp++;
 function px(x){return (x-X0)*P}function py(y){return (y-Y0)*P}
 g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,TPX,TPX);g.fillStyle=PAT.grass;g.fillRect(0,0,TPX,TPX);
 var W=[P,0,0,P,-X0*P,-Y0*P];
 // parques
 parkPolys.forEach(function(pp){var b=pp.b;if(b[2]<X0||b[0]>X1||b[3]<Y0||b[1]>Y1)return;g.save();g.setTransform(W[0],0,0,W[3],W[4],W[5]);g.clip(pp.p);g.setTransform(1,0,0,1,0,0);g.fillStyle=PAT.park;g.fillRect(0,0,TPX,TPX);g.restore();
  g.save();g.setTransform(W[0],0,0,W[3],W[4],W[5]);g.strokeStyle='#2a6a30';g.lineWidth=0.7;g.stroke(pp.p);g.restore()});
 // água: margem + recorte (a água animada fica por baixo)
 var ws=waterPolys.filter(function(w){var b=w.b;return !(b[2]<X0-5||b[0]>X1+5||b[3]<Y0-5||b[1]>Y1+5)});
 if(ws.length){g.save();g.setTransform(W[0],0,0,W[3],W[4],W[5]);g.lineJoin='round';g.strokeStyle='#8a7a4a';g.lineWidth=5.2;ws.forEach(function(w){g.stroke(w.p)});g.strokeStyle='#d8c888';g.lineWidth=3.6;ws.forEach(function(w){g.stroke(w.p)});
  g.globalCompositeOperation='destination-out';ws.forEach(function(w){g.fill(w.p,'evenodd')});g.globalCompositeOperation='source-over';
  ws.forEach(function(w){g.save();g.clip(w.p,'evenodd');g.strokeStyle='rgba(200,236,255,.75)';g.lineWidth=1.6;g.stroke(w.p);g.restore()});g.restore()}
 // ruas
 var cells=[];for(var cx=Math.floor((X0-MG)/CELL);cx<=Math.floor((X1+MG)/CELL);cx++)for(var cy=Math.floor((Y0-MG)/CELL);cy<=Math.floor((Y1+MG)/CELL);cy++)cells.push([cx,cy]);
 var byT={},vis={};cells.forEach(function(cc){var c=M.cells[cc[0]+','+cc[1]];if(!c)return;c.segs.forEach(function(s){var kk=s[0]*100000+s[1];if(vis[kk])return;vis[kk]=1;var r=M.roads[s[0]],a=r.p[s[1]],b=r.p[s[1]+1];
  if(Math.max(a[0],b[0])<X0-MG||Math.min(a[0],b[0])>X1+MG||Math.max(a[1],b[1])<Y0-MG||Math.min(a[1],b[1])>Y1+MG)return;var p=byT[r.t]||(byT[r.t]=new Path2D());p.moveTo(px(a[0]),py(a[1]));p.lineTo(px(b[0]),py(b[1]))})});
 var dados=cells.map(function(cc){return cel(cc[0],cc[1])});
 var bs=[];dados.forEach(function(d){d.b.forEach(function(b){if(b._s===genStamp)return;b._s=genStamp;if(b.b[2]<X0-8||b.b[0]>X1+8||b.b[3]<Y0-8||b.b[1]>Y1+8)return;bs.push(b)})});
 bs.sort(function(a,b){return a.b[3]-b.b[3]||a.id-b.id});g.lineJoin='round';
 bs.forEach(function(b){var pa=caminho(b,X0,Y0),casa=b.id>=9000000,lw=(casa?(b.fl>1?2.4:1.8):4.5)*P*2;b._p=pa;g.strokeStyle='#a49e90';g.lineWidth=lw+2;g.stroke(pa)});
 bs.forEach(function(b){var casa=b.id>=9000000,lw=(casa?(b.fl>1?2.4:1.8):4.5)*P*2,pt=casa&&hash(b.id,3,4)<.3?PAT.terra:PAT.calc;g.strokeStyle=pt;g.lineWidth=lw;g.stroke(b._p);g.fillStyle=pt;g.fill(b._p)});
 var ord=[4,5,3,2,1,0].filter(function(t){return byT[t]});g.lineCap='round';g.lineJoin='round';
 ord.forEach(function(t){g.strokeStyle='#8c8678';g.lineWidth=(RW[t]+SW[t]*2)*P+2;g.stroke(byT[t])});
 ord.forEach(function(t){g.strokeStyle=PAT.side;g.lineWidth=(RW[t]+SW[t]*2)*P;g.stroke(byT[t])});
 ord.forEach(function(t){g.strokeStyle='#3e3e48';g.lineWidth=RW[t]*P+2;g.stroke(byT[t])});
 ord.forEach(function(t){g.strokeStyle=PAT.asph;g.lineWidth=RW[t]*P;g.stroke(byT[t])});
 ord.forEach(function(t){if(t<=1){g.strokeStyle='#e8e8e0';g.lineWidth=RW[t]*P-5;g.stroke(byT[t]);g.strokeStyle=PAT.asph;g.lineWidth=RW[t]*P-7;g.stroke(byT[t])}});
 // decalques e itens das células
 function noTile(x,y,m){return x>X0-m&&x<X1+m&&y>Y0-m&&y<Y1+m}
 dados.forEach(function(d){d.dec.forEach(function(e){if(!noTile(e.x,e.y,8))return;var X=Math.round(px(e.x)),Y=Math.round(py(e.y));
  if(e.k=='z'){g.save();g.translate(X,Y);g.rotate(e.a);var w=e.w*P;g.fillStyle='#ecece4';for(var q=-w/2+2;q<w/2-2;q+=5)g.fillRect(-4,Math.round(q),8,3);g.restore()}
  else if(e.k=='m'){R(g,X-2,Y-2,4,4,'#2e2e36');R(g,X-2,Y-2,4,1,'#6a6a74');R(g,X-1,Y,2,1,'#55555e')}
  else if(e.k=='c'){g.fillStyle='#34343c';var cx2=X,cy2=Y;for(var q2=0;q2<5;q2++){g.fillRect(cx2,cy2,1,1);cx2+=hash(e.s,q2,1)<.5?1:0;cy2+=hash(e.s,q2,2)<.5?1:-1;cx2+=hash(e.s,q2,3)<.3?-1:1}}
  else if(e.k=='b'){pixEllipse(g,X,Y,3,2,'#6a6a72');pixEllipse(g,X,Y,2,1.4,'#26262c')}})});
 // marcações de faixa (por cima dos decalques não, então antes? desenha aqui por simplicidade)
 ord.forEach(function(t){if(t<=1){g.setLineDash([]);g.strokeStyle='#e8b818';g.lineWidth=3;g.stroke(byT[t]);g.strokeStyle='#3e3e48';g.lineWidth=1;g.stroke(byT[t])}
  else if(t==2){g.setLineDash([8,7]);g.strokeStyle='#e8b818';g.lineWidth=2;g.stroke(byT[t])}else{g.setLineDash(t==4?[3,10]:[5,8]);g.strokeStyle=t==4?'#c8c8c0':'#e4e4dc';g.lineWidth=1;g.stroke(byT[t])}});g.setLineDash([]);
 // carros estacionados
 dados.forEach(function(d){d.par.forEach(function(p){if(!noTile(p.x,p.y,8))return;var q=carroQ(p.m,p.c,p.a),S=q.width;g.drawImage(q,Math.round(px(p.x)-(S-2)/2),Math.round(py(p.y)-(S-3)/2))})});
 // prédios e casas
 bs.forEach(function(b){predio(g,b,X0,Y0)});
 // árvores, postes, pontos de ônibus
 var ps=[];dados.forEach(function(d){d.props.forEach(function(p){if(noTile(p.x,p.y,10))ps.push(p)})});ps.sort(function(a,b){return a.y-b.y||a.x-b.x});
 ps.forEach(function(p){var X=Math.round(px(p.x)),Y=Math.round(py(p.y));
  if(p.k=='tree'){var r=p.r,spr=arvore(r,p.j?'j':'s',p.v);if(p.j){pixEllipse(g,X+3,Y+3,r*0.95,r*0.7,'rgba(0,20,0,.3)');g.drawImage(spr,X-r-1,Y-r-1)}else{pixEllipse(g,X+r*0.5,Y+1,r*0.9,r*0.5,'rgba(0,20,0,.3)');R(g,X-1,Y-4,2,5,'#5a3a20');R(g,X,Y-4,1,5,'#7a5030');g.drawImage(spr,X-r-1,Y-r*1.5-4)}}
  else if(p.k=='palm'){pixEllipse(g,X+5,Y+1,6,3,'rgba(0,20,0,.28)');R(g,X-1,Y-10,2,11,'#8a6a3a');R(g,X,Y-10,1,11,'#a88a50');g.drawImage(palmeira(p.v),X-9,Y-19)}
  else if(p.k=='lamp'){g.fillStyle='rgba(0,0,0,.25)';for(var q=0;q<7;q++)g.fillRect(X+q,Y+Math.floor(q/2),1,1);g.drawImage(poste(),X-3,Y-14)}
  else if(p.k=='pole'){g.fillStyle='rgba(0,0,0,.22)';for(var q3=0;q3<9;q3++)g.fillRect(X+q3,Y+Math.floor(q3/2),1,1);g.drawImage(posteLuz(),X-4,Y-16)}
  else if(p.k=='bus'){R(g,X-6,Y+2,16,6,'rgba(0,0,0,.25)');g.drawImage(pontoOnibus(),X-8,Y-6);R(g,X+9,Y-9,1,10,'#5a6070');R(g,X+7,Y-12,5,4,'#2a5aa8');R(g,X+8,Y-11,3,2,'#f8f8f8')}});
 var c=document.createElement('canvas');c.width=TPX;c.height=TPX;c.getContext('2d').drawImage(wcv,0,0);return c}
function caminho(b,X0,Y0){var pts=b.pts,path=new Path2D();for(var i=0;i<pts.length;i++){var x=Math.round((pts[i][0]-X0)*P),y=Math.round((pts[i][1]-Y0)*P);if(i)path.lineTo(x,y);else path.moveTo(x,y)}path.closePath();return path}
function predio(g,b,X0,Y0){var pts=b.pts,path=b._p||caminho(b,X0,Y0),wh=b.wh;b._p=null;
 var bx0=(b.b[0]-X0)*P,by0=(b.b[1]-Y0)*P,bx1=(b.b[2]-X0)*P,by1=(b.b[3]-Y0)*P;
 // sombra
 g.save();g.translate(Math.round(wh*0.45)+2,2);g.fillStyle='rgba(8,24,8,.33)';g.fill(path);g.restore();
 // paredes (faixa sul em 3/4)
 g.fillStyle='#3a2e36';g.fill(path);g.fillStyle=b.glass?PAT.glass:PAT.walls[b.wall];for(var k=1;k<=wh;k++){g.save();g.translate(0,-k);g.fill(path);g.restore()}
 // telhado
 g.save();g.translate(0,-wh);g.fillStyle=PAT.roof[b.roof];g.fill(path);g.save();g.clip(path);
 var w=bx1-bx0,h=by1-by0,cx=(bx0+bx1)/2,cy=(by0+by1)/2;
 if(b.gable){var best=0,ang=0;for(var i2=0;i2<pts.length;i2++){var p1=pts[i2],p2=pts[(i2+1)%pts.length],L=Math.hypot(p2[0]-p1[0],p2[1]-p1[1]);if(L>best){best=L;ang=Math.atan2(p2[1]-p1[1],p2[0]-p1[0])}}
  g.save();g.translate(cx,cy);g.rotate(ang);if(Math.sin(ang)<0)g.rotate(Math.PI);g.fillStyle='rgba(40,0,0,.2)';g.fillRect(-200,0,400,200);g.fillStyle='rgba(255,220,180,.55)';g.fillRect(-200,-1,400,1);g.restore()}
 g.lineWidth=2;g.save();g.translate(1,1);g.strokeStyle='rgba(255,255,255,.32)';g.stroke(path);g.restore();g.save();g.translate(-1,-1);g.strokeStyle='rgba(0,0,0,.28)';g.stroke(path);g.restore();
 if(b.roof=='laje'||b.roof=='dark'||b.roof=='white'){g.lineWidth=3;g.strokeStyle='rgba(0,0,0,.14)';g.stroke(path)}
 // itens no telhado
 var n=b.it=='tank'?1:b.it=='mix'?Math.min(5,1+Math.floor(b.ar/250)):b.it=='big'?Math.min(14,2+Math.floor(b.ar/600)):b.it=='ac'?Math.min(6,2+Math.floor(b.ar/300)):0;
 for(var q=0;q<n;q++){var tipo=b.it=='tank'?'tank':b.it=='ac'?(q==0?'tank':q%3==1?'dish':'ac'):b.it=='big'?(q%4==0?'sky':q%4==3?'solar':'ac'):['tank','ac','dish','ac','solar'][q%5];
  for(var tr=0;tr<4;tr++){var X=Math.round(bx0+3+hash(b.id,q*7+tr,50)*(w-6)),Y=Math.round(by0+3+hash(b.id,q*7+tr,51)*(h-6));
   if(!g.isPointInPath(path,X-3,Y-3)||!g.isPointInPath(path,X+3,Y+3)||!g.isPointInPath(path,X+3,Y-3)||!g.isPointInPath(path,X-3,Y+3))continue;
   if(tipo=='tank'){pixEllipse(g,X+2,Y+2,3,3,'rgba(0,0,0,.3)');pixEllipse(g,X,Y,3,3,'#2a62c8');R(g,X-2,Y-2,2,1,'#8ab8f0');pixEllipse(g,X,Y,1.5,1.5,'#1c4a98');R(g,X,Y-1,1,1,'#5a90e0')}
   else if(tipo=='ac'){R(g,X-1,Y,6,4,'rgba(0,0,0,.3)');R(g,X-2,Y-2,5,4,'#6a6a72');R(g,X-2,Y-2,5,3,'#dcdce0');R(g,X-1,Y-1,2,2,'#4a4a52');R(g,X+1,Y-2,1,1,'#ffffff')}
   else if(tipo=='dish'){R(g,X,Y+1,4,2,'rgba(0,0,0,.3)');pixEllipse(g,X,Y,2,2,'#f0f0f0');R(g,X,Y,1,1,'#8a8a90');R(g,X-1,Y-2,1,1,'#ffffff')}
   else if(tipo=='solar'){R(g,X-3,Y-2,8,5,'#1a2050');R(g,X-3,Y-2,8,5,'#24306a');for(var sx=X-3;sx<X+5;sx+=2)R(g,sx,Y-2,1,5,'#3a4a90');R(g,X-3,Y,8,1,'#3a4a90');R(g,X-3,Y-2,8,1,'#6a7ac0')}
   else if(tipo=='sky'){R(g,X-3,Y-2,6,4,'#5a7a98');R(g,X-2,Y-1,4,2,'#9ac8ec');R(g,X-2,Y-1,2,1,'#e0f0ff')}
   break}}
 g.restore();g.lineWidth=1;g.strokeStyle='rgba(30,20,40,.55)';g.stroke(path);g.restore()}

/* ---------------- QUADRO ---------------- */
var LAB=[];
function abrev(n){return n.replace(/^Avenida /,'Av. ').replace(/^Rua /,'R. ').replace(/^Travessa /,'Tv. ').replace(/^Estrada /,'Estr. ').replace(/^Alameda /,'Al. ').replace(/^Beco /,'Bc. ').replace(/^Rodovia /,'Rod. ').replace(/\bCoronel\b/g,'Cel.').replace(/\bDoutor\b/g,'Dr.').replace(/\bProfessora?\b/g,'Prof.').replace(/\bPresidente\b/g,'Pres.').replace(/\bGeneral\b/g,'Gen.').replace(/\bSenador\b/g,'Sen.').replace(/\bGovernador\b/g,'Gov.').replace(/\bDeputado\b/g,'Dep.').replace(/\bNossa Senhora\b/g,'N. Sra.').replace(/\bSanta\b/g,'Sta.').replace(/\bSanto\b/g,'Sto.')}
function texto(t,x,y,cor,fundo){var w=t.length*8;x=Math.round(x-w/2);y=Math.round(y);if(fundo){R(bg,x-3,y-3,w+6,14,'#0a0a20');R(bg,x-2,y-2,w+4,12,fundo);R(bg,x-2,y-2,w+4,1,sh(fundo,.35))}
 bg.fillStyle='#000';bg.fillText(t,x+1,y+1);bg.fillStyle=cor;bg.fillText(t,x,y);return [x-3,y-3,w+6,14]}
function sobrepoe(r){for(var i=0;i<LAB.length;i++){var o=LAB[i];if(r[0]<o[0]+o[2]+4&&r[0]+r[2]+4>o[0]&&r[1]<o[1]+o[3]+3&&r[1]+r[3]+3>o[1])return true}return false}
function dirDe(a){var c=Math.cos(a),s=Math.sin(a);return Math.abs(c)>Math.abs(s)?(c>0?'r':'l'):(s>0?'d':'u')}
function frame(dt){frameN++;T+=dt;
 var pw=cv.width,ph=cv.height,Ft=EU.carro?Math.max(1,Math.round(ph/340)):Math.max(1,Math.round(ph/250));if(EU.carro&&Ft>=Math.max(1,Math.round(ph/250))&&Ft>1)Ft=Math.max(1,Math.round(ph/250))-1;
 F+=(Ft-F)*Math.min(1,dt*3);if(Math.abs(Ft-F)<0.03)F=Ft;var bw=Math.ceil(pw/F),bh=Math.ceil(ph/F);if(buf.width<bw||buf.height<bh){buf.width=Math.max(bw,buf.width);buf.height=Math.max(bh,buf.height);bg.imageSmoothingEnabled=false}
 bg.setTransform(1,0,0,1,0,0);bg.font='8px PS2P';bg.textBaseline='top';
 // câmera (com antecipação ao dirigir)
 var c=EU.carro,lx=0,ly=0;if(c){var la=Math.max(-25,Math.min(25,c.v*0.9));lx=Math.cos(c.a)*la;ly=Math.sin(c.a)*la}
 var tx=EU.x+lx,ty=EU.y+ly;if(Math.abs(tx-camX)>200||Math.abs(ty-camY)>200){camX=tx;camY=ty}camX+=(tx-camX)*Math.min(1,dt*3);camY+=(ty-camY)*Math.min(1,dt*3);
 var ox=Math.round(camX*P-bw/2),oy=Math.round(camY*P-bh/2);function sx(x){return Math.round(x*P-ox)}function sy(y){return Math.round(y*P-oy)}
 // água animada
 var wf=Math.floor(T*3.2)%3;bg.save();bg.translate(-mod(ox,64),-mod(oy,64));bg.fillStyle=WAT[wf];bg.fillRect(0,0,bw+64,bh+64);bg.restore();
 // tiles
 var i0=Math.floor(ox/TPX),i1=Math.floor((ox+bw)/TPX),j0=Math.floor(oy/TPX),j1=Math.floor((oy+bh)/TPX),gerou=0;
 for(var i=i0;i<=i1;i++)for(var j=j0;j<=j1;j++){var t=tile(i,j,true);gerou++;bg.drawImage(t,i*TPX-ox,j*TPX-oy)}
 // pré-carrega vizinhos (1 por quadro)
 var pre=null;for(var i2=i0-1;i2<=i1+1&&!pre;i2++)for(var j2=j0-1;j2<=j1+1&&!pre;j2++){if(!tiles[i2+','+j2])pre=[i2,j2]}
 if(c&&!pre){var fx=Math.cos(c.a)*c.v*3,fy=Math.sin(c.a)*c.v*3,ai=Math.floor((camX+fx)*P/TPX),aj=Math.floor((camY+fy)*P/TPX);for(var i3=ai-1;i3<=ai+1&&!pre;i3++)for(var j3=aj-1;j3<=aj+1&&!pre;j3++)if(!tiles[i3+','+j3])pre=[i3,j3]}
 if(pre)tile(pre[0],pre[1],true);
 var x0=ox/P-12,x1=(ox+bw)/P+12,y0=oy/P-12,y1=(oy+bh)/P+12;function vis(x,y){return x>x0&&x<x1&&y>y0&&y<y1}
 // marcas de pneu
 for(var k=skids.length-1;k>=0;k--){var s=skids[k];s.l-=dt;if(s.l<=0){skids.splice(k,1);continue}if(!vis(s.x,s.y))continue;R(bg,sx(s.x),sy(s.y),1,1,s.l>4?'rgba(25,25,30,.55)':'rgba(25,25,30,.3)')}
 var mi=MC.missao,MIS=MC.MIS;
 // rota do GPS (linha brilhante + pontinhos andando)
 var rr=MC.rotaRestante&&MC.rotaRestante();if(rr){bg.save();bg.lineJoin='round';bg.lineCap='round';bg.beginPath();bg.moveTo(sx(rr[0][0]),sy(rr[0][1]));for(var q=1;q<rr.length;q++)bg.lineTo(sx(rr[q][0]),sy(rr[q][1]));
  bg.strokeStyle='rgba(20,0,30,.45)';bg.lineWidth=11;bg.stroke();bg.strokeStyle='rgba(255,70,210,.55)';bg.lineWidth=8;bg.stroke();bg.strokeStyle='rgba(255,170,240,.5)';bg.lineWidth=3;bg.stroke();bg.restore();
  var passo=4,off=(T*9)%passo,acc=0,nd=0;for(var q2=0;q2<rr.length-1&&nd<500;q2++){var A=rr[q2],B=rr[q2+1],Ls=Math.hypot(B[0]-A[0],B[1]-A[1]);if(Ls<0.01)continue;
   var u=Math.ceil((acc-off)/passo)*passo+off-acc;for(;u<=Ls;u+=passo){var wx=A[0]+(B[0]-A[0])*u/Ls,wy=A[1]+(B[1]-A[1])*u/Ls;if(!vis(wx,wy))continue;nd++;var X=sx(wx),Y=sy(wy);R(bg,X-2,Y-2,4,4,'#5a0a4a');R(bg,X-1,Y-1,2,2,'#ffffff')}acc+=Ls}}
 // delegacias
 (M.policia||[]).forEach(function(p){if(!vis(p[1],p[2]))return;var X=sx(p[1]),Y=sy(p[2]);pixEllipse(bg,X,Y+2,7,2,'rgba(0,0,0,.35)');bg.drawImage(iconeGiver('pol','#2a4ab8','P'),X-6,Y-14);if(Math.hypot(p[1]-EU.x,p[2]-EU.y)<90)texto((p[0].length>20?p[0].slice(0,19)+'.':p[0]),X,Y-28,'#ffffff','#1e3a8a')});
 // anel da missão (no chão)
 if(mi&&vis(mi.x,mi.y)){var R0=Math.round((MIS&&MIS.tipo=='corrida'?18:15)*P*0.55),pisca=Math.floor(T*4)%2,cor=pisca?'#ffe040':(mi.cor||'#ff8020');for(var q=0;q<48;q++){var an=q/48*6.283+T*0.8;R(bg,sx(mi.x)+Math.round(Math.cos(an)*R0)-1,sy(mi.y)+Math.round(Math.sin(an)*R0*0.75)-1,2,2,q%2?cor:'#201810')}}
 if(MIS&&MIS.cps)MIS.cps.forEach(function(p,q){if(q<MIS.cp||!vis(p[0],p[1]))return;var X=sx(p[0]),Y=sy(p[1]);bg.globalAlpha=q==MIS.cp?1:0.6;bg.drawImage(bandeira(),X-1,Y-16);bg.globalAlpha=1});
 // sprites ordenados por y
 var L=[];
 MC.carros.forEach(function(o){if(vis(o.x,o.y))L.push({y:o.y,f:function(){desCarro(o,MC.modelo(o))}})});
 MC.peds.forEach(function(p){if(vis(p.x,p.y))L.push({y:p.y,f:function(){desPed(p)}})});
 var outros=MC.outros;Object.keys(outros).forEach(function(id){var o=outros[id];if(!vis(o.x,o.y))return;L.push({y:o.y,f:function(){
  if(o.carro)desCarro({x:o.x,y:o.y,a:o.a,cor:o.cc||'#fff'},o.cm||['sedan','hatch','pickup'][Math.floor(hash(id.length,id.charCodeAt(id.length-1),3)*3)]);
  else{var v={pele:'#c89060',cab:'#2a1a12',cam:['#22d3ee','#f472b6','#a3e635','#fb923c','#c084fc'][Math.floor(hash(id.charCodeAt(0),id.length,5)*5)],cal:'#303038'},pa=andaPrev[id],mov=pa&&pa.a!==o.anda;andaPrev[id]={a:o.anda};
   var fr=mov?[1,0,2,0][Math.floor(T*6)%4]:0,spr=pessoaSpr(v,dirDe(o.a||0),fr);pixEllipse(bg,sx(o.x),sy(o.y),4,1.5,'rgba(0,0,0,.35)');bg.drawImage(spr,sx(o.x)-6,sy(o.y)-15)}
  LABN.push([o.nome||'AMIGO',sx(o.x),sy(o.y)-(o.carro?26:26)])}})});
 MC.givers.forEach(function(gv){if(!gv||!vis(gv.x,gv.y)||MIS)return;L.push({y:gv.y,f:function(){var T2=MC.TIPOS[gv.tipo],b=Math.round(Math.abs(Math.sin(T*3+gv.x))*4),X=sx(gv.x),Y=sy(gv.y);pixEllipse(bg,X,Y,6,2,'rgba(0,0,0,.35)');
  if(Math.floor(T*3)%2){for(var q=0;q<16;q++){var an=q/16*6.283;R(bg,X+Math.round(Math.cos(an)*9),Y+Math.round(Math.sin(an)*4),1,1,T2.cor)}}bg.drawImage(iconeGiver(gv.tipo,T2.cor,T2.letra),X-6,Y-18-b)}})});
 M.marcos.forEach(function(m){if(!vis(m[1],m[2]))return;L.push({y:m[2],f:function(){var X=sx(m[1]),Y=sy(m[2]);R(bg,X-2,Y,8,2,'rgba(0,0,0,.3)');bg.drawImage(placaMarco(),X-7,Y-17);var dm=Math.hypot(m[1]-EU.x,m[2]-EU.y);if(dm<70)LABM.push([m[0],X,Y-30,dm])}})});
 if(!c)L.push({y:EU.y,f:function(){var mov=EU.anda!==lastAnda;lastAnda=EU.anda;if(mov)andaT=T;var fr=(T-andaT<0.12)?[1,0,2,0][Math.floor(EU.anda*2.2)%4]:0,spr=pessoaSpr({pele:'#c98a5a',cab:'#3a2418',cam:EU.cor,cal:'#2f4f9f'},dirDe(EU.a),fr);
  pixEllipse(bg,sx(EU.x),sy(EU.y),4,1.5,'rgba(0,0,0,.4)');bg.drawImage(spr,sx(EU.x)-6,sy(EU.y)-15);var b=Math.floor(T*2)%2;R(bg,sx(EU.x)-1,sy(EU.y)-20-b,3,2,'#ffe040');R(bg,sx(EU.x),sy(EU.y)-18-b,1,1,'#ffe040')}});
 var LABN=[],LABM=[];LABP=[];L.sort(function(a,b){return a.y-b.y});L.forEach(function(e){e.f()});
 // partículas (fumaça/poeira)
 particulas(dt,c);for(var k2=parts.length-1;k2>=0;k2--){var pt=parts[k2];pt.l-=dt;if(pt.l<=0){parts.splice(k2,1);continue}pt.x+=pt.vx*dt;pt.y+=pt.vy*dt;var f=1-pt.l/pt.m,sz=Math.round(pt.s+f*3);
  bg.globalAlpha=f<0.5?0.85:f<0.8?0.55:0.3;R(bg,sx(pt.x)-(sz>>1),sy(pt.y)-(sz>>1),sz,sz,pt.c);R(bg,sx(pt.x)-(sz>>1),sy(pt.y)-(sz>>1),sz,1,'#ffffff');bg.globalAlpha=1}
 // seta pulando sobre o alvo
 if(mi){var X=sx(mi.x),Y=sy(mi.y);if(X>-10&&X<bw+10&&Y>-10&&Y<bh+10){var bo=Math.round(Math.abs(Math.sin(T*5))*6);bg.drawImage(setaMissao(mi.cor||'#ffd54a'),X-5,Y-34-bo)}}
 // seta grande do GPS junto do jogador
 var G=MC.GPS;if(G&&G.ok){var bo=Math.abs(Math.sin(T*6)),ra=(c?30:20)+bo*5,ga=G.ang,sp=setaGPS(ga),Xs=sx(EU.x)+Math.round(Math.cos(ga)*ra),Ys=sy(EU.y)+Math.round(Math.sin(ga)*ra*0.85)-(c?6:12)-Math.round(bo*3);bg.drawImage(sp,Xs-(sp.width>>1),Ys-(sp.height>>1))}
 // placas com nome das ruas
 LAB=[];var lim=c&&Math.abs(c.v)>16?2:5,best={},cxw=camX,cyw=camY;MC.celulasVisiveis(x0+20,y0+20,x1-20,y1-20,function(ce){ce.segs.forEach(function(sg){var r=M.roads[sg[0]],nm=M.names[r.n];if(!nm)return;var a=r.p[sg[1]],b=r.p[sg[1]+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<18)return;
  var mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,X=sx(mx),Y=sy(my);if(X<40||X>bw-40||Y<bh*0.16||Y>bh-30)return;var dc=Math.hypot(X-bw/2,Y-bh/2);if(dc<22)return;var sc=dc-Math.min(L,60)*0.8;if(!best[nm]||best[nm][0]>sc)best[nm]=[sc,X,Y,r.t]})});
 var cand=Object.keys(best).map(function(n){var b=best[n];return [b[3]*60+b[0],n,b[1],b[2],b[3]]});cand.sort(function(a,b){return a[0]-b[0]});
 for(var q=0;q<cand.length&&LAB.length<lim;q++){var tx2=abrev(cand[q][1]);if(tx2.length>22)tx2=tx2.slice(0,21)+'.';var w=tx2.length*8+6,r=[Math.round(cand[q][2]-w/2),cand[q][3]-7,w,14];if(r[0]<2||r[0]+w>bw-2||sobrepoe(r))continue;
  LAB.push(texto(tx2,cand[q][2],cand[q][3]-4,cand[q][4]<=2?'#ffe070':'#ffffff',cand[q][4]<=2?'#2a3a9a':'#24306a'))}
 LABM.sort(function(a,b){return a[3]-b[3]});LABM=LABM.slice(0,2);LABM.forEach(function(l){var t2=abrev(l[0]);if(t2.length>20)t2=t2.slice(0,19)+'.';var w=t2.length*8+6,r=[l[1]-w/2,l[2]-3,w,14];if(sobrepoe(r))return;LAB.push(texto(t2,l[1],l[2],'#ffd84a','#5a2a8a'))});
 LABN.forEach(function(l){var t3=String(l[0]).slice(0,14);texto(t3,l[1],l[2],'#ffffff','#0a7a6a')});
 LABP.forEach(function(l){texto('PARE!',l[0],l[1],'#ffffff','#c02020')});
 // seta de direção na borda
 if(mi){var X2=sx(mi.x),Y2=sy(mi.y);if(X2<8||X2>bw-8||Y2<8||Y2>bh-8){var an2=Math.atan2(Y2-bh/2,X2-bw/2),rr=Math.min(bw,bh)*0.44;bg.save();bg.translate(Math.round(bw/2+Math.cos(an2)*rr),Math.round(bh/2+Math.sin(an2)*rr));bg.rotate(Math.round(an2/(Math.PI/8))*(Math.PI/8));
  var pl=1+Math.floor(T*4)%2;bg.drawImage(setaLado(),-4+pl,-4);bg.restore()}}
 // para a tela, sem suavizar
 ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;var dw=Math.round(bw*F),dh=Math.round(bh*F);ctx.drawImage(buf,0,0,bw,bh,Math.floor((pw-dw)/2),Math.floor((ph-dh)/2),dw,dh)}
var lastAnda=0,andaT=-1,LABP=[];
function desCarro(o,m){var q=carroQ(m,o.cor||'#fff',o.a),S=q.width,X=Math.round(o.x*P-Math.round(camX*P-buf.width/2)),Y=0;
 var bw=Math.ceil(cv.width/F),bh=Math.ceil(cv.height/F),ox=Math.round(camX*P-bw/2),oy=Math.round(camY*P-bh/2);X=Math.round(o.x*P-ox);Y=Math.round(o.y*P-oy);
 bg.drawImage(q,X-((S-2)>>1),Y-((S-3)>>1));
 if(o.fiscal){bg.drawImage(sirene(Math.floor(T*6)%2),X-2,Y-1)}
 if(m=='policia'){var on=Math.floor(T*7+(o.id||0)%7)%2;if(o.policia){bg.globalAlpha=0.33;pixEllipse(bg,X,Y-1,13,8,on?'#ff3030':'#3070ff');bg.globalAlpha=0.5;pixEllipse(bg,X,Y-1,6,4,on?'#ff8080':'#80b0ff');bg.globalAlpha=1;var dE=Math.hypot(o.x-EU.x,o.y-EU.y);if(dE<40&&Math.floor(T*3)%2)LABP.push([X,Y-((S-3)>>1)-14])}
  R(bg,X-1,Y-3,3,7,'#14141c');R(bg,X,Y-2,1,2,on?'#ff5050':'#701818');R(bg,X,Y+1,1,2,on?'#284080':'#70b0ff');if(on){R(bg,X-1,Y-3,1,1,'#ffffff')}else{R(bg,X+1,Y+3,1,1,'#ffffff')}}
 if(o===EU.carro){var b=Math.floor(T*2)%2;R(bg,X-1,Y-((S-3)>>1)-4-b,3,2,'#ffe040');R(bg,X,Y-((S-3)>>1)-2-b,1,1,'#ffe040')}}
function desPed(p){var bw=Math.ceil(cv.width/F),bh=Math.ceil(cv.height/F),ox=Math.round(camX*P-bw/2),oy=Math.round(camY*P-bh/2),X=Math.round(p.x*P-ox),Y=Math.round(p.y*P-oy),v=p.vis;
 if(p.st=='cai'){pixEllipse(bg,X,Y,7,2,'rgba(0,0,0,.35)');var s=caido(v);bg.drawImage(s,X-(s.width>>1),Y-s.height+2);
  for(var q=0;q<3;q++){var an=T*5+q*2.09;bg.drawImage(estrelinhas(),X+Math.round(Math.cos(an)*7)-2,Y-14+Math.round(Math.sin(an)*2)-2)}return}
 var mov=p.st!='espera',fr=mov?[1,0,2,0][Math.floor(p.anda*2.4)%4]:0,dir=dirDe(p.a),spr=pessoaSpr(v,dir,fr,p.pass&&Math.floor(T*3)%2?'aceno':'');
 pixEllipse(bg,X,Y,4,1.5,'rgba(0,0,0,.35)');var pul=p.st=='susto'?Math.round(Math.abs(Math.sin(p.t*12))*3):0;bg.drawImage(spr,X-6,Y-15-pul);
 if(v.ac=='guarda')bg.drawImage(guardaChuva(v.gc),X-7,Y-21-pul);
 if(p.st=='susto'||p.st=='foge'){R(bg,X+4,Y-20,1,3,'#ffffff');R(bg,X+4,Y-16,1,1,'#ffffff')}
 if(p.pass){var b=Math.round(Math.abs(Math.sin(T*5))*3);R(bg,X-2,Y-25-b,5,4,'#facc15');R(bg,X-1,Y-24-b,3,2,'#101010')}}
function particulas(dt,c){if(!c){lastV=0;return}var v=c.v,dv=(v-lastV)/Math.max(dt,1e-3),da=((c.a-lastA+Math.PI*3)%(Math.PI*2))-Math.PI;lastV=v;lastA=c.a;
 tOff-=dt;if(tOff<=0){tOff=0.2;var rp=MC.ruaPerto(c.x,c.y,30);offRoad=!(rp&&rp.d<RW[rp.r.t]/2+2)}
 var av=Math.abs(v),freia=av>4&&dv*(v>0?1:-1)<-9,derrapa=av>13&&Math.abs(da/Math.max(dt,1e-3))*av>22,poeira=offRoad&&av>3;if(!(freia||derrapa||poeira))return;
 var fx=Math.cos(c.a),fy=Math.sin(c.a),nx=-fy,ny=fx;[1,-1].forEach(function(s){var wx=c.x-fx*1.9+nx*0.9*s,wy=c.y-fy*1.9+ny*0.9*s;
  if(Math.random()<(poeira?0.5:0.7))parts.push({x:wx,y:wy,vx:-fx*1.5+(Math.random()-0.5)*2,vy:-fy*1.5+(Math.random()-0.5)*2-0.8,l:0.7,m:0.7,s:2,c:poeira?'#c8a070':'#d8d8dc'});
  if(!poeira&&skids.length<900)skids.push({x:wx,y:wy,l:9})});if(parts.length>160)parts.splice(0,parts.length-160)}

/* ---------------- INÍCIO ---------------- */
function inicia(mc){MC=mc;M=mc.M;EU=mc.EU;RW=mc.RW;CELL=mc.CELL;cv=document.getElementById('cv');ctx=cv.getContext('2d');
 if(!buf){var b=mk(640,400);buf=b.c;bg=b.g;var w=mk(TPX,TPX);wcv=w.c;wg=w.g;fazPadroes()}
 if(mapaDe!==M){mapaDe=M;prepara()}camX=EU.x;camY=EU.y;parts=[];skids=[];F=Math.max(1,Math.round(cv.height/250));
 var ok=function(){MCSNES.pronto=true};try{if(document.fonts&&document.fonts.load){var to=setTimeout(ok,2500);document.fonts.load('8px PS2P').then(function(){clearTimeout(to);ok()},function(){clearTimeout(to);ok()})}else ok()}catch(e){ok()}}
window.MCSNES={inicia:inicia,frame:frame,pronto:false,ultMs:0,dbg:function(){return {tiles:nTiles,cells:Object.keys(cellData).length,F:F,ultMs:MCSNES.ultMs,parts:parts.length}}};
})();
