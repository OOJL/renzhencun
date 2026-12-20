const assert=require('node:assert/strict');
const {Battle,CLASSES,MOUNTS,canUseMount,derived,tier,MAX_LEVEL}=require('./engine.js');
let count=0;
function run(name,fn){fn();count++;console.log('PASS',name)}
function pair(job,level=1,opponent='warrior',extra={}){
 return new Battle([{name:'测试者',job,level,team:0,x:160,y:270,base:extra},{name:'对手',job:opponent,level:1,team:1,x:310,y:270,base:{hp:50000,atk:15}}],{mode:'duel',seed:21});
}
run('six classes, 200-level growth, clamps and skill thresholds',()=>{
 assert.equal(Object.keys(CLASSES).length,6);
 assert.equal(MAX_LEVEL,200);
 assert.equal(derived({job:'warrior',level:200}).atk-derived({job:'warrior',level:1}).atk,1990);
 assert.equal(derived({job:'farmer',level:200}).work-derived({job:'farmer',level:1}).work,1990);
 assert.equal(derived({job:'mage',level:200}).int-derived({job:'mage',level:1}).int,199);
 assert.equal(derived({job:'archer',level:200}).shotMult,1.995);
 assert.deepEqual(derived({job:'warrior',level:999}),derived({job:'warrior',level:200}));
 assert.deepEqual([1,9,10,49,50,99,100,200].map(tier),[0,0,1,1,2,2,3,3]);
});
run('28 mounts with multi-class 35% riding, farmer ox work and knight 50%/100% mastery',()=>{
 assert.equal(Object.keys(MOUNTS).length,28);
 const k10=derived({job:'knight',level:10,mount:'warhorse'}),k100=derived({job:'knight',level:100,mount:'warhorse'});
 assert.equal(k10.hp,430);assert.equal(k100.hp,2360);
 const wBase=derived({job:'warrior',level:50}),wMounted=derived({job:'warrior',level:50,mount:'warhorse'});
 assert.equal(wMounted.hp-wBase.hp,Math.round(260*.35));
 assert.equal(wMounted.atk-wBase.atk,Math.round(45*.35));
 assert.ok(wMounted.speed>wBase.speed);
 assert.equal(canUseMount('farmer','green_ox'),true);
 assert.equal(canUseMount('warrior','green_ox'),false);
 const fBase=derived({job:'farmer',level:20}),fOx=derived({job:'farmer',level:20,mount:'green_ox'});
 assert.equal(fOx.work-fBase.work,90);
 const tempered=derived({job:'knight',level:100,mount:'red_hare',mountMult:1.6});
 assert.equal(tempered.hp-(120+20*99),Math.round(1100*1.6));
});
run('basic attack and being hit each yield one mana',()=>{
 let b=pair('warrior'),[u,v]=b.units;b.attack(u,v);assert.equal(u.mana,1);assert.equal(v.mana,1);
 b.attack(u,v,{extra:true});assert.equal(u.mana,1);assert.equal(v.mana,2);
});
run('warrior tier 1 healing and level 100 revive once',()=>{
 let b=pair('warrior'),[u]=b.units;u.hp=40;u.mana=20;b.cast(u);assert.equal(u.hp,58);assert.equal(u.boostHits,3);
 let b2=pair('warrior',100),[u2,v2]=b2.units;u2.mana=20;b2.cast(u2);assert.ok(u2.reviveAvailable);
 b2.harm(v2,u2,1e6);assert.equal(u2.hp,u2.st.hp);assert.equal(u2.reviveAvailable,false);
 b2.harm(v2,u2,1e6);assert.equal(u2.alive,false);
});
run('archer level 100 charged sniper and dead-target retargeting',()=>{
 const b=new Battle([{job:'archer',level:100,team:0},{job:'farmer',team:1,base:{hp:10000}},{job:'warrior',team:1,base:{hp:10000}}]),u=b.units[0];
 u.mana=15;b.cast(u);const locked=b.units.find(v=>v.id===b.events[0].v),other=b.units.find(v=>v.team===1&&v!==locked);
 b.harm(u,locked,1e9);const hp=other.hp;b.time=1.5;b.processEvents();assert.ok(other.hp<hp);
});
run('assassin kill bonus caps at +100% and records exact defeatedIds',()=>{
 const b=new Battle([{job:'assassin',level:200,team:0},...Array.from({length:12},()=>({job:'farmer',team:1}))]),u=b.units[0];
 for(const v of b.units.slice(1))b.harm(u,v,1e9);
 assert.equal(u.kills,12);assert.equal(u.damageBuff,2);assert.deepEqual(u.defeatedIds,b.units.slice(1).map(v=>v.id));
});
run('knight L1 charge, L10 rush, L50/100 knockback charges and aura',()=>{
 const b1=pair('knight',1,'warrior',{crit:0});b1.units[0].mana=20;assert.ok(b1.cast(b1.units[0]));assert.ok(b1.fx.some(f=>f.label==='冲撞'));
 const b10=pair('knight',10,'warrior',{crit:0});b10.units[1].x=900;b10.units[0].mana=20;assert.ok(b10.cast(b10.units[0]));assert.ok(b10.fx.some(f=>f.label==='冲刺'));
 const b50=new Battle([{job:'knight',level:50,team:0,x:100,y:200,base:{crit:0}},{job:'farmer',team:0,x:100,y:250},{job:'farmer',team:1,x:130,y:200,base:{hp:1}},{job:'warrior',team:1,x:150,y:200,base:{hp:9999}}]);
 const [k,ally,dead,live]=b50.units;assert.equal(b50.getSpeed(ally),ally.st.speed*1.3);
 k.knockHits=3;b50.attack(k,dead);assert.equal(k.knockHits,3);b50.attack(k,live);assert.equal(k.knockHits,2);
});
run('mage level 50 +20% next damaging skill and level 100 meteor boost',()=>{
 const b=pair('mage',50),[u,v]=b.units;let hp=v.hp;b.castSpell(u,'ice');const d1=hp-v.hp;assert.equal(v.frozenUntil,1.6);assert.equal(u.nextSkillBoost,1.2);
 hp=v.hp;b.time=2;b.castSpell(u,'ice');assert.ok(Math.abs((hp-v.hp)-d1*1.2)<1e-8);
 const b100=pair('mage',100),[m]=b100.units;m.mana=30;b100.cast(m);assert.equal(b100.events.length,20);assert.equal(m.nextSkillBoost,1.2);
});
run('farmer zero mana and deterministic 20-unit battle',()=>{
 let f=pair('farmer');f.attack(f.units[0],f.units[1]);assert.equal(f.units[0].mana,0);assert.equal(f.cast(f.units[0]),false);
 let s=Array.from({length:20},(_,i)=>({job:'warrior',team:i%2}));assert.equal(new Battle(s).units.length,20);assert.throws(()=>new Battle([...s,s[0]]));
});
console.log('Passed '+count+' engine tests');