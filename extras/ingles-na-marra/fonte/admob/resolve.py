import re,sys,os,urllib.request,xml.etree.ElementTree as ET,json
REPOS=["https://dl.google.com/android/maven2","https://repo1.maven.org/maven2"]
NS='{http://maven.apache.org/POM/4.0.0}'
def get(path):
    loc='m2/'+path
    if os.path.exists(loc): return open(loc,'rb').read()
    for r in REPOS:
        try:
            d=urllib.request.urlopen(r+'/'+path,timeout=30).read()
            os.makedirs(os.path.dirname(loc),exist_ok=True); open(loc,'wb').write(d); return d
        except Exception as e: pass
    return None
def vkey(v):
    return [int(x) if x.isdigit() else x for x in re.split(r'[.\-]',v)]
def pomdeps(g,a,v):
    d=get(f"{g.replace('.','/')}/{a}/{v}/{a}-{v}.pom")
    if not d: print('NOPOM',g,a,v); return [],None
    t=ET.fromstring(d); pk=t.find(NS+'packaging'); pk=pk.text if pk is not None else 'jar'
    props={}
    out=[]
    deps=t.find(NS+'dependencies')
    if deps is None: return out,pk
    for x in deps.findall(NS+'dependency'):
        sc=(x.find(NS+'scope').text if x.find(NS+'scope') is not None else 'compile')
        opt=x.find(NS+'optional'); 
        if sc not in('compile','runtime') or (opt is not None and opt.text=='true'): continue
        vv=x.find(NS+'version'); vv=vv.text.strip('[]') if vv is not None else None
        out.append((x.find(NS+'groupId').text,x.find(NS+'artifactId').text,vv,(x.find(NS+'type').text if x.find(NS+'type') is not None else None)))
    return out,pk
sel={};pack={}
queue=[tuple(s.split(':')) for s in sys.argv[1:]]
while queue:
    g,a,v=queue.pop(0)
    if v is None: continue
    k=g+':'+a
    if k in sel and vkey(sel[k])>=vkey(v): continue
    sel[k]=v
    deps,pk=pomdeps(g,a,v); pack[k]=pk
    for dg,da,dv,ty in deps: queue.append((dg,da,dv))
for k in sorted(sel): print(k,sel[k],pack.get(k))
json.dump({k:[sel[k],pack.get(k)] for k in sel},open('deps.json','w'),indent=1)
