/* 九州异界（阶段 04）：四大陆80势力(397名将)、121件五色装备数值、兵种与野怪静态数据表 */
(function(root,factory){
 const engine=typeof module==='object'&&module.exports?require('./engine.js'):root.RealmArena;
 const api=factory(engine);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RealmData=api;
})(typeof globalThis==='object'?globalThis:this,function(engine){
'use strict';
const {COMBAT_JOBS,MOUNTS}=engine;
const COLOR_NAMES={1:'白',2:'蓝',3:'紫',4:'金',5:'红'};
const JOB_KEY={w:'warrior',a:'archer',s:'assassin',k:'knight',m:'mage',f:'farmer'};
const jobsOf=s=>!s?null:s==='*'?COMBAT_JOBS:s.split('').map(c=>JOB_KEY[c]);

const GOODS=[
 ['grain','稻米',5,1],['bean','豆腐',8,1],['tea','龙井茶',27,2],['cloth','麻布',17,2],
 ['porcelain','青花瓷',74,3],['silk','锦缎',100,3],['jade','玉簪',76,3],['goldcomb','金梳',144,4]
].map(([id,name,price,tier])=>({id,name,price,tier}));

const SHOPS=[
 {id:'teahouse',name:'茶肆',price:300,bonus:.02},{id:'bean_mill',name:'豆坊',price:350,bonus:.02},
 {id:'tavern',name:'酒楼',price:600,bonus:.03},{id:'general_store',name:'杂货铺',price:500,bonus:.02},
 {id:'bookstore',name:'书肆',price:800,bonus:.03},{id:'clothier',name:'布庄',price:900,bonus:.03},
 {id:'jeweler',name:'首饰铺',price:1400,bonus:.04},{id:'smithy',name:'铁匠铺',price:1200,bonus:.03},
 {id:'porcelain_shop',name:'瓷器铺',price:1600,bonus:.05}
];

const NON_MOUNT_EQUIP=[
 // 1阶·白装 (普通矿可造/商店可买)
 ['iron_sickle','铁镰','weapon',1,1,{atk:4,work:20},'fw'],['wood_sword','木剑','weapon',1,1,{atk:8},'wks'],
 ['short_blade','短刀','weapon',1,3,{atk:11,speed:2},'ws'],['bamboo_spear','竹枪','weapon',1,3,{atk:12,hp:20},'wk'],
 ['light_bow','木弓','weapon',1,1,{atk:10},'a'],['dagger','短匕','weapon',1,1,{atk:10,crit:.02},'s'],
 ['wood_staff','槐木法杖','weapon',1,1,{int:10,hp:15},'m'],['iron_club','铁棍','weapon',1,8,{atk:18,def:3},'wk'],
 ['coarse_cloth','短褐','armor',1,1,{hp:35,def:2,work:10},''],['linen','布衣','armor',1,1,{hp:50,def:4},''],
 ['tunic','劲装','armor',1,8,{hp:80,def:6,speed:3},''],['headband','束发巾','accessory',1,1,{atk:3,work:15},''],
 ['cloth_wrap','布巾','accessory',1,1,{hp:30,def:2},''],['face_mask','面巾','accessory',1,5,{atk:6,crit:.02},'sa'],
 ['straw_hat','斗笠','accessory',1,5,{hp:45,def:4,work:12},''],['bamboo_hat','竹笠','accessory',1,10,{hp:65,def:5,speed:2},''],
 ['hairpin','发簪','accessory',1,10,{int:6,work:15},'maf'],
 // 2阶·蓝装 (普通矿打造封顶/商店可买)
 ['iron_axe','铁斧','weapon',2,15,{atk:36,hp:40},'wk'],['iron_blade','环首刀','weapon',2,15,{atk:34,crit:.02},'wks'],
 ['long_sabre','长刀','weapon',2,25,{atk:52,hp:50},'wk'],['spear','铁枪','weapon',2,18,{atk:40,def:6},'wk'],
 ['long_spear','长枪','weapon',2,28,{atk:58,hp:70},'wk'],['comp_bow','复合弓','weapon',2,20,{atk:46,crit:.03},'a'],
 ['horn_bow','角弓','weapon',2,30,{atk:65,crit:.04},'a'],['musket','火铳','weapon',2,25,{atk:55,int:22},'am'],
 ['long_musket','长铳','weapon',2,38,{atk:78,int:32,crit:.03},'am'],['iron_claw','铁爪','weapon',2,24,{atk:48,crit:.05,speed:4},'sw'],
 ['leather','皮甲','armor',2,15,{hp:130,def:12},''],['light_armor','轻甲','armor',2,25,{hp:200,def:18,speed:4},''],
 ['iron_breast','铁胸甲','armor',2,35,{hp:300,def:28},'wk'],['heart_mirror','护心镜','accessory',2,18,{hp:110,def:12},''],
 ['felt_hat','毡帽','accessory',2,16,{hp:95,def:8,work:25},''],['jade_ring','玉环','accessory',2,20,{atk:12,int:10,crit:.04,work:30},''],
 ['forehead_guard','铁额甲','accessory',2,32,{hp:150,def:16,atk:10},'wk'],
 // 3阶·紫装 (需秘银+灵木兽皮打造或掉落)
 ['steel_sword','精钢剑','weapon',3,45,{atk:105,crit:.04},'wks'],['mo_blade','陌刀','weapon',3,60,{atk:145,hp:180,def:15},'wk'],
 ['hook_spear','钩镰枪','weapon',3,52,{atk:125,crit:.05},'wk'],['twin_spear','双钩枪','weapon',3,68,{atk:155,speed:6},'wks'],
 ['strong_bow','强弓','weapon',3,55,{atk:130,crit:.05},'a'],['volley_gun','连发铳','weapon',3,65,{atk:140,int:55,speed:5},'am'],
 ['crystal_staff','晶石法杖','weapon',3,50,{int:72,hp:140},'m'],['knight_broad','西境骑士阔剑','weapon',3,72,{atk:168,hp:220,def:18},'wk'],
 ['mithril_hammer','矮人秘银战锤','weapon',3,82,{atk:195,def:25},'wk'],['lacquer_armor','漆甲','armor',3,48,{hp:380,def:38},'wka'],
 ['lamellar','札甲','armor',3,60,{hp:480,def:48},'wk'],['chainmail','锁子甲','armor',3,68,{hp:520,def:54},'*'],
 ['night_suit','夜行衣','armor',3,55,{hp:320,def:28,atk:35,crit:.06,speed:10},'sa'],['soft_armor','软甲','armor',3,62,{hp:420,def:40,speed:5},''],
 ['silk_robe','云锦法袍','armor',3,52,{hp:340,def:26,int:48},'m'],['face_visor','护面甲','accessory',3,55,{hp:240,def:26,atk:20},'wk'],
 ['iron_helm','铁胄','accessory',3,70,{hp:320,def:34},'wk'],['official_hat','乌纱帽','accessory',3,58,{int:38,hp:180,work:80},'mfa'],
 // 4阶·金装 (需玄铁金精+魔核龙晶打造或掉落)
 ['horse_chopper','斩马刀','weapon',4,95,{atk:260,hp:320,crit:.06},'wk'],['moon_blade','偃月刀','weapon',4,100,{atk:280,hp:360,def:25},'wk'],
 ['serpent_pike','丈八矛','weapon',4,108,{atk:310,hp:300,crit:.07},'wk'],['carved_bow','雕弓','weapon',4,95,{atk:245,crit:.08},'a'],
 ['jade_bow','穿云弓','weapon',4,115,{atk:295,crit:.10,speed:8},'a'],['shadow_blade','影刃','weapon',4,105,{atk:270,crit:.12,speed:12},'s'],
 ['dragon_spear','蟠龙枪','weapon',4,112,{atk:290,hp:420,def:28},'kw'],['divine_gun','神机铳','weapon',4,110,{atk:265,int:110,crit:.08},'am'],
 ['cannon','火炮','weapon',4,128,{atk:330,int:135},'am'],['arcane_scepter','皇家奥术权杖','weapon',4,105,{int:155,hp:280,crit:.05},'m'],
 ['obsidian_edge','黑曜魔刃','weapon',4,135,{atk:365,crit:.10},'wsk'],['scale_breast','鱼鳞胸甲','armor',4,92,{hp:720,def:72},'wk'],
 ['scale','鱼鳞甲','armor',4,102,{hp:840,def:82},'wka'],['bright','明光甲','armor',4,112,{hp:980,def:96},'wk'],
 ['dark_lacquer','玄漆甲','armor',4,120,{hp:920,def:88,atk:55},'wks'],['heavy_plate','重铠','armor',4,130,{hp:1180,def:118},'wk'],
 ['steel_soft','精钢软甲','armor',4,115,{hp:760,def:68,speed:10,crit:.05},'asm'],['templar_plate','圣殿十字重铠','armor',4,105,{hp:1050,def:102,int:30},'kw'],
 ['bone_plate','亡灵骨甲','armor',4,138,{hp:1120,def:108,atk:75},'wks'],['talisman','镇魂符','accessory',4,100,{int:95,atk:65,hp:320},''],
 ['warlord_crest','霸王金冠','accessory',4,125,{atk:110,hp:420,def:35,crit:.06},'*'],
 // 5阶·红装 (铁匠铺绝对禁造！仅限秘境兽王/击败名将/收服名将/四大BOSS获取)
 ['dragon_sword','龙渊剑','weapon',5,150,{atk:520,hp:500,crit:.12},'wks'],['flame_cannon','烈焰炮','weapon',5,155,{atk:540,int:240,crit:.10},'am'],
 ['star_staff','陨星法杖','weapon',5,165,{int:340,hp:550,crit:.10},'m'],['fangtian_halberd','方天画戟','weapon',5,45,{atk:460,hp:480,crit:.14},'wk'],
 ['green_dragon_blade','青龙偃月刀','weapon',5,45,{atk:450,hp:560,def:40},'wk'],['gentian_spear','龙胆亮银枪','weapon',5,45,{atk:430,hp:450,speed:18,crit:.12},'kws'],
 ['bagua_fan','八卦羽扇','weapon',5,45,{int:290,hp:420,speed:12},'m'],['sunfall_bow','万石落日弓','weapon',5,45,{atk:440,crit:.15},'a'],
 ['excalibur','誓约胜利圣剑','weapon',5,95,{atk:510,hp:700,def:55},'kw'],['starfall_bow','银月星落神弓','weapon',5,90,{atk:490,crit:.16,speed:16},'a'],
 ['eternal_codex','永恒奥术法典','weapon',5,95,{int:320,hp:500,def:30},'m'],['frostmourne','霜叹冥王剑','weapon',5,145,{atk:580,int:140,hp:650},'wk'],
 ['blood_rose_daggers','鲜血蔷薇双刺','weapon',5,140,{atk:550,crit:.20,speed:22},'s'],['longinus','弑神朗基努斯枪','weapon',5,180,{atk:660,hp:850,crit:.15},'kw'],
 ['void_god_blade','星蚀创世神刃','weapon',5,190,{atk:720,int:360,hp:900,crit:.18,speed:20},'*'],
 ['black_iron','玄铁甲','armor',5,155,{hp:1850,def:190},'wk'],['black_soft','玄铁软甲','armor',5,155,{hp:1350,def:130,speed:18,crit:.08},'asm'],
 ['auspicious_robe','瑞兽衣','armor',5,160,{hp:1500,def:145,int:160,work:200},''],['dragon_scale_mail','红莲逆鳞龙铠','armor',5,145,{hp:1950,def:180,int:120},'wkm'],
 ['imperial_seal','天命玉印','accessory',5,170,{atk:220,int:180,hp:650,crit:.15,work:250},'']
].map(([id,name,slot,rarity,level,stats,j])=>[id,name,slot,rarity,level,stats,jobsOf(j)]);

const MOUNT_EQUIP=Object.entries(MOUNTS).map(([id,m])=>{
 const stats={};for(const k of ['hp','atk','int','def','crit','speed','work'])if(m[k])stats[k]=m[k];
 return [id,m.name,'mount',m.rarity,m.level,stats,m.jobs||null];
});

const EQUIPMENT=[...NON_MOUNT_EQUIP,...MOUNT_EQUIP].map(([id,name,slot,rarity,level,stats,jobs])=>({
 id,name,slot,rarity,color:COLOR_NAMES[rarity],level,stats,jobs,
 forgeable:rarity<=4&&slot!=='mount',shoppable:rarity<=2&&slot!=='mount',
 price:Math.round(80*rarity*rarity+level*14)
}));

const BASE_TROOPS={
 infantry:{id:'infantry',name:'盾步营',leaderJob:'warrior',atk:10,hp:55,counters:['cavalry','assassin'],weakTo:['arcane']},
 archer:{id:'archer',name:'神射营',leaderJob:'archer',atk:13,hp:36,counters:['assassin','arcane'],weakTo:['cavalry','infantry']},
 assassin:{id:'assassin',name:'影袭营',leaderJob:'assassin',atk:16,hp:30,counters:['arcane','archer'],weakTo:['infantry']},
 cavalry:{id:'cavalry',name:'重骑营',leaderJob:'knight',atk:15,hp:46,counters:['archer','arcane'],weakTo:['infantry']},
 arcane:{id:'arcane',name:'神机秘法营',leaderJob:'mage',atk:18,hp:28,counters:['infantry'],weakTo:['cavalry','assassin']}
};

const SPECIAL_TROOPS={
 xianzheng:{id:'xianzheng',name:'陷阵重步',base:'infantry',map:'east',factionId:'east_18',power:1.28,trait:'last_stand'},
 xiliang_cav:{id:'xiliang_cav',name:'西凉铁骑',base:'cavalry',map:'east',factionId:'east_14',power:1.26,trait:'armor_pierce'},
 rattan_inf:{id:'rattan_inf',name:'南蛮藤甲兵',base:'infantry',map:'east',factionId:'east_9',power:1.22,trait:'rattan'},
 repeating_xbow:{id:'repeating_xbow',name:'元戎连弩营',base:'archer',map:'east',factionId:'east_16',power:1.26,trait:'volley'},
 divine_musket:{id:'divine_musket',name:'神机火铳营',base:'arcane',map:'east',factionId:'east_19',power:1.28,trait:'firearm'},
 mithril_guard:{id:'mithril_guard',name:'秘银重锤盾卫',base:'infantry',map:'west',factionId:'west_10',power:1.34,trait:'thorns'},
 wind_elf:{id:'wind_elf',name:'逐风精灵神射',base:'archer',map:'west',factionId:'west_11',power:1.34,trait:'longbow'},
 templar_cav:{id:'templar_cav',name:'圣殿重装骑士',base:'cavalry',map:'west',factionId:'west_18',power:1.36,trait:'holy_shield'},
 royal_mage:{id:'royal_mage',name:'皇家奥术魔导团',base:'arcane',map:'west',factionId:'west_13',power:1.36,trait:'frost_aoe'},
 undead_guard:{id:'undead_guard',name:'不死骸骨卫',base:'infantry',map:'abyss',factionId:'abyss_17',power:1.42,trait:'undying'},
 vampire_blade:{id:'vampire_blade',name:'血族夜魔刺客',base:'assassin',map:'abyss',factionId:'abyss_7',power:1.42,trait:'lifesteal'},
 dragon_berserker:{id:'dragon_berserker',name:'龙血狂战团',base:'infantry',map:'abyss',factionId:'abyss_14',power:1.45,trait:'fire_burn'},
 sky_griffin:{id:'sky_griffin',name:'天穹狮鹫空骑',base:'cavalry',map:'sky',factionId:'sky_8',power:1.52,trait:'flying'},
 valkyrie:{id:'valkyrie',name:'女武神圣卫',base:'cavalry',map:'sky',factionId:'sky_13',power:1.54,trait:'battle_heal'},
 peerless_spirit:{id:'peerless_spirit',name:'无双神卫',base:'infantry',map:'sky',factionId:'sky_18',power:1.58,trait:'peerless'},
 star_cannon:{id:'star_cannon',name:'星界裁决魔导炮',base:'arcane',map:'sky',factionId:'sky_19',power:1.62,trait:'orbital'}
};

const MAPS=[
 {id:'east',aliases:['zhongyuan'],name:'东境诸国',min:1,max:50,boss:'震岳裂地兽·穷奇',bossJob:'warrior',bossBase:{hp:950,atk:70,def:12},bossDrop:'fire_qilin',biomes:['翠竹林','古栈道','废弃烽火台','大江渡口']},
 {id:'west',aliases:['north'],name:'西境诸王国',min:51,max:100,boss:'霜冠铁甲泰坦',bossJob:'knight',bossBase:{hp:1700,atk:85,def:40,speed:68},bossMount:'warhorse',bossDrop:'excalibur',biomes:['骑士古战场','秘法藏书馆','迷雾精灵森','河湾石桥']},
 {id:'abyss',aliases:[],name:'暗渊大陆',min:101,max:150,boss:'深渊红莲古龙',bossJob:'mage',bossBase:{hp:2100,int:145,def:22},bossDrop:'dragon_scale_mail',biomes:['熔岩铁索桥','巨龙骸骨坑','黑曜石血祭坛','地心火湖']},
 {id:'sky',aliases:['void'],name:'失落天域',min:151,max:200,boss:'星蚀创世神君',bossJob:'assassin',bossBase:{hp:2800,atk:280,crit:.22,def:28,speed:92},bossDrop:'void_god_blade',biomes:['云海彩虹桥','坠落星舰遗迹','圣光通天阶','时空乱流裂隙']}
];

const SIGNATURE_REWARDS={
 '吕布':'fangtian_halberd','高顺':'red_hare','关羽':'green_dragon_blade','赵云':'gentian_spear',
 '诸葛亮':'bagua_fan','黄忠':'sunfall_bow','曹操':'jueying','张辽':'dragon_sword',
 '亚瑟·狮心王':'excalibur','希尔瓦娜·银月':'starfall_bow','梅林·大贤者':'eternal_codex',
 '阿尔萨斯·巫妖王':'frostmourne','德古拉·夜王':'blood_rose_daggers','耐萨里奥·黑龙王':'dragon_scale_mail',
 '神·吕布':'longinus','宙斯·至高神王':'imperial_seal'
};

const RAW_FACTIONS={
 east:[
  ['黄巾残党','张角:m,管亥:w',{food:18,tax:120}],
  ['黑山贼寨','张燕:s,眭固:w',{wood:16,iron:12,tax:130}],
  ['白波山谷','杨奉:w,韩暹:a',{wood:18,cloth:14,tax:135}],
  ['江夏水寨','黄祖:a,苏飞:w',{food:30,tax:150},{unlocksPaddy:true}],
  ['宛城军','张绣:k,贾诩:m,胡车儿:s',{iron:20,tax:210}],
  ['北海郡','孔融:m,太史慈:a,武安国:w',{food:24,cloth:16,tax:220}],
  ['徐州城','陶谦:m,糜竺:a,曹豹:w',{food:28,tax:300,taxBonus:.10}],
  ['寿春仲家军','袁术:w,纪灵:k,张勋:a',{tax:340,cloth:18}],
  ['西凉前哨','华雄:k,李傕:w,郭汜:s',{iron:22,mithril:1,tax:260}],
  ['南蛮藤甲营','孟获:w,祝融:s,兀突骨:w',{spirit_mat:2,wood:24,tax:280},{specialTroop:'rattan_inf'}],
  ['汉中天师道','张鲁:m,阎圃:m,杨任:a',{spirit_mat:2,food:26,tax:290}],
  ['荆襄水陆军','刘表:m,文聘:w,蔡瑁:a,霍峻:w',{food:38,wood:20,tax:360}],
  ['幽州白马骑','公孙瓒:k,田豫:w,严纲:k',{mithril:2,iron:22,tax:330}],
  ['河北袁氏本阵','袁绍:w,颜良:k,文丑:k,田丰:m,沮授:m',{food:40,iron:25,tax:450}],
  ['西凉铁骑团','马超:k,庞德:k,马岱:k,韩遂:w',{mithril:3,iron:28,tax:480},{specialTroop:'xiliang_cav'}],
  ['江东孙氏水师','孙权:w,周瑜:m,陆逊:m,吕蒙:s,甘宁:s,孙尚香:a',{spirit_mat:3,tax:550,taxBonus:.10},{unlocksPaddy:true}],
  ['西蜀汉室','刘备:w,关羽:k,张飞:w,赵云:k,诸葛亮:m,黄忠:a',{mithril:3,spirit_mat:3,food:45,tax:580},{specialTroop:'repeating_xbow'}],
  ['中原魏武王庭','曹操:w,夏侯惇:k,张辽:k,许褚:w,郭嘉:m,司马懿:m',{mithril:4,iron:35,tax:650}],
  ['虎牢无双军','吕布:k,高顺:w,陈宫:m,貂蝉:s',{mithril:4,spirit_mat:3,tax:620},{unlocksArena:true,specialTroop:'xianzheng'}],
  ['洛阳天子禁军','皇甫嵩:w,朱儁:k,卢植:m,王越:s,史阿:s,童渊:k',{mithril:5,gold_essence:1,tax:900,taxBonus:.10},{specialTroop:'divine_musket'}]
 ],
 west:[
  ['河湾自由佣兵团','雷恩·河湾:w,杰克·铁臂:w,薇拉·迅矢:a',{food:40,tax:520}],
  ['风车谷民兵盟','哈罗德·谷主:w,托马斯·长弓:a,艾琳·牧风:m',{food:55,cloth:25,tax:540}],
  ['黑荆棘盗贼公会','罗宾·黑荆棘:s,维克多·影刃:s,莉娅·夜行:a',{spirit_mat:3,tax:600}],
  ['铜须矮人矿堡','巴林·铜须:w,多林·铁镐:w,格罗姆·碎岩:w',{iron:45,mithril:4,tax:580}],
  ['白鹿公爵领','埃德蒙·白鹿:k,塞德里克:w,克莱尔·银枪:k',{food:45,spirit_mat:3,tax:680}],
  ['双桥河谷伯爵领','瓦尔德·双桥:w,亨利·河卫:a,玛格丽特:m,休·长戟:w',{tax:820,taxBonus:.10}],
  ['鹰巢山石堡','琼恩·鹰巢:k,林恩·破风:a,科尔·石盾:w,布兰·猎鹰:a',{mithril:4,spirit_mat:3,tax:740}],
  ['铁锤苦修院','本尼迪克院长:m,马修·圣锤:w,格蕾丝·祈光:m,卢卡斯·苦修:k',{spirit_mat:4,tax:760}],
  ['红玫瑰骑士团','洛拉斯·玫瑰:k,凯瑟琳·红棘:k,加雷斯·花冠:k,艾伦·金鞍:k',{mithril:4,tax:820}],
  ['翡翠林德鲁伊结社','玛法里奥·翠林:m,伊莉斯·鹿语:a,布洛克·橡心:w,希芙·藤蔓:m',{wood:50,spirit_mat:5,food:45,tax:850}],
  ['秘银山脉矮人王庭','索林·秘银王:w,穆拉丁·山丘:w,弗林特·火炉:w,达格·重砧:k,诺里·钢盾:w',{mithril:7,gold_essence:1,tax:920},{specialTroop:'mithril_guard'}],
  ['银月精灵巡林卫','希尔瓦娜·银月:a,莱戈拉斯·逐风:a,温蕾萨·星弦:a,哈迪尔·林哨:s,艾露恩·月影:m',{spirit_mat:6,wood:45,tax:940},{specialTroop:'wind_elf'}],
  ['星象占星高塔','艾尔文·观星:m,塞莱斯特·星轨:m,奥利弗·天球:m,菲奥娜·彗光:a',{dragon_crystal:1,spirit_mat:4,tax:960}],
  ['紫罗兰皇家魔法学院','安东尼达·院长:m,吉安娜·霜语:m,凯尔·炎阳:m,卡德加·秘法:m,莫德雷·咒术:m',{dragon_crystal:2,spirit_mat:5,tax:1050},{specialTroop:'royal_mage'}],
  ['北方霜狼远征军','拉格纳·霜狼:w,比约恩·铁骨:w,弗蕾亚·冰盾:k,哈拉尔·狂斧:w,埃里克·雪鬃:a',{mithril:5,gold_essence:1,tax:1100}],
  ['暗夜影舞者裁判所','伊芙琳·影舞:s,泽德·无影:s,科沃斯·鸦羽:s,卡特琳·毒刃:s,泰隆·暗锋:s',{gold_essence:2,spirit_mat:4,tax:1150}],
  ['圣光十字审判庭','乌瑟尔·光明:k,贞德·圣旗:k,提里奥·灰烬:w,亚历山大·裁决:k,海伦娜·圣咏:m',{gold_essence:2,dragon_crystal:1,tax:1250}],
  ['奥术至高评议会','梅林·大贤者:m,摩根勒菲:m,薇薇安·湖仙:m,麦迪文·星鸦:m,露西娅·魔典:m',{dragon_crystal:3,tax:1320}],
  ['狮心王庭圆桌骑士团','亚瑟·狮心王:k,兰斯洛特:k,高文·烈日:k,加拉哈德:k,崔斯坦:a,帕西瓦尔:w',{gold_essence:3,mithril:5,tax:1450},{specialTroop:'templar_cav'}],
  ['黄金王都卡美洛联军','查理曼·圣皇:k,罗兰·圣剑:w,齐格飞·屠龙:w,布伦希尔德:k,奥利维耶:s,贝狄威尔:k,桂妮维亚:m',{gold_essence:3,dragon_crystal:3,tax:1800,taxBonus:.10}]
 ],
 abyss:[
  ['灰烬劣魔前哨','拉卡尼休:s,毕须博须:m,灰爪·焦魔:w,火齿·劣魔:a',{iron:60,gold_essence:1,tax:1300}],
  ['腐骨骷髅军团','李奥瑞克·骨王:w,碎颅·骸将:w,枯骨·冥弓:a,白骨·魂卫:k',{mithril:6,dragon_crystal:1,tax:1350}],
  ['熔火恶犬巢群','玛格玛·犬王:s,焦喉·火猎:s,赤牙·裂爪:w,焰尾·狂犬:a',{spirit_mat:7,gold_essence:1,tax:1380}],
  ['黑沼毒巫教派','祖尔·毒沼:m,莫甘娜·腐咒:m,维萨斯·蛇影:s,赫卡·冥蛊:a',{dragon_crystal:2,spirit_mat:6,tax:1420}],
  ['叹息哭墙幽灵堡','班西·哀嚎女王:m,魅影·格雷:s,缚魂·诺克:m,寒怨·索拉:a,虚灵·卡斯:s',{dragon_crystal:2,tax:1520}],
  ['瘟疫缝合怪工坊','帕奇维克:w,格罗布鲁斯:w,普崔塞德:m,腐面·诺特:w,烂肠·费尔:w',{gold_essence:2,spirit_mat:6,tax:1580}],
  ['黑锋死亡骑士营','达里安·黑锋:k,萨萨里安:k,科尔迪拉:k,奥尔巴兹:w,瑞文戴尔男爵:k',{gold_essence:3,mithril:6,tax:1680}],
  ['鲜血蔷薇血族庄园','德古拉·夜王:s,卡蜜拉·血蔷薇:s,阿卡多·猩红:a,瑟琳娜·血月:s,瓦伦丁·夜爵:m',{dragon_crystal:3,tax:1850,taxBonus:.10},{specialTroop:'vampire_blade'}],
  ['巫妖命匣冥塔','克尔苏加德:m,纳克萨·霜魂:m,拉斯·霜语:m,玛尔甘·冥火:m,瑟尔·骨匣:a',{dragon_crystal:4,tax:1780}],
  ['硫磺火雨祭坛','阿兹莫丹·罪王:m,贝利亚·谎言:m,萨麦尔·硫火:w,亚巴顿·焚天:k,玛门·贪焰:s',{gold_essence:3,dragon_crystal:2,tax:1900}],
  ['黑曜石石像鬼军团','加戈尔·黑曜:w,石翼·格鲁:k,岩爪·巴萨:s,暗石·摩洛:w,碎碑·塔尔:a',{gold_essence:4,iron:80,tax:1950}],
  ['魅魔幻影剧场','莉莉丝·幻魅:s,莫莉卡·夜梦:m,莎布·迷心:s,伊什塔·魅影:a,维纳·暗香:m',{dragon_crystal:3,tax:2100,taxBonus:.10}],
  ['赤铁地狱火熔炉','赫菲斯·魔匠:w,伊格尼·熔铁:w,沃坎·赤锤:w,萨弗隆·火砧:k,戈尔·铁焰:w,巴洛克·铸魔:m',{gold_essence:5,mithril:8,tax:2050}],
  ['深渊狂战魔角斗场','格罗姆·血吼:w,卡尔加·碎骨:w,玛诺洛斯·狂魔:w,布鲁塔卢斯:w,屠夫·阿兹加:w,雷克萨·魔刃:s',{gold_essence:4,dragon_crystal:2,tax:2150}],
  ['红莲龙裔氏族','瓦拉斯塔·红莲:w,伊格尼尔·炎龙:m,斯卡萨·赤鳞:k,希瓦娜·龙血:w,达克·龙枪:k,弗莱娅·火翼:a',{gold_essence:4,dragon_crystal:4,tax:2300},{specialTroop:'dragon_berserker'}],
  ['恐惧魔王暗影议会','玛尔加尼斯:s,提克迪奥斯:m,巴纳扎尔:m,瓦里玛萨斯:s,安纳塞隆:m,梅菲斯托·暗王:m',{dragon_crystal:5,tax:2380}],
  ['炎魔之王熔核卫队','拉格纳罗斯·炎王:m,加尔·熔岩:w,迦顿男爵:m,埃克索图斯:w,焚化者·古雷:w,灰烬·奥拉:a',{gold_essence:5,dragon_crystal:4,tax:2480}],
  ['骸骨君王天灾王座','阿尔萨斯·巫妖王:k,辛达苟萨·霜化身:m,阿努巴拉克:w,萨鲁法尔·死骑:w,兰娜瑟尔:s,法瑞克:k',{gold_essence:5,dragon_crystal:5,tax:2600},{specialTroop:'undead_guard'}],
  ['黑龙王庭禁卫','耐萨里奥·黑龙王:w,奈法利安:m,奥妮克希亚:m,萨贝里安:k,拉希奥·黑鳞:s,维里苟萨:a,诺兹·暗翼:k',{gold_essence:6,dragon_crystal:6,tax:2800}],
  ['万魔殿深渊王座','萨格拉斯·魔帝:w,基尔加丹:m,阿克蒙德:m,路西法·堕天:k,别西卜·暴食:s,阿斯莫德:a,利维坦·深渊:w,贝希摩斯:w',{gold_essence:7,dragon_crystal:7,tax:3200,taxBonus:.10}]
 ],
 sky:[
  ['风灵翼人斥候营','迦楼罗·风翼:a,岚羽·追云:a,希尔芙·风灵:m,捷风·空刃:s,苍羽·巡天:a',{spirit_mat:10,gold_essence:3,tax:2800}],
  ['破碎云梯守墓傀儡','阿尔法·云卫:w,欧米茄·石像:w,塔罗斯·铜巨人:w,戈仑·星岩:k,科洛斯·巨兵:w',{gold_essence:5,mithril:10,tax:2900}],
  ['失落方舟发条卫队','诺亚·方舟长:a,齿轮·克洛克:w,蒸汽·瓦特:m,发条·奥莉:a,核心·特斯拉:m',{gold_essence:5,dragon_crystal:3,tax:3000}],
  ['星尘流亡者营地','凯撒·星尘:w,维吉尔·裂空:s,但丁·逐星:w,尼禄·煌刃:w,翠西·雷光:a',{dragon_crystal:4,gold_essence:4,tax:3100}],
  ['太阳金字塔空岛','阿蒙·拉神官:m,荷鲁斯·天鹰:k,阿努比斯·冥衡:s,巴斯特·日冕:s,图特·圣书:m,塞特·沙暴:w',{gold_essence:5,dragon_crystal:5,tax:3400,taxBonus:.10}],
  ['时间沙漏秘境','克洛诺·时主:m,诺恩·命运:m,摩伊拉·纺时:a,艾昂·永劫:k,凯洛斯·瞬光:s,瑞亚·流年:m',{dragon_crystal:6,tax:3450}],
  ['雷霆风暴神庙','托尔·雷神:w,因陀罗·帝释:a,建御雷·神鸣:w,拉姆·电光:m,佩伦·震天:w,希芙·金雷:k',{gold_essence:6,dragon_crystal:5,tax:3550}],
  ['月影女神神殿','阿尔忒弥斯:a,塞勒涅·满月:m,嫦娥·太阴:m,赫卡忒·月魄:m,辛西娅·银辉:a,菲比·清光:a',{dragon_crystal:6,spirit_mat:10,tax:3650}],
  ['黄金狮鹫天空骑士团','格里芬·天帅:k,奥罗拉·金翼:k,圣枪·朗斯:k,苍穹·瓦伦:k,耀光·塞西尔:k,飞羽·迪恩:a',{gold_essence:7,dragon_crystal:5,tax:3800},{specialTroop:'sky_griffin'}],
  ['星界奥术中枢','索尔·铸星师:m,瑞兹·符文主:m,泽拉斯·星核:m,维克托·光械:m,辛德拉·星轨:m,奥莉安·球灵:m',{dragon_crystal:8,tax:3950}],
  ['天罚裁决圣堂','泰瑞尔·正义:k,英普瑞斯·勇气:w,奥莉尔·希望:m,伊瑟瑞尔·命运:m,马萨伊尔·智天使:s,凯尔·审判:k',{gold_essence:7,dragon_crystal:6,tax:4100}],
  ['虚空幻影猎手盟','卡萨丁·虚空:s,卡莎·猎星:a,螳螂·掠空:s,泽拉图·暗星:s,塔萨达·星灵:m,阿塔尼斯:w',{dragon_crystal:7,gold_essence:6,tax:4200}],
  ['六翼炽天使先锋庭','萨拉弗·炽翼:k,智天使·基路伯:m,座天使·奥法尼:w,主天使·多米尼:k,力天使·瓦图斯:w,能天使·鲍尔斯:a,权天使·普林斯:m',{gold_essence:8,dragon_crystal:7,tax:4400}],
  ['瓦尔基里英灵殿','蕾娜斯·女武神:k,希格露恩:k,丝卡蒂·冬神:a,弗丽嘉·神后:m,海姆达尔:w,提尔·战神:w,巴德尔·光明:m',{gold_essence:8,dragon_crystal:8,tax:4600},{specialTroop:'valkyrie'}],
  ['次元裂隙观测所','帕路奇亚·空主:m,帝牙卢卡·时王:k,艾克·裂界:s,希里·时空女皇:s,奇异·维山帝:m,观察者·乌阿图:m,莫比乌斯:a',{dragon_crystal:9,gold_essence:7,tax:4750}],
  ['混沌星蚀教团','奈亚拉·混沌:s,哈斯塔·黄衣:m,阿撒托·盲痴:m,莎布·黑山羊:w,犹格·门之主:m,克苏鲁·星渊:w,达贡·深星:w',{dragon_crystal:10,gold_essence:8,tax:4900}],
  ['黄昏诸神遗族','奥丁·神王:k,洛基·诡神:s,芬里尔·吞日:s,耶梦加得:m,海拉·冥后:m,苏尔特尔·暮火:w,弗雷·丰饶:k',{gold_essence:9,dragon_crystal:9,tax:5100}],
  ['创世铸星泰坦殿','阿曼苏尔·父神:m,萨格·万神:w,诺甘农·秘典:m,卡兹格罗斯:w,高戈奈斯:a,艾欧娜·生命:m,阿格拉玛:w,普罗米修斯:m',{gold_essence:10,dragon_crystal:10,tax:5400,taxBonus:.10}],
  ['东方无双英灵神殿','神·吕布:k,神·关羽:w,神·赵云:k,神·诸葛亮:m,神·周瑜:m,神·张飞:w,神·黄忠:a,神·司马懿:m,神·项羽:w',{gold_essence:11,dragon_crystal:11,tax:5800},{specialTroop:'peerless_spirit'}],
  ['失落天域·永恒圣光塔','米迦勒·天军主:k,加百列·圣音:a,拉斐尔·圣愈:m,乌列尔·神焰:m,梅塔特隆·书吏:m,雅典娜·圣盾:k,阿波罗·耀日:a,波塞冬·星海:w,哈迪斯·星冥:s,宙斯·至高神王:m',{gold_essence:14,dragon_crystal:14,food:120,tax:6800,taxBonus:.10},{specialTroop:'star_cannon'}]
 ]
};

function buildMapGraph(mapId){
 const cols=[[0,1,2,3],[4,5,6,7,8],[9,10,11,12,13],[14,15,16,17,18],[19]];
 const xs=[110,280,465,655,845],coords=[],adj=Array.from({length:20},()=>new Set());
 const link=(a,b)=>{adj[a].add(b);adj[b].add(a);};
 cols.forEach((col,ci)=>{
  col.forEach((idx,ri)=>{
   const y=col.length===1?270:Math.round(75+ri*(390/(col.length-1)));
   coords[idx]={x:xs[ci],y};
   if(ri>0)link(col[ri-1],idx);
  });
  if(ci<cols.length-1){
   const next=cols[ci+1];
   col.forEach((idx,ri)=>{
    const mapped=Math.min(next.length-1,Math.round(ri*(next.length-1)/Math.max(1,col.length-1)));
    link(idx,next[mapped]);
    if(mapped+1<next.length&&col.length<=next.length)link(idx,next[mapped+1]);
   });
  }
 });
 return {coords,neighbors:adj.map(s=>[...s].sort((a,b)=>a-b).map(j=>mapId+'_'+j))};
}

const ARMY_BANDS=[[220,1800],[2000,4800],[5200,10000],[11000,22000]];
const FACTION_TEMPLATES=[];
MAPS.forEach((m,mi)=>{
 const {coords,neighbors}=buildMapGraph(m.id),[minA,maxA]=ARMY_BANDS[mi];
 RAW_FACTIONS[m.id].forEach(([name,heroStr,tribute,extra={}],i)=>{
  const id=m.id+'_'+i,ratio=i/19;
  const level=Math.min(m.max,Math.round(m.min+ratio*(m.max-m.min-2)));
  const maxArmy=Math.round(minA+ratio*(maxA-minA)),army=Math.round(maxArmy*.75);
  const heroes=heroStr.split(',').map((pair,hi)=>{
   const [hName,jk]=pair.split(':'),job=JOB_KEY[jk]||'warrior';
   return {id:id+'_'+hi,name:hName,job,level:Math.min(m.max,level+(hi%3)),signature:SIGNATURE_REWARDS[hName]||null};
  });
  const troopCounts={infantry:0,archer:0,assassin:0,cavalry:0,arcane:0};
  const jobToTroop={warrior:'infantry',archer:'archer',assassin:'assassin',knight:'cavalry',mage:'arcane'};
  heroes.forEach(h=>{troopCounts[jobToTroop[h.job]]+=Math.round(1/heroes.length*100);});
  FACTION_TEMPLATES.push({
   id,name,map:m.id,index:i,entry:i<4,x:coords[i].x,y:coords[i].y,neighbors:neighbors[i],
   level,army,maxArmy,weeklyRecruit:Math.max(15,Math.round(maxArmy*.06)),
   tribute:{food:0,wood:0,iron:0,cloth:0,mithril:0,spirit_mat:0,gold_essence:0,dragon_crystal:0,tax:0,taxBonus:0,...tribute},
   specialTroop:extra.specialTroop||null,unlocksArena:!!extra.unlocksArena,unlocksPaddy:!!extra.unlocksPaddy,
   troopWeights:troopCounts,heroes
  });
 });
});

const WILD_TEMPLATES=[
 {id:'wild_ox',map:'east',name:'卧牛山野牛群',mountDrop:'green_ox',isBoss:false,job:'warrior',minLv:8,maxLv:25},
 {id:'wild_wolf',map:'east',name:'苍原恶狼群',mountDrop:'grey_wolf',isBoss:false,job:'assassin',minLv:15,maxLv:35},
 {id:'wild_tiger',map:'east',name:'翠竹林吊睛猛虎',mountDrop:'fierce_tiger',isBoss:false,job:'assassin',minLv:32,maxLv:48},
 {id:'wild_bear',map:'east',name:'黑风岭铁背巨熊',mountDrop:'war_bear',isBoss:false,job:'warrior',minLv:35,maxLv:49},
 {id:'wild_fire_qilin',map:'east',name:'烈焰山火麒麟',mountDrop:'fire_qilin',isBoss:true,job:'knight',minLv:45,maxLv:50},
 {id:'wild_deer',map:'west',name:'翡翠林幻光鹿群',mountDrop:'spirit_deer',isBoss:false,job:'mage',minLv:55,maxLv:75},
 {id:'wild_panther',map:'west',name:'荆棘谷暗影黑豹',mountDrop:'shadow_panther',isBoss:false,job:'assassin',minLv:62,maxLv:85},
 {id:'wild_rhino',map:'west',name:'河湾铁角重犀',mountDrop:'iron_rhino',isBoss:false,job:'knight',minLv:70,maxLv:92},
 {id:'wild_griffin',map:'west',name:'鹰巢山野生狮鹫群',mountDrop:'griffin',isBoss:false,job:'knight',minLv:85,maxLv:98},
 {id:'wild_unicorn',map:'west',name:'圣林独角兽王',mountDrop:'holy_unicorn',isBoss:true,job:'mage',minLv:92,maxLv:100},
 {id:'wild_mammoth',map:'west',name:'极北霜冠猛犸',mountDrop:'frost_mammoth',isBoss:true,job:'warrior',minLv:95,maxLv:100},
 {id:'wild_cerberus',map:'abyss',name:'焦土双头魔犬群',mountDrop:'cerberus',isBoss:false,job:'assassin',minLv:105,maxLv:128},
 {id:'wild_nightmare',map:'abyss',name:'哭墙黑火梦魇群',mountDrop:'nightmare',isBoss:false,job:'knight',minLv:115,maxLv:138},
 {id:'wild_lizard',map:'abyss',name:'火山口熔核巨蜥',mountDrop:'lava_lizard',isBoss:false,job:'warrior',minLv:125,maxLv:145},
 {id:'wild_bone_dragon',map:'abyss',name:'龙骨坑冰霜骨龙',mountDrop:'frost_bone_dragon',isBoss:true,job:'mage',minLv:140,maxLv:150},
 {id:'wild_demon_dragon',map:'abyss',name:'地心红莲魔龙',mountDrop:'crimson_demon_dragon',isBoss:true,job:'warrior',minLv:145,maxLv:150},
 {id:'wild_pegasus',map:'sky',name:'云海流光天马群',mountDrop:'pegasus',isBoss:false,job:'knight',minLv:155,maxLv:178},
 {id:'wild_mech_lion',map:'sky',name:'遗迹发条黄金巨狮',mountDrop:'mech_lion',isBoss:false,job:'warrior',minLv:162,maxLv:186},
 {id:'wild_thunder_qilin',map:'sky',name:'九霄雷池帝麒麟',mountDrop:'thunder_qilin',isBoss:true,job:'knight',minLv:185,maxLv:200},
 {id:'wild_star_phoenix',map:'sky',name:'星隙涅槃神凰',mountDrop:'star_phoenix',isBoss:true,job:'mage',minLv:190,maxLv:200}
];

return {COLOR_NAMES,GOODS,SHOPS,EQUIPMENT,BASE_TROOPS,SPECIAL_TROOPS,MAPS,SIGNATURE_REWARDS,FACTION_TEMPLATES,WILD_TEMPLATES};
});