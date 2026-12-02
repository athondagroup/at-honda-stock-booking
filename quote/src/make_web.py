# builds the website version of the quote page: quote/index.html for the AT Honda GitHub Pages site
# (same Supabase login as the AT stock web; quote/gate.js answers window.claude.use(...) from Supabase)
import os, re, sys, json
src, js_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
here = os.path.dirname(os.path.abspath(__file__))
h = open(src, encoding='utf-8').read()
js = open(js_path, encoding='utf-8').read()
ma = open(os.path.join(here, 'make_artifact.py'), encoding='utf-8').read()
shim = ma[ma.index('shim = r"""') + len('shim = r"""'):ma.index('"""', ma.index('shim = r"""') + 12)]
# website: ordinary browser downloads, so drop the anchor-click override (keep the in-page messages)
a = shim.index('  var dlPromise = null;'); b = shim.index('})();\n</script>')
shim = shim[:a] + shim[b:]
top = ma[ma.index('top = """') + len('top = """'):ma.index('"""', ma.index('top = """') + 10)]
# ---- speed (2/12/2569): no Font Awesome runtime (≈1.3 MB script that rewrote every icon) → only the icons this page uses, inline
#      html2canvas loads when a picture is first made (and quietly a few seconds after the page opens)
FA = os.environ.get('FA_SVGS', '/opt/npm-tools/node_modules/@fortawesome/fontawesome-free/svgs/')
def fa_icons(text):
    def svg(kind, name):
        f = os.path.join(FA, kind, name + '.svg')
        if not os.path.exists(f): return None
        t = open(f, encoding='utf-8').read(); vb = re.search(r'viewBox="0 0 (\d+) (\d+)"', t)
        inner = re.sub(r'<!--[\s\S]*?-->', '', t[t.index('>') + 1:t.rindex('</svg>')]).replace(' fill="currentColor"', '')
        return [int(vb.group(1)), int(vb.group(2)), inner]
    names = sorted(set(re.findall(r'fa-([a-z0-9][a-z0-9-]*)', text)) - {'solid', 'regular', 'brands', 'spin', 'fw'})
    sol = {n: svg('solid', n) for n in names}; sol = {k: v for k, v in sol.items() if v}
    reg = {n: svg('regular', n) for n in set(re.findall(r'fa-regular fa-([a-z0-9-]+)', text)) | {'star'}}; reg = {k: v for k, v in reg.items() if v}
    return ('<style>.fai{display:inline-block;height:1em;width:auto;overflow:visible;vertical-align:-.125em;fill:currentColor}'
            '.fa-spin{display:inline-block;animation:fai-spin 2s linear infinite}@keyframes fai-spin{to{transform:rotate(360deg)}}</style>\n'
            '<script>(function(){var S=' + json.dumps(sol, separators=(',', ':')) + ',R=' + json.dumps(reg, separators=(',', ':')) + ';'
            'function draw(el){var c=" "+(el.getAttribute("class")||"")+" ",m=c.match(/ fa-[a-z0-9-]+(?= )/g)||[],reg=/ fa-regular /.test(c),k="";'
            'for(var i=m.length-1;i>=0;i--){var n=m[i].slice(4);if(S[n]||R[n]){k=n;break}}if(!k)return;var key=(reg?"r:":"s:")+k;if(el.__fai===key)return;el.__fai=key;'
            'var d=(reg&&R[k])||S[k]||R[k];el.innerHTML=\'<svg class="fai" viewBox="0 0 \'+d[0]+" "+d[1]+\'" aria-hidden="true">\'+d[2]+"</svg>"}'
            'var Q="i[class*=\\"fa-\\"],span[class*=\\"fa-\\"]";function scan(r){if(r.matches&&r.matches(Q))draw(r);if(r.querySelectorAll)r.querySelectorAll(Q).forEach(draw)}'
            'new MutationObserver(function(ms){ms.forEach(function(x){if(x.type==="attributes")scan(x.target);else x.addedNodes.forEach(function(n){if(n.nodeType===1)scan(n)})})})'
            '.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]});'
            'document.addEventListener("DOMContentLoaded",function(){scan(document.body)})})();</script>\n')
H2C = ('<script>(function(){var u="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",p=null;'
       'function L(){return p||(p=new Promise(function(ok,no){var s=document.createElement("script");s.src=u;s.onload=function(){ok(window.html2canvas)};'
       's.onerror=function(){p=null;s.remove();no(new Error("โหลดตัวสร้างรูปไม่ได้ (เน็ตช้า/หลุด) กดใหม่อีกครั้ง"))};document.head.appendChild(s)}))}'
       'window.html2canvas=function(){var a=arguments;return L().then(function(h){return h.apply(null,a)})};'
       'window.addEventListener("load",function(){setTimeout(function(){L().catch(function(){})},4000)})})();</script>\n')
top = top.replace('<script data-auto-replace-svg="nest" src="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/js/all.min.js"></script>\n', fa_icons(h + js))
top = top.replace('<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>\n', H2C)
top = ('<link rel="preconnect" href="https://gvdqxuupaqqorbszgliq.supabase.co" crossorigin><link rel="preconnect" href="https://unpkg.com" crossorigin>'
       '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' + top)
assert 'font-awesome' not in top and 'html2canvas.min.js"></script>' not in top
head = h[h.index('<style>'):h.index('</head>')]
head = head.replace('<style>', '<style>\n@layer components {', 1).replace('</style>', '}\n</style>', 1)
body = h[h.index('<body>') + len('<body>'):h.index('</body>')]
body = re.sub(r'<script type="text/babel">[\s\S]*?</script>', '', body)
tw_css = open(os.path.join(here, 'tw.css'), encoding='utf-8').read()
cfg = {"url": "https://gvdqxuupaqqorbszgliq.supabase.co", "key": "sb_publishable_K90tJ6lgj_agJijl-IJ87w_r1_b9z6-"}
gate_css = open(os.path.join(here, 'web', 'gate.css'), encoding='utf-8').read()
page = ('<!doctype html>\n<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        '<meta name="theme-color" content="#dc2626"><link rel="icon" href="../icon-192.png"><link rel="apple-touch-icon" href="../icon-192.png">\n'
        + top + '<style>\n' + tw_css + '\n</style>\n<style>' + gate_css + '</style>\n' + shim + '\n' + head + '</head><body>\n<div id="gate" hidden></div>\n' + body
        + '\n<script>window.AT_CONFIG = ' + json.dumps(cfg) + ';</script>\n'
        + '<script>window.__startApp = function () {\n' + js + ("\nwindow.__T = { GRADES_DATA, MODEL_COLORS, OPTION_DATA, RATE_TABLE_MAP, AT_MARGIN_STD, AT_PRIV, AT_FEES, INSURANCE_PREMIUMS, AT_FOC_ITEMS, AT_PRICE_STATUS, getColorPrice };" if os.environ.get('QTEST') else '') + '\n};</script>\n'
        + '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js"></script>\n'
        + '<script src="gate.js"></script>\n</body></html>\n')
# logos embedded as PNG: 256-colour PNGs look the same and are about a quarter of the size
def _small_png(m):
    import base64, io
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert('RGBA')
        b = io.BytesIO(); im.quantize(256, method=Image.Quantize.FASTOCTREE).save(b, 'PNG', optimize=True)
        if len(b.getvalue()) < len(base64.b64decode(m.group(1))): return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
    except Exception: pass
    return m.group(0)
page = re.sub(r'data:image/png;base64,([A-Za-z0-9+/=]{12000,})', _small_png, page)
open(out, 'w', encoding='utf-8').write(page)
print('web page', len(page))
