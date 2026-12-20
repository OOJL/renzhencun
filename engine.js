/* 九州异界：独立原创战斗引擎。No game assets or code imported. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RealmArena=api})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const W=960,H=540;
const CLASSES={
 warrior:{name:'战士',hp:10,atk:10,int:0,work:0,mana:20,speed:1.15,range:40,interval:1.05,color:'#d68b5c',glyph:'战'},
 archer:{name:'射手',hp:0,atk:1,int:0,work:0,mana:15,speed:1,range:220,interval:1.10,color:'#7bbd8e',glyph:'弓'},
 assassin:{name:'刺客',hp:0,atk:1,int:0,work:0,mana:20,speed:1,range:34,interval:.66,color:'#af8fe1',glyph:'刺'},
 knight:{name:'骑士',hp:20,atk:5,int:0,work:0,mana:20,speed:1,range:48,interval:1.25,color:'#e3c679',glyph:'骑'},
 mage:{name:'法师',hp:0,atk:0,int:1,work:0,mana:30,speed:1,range:190,interval:1.15,color:'#72bbe7',glyph:'法'},
 farmer:{name:'农夫',hp:0,atk:0,int:0,work:10,mana:0,speed:1,range:34,interval:1.25,color:'#c6b68b',glyph:'农'}
};
const MOUNTS={pony:{name:'草原马',hp:130,atk:20},warhorse:{name:'战马',hp:260,atk:45},griffin:{name:'狮鹫',hp:420,atk:85}};
const SPELLS=[
 {id:'fire',name:'火球爆裂',color:'#ff9866',mult:1.7,desc:'目标与附近敌人受到法术伤害'},
 {id:'ice',name:'霜环',color:'#91ddff',mult:1.0,desc:'区域伤害并冻结1.6秒'},
 {id:'thunder',name:'连锁雷光',color:'#f7dc86',mult:1.5,desc:'在最多三个敌人之间传导'},
 {id:'shadow',name:'暗影侵蚀',color:'#b591e9',mult:1.35,desc:'伤害并降低敌人输出20%'},
 {id:'holy',name:'圣愈',color:'#c7f1ad',mult:1.8,desc:'治疗附近友军'},
 {id:'earth',name:'大地裂震',color:'#d8ba80',mult:1.2,desc:'区域伤害并击晕1.2秒'},
 {id:'wind',name:'风压',color:'#b4f0d5',mult:1.1,desc:'伤害并击退附近敌人'}
];
const SKILL_NAMES={
 warrior:['斗志','坚毅','狂战','不灭战魂'],
 archer:['追射','后撤射击','近身击退','极远狙击'],
 assassin:['突刺','影袭','连环追猎','死亡印记'],
 knight:['骑乘','共生','阵线冲击','人骑合一'],
 mage:['双重咏唱','强化咏唱','时间延滞','陨星风暴'],
 farmer:['耕作','耕作','耕作','耕作']
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const tier=l=>l>=100?3:l>=50?2:l>=10?1:0;
function derived(spec){
 const c=CLASSES[spec.job]||CLASSES.warrior,l=clamp(Math.floor(Number(spec.level)||1),1,100),n=l-1,m=MOUNTS[spec.mount];
 const b={hp:120,atk:22,int:12,work:15,crit:.05,def:4,speed:75,...spec.base};
 let hp=b.hp+c.hp*n,atk=b.atk+c.atk*n,magic=b.int+c.int*n,speed=b.speed*c.speed;
 if(spec.job==='knight'&&l>=10&&m){const f=l>=100?1:.5;hp+=m.hp*f;atk+=m.atk*f; speed*=1.3;}
 return {hp,atk,int:magic,work:b.work+c.work*n,crit:b.crit,def:b.def,speed,mana:c.mana,range:c.range,interval:c.interval,shotMult:spec.job==='archer'?1+n*.01:1};
}
class Battle{
 constructor(specs,opts={}){
  if(specs.length<2||specs.length>20)throw new Error('角色数量必须为2～20');
  this.time=0;this.mode=opts.mode||'team';if(this.mode==='duel'&&specs.length!==2)throw new Error('单挑必须恰好2人');
  this.randomSeed=(opts.seed??20260103)>>>0;this.log=[];this.fx=[];this.events=[];this.finished=false;this.winner=null;
  this.units=specs.map((s,i)=>{
   const job=CLASSES[s.job]?s.job:'warrior',level=clamp(Math.round(s.level||1),1,100),st=derived({...s,job,level});
   return {id:i+1,name:s.name||'武将'+(i+1),team:this.mode==='ffa'?i:(s.team??(i%2)),job,level,st,x:clamp(s.x??(i%2?W-130:130),20,W-20),y:clamp(s.y??(60+i*35)%(H-40)+20,20,H-20),hp:st.hp,mana:0,alive:true,attackTimer:0,castUntil:0,frozenUntil:0,weakUntil:0,damageBuff:1,critBuff:0,boostHits:0,boostMult:1,stepCrit:0,knockHits:0,reviveAvailable:false,reviveGranted:false,kills:0,damage:0,healing:0,learned:(s.learned||SPELLS.map(x=>x.id)).filter(e=>SPELLS.some(x=>x.id===e)),mount:job==='knight'&&MOUNTS[s.mount]?s.mount:null};
  });
  if(new Set(this.units.map(u=>u.team)).size<2)throw new Error('至少需要两个不同阵营');
  for(const u of this.units)if(u.job==='assassin')this.blink(u,this.enemies(u).sort((a,b)=>u.x<W/2?b.x-a.x:a.x-b.x)[0],true);
  this.note('战斗开始');
 }
 rand(){this.randomSeed=(1664525*this.randomSeed+1013904223)>>>0;return this.randomSeed/4294967296}
 note(s){this.log.unshift({at:this.time,text:s});if(this.log.length>140)this.log.pop();}
 enemies(u){return this.units.filter(v=>v.alive&&v.team!==u.team);}
 allies(u){return this.units.filter(v=>v.alive&&v.team===u.team);}
 nearest(u){return this.enemies(u).sort((a,b)=>dist(u,a)-dist(u,b)||a.id-b.id)[0];}
 addFx(type,a,b,color='#ffffff',label=''){this.fx.push({type,x:a.x,y:a.y,tx:b.x,ty:b.y,color,label,t:this.time,ttl:type==='projectile'?.35:type==='area'?.48:.65});}
 mana(u,n=1){if(u.alive&&u.st.mana)u.mana=Math.min(u.st.mana,u.mana+n);}
 heal(u,amount,from=u){if(!u.alive)return 0;let n=Math.min(u.st.hp-u.hp,Math.max(0,amount));u.hp+=n;from.healing+=n;if(n>0)this.addFx('text',u,u,'#a9f6b5','+'+Math.round(n));return n;}
 blink(u,v,back=false){if(!v||!u.alive)return;let x=v.x+(back?(u.x<W/2?26:-26):0),y=v.y+(back?0:26);this.addFx('line',u,{x,y},'#ca9dff','闪现');u.x=clamp(x,16,W-16);u.y=clamp(y,16,H-16);}
 harm(src,dst,raw,kind='physical',opts={}){
  if(!src.alive||!dst.alive||src.team===dst.team||raw<=0)return 0;
  let crit=false;
  if(opts.canCrit){crit=this.rand()<clamp(src.st.crit+src.critBuff+(src.boostHits>0?src.stepCrit:0),0,1);}
  let amount=raw*(src.damageBuff||1)*(src.weakUntil>this.time?.8:1)*(crit?1.5:1);
  if(kind==='physical')amount=Math.max(1,amount-dst.st.def);
  amount=Math.max(0,amount);let dealt=Math.min(dst.hp,amount);dst.hp-=amount;src.damage+=dealt;
  this.mana(dst);
  this.addFx('text',dst,dst,crit?'#ffe28a':kind==='magic'?'#c1b6ff':'#fff0df',(crit?'暴击 ':'')+Math.round(dealt));
  if(dst.hp<=0){
   if(dst.reviveAvailable){dst.reviveAvailable=false;dst.hp=dst.st.hp;dst.frozenUntil=0;this.note(dst.name+' 满血复活！');this.addFx('area',dst,dst,'#f8e3a1','复活');}
   else{dst.hp=0;dst.alive=false;src.kills++;this.note(src.name+' 击败 '+dst.name);if(src.job==='assassin'&&src.level>=100){src.damageBuff+=.1;this.note(src.name+' 击杀成长 +10%');}if(src.job==='assassin'&&src.level>=50){this.blink(src,this.nearest(src));}}
  }
  return dealt;
 }
 knockback(src,dst,distance,impact=0){
  if(!dst.alive)return;
  let dx=dst.x-src.x,dy=dst.y-src.y,d=Math.hypot(dx,dy)||1,ox=dst.x,oy=dst.y;
  dst.x=clamp(dst.x+dx/d*distance,15,W-15);dst.y=clamp(dst.y+dy/d*distance,15,H-15);
  if(impact>0){for(const e of this.enemies(src)){if(e===dst||!e.alive)continue;let vx=dst.x-ox,vy=dst.y-oy,q=clamp(((e.x-ox)*vx+(e.y-oy)*vy)/(vx*vx+vy*vy||1),0,1);if(Math.hypot(e.x-(ox+q*vx),e.y-(oy+q*vy))<27)this.harm(src,e,impact*.5,'physical');}}
  this.addFx('line',{x:ox,y:oy},dst,'#e8c675','击退');
 }
 attack(u,v,{extra=false,mult=1}={}){
  if(!v||!v.alive||!u.alive)return;
  const isMagic=u.job==='mage',isRanged=u.st.range>100;
  const hitMult=mult*(u.boostHits>0?u.boostMult:1);
  let raw=(isMagic?u.st.int*2:u.st.atk)*u.st.shotMult*hitMult;
  this.addFx(isRanged?'projectile':'line',u,v,isMagic?'#a7cdf8':u.job==='archer'?'#a9dd9c':'#f0c18d');
  const dealt=this.harm(u,v,raw,isMagic?'magic':'physical',{canCrit:true});
  if(!extra){this.mana(u);if(u.boostHits>0)u.boostHits--;if(u.knockHits>0){u.knockHits--;this.knockback(u,v,100,dealt);}}
 }
 castSpell(u,id,boost=1){
  const s=SPELLS.find(a=>a.id===id);if(!s)return;
  const enemies=this.enemies(u),target=this.nearest(u),power=u.st.int*2*s.mult*boost,control=u.level>=50?5:0;
  this.note(u.name+' 施放 '+s.name);
  if(id==='holy'){const a=this.allies(u).sort((a,b)=>a.hp/a.st.hp-b.hp/b.st.hp)[0];if(a){this.heal(a,power,u);this.addFx('area',a,a,s.color,s.name);}return;}
  if(!target)return;
  this.addFx('area',target,target,s.color,s.name);
  let victims=[];
  if(id==='thunder')victims=enemies.sort((a,b)=>dist(target,a)-dist(target,b)).slice(0,3);
  else if(id==='shadow')victims=[target];
  else victims=enemies.filter(v=>dist(v,target)<=((id==='fire'||id==='earth'||id==='ice')?85:65));
  for(const e of victims){this.harm(u,e,power,'magic');if(!e.alive)continue;if(id==='ice')e.frozenUntil=Math.max(e.frozenUntil,this.time+1.6+control);if(id==='earth')e.frozenUntil=Math.max(e.frozenUntil,this.time+1.2+control);if(id==='shadow')e.weakUntil=Math.max(e.weakUntil,this.time+4+control);if(id==='wind')this.knockback(u,e,75);}
 }
 cast(u){
  if(!u.alive||u.st.mana===0||u.mana<u.st.mana||u.castUntil>this.time)return false;
  const l=u.level,t=tier(l),target=this.nearest(u);
  if(u.job==='knight'&&l<50)return false;
  if(!target)return false;
  u.mana=0;this.note(u.name+' · '+SKILL_NAMES[u.job][t]);
  switch(u.job){
   case 'warrior':{
    if(l>=100&&!u.reviveGranted){u.reviveGranted=true;u.reviveAvailable=true;u.damageBuff+=.5;u.critBuff+=.15;this.note(u.name+' 获得完美复活与战斗增益');}
    else{const a=l>=50?.6:l>=10?.3:.15;this.heal(u,u.st.hp*a);u.boostHits=3;u.boostMult=1+(l>=50?.3:l>=10?.15:.1);u.stepCrit=l>=50?.12:0;}break;
   }
   case 'archer':{
    if(l>=100){const corners=[{x:30,y:30},{x:W-30,y:30},{x:30,y:H-30},{x:W-30,y:H-30}];let c=corners.sort((a,b)=>Math.min(...this.enemies(u).map(e=>dist(b,e)))-Math.min(...this.enemies(u).map(e=>dist(a,e))))[0];this.addFx('line',u,c,'#b8f2cb','滑行');u.x=c.x;u.y=c.y;const foes=this.enemies(u),v=foes[Math.floor(this.rand()*foes.length)];u.castUntil=this.time+1.5;this.events.push({at:u.castUntil,type:'snipe',u:u.id,v:v.id});}
    else{this.attack(u,target,{extra:true});let close=this.enemies(u).filter(v=>dist(u,v)<105);if(l>=50){for(const v of close)this.knockback(u,v,105);}else if(l>=10&&close.length){const v=close.sort((a,b)=>dist(a,u)-dist(b,u))[0];this.knockback(v,u,110);}}break;
   }
   case 'assassin':this.attack(u,target,{extra:true,mult:l>=10?1.30:1.15});break;
   case 'knight':u.knockHits=3;break;
   case 'mage':{
    if(l>=100){for(let i=1;i<=20;i++)this.events.push({at:this.time+i*.5,type:'meteor',u:u.id});}
    else{const ids=u.learned.length?u.learned:['fire'];for(let j=0;j<2;j++)this.castSpell(u,ids[Math.floor(this.rand()*ids.length)],l>=10?1.10:1);}break;
   }
  }return true;
 }
 processEvents(){
  const due=this.events.filter(e=>e.at<=this.time+1e-9);
  this.events=this.events.filter(e=>e.at>this.time+1e-9);
  for(const ev of due){const u=this.units.find(x=>x.id===ev.u);if(!u||!u.alive)continue;
   if(ev.type==='snipe'){const v=this.units.find(x=>x.id===ev.v);if(v&&v.alive)this.attack(u,v,{extra:true,mult:3});}
   if(ev.type==='meteor'){let es=this.enemies(u);if(!es.length)continue;let v=es[Math.floor(this.rand()*es.length)],p={x:v.x,y:v.y};this.addFx('area',p,p,'#ff976d','陨星');for(const e of es.filter(e=>dist(e,p)<68))this.harm(u,e,u.st.int*2*1.35,'magic');}
  }
 }
 getSpeed(u){let a=this.allies(u).filter(v=>v!==u&&v.job==='knight'&&v.level>=50);let bonus=a.length?Math.max(...a.map(k=>k.st.speed*.3)):0;return u.st.speed+bonus;}
 tick(dt=1/30){
  if(this.finished)return;dt=clamp(dt,0,.25);this.time+=dt;this.processEvents();this.fx=this.fx.filter(x=>this.time-x.t<x.ttl);
  for(const u of this.units){if(!u.alive)continue;u.attackTimer=Math.max(0,u.attackTimer-dt);
   if(u.frozenUntil>this.time||u.castUntil>this.time)continue;
   this.cast(u);if(!u.alive||u.castUntil>this.time)continue;
   const v=this.nearest(u);if(!v)continue;
   const d=dist(u,v);
   if(d>u.st.range){const step=Math.min(d-u.st.range,this.getSpeed(u)*dt);u.x=clamp(u.x+(v.x-u.x)/d*step,15,W-15);u.y=clamp(u.y+(v.y-u.y)/d*step,15,H-15);}
   else if(u.attackTimer===0){this.attack(u,v);u.attackTimer=u.st.interval;}
  }
  // Character-body separation, preserving access around the frontline.
  const alive=this.units.filter(u=>u.alive);
  for(let i=0;i<alive.length;i++)for(let j=i+1;j<alive.length;j++){
   const a=alive[i],b=alive[j];let d=dist(a,b);if(d<27){let dx=d>1e-6?(b.x-a.x)/d:1,dy=d>1e-6?(b.y-a.y)/d:0,p=(27-d)*.49;a.x=clamp(a.x-dx*p,15,W-15);a.y=clamp(a.y-dy*p,15,H-15);b.x=clamp(b.x+dx*p,15,W-15);b.y=clamp(b.y+dy*p,15,H-15);}}
  const teams=new Set(alive.map(x=>x.team));if(teams.size<=1||this.time>=180){this.finished=true;this.winner=teams.size===1?[...teams][0]:null;this.note(this.winner===null?'战斗结束：平局':'战斗结束');}
 }
}
return {W,H,CLASSES,MOUNTS,SPELLS,SKILL_NAMES,derived,Battle,tier};
});
