/* Original campaign layer. The native army battle bridge must supply its real result.
 * This module does not grant territory from personal battle results. */
'use strict';
const {Battle,W,H,CLASSES,MOUNTS,SPELLS,derived}=require('./engine.js');
const assert=require('node:assert/strict');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const GOODS=[
 ['grain','稻米',5,1],['bean','豆腐',8,1],['tea','龙井茶',27,2],['cloth','麻布',17,2],
 ['porcelain','青花瓷',74,3],['silk','锦缎',100,3],['jade','玉簪',76,3],['goldcomb','金梳',144,4]
].map(([id,name,price,tier])=>({id,name,price,tier}));
const EQUIPMENT=[
 ['wood_sword','木剑','weapon',1,1,{atk:5}],['iron_blade','环首刀','weapon',1,5,{atk:14}],
 ['moon_blade','偃月刀','weapon',3,30,{atk:80,hp:80}],['dragon_sword','龙渊剑','weapon',5,85,{atk:350,crit:.08}],
 ['light_bow','木弓','weapon',1,1,{atk:6},['archer']],['horn_bow','角弓','weapon',2,10,{atk:25},['archer']],
 ['jade_bow','穿云弓','weapon',4,55,{atk:140,crit:.06},['archer']],
 ['dagger','短匕','weapon',1,1,{atk:8},['assassin']],['shadow_blade','影刃','weapon',4,50,{atk:130,crit:.12},['assassin']],
 ['spear','铁枪','weapon',1,5,{atk:12},['knight','warrior']],['dragon_spear','蟠龙枪','weapon',4,50,{atk:180,hp:160},['knight']],
 ['wood_staff','槐木法杖','weapon',1,1,{int:8},['mage']],['crystal_staff','晶石法杖','weapon',3,30,{int:55},['mage']],
 ['star_staff','陨星法杖','weapon',5,90,{int:240},['mage']],
 ['linen','布衣','armor',1,1,{hp:45,def:3}],['leather','皮甲','armor',2,10,{hp:110,def:8}],
 ['scale','鱼鳞甲','armor',3,25,{hp:220,def:20}],['bright','明光甲','armor',4,50,{hp:450,def:40}],
 ['black_iron','玄铁甲','armor',5,85,{hp:900,def:80}],['silk_robe','云锦法袍','armor',3,30,{hp:110,int:30},['mage']],
 ['headband','束发巾','accessory',1,1,{atk:2}],['jade_ring','玉环','accessory',2,12,{crit:.04}],
 ['talisman','镇魂符','accessory',4,55,{int:60,hp:100}],['imperial_seal','天命玉印','accessory',5,95,{crit:.12,atk:95}],
 ['pony','草原马','mount',1,1,{},['knight']],['warhorse','战马','mount',3,25,{},['knight']],['griffin','狮鹫','mount',5,75,{},['knight']]
].map(([id,name,slot,rarity,level,stats,jobs])=>({id,name,slot,rarity,level,stats,jobs:jobs||null,price:Math.round(80*rarity**2+level*12)}));
const byId=Object.fromEntries(EQUIPMENT.map(e=>[e.id,e]));
const MAPS=[
 {id:'zhongyuan',name:'九州原野',min:1,biomes:['山道','古城','竹林'],boss:'裂地兽',factions:['魏营','汉军','江东','黄巾']},
 {id:'north',name:'北境霜原',min:25,biomes:['雪原','冰湖','要塞'],boss:'冰霜巨人',factions:['白狼部','霜铁堡','苍骑盟']},
 {id:'west',name:'西陆王国',min:50,biomes:['林海','遗迹','城邦'],boss:'深渊古龙',factions:['银狮王庭','黑塔','精灵议会']},
 {id:'void',name:'天隙群岛',min:75,biomes:['浮岛','古塔','废都'],boss:'星蚀魔君',factions:['苍穹议会','灰翼军团','虚空王庭']}
];
const NAMES=['曹操','刘备','孙权','关羽','张飞','赵云','马超','黄忠','诸葛亮','徐庶','庞统','周瑜','甘宁','太史慈','吕蒙','陆逊','张辽','夏侯惇','许褚','典韦','郭嘉','荀彧','司马懿','甄宓','孙尚香','黄月英','貂蝉','华佗','魏延','姜维','徐晃','于禁','乐进','文鸯','张郃','曹仁'];
const JOBS=['warrior','archer','assassin','knight','mage'];
const stateVersion=2;
class Campaign {
 constructor(seed=1,saved=null){
  this.seed=seed>>>0; if(saved){this.state=JSON.parse(JSON.stringify(saved));this.seed=this.state.randomSeed>>>0;if(this.state.version!==stateVersion)throw Error('unsupported save version');}
  else this.state={version:stateVersion,cycle:1,day:0,timeCarry:0,gold:1000,materials:{iron:20,wood:30,cloth:10,gem:0},goods:{},equipment:{},heroes:[],factions:[],claims:{},market:{capacity:80,stock:{},sales:0},stages:{},lastStage:0,randomSeed:this.seed};
  this.active=null;this.serial=0;
 }
 rnd(){this.seed=(1664525*this.seed+1013904223)>>>0;this.state.randomSeed=this.seed;return this.seed/4294967296;}
 pick(a){if(!a.length)throw Error('empty pool');return a[Math.floor(this.rnd()*a.length)];}
 save(){return JSON.stringify(this.state);}
 hero(id){const h=this.state.heroes.find(x=>x.id===id);if(!h)throw Error('unknown hero');return h;}
 faction(id){const f=this.state.factions.find(x=>x.id===id);if(!f)throw Error('unknown faction');return f;}
 addHero(id,name,job='farmer',level=1,faction='player'){
  if(this.state.heroes.some(x=>x.id===id)||!CLASSES[job]||!Number.isInteger(level)||level<1||level>100)throw Error('invalid hero');
  const h={id,name,job,level,faction,gear:{},learned:job==='mage'?['fire','ice']:[]};this.state.heroes.push(h);return h;
 }
 changeJob(id,job){const h=this.hero(id);if(this.active||h.faction!=='player'||!CLASSES[job])throw Error('cannot change job');h.job=job;
  for(const [slot,item] of Object.entries(h.gear))if(!this.allowed(h,byId[item]))delete h.gear[slot];
  if(job==='mage'&&!h.learned.length)h.learned=['fire','ice'];return h;
 }
 allowed(h,e){return !!e&&h.level>=e.level&&(!e.jobs||e.jobs.includes(h.job));}
 learn(id,spell){const h=this.hero(id);if(this.active||h.faction!=='player'||h.job!=='mage'||!SPELLS.some(s=>s.id===spell))throw Error('unavailable spell');if(!h.learned.includes(spell)){if(this.state.gold<200)throw Error('need 200 coins');this.state.gold-=200;h.learned.push(spell);}return h;}
 addEquipment(id,n=1){if(!byId[id]||!Number.isInteger(n)||n<=0)throw Error('invalid equipment');this.state.equipment[id]=(this.state.equipment[id]||0)+n;return id;}
 equip(id,item){const h=this.hero(id),e=byId[item];if(this.active||h.faction!=='player'||!this.allowed(h,e))throw Error('invalid equipment');
  const used=this.state.heroes.filter(x=>x.faction==='player'&&x!==h).reduce((n,x)=>n+Object.values(x.gear).filter(v=>v===item).length,0);
  if((this.state.equipment[item]||0)<=used)throw Error('equipment not available');h.gear[e.slot]=item;return h;
 }
 spec(h,team,x,y){const base={hp:120,atk:22,int:12,work:15,crit:.05,def:4,speed:75};
  for(const item of Object.values(h.gear)){const e=byId[item];if(!this.allowed(h,e))continue;for(const [k,v] of Object.entries(e.stats))base[k]=(base[k]||0)+v;}
  return {name:h.name,job:h.job,level:h.level,team,x,y,base,learned:h.learned,mount:h.job==='knight'?h.gear.mount:null};
 }
 buy(item){const e=byId[item];if(!e||e.rarity>3||this.state.gold<e.price)throw Error('shop unavailable');this.state.gold-=e.price;return this.addEquipment(item);}
 forge(item){const e=byId[item];if(!e||e.slot==='mount')throw Error('cannot forge');const costs={iron:3*e.rarity,wood:e.slot==='weapon'?2*e.rarity:0,cloth:e.slot==='armor'?2*e.rarity:0,gem:e.rarity>=4?e.rarity-3:0};const price=e.price*.45|0;
  if(this.state.gold<price||Object.entries(costs).some(([k,v])=>(this.state.materials[k]||0)<v))throw Error('insufficient materials');
  this.state.gold-=price;for(const [k,v] of Object.entries(costs))this.state.materials[k]-=v;return this.addEquipment(item);
 }
 loot(level,source,job=null){const weights={wild:[65,25,9,1,0],expedition:[42,33,19,5,1],arena:[25,36,25,12,2],army:[25,35,25,12,3],boss:[0,10,30,42,18],quest:[40,35,20,5,0]}[source];if(!weights)throw Error('invalid loot source');
  const pool=EQUIPMENT.filter(e=>e.level<=level+10&&(!job||!e.jobs||e.jobs.includes(job))&&weights[e.rarity-1]>0);
  if(!pool.length)throw Error('no available gear');
  const tiers=[...new Set(pool.map(e=>e.rarity))];let point=this.rnd()*tiers.reduce((s,t)=>s+weights[t-1],0),rarity=tiers.at(-1);
  for(const t of tiers){point-=weights[t-1];if(point<0){rarity=t;break;}}
  const item=this.pick(pool.filter(e=>e.rarity===rarity));return this.addEquipment(item.id);
 }
 generateFactions(){
  if(this.state.factions.length)throw Error('already initialized');
  MAPS.forEach((m,mi)=>m.factions.forEach((name,i)=>{
    const id=m.id+'_'+i,level=clamp(m.min+i*3,1,100),count=1+mi*2+i;
    const f={id,name,map:m.id,level,initialLevel:level,army:120+mi*500+i*60,owned:false,heroIds:[]};this.state.factions.push(f);
    for(let j=0;j<count;j++){const key=id+'_'+j,job=JOBS[(mi+i+j)%JOBS.length];this.addHero(key,NAMES[(mi*9+i*3+j)%NAMES.length],job,clamp(level+j,1,100),id);f.heroIds.push(key);}
  }));return this.state.factions;
 }
 stock(id,n){if(!GOODS.some(g=>g.id===id)||!Number.isInteger(n)||n<=0)throw Error('invalid stock');
  let current=Object.values(this.state.market.stock).reduce((a,b)=>a+b,0);if(current+n>this.state.market.capacity)throw Error('market full');
  if((this.state.goods[id]||0)<n)throw Error('not enough goods');
  this.state.goods[id]-=n;this.state.market.stock[id]=(this.state.market.stock[id]||0)+n;
 }
 day(){this.state.day++;
  // Nondeployed farmers produce during campaign combat as well.
  const busy=new Set(this.active?.heroIds||[]);
  let labor=this.state.heroes.filter(h=>h.faction==='player'&&h.job==='farmer'&&!busy.has(h.id)).reduce((s,h)=>s+derived(h).work,0);
  let produced=Math.floor(labor/15);if(produced)this.state.goods.grain=(this.state.goods.grain||0)+produced;
  for(const g of GOODS){let demand=1+Math.floor(this.rnd()*3),sale=Math.min(demand,this.state.market.stock[g.id]||0);if(sale){this.state.market.stock[g.id]-=sale;this.state.gold+=sale*g.price;this.state.market.sales+=sale;}}
  if(this.state.day%7===0)for(const f of this.state.factions.filter(f=>!f.owned)){f.army+=Math.floor(10+f.level*2+f.initialLevel);f.level=Math.min(100,f.level+1);for(const id of f.heroIds)this.hero(id).level=Math.min(100,this.hero(id).level+1);}
 }
 randomStage(mapId,boss=false){const m=MAPS.find(x=>x.id===mapId);if(!m)throw Error('unknown map');const level=clamp(m.min+Math.floor(this.rnd()*22),1,100),id='explore_'+this.state.cycle+'_'+(++this.state.lastStage);
  const stage={id,map:mapId,name:boss?m.boss:this.pick(m.biomes)+' · '+this.state.lastStage,level,boss,enemyCount:boss?1:2+Math.floor(this.rnd()*5)};this.state.stages[id]=stage;return {...stage};
 }
 beginPersonal(heroIds,positions,mode='duel',reward=null){
  if(this.active||!['duel','team','ffa'].includes(mode)||new Set(heroIds).size!==heroIds.length||heroIds.length>20||heroIds.length<2||positions.length!==heroIds.length)throw Error('invalid battle');
  if(reward?.fixed&&!byId[reward.fixed])throw Error('invalid fixed reward');
  const hs=heroIds.map(id=>this.hero(id));if(mode==='duel'&&(hs.length!==2||hs[0].faction!=='player'||hs[1].faction==='player'))throw Error('duel needs player and rival');
  const specs=hs.map((h,i)=>this.spec(h,mode==='ffa'?i:h.faction==='player'?0:1,positions[i].x,positions[i].y));
  const battle=new Battle(specs,{mode,seed:(this.rnd()*0xffffffff)>>>0});
  const ticket=++this.serial;
  this.active={kind:'personal',ticket,battle,heroIds:[...heroIds],mode,reward,elapsed:0};
  return {ticket,battle};
 }
 tick(ticket,dt=1/30){const a=this.active;if(!a||!['personal','expedition'].includes(a.kind)||a.ticket!==ticket)throw Error('invalid battle ticket');
  if(!a.battle.finished){const before=a.battle.time;a.battle.tick(dt);this.state.timeCarry=(this.state.timeCarry||0)+a.battle.time-before;while(this.state.timeCarry>=10){this.state.timeCarry-=10;this.day();}}
  return a.battle.finished;
 }
 finishPersonal(ticket){const a=this.active;if(!a||a.kind!=='personal'||a.ticket!==ticket||!a.battle.finished)throw Error('battle not finished');
  const winners=a.battle.units.filter(u=>u.alive&&u.team===a.battle.winner).map(u=>this.hero(a.heroIds[u.id-1]));
  const outcome={winner:winners.map(x=>x.id),reward:null,newLevels:[]};
  if(a.mode==='duel'&&winners.length===1){const winner=winners[0];winner.level=Math.min(100,winner.level+1);outcome.newLevels.push({id:winner.id,level:winner.level});
   if(winner.faction==='player'){
    const rival=a.heroIds.find(x=>x!==winner.id),claim='duel:'+this.state.cycle+':'+rival;
    if(!this.state.claims[claim]){const r=a.reward;let item=r?.fixed;if(item&&!byId[item])throw Error('invalid fixed reward');if(item)this.addEquipment(item);else item=this.loot(this.hero(rival).level,'arena',winner.job);this.state.claims[claim]=true;outcome.reward=item;}
   }
  }
  if(a.mode==='ffa'&&winners.length===1&&winners[0].faction==='player'){
   const claim='free:'+this.state.cycle+':'+[...a.heroIds].sort().join(',');
   if(!this.state.claims[claim]){outcome.reward=a.reward?.fixed?this.addEquipment(a.reward.fixed):this.loot(winners[0].level,'arena',winners[0].job);this.state.claims[claim]=true;}
  }
  this.active=null;return outcome;
 }
 beginExpedition(stageId,heroIds,positions){
  const stage=this.state.stages[stageId];if(!stage||this.active||this.state.claims['stage:'+stageId]||heroIds.length<1||heroIds.length+stage.enemyCount>20||new Set(heroIds).size!==heroIds.length||positions.length!==heroIds.length)throw Error('invalid expedition');
  const heroes=heroIds.map(id=>this.hero(id));if(heroes.some(h=>h.faction!=='player'))throw Error('player party only');
  const players=heroes.map((h,i)=>this.spec(h,0,positions[i].x,positions[i].y));
  const foes=Array.from({length:stage.enemyCount},(_,i)=>({name:stage.boss?stage.name:'守卫 '+(i+1),job:stage.boss?'warrior':this.pick(JOBS),level:stage.level,team:1,x:W-130,y:90+i*60,base:stage.boss?{hp:800+stage.level*15,atk:40+stage.level*2}:undefined}));
  const battle=new Battle([...players,...foes],{seed:(this.rnd()*0xffffffff)>>>0});const ticket=++this.serial;
  this.active={kind:'expedition',ticket,battle,heroIds:[...heroIds],stageId,elapsed:0};return {ticket,battle};
 }
 finishExpedition(ticket){const a=this.active;if(!a||a.kind!=='expedition'||a.ticket!==ticket||!a.battle.finished)throw Error('expedition not finished');const stage=this.state.stages[a.stageId],won=a.battle.winner===0;let reward=null;
  if(won){this.state.claims['stage:'+stage.id]=true;reward=this.loot(stage.level,stage.boss?'boss':'expedition');this.state.materials.iron+=stage.boss?12:3;this.state.materials.gem+=stage.boss?2:0;this.state.gold+=stage.level*(stage.boss?20:5);}
  this.active=null;return {won,reward};
 }
 startArmy(factionId){const f=this.faction(factionId);if(this.active||f.owned)throw Error('unavailable army battle');const ticket=++this.serial;this.active={kind:'army',ticket,factionId,heroIds:[]};return ticket;}
 // Called only by native army result adapter, not personal battle UI.
 finishArmy(ticket,won){const a=this.active;if(!a||a.kind!=='army'||a.ticket!==ticket||typeof won!=='boolean')throw Error('invalid army result');const f=this.faction(a.factionId);let reward=null;
  if(won){f.owned=true;reward=this.loot(f.level,'army');this.state.gold+=f.army; }
  this.active=null;return {conquered:won,reward};
 }
 claimQuest(id,level){const claim='quest:'+this.state.cycle+':'+id;if(this.state.claims[claim])return null;const item=this.loot(level,'quest');this.state.claims[claim]=true;return item;}
 nextCycle(){if(this.active)throw Error('battle in progress');this.state.cycle++;this.state.day=0;this.state.timeCarry=0;this.state.lastStage=0;this.state.stages={};
  this.state.heroes=this.state.heroes.filter(x=>x.faction==='player');this.state.factions=[];this.generateFactions();return this.state.cycle;
 }
}
module.exports={Campaign,GOODS,EQUIPMENT,MAPS,JOBS};
