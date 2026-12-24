import sys,json,base64,urllib.request,urllib.error,time,concurrent.futures as cf
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'gemini-image-gen'))
from generate_image import load_api_key,ENDPOINT,image_part
R=Path(__file__).resolve().parents[1]; SRC=R/'art-src'
KEY=load_api_key()
STYLE=("Original dark storybook fantasy illustration, thick gouache and palette-knife texture, carved woodcut-like shadow shapes, "
"muted ochre, oxblood, slate and verdigris palette with one warm light source. No text, no letters, no signature, no watermark, no frame, no UI. ")
SP=("Single full-body character, entire figure visible head to feet with margin on all sides, standing, three-quarter side view, "
"on a perfectly flat solid pure magenta #FF00FF background, no floor, no cast shadow, no magenta or pink on the character. ")
def H(d): return STYLE+SP+"The character FACES RIGHT. "+d
def M(d): return STYLE+SP+"The creature FACES LEFT. "+d
BG="Wide empty stage for a battle, eye-level view, horizon line at about 45 percent from the top, the lower half is open flat ground with nothing standing on it, no people, no creatures. "
base={
'corrow':H("A broad man-shaped being cast entirely from old bronze with green patina, bald riveted head, calm heavy-lidded face, a jagged crack running from his collarbone to his ribs with faint amber light inside, wearing a worn leather apron and wool cloak, holding a long-handled bell-founder's maul."),
'wick':H("A lean young woman-shaped being made of pale ivory candle wax, wax drips forming her hair with a small live flame burning at the crown of her head, sly expression, soot-black long coat with singed hem, holding a long brass candle-snuffer pole like a spear."),
'sedge':H("A wiry androgynous being woven entirely from dried golden reeds and rush basketwork, narrow watchful face of braided straw, short patched teal travelling cape, bandolier of thread spools, holding two long curved upholstery needles like daggers."),
'vesper':H("A tall elderly woman-shaped being made of translucent smoky blue-green glass, soft golden light held inside her chest, severe kind face, layered grey linen robes, lead-came seams at the joints, holding a staff topped by a plain round lens."),
'husk':M("A gaunt harvest scarecrow of rotten straw and apple branches, a sickle for each hand, a sack head with no face."),
'mirejack':M("A squat hulking creature of wet black mud and drowned roots, wide mouth full of apple pips for teeth, a broken cart wheel stuck in its back."),
'eel':M("A long eel-like creature coiled upright in the air, its translucent body containing a string of small dim lamps, ragged fins like wet paper."),
'tollkeeper':M("A towering hunched giant whose torso is an old bridge gatehouse of mossy stone, a portcullis for a mouth, long arms of chain and timber, carrying an enormous iron collection plate as a shield."),
'ledger':M("A knight whose armour is made of folded ledger pages and sealing wax, no face behind the paper visor, a giant quill lance."),
'moth':M("An elegant thin usher with the head and dusty wings of a grey moth, threadbare oxblood tailcoat, holding a long hooked lamp pole."),
'scale':M("A walking merchant's balance scale of tarnished brass on three spidery legs, two pans holding weeping stone faces."),
'tangle':M("A vast spider-like loom made of broken weaving frames and woven reed limbs, a tired maternal mask of braided straw at the centre, hundreds of loose threads trailing."),
'slaghound':M("A hound of black cooled slag with molten orange cracks, no eyes, jaw like a coal shovel."),
'clapper':M("A huge headless brute of dark iron with a hollow bell for a torso, swinging a bell clapper on a chain."),
'unfinished':M("A half-cast bronze person, one side a smooth beautiful statue, the other side raw sprues, wire armature and clay mould fragments, reaching out."),
'maunder':M("An elderly wizard bell-founder, very tall, stooped, long scorched ochre robe hung with dozens of tiny silent bells, burnt hands, gentle grieving face, white braided beard tucked into his belt, holding a glowing tuning rod."),
'bell':M("A colossal cracked-open black-bronze bell floating upright like a creature, long molten golden light pouring from its mouth, many bronze arms reaching from under its rim, faces of sleeping people in relief on its surface."),
}
bgs={
'bg_orchard':"A flooded autumn apple orchard at dusk, bare trees standing in shallow mirror water, a wide muddy causeway, distant lanterns.",
'bg_bridge':"A broad ancient stone bridge deck in fog above a black river, broken parapets, low amber sun.",
'bg_market':"An abandoned stilt-market square at night, crooked wooden shops with torn oxblood awnings, wet cobbles, hanging unlit lanterns.",
'bg_loom':"Interior of an enormous abandoned weaving hall, thousands of threads stretching from the rafters, shafts of pale light, bare plank floor.",
'bg_slag':"A snowfield of black slag heaps, distant furnace chimneys glowing orange, snow and ash falling, flat ashen ground.",
'bg_foundry':"Interior of a cathedral-sized bell foundry, rivers of molten bronze in channels far behind, gigantic scaffolding around a casting pit, dark flat iron floor.",
'bg_camp':"A small campfire clearing beneath a leaning milestone at night, ring of fallen logs, huge starry sky, distant mountains.",
'bg_title':"EXACTLY FOUR small distant travellers (one, two, three, four, no more) seen from behind on a hill road at dawn, silhouettes well spaced apart, looking toward a far mountain foundry where one huge black bell hangs from scaffolding above the clouds.",
'bg_map':"A hand-painted old map on vellum, no writing at all, showing a winding road from a drowned orchard at left, through a stilt town in the middle, to a mountain foundry at right.",
}
jobs=[]
for k,p in base.items(): jobs.append((k,p,'3:4',None))
for k,p in bgs.items(): jobs.append((k,STYLE+(p if k in('bg_title','bg_map') else BG+p),'16:9',None))
heroes=['corrow','wick','sedge','vesper']
for k in base:
  same="Exactly the same character as the reference image, same design, materials, colours, scale and painting style, same facing direction, whole body visible, same flat solid pure magenta #FF00FF background, no shadow. "
  if k in heroes:
    jobs.append((k+'_atk',same+"New pose: dynamic lunging attack, swinging their weapon forward to the right.",'3:4',k))
    jobs.append((k+'_grd',same+"New pose: braced defensive stance, weapon raised across the body to deflect a blow coming from the right.",'3:4',k))
  else: jobs.append((k+'_atk',same+"New pose: aggressive attack in mid-motion, lunging and striking toward the left.",'3:4',k))
def run(j):
  k,p,asp,ref=j; out=SRC/(k+'.png')
  if out.exists(): return k,'skip'
  parts=([image_part(SRC/(ref+'.png'))] if ref else [])+[{"text":p}]
  body=json.dumps({"contents":[{"parts":parts}],"generationConfig":{"responseModalities":["IMAGE"],"imageConfig":{"aspectRatio":asp}}}).encode()
  err=''
  for a in range(5):
    try:
      d=json.load(urllib.request.urlopen(urllib.request.Request(ENDPOINT,data=body,headers={"Content-Type":"application/json","x-goog-api-key":KEY}),timeout=120))
      for q in d['candidates'][0].get('content',{}).get('parts',[]):
        if q.get('inlineData'): out.write_bytes(base64.b64decode(q['inlineData']['data'])); return k,'ok'
      err='no image'
    except urllib.error.HTTPError as e:
      err=str(e.code)+e.read().decode()[:200]
      if e.code in(400,401,403): break
    except Exception as e: err=type(e).__name__
    time.sleep(4*(a+1))
  return k,'FAIL '+err
only=set(sys.argv[1:])
for phase in (0,1):
  js=[j for j in jobs if bool(j[3])==bool(phase) and (not only or j[0] in only)]
  with cf.ThreadPoolExecutor(5) as ex:
    for r in ex.map(run,js): print(*r,flush=True)
