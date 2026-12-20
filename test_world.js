const assert=require('node:assert/strict');
const {Campaign,EQUIPMENT,MAPS}=require('./world.js');
let count=0;
const run=(n,f)=>{f();console.log('PASS',n);count++};
function setup(){
 const c=new Campaign(42);c.addHero('p','赵云','warrior',100);c.addHero('farmer','许田','farmer',10);c.generateFactions();return c;
}
const positions=[{x:420,y:270},{x:450,y:270}];
function finish(c,b){for(let i=0;i<6000&&!b.battle.finished;i++)c.tick(b.ticket);assert.ok(b.battle.finished);}
run('every faction has a professional hero; later factions have more heroes',()=>{
 const c=setup();assert.ok(c.state.factions.every(f=>f.heroIds.length&&f.heroIds.every(id=>c.hero(id).job!=='farmer')));assert.ok(c.state.factions.filter(f=>f.map===MAPS.at(-1).id).every(f=>f.heroIds.length>3));
});
run('duel rewards once, winner levels, no conquest, persistent claim',()=>{
 let c=new Campaign(42);c.addHero('p','赵云','warrior',90);c.generateFactions();const f=c.state.factions[0],enemy=f.heroIds[0];let a=c.beginPersonal(['p',enemy],positions,'duel',{fixed:'wood_sword'});finish(c,a);const res=c.finishPersonal(a.ticket);assert.equal(res.reward,'wood_sword');assert.equal(c.hero('p').level,91);assert.equal(f.owned,false);assert.throws(()=>c.finishPersonal(a.ticket));c=new Campaign(0,JSON.parse(c.save()));a=c.beginPersonal(['p',enemy],positions,'duel');finish(c,a);assert.equal(c.finishPersonal(a.ticket).reward,null);assert.equal(c.hero('p').level,92);
});
run('army victory alone captures territory; failure does not',()=>{
 const c=setup(),f=c.state.factions[0],id=f.id;let t=c.startArmy(id);assert.throws(()=>c.finishPersonal(t));c.finishArmy(t,false);assert.equal(f.owned,false);t=c.startArmy(id);const r=c.finishArmy(t,true);assert.ok(r.reward);assert.equal(f.owned,true);assert.throws(()=>c.finishArmy(t,true));
});
run('equipment from purchase, forging, wild loot, quest and boss',()=>{
 const c=setup();c.state.gold=100000;c.state.materials.gem=10;c.state.materials.iron=100;c.state.materials.wood=100;
 assert.equal(c.buy('wood_sword'),'wood_sword');assert.equal(c.forge('dragon_sword'),'dragon_sword');assert.equal(c.claimQuest('q',1)!==null,true);assert.equal(c.claimQuest('q',1),null);assert.ok(c.loot(100,'boss'));assert.ok(c.loot(5,'wild'));assert.throws(()=>c.buy('dragon_sword'));
});
run('mounts restricted to knights, shared inventory prevents duplicating equipped items',()=>{
 const c=setup();c.addHero('k','马超','knight',100);c.addHero('p2','关羽','warrior',100);c.addEquipment('pony');assert.throws(()=>c.equip('p','pony'));c.equip('k','pony');c.addEquipment('wood_sword');c.equip('p','wood_sword');assert.throws(()=>c.equip('p2','wood_sword'));c.changeJob('k','mage');assert.equal(c.hero('k').gear.mount,undefined);
});
run('market and idle farmers produce during personal battle',()=>{
 const c=setup();c.changeJob('p','farmer');c.addHero('v','敌将','farmer',100,'rival');c.state.goods.grain=20;c.stock('grain',20);const gold=c.state.gold;
 const a=c.beginPersonal(['p','v'],[{x:20,y:20},{x:940,y:520}]);for(let i=0;i<315;i++)c.tick(a.ticket);assert.ok(c.state.day>0);assert.ok(c.state.gold>gold);assert.ok(c.state.goods.grain>0);
});
run('random expedition and boss rewards are separate from territory',()=>{
 const c=setup();let s=c.randomStage('zhongyuan'),a=c.beginExpedition(s.id,['p'],[{x:650,y:270}]);finish(c,a);let r=c.finishExpedition(a.ticket);assert.ok(r.won&&r.reward);assert.throws(()=>c.beginExpedition(s.id,['p'],[{x:650,y:270}]));assert.ok(c.state.factions.every(f=>!f.owned));
 s=c.randomStage('zhongyuan',true);assert.equal(s.enemyCount,1);assert.ok(s.boss);
});
run('new game plus retains heroes and inventory, resets territory anytime when idle',()=>{
 const c=setup();const id=c.state.factions[0].id;c.finishArmy(c.startArmy(id),true);c.addEquipment('wood_sword');const qty=c.state.equipment.wood_sword;c.day();assert.equal(c.nextCycle(),2);assert.equal(c.state.day,0);assert.equal(c.hero('p').level,100);assert.equal(c.state.equipment.wood_sword,qty);assert.ok(c.state.factions.every(f=>!f.owned));
});
run('20-character free-for-all with one-time arena reward',()=>{
 const c=setup();const ids=['p',...c.state.factions.flatMap(f=>f.heroIds).slice(0,19)];const b=c.beginPersonal(ids,ids.map((_,i)=>({x:50+(i%5)*180,y:50+Math.floor(i/5)*120})),'ffa');assert.equal(b.battle.units.length,20);finish(c,b);const result=c.finishPersonal(b.ticket);assert.ok(result.winner.length<=1);assert.ok(c.state.factions.every(f=>!f.owned));
});
console.log('Passed '+count+' campaign tests');
