#!/usr/bin/env python3
"""Mescla os AndroidManifest.xml das bibliotecas (AARs do Google Mobile Ads) no manifesto do app.
Uso: merge_manifest.py <app_manifest> <app_id_package> <admob_app_id> <saida> <aar_dir>...
Faz o básico do manifest-merger do Gradle: permissões, <queries>, componentes de <application>
(mesclando por nome, com filhos), tools:node="remove", ${applicationId}, e remove atributos tools:*.
Também põe o meta-data com.google.android.gms.ads.APPLICATION_ID (o AdMob App ID)."""
import sys, os, xml.etree.ElementTree as ET
A = '{http://schemas.android.com/apk/res/android}'
T = '{http://schemas.android.com/tools}'
ET.register_namespace('android', A[1:-1]); ET.register_namespace('tools', T[1:-1])
app_manifest, pkg, admob_id, out = sys.argv[1:5]; aars = sys.argv[5:]

root = ET.parse(app_manifest).getroot()
app = root.find('application')
def strip_tools(e):
    for x in list(e.iter()):
        for k in list(x.attrib):
            if k.startswith(T): del x.attrib[k]
def subst(e):
    for x in e.iter():
        for k, v in list(x.attrib.items()):
            if '${applicationId}' in v: x.attrib[k] = v.replace('${applicationId}', pkg)
removed_perms = set()
perms = {p.get(A + 'name'): p for p in root.findall('uses-permission')}
own_perms = set(perms)  # declaradas no manifesto do app: o 'tools:node=remove' de biblioteca não vale pra elas (igual ao Gradle)
queries = root.find('queries')
comps = {(c.tag, c.get(A + 'name')): c for c in app}

for d in aars:
    m = os.path.join(d, 'AndroidManifest.xml')
    if not os.path.exists(m): continue
    r = ET.parse(m).getroot()
    for p in r.findall('uses-permission'):
        n = p.get(A + 'name')
        if p.get(T + 'node') == 'remove': removed_perms.add(n); continue
        if n not in perms:
            q = ET.SubElement(root, 'uses-permission'); q.set(A + 'name', n)
            if p.get(A + 'maxSdkVersion'): q.set(A + 'maxSdkVersion', p.get(A + 'maxSdkVersion'))
            perms[n] = q
    for pd in r.findall('permission'):
        if not any(x.get(A + 'name') == pd.get(A + 'name') for x in root.findall('permission')): root.append(pd)
    for qs in r.findall('queries'):
        if queries is None: queries = ET.SubElement(root, 'queries')
        for c in qs: queries.append(c)
    la = r.find('application')
    if la is None: continue
    for c in la:
        key = (c.tag, c.get(A + 'name'))
        if c.get(T + 'node') == 'remove':
            if key in comps: app.remove(comps.pop(key))
            continue
        if key in comps:  # mesclar: atributos que faltam + filhos (ex.: meta-data do InitializationProvider)
            e = comps[key]
            for k, v in c.attrib.items():
                if k not in e.attrib: e.set(k, v)
            have = {(x.tag, x.get(A + 'name')) for x in e}
            for x in c:
                if (x.tag, x.get(A + 'name')) not in have and x.get(T + 'node') != 'remove': e.append(x)
        else:
            app.append(c); comps[key] = c

for n in removed_perms:
    if n in perms and n not in own_perms: root.remove(perms.pop(n))
# AdMob App ID (obrigatório; sem ele o SDK fecha o app ao abrir)
key = ('meta-data', 'com.google.android.gms.ads.APPLICATION_ID')
if key in comps: comps[key].set(A + 'value', admob_id)
else:
    md = ET.SubElement(app, 'meta-data'); md.set(A + 'name', key[1]); md.set(A + 'value', admob_id)
# atrasar a inicialização até o app chamar MobileAds.initialize (não trava a abertura)
md = ET.SubElement(app, 'meta-data'); md.set(A + 'name', 'com.google.android.gms.ads.flag.OPTIMIZE_INITIALIZATION'); md.set(A + 'value', 'true')
md = ET.SubElement(app, 'meta-data'); md.set(A + 'name', 'com.google.android.gms.ads.flag.OPTIMIZE_AD_LOADING'); md.set(A + 'value', 'true')
strip_tools(root); subst(root)
# uses-permission/queries precisam vir antes de <application>
kids = list(root)
for k in kids: root.remove(k)
order = {'uses-sdk': 0, 'uses-feature': 1, 'permission': 2, 'uses-permission': 2, 'queries': 3, 'application': 9}
for k in sorted(kids, key=lambda e: order.get(e.tag, 5)): root.append(k)
ET.indent(root)
open(out, 'wb').write(ET.tostring(root, encoding='utf-8', xml_declaration=True))
print('manifest ok:', len(perms), 'permissões,', len(app), 'itens em <application>')
