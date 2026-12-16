# Converts the renders to the WebP files the site loads. Falls back to previews for anything not rendered yet.
import os, sys
from PIL import Image
out=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'rooms')
done=[]
for sc in ['living','hall','kitchen','bedroom']:
    for t in ['day','night']:
        for kind in ['', '_card']:
            name=f'{sc}_{t}{kind}'
            src=f'out/{name}.png'; final=os.path.exists(src)
            if not final: src=f'out/{name}_pv.png'
            if not os.path.exists(src): src='out/living_night_card_pv.png'
            im=Image.open(src).convert('RGB')
            if kind: im=im.resize((300, 420), Image.LANCZOS)          # light only: it needs no detail
            im.save(f'{out}/{name}.webp', quality=80 if not kind else 70, method=6)
            done.append((name, 'final' if final else 'preview', os.path.getsize(f'{out}/{name}.webp')//1024))
    src=f'out/{sc}_day.png' if os.path.exists(f'out/{sc}_day.png') else f'out/{sc}_day_pv.png'
    im=Image.open(src).convert('RGB'); w=im.width; c=int(w*.2); im=im.crop((c,int(w*.3),w-c,int(w*.3)+w-2*c)).resize((200,200), Image.LANCZOS)
    im.save(f'{out}/{sc}_thumb.webp', quality=78, method=6)
for d in done: print(*d)
