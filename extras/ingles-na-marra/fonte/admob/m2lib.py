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
