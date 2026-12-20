"""Version-locked content patch, supplied by original APK at build time.
Do not redistribute the source APK or extracted game data.
"""
from collections import Counter
import struct

ASSET = 'assets/bin/Data/88a0be1eefb027a4c9f4aad2194579e6'
GOODS = [
 ('豆沙包','蒸制面点，内包红豆馅。'),('红豆汤','以红豆慢火熬煮。'),('桂花糕','米粉与桂花制成的糕点。'),('龙井茶','清香的上等茶叶。'),
 ('豆浆','磨豆煮成的饮品。'),('豆腐干','精制豆腐晒干入味。'),('腐乳','发酵豆腐，佐餐佳品。'),('玉脂豆腐','细嫩清香的精品豆腐。'),
 ('骨汤','慢火熬出的鲜汤。'),('炸春卷','薄皮包馅，油炸酥脆。'),('红烧鱼','以酱汁慢火烧制。'),('八珍席','汇集珍馐的宴席。'),
 ('纸风车','彩纸折成的玩具。'),('泥人','民间手工塑成的小像。'),('木雕瑞兽','匠人精雕的吉祥摆件。'),
 ('年画','木版印制的民间画。'),('话本','流传于市井的故事集。'),('史书','汇录列国兴衰的书籍。'),
 ('麻布','可制衣裳的织物。'),('布衣','日常穿着的衣裳。'),('锦袍','以精美锦缎制成的礼服。'),('霞帔','婚礼所用的华美衣饰。'),
 ('漆碗','施以漆饰的木碗。'),('青瓷瓶','青釉烧制的花瓶。'),('青花瓷','以青花纹样装饰的瓷器。'),('陶俑','烧制而成的小型人俑。'),
 ('镰刀','用于收割的农具。'),('铜铃','清音悠长的铃。'),('铁壶','可烧水煮茶的铁壶。'),('铁锅','经锻打制成的炊具。'),
 ('胭脂','用于妆饰的粉彩。'),('铜镜','打磨光亮的手镜。'),('玉簪','玉石雕制的发簪。'),('金梳','饰以金纹的精致梳子。'),
]
WEAPONS = {23:'铁镰',24:'木剑',25:'短刀',26:'铁斧',27:'环首刀',28:'长刀',29:'精钢剑',30:'陌刀',31:'斩马刀',32:'龙渊剑',33:'竹枪',34:'长枪',35:'钩镰枪',36:'双钩枪',37:'偃月刀',38:'丈八矛',39:'木弓',40:'复合弓',41:'强弓',42:'雕弓',43:'火铳',44:'长铳',45:'连发铳',46:'神机铳',47:'火炮',48:'烈焰炮',49:'铁棍',50:'铁爪',
 66:'驽马',67:'枣红马',68:'乌骓',69:'白龙马',70:'护心镜',71:'皮甲',72:'铁胸甲',73:'鱼鳞胸甲',74:'漆甲',75:'札甲',76:'明光甲',77:'鱼鳞甲',78:'玄漆甲',79:'重铠',80:'玄铁甲',81:'夜行衣',82:'轻甲',83:'锁子甲',84:'软甲',85:'精钢软甲',86:'玄铁软甲',87:'劲装',88:'短褐',89:'瑞兽衣',90:'束发巾',92:'面巾',93:'发簪',94:'布巾',96:'毡帽',98:'斗笠',99:'竹笠',100:'乌纱帽',102:'铁额甲',103:'护面甲',104:'铁胄'}
SHOPS = {108:'茶肆',109:'豆坊',116:'酒楼',117:'杂货铺',118:'书肆',119:'布庄',120:'首饰铺',121:'铁匠铺',122:'瓷器铺'}
SHOP_ITEMS = {9:109,10:116,11:117,12:118,13:119,14:121,15:120,16:122}
EARLY = [24,25,33,39,70,90,92,98]
MIDDLE = [28,34,40,71,81,83,102,104]
LATE = [30,31,37,42,73,77,78,79,85]

def be32(n): return struct.pack('>I',n)
def ube(buf,o): return struct.unpack_from('>I',buf,o)[0]
def ule(buf,o): return struct.unpack_from('<I',buf,o)[0]
def parse_asset(asset):
    base=ube(asset,12)
    assert ube(asset,4)==len(asset) and base==4096 and ube(asset,8)==17
    assert ule(asset,80)==len(asset)-base
    p=base+((4+ule(asset,base)+3)&~3)
    assert asset[base+4:base+7]==b'xls'
    length=ule(asset,p)
    raw=asset[p+4:p+4+length]
    assert len(raw)==length and all(x==0 for x in asset[p+4+length:])
    key=bytes(Counter(raw[i::44]).most_common(1)[0][0]^9 for i in range(44))
    plain=bytes(x^key[i%44] for i,x in enumerate(raw))
    header,body,count=struct.unpack_from('>III',plain)
    assert (header,count)==(1532,40) and header+4+body==len(plain)
    i=12; names=[]
    for _ in range(count):
        n=ube(plain,i);i+=4;names.append(plain[i:i+n].decode());i+=n
    offsets=struct.unpack_from('>'+str(count)+'I',plain,i)
    sizes=struct.unpack_from('>'+str(count)+'I',plain,i+4*count)
    files={}
    cursor=0
    for name,o,n in zip(names,offsets,sizes):
        assert o==cursor and ube(plain,header+4+o)==n
        pos=header+8+o
        files[name]=plain[pos:pos+n]
        cursor+=4+n
    assert cursor==body
    return base,p,key,plain[:header+4],i,files

def pack_asset(original, parsed, files):
    base,p,key,head,index,old=parsed
    head=bytearray(head); offsets=[]; sizes=[]; body=bytearray()
    assert list(files)==list(old)
    for value in files.values():
        offsets.append(len(body));sizes.append(len(value));body+=be32(len(value))+value
    struct.pack_into('>I',head,4,len(body))
    struct.pack_into('>'+str(len(offsets))+'I',head,index,*offsets)
    struct.pack_into('>'+str(len(sizes))+'I',head,index+4*len(offsets),*sizes)
    raw=bytes(x^key[i%44] for i,x in enumerate(head+body))
    out=bytearray(original[:p]);out+=struct.pack('<I',len(raw))+raw
    out+=b'\0'*((-len(out))%4)
    struct.pack_into('>I',out,4,len(out))
    struct.pack_into('<I',out,80,len(out)-base)
    return bytes(out)

def rows(blob):return [s.split('\t') for s in blob.decode('utf-8').split('\r\n')]
def encode(r):return '\r\n'.join('\t'.join(s) for s in r).encode('utf-8')

def patch_asset(asset, details=None):
    parsed=parse_asset(asset)
    files=parsed[-1].copy()
    assert pack_asset(asset,parsed,files)==asset
    report={}
    for lang in ('English','Japanese'):
        pre=lang+'.lproj/'
        def load(n):return rows(files[pre+n+'.txt'])
        def save(n,r):files[pre+n+'.txt']=encode(r)
        ch=load('charas'); assert len(ch)==298 and all(len(x)==37 for x in ch)
        count=0
        for x in ch:
            if x[21]!='-1,-1,-1,-1':count+=1;x[21]='-1,-1,-1,-1'
        # Keep the four-entry skill array and old 48 definitions for stable indices.
        # Other columns (especially equipment, IDs, sprites) deliberately untouched.
        save('charas',ch)
        it=load('items');assert len(it)==155 and all(len(x)==36 for x in it)
        for i,(name,desc) in enumerate(GOODS,109):
            assert it[i][1]=='7'
            it[i][0]=name;it[i][-2]='<po=c>'+desc
        for i,name in WEAPONS.items():it[i][0]=name
        for i,shop in SHOP_ITEMS.items():
            it[i][0]=SHOPS[shop];it[i][-2]='建造<co=3366ff>'+SHOPS[shop]+'</co>。'
        save('items',it)
        chips=load('chips')
        for x in chips:
            if x[0].isdigit() and int(x[0]) in SHOPS:x[1]=x[2]=SHOPS[int(x[0])]
        save('chips',chips)
        lords=load('lords');assert len(lords)==56
        reward_count=0;growth_count=0
        for j,x in enumerate(lords):
            if (j>0 and x[3]=='1') or x[3]=='4':
                # Existing award list uses item-id,count pairs; keep all prerequisites and rewards.
                ini,maximum,years,curve=map(int,x[11].split(','))
                pool=EARLY if maximum<1000 else MIDDLE if maximum<1700 else LATE
                awards=x[12].split('&') if x[12] else []
                ids={int(a.split(',')[0]) for a in awards}
                equip=next(v for v in pool[j%len(pool):]+pool[:j%len(pool)] if v not in ids)
                x[12]='&'.join(awards+[f'{equip},1'])
                reward_count+=1
                if x[3]=='1':
                    # UpdatePower calls Graph.Easing(initial, maximum, duration, year-1, curve).
                    x[11]=','.join(map(str,[(ini*115+99)//100,(maximum*120+99)//100,max(1,(years*3+3)//4),curve]))
                    growth_count+=1
        save('lords',lords)
        report[lang]={'characters_cleared':count,'goods':len(GOODS),'equipment_names':len(WEAPONS),'shop_names':len(SHOPS),'extra_reward_groups':reward_count,'faster_factions':growth_count}
    out=pack_asset(asset,parsed,files)
    assert parse_asset(out)[-1]==files
    if details is not None:details.update(report)
    return out
