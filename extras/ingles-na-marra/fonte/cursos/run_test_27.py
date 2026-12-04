# Teste headless da 2.7: idiomas (escolha, progresso separado, alfabeto, digitação latina, fala no idioma),
# fantasia do robô, confirmação de saída (voltar do Android), foto de perfil (web, APK antigo, APK 2.7), denúncia, admin.
import asyncio, subprocess, sys, time, json, struct, zlib
from playwright.async_api import async_playwright
ROOT='/workspace/work/ingles-na-marra'; WEB=ROOT+'/web'; OUT=ROOT+'/test'; PORT=8787
MOCK=open(OUT+'/mock_supabase.js').read()
SR_STUB = """window.__srLang=[]; window.webkitSpeechRecognition=function(){ var me=this; window.__srInst=me; me.start=function(){ __srLang.push(me.lang); setTimeout(function(){ me.onerror&&me.onerror({error:'language-not-supported'}); me.onend&&me.onend(); },50); }; me.stop=function(){}; me.abort=function(){}; }; window.SpeechRecognition=window.webkitSpeechRecognition;"""
def png(w=640, h=400):  # imagem de teste (gradiente) sem PIL
    raw=b''.join(b'\x00'+bytes([(x*255//w)%256 if c==0 else (y*255//h)%256 if c==1 else 128 for x in range(w) for c in range(3)]) for y in range(h))
    def ch(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+ch(b'IDAT',zlib.compress(raw,6))+ch(b'IEND',b'')
open('/tmp/foto-teste.png','wb').write(png())
async def page(p, init='', keep_modals=False, path='index.html'):
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':400,'height':820},device_scale_factor=2,is_mobile=True,has_touch=True)
    if init: await ctx.add_init_script(init)
    async def mock(route): await route.fulfill(status=200,content_type='application/javascript',body=MOCK)
    await ctx.route('**/supabase.js', mock)
    async def img(route): await route.fulfill(status=200,content_type='image/png',body=open('/tmp/foto-teste.png','rb').read())
    await ctx.route('https://eieuwzacnpjddmcgstzz.supabase.co/storage/**', img)
    async def block(route): await route.abort()
    await ctx.route('https://eieuwzacnpjddmcgstzz.supabase.co/rest/**', block)
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto('http://localhost:%d/%s'%(PORT,path))
    if path=='index.html':
        await pg.wait_for_selector('#home.on',timeout=10000); await pg.wait_for_timeout(900)
        if not keep_modals: await pg.evaluate("() => document.querySelectorAll('.modal.on').forEach(m=>m.classList.remove('on'))")
    return b,pg,errs
async def main():
    srv=subprocess.Popen([sys.executable,'-m','http.server',str(PORT)],cwd=WEB,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            # 1) aluno novo: escolhe o idioma logo no começo
            b,pg,errs=await page(p, keep_modals=True)
            await pg.wait_for_selector('#mLang.on', timeout=4000)
            assert await pg.evaluate("() => getComputedStyle(document.getElementById('lpClose')).display")=='none'
            assert await pg.evaluate("() => window.__back()") is True and await pg.is_visible('#mLang')  # não fecha sem escolher
            n=await pg.evaluate("() => document.querySelectorAll('#lpList .lpb').length"); assert n==6, n
            await pg.screenshot(path=OUT+'/v27-1-escolher-idioma.png')
            await pg.click('.lpb[data-c="ja"]'); await pg.wait_for_timeout(400)
            st=await pg.evaluate("() => ({lang:__INM.LANG(), units:__INM.C().length, chest:document.querySelector('#homeRobot text').textContent, chip:document.getElementById('courseChip').textContent, upd:__mock.updates.filter(u=>u[1].course).map(u=>u[1].course), fase:__INM.faseOf(0)})")
            print('ja', st); assert st['lang']=='ja' and st['units']==9 and st['chest']=='JA' and 'Japonês' in st['chip'] and 'ja' in st['upd'] and st['fase'] is None
            await pg.screenshot(path=OUT+'/v27-2-home-japones.png')
            # lição de kana: só múltipla escolha, escuta e pares
            await pg.evaluate("() => __INM.startLesson(0,0)"); await pg.wait_for_timeout(300)
            types=await pg.evaluate("() => __INM.LS().q.map(e=>e.type)"); print('kana', set(types)); assert set(types) <= {'mc_en2pt','listen_pick','mc_pt2en','match'}
            await pg.screenshot(path=OUT+'/v27-3-licao-kana.png')
            # voltar dentro da lição -> "Sair da lição?"
            assert await pg.evaluate("() => window.__back()") is True
            assert 'Sair da lição' in await pg.inner_text('#exTitle')
            await pg.screenshot(path=OUT+'/v27-4-sair-licao.png')
            await pg.click('#exStay'); assert await pg.is_visible('#lesson')
            await pg.evaluate("() => window.__back()"); await pg.click('#exLeave'); await pg.wait_for_timeout(200); assert await pg.is_visible('#home')
            # digitação: japonês (romaji, kanji), russo (translit e dica), chinês (pinyin c/ e s/ tom), espanhol, francês, inglês
            J=await pg.evaluate("""() => { const r={}; const it=(l,u,le,i)=>__INM.COURSES[l][u].lessons[le].items[i];
              __INM.setCourse('ja'); const a=it('ja',3,3,1);
              r.ja1=__INM.judge('watashi ha ana desu', a.en, 'en', a); r.ja2=__INM.judge('watashiwaanadesu', a.en, 'en', a); r.ja3=__INM.judge('私はアナです', a.en, 'en', a); r.ja4=__INM.judge('わたし は あな です', a.en, 'en', a);
              const g=it('ja',3,1,4); r.ja5=__INM.judge('onegaisimasu', g.en, 'en', g); r.jaBad=__INM.judge('sayonara', a.en, 'en', a);
              __INM.setCourse('ru'); const p=it('ru',3,0,0), z=it('ru',3,0,1);
              r.ru1=__INM.judge('privet', p.en, 'en', p); r.ru2=__INM.judge('priviét', p.en, 'en', p); r.ru3=__INM.judge('Привет', p.en, 'en', p); r.ru4=__INM.judge('zdravstvujte', z.en, 'en', z); r.ru5=__INM.judge('zdravstvuyte', z.en, 'en', z);
              r.ruNorm=__INM.norm('Привет!', 'en'); r.ruBad=__INM.judge('poka', p.en, 'en', p);
              __INM.setCourse('zh'); const n=it('zh',2,0,0), q=it('zh',2,2,0);
              r.zh1=__INM.judge('ni hao', n.en, 'en', n); r.zh2=__INM.judge('nǐ hǎo', n.en, 'en', n); r.zh3=__INM.judge('ni3hao3', n.en, 'en', n); r.zh4=__INM.judge('你好', n.en, 'en', n); r.zh5=__INM.judge('你好吗', q.en, 'en', q); r.zhBad=__INM.judge('zaijian', n.en, 'en', n);
              __INM.setCourse('es'); const c=it('es',0,2,0); r.es1=__INM.judge('como estas', c.en, 'en', c); r.es2=__INM.judge('¿Cómo estás?', c.en, 'en', c);
              __INM.setCourse('fr'); const s=it('fr',2,0,3); r.fr1=__INM.judge('soeur', s.en, 'en', s); r.fr2=__INM.judge('la sœur', s.en, 'en', s);
              __INM.setCourse('en'); const e=it('en',0,2,1); r.en1=__INM.judge("I'm fine", e.en, 'en', e); r.en2=__INM.judge('im fine', e.en, 'en', e);
              __INM.setCourse('fr'); r.frNoContr=__INM.norm("i'm", 'en');
              return r; }""")
            print('judge', J)
            for k,v in J.items():
                if k.endswith('Bad'): assert v is False, (k,v)
                elif k in ('ruNorm',): assert v=='привет', v
                elif k=='frNoContr': assert v=='im', v
                else: assert v in ('ok','typo'), (k,v)
            # progresso separado por idioma; XP global
            P=await pg.evaluate("""() => { __INM.setCourse('es', true); __INM.PG().done['0.0']=true; __INM.setCourse('en', true); const enDone=Object.keys(__INM.S().done).length;
               const un=__INM.unlocked(0,1); __INM.setCourse('es', true); const esUn=__INM.unlocked(0,1); return {enDone, un, esUn, by:Object.keys(__INM.S().by)}; }""")
            print('progresso', P); assert P['enDone']==0 and P['un'] is False and P['esUn'] is True and 'es' in P['by']
            await pg.wait_for_timeout(600)
            prog=await pg.evaluate("() => __mock.me.progress"); print("prog", json.dumps(prog)[:300]); assert prog.get('by',{}).get('es',{}).get('done',{}).get('0.0') and prog.get('course')=='es', prog
            # clipes: frase que fala de inglês não toca no espanhol; xingamento de espanhol só no espanhol
            cl=await pg.evaluate("() => ({es:__INM.clipsOf('insult').map(c=>c.t), lang:__INM.LANG()})"); print("cl", cl["lang"], len(cl["es"]), [t for t in cl["es"] if "ingl" in t][:3])
            assert not any('inglês' in t for t in cl['es']) and any('espanhol' in t for t in cl['es'])
            await pg.evaluate("() => __INM.setCourse('en')"); cl2=await pg.evaluate("() => __INM.clipsOf('insult').map(c=>c.t)"); print("cl2", len(cl2), [t for t in cl2 if "espanhol" in t or "ingl" in t][:4]); assert not any('espanhol' in t for t in cl2) and any('inglês' in t for t in cl2)
            assert not errs, errs; await b.close()

            # 2) fala no idioma do curso + pula se o celular não tem o idioma
            b,pg,errs=await page(p, SR_STUB)
            await pg.evaluate("() => { __INM.setCourse('fr'); __INM.PG().done['0.0']=true; __INM.startLesson(0,1); }"); await pg.wait_for_timeout(300)
            q=await pg.evaluate("() => __INM.LS().q.map(e=>e.type)"); assert 'speak' in q, q
            for _ in range(len(q)):
                if await pg.evaluate("() => __INM.LS().q[__INM.LS().pos].type")=='speak': break
                await pg.evaluate("() => __INM.skipEx()")
            tx=await pg.inner_text('#ex'); print('ex', tx[:120].replace(chr(10),' / '), await pg.evaluate('() => __INM.LS().q[__INM.LS().pos].type')); assert 'fale em francês' in tx.lower()
            await pg.screenshot(path=OUT+'/v27-5-fala-frances.png')
            await pg.evaluate("() => document.getElementById('micBtn').click()"); await pg.wait_for_timeout(400)
            r=await pg.evaluate("() => ({lang:__srLang, left:__INM.LS() ? __INM.LS().q.filter(e=>e.type==='speak').length : 0, spOff:__INM.S().spOff})")
            print('fala', r); assert r['lang']==['fr-FR'] and r['left']==0 and r['spOff'].get('fr')
            assert not errs, errs; await b.close()

            # 3) voltar na tela inicial: APK antigo fecha direto; APK 2.7 pergunta (Ficar padrão)
            b,pg,errs=await page(p, "window.AndroidSpeech={available:()=>false,ttsAvailable:()=>false};")
            assert await pg.evaluate("() => window.__back()") is False; await b.close()
            b,pg,errs=await page(p, "window.__exit=0; window.AndroidSpeech={available:()=>false,ttsAvailable:()=>false}; window.AndroidApp={exit:()=>{window.__exit++;}}; window.AndroidPhoto={available:()=>true};")
            assert await pg.evaluate("() => window.__back()") is True and await pg.is_visible('#mExit')
            await pg.wait_for_timeout(200)
            assert await pg.evaluate("() => document.activeElement && document.activeElement.id")=='exStay'
            await pg.screenshot(path=OUT+'/v27-6-sair-app.png')
            await pg.evaluate("() => window.__back()"); assert not await pg.is_visible('#mExit') and await pg.evaluate("() => __exit")==0
            await pg.evaluate("() => window.__back()"); await pg.click('#exLeave'); await pg.wait_for_timeout(150); assert await pg.evaluate("() => __exit")==1
            # foto no APK 2.7: abre a folha (câmera/galeria/remover)
            await pg.evaluate("() => __INM.goTab('perfil')"); await pg.wait_for_timeout(300); await pg.click('#btnAva'); assert await pg.is_visible('#mPhoto')
            assert not errs, errs; await b.close()

            # 4) foto: APK antigo (2.5/2.6) pede pra atualizar
            b,pg,errs=await page(p, "window.AndroidSpeech={available:()=>false,ttsAvailable:()=>false}; window.AndroidUpdate={info:()=>'2.6', check:()=>{window.__chk=1;}};")
            await pg.evaluate("() => __INM.goTab('perfil')"); await pg.wait_for_timeout(300); await pg.click('#btnAva'); await pg.wait_for_timeout(100)
            t=await pg.inner_text('#toast'); print('apk antigo foto', t); assert 'Atualiza' in t and not await pg.is_visible('#mPhoto') and await pg.evaluate("() => window.__chk")==1
            await b.close()

            # 5) foto na web: escolhe da galeria -> recorta 256 px JPEG <= 60 KB -> Storage + set_avatar; liga mostra; denúncia; remover
            b,pg,errs=await page(p)
            await pg.evaluate("() => __INM.goTab('perfil')"); await pg.wait_for_timeout(300); await pg.click('#btnAva')
            await pg.screenshot(path=OUT+'/v27-7-foto-opcoes.png')
            assert await pg.get_attribute('#fileCam','capture')=='user'
            async with pg.expect_file_chooser() as fc: await pg.click('#phGal')
            ch=await fc.value; assert not await pg.is_visible('#mPhoto')
            await ch.set_files('/tmp/foto-teste.png'); await pg.wait_for_timeout(1500)
            M=await pg.evaluate("() => ({up:__mock.uploads, set:__mock.avatarSet, me:__INM.ME().avatar_url, img:!!document.querySelector('#btnAva img')})")
            print('upload', M); u=M['up'][0]
            assert u['bk']=='avatars' and u['path']=='u-test.jpg' and u['type']=='image/jpeg' and 3000 < u['size'] <= 60000 and u['o']['upsert']
            assert M['set'][0].startswith('https://eieuwzacnpjddmcgstzz.supabase.co/storage/v1/object/public/avatars/u-test.jpg?v=') and M['img']
            await pg.screenshot(path=OUT+'/v27-8-perfil-com-foto.png')
            await pg.evaluate("() => { __mock.goku_avatar='https://eieuwzacnpjddmcgstzz.supabase.co/storage/v1/object/public/avatars/u1.jpg'; __INM.goTab('liga'); }"); await pg.wait_for_timeout(700)
            nrep=await pg.evaluate("() => document.querySelectorAll('.lav.rep').length"); assert nrep==1, nrep
            await pg.screenshot(path=OUT+'/v27-9-liga-fotos.png')
            await pg.evaluate("() => document.querySelector('.lav.rep').click()"); await pg.wait_for_timeout(100); assert 'Denunciar' in await pg.inner_text('#askTxt')
            await pg.click('#askYes'); await pg.wait_for_timeout(200); assert await pg.evaluate("() => __mock.reports")==['u1']
            await pg.evaluate("() => __INM.goTab('perfil')"); await pg.wait_for_timeout(300); await pg.click('#btnAva'); await pg.click('#phRemove'); await pg.click('#askYes'); await pg.wait_for_timeout(300)
            R=await pg.evaluate("() => ({rm:__mock.storageRemoved, set:__mock.avatarSet, me:__INM.ME().avatar_url})"); print('remover', R)
            assert R['rm']==['u-test.jpg'] and R['set'][-1] is None and R['me'] is None
            # sair da conta pelo perfil -> mesmo diálogo (Ficar/Sair)
            await pg.click('#btnPfOut'); assert 'Sair da conta' in await pg.inner_text('#exTitle'); await pg.click('#exStay')
            assert not errs, errs; await b.close()

            # 6) robôs com a fantasia de cada idioma (só roupa)
            b,pg,errs=await page(p)
            await pg.evaluate("""() => { const d=document.createElement('div'); d.id='rbx'; d.style.cssText='position:fixed;inset:0;background:#fff8ec;z-index:9999;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px';
              ['en','es','fr','ru','ja','zh'].forEach(l=>{ const c=document.createElement('div'); c.className='rb'; c.style.cssText='text-align:center;font:700 14px sans-serif'; c.innerHTML=__INM.robotSVG(l)+l.toUpperCase(); d.appendChild(c); }); document.body.appendChild(d); }""")
            await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'/v27-10-robos.png'); await b.close()

            # 7) admin: idioma, foto, denúncias e "Remover foto"
            b,pg,errs=await page(p, 'window.__mockInit=function(M){M.me.is_admin=true;};', path='admin.html'); await pg.wait_for_timeout(1500)
            await pg.evaluate("() => { const b=document.getElementById('btnSearch'); if (b) b.click(); }"); await pg.wait_for_timeout(800)
            body=await pg.inner_text('body'); assert 'Japonês' in body and 'denúncias' in body, body[:500]
            await pg.click('.u[data-id="u4"] button[data-a="rmfoto"]'); await pg.wait_for_timeout(500)
            A=await pg.evaluate("() => ({rm:__mock.removed, st:__mock.storageRemoved})"); print('admin', A); assert A['rm']==['u4'] and A['st']==['u4.jpg']
            await pg.evaluate("() => document.querySelector('.u[data-id=\"u4\"]').scrollIntoView()"); await pg.screenshot(path=OUT+'/v27-11-admin.png')
            assert not errs, errs; await b.close()
            print('OK')
    finally: srv.terminate()
asyncio.run(main())
