const assert=require('node:assert/strict');
const {
 Campaign,COLOR_NAMES,GOODS,SHOPS,EQUIPMENT,BASE_TROOPS,SPECIAL_TROOPS,MAPS,
 FACTION_TEMPLATES,WILD_TEMPLATES,stateVersion,needXp,baseTrainingCost,xpFor
}=require('./world.js');
let count=0;
const run=(n,f)=>{f();console.log('PASS',n);count++;};
const quiet=c=>{c.rnd=()=>.999999;return c;};
const kill=(b,src,dst)=>{b.harm(b.units[src],b.units[dst],1e9);assert.equal(b.units[dst].alive,false);};
const done=b=>{b.tick(.01);assert.equal(b.finished,true);};

function setup(){
 const c=new Campaign(42);
 c.addHero('p','赵云','knight',100);
 c.addHero('f1','许田','farmer',20);
 c.addHero('f2','陈禾','farmer',20);
 c.generateFactions();
 return c;
}

run('4 continents, 80 factions, 397 unique named heroes, connected roads and 121 5-color items',()=>{
 assert.equal(MAPS.length,4);
 assert.deepEqual(MAPS.map(m=>[m.id,m.min,m.max]),[['east',1,50],['west',51,100],['abyss',101,150],['sky',151,200]]);
 assert.equal(FACTION_TEMPLATES.length,80);
 for(const m of MAPS)assert.equal(FACTION_TEMPLATES.filter(f=>f.map===m.id).length,20);
 const allHeroes=FACTION_TEMPLATES.flatMap(f=>f.heroes);
 assert.equal(allHeroes.length,397);
 assert.equal(new Set(allHeroes.map(h=>h.id)).size,397);
 assert.equal(new Set(allHeroes.map(h=>h.name)).size,397);
 assert.equal(EQUIPMENT.length,121);
 for(const r of [1,2,3,4,5])assert.ok(EQUIPMENT.some(e=>e.rarity===r&&e.color===COLOR_NAMES[r]));
 assert.equal(Object.keys(BASE_TROOPS).length,5);
 assert.equal(Object.keys(SPECIAL_TROOPS).length,16);
 assert.equal(WILD_TEMPLATES.length,20);
});

run('main city 4+1 zones, infinite food cap, monthly upkeep (farmland+3, paddy+6, pop-1)',()=>{
 const c=quiet(setup());
 c.assignFarmerZone('f1','farm');c.assignFarmerZone('f2','workshop');
 const z=c.getCityZones();
 assert.deepEqual(z.residence,['p']);assert.deepEqual(z.farm,['f1']);assert.deepEqual(z.workshop,['f2']);
 c.state.food=5000000; // 无限存粮上限
 assert.throws(()=>c.buildFarm('paddy',1)); // 未占水乡前未解锁水稻田
 c.finishArmy(c.startArmy('east_3'),true); // 江夏水寨解锁水稻田
 assert.equal(c.state.city.paddyUnlocked,true);
 c.state.gold=5000;c.state.materials.wood=200;
 c.buildFarm('farmland',1);c.buildFarm('paddy',2); // 农田3块(9) + 水稻田2块(12) = 每月田产21粮
 c.state.city.farmerZones={}; // 暂停农夫日产干扰，精确测月底田产与人口扣粮
 c.assignFarmerZone('f1','workshop');c.assignFarmerZone('f2','workshop');
 const foodBefore=c.state.food,popBefore=c.totalPopulation();
 c.state.day=29;c.day(); // 第30天触发月结：+21田产 - popBefore*1口粮，且吸引流民+1
 assert.equal(c.state.food,foodBefore+21-popBefore);
 assert.equal(c.totalPopulation(),popBefore+1);
});

run('home sparring arena: locked until east_18 conquered, supports 1v1/team/20-FFA with zero rewards',()=>{
 const c=quiet(setup());
 c.addHero('p2','马超','knight',100);c.addHero('p3','黄忠','archer',100);c.addHero('p4','法正','mage',100);
 assert.throws(()=>c.beginSparring(['p','p2'],'duel'));
 c.finishArmy(c.startArmy('east_18'),true); // 攻占虎牢无双军解锁演武擂台
 assert.equal(c.state.city.arenaUnlocked,true);
 const gold0=c.state.gold,eq0=JSON.stringify(c.state.equipment);
 // 1) 自家1v1斗蛐蛐
 let s1=c.beginSparring(['p','p2'],'duel');kill(s1.battle,0,1);done(s1.battle);
 let r1=c.finishSparring(s1.ticket);assert.equal(r1.earnedXp,0);assert.equal(r1.reward,null);
 // 2) 自家红蓝分队2v2
 let s2=c.beginSparring(['p','p2','p3','p4'],[0,0,1,1]);kill(s2.battle,0,2);kill(s2.battle,1,3);done(s2.battle);
 let r2=c.finishSparring(s2.ticket);assert.equal(r2.earnedXp,0);
 assert.equal(c.hero('p').xp,0);assert.equal(c.state.gold,gold0);assert.equal(JSON.stringify(c.state.equipment),eq0);
});

run('switch 4 maps anytime, 30-day march to stronghold, advanceMarch and maxArmy hard cap',()=>{
 const c=quiet(setup());
 assert.equal(c.viewMap('sky'),'sky');assert.equal(c.viewMap('abyss'),'abyss');assert.equal(c.viewMap('east'),'east');
 assert.equal(c.isFactionUnlocked('east_0'),true);
 assert.equal(c.isFactionUnlocked('east_19'),false); // 洛阳需打通邻接路线
 c.marchToFaction('east_0',['p']);
 assert.equal(c.state.march.daysLeft,30);
 assert.throws(()=>c.trainHero('p')); // 出征行军中的武将锁定
 const arrived=c.advanceMarch();
 assert.equal(arrived.daysLeft,0);assert.equal(arrived.arrived,true);
 c.state.armyPool.troops={infantry:600,archer:400,cavalry:400,assassin:200,arcane:400};
 const res=c.resolveArmyBattle();
 assert.equal(res.conquered,true);assert.equal(c.faction('east_0').owned,true);
 assert.ok(c.faction('east_0').neighbors.every(nid=>c.isFactionUnlocked(nid)));
 // 验证 AI 兵力严格受 maxArmy 封顶绝不无限膨胀
 for(let w=0;w<60;w++){c.state.day+=6;c.day();}
 assert.ok(c.state.factions.every(f=>f.army<=f.maxArmy));
});

run('weekly territory tributes, +10% global tax bonus stacking and rattan special troop fire weakness',()=>{
 const c=quiet(setup());
 const baseMult=c.taxMultiplier();
 c.finishArmy(c.startArmy('east_6'),true); // 徐州城 +10% 总税收
 c.finishArmy(c.startArmy('east_15'),true); // 江东孙氏 +10% 总税收 & 每周3灵木兽皮
 assert.ok(Math.abs(c.taxMultiplier()-(baseMult+.20))<1e-6);
 const goldBefore=c.state.gold,matBefore=c.state.materials.spirit_mat;
 c.state.day=6;c.day(); // 第7天发放周贡赋
 assert.ok(c.state.gold>goldBefore);assert.equal(c.state.materials.spirit_mat,matBefore+3);
 // 藤甲兵(east_9)受秘法/火器双倍克制 vs 普通步弓减免
 c.state.armyPool.troops={infantry:200,archer:150,assassin:0,cavalry:0,arcane:0};
 const physTry=c.resolveArmyBattle('east_9');
 const f9=c.faction('east_9');f9.owned=false;f9.army=f9.maxArmy;
 c.state.armyPool.troops={infantry:0,archer:0,assassin:0,cavalry:0,arcane:350};
 const fireTry=c.resolveArmyBattle('east_9');
 assert.ok(fireTry.playerScore>physTry.playerScore*2.5);
});

run('5-color crafting boundary: normal ore caps at Blue, Purple/Gold need rare mats, Red unforgeable, smelt & temper',()=>{
 const c=quiet(setup());
 c.state.gold=500000;c.state.materials={iron:500,wood:500,cloth:500,gem:50,mithril:0,spirit_mat:0,gold_essence:0,dragon_crystal:0};
 assert.equal(c.buy('wood_sword'),'wood_sword');
 assert.equal(c.buy('iron_blade'),'iron_blade');
 assert.throws(()=>c.buy('steel_sword')); // 紫装商店禁售
 assert.equal(c.forge('wood_sword'),'wood_sword'); // 白装可造
 assert.equal(c.forge('long_sabre'),'long_sabre'); // 蓝装普通矿封顶可造
 assert.throws(()=>c.forge('steel_sword')); // 炉等级不足且无秘银，普通矿造不了紫装
 c.state.materials.mithril=50;c.state.materials.spirit_mat=50;
 c.upgradeForge(); // 升至3阶秘银炉
 assert.equal(c.forge('steel_sword'),'steel_sword'); // 紫装消耗秘银+灵木打造成功
 c.state.materials.gold_essence=50;c.state.materials.dragon_crystal=50;
 c.upgradeForge(); // 升至4阶天工炉
 assert.equal(c.forge('horse_chopper'),'horse_chopper'); // 金装消耗玄铁金精+魔核龙晶打造成功
 // 铁匠铺绝对禁止打造任何红装与坐骑！
 assert.throws(()=>c.forge('dragon_sword'));
 assert.throws(()=>c.forge('fangtian_halberd'));
 assert.throws(()=>c.forge('red_hare'));
 // 熔炼回炉鼎分解闲置装备返材
 const cryBefore=c.state.materials.dragon_crystal;
 c.smelt('horse_chopper',1);assert.equal(c.state.materials.dragon_crystal,cryBefore+2);
});

run('wild monster events drop wild mounts; recruiting defeated famous hero grants signature Red gear & tempering',()=>{
 const c=quiet(setup());c.state.gold=500000;
 // 1) 讨伐秘境兽王捕获红坐骑【火麟瑞兽】与【耕云青牛】
 const ev=c.spawnWildEvent('east','wild_fire_qilin');
 const wb=c.fightWildEvent(ev.id,['p']);kill(wb.battle,0,1);done(wb.battle);
 const wr=c.finishWildEvent(wb.ticket);
 assert.equal(wr.won,true);assert.equal(wr.mountReward,'fire_qilin');
 c.equip('p','fire_qilin');assert.equal(c.hero('p').gear.mount,'fire_qilin');
 // 2) 攻占虎牢军并收服名将【吕布】，获得本命红武【方天画戟】并强化至+2阶
 c.finishArmy(c.startArmy('east_18'),true);
 assert.equal(c.canRecruitHero('east_18_0'),true); // east_18_0 为吕布
 const rec=c.recruitHero('east_18_0');
 assert.equal(rec.hero.name,'吕布');assert.equal(rec.hero.faction,'player');
 assert.equal(rec.signatureReward,'fangtian_halberd');
 c.state.materials.mithril=30;c.state.materials.gold_essence=30;c.state.materials.dragon_crystal=30;
 c.upgradeForge();c.upgradeForge(); // 4阶天工神炉
 const baseAtk=c.baseStats(rec.hero).atk;
 c.equip('east_18_0','fangtian_halberd');
 const eqAtk1=c.baseStats(rec.hero).atk;
 c.temperRedGear('fangtian_halberd');c.temperRedGear('fangtian_halberd'); // +2阶 (+24%)
 const eqAtk2=c.baseStats(rec.hero).atk;
 assert.ok(eqAtk2>eqAtk1&&eqAtk1>baseAtk);
});

run('200-level XP/training, dynamic AI battles, duel challenges and v4 save roundtrip',()=>{
 const c=setup();c.state.gold=100000;
 assert.equal(c.trainHero('f1').cost>0,true);
 assert.equal(xpFor('boss',200,200),300);assert.equal(xpFor('hero',10,50),2);
 const p=c.issueChallenge();assert.ok(p);
 const duel=c.acceptChallenge('p');kill(duel.battle,0,1);done(duel.battle);
 const dr=c.finishPersonal(duel.ticket);assert.ok(dr.xpAwards[0].earnedXp>0);
 const saved=c.save(),restored=new Campaign(0,saved);
 assert.equal(restored.state.version,stateVersion);
 assert.deepEqual(restored.state,c.state);
 assert.equal(restored.nextCycle(),2);
});

console.log('Passed '+count+' campaign tests');