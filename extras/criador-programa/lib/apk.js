/* Criador de Launcher – montagem e assinatura (v1) do APK, 100% no navegador, sem internet. */
(function(){
'use strict';
var M=window.MODELO_APK;
function b64ToU8(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
function u8ToBin(u){var s='',C=0x8000;for(var i=0;i<u.length;i+=C)s+=String.fromCharCode.apply(null,u.subarray(i,i+C));return s}
function binToU8(s){var u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i)&255;return u}
function utf8(s){return new TextEncoder().encode(s)}
function ascii(s){var u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function utf16(s){var u=new Uint8Array(s.length*2);for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);u[2*i]=c&255;u[2*i+1]=c>>8}return u}
function acha(h,n,de){de=de||0;outer:for(var i=de;i<=h.length-n.length;i++){for(var j=0;j<n.length;j++)if(h[i+j]!==n[j])continue outer;return i}return -1}
function trocaTodos(buf,de,para){var n=0,i=0;while((i=acha(buf,de,i))>=0){buf.set(para,i);i+=de.length;n++}return n}

/* ---- troca do nome do pacote (mesmo tamanho) no manifesto e no resources.arsc ---- */
function trocaPacote(buf,pkg){if(pkg.length!==M.pkg.length)throw new Error('pacote com tamanho errado');
 return trocaTodos(buf,utf16(M.pkg),utf16(pkg))+trocaTodos(buf,ascii(M.pkg),ascii(pkg))}

/* ---- troca do nome do app no pool de strings do resources.arsc (UTF-8 ou UTF-16) ---- */
function trocaNome(arsc,nome){
 var PH=M.label,i=acha(arsc,ascii(PH)),cap;
 if(i>=0){ /* UTF-8: [u16len][u8len] bytes 00 */
  var tot=arsc[i-1];cap=tot;/* espaço disponível em bytes */
  var b=utf8(nome);if(b.length>cap)throw new Error('Nome grande demais');
  if(arsc[i-2]!==tot&&arsc[i-2]!==PH.length)throw new Error('pool inesperado');
  var u16=nome.length;if(u16>127||b.length>127)throw new Error('Nome grande demais');
  arsc[i-2]=u16;arsc[i-1]=b.length;for(var z=0;z<cap+1;z++)arsc[i+z]=0;arsc.set(b,i);return 'utf8'}
 i=acha(arsc,utf16(PH));
 if(i>=0){cap=arsc[i-2]|(arsc[i-1]<<8);if(nome.length>cap)throw new Error('Nome grande demais');
  arsc[i-2]=nome.length&255;arsc[i-1]=nome.length>>8;for(var y=0;y<(cap+1)*2;y++)arsc[i+y]=0;arsc.set(utf16(nome),i);return 'utf16'}
 throw new Error('Marcador do nome não encontrado no modelo')}
function limiteNome(nome){return utf8(nome).length<=M.label.length&&nome.length<=M.label.length}

/* ---- CRC32 ---- */
var CRCT=(function(){var t=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){var c=0xFFFFFFFF;for(var i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}

/* ---- ZIP (tudo "stored", alinhado em 4 bytes como o zipalign) ---- */
function montaZip(ents){
 var partes=[],central=[],off=0;
 ents.forEach(function(e){
  var nm=ascii(e.n),d=e.d,crc=crc32(d),base=off+30+nm.length,al=e.n.slice(-3)==='.so'?4096:4;
  var pad=(al-((base+6)%al))%al,ex=new Uint8Array(6+pad),dv=new DataView(ex.buffer);dv.setUint16(0,0xD935,true);dv.setUint16(2,2+pad,true);dv.setUint16(4,al,true);
  var h=new Uint8Array(30),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,10,true);v.setUint16(6,0,true);v.setUint16(8,0,true);v.setUint16(10,0,true);v.setUint16(12,0x0221,true);
  v.setUint32(14,crc,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,nm.length,true);v.setUint16(28,ex.length,true);
  partes.push(h,nm,ex,d);
  var c=new Uint8Array(46),w=new DataView(c.buffer);
  w.setUint32(0,0x02014b50,true);w.setUint16(4,10,true);w.setUint16(6,10,true);w.setUint16(8,0,true);w.setUint16(10,0,true);w.setUint16(12,0,true);w.setUint16(14,0x0221,true);
  w.setUint32(16,crc,true);w.setUint32(20,d.length,true);w.setUint32(24,d.length,true);w.setUint16(28,nm.length,true);w.setUint16(30,0,true);w.setUint16(32,0,true);
  w.setUint16(34,0,true);w.setUint16(36,0,true);w.setUint32(38,0,true);w.setUint32(42,off,true);
  central.push(c,nm);off+=30+nm.length+ex.length+d.length});
 var cdOff=off,cdLen=0;central.forEach(function(p){cdLen+=p.length});
 var e=new Uint8Array(22),q=new DataView(e.buffer);q.setUint32(0,0x06054b50,true);q.setUint16(8,ents.length,true);q.setUint16(10,ents.length,true);q.setUint32(12,cdLen,true);q.setUint32(16,cdOff,true);
 return new Blob(partes.concat(central,[e]),{type:'application/vnd.android.package-archive'})}

/* ---- assinatura JAR (v1) com SHA-256 ---- */
function sha256b64(u){var md=forge.md.sha256.create();md.update(u8ToBin(u));return forge.util.encode64(md.digest().getBytes())}
function linha(s){/* quebra em 72 bytes como manda a especificação do JAR */
 if(s.length<=70)return s+'\r\n';var o=s.slice(0,70)+'\r\n';s=s.slice(70);while(s.length>69){o+=' '+s.slice(0,69)+'\r\n';s=s.slice(69)}return o+' '+s+'\r\n'}
function assinaV1(ents,chave){
 var cab='Manifest-Version: 1.0\r\nCreated-By: 1.0 (Criador de Launcher)\r\n\r\n',mf=cab,secs=[];
 ents.forEach(function(e){var s=linha('Name: '+e.n)+'SHA-256-Digest: '+sha256b64(e.d)+'\r\n\r\n';mf+=s;secs.push([e.n,s])});
 var mfU=ascii(mf),sf='Signature-Version: 1.0\r\nCreated-By: 1.0 (Criador de Launcher)\r\nSHA-256-Digest-Manifest: '+sha256b64(mfU)+'\r\n'+
  'SHA-256-Digest-Manifest-Main-Attributes: '+sha256b64(ascii(cab))+'\r\n\r\n';
 secs.forEach(function(p){sf+=linha('Name: '+p[0])+'SHA-256-Digest: '+sha256b64(ascii(p[1]))+'\r\n\r\n'});
 var p7=forge.pkcs7.createSignedData();p7.content=forge.util.createBuffer(sf,'raw');
 p7.addCertificate(chave.cert);p7.addSigner({key:chave.key,certificate:chave.cert,digestAlgorithm:forge.pki.oids.sha256,authenticatedAttributes:[]});
 p7.sign({detached:true});
 var der=forge.asn1.toDer(p7.toAsn1()).getBytes();
 return [{n:'META-INF/MANIFEST.MF',d:mfU},{n:'META-INF/CERT.SF',d:ascii(sf)},{n:'META-INF/CERT.RSA',d:binToU8(der)}]}

/* ---- chave de assinatura: uma por instalação do programa, guardada no navegador ---- */
var CH_KEY='criadorLauncher.chave';
function certDe(key){var pki=forge.pki,c=pki.createCertificate();c.publicKey=pki.setRsaPublicKey(key.n,key.e);
 c.serialNumber='01'+forge.util.bytesToHex(forge.random.getBytesSync(15));
 var a=new Date();a.setDate(a.getDate()-1);var b=new Date(a.getTime());b.setFullYear(a.getFullYear()+40);c.validity.notBefore=a;c.validity.notAfter=b;
 var at=[{name:'commonName',value:'Criador de Launcher'},{name:'organizationName',value:'Criador de Launcher'},{name:'countryName',value:'BR'}];
 c.setSubject(at);c.setIssuer(at);c.sign(key,forge.md.sha256.create());return c}
function guardaChave(key,cert){var o={key:forge.pki.privateKeyToPem(key),cert:forge.pki.certificateToPem(cert)};localStorage.setItem(CH_KEY,JSON.stringify(o));return o}
function chaveSalva(){try{var o=JSON.parse(localStorage.getItem(CH_KEY)||'null');if(!o)return null;return {key:forge.pki.privateKeyFromPem(o.key),cert:forge.pki.certificateFromPem(o.cert),pem:o}}catch(e){return null}}
function novaChave(){
 return (async function(){var key=null;
  try{if(window.crypto&&crypto.subtle){var kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
   var p8=new Uint8Array(await crypto.subtle.exportKey('pkcs8',kp.privateKey));key=forge.pki.privateKeyFromAsn1(forge.asn1.fromDer(u8ToBin(p8)))}}catch(e){key=null}
  if(!key)key=forge.pki.rsa.generateKeyPair({bits:2048,e:0x10001}).privateKey;
  var cert=certDe(key),pem=guardaChave(key,cert);return {key:key,cert:cert,pem:pem}})()}
async function chave(){return chaveSalva()||await novaChave()}
function digitalChave(c){var der=forge.asn1.toDer(forge.pki.certificateToAsn1(c.cert)).getBytes();var md=forge.md.sha256.create();md.update(der);return md.digest().toHex()}
function exportaChave(){return localStorage.getItem(CH_KEY)}
function importaChave(txt){var o=JSON.parse(txt);var k=forge.pki.privateKeyFromPem(o.key),c=forge.pki.certificateFromPem(o.cert);
 if(k.n.compareTo(c.publicKey.n)!==0)throw new Error('chave e certificado não combinam');localStorage.setItem(CH_KEY,JSON.stringify({key:o.key,cert:o.cert}));return true}

/* ---- nome do pacote: br.criador.l + 15 letras/números, fixo para o mesmo nome + mesma chave ---- */
function semAcento(s){return(s.normalize?s.normalize('NFD').replace(/[\u0300-\u036f]/g,''):s)}
function pacoteDe(nome,c){var sl=semAcento(nome).toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,7);
 var md=forge.md.sha256.create();md.update(forge.util.encodeUtf8(semAcento(nome).trim().toLowerCase()+'|'+digitalChave(c)));var h=md.digest().toHex(),A='abcdefghijklmnopqrstuvwxyz0123456789',x='';
 for(var i=0;x.length<15-sl.length;i+=2)x+=A[parseInt(h.substr(i,2),16)%36];return 'br.criador.l'+sl+x}

/* ---- monta o APK final ---- */
async function gerar(o,prog){prog=prog||function(){};
 if(!o.nome||!o.nome.trim())throw new Error('Escolha o nome do launcher');
 if(!limiteNome(o.nome))throw new Error('Nome grande demais');
 prog('Preparando a chave de assinatura…');await pausa();
 var c=await chave(),pkg=pacoteDe(o.nome,c);
 prog('Montando o APK…');await pausa();
 var ents=M.entradas.map(function(e){return {n:e.n,d:b64ToU8(e.d)}}),por={};ents.forEach(function(e){por[e.n]=e});
 var man=por['AndroidManifest.xml'].d,ars=por['resources.arsc'].d;
 if(trocaPacote(man,pkg)<1)throw new Error('Pacote não encontrado no manifesto');trocaPacote(ars,pkg);trocaNome(ars,o.nome);
 if(o.icone)por['res/drawable/icon.png'].d=o.icone;if(o.banner)por['res/drawable/banner.png'].d=o.banner;
 por['assets/tema.json'].d=utf8(JSON.stringify({tipo:'criador-launcher-tema',versao:1,app:o.nome,pacote:pkg,tema:o.tema}));
 prog('Assinando…');await pausa();
 var meta=assinaV1(ents,c),blob=montaZip(meta.concat(ents));
 return {blob:blob,pacote:pkg,nome:o.nome,tamanho:blob.size}}
function pausa(){return new Promise(function(r){setTimeout(r,30)})}

window.GeradorAPK={gerar:gerar,pacoteDe:pacoteDe,chave:chave,chaveSalva:chaveSalva,exportaChave:exportaChave,importaChave:importaChave,limiteNome:limiteNome,
 homeHtml:function(){var e=M.entradas.filter(function(x){return x.n==='assets/home.html'})[0];return new TextDecoder().decode(b64ToU8(e.d))}};
})();
