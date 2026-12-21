import numpy as np,sys,json
from PIL import Image
order=[('original','clay'),('clover','brick'),('sky','crochet'),('snow','chrome'),('cobalt','terrazzo'),('lavender','galaxy'),('blossom','holo'),('vip','jelly')]
src,out=sys.argv[1],sys.argv[2];S=160
info=[]
for i,(t,x) in enumerate(order):
  im=Image.open(f'{src}/{t}-{x}.png').convert('RGBA');a=np.array(im)[:,:,3]>8
  w=np.array([ (np.where(r)[0][-1]-np.where(r)[0][0]+1) if r.any() else 0 for r in a])
  mx=w.max();rows=np.where(w>=mx*0.985)[0];cy=rows.mean()
  cols=np.where(a[int(cy)])[0];cx=(cols[0]+cols[-1])/2;r=mx/2
  bg=Image.new('RGBA',im.size,(255,255,255,255));bg.alpha_composite(im)
  box=(cx-r,cy-r,cx+r,cy+r);c=bg.crop(tuple(int(round(v)) for v in box)).convert('RGB').resize((S,S),Image.LANCZOS)
  c.save(f'{out}/tile-{i+1}-{t}-{x}.jpg',quality=86,optimize=False);info.append((t,x,round(cx),round(cy),round(r)))
print(info)
