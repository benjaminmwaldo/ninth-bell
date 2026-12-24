# Keys magenta out of sprites, trims them, and writes web-sized art plus a manifest of sizes.
from PIL import Image, ImageDraw
import numpy as np, json
from pathlib import Path
R=Path(__file__).resolve().parents[1]; out=R/'client/art'; man={}
def key(p):
    a=np.asarray(Image.open(p).convert('RGB')).astype(float); h,w,_=a.shape
    edge=np.concatenate([a[8:20,20:-20].reshape(-1,3),a[20:-20,8:20].reshape(-1,3),a[20:-20,-20:-8].reshape(-1,3)])
    k=np.median(edge,0)
    # chroma-only distance, so a shaded backdrop still keys
    def ch(v): return np.stack([v[...,0]-v[...,1],v[...,2]-v[...,1]],-1)
    d=np.linalg.norm(ch(a)-ch(k),axis=-1); span=np.linalg.norm(ch(k))
    al=np.clip((d/span-.22)/.3,0,1)
    # unmix the backdrop from soft edges, then clamp any magenta cast that is left
    c=(a-k*(1-al[...,None]))/np.maximum(al[...,None],.15)
    cast=np.clip(np.minimum(c[...,0]-c[...,1],c[...,2]-c[...,1]),0,None)
    c[...,0]-=cast*.9; c[...,2]-=cast*.9
    al[:10]=0; al[-6:]=0; al[:,:6]=0; al[:,-6:]=0
    if al[:,-14:].max(1).mean()>.04: al*=np.clip((w-6-np.arange(w))/(w*.16),0,1)[None,:]  # art that runs off the canvas fades out
    im=Image.fromarray(np.dstack([np.clip(c,0,255),al*255]).astype('uint8'),'RGBA')
    m=al>.5; ys=np.where(m.sum(1)>4)[0]; xs=np.where(m.sum(0)>4)[0]
    return im.crop((max(0,xs[0]-4),max(0,ys[0]-4),min(w,xs[-1]+5),min(h,ys[-1]+5)))
base={}; cards=[]
def trim(im): # drop a flat pale mount around the painting, then take a 4:3 window from the middle
    a=np.asarray(im).astype(float); pale=(a.min(-1)>160)
    ys=np.where(pale.mean(1)<.8)[0]; xs=np.where(pale[ys[0]:ys[-1]+1].mean(0)<.6)[0]; im=im.crop((xs[0]+8,ys[0]+8,xs[-1]-8,ys[-1]-8)); w,h=im.size
    if w/h<4/3: k=int(w*.75); y=int((h-k)*.45); return im.crop((0,y,w,y+k))
    k=int(h*4/3); x=(w-k)//2; return im.crop((x,0,x+k,h))
for p in sorted((R/'art-src').glob('*.png')):
    n=p.stem
    if n.startswith('card_'):
        im=trim(Image.open(p).convert('RGB')); w,h=im.size; im.crop((int(w*.03),int(h*.03),int(w*.95),int(h*.95))).resize((320,240),Image.LANCZOS).save(out/f'{n}.webp',quality=80); cards.append(n)
    elif n.startswith('bg_'):
        im=Image.open(p).convert('RGB'); w,h=im.size
        im=im.crop((int(w*.03),int(h*.03),int(w*.93),int(h*.93))).resize((1600,900),Image.LANCZOS)
        im.save(out/f'{n}.webp',quality=84)
    else:
        im=key(p); im.save(out/f'{n}.webp',quality=86); man[n]=[im.width,im.height]
(out/'sizes.js').write_text('export const SIZES = '+json.dumps(man)+';\n')
names=list(man); W=170; H=200; cols=10
s=Image.new('RGB',(cols*W,((len(names)-1)//cols+1)*H),(96,110,120)); d=ImageDraw.Draw(s)
for i,n in enumerate(names):
    im=Image.open(out/f'{n}.webp'); im.thumbnail((W-6,H-20)); s.paste(im,(i%cols*W+3,i//cols*H+16),im); d.text((i%cols*W+3,i//cols*H+2),n)
s.save(R/'docs/shot-sprites.png')
b=sorted(out.glob('bg_*.webp')); s=Image.new('RGB',(3*560,((len(b)-1)//3+1)*315))
for i,p in enumerate(b): s.paste(Image.open(p).resize((560,315)),(i%3*560,i//3*315))
s.save(R/'docs/shot-bgs.png'); print(len(names),len(b))

s=Image.new('RGB',(12*160,((len(cards)-1)//12+1)*134)); d=ImageDraw.Draw(s)
for i,n in enumerate(cards): s.paste(Image.open(out/f'{n}.webp').resize((160,120)),(i%12*160,i//12*134)); d.text((i%12*160+3,i//12*134+121),n[5:])
s.save(R/'docs/shot-cards.png')
