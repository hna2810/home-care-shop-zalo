import re,colorsys,json,shutil,os,sys
sys.stdout.reconfigure(encoding='utf-8')
js=open('v16/assets/index.B1iJBZ1j.module.js',encoding='utf-8').read()
css=open('v16/assets/index-Bokcf4C4.css',encoding='utf-8').read()
T=[('Chăm sóc mẹ & bé bằng thảo mộc, chính hãng từ 2008','Chăm sóc mẹ và bé bằng sản phẩm an lành since 2008'),
   ('Tìm dầu gội, kem bôi, nước tắm bé…','Tìm kem da, dầu gội, sữa tắm'),
   ('"Chính hãng",u.jsx("br",{}),"100%"','"Chính hãng",u.jsx("br",{}),"Home Care"'),
   ('"Thảo mộc",u.jsx("br",{}),"lành tính"','"Tem chống",u.jsx("br",{}),"hàng giả"'),
   ('u.jsx("path",{d:"M5 19C5 10 10 5 19 4.5 19 13.5 14 19 5 19z"}),u.jsx("path",{d:"M5 19c3-4.5 6-7.5 10-10"})',
    'u.jsx("path",{d:"M12 2.5l2.3 2 3-.3.8 2.9 2.7 1.4-1.2 2.8 1.2 2.8-2.7 1.4-.8 2.9-3-.3-2.3 2-2.3-2-3 .3-.8-2.9-2.7-1.4 1.2-2.8-1.2-2.8 2.7-1.4.8-2.9 3 .3z"}),u.jsx("path",{d:"m8.8 12 2.2 2.2 4.2-4.4"})')]
for a,b in T:
    n=js.count(a); assert n==1,(a,n); js=js.replace(a,b)
BR=(104/360)
TEAL=['0a5865','0b5f6d','0b6f80','0e7a8c','0f8597','12899c','14736c','4bbfd2','9ad7df','d9ecf4','e3f5f7','e6f6f4','e6f6f9','f0f9fa','f1fafb']
def tog(h):
    if h=='0e7a8c': return '2c6a17'
    r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]; H,L,S=colorsys.rgb_to_hls(r,g,b)
    S2=min(S,0.64) if L<0.6 else min(S,0.5)
    if h=='4bbfd2': return '2c6a17'
    r,g,b=colorsys.hls_to_rgb(BR,L*0.92 if L<0.6 else L,S2)
    return '%02x%02x%02x'%tuple(round(x*255) for x in (r,g,b))
MAP={h:tog(h) for h in TEAL}
def sub_hex(s):
    def f(m):
        h=m.group(1); full=h.lower()
        return '#'+MAP[full]+(m.group(2) or '') if full in MAP else m.group(0)
    return re.sub(r'#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?\b',f,s)
def sub_rgb(s):
    def f(m):
        h='%02x%02x%02x'%tuple(int(x) for x in m.group(2,3,4))
        if h not in MAP: return m.group(0)
        n=MAP[h]; return m.group(1)+','.join(str(int(n[i:i+2],16)) for i in (0,2,4))
    return re.sub(r'(rgba?\()(\d+),\s*(\d+),\s*(\d+)',f,s)
js2=sub_rgb(sub_hex(js)); css2=sub_rgb(sub_hex(css))
# rgb dạng "r g b / a" của tailwind
def sub_sp(s):
    def f(m):
        h='%02x%02x%02x'%tuple(int(x) for x in m.group(1,2,3))
        if h not in MAP: return m.group(0)
        n=MAP[h]; return 'rgb('+' '.join(str(int(n[i:i+2],16)) for i in (0,2,4))+' '
    return re.sub(r'rgb\((\d+) (\d+) (\d+) ',f,s)
js2=sub_sp(js2); css2=sub_sp(css2)
left=[h for h in TEAL if h in (js2+css2).lower()]
print('map',MAP); print('teal left:',left)
os.makedirs('v17/www/assets',exist_ok=True)
for f in os.listdir('v16/assets'): shutil.copy('v16/assets/'+f,'v17/www/assets/'+f)
open('v17/www/assets/index.B1iJBZ1j.module.js','w',encoding='utf-8').write(js2)
open('v17/www/assets/index-Bokcf4C4.css','w',encoding='utf-8').write(css2)
cfg={"app":{"headerColor":"#2c6a17","hideAndroidBottomNavigationBar":False,"statusBar":"normal","actionBarHidden":True,"title":"Home Care Shop","textColor":{"light":"white","dark":"white"},"hideIOSSafeAreaBottom":False},"pages":[],"listSyncJS":["assets/index.B1iJBZ1j.module.js"],"listAsyncJS":[],"listCSS":["assets/index-Bokcf4C4.css"]}
json.dump(cfg,open('v17/app-config.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
json.dump(cfg,open('v17/www/app-config.json','w',encoding='utf-8'),ensure_ascii=False)
