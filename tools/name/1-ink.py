# Writes the name large and finds the line down the middle of every stroke.
import numpy as np, os
os.makedirs('work/name',exist_ok=True)
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
f=TTFont('node_modules/@fontsource/pinyon-script/files/pinyon-script-latin-400-normal.woff2'); f.flavor=None; f.save('work/name/pinyon.ttf')
S=900; font=ImageFont.truetype('work/name/pinyon.ttf',S); txt='Ankita'
x0,y0,x1,y1=font.getbbox(txt); pad=60; W,H=x1-x0+2*pad,y1-y0+2*pad
im=Image.new('L',(W,H),0); ImageDraw.Draw(im).text((pad-x0,pad-y0),txt,font=font,fill=255); im.save('work/name/name.png'); print(W,H)
from skimage.morphology import skeletonize
m=np.array(im)>128; sk=skeletonize(m); print('ink',m.sum(),'skel',sk.sum())
ov=np.zeros((H,W,3),np.uint8); ov[m]=(70,30,60); ys,xs=np.nonzero(sk)
for d in (-1,0,1):
    for e in (-1,0,1): ov[np.clip(ys+d,0,H-1),np.clip(xs+e,0,W-1)]=(255,160,210)
Image.fromarray(ov).resize((W//2,H//2),Image.LANCZOS).save('work/name/name_sk.png'); np.save('work/name/m.npy',m); np.save('work/name/sk.npy',sk)
