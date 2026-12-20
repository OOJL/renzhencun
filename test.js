const assert=require('node:assert/strict');
const {Battle,CLASSES,derived}=require('./engine.js');
let count=0;
function run(name,fn){fn();count++;console.log('PASS',name)}
function pair(job,level=1,opponent='warrior',extra={}){
 return new Battle([{name:'测试者',job,level,team:0,x:160,y:270,base:extra},{name:'对手',job:opponent,level:1,team:1,x:310,y:270,base:{hp:50000,atk:15}}],{mode:'duel',seed:21})
}
run('six classes and 100-level growth',()=>{
 assert.equal(Object.keys(CLASSES).length,6);
 assert.equal(derived({job:'warrior',level:100}).atk-derived({job:'warrior',level:1}).atk,990);
 assert.equal(derived({job:'farmer',level:100}).work-derived({job:'farmer',level:1}).work,990);
 assert.equal(derived({job:'mage',level:100}).int-derived({job:'mage',level:1}).int,99);
 assert.equal(derived({job:'archer',level:100}).shotMult,1.99);
});
run('basic attack and being hit each yield one mana',()=>{let b=pair('warrior'),[u,v]=b.units;b.attack(u,v);assert.equal(u.mana,1);assert.equal(v.mana,1);b.attack(u,v,{extra:true});assert.equal(u.mana,1);assert.equal(v.mana,2)});
run('warrior tier 1 healing and buff',()=>{let b=pair('warrior'),[u]=b.units;u.hp=40;u.mana=20;b.cast(u);assert.equal(u.hp,58);assert.equal(u.boostHits,3);assert.equal(u.boostMult,1.1)});
run('warrior level 100 revive once',()=>{let b=pair('warrior',100),[u,v]=b.units;u.mana=20;b.cast(u);assert.ok(u.reviveAvailable);assert.equal(u.damageBuff,1.5);b.harm(v,u,1e6);assert.equal(u.hp,u.st.hp);assert.equal(u.reviveAvailable,false);b.harm(v,u,1e6);assert.equal(u.alive,false)});
run('archer level 100 charged sniper',()=>{let b=pair('archer',100),[u,v]=b.units;u.mana=15;b.cast(u);assert.equal(b.events[0].type,'snipe');assert.equal(b.events[0].at,1.5);b.time=1.5;let before=v.hp;b.processEvents();assert.ok(v.hp<before)});
run('assassin executes and gains permanent battle attack',()=>{let b=pair('assassin',100),[u,v]=b.units;assert.ok(Math.abs(u.x-v.x)<30);b.harm(u,v,1e7);assert.equal(u.kills,1);assert.ok(Math.abs(u.damageBuff-1.1)<1e-10)});
run('knight mount inheritance and tier-50 knockback charges',()=>{let a=derived({job:'knight',level:10,mount:'warhorse'}),c=derived({job:'knight',level:100,mount:'warhorse'});assert.equal(a.hp,430);assert.equal(c.hp,2360);let b=pair('knight',50),[u]=b.units;u.mana=20;b.cast(u);assert.equal(u.knockHits,3)});
run('mage meteor schedules twenty impacts over ten seconds',()=>{let b=pair('mage',100),[u]=b.units;u.mana=30;b.cast(u);assert.equal(b.events.length,20);assert.equal(b.events[0].at,.5);assert.equal(b.events[19].at,10)});
run('mage control duration increases by five seconds at level 50',()=>{let b=pair('mage',50),[u,v]=b.units;b.castSpell(u,'ice');assert.equal(v.frozenUntil,6.6)});
run('farmer cannot generate mana',()=>{let b=pair('farmer'),[u,v]=b.units;b.attack(u,v);assert.equal(u.mana,0);assert.equal(b.cast(u),false)});
run('20 units supported, 21 rejected',()=>{let s=Array.from({length:20},(_,i)=>({job:'warrior',team:i%2}));assert.equal(new Battle(s).units.length,20);assert.throws(()=>new Battle([...s,s[0]]))});
run('deterministic automated battle resolves',()=>{const spec=[{job:'knight',team:0,level:10,x:200,y:200},{job:'mage',team:0,level:10,x:100,y:300},{job:'archer',team:1,level:10,x:800,y:200},{job:'assassin',team:1,level:10,x:850,y:300}];let a=new Battle(spec),b=new Battle(spec);for(let i=0;i<5401;i++){a.tick();b.tick();if(a.finished&&b.finished)break;}assert.ok(a.finished);assert.deepEqual(a.units,b.units);assert.equal(a.winner,b.winner)});
console.log('Passed '+count+' tests');
