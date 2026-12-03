import json,os,zipfile,shutil
from m2lib import get
d=json.load(open('deps.json'))
shutil.rmtree('ex',ignore_errors=True); os.makedirs('ex/jars')
for k,(v,pk) in d.items():
    g,a=k.split(':')
    if pk=='pom': continue
    ext='aar' if pk=='aar' else 'jar'
    p=f"{g.replace('.','/')}/{a}/{v}/{a}-{v}.{ext}"
    data=get(p)
    if data is None: print('MISSING',p); continue
    if ext=='jar':
        open(f'ex/jars/{a}-{v}.jar','wb').write(data); continue
    out=f'ex/aar/{a}'; os.makedirs(out)
    open(out+'.aar','wb').write(data)
    z=zipfile.ZipFile(out+'.aar'); z.extractall(out)
    if os.path.exists(out+'/classes.jar'): shutil.copy(out+'/classes.jar',f'ex/jars/{a}-{v}.jar')
    for f in os.listdir(out+'/libs') if os.path.isdir(out+'/libs') else []:
        shutil.copy(out+'/libs/'+f,f'ex/jars/{a}-{v}-{f}')
