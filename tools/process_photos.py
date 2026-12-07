"""
Turns the author's supplied photos into web-sized JPEGs and writes the manifest the site reads.
Nothing is filtered, sharpened or upscaled. Photos are only converted, shrunk when wider than 1600px,
and (for two side-by-side collages) split into their separate pictures.

Run from the project root:  python3 tools/process_photos.py <folder-with-the-supplied-photos>
"""
import json, os, sys
from PIL import Image, ImageFilter, ImageOps

SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'client', 'public', 'photos')
os.makedirs(OUT, exist_ok=True)

AUTHOR = 'Supplied by the project author; original source not recorded'
def lodge(name, where=''):
    return f'Marketing photo of {name}{where} (named in the supplied file)'
T180 = [f for f in os.listdir(SRC) if '300x180' in f]

# id, file, crop (l,t,r,b as fractions) or None, focal point, alt text, source, tags
P = [
 ('nakuru', 'lake-nakuru-national-park.jpg', None, '50% 62%', 'Pelicans flying over Lake Nakuru, with buffalo grazing on the shore', AUTHOR, ['safari']),
 ('nakuru-flamingos', 'flamingos-at-lake-Nakuru.webp', None, '50% 55%', 'Flamingos wading in Lake Nakuru, with bare trees behind', AUTHOR, ['safari']),
 ('nakuru-wildlife', 'gazelle-at-lake-nakuru.webp', None, '50% 60%', 'Impala on a track beside Lake Nakuru, with buffalo and flamingos at the water', AUTHOR, ['safari']),
 ('hellsgate', 'Hell_s-Gate.png', None, '50% 62%', 'Zebras grazing below the volcanic cliffs of Hell\u2019s Gate', AUTHOR, []),
 ('hellsgate-valley', 'hells-gate-national-park-with-the-tower-in-the-distance.webp', None, '50% 50%', 'A track winding through the Hell\u2019s Gate valley toward a rock tower', AUTHOR, []),
 ('hellsgate-gorge', 'hell_s-gate-national-park-1.webp', None, '50% 40%', 'Layered orange rock walls of a narrow gorge in Hell\u2019s Gate', AUTHOR, ['hike']),
 ('hellsgate-bike', 'hell-s-gate-national-park-bike-tour.png', None, '50% 60%', 'A cyclist on a gravel track as a giraffe crosses in front', AUTHOR, ['bike']),
 ('hellsgate-hiker', '6a3280f46Ours__Male_hiker_in_Hell-s_Gate_National_Park__Kenya__in_the_dry_season.webp', None, '50% 55%', 'A hiker with arms outstretched in a dry valley under a blue sky', AUTHOR, ['hike']),
 ('hellsgate-landscape', 'Hells-Gate-National-Park-landscape.webp', None, '50% 55%', 'Pale volcanic ground and scrub under storm clouds', AUTHOR, []),
 ('hellsgate-giraffes', T180[0] if T180 else None, None, '50% 40%', 'Giraffes below a tall cliff in Hell\u2019s Gate', AUTHOR, ['safari']),
 ('menengai', 'menengai-crater.webp', None, '50% 45%', 'Aerial view of Menengai Crater, with its green floor and rocky rim', AUTHOR, []),
 ('menengai-escarpment', 'menengai-crater_1.webp', None, '50% 40%', 'A green, layered escarpment on the rim of Menengai Crater', AUTHOR, ['hike']),
 ('naivasha', 'lake-naivasha.jpg', None, '50% 60%', 'Lake Naivasha with acacia trees and a mountain behind', AUTHOR, []),
 ('mara', 'maasai-mara.jpg', None, '50% 50%', 'A safari vehicle among a herd of wildebeest in the Maasai Mara', AUTHOR, ['safari']),
 ('mara-lions', 'maasai-mara_1.jpg', None, '50% 65%', 'Lions resting beside a safari vehicle while guests watch, wildebeest on the plain behind', AUTHOR, ['safari']),
 ('mara-crossing', 'maasai-mara-safari.webp', None, '50% 55%', 'Wildebeest and zebra massed at a river crossing', AUTHOR, ['safari']),
 ('mara-balloons', 'adventures-in-kenya.webp', None, '50% 60%', 'Hot-air balloons rising over a herd of elephants', AUTHOR, ['safari']),
 ('mara-wildebeest', 'dtg-cr3993-kenya-wildebeest-thumbnail.webp', None, '50% 60%', 'A herd of wildebeest running past a safari vehicle', AUTHOR, ['safari']),
 ('kenya', 'mt-kenya.webp', None, '50% 38%', 'The rocky peaks of Mount Kenya above giant lobelia plants', AUTHOR, []),
 ('kenya-nelion', 'kenya_mt-kenya_nelion-at-sunrise.webp', None, '50% 45%', 'An orange rock peak rising above cloud at sunrise', AUTHOR, []),
 ('kenya-shipton', 'mt_kenya_shiptons_camp.webp', None, '50% 45%', 'Snow-streaked peaks above a mountain hut and giant groundsel plants', AUTHOR, ['hike']),
 ('kenya-trek', 'mt_kenya_views.webp', None, '50% 55%', 'A line of hikers crossing green moorland', AUTHOR, ['hike']),
 ('diani', 'diani-beach.jpg', None, '50% 78%', 'A woman walking on white sand beside a palm grove at Diani Beach', AUTHOR, []),
 ('diani-aerial', 'Diani-Beach-Diani-Sea-Lodge.webp', None, '50% 50%', 'Aerial view of a long white beach and turquoise sea', lodge('Diani Sea Lodge'), []),
 ('diani-boat', 'diani-beach-in-kenya.webp', (0, 0, 0.84, 1), '50% 55%', 'A man in a red wrap beside an outrigger boat on a white beach', AUTHOR, []),
 ('diani-cottage', 'Diani-beach-Mombasa-Kenya-aah.webp', None, '50% 55%', 'A beach cottage among palms beside the sea', AUTHOR, ['cottage']),
 ('lamu', 'Lamu.jpg', None, '50% 45%', 'Sun breaking through clouds over the rooftops of Lamu and the sea', AUTHOR, []),
 ('lamu-shela', 'shela-lamu-island-kenya.webp', None, '50% 40%', 'Whitewashed buildings and thatched roofs in Shela village, Lamu', AUTHOR, []),
 ('amboseli-zebras', 'the-best-places-to-visit-in-kenya-zebra-grazing-in-amboseli-national-park.webp', None, '50% 45%', 'Zebras and wildebeest grazing beneath snow-capped Mount Kilimanjaro', AUTHOR, ['safari']),
 ('amboseli-elephants', 'amboseli-kenya-travel-photo-20220114114911507-main-image.webp', None, '50% 55%', 'A family of elephants walking across green plains', AUTHOR, ['safari']),
 ('taita-lodge', 'caption.webp', None, '50% 50%', 'A lodge on stilts beside a waterhole where elephants and zebra drink', lodge('Salt Lick Safari Lodge', ', Taita Hills'), []),
 ('taita-dusk', 'The-Salt-Lick-Safari-Lodge-Experience.webp', None, '50% 50%', 'The stilted lodge at dusk, with elephants below', lodge('Salt Lick Safari Lodge', ', Taita Hills'), []),
 ('samburu-river', 'Sasaab-Lodge-View-of-the-pool.webp', None, '50% 55%', 'A lodge pool above a river bend in dry bush country', lodge('Sasaab Lodge', ', Samburu'), []),
 # examples used for listings that have no photo of their own
 ('safari-cheetah', 'cheetah-on-explorer-kenya-vehicle.webp', None, '50% 35%', 'A cheetah standing on the roof of a safari vehicle at dusk', 'Photo from Explorer Kenya (named in the supplied file)', ['safari']),
 ('safari-elephants', '1134195-4d12a879-d77b-481a-be7c-7087c3d082ef.webp', None, '50% 55%', 'Elephants walking past safari vehicles on a dirt road', AUTHOR, ['safari']),
 ('safari-shoulder', 'safari-traveller-things-to-do-kenya.webp', None, '50% 50%', 'A guide\u2019s view from inside a safari vehicle across a grassy plain', AUTHOR, ['safari']),
 ('safari-giraffe', 'kenya-tourism.webp', None, '50% 60%', 'A lone giraffe walking across golden grassland under a pink sky', AUTHOR, ['safari']),
 ('van-flexivel', 'cream-land-cruiser-4x4-with-pop-up-roof-and-a-guest-boarding-flexivel-kenya-safaris-800w.webp', None, '50% 55%', 'A cream safari Land Cruiser with a pop-up roof', 'Photo from Flexivel Kenya Safaris (named in the supplied file)', []),
 ('van-plate', 'WhatsApp-Image-2024-03-16-at-12_00_33-Copy-1024x576.webp', None, '50% 55%', 'A safari Land Cruiser parked in town', 'Supplied by the project author (WhatsApp image); original source not recorded; number plate blurred for privacy', []),
 ('van-pair', 'kenya-safari-vehicles-bg1.webp', None, '50% 55%', 'A white pop-up van and a green Land Cruiser on dry grass', AUTHOR, []),
 ('minibus-fleet', 'slide-04-general-desktop.webp', None, '40% 55%', 'A row of white and black minibuses', AUTHOR, []),
 ('room-serena-wood', 'serenamountainlodge_mt__Kenya_.webp', (0, 0, 0.495, 1), '50% 50%', 'A wood-panelled guest room with a striped bedspread', lodge('Serena Mountain Lodge', ', Mount Kenya') + '; left half of a two-picture image', []),
 ('room-serena-bed', 'serenamountainlodge_mt__Kenya_.webp', (0.505, 0, 1, 1), '50% 50%', 'A double bed with orange cushions in a wood-panelled room', lodge('Serena Mountain Lodge', ', Mount Kenya') + '; right half of a two-picture image', []),
 ('room-sopa', 'Lake-Mara-Sopa-Lodge3.webp', None, '50% 55%', 'A lodge room with two wooden beds', lodge('Lake Mara Sopa Lodge') + '; location to confirm', []),
 ('camp-tent-a', 'sweetwatersserenacamp_mt__Kenya_.webp', (0, 0, 0.495, 1), '50% 50%', 'A canvas tent room with a double bed and a wardrobe', lodge('Sweetwaters Serena Camp') + '; left half of a two-picture image', []),
 ('camp-tent-b', 'sweetwatersserenacamp_mt__Kenya_.webp', (0.505, 0, 1, 1), '50% 50%', 'The inside of a canvas tent room with a bed and a desk', lodge('Sweetwaters Serena Camp') + '; right half of a two-picture image', []),
 ('camp-suite', 'image1-90-1024x683.webp', None, '50% 50%', 'A tented suite with two canopy beds', AUTHOR, []),
 ('cottage-garden', 'mount-kenya-lodge.webp', None, '50% 60%', 'Thatched lodge cottages around a lawn', AUTHOR, []),
 ('cottage-aerial', 'aberdare-lodge_mt_Kenya_.webp', None, '50% 55%', 'Aerial view of round thatched cottages among gardens', lodge('a lodge near the Aberdares / Mount Kenya'), []),
]

# Number plates of real vehicles are blurred for privacy. Boxes are (left, top, right, bottom) in pixels of the supplied file.
BLUR = {'van-plate': [(12, 178, 68, 231)]}

manifest = {}
for pid, f, crop, pos, alt, source, tags in P:
    if not f or not os.path.exists(os.path.join(SRC, f)):
        print('MISSING', pid, f); continue
    im = ImageOps.exif_transpose(Image.open(os.path.join(SRC, f))).convert('RGB')
    for box in BLUR.get(pid, []):
        region = im.crop(box).filter(ImageFilter.GaussianBlur(7)); im.paste(region, box[:2])
    if crop:
        W, H = im.size; im = im.crop((round(crop[0]*W), round(crop[1]*H), round(crop[2]*W), round(crop[3]*H)))
    if im.width > 1600:
        im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
    full = f'{pid}.jpg'; im.save(os.path.join(OUT, full), 'JPEG', quality=82, optimize=True, progressive=True)
    thumb = full
    if im.width > 800:
        t = im.resize((800, round(im.height * 800 / im.width)), Image.LANCZOS); thumb = f'{pid}-800.jpg'
        t.save(os.path.join(OUT, thumb), 'JPEG', quality=80, optimize=True, progressive=True)
    manifest[pid] = dict(src=f'/photos/{full}', thumb=f'/photos/{thumb}', w=im.width, h=im.height, pos=pos, alt=alt, source=source, tags=tags, file=f)

js = '// Generated by tools/process_photos.py. Edit the script, not this file.\nexport const PHOTOS = ' + json.dumps({k: {kk: vv for kk, vv in v.items() if kk != 'file'} for k, v in manifest.items()}, indent=2, ensure_ascii=False) + ';\n'
open(os.path.join(ROOT, 'client', 'src', 'data', 'photos.js'), 'w').write(js)
json.dump(manifest, open('/tmp/manifest.json', 'w'))
tot = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
print(len(manifest), 'photos written;', len(os.listdir(OUT)), 'files;', tot // 1024, 'KB total')
small = [k for k, v in manifest.items() if v['w'] < 700]
print('narrower than 700px (card and strip use only):', len(small))
