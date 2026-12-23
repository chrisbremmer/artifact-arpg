# Joins the lists of content when a merge leaves one twice. Run from the top of the repository: python3 tools/tidy-lists.py
import re
T=[('src/view/models/index.ts','MODELS'),('src/view/models/rigs.ts','RIGS'),('src/view/vfx/content/index.ts','CONTENT_FX'),('src/audio/content/index.ts','CONTENT_SOUND'),('src/sim/enemies/index.ts','ENEMIES'),('src/view/characters/index.ts','VIEWS'),('src/sim/bosses/index.ts','LIST'),('src/sim/boons/index.ts','LIST'),('src/view/env/index.ts','MAKE')]
for p,name in T:
    s=open(p).read(); pat=re.compile(r'((?:export )?const '+name+r': [^\n]*?(?<!=)= )([\[{])([^;]*?)([\]}]);\n')
    ms=list(pat.finditer(s)); items={}
    for m in ms:
        for it in m[3].split(','):
            it=it.strip()
            if it: items[it.split(':')[0]]=it
    a=ms[0]; body=a[1]+a[2]+'\n'+''.join('  '+i+',\n' for i in items.values())+a[4]+';\n'
    for m in reversed(ms[1:]): s=s[:m.start()]+s[m.end():]
    s=s[:a.start()]+body+s[a.end():]
    L=s.split('\n'); seen=set(); imp=[]
    first=next(i for i,l in enumerate(L) if l.startswith('import'))
    for l in L:
        if l.startswith('import') and l not in seen: seen.add(l); imp.append(l)
    imp=[l for l in imp if "'./" not in l]+[l for l in imp if "'./" in l]
    rest=[l for l in L[first:] if not l.startswith('import')]
    open(p,'w').write('\n'.join(L[:first]+imp+rest)); print(name,list(items))
