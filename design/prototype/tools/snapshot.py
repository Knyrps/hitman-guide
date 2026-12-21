#!/usr/bin/env python3
"""Make a publishable snapshot of the prototype: usage snapshot.py OUT_DIR
An artifact holds at most 512 files, so the small icons are packed into one script
(js/pack-data.js) and a shim swaps <img> sources that name a packed file."""
import base64, json, os, re, shutil, sys
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1]
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(src, out, ignore=shutil.ignore_patterns('tools', '*.md', 'shots'))
pack = {}
for root in ('assets/img/icons', 'assets/icons'):
    for d, _, fs in os.walk(os.path.join(out, root)):
        for f in fs:
            p = os.path.join(d, f); rel = os.path.relpath(p, out).replace(os.sep, '/')
            if rel.startswith('assets/icons/lib/'): continue  # used as CSS masks, which the image shim cannot swap
            mime = {'webp': 'image/webp', 'png': 'image/png', 'svg': 'image/svg+xml', 'jpg': 'image/jpeg'}.get(f.rsplit('.', 1)[-1].lower())
            if not mime: continue
            pack[rel] = f'data:{mime};base64,' + base64.b64encode(open(p, 'rb').read()).decode()
            os.remove(p)
shim = r'''
(function(){var P=window.__PACK,fix=function(el){var s=el.getAttribute&&el.getAttribute('src');if(!s)return;var k=s.replace(/^\.\//,'').split('?')[0];if(P[k])el.setAttribute('src',P[k]);};
var scan=function(n){if(n.nodeType!==1)return;if(n.tagName==='IMG')fix(n);n.querySelectorAll&&n.querySelectorAll('img').forEach(fix);};
new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==='attributes')fix(m.target);else m.addedNodes.forEach(scan);});}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
document.addEventListener('DOMContentLoaded',function(){scan(document.documentElement);});})();
'''+r'''
(function(){try{var q=new URLSearchParams(location.search),u=q.get("u");if(u)sessionStorage.setItem("hg:proto:u",u);else{u=sessionStorage.getItem("hg:proto:u");if(u&&/play|challenges|unlocks|map|glossary/.test(location.pathname))history.replaceState(null,"",location.pathname+"?u="+encodeURIComponent(u)+location.hash);}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var m=/[?&]u=([^&#]+)/.exec(a.getAttribute("href"));if(m)sessionStorage.setItem("hg:proto:u",decodeURIComponent(m[1]));},true);}catch(e){}})();
'''
open(os.path.join(out, 'js', 'pack-data.js'), 'w').write('window.__PACK=' + json.dumps(pack) + ';' + shim)
for f in os.listdir(out):
    if f.endswith('.html'):
        h = open(os.path.join(out, f)).read()
        h = re.sub(r'(<head[^>]*>)', r'\1<script src="js/pack-data.js"></script>', h, count=1)
        open(os.path.join(out, f), 'w').write(h)
n = sum(len(fs) for _, _, fs in os.walk(out))
print(len(pack), 'icons packed;', n, 'files in snapshot')
