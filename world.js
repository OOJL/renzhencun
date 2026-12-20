/* 九州异界（阶段 04）：四大陆80势力帝国经营、主城4+1分区、五色锻造、兵种合战与野怪坐骑核心 */
'use strict';
const {Battle,W,H,MAX_LEVEL,COMBAT_JOBS,CLASSES,MOUNTS,SPELLS,canUseMount,derived}=require('./engine.js');
const {COLOR_NAMES,GOODS,SHOPS,EQUIPMENT,BASE_TROOPS,SPECIAL_TROOPS,MAPS,SIGNATURE_REWARDS,FACTION_TEMPLATES,WILD_TEMPLATES}=require('./data.js');

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const byId=Object.fromEntries(EQUIPMENT.map(e=>[e.id,e]));
const FACTION_TPL_BY_ID=Object.fromEntries(FACTION_TEMPLATES.map(f=>[f.id,f]));
const MAP_BY_ID={};
for(const m of MAPS){MAP_BY_ID[m.id]=m;for(const a of (m.aliases||[]))MAP_BY_ID[a]=m;}
const JOBS=[...COMBAT_JOBS];
const stateVersion=4;
const monthOf=day=>Math.floor(Math.max(0,day-1)/30);
const newMonth=day=>({month:monthOf(day),ai:0,challenges:0});
const validInt=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const mapLevel=(m,level)=>clamp(level,m.min,m.max);

function defaultMaterials(){
 return {iron:30,wood:40,cloth:20,gem:0,mithril:0,spirit_mat:0,gold_essence:0,dragon_crystal:0};
}
function defaultCity(){
 return {
  farmlands:2,paddies:0,houses:2,population:4,forgeLevel:2,
  paddyUnlocked:false,arenaUnlocked:false,shops:['teahouse'],farmerZones:{}
 };
}
function defaultArmyPool(){
 return {troops:{infantry:120,archer:60,assassin:0,cavalry:40,arcane:0},unlockedSpecials:[],equippedSpecials:{}};
}
function needXp(level){
 if(!validInt(level,1,MAX_LEVEL))throw Error('invalid level');
 return Math.min(100,level);
}
function baseTrainingCost(level){
 if(!validInt(level,1,MAX_LEVEL))throw Error('invalid level');
 return level===1?0:Math.min(20000,Math.round(100*Math.pow(1.05,level-2)));
}
function xpFor(kind,enemyLevel,heroLevel){
 if(!validInt(enemyLevel,1,MAX_LEVEL)||!validInt(heroLevel,1,MAX_LEVEL))throw Error('invalid level');
 const tier=Math.ceil(enemyLevel/10);
 const values={wild:Math.min(50,tier*3),hero:Math.min(100,tier*8),boss:Math.min(300,tier*25)};
 if(!Object.hasOwn(values,kind))throw Error('invalid XP source');
 const base=values[kind];
 return heroLevel-enemyLevel>30?Math.max(1,Math.floor(base*.25)):base;
}
function migrateSave(s){
 if(s.version===2){
  s.version=3;s.announcements=[];s.pendingChallenge=null;s.monthlyEvents=newMonth(s.day||0);s.productionCursor=0;
  for(const h of (s.heroes||[]))h.xp=h.xp??0;
 }
 if(s.version===3){
  s.version=stateVersion;
  s.materials={...defaultMaterials(),...(s.materials||{})};
  s.food=typeof s.food==='number'&&s.food>=0?Math.floor(s.food):(s.goods?.grain||30);
  s.currentMap=MAP_BY_ID[s.currentMap]?.id||'east';
  s.city={...defaultCity(),...(s.city||{})};
  s.armyPool={...defaultArmyPool(),...(s.armyPool||{})};
  s.redTemper=s.redTemper||{};
  s.defeatedHeroes=s.defeatedHeroes||{};
  s.recruitedHeroes=s.recruitedHeroes||[];
  s.wildEvents=Array.isArray(s.wildEvents)?s.wildEvents:[];
  s.lastWild=s.lastWild||0;
  s.march=s.march||null;
  s.unlockedMaps=Array.isArray(s.unlockedMaps)&&s.unlockedMaps.length?s.unlockedMaps:['east'];
  for(const f of (s.factions||[])){
   const m=MAP_BY_ID[f.map]||MAPS[0];f.map=m.id;
   const tpl=FACTION_TPL_BY_ID[f.id];
   f.level=mapLevel(m,f.level);f.initialLevel=mapLevel(m,f.initialLevel??f.level);
   f.maxArmy=f.maxArmy??tpl?.maxArmy??Math.max(f.army||200,500);
   f.army=Math.min(f.maxArmy,f.army||200);
   f.weeklyRecruit=f.weeklyRecruit??tpl?.weeklyRecruit??30;
   f.neighbors=f.neighbors??tpl?.neighbors??[];
   f.entry=f.entry??tpl?.entry??true;
   f.x=f.x??tpl?.x??200;f.y=f.y??tpl?.y??200;
   f.tribute=f.tribute??tpl?.tribute??{tax:150};
   f.specialTroop=f.specialTroop??tpl?.specialTroop??null;
   f.unlocksArena=f.unlocksArena??tpl?.unlocksArena??false;
   f.unlocksPaddy=f.unlocksPaddy??tpl?.unlocksPaddy??false;
   for(const id of f.heroIds){const h=s.heroes.find(x=>x.id===id);if(h)h.level=mapLevel(m,h.level);}
  }
  for(const stage of Object.values(s.stages||{})){
   const m=MAP_BY_ID[stage.map]||MAPS[0];stage.map=m.id;stage.level=mapLevel(m,stage.level);
  }
 }
}
function validateSave(s){
 if(s.version!==stateVersion)throw Error('unsupported save version');
 if(!validInt(s.cycle,1)||!validInt(s.day)||!validInt(s.gold)||!validInt(s.food)||!validInt(s.randomSeed,0,0xffffffff)||
    !Array.isArray(s.heroes)||!Array.isArray(s.factions)||!s.stages||!s.claims||!s.materials||!s.goods||!s.equipment||!s.market?.stock||!s.city)
  throw Error('invalid campaign save');
 const heroes=new Map();
 for(const h of s.heroes){
  if(heroes.has(h.id)||!CLASSES[h.job]||!validInt(h.level,1,MAX_LEVEL)||!validInt(h.xp)||!h.gear||!Array.isArray(h.learned))throw Error('invalid saved hero');
  heroes.set(h.id,h);
 }
 const seen=new Set();
 for(const f of s.factions){
  const m=MAP_BY_ID[f.map];
  if(!m||seen.has(f.id)||!validInt(f.level,m.min,m.max)||!validInt(f.initialLevel,m.min,m.max)||!Array.isArray(f.heroIds)||typeof f.owned!=='boolean'||!validInt(f.army)||!validInt(f.maxArmy,1)||f.army>f.maxArmy)throw Error('invalid saved faction');
  seen.add(f.id);
  if(new Set(f.heroIds).size!==f.heroIds.length||f.heroIds.some(id=>{const h=heroes.get(id);return !h||h.faction!==f.id||!validInt(h.level,m.min,m.max);}))throw Error('invalid saved faction heroes');
 }
 for(const h of s.heroes){
  const f=s.factions.find(f=>f.id===h.faction);
  const cap=f?MAP_BY_ID[f.map].max:MAX_LEVEL;
  if(f&&(!f.heroIds.includes(h.id)||h.level<MAP_BY_ID[f.map].min))throw Error('invalid saved faction membership');
  if(h.level>=cap?h.xp!==0:h.xp>=needXp(h.level))throw Error('invalid saved XP');
 }
 for(const stage of Object.values(s.stages)){
  const m=MAP_BY_ID[stage.map];if(!m||!validInt(stage.level,m.min,m.max)||!validInt(stage.enemyCount,1,19))throw Error('invalid saved stage');
 }
 if(!Array.isArray(s.announcements)||s.announcements.length>40||s.announcements.some(a=>!validInt(a.day)||a.day>s.day||typeof a.type!=='string'||typeof a.text!=='string'))throw Error('invalid announcements');
 const e=s.monthlyEvents;
 if(!e||e.month!==monthOf(s.day)||!validInt(e.ai,0,3)||!validInt(e.challenges,0,2)||!validInt(s.productionCursor,0,GOODS.length-1))throw Error('invalid monthly or production state');
 const p=s.pendingChallenge;
 if(p!==null){
  const f=s.factions.find(f=>f.id===p?.factionId);
  if(!f||f.owned||!f.heroIds.includes(p.challengerId)||typeof p.id!=='string'||!validInt(p.day,0,s.day)||p.expiresAt!==p.day+15)throw Error('invalid pending challenge');
 }
}

class Campaign{
 constructor(seed=1,saved=null){
  this.seed=seed>>>0;
  if(saved){
   this.state=typeof saved==='string'?JSON.parse(saved):JSON.parse(JSON.stringify(saved));
   migrateSave(this.state);validateSave(this.state);this.seed=this.state.randomSeed>>>0;
  }else this.state={
   version:stateVersion,cycle:1,day:0,timeCarry:0,gold:1500,food:60,
   materials:defaultMaterials(),goods:{},equipment:{},redTemper:{},
   heroes:[],factions:[],claims:{},defeatedHeroes:{},recruitedHeroes:[],
   market:{capacity:100,stock:{},sales:0},city:defaultCity(),armyPool:defaultArmyPool(),
   currentMap:'east',unlockedMaps:['east'],march:null,wildEvents:[],lastWild:0,
   stages:{},lastStage:0,randomSeed:this.seed,announcements:[],pendingChallenge:null,
   monthlyEvents:newMonth(0),productionCursor:0
  };
  this.active=null;this.serial=0;
  this.expireChallenge();this.expireWildEvents();
 }
 rnd(){this.seed=(1664525*this.seed+1013904223)>>>0;this.state.randomSeed=this.seed;return this.seed/4294967296;}
 pick(a){if(!a.length)throw Error('empty pool');return a[Math.floor(this.rnd()*a.length)];}
 save(){return JSON.stringify(this.state);}
 resolveMap(mapId){const m=MAP_BY_ID[mapId];if(!m)throw Error('unknown map');return m;}
 viewMap(mapId){const m=this.resolveMap(mapId);this.state.currentMap=m.id;return m.id;}
 hero(id){const h=this.state.heroes.find(x=>x.id===id);if(!h)throw Error('unknown hero');return h;}
 faction(id){const f=this.state.factions.find(x=>x.id===id);if(!f)throw Error('unknown faction');return f;}
 mapOf(h){const f=this.state.factions.find(f=>f.id===h.faction);return f?MAP_BY_ID[f.map]:null;}
 capOf(h){return this.mapOf(h)?.max??MAX_LEVEL;}
 needXp(level){return needXp(level);}
 busyHeroIds(){
  const s=new Set(this.active?.heroIds||[]);
  for(const id of (this.state.march?.commanderIds||[]))s.add(id);
  return s;
 }
 trainingCost(id){
  const h=this.hero(id);if(h.level>=MAX_LEVEL)return 0;
  const need=needXp(h.level);return Math.ceil(baseTrainingCost(h.level)*(need-h.xp)/need);
 }
 addHero(id,name,job='farmer',level=1,faction='player',extra={}){
  const m=this.mapOf({faction});
  if(this.state.heroes.some(x=>x.id===id)||!CLASSES[job]||!validInt(level,m?.min??1,m?.max??MAX_LEVEL))throw Error('invalid hero');
  const h={id,name,job,level,xp:0,faction,gear:{},learned:job==='mage'?['fire','ice']:[],signature:extra.signature||SIGNATURE_REWARDS[name]||null};
  this.state.heroes.push(h);
  if(faction==='player'&&job==='farmer'&&!this.state.city.farmerZones[id])this.state.city.farmerZones[id]='workshop';
  return h;
 }
 gainXp(id,amount){
  if(!validInt(amount))throw Error('invalid XP award');
  const h=this.hero(id),cap=this.capOf(h),before=h.level;
  if(h.level>=cap){h.xp=0;return {id,level:h.level,xp:0,levels:0};}
  while(h.level<cap){
   const remaining=needXp(h.level)-h.xp;
   if(amount<remaining){h.xp+=amount;break;}
   amount-=remaining;h.level++;h.xp=0;
  }
  if(h.level===cap)h.xp=0;
  if(h.level>before&&h.faction!=='player'){
   const f=this.state.factions.find(f=>f.id===h.faction);if(f)f.level=Math.min(cap,Math.max(f.level,h.level));
  }
  return {id,level:h.level,xp:h.xp,levels:h.level-before};
 }
 trainHero(id){
  const h=this.hero(id);
  if(this.active||this.busyHeroIds().has(id)||h.faction!=='player'||h.level>=MAX_LEVEL)throw Error('cannot train hero');
  const cost=this.trainingCost(id);if(this.state.gold<cost)throw Error('insufficient gold');
  this.state.gold-=cost;h.level++;h.xp=0;return {id,level:h.level,xp:h.xp,cost};
 }
 changeJob(id,job){
  const h=this.hero(id);if(this.active||this.busyHeroIds().has(id)||h.faction!=='player'||!CLASSES[job])throw Error('cannot change job');
  h.job=job;
  if(job==='farmer'&&!this.state.city.farmerZones[id])this.state.city.farmerZones[id]='workshop';
  if(job!=='farmer')delete this.state.city.farmerZones[id];
  for(const [slot,item] of Object.entries(h.gear))if(!this.allowed(h,byId[item]))delete h.gear[slot];
  if(job==='mage'&&!h.learned.length)h.learned=['fire','ice'];
  return h;
 }
 // 主城分区人员与建筑管理
 assignFarmerZone(heroId,zone){
  const h=this.hero(heroId);
  if(h.faction!=='player'||h.job!=='farmer'||!['farm','workshop'].includes(zone))throw Error('invalid farmer zone');
  this.state.city.farmerZones[heroId]=zone;return zone;
 }
 getCityZones(){
  const players=this.state.heroes.filter(h=>h.faction==='player');
  const residence=players.filter(h=>h.job!=='farmer').map(h=>h.id);
  const farm=players.filter(h=>h.job==='farmer'&&this.state.city.farmerZones[h.id]==='farm').map(h=>h.id);
  const workshop=players.filter(h=>h.job==='farmer'&&this.state.city.farmerZones[h.id]!=='farm').map(h=>h.id);
  return {
   residence,farm,workshop,
   market:{shops:[...this.state.city.shops],stock:{...this.state.market.stock},taxMultiplier:this.taxMultiplier()},
   arena:{unlocked:this.state.city.arenaUnlocked}
  };
 }
 buildFarm(kind='farmland',count=1){
  if(!validInt(count,1)||!['farmland','paddy'].includes(kind))throw Error('invalid farm build');
  if(kind==='paddy'&&!this.state.city.paddyUnlocked)throw Error('paddy not unlocked');
  const goldCost=(kind==='paddy'?240:100)*count,woodCost=(kind==='paddy'?12:6)*count;
  if(this.state.gold<goldCost||(this.state.materials.wood||0)<woodCost)throw Error('insufficient resources');
  this.state.gold-=goldCost;this.state.materials.wood-=woodCost;
  if(kind==='paddy')this.state.city.paddies+=count;else this.state.city.farmlands+=count;
  return {farmlands:this.state.city.farmlands,paddies:this.state.city.paddies};
 }
 buildHouse(count=1){
  if(!validInt(count,1))throw Error('invalid count');
  const goldCost=150*count,woodCost=10*count;
  if(this.state.gold<goldCost||(this.state.materials.wood||0)<woodCost)throw Error('insufficient resources');
  this.state.gold-=goldCost;this.state.materials.wood-=woodCost;this.state.city.houses+=count;
  return this.state.city.houses;
 }
 buildShop(shopId){
  const shop=SHOPS.find(s=>s.id===shopId);
  if(!shop||this.state.city.shops.includes(shopId))throw Error('invalid or existing shop');
  if(this.state.gold<shop.price)throw Error('insufficient gold');
  this.state.gold-=shop.price;this.state.city.shops.push(shopId);this.state.market.capacity+=20;
  return this.state.city.shops;
 }
 upgradeForge(){
  const lv=this.state.city.forgeLevel;if(lv>=4)throw Error('max forge level');
  const costs={1:{gold:400,iron:15,wood:10},2:{gold:1200,iron:30,mithril:3},3:{gold:3500,mithril:8,gold_essence:3}}[lv];
  if(this.state.gold<costs.gold||Object.entries(costs).some(([k,v])=>k!=='gold'&&(this.state.materials[k]||0)<v))throw Error('insufficient upgrade materials');
  this.state.gold-=costs.gold;for(const [k,v] of Object.entries(costs))if(k!=='gold')this.state.materials[k]-=v;
  this.state.city.forgeLevel++;return this.state.city.forgeLevel;
 }
 totalPopulation(){
  return this.state.heroes.filter(h=>h.faction==='player').length+(this.state.city.population||0);
 }
 housingCap(){return 6+this.state.city.houses*5;}
 taxMultiplier(){
  const landBonus=this.state.factions.filter(f=>f.owned).reduce((s,f)=>s+(f.tribute?.taxBonus||0),0);
  const shopBonus=this.state.city.shops.reduce((s,id)=>s+(SHOPS.find(x=>x.id===id)?.bonus||0),0);
  return Math.round((1+landBonus+shopBonus)*1000)/1000;
 }
 allowed(h,e){
  if(!e||h.level<e.level)return false;
  if(e.slot==='mount')return canUseMount(h.job,e.id);
  return !e.jobs||e.jobs.includes(h.job);
 }
 learn(id,spell){
  const h=this.hero(id);if(this.active||this.busyHeroIds().has(id)||h.faction!=='player'||h.job!=='mage'||!SPELLS.some(s=>s.id===spell))throw Error('unavailable spell');
  if(!h.learned.includes(spell)){if(this.state.gold<200)throw Error('need 200 coins');this.state.gold-=200;h.learned.push(spell);}return h;
 }
 addEquipment(id,n=1){if(!byId[id]||!validInt(n,1))throw Error('invalid equipment');this.state.equipment[id]=(this.state.equipment[id]||0)+n;return id;}
 equippedCount(itemId,excludeHero=null){
  return this.state.heroes.filter(x=>x.faction==='player'&&x!==excludeHero).reduce((n,x)=>n+Object.values(x.gear).filter(v=>v===itemId).length,0);
 }
 equip(id,item){
  const h=this.hero(id),e=byId[item];if(this.active||this.busyHeroIds().has(id)||h.faction!=='player'||!this.allowed(h,e))throw Error('invalid equipment');
  if((this.state.equipment[item]||0)<=this.equippedCount(item,h))throw Error('equipment not available');
  h.gear[e.slot]=item;return h;
 }
 temperMultiplier(itemId){
  const rank=this.state.redTemper[itemId]||0;
  return 1+rank*.12;
 }
 baseStats(h){
  const base={hp:120,atk:22,int:12,work:15,crit:.05,def:4,speed:75};
  for(const item of Object.values(h.gear)){
   const e=byId[item];if(!this.allowed(h,e)||e.slot==='mount')continue;
   const mult=e.rarity===5?this.temperMultiplier(e.id):1;
   for(const [k,v] of Object.entries(e.stats)){
    base[k]=(base[k]||0)+(k==='crit'?v*mult:Math.round(v*mult));
   }
  }
  return base;
 }
 spec(h,team,x,y){
  const mount=this.allowed(h,byId[h.gear.mount])?h.gear.mount:null;
  const mountMult=mount&&byId[mount]?.rarity===5?this.temperMultiplier(mount):1;
  return {name:h.name,job:h.job,level:h.level,team,x,y,base:this.baseStats(h),learned:h.learned,mount,mountMult};
 }
 // 五色装备购买、打造硬边界、熔炼与红装强化
 buy(item){
  const e=byId[item];
  if(!e||!e.shoppable||this.state.gold<e.price)throw Error('shop unavailable');
  this.state.gold-=e.price;return this.addEquipment(item);
 }
 forge(item){
  const e=byId[item];
  // 铁匠铺绝对禁造红装(rarity===5)与坐骑；普通矿最高只能造到蓝装(rarity<=2)
  if(!e||e.slot==='mount'||e.rarity>=5)throw Error('cannot forge red or mount equipment');
  if(this.state.city.forgeLevel<e.rarity)throw Error('forge level too low');
  let costs,price=Math.floor(e.price*.45);
  if(e.rarity<=2){
   costs={iron:4*e.rarity,wood:e.slot==='weapon'?3*e.rarity:0,cloth:e.slot!=='weapon'?3*e.rarity:0};
  }else if(e.rarity===3){
   costs={mithril:3,spirit_mat:3,iron:8,wood:e.slot==='weapon'?6:0,cloth:e.slot!=='weapon'?6:0};
  }else{
   costs={gold_essence:4,dragon_crystal:3,mithril:4};
  }
  if(this.state.gold<price||Object.entries(costs).some(([k,v])=>(this.state.materials[k]||0)<v))throw Error('insufficient materials');
  this.state.gold-=price;for(const [k,v] of Object.entries(costs))this.state.materials[k]-=v;
  return this.addEquipment(item);
 }
 temperRedGear(item){
  const e=byId[item];
  if(!e||e.rarity!==5||(this.state.equipment[item]||0)<1)throw Error('red equipment required');
  if(this.state.city.forgeLevel<4)throw Error('level 4 forge required');
  const cur=this.state.redTemper[item]||0;if(cur>=5)throw Error('max temper reached');
  const next=cur+1,goldCost=3000*next,essenceCost=2*next,crystalCost=2*next;
  if(this.state.gold<goldCost||(this.state.materials.gold_essence||0)<essenceCost||(this.state.materials.dragon_crystal||0)<crystalCost)throw Error('insufficient temper materials');
  this.state.gold-=goldCost;this.state.materials.gold_essence-=essenceCost;this.state.materials.dragon_crystal-=crystalCost;
  this.state.redTemper[item]=next;return {id:item,rank:next,multiplier:this.temperMultiplier(item)};
 }
 smelt(item,count=1){
  const e=byId[item];if(!e||!validInt(count,1))throw Error('invalid smelt');
  const free=(this.state.equipment[item]||0)-this.equippedCount(item);
  if(free<count)throw Error('not enough unequipped items');
  this.state.equipment[item]-=count;if(this.state.equipment[item]===0)delete this.state.equipment[item];
  const gained={};const add=(k,v)=>{this.state.materials[k]=(this.state.materials[k]||0)+v;gained[k]=(gained[k]||0)+v;};
  if(e.rarity<=2){add('iron',2*e.rarity*count);add('wood',e.rarity*count);add('cloth',e.rarity*count);}
  else if(e.rarity===3){add('mithril',2*count);add('spirit_mat',2*count);}
  else if(e.rarity===4){add('gold_essence',2*count);add('dragon_crystal',2*count);}
  else{add('dragon_crystal',5*count);add('gold_essence',3*count);}
  return gained;
 }
 loot(level,source,job=null){
  const weights={wild:[58,30,12,0,0],expedition:[40,34,20,6,0],arena:[20,35,30,15,0],army:[18,34,30,18,0],boss:[0,0,25,45,30],quest:[40,35,20,5,0]}[source];
  if(!weights)throw Error('invalid loot source');
  // 普通途径不乱掉红装与野怪坐骑；仅 boss 可在常规池抽到非专属红装
  const gearPool=EQUIPMENT.filter(e=>e.slot!=='mount');
  const inLevel=e=>e.level<=level+12,hasJob=e=>!job||!e.jobs||e.jobs.includes(job),weighted=e=>weights[e.rarity-1]>0;
  let pool=gearPool.filter(e=>inLevel(e)&&hasJob(e)&&weighted(e));
  if(!pool.length)pool=gearPool.filter(e=>inLevel(e)&&weighted(e));
  if(!pool.length)pool=gearPool.filter(weighted);
  const effective=pool.length?weights:[1,1,1,1,0];if(!pool.length)pool=gearPool.filter(e=>e.rarity<=4);
  const tiers=[...new Set(pool.map(e=>e.rarity))];let point=this.rnd()*tiers.reduce((s,t)=>s+effective[t-1],0),rarity=tiers.at(-1);
  for(const t of tiers){point-=effective[t-1];if(point<0){rarity=t;break;}}
  return this.addEquipment(this.pick(pool.filter(e=>e.rarity===rarity)).id);
 }
 generateFactions(){
  if(this.state.factions.length)throw Error('already initialized');
  for(const tpl of FACTION_TEMPLATES){
   const f={
    id:tpl.id,name:tpl.name,map:tpl.map,index:tpl.index,entry:tpl.entry,x:tpl.x,y:tpl.y,neighbors:[...tpl.neighbors],
    level:tpl.level,initialLevel:tpl.level,army:tpl.army,maxArmy:tpl.maxArmy,weeklyRecruit:tpl.weeklyRecruit,
    tribute:{...tpl.tribute},specialTroop:tpl.specialTroop,unlocksArena:tpl.unlocksArena,unlocksPaddy:tpl.unlocksPaddy,
    troopWeights:{...tpl.troopWeights},owned:false,heroIds:[]
   };
   this.state.factions.push(f);
   for(const h of tpl.heroes){
    this.addHero(h.id,h.name,h.job,h.level,f.id,{signature:h.signature});
    f.heroIds.push(h.id);
   }
  }
  return this.state.factions;
 }
 isFactionUnlocked(factionId){
  const f=this.faction(factionId);if(f.owned)return true;
  if(!this.state.unlockedMaps.includes(f.map))return false;
  if(f.entry)return true;
  return f.neighbors.some(nid=>this.state.factions.find(x=>x.id===nid)?.owned);
 }
 unlockNextContinentIfReady(mapId){
  const idx=MAPS.findIndex(m=>m.id===mapId);
  if(idx>=0&&idx+1<MAPS.length){
   const nextId=MAPS[idx+1].id;
   if(!this.state.unlockedMaps.includes(nextId)){
    this.state.unlockedMaps.push(nextId);
    this.announce('continent_unlocked','第'+this.state.day+'天：通往【'+MAPS[idx+1].name+'】的大陆界门已开启！',{map:nextId});
   }
  }
 }
 // 招贤劝降馆与名将本命红装获取
 recordHeroDefeat(enemyHero,grantSignatureOnFirst=true){
  if(!enemyHero||enemyHero.faction==='player')return null;
  const count=(this.state.defeatedHeroes[enemyHero.id]||0)+1;
  this.state.defeatedHeroes[enemyHero.id]=count;
  const sig=enemyHero.signature||SIGNATURE_REWARDS[enemyHero.name];
  if(grantSignatureOnFirst&&sig&&!this.state.claims['sig:'+sig]){
   this.state.claims['sig:'+sig]=true;this.addEquipment(sig);return sig;
  }
  return null;
 }
 canRecruitHero(enemyHeroId){
  const h=this.state.heroes.find(x=>x.id===enemyHeroId);
  if(!h||h.faction==='player'||this.state.recruitedHeroes.includes(enemyHeroId))return false;
  const f=this.state.factions.find(x=>x.id===h.faction);
  return (f?.owned)||(this.state.defeatedHeroes[enemyHeroId]||0)>=2;
 }
 recruitCost(enemyHeroId){const h=this.hero(enemyHeroId);return 300+h.level*35;}
 recruitHero(enemyHeroId){
  if(this.active)throw Error('battle in progress');
  if(!this.canRecruitHero(enemyHeroId))throw Error('hero not recruitable yet');
  const h=this.hero(enemyHeroId),cost=this.recruitCost(enemyHeroId);
  if(this.state.gold<cost)throw Error('insufficient gold');
  this.state.gold-=cost;
  const oldFaction=this.state.factions.find(f=>f.id===h.faction);
  if(oldFaction)oldFaction.heroIds=oldFaction.heroIds.filter(id=>id!==enemyHeroId);
  h.faction='player';this.state.recruitedHeroes.push(h.id);
  let signatureReward=null;
  const sig=h.signature||SIGNATURE_REWARDS[h.name];
  if(sig&&!this.state.claims['sig:'+sig]){
   this.state.claims['sig:'+sig]=true;this.addEquipment(sig);signatureReward=sig;
  }
  this.announce('hero_recruited','第'+this.state.day+'天：成功收服名将【'+h.name+'】加入主城英杰苑！',{heroId:h.id,signatureReward});
  return {hero:h,cost,signatureReward};
 }
 // 5系基础兵种 + 16种名城王牌特种兵 + 进军据点行军30天
 maxPlayerArmy(){
  const ownedCount=this.state.factions.filter(f=>f.owned).length;
  const farmWork=this.state.heroes.filter(h=>h.faction==='player'&&h.job==='farmer').reduce((s,h)=>s+derived(this.spec(h,0)).work,0);
  return 260+ownedCount*180+farmWork*4;
 }
 totalPlayerArmy(){return Object.values(this.state.armyPool.troops).reduce((a,b)=>a+b,0);}
 equipSpecialTroop(baseType,specialId){
  if(!BASE_TROOPS[baseType])throw Error('invalid base troop');
  if(specialId===null){delete this.state.armyPool.equippedSpecials[baseType];return null;}
  const sp=SPECIAL_TROOPS[specialId];
  if(!sp||sp.base!==baseType||!this.state.armyPool.unlockedSpecials.includes(specialId))throw Error('special troop unavailable');
  this.state.armyPool.equippedSpecials[baseType]=specialId;return specialId;
 }
 marchToFaction(factionId,commanderIds=[],troopRatio=null){
  const f=this.faction(factionId);
  if(this.active||this.state.march||f.owned||!this.isFactionUnlocked(factionId))throw Error('cannot march to faction');
  if(new Set(commanderIds).size!==commanderIds.length||commanderIds.length>5)throw Error('invalid commanders');
  const cmds=commanderIds.map(id=>this.hero(id));
  if(cmds.some(h=>h.faction!=='player'))throw Error('player commanders required');
  this.state.march={factionId,commanderIds:[...commanderIds],troopRatio,daysLeft:30,totalDays:30,arrived:false};
  this.announce('march_started','第'+this.state.day+'天：大军开拔进军【'+f.name+'】，预计行军30天抵达。',{factionId,daysLeft:30});
  return {...this.state.march};
 }
 cancelMarch(){if(!this.state.march)return false;this.state.march=null;return true;}
 advanceMarch(){
  if(!this.state.march)throw Error('no active march');
  if(this.active)throw Error('battle in progress');
  while(this.state.march&&this.state.march.daysLeft>0)this.day();
  return {...this.state.march};
 }
 resolveArmyBattle(factionId=null){
  if(this.active)throw Error('battle in progress');
  let m=this.state.march,f;
  if(m){
   if(factionId&&factionId!==m.factionId)throw Error('march target mismatch');
   if(m.daysLeft>0)throw Error('army still marching');
   f=this.faction(m.factionId);
  }else{
   if(!factionId)throw Error('faction required');
   f=this.faction(factionId);
  }
  if(f.owned)throw Error('faction already owned');
  const cmds=(m?.commanderIds||[]).map(id=>this.hero(id));
  const pTroops=this.state.armyPool.troops,pTotal=Math.max(1,this.totalPlayerArmy());
  const eSpecial=f.specialTroop?SPECIAL_TROOPS[f.specialTroop]:null;
  let pScore=0,eScore=0;
  // 计算我方五系兵种战力、主将统率加成与特种兵克制（含藤甲兵火法双倍/物弓减免等）
  const enemyArcaneShare=(f.troopWeights?.arcane||20)/100;
  const playerArcaneShare=(pTroops.arcane||0)/pTotal;
  for(const [type,count] of Object.entries(pTroops)){
   if(count<=0)continue;
   const bt=BASE_TROOPS[type],spId=this.state.armyPool.equippedSpecials[type],sp=spId?SPECIAL_TROOPS[spId]:null;
   let mult=sp?sp.power:1;
   const leader=cmds.find(h=>h.job===bt.leaderJob);
   if(leader)mult*=1+leader.level*.008;
   for(const c of bt.counters)mult+=((f.troopWeights?.[c]||0)/100)*.35;
   if(sp?.trait==='rattan')mult*=enemyArcaneShare>.25?.55:1.55;
   if(sp?.trait==='flying')mult*=1.2;
   if(eSpecial?.trait==='rattan'){
    if(type==='arcane')mult*=2.0;else if(type==='infantry'||type==='archer')mult*=.4;
   }
   pScore+=count*(bt.atk+bt.hp*.25)*mult;
  }
  for(const h of cmds){const st=derived(this.spec(h,0));pScore+=st.atk*3+st.int*4+st.hp*.4;}
  let eMult=1+f.level*.008*(eSpecial?eSpecial.power:1);
  if(eSpecial?.trait==='undying')eMult*=1.22;
  if(eSpecial?.trait==='rattan')eMult*=playerArcaneShare>.25?.55:1.5;
  eScore=f.army*24*eMult;
  for(const id of f.heroIds){const eh=this.hero(id),st=derived(this.spec(eh,1));eScore+=st.atk*2.5+st.int*3+st.hp*.35;}
  const won=pScore>=eScore;
  const lossRatio=won?clamp(eScore/Math.max(1,pScore)*.35,.05,.45):clamp(.45+eScore/Math.max(1,pScore)*.15,.45,.75);
  for(const k of Object.keys(pTroops))pTroops[k]=Math.max(0,Math.floor(pTroops[k]*(1-lossRatio)));
  this.state.march=null;
  if(won){
   const ticket=this.startArmy(f.id);
   const res=this.finishArmy(ticket,true);
   return {...res,playerScore:Math.round(pScore),enemyScore:Math.round(eScore)};
  }else{
   const enemyLoss=clamp(pScore/Math.max(1,eScore)*.6,.1,.75);
   f.army=Math.max(20,Math.floor(f.army*(1-enemyLoss)));
   return {conquered:false,reward:null,remainingEnemyArmy:f.army,playerScore:Math.round(pScore),enemyScore:Math.round(eScore)};
  }
 }
 stock(id,n){
  if(!GOODS.some(g=>g.id===id)||!validInt(n,1))throw Error('invalid stock');
  const current=Object.values(this.state.market.stock).reduce((a,b)=>a+b,0);
  if(current+n>this.state.market.capacity)throw Error('market full');
  if((this.state.goods[id]||0)<n)throw Error('not enough goods');
  this.state.goods[id]-=n;this.state.market.stock[id]=(this.state.market.stock[id]||0)+n;
 }
 announce(type,text,meta={}){
  const a={...meta,day:this.state.day,type,text};this.state.announcements.push(a);
  if(this.state.announcements.length>40)this.state.announcements.splice(0,this.state.announcements.length-40);
  return a;
 }
 getAnnouncements(){return JSON.parse(JSON.stringify(this.state.announcements));}
 expireChallenge(){
  const p=this.state.pendingChallenge;
  if(!p||this.active?.challengeId===p.id||this.state.day<p.expiresAt)return false;
  this.state.pendingChallenge=null;
  const h=this.state.heroes.find(x=>x.id===p.challengerId);
  this.announce('challenge_expired','第'+this.state.day+'天：'+(h?h.name:'敌将')+'的决斗申请已过期。',{challengeId:p.id,requestDay:p.day,factionId:p.factionId,challengerId:p.challengerId,expiresAt:p.expiresAt});
  return true;
 }
 // 四大陆随机野怪事件（持续60天，掉落野怪坐骑）
 expireWildEvents(){
  this.state.wildEvents=this.state.wildEvents.filter(ev=>this.state.day<ev.expiresAt||this.active?.wildId===ev.id);
 }
 spawnWildEvent(forceMapId=null,forceTemplateId=null){
  if(this.state.wildEvents.length>=8&&!forceTemplateId)return null;
  const tpl=forceTemplateId?WILD_TEMPLATES.find(t=>t.id===forceTemplateId):
   this.pick(WILD_TEMPLATES.filter(t=>!forceMapId||t.map===this.resolveMap(forceMapId).id));
  if(!tpl)throw Error('invalid wild template');
  const level=tpl.minLv+Math.floor(this.rnd()*(tpl.maxLv-tpl.minLv+1));
  const ev={
   id:'wild_'+this.state.cycle+'_'+(++this.state.lastWild),templateId:tpl.id,map:tpl.map,name:tpl.name,
   mountDrop:tpl.mountDrop,isBoss:tpl.isBoss,job:tpl.job,level,enemyCount:tpl.isBoss?1:2+Math.floor(this.rnd()*3),
   day:this.state.day,expiresAt:this.state.day+60
  };
  this.state.wildEvents.push(ev);
  this.announce('wild_spawned','第'+this.state.day+'天：【'+MAP_BY_ID[ev.map].name+'】出现野怪事件「'+ev.name+'」（可捕获坐骑：'+byId[ev.mountDrop].name+'）！',{wildId:ev.id,map:ev.map,mountDrop:ev.mountDrop});
  return {...ev};
 }
 fightWildEvent(wildId,heroIds,positions=null){
  this.expireWildEvents();
  const ev=this.state.wildEvents.find(x=>x.id===wildId);
  if(!ev||this.active||heroIds.length<1||heroIds.length+ev.enemyCount>20||new Set(heroIds).size!==heroIds.length)throw Error('invalid wild battle');
  const busy=this.busyHeroIds();
  const heroes=heroIds.map(id=>this.hero(id));if(heroes.some(h=>h.faction!=='player'||busy.has(h.id)))throw Error('unavailable player party');
  const posList=positions??heroes.map((_,i)=>({x:130,y:60+i*Math.min(70,Math.floor((H-120)/Math.max(1,heroes.length)))}));
  if(posList.length!==heroIds.length)throw Error('invalid positions');
  const players=heroes.map((h,i)=>this.spec(h,0,posList[i].x,posList[i].y));
  const foes=Array.from({length:ev.enemyCount},(_,i)=>({
   name:ev.isBoss?ev.name:ev.name+'·'+(i+1),job:ev.job,level:ev.level,team:1,x:W-130,
   y:ev.enemyCount===1?H/2:60+i*(H-120)/(ev.enemyCount-1),
   base:ev.isBoss?{hp:1100+ev.level*18,atk:55+ev.level*2.5,def:18+Math.floor(ev.level*.4)}:undefined
  }));
  const battle=new Battle([...players,...foes],{seed:(this.rnd()*0xffffffff)>>>0}),ticket=++this.serial;
  this.active={kind:'wild',ticket,battle,heroIds:[...heroIds],wildId:ev.id};
  return {ticket,battle};
 }
 finishWildEvent(ticket){
  const a=this.active;if(!a||a.kind!=='wild'||a.ticket!==ticket||!a.battle.finished)throw Error('wild battle not finished');
  const ev=this.state.wildEvents.find(x=>x.id===a.wildId),won=a.battle.winner===0,targets=a.battle.units.filter(u=>u.team===1&&!u.alive);
  const xpAwards=a.heroIds.map(id=>this.awardTargets(this.hero(id),targets,ev.isBoss?'boss':'wild'));
  let mountReward=null,gearReward=null;
  if(won){
   this.state.wildEvents=this.state.wildEvents.filter(x=>x.id!==ev.id);
   const firstKey='wild_mount:'+ev.mountDrop;
   if(ev.isBoss||!this.state.claims[firstKey]||this.rnd()<.65){
    this.state.claims[firstKey]=true;mountReward=this.addEquipment(ev.mountDrop);
   }
   gearReward=this.loot(ev.level,ev.isBoss?'boss':'wild');
   this.state.materials.spirit_mat+=ev.isBoss?6:2;
   if(ev.level>=50)this.state.materials.mithril+=ev.isBoss?5:2;
   if(ev.level>=100){this.state.materials.gold_essence+=ev.isBoss?4:1;this.state.materials.dragon_crystal+=ev.isBoss?4:1;}
  }
  this.active=null;return {won,mountReward,gearReward,xpAwards};
 }
 // 主城演武擂台（自家斗蛐蛐专区：严格0经验、0金币、0掉落、0损耗）
 beginSparring(heroIds,modeOrTeams='duel',positions=null){
  if(!this.state.city.arenaUnlocked)throw Error('arena not unlocked');
  if(this.active||new Set(heroIds).size!==heroIds.length||heroIds.length<2||heroIds.length>20)throw Error('invalid sparring roster');
  const busy=this.busyHeroIds();
  const hs=heroIds.map(id=>this.hero(id));
  if(hs.some(h=>h.faction!=='player'||busy.has(h.id)))throw Error('sparring requires idle player heroes');
  const mode=Array.isArray(modeOrTeams)?'team':modeOrTeams;
  if(!['duel','team','ffa'].includes(mode)||(mode==='duel'&&hs.length!==2))throw Error('invalid sparring mode');
  const teams=Array.isArray(modeOrTeams)?modeOrTeams:hs.map((_,i)=>mode==='ffa'?i:(i%2));
  if(teams.length!==hs.length||(mode==='team'&&new Set(teams).size<2))throw Error('sparring needs two sides');
  const posList=positions??hs.map((_,i)=>({x:teams[i]===0?150:mode==='ffa'?120+(i%5)*170:W-150,y:70+Math.floor(i/2)*45%(H-140)}));
  const specs=hs.map((h,i)=>this.spec(h,mode==='ffa'?i:teams[i],posList[i].x,posList[i].y));
  const battle=new Battle(specs,{mode,seed:(this.rnd()*0xffffffff)>>>0}),ticket=++this.serial;
  this.active={kind:'sparring',ticket,battle,heroIds:[...heroIds],mode};
  return {ticket,battle};
 }
 finishSparring(ticket){
  const a=this.active;if(!a||a.kind!=='sparring'||a.ticket!==ticket||!a.battle.finished)throw Error('sparring not finished');
  const winners=a.battle.units.filter(u=>u.alive&&u.team===a.battle.winner).map(u=>this.hero(a.heroIds[u.id-1]).id);
  this.active=null;
  return {winner:winners,reward:null,earnedXp:0,gold:0};
 }
 enemyCandidates(){
  const busy=this.busyHeroIds();
  return this.state.factions.filter(f=>!f.owned&&f.heroIds.some(id=>!busy.has(id))).map(f=>({f,ids:f.heroIds.filter(id=>!busy.has(id))}));
 }
 issueChallenge(){
  const e=this.state.monthlyEvents;
  if(this.state.pendingChallenge||e.challenges>=2)return null;
  const pool=this.enemyCandidates();if(!pool.length)return null;
  const {f,ids}=this.pick(pool),h=this.hero(this.pick(ids));
  const p={id:'challenge:'+this.state.cycle+':'+this.state.day+':'+(e.challenges+1),day:this.state.day,expiresAt:this.state.day+15,factionId:f.id,challengerId:h.id};
  e.challenges++;this.state.pendingChallenge=p;
  this.announce('challenge_requested','第'+this.state.day+'天：'+f.name+' · '+h.name+'（'+h.level+'级）发来决斗申请。',{challengeId:p.id,requestDay:p.day,factionId:p.factionId,challengerId:p.challengerId,expiresAt:p.expiresAt});
  return {...p};
 }
 acceptChallenge(playerHeroId,positions){
  if(this.active||this.busyHeroIds().has(playerHeroId))throw Error('hero busy or battle in progress');
  this.expireChallenge();const p=this.state.pendingChallenge;if(!p)throw Error('no pending challenge');
  const h=this.hero(playerHeroId);if(h.faction!=='player')throw Error('player hero required');
  const a=this.beginPersonal([h.id,p.challengerId],positions??[{x:130,y:H/2},{x:W-130,y:H/2}],'duel');
  this.active.challengeId=p.id;
  this.announce('challenge_accepted','第'+this.state.day+'天：'+h.name+'接受'+this.hero(p.challengerId).name+'的挑战。',{challengeId:p.id,playerHeroId,challengerId:p.challengerId});
  return a;
 }
 declineChallenge(){
  const p=this.state.pendingChallenge;if(!p||this.active?.challengeId===p.id)return false;
  this.state.pendingChallenge=null;
  this.announce('challenge_declined','第'+this.state.day+'天：婉拒了'+this.hero(p.challengerId).name+'的决斗申请。',{challengeId:p.id,requestDay:p.day,factionId:p.factionId,challengerId:p.challengerId,expiresAt:p.expiresAt});
  return true;
 }
 simulateAiBattle(){
  const e=this.state.monthlyEvents;if(e.ai>=3)return null;
  const pool=this.enemyCandidates();if(pool.length<2)return null;
  const first=this.pick(pool),index=MAPS.indexOf(MAP_BY_ID[first.f.map]);
  const remaining=pool.filter(x=>x!==first).map(x=>({...x,tie:this.rnd()})).sort((a,b)=>
   Math.abs(MAPS.indexOf(MAP_BY_ID[a.f.map])-index)-Math.abs(MAPS.indexOf(MAP_BY_ID[b.f.map])-index)||
   Math.abs(a.f.level-first.f.level)-Math.abs(b.f.level-first.f.level)||a.tie-b.tie);
  const n=pool.length>=3&&this.rnd()<.4?Math.min(pool.length,3+Math.floor(this.rnd()*6)):2;
  const mode=n===2?'duel':'ffa',chosen=[first,...remaining.slice(0,n-1)];
  const hs=chosen.map(x=>this.hero(this.pick(x.ids)));
  const specs=hs.map((h,i)=>this.spec(h,i,W/2+Math.cos(i*2*Math.PI/n)*340,H/2+Math.sin(i*2*Math.PI/n)*180));
  const b=new Battle(specs,{mode,seed:(this.rnd()*0xffffffff)>>>0});
  while(!b.finished)b.tick(.25);
  e.ai++;
  const before=hs.map(h=>h.level),xpAwards=[];
  for(const u of b.units){
   const h=hs[u.id-1],targets=u.defeatedIds.map(id=>b.units[id-1]);
   const xp=targets.reduce((sum,v)=>sum+xpFor('hero',v.level,h.level),0);
   if(xp){this.gainXp(h.id,xp);xpAwards.push({id:h.id,xp,level:h.level});}
  }
  const winner=b.units.find(u=>u.alive&&u.team===b.winner),win=winner?hs[winner.id-1]:null;
  const participants=hs.map((h,i)=>({id:h.id,name:h.name,factionId:h.faction,factionName:chosen[i].f.name,fromLevel:before[i],level:h.level}));
  const names=participants.map(p=>p.factionName+'·'+p.name+'（'+p.fromLevel+'→'+p.level+'级）').join('、');
  return this.announce('ai_'+mode,'第'+this.state.day+'天：'+names+'展开'+(mode==='duel'?'决斗':'混斗')+'；'+(win?win.name+'获胜':'平局')+'。',{mode,participants,winnerId:win?.id??null,xpAwards});
 }
 day(){
  this.state.day++;
  if(this.state.monthlyEvents.month!==monthOf(this.state.day))this.state.monthlyEvents=newMonth(this.state.day);
  const busy=this.busyHeroIds();
  const idleFarmers=this.state.heroes.filter(h=>h.faction==='player'&&h.job==='farmer'&&!busy.has(h.id));
  const farmWorkers=idleFarmers.filter(h=>this.state.city.farmerZones[h.id]==='farm');
  const workshopWorkers=idleFarmers.filter(h=>this.state.city.farmerZones[h.id]!=='farm');
  // 1) 工坊区农夫日产8种商品与基础造装凡材(铁/木/布)
  const workshopLabor=workshopWorkers.reduce((s,h)=>s+derived(this.spec(h,0)).work,0);
  const produced=Math.floor(workshopLabor/15);
  if(produced>0){
   const q=Math.floor(produced/GOODS.length),r=produced%GOODS.length;
   for(let i=0;i<GOODS.length;i++){
    const g=GOODS[(this.state.productionCursor+i)%GOODS.length],n=q+(i<r?1:0);
    if(n)this.state.goods[g.id]=(this.state.goods[g.id]||0)+n;
   }
   this.state.productionCursor=(this.state.productionCursor+r)%GOODS.length;
   this.state.materials.wood+=Math.max(1,Math.floor(produced/2));
   this.state.materials.cloth+=Math.max(1,Math.floor(produced/2));
   this.state.materials.iron+=Math.max(1,Math.floor(produced/3));
  }
  // 种地区农夫每日额外积累口粮入无限粮仓
  const farmLabor=farmWorkers.reduce((s,h)=>s+derived(this.spec(h,0)).work,0);
  if(farmLabor>=15)this.state.food+=Math.floor(farmLabor/15);
  // 2) 商业售卖区自动销售（吃领地+10%税收与店铺加成）
  const taxMult=this.taxMultiplier();
  for(const g of GOODS){
   const demand=1+Math.floor(this.rnd()*3),sale=Math.min(demand,this.state.market.stock[g.id]||0);
   if(sale){this.state.market.stock[g.id]-=sale;this.state.gold+=Math.round(sale*g.price*taxMult);this.state.market.sales+=sale;}
  }
  // 3) 每日自动缓慢补兵至玩家总兵力上限
  const capArmy=this.maxPlayerArmy(),curArmy=this.totalPlayerArmy();
  if(curArmy<capArmy){
   const add=Math.min(capArmy-curArmy,15);
   this.state.armyPool.troops.infantry=(this.state.armyPool.troops.infantry||0)+add;
  }
  // 4) 行军队列推进（满30天抵达）
  if(this.state.march&&this.state.march.daysLeft>0){
   this.state.march.daysLeft--;
   if(this.state.march.daysLeft===0){
    this.state.march.arrived=true;
    const f=this.faction(this.state.march.factionId);
    this.announce('march_arrived','第'+this.state.day+'天：远征大军已兵临【'+f.name+'】城下！',{factionId:f.id});
   }
  }
  // 5) 每7天周结算：AI势力兵力受maxArmy封顶恢复；已占领城池发放每周持续进贡与税收！
  if(this.state.day%7===0){
   for(const f of this.state.factions){
    if(!f.owned){
     const m=MAP_BY_ID[f.map];
     f.army=Math.min(f.maxArmy,f.army+(f.weeklyRecruit||30));
     f.level=mapLevel(m,f.level+1);
     for(const id of f.heroIds){const h=this.hero(id);h.level=mapLevel(m,h.level+1);if(h.level===m.max)h.xp=0;}
    }else if(f.tribute){
     const t=f.tribute;
     if(t.food)this.state.food+=t.food;
     for(const k of ['wood','iron','cloth','mithril','spirit_mat','gold_essence','dragon_crystal'])if(t[k])this.state.materials[k]=(this.state.materials[k]||0)+t[k];
     if(t.tax)this.state.gold+=Math.round(t.tax*taxMult);
    }
   }
  }
  // 6) 每30天月度粮食结算（无限粮仓：农田+3，水稻田+6，每人口消耗1；不足仅暂停流民增长）
  if(this.state.day%30===0){
   const harvest=this.state.city.farmlands*3+this.state.city.paddies*6;
   this.state.food+=harvest;
   const upkeep=this.totalPopulation();
   if(this.state.food>=upkeep){
    this.state.food-=upkeep;
    if(this.totalPopulation()<this.housingCap())this.state.city.population++;
   }else{
    this.state.food=0;
   }
  }
  this.expireChallenge();this.expireWildEvents();
  if(this.state.wildEvents.length<6&&this.rnd()<.12)this.spawnWildEvent();
  if(this.state.monthlyEvents.ai<3&&this.rnd()<.08)this.simulateAiBattle();
  if(!this.state.pendingChallenge&&this.state.monthlyEvents.challenges<2&&this.rnd()<.055)this.issueChallenge();
 }
 randomStage(mapId,boss=false){
  const m=this.resolveMap(mapId);
  const level=m.min+Math.floor(this.rnd()*(m.max-m.min+1)),id='explore_'+this.state.cycle+'_'+(++this.state.lastStage);
  const stage={id,map:m.id,name:boss?m.boss:this.pick(m.biomes)+' · '+this.state.lastStage,level,boss,enemyCount:boss?1:2+Math.floor(this.rnd()*5)};
  this.state.stages[id]=stage;return {...stage};
 }
 beginPersonal(heroIds,positions,mode='duel',reward=null){
  if(this.active||!['duel','team','ffa'].includes(mode)||new Set(heroIds).size!==heroIds.length||heroIds.length>20||heroIds.length<2||positions.length!==heroIds.length)throw Error('invalid battle');
  if(reward?.fixed&&!byId[reward.fixed])throw Error('invalid fixed reward');
  const marching=new Set(this.state.march?.commanderIds||[]);
  const hs=heroIds.map(id=>this.hero(id));
  if(hs.some(h=>marching.has(h.id)))throw Error('hero is marching');
  if(mode==='duel'&&(hs.length!==2||hs.filter(h=>h.faction==='player').length!==1))throw Error('duel needs player and rival');
  const specs=hs.map((h,i)=>this.spec(h,mode==='ffa'?i:h.faction==='player'?0:1,positions[i].x,positions[i].y));
  const battle=new Battle(specs,{mode,seed:(this.rnd()*0xffffffff)>>>0}),ticket=++this.serial;
  this.active={kind:'personal',ticket,battle,heroIds:[...heroIds],mode,reward,elapsed:0};
  return {ticket,battle};
 }
 tick(ticket,dt=1/30){
  const a=this.active;if(!a||!['personal','expedition','wild','sparring'].includes(a.kind)||a.ticket!==ticket)throw Error('invalid battle ticket');
  if(!a.battle.finished){
   const before=a.battle.time;a.battle.tick(dt);
   if(a.kind!=='sparring'){
    this.state.timeCarry=(this.state.timeCarry||0)+a.battle.time-before;
    while(this.state.timeCarry>=10){this.state.timeCarry-=10;this.day();}
   }
  }
  return a.battle.finished;
 }
 awardTargets(h,targets,kind,bonus=0,mult=1){
  const xp=Math.floor(targets.reduce((n,v)=>n+xpFor(kind,v.level,h.level),0)*mult)+bonus;
  const result=this.gainXp(h.id,xp);return {...result,earnedXp:xp};
 }
 finishPersonal(ticket){
  const a=this.active;if(!a||a.kind!=='personal'||a.ticket!==ticket||!a.battle.finished)throw Error('battle not finished');
  const b=a.battle,unitHero=u=>this.hero(a.heroIds[u.id-1]),winners=b.units.filter(u=>u.alive&&u.team===b.winner).map(unitHero);
  const outcome={winner:winners.map(x=>x.id),reward:null,signatureReward:null,newLevels:[],xpAwards:[]};
  const grant=(h,targets,bonus=0,mult=1)=>{
   const result=this.awardTargets(h,targets,'hero',bonus,mult);outcome.xpAwards.push(result);if(result.levels)outcome.newLevels.push({id:h.id,level:h.level});
  };
  if(a.mode==='duel'&&winners.length===1&&winners[0].faction==='player'){
   const winner=winners[0],rivalUnit=b.units.find(u=>unitHero(u).faction!=='player'),rivalHero=unitHero(rivalUnit);
   const claim='duel:'+this.state.cycle+':'+rivalHero.id,first=!this.state.claims[claim];
   grant(winner,[rivalUnit],0,first?1.5:1);
   outcome.signatureReward=this.recordHeroDefeat(rivalHero,true);
   if(first){outcome.reward=a.reward?.fixed?this.addEquipment(a.reward.fixed):this.loot(rivalUnit.level,'arena',winner.job);this.state.claims[claim]=true;}
  }
  if(a.mode==='team'){
   const targets=b.units.filter(u=>!u.alive&&unitHero(u).faction!=='player');
   for(const u of targets){const sig=this.recordHeroDefeat(unitHero(u),true);if(sig&&!outcome.signatureReward)outcome.signatureReward=sig;}
   for(const u of b.units.filter(u=>unitHero(u).faction==='player'))grant(unitHero(u),targets);
  }
  if(a.mode==='ffa'){
   for(const u of b.units.filter(u=>unitHero(u).faction==='player')){
    const h=unitHero(u),targets=u.defeatedIds.map(id=>b.units[id-1]),champion=winners.includes(h);
    for(const tu of targets){const sig=this.recordHeroDefeat(unitHero(tu),true);if(sig&&!outcome.signatureReward)outcome.signatureReward=sig;}
    grant(h,targets,champion?50:0);
    if(champion){
     const claim='free:'+this.state.cycle+':'+[...a.heroIds].sort().join(',');
     if(!this.state.claims[claim]){outcome.reward=a.reward?.fixed?this.addEquipment(a.reward.fixed):this.loot(h.level,'arena',h.job);this.state.claims[claim]=true;}
    }
   }
  }
  if(a.challengeId){
   const p=this.state.pendingChallenge;
   if(p?.id===a.challengeId)this.state.pendingChallenge=null;
   this.announce('challenge_result','第'+this.state.day+'天：决斗申请战结束，'+(winners.length?winners.map(h=>h.name).join('、')+'获胜':'平局')+'。',{challengeId:a.challengeId,challengerId:p?.challengerId,winner:outcome.winner,xpAwards:outcome.xpAwards,reward:outcome.reward});
  }
  this.active=null;return outcome;
 }
 beginExpedition(stageId,heroIds,positions){
  const stage=this.state.stages[stageId];
  if(!stage||this.active||this.state.claims['stage:'+stageId]||heroIds.length<1||heroIds.length+stage.enemyCount>20||new Set(heroIds).size!==heroIds.length||positions.length!==heroIds.length)throw Error('invalid expedition');
  const marching=new Set(this.state.march?.commanderIds||[]);
  const heroes=heroIds.map(id=>this.hero(id));if(heroes.some(h=>h.faction!=='player'||marching.has(h.id)))throw Error('player party only');
  const m=MAP_BY_ID[stage.map],players=heroes.map((h,i)=>this.spec(h,0,positions[i].x,positions[i].y));
  const foes=Array.from({length:stage.enemyCount},(_,i)=>({
   name:stage.boss?stage.name:'守卫 '+(i+1),job:stage.boss?m.bossJob:this.pick(JOBS),level:stage.level,team:1,x:W-130,
   y:stage.enemyCount===1?H/2:60+i*(H-120)/(stage.enemyCount-1),
   base:stage.boss?{...m.bossBase,hp:m.bossBase.hp+stage.level*15,atk:(m.bossBase.atk??22)+stage.level*2}:undefined,
   mount:stage.boss?m.bossMount:undefined
  }));
  const battle=new Battle([...players,...foes],{seed:(this.rnd()*0xffffffff)>>>0}),ticket=++this.serial;
  this.active={kind:'expedition',ticket,battle,heroIds:[...heroIds],stageId,elapsed:0};return {ticket,battle};
 }
 finishExpedition(ticket){
  const a=this.active;if(!a||a.kind!=='expedition'||a.ticket!==ticket||!a.battle.finished)throw Error('expedition not finished');
  const stage=this.state.stages[a.stageId],m=MAP_BY_ID[stage.map],won=a.battle.winner===0,targets=a.battle.units.filter(u=>u.team===1&&!u.alive);
  const xpAwards=a.heroIds.map(id=>this.awardTargets(this.hero(id),targets,stage.boss?'boss':'wild'));
  let reward=null,bossSpecialDrop=null;
  if(won){
   this.state.claims['stage:'+stage.id]=true;
   reward=this.loot(stage.level,stage.boss?'boss':'expedition');
   if(stage.boss&&m.bossDrop&&!this.state.claims['boss_drop:'+m.id]){
    this.state.claims['boss_drop:'+m.id]=true;bossSpecialDrop=this.addEquipment(m.bossDrop);
   }
   if(stage.boss)this.unlockNextContinentIfReady(m.id);
   this.state.materials.iron+=stage.boss?14:4;this.state.materials.wood+=stage.boss?12:4;this.state.materials.cloth+=stage.boss?12:4;
   if(stage.level>=40){this.state.materials.mithril+=stage.boss?4:1;this.state.materials.spirit_mat+=stage.boss?4:1;}
   if(stage.level>=95){this.state.materials.gold_essence+=stage.boss?3:1;this.state.materials.dragon_crystal+=stage.boss?3:1;}
   this.state.materials.gem+=stage.boss?2:0;
   this.state.gold+=stage.level*(stage.boss?25:6);
  }
  this.active=null;return {won,reward,bossSpecialDrop,xpAwards};
 }
 startArmy(factionId){
  const f=this.faction(factionId);if(this.active||f.owned)throw Error('unavailable army battle');
  const ticket=++this.serial;this.active={kind:'army',ticket,factionId,heroIds:[]};return ticket;
 }
 finishArmy(ticket,won){
  const a=this.active;if(!a||a.kind!=='army'||a.ticket!==ticket||typeof won!=='boolean')throw Error('invalid army result');
  const f=this.faction(a.factionId);let reward=null,unlockedTroop=null;
  if(won){
   f.owned=true;reward=this.loot(f.level,'army');this.state.gold+=f.army;
   this.state.materials.wood+=8;this.state.materials.cloth+=8;this.state.materials.iron+=8;
   if(f.specialTroop&&!this.state.armyPool.unlockedSpecials.includes(f.specialTroop)){
    this.state.armyPool.unlockedSpecials.push(f.specialTroop);unlockedTroop=f.specialTroop;
   }
   if(f.unlocksArena&&!this.state.city.arenaUnlocked){
    this.state.city.arenaUnlocked=true;
    this.announce('arena_unlocked','第'+this.state.day+'天：攻克【'+f.name+'】，主城【自家演武擂台】已解锁！',{factionId:f.id});
   }
   if(f.unlocksPaddy)this.state.city.paddyUnlocked=true;
   if(f.index===19)this.unlockNextContinentIfReady(f.map);
   for(const hid of f.heroIds)this.recordHeroDefeat(this.hero(hid),false);
   const p=this.state.pendingChallenge;
   if(p?.factionId===f.id){
    this.state.pendingChallenge=null;
    this.announce('challenge_cancelled','第'+this.state.day+'天：'+f.name+'已被占领，决斗申请取消。',{challengeId:p.id});
   }
  }
  this.active=null;return {conquered:won,reward,unlockedTroop};
 }
 claimQuest(id,level){const claim='quest:'+this.state.cycle+':'+id;if(this.state.claims[claim])return null;const item=this.loot(level,'quest');this.state.claims[claim]=true;return item;}
 nextCycle(){
  if(this.active||this.state.march)throw Error('battle or march in progress');
  this.state.cycle++;this.state.day=0;this.state.timeCarry=0;this.state.lastStage=0;this.state.stages={};
  this.state.pendingChallenge=null;this.state.wildEvents=[];this.state.unlockedMaps=['east'];this.state.currentMap='east';
  this.state.monthlyEvents=newMonth(0);this.state.announcements=[];this.state.defeatedHeroes={};
  this.state.heroes=this.state.heroes.filter(x=>x.faction==='player');this.state.factions=[];
  this.generateFactions();
  this.announce('cycle_started','第'+this.state.cycle+'周目开始。',{cycle:this.state.cycle});return this.state.cycle;
 }
}
module.exports={
 Campaign,COLOR_NAMES,GOODS,SHOPS,EQUIPMENT,BASE_TROOPS,SPECIAL_TROOPS,MAPS,
 SIGNATURE_REWARDS,FACTION_TEMPLATES,WILD_TEMPLATES,JOBS,MAX_LEVEL,stateVersion,
 needXp,baseTrainingCost,xpFor
};