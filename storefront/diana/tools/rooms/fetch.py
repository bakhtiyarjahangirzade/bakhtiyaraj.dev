import json, os, sys, urllib.request, concurrent.futures as cf
API='https://api.polyhaven.com/files/'
MODELS={'2k':['sofa_03','sofa_02','modern_wooden_cabinet','dining_table','dining_chair_02','modern_coffee_table_01','side_table_01','ClassicNightstand_01','painted_wooden_nightstand','mid_century_lounge_chair','modern_arm_chair_01','painted_wooden_bench','pachira_aquatica_01','potted_plant_01','potted_plant_02','throw_pillows_01','Ottoman_01','coffee_table_round_01','vintage_cabinet_01'],
 '1k':['potted_plant_04','calathea_orbifolia_01','ceramic_vase_01','ceramic_vase_02','ceramic_vase_03','ceramic_vase_04','book_encyclopedia_set_01','decorative_book_set_01','wicker_basket_01','modern_ceiling_lamp_01','brass_pot_01','lemon','wooden_cutting_board','desk_lamp_arm_01','brass_vase_01','side_table_tall_01','wooden_display_shelves_01']}
TEX=['wood_floor','herringbone_parquet','laminate_floor_02','oak_wood_planks','white_plaster_02','painted_plaster_wall','plastered_wall_04','terrazzo_tiles','marble_01','large_floor_tiles_02','rough_linen','wool_boucle','cotton_jersey','waffle_pique_cotton','velour_velvet','oak_veneer_01','walnut_veneer','long_white_tiles','knitted_fleece']
def get(url):
    req=urllib.request.Request(url, headers={'User-Agent':'asset-fetch/1.0'})
    return urllib.request.urlopen(req, timeout=120).read()
jobs=[]
def plan():
    for res,ids in MODELS.items():
        for mid in ids:
            try: d=json.loads(get(API+mid))
            except Exception as e: print('FAIL meta',mid,e); continue
            if 'gltf' not in d: print('NO gltf', mid, list(d.keys())[:6]); continue
            g=d['gltf'].get(res) or d['gltf'].get('1k') or list(d['gltf'].values())[0]; k=g['gltf']
            base=f'assets/models/{mid}'
            jobs.append((k['url'], f'{base}/{mid}.gltf'))
            for rel,v in k['include'].items(): jobs.append((v['url'], f'{base}/{rel}'))
    for tid in TEX:
        try: d=json.loads(get(API+tid))
        except Exception as e: print('FAIL meta',tid,e); continue
        for key,short in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('Displacement','disp')):
            if key in d and '2k' in d[key] and 'jpg' in d[key]['2k']: jobs.append((d[key]['2k']['jpg']['url'], f'assets/tex/{tid}_{short}.jpg'))
def dl(job):
    url,path=job
    if os.path.exists(path) and os.path.getsize(path)>0: return 0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    try:
        data=get(url); open(path,'wb').write(data); return len(data)
    except Exception as e:
        print('FAIL',path,e); return 0
plan(); print('files',len(jobs))
with cf.ThreadPoolExecutor(8) as ex: total=sum(ex.map(dl,jobs))
print('downloaded MB', round(total/1e6,1)); print('DONE')
