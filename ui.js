/* 九州异界 · 离线 2D 像素客户端交互总控（支持浏览器直开与 Android WebView 桥接） */
(function(root){
'use strict';
const {CLASSES,SPELLS,derived}=root.RealmArena;
const {Campaign,GOODS,SHOPS,EQUIPMENT,BASE_TROOPS,SPECIAL_TROOPS,MAPS}=root.RealmWorld;
const {CITY_ZONES,drawCityMap,drawContinentMap,drawBattleScene,drawArmyClash}=root.RealmSprites;

const SAVE_KEY='renzhencun_empire_save_v4';
const byId=Object.fromEntries(EQUIPMENT.map(e=>[e.id,e]));
const SLOT_LABEL={weapon:'武器',armor:'防具',accessory:'饰品',mount:'坐骑'};

const app={
 campaign:null,view:'city',cityZone:'residence',resTab:'heroes',workTab:'forge',forgeRarity:1,
 selectedFaction:'east_0',mapNodes:[],animTick:0,battleSpeed:1,paused:false,autoDay:false,autoTimer:0,
 battleMeta:null,armyAnim:null,sparringTeams:{},toastMsg:'欢迎来到九州异界！点击左侧画布分区或上方大陆标签开始征战。'
};

function createStarterCampaign(){
 const c=new Campaign((Date.now()&0xffffffff)>>>0);
 c.generateFactions();
 c.addHero('h_zhaoyun','赵云','knight',12);
 c.addHero('h_huang','黄月英','mage',10);
 c.addHero('h_chen','陈到','warrior',10);
 c.addHero('h_lvling','吕玲绮','archer',10);
 c.addHero('h_jing','荆轲影','assassin',10);
 c.addHero('f_xu','许田','farmer',8);
 c.addHero('f_he','陈禾','farmer',8);
 c.addHero('f_lu','鲁工','farmer',8);
 c.assignFarmerZone('f_xu','farm');
 c.assignFarmerZone('f_he','workshop');
 c.assignFarmerZone('f_lu','workshop');
 for(const item of ['wood_sword','bamboo_spear','light_bow','dagger','wood_staff','linen','tunic','headband','pony']){
  c.addEquipment(item,1);
 }
 c.equip('h_zhaoyun','bamboo_spear');c.equip('h_zhaoyun','pony');
 c.equip('h_huang','wood_staff');c.equip('h_chen','wood_sword');
 c.equip('h_lvling','light_bow');c.equip('h_jing','dagger');
 c.spawnWildEvent('east','wild_ox');
 c.spawnWildEvent('east','wild_wolf');
 return c;
}

function loadOrInit(){
 try{
  const raw=localStorage.getItem(SAVE_KEY);
  if(raw){app.campaign=new Campaign(1,raw);return;}
 }catch(e){console.warn('存档版本更新，初始化新档:',e);}
 app.campaign=createStarterCampaign();
 saveLocal();
}

function saveLocal(){
 try{
  const data=app.campaign.save();
  localStorage.setItem(SAVE_KEY,data);
  if(root.NativeBridge?.onSave)root.NativeBridge.onSave(data);
 }catch(e){console.warn(e);}
}

function notify(msg){
 app.toastMsg=msg;
 const el=document.getElementById('statusToast');
 if(el)el.textContent=msg;
}

function safeAction(fn){
 try{fn();saveLocal();renderUI();}
 catch(e){notify('提示：'+(e.message||e));}
}

function playerCombatHeroes(){
 const busy=app.campaign.busyHeroIds();
 return app.campaign.state.heroes.filter(h=>h.faction==='player'&&h.job!=='farmer'&&!busy.has(h.id));
}

// 启动各类实时像素战斗舞台
function enterBattle(meta){
 app.battleMeta=meta;app.view='battle';app.paused=false;
 renderUI();
}

function finishActiveBattle(){
 const c=app.campaign,a=c.active;if(!a||!a.battle.finished)return;
 let msg='战斗结束！';
 if(a.kind==='sparring'){
  const r=c.finishSparring(a.ticket);
  msg='【演武擂台切磋结束】胜者：'+(r.winner.map(id=>c.hero(id).name).join('、')||'平局')+'（无损切磋：0经验 0奖励）';
  app.view='city';app.cityZone='arena';
 }else if(a.kind==='wild'){
  const r=c.finishWildEvent(a.ticket);
  msg=r.won?'【狩猎大捷】经验入账！'+(r.mountReward?'捕获野怪坐骑【'+byId[r.mountReward].name+'】！':''):( '【狩猎受挫】队伍撤回休整。');
  app.view='map';
 }else if(a.kind==='expedition'){
  const r=c.finishExpedition(a.ticket);
  msg=r.won?'【探索大捷】获得装备【'+(byId[r.reward]?.name||r.reward)+'】'+(r.bossSpecialDrop?' 与神话秘宝【'+byId[r.bossSpecialDrop].name+'】！':'！'):'【探索战败】已结算击杀经验。';
  app.view='map';
 }else if(a.kind==='personal'){
  const r=c.finishPersonal(a.ticket);
  msg='【对决结束】胜者：'+(r.winner.map(id=>c.hero(id).name).join('、')||'平局')
   +(r.reward?' | 首胜装备【'+byId[r.reward].name+'】':'')
   +(r.signatureReward?' | 斩获名将本命红装【'+byId[r.signatureReward].name+'】！':'');
  app.view='map';
 }
 app.battleMeta=null;saveLocal();notify(msg);renderUI();
}

// 渲染顶部资源条、行军横幅与敌将决斗挑战书横幅
function renderTopAndAlerts(){
 const c=app.campaign,s=c.state,m=s.materials;
 document.getElementById('resStrip').innerHTML=[
  `<span class="res-pill">第<b>${s.cycle}</b>周目 · 第<b>${s.day}</b>天</span>`,
  `<span class="res-pill">金币<b>${s.gold}</b></span>`,
  `<span class="res-pill">无限粮仓<b>${s.food}</b>(人口${c.totalPopulation()})</span>`,
  `<span class="res-pill">兵力<b>${c.totalPlayerArmy()}/${c.maxPlayerArmy()}</b></span>`,
  `<span class="res-pill">铁/木/布<b>${m.iron}/${m.wood}/${m.cloth}</b></span>`,
  `<span class="res-pill rare">秘银/灵材<b>${m.mithril||0}/${m.spirit_mat||0}</b></span>`,
  `<span class="res-pill myth">玄铁/龙晶<b>${m.gold_essence||0}/${m.dragon_crystal||0}</b></span>`
 ].join('');

 document.querySelectorAll('[data-nav]').forEach(btn=>{
  const key=btn.getAttribute('data-nav');
  btn.classList.toggle('active-tab',(app.view==='city'&&key==='city')||(app.view==='map'&&s.currentMap===key));
 });

 const alerts=[];
 if(s.march){
  const f=c.faction(s.march.factionId);
  alerts.push(`<div class="alert-item">
   <span>🚩 远征【${f.name}】：${s.march.arrived?'<b>已兵临城下！</b>':'行军剩余 <b>'+s.march.daysLeft+'</b> 天'}</span>
   ${s.march.arrived
    ?`<button class="primary" onclick="UI.launchSiege()">发起五系兵种攻城战</button>`
    :`<button class="ok" onclick="UI.fastMarch()">一键加速至兵临城下</button>`}
   <button onclick="UI.cancelMarch()">撤军</button>
  </div>`);
 }
 if(s.pendingChallenge&&!c.active){
  const p=s.pendingChallenge,eh=c.hero(p.challengerId),ef=c.faction(p.factionId);
  const opts=playerCombatHeroes().map(h=>`<option value="${h.id}">${h.name}(L${h.level} ${CLASSES[h.job].name})</option>`).join('');
  alerts.push(`<div class="alert-item challenge">
   <span>⚔️ 【决斗申请】${ef.name}·<b>${eh.name}</b>(L${eh.level}) 邀战！(剩${p.expiresAt-s.day}天)</span>
   <select id="duelAcceptHero">${opts}</select>
   <button class="primary" onclick="UI.acceptDuel()">迎战</button>
   <button class="danger" onclick="UI.declineDuel()">婉拒</button>
  </div>`);
 }
 document.getElementById('alertBar').innerHTML=alerts.join('');
}

// 渲染右侧面板（根据当前处于 主城5分区 / 四大陆地图 / 实时战斗）
function renderSidePanel(){
 const c=app.campaign,s=c.state,box=document.getElementById('sidePanel');
 if(app.view==='battle'&&c.active){
  const b=c.active.battle;
  box.innerHTML=`
   <div class="panel-title"><span>⚔️ ${app.battleMeta?.title||'实时战斗'} (${b.time.toFixed(1)}s)</span>
    ${b.finished?`<button class="primary" onclick="UI.settleBattle()">结算战果</button>`:''}
   </div>
   <div class="sub-tabs">
    <button class="${app.battleSpeed===1&&!app.paused?'active-tab':''}" onclick="UI.setSpeed(1)">1x</button>
    <button class="${app.battleSpeed===2&&!app.paused?'active-tab':''}" onclick="UI.setSpeed(2)">2x</button>
    <button class="${app.battleSpeed===4&&!app.paused?'active-tab':''}" onclick="UI.setSpeed(4)">4x</button>
    <button class="${app.paused?'active-tab':''}" onclick="UI.togglePause()">${app.paused?'继续':'暂停'}</button>
   </div>
   <div class="card-list">${b.units.map(u=>`
    <div class="card" style="padding:5px 8px;opacity:${u.alive?1:.45}">
     <div class="card-head"><span>${u.team===0?'🟦':'🟥'} ${u.name} (L${u.level} ${CLASSES[u.job].name}${u.mount?'·'+byId[u.mount]?.name:''})</span>
      <span>HP ${Math.round(u.hp)}/${u.st.hp}</span></div>
     <div class="card-meta">伤害 ${Math.round(u.damage)} | 击杀 ${u.kills} | 法力 ${u.mana}/${u.st.mana}</div>
    </div>`).join('')}
   </div>`;
  return;
 }

 if(app.view==='map'){
  const m=c.resolveMap(s.currentMap),factions=s.factions.filter(x=>x.map===m.id);
  let f=factions.find(x=>x.id===app.selectedFaction)||factions[0];app.selectedFaction=f.id;
  const unlocked=c.isFactionUnlocked(f.id);
  const tStr=Object.entries(f.tribute||{}).filter(([,v])=>v>0).map(([k,v])=>k==='taxBonus'?`全国总税收+${Math.round(v*100)}%`:`${k}+${v}`).join('、');
  const wilds=s.wildEvents.filter(w=>w.map===m.id);
  box.innerHTML=`
   <div class="panel-title"><span>🗺️ ${m.name} (L${m.min}~${m.max})</span>
    <span>已占 ${factions.filter(x=>x.owned).length}/20</span></div>
   <div class="card">
    <div class="card-head"><span>🏰 ${f.name} (L${f.level})</span>
     <span>${f.owned?'✅ 已归附':unlocked?'🔥 可进军':'🔒 需先攻占邻城'}</span></div>
    <div class="card-meta">驻军：<b>${f.army} / ${f.maxArmy}</b>（每周恢复 ${f.weeklyRecruit}，绝不超上限）</div>
    <div class="card-meta">每周进贡：${tStr||'基础税银'}</div>
    ${f.specialTroop?`<div class="card-meta" style="color:#ffd257">★ 攻占解锁王牌军：【${SPECIAL_TROOPS[f.specialTroop].name}】</div>`:''}
    ${f.unlocksArena?`<div class="card-meta" style="color:#ff8a8a">★ 攻占解锁主城【自家演武擂台（斗蛐蛐）】！</div>`:''}
    <div class="card-meta">驻城名将：${f.heroIds.map(id=>{const h=c.hero(id);return `${h.name}(L${h.level}${CLASSES[h.job].glyph})`;}).join('、')||'无'}</div>
    <div class="card-actions">
     ${!f.owned&&unlocked&&!s.march?`<button class="primary" onclick="UI.startMarch('${f.id}')">大军出征据点 (行军30天)</button>`:''}
     ${!f.owned&&f.heroIds.length?`<button onclick="UI.duelFactionHero('${f.id}')">抓敌将1v1单挑</button><button onclick="UI.teamRaidFaction('${f.id}')">英雄小队切磋</button>`:''}
    </div>
   </div>
   <div class="card">
    <div class="card-head"><span>🐉 大陆秘境与镇守 BOSS：${m.boss}</span></div>
    <div class="card-actions">
     <button class="ok" onclick="UI.startExplore('${m.id}',false)">随机地形摸索 (练级/打材料)</button>
     <button class="danger" onclick="UI.startExplore('${m.id}',true)">讨伐 ${m.boss}</button>
     <button onclick="UI.forceSpawnWild('${m.id}')">寻觅本图野怪踪迹</button>
    </div>
   </div>
   <div class="panel-title"><span>🐾 本大陆活跃野怪坐骑事件 (${wilds.length})</span></div>
   <div class="card-list">${wilds.length?wilds.map(w=>{const mt=byId[w.mountDrop];return `
    <div class="card rarity-${mt.rarity}">
     <div class="card-head"><span>${w.isBoss?'👑 [兽王] ':'🐾 '}${w.name} (L${w.level})</span><span>剩${w.expiresAt-s.day}天</span></div>
     <div class="card-meta">击败可捕获坐骑：【${mt.color}·${mt.name}】</div>
     <div class="card-actions"><button class="primary" onclick="UI.huntWild('${w.id}')">派队即刻狩猎抓坐骑</button></div>
    </div>`;}).join(''):'<div class="card-meta">暂无野怪目击，推进天数或点击上方“寻觅野怪踪迹”。</div>'}
   </div>`;
  return;
 }

 // 主城 4+1 五大分区管理面板
 const zoneBar=`<div class="sub-tabs">${CITY_ZONES.map(z=>`<button class="${app.cityZone===z.id?'active-tab':''}" onclick="UI.selectZone('${z.id}')">${z.name.split('（')[0]}</button>`).join('')}</div>`;
 if(app.cityZone==='residence'){
  const heroes=s.heroes.filter(h=>h.faction==='player');
  const recruitables=s.heroes.filter(h=>h.faction!=='player'&&(s.defeatedHeroes[h.id]||c.faction(h.faction)?.owned));
  box.innerHTML=`<div class="panel-title"><span>🏯 英杰苑（非劳动武将驻留 & 招贤馆）</span>
    <button onclick="UI.hireVillager()">招募新村民(300金)</button></div>${zoneBar}
   <div class="sub-tabs">
    <button class="${app.resTab==='heroes'?'active-tab':''}" onclick="UI.setResTab('heroes')">我方武将 (${heroes.length})</button>
    <button class="${app.resTab==='recruit'?'active-tab':''}" onclick="UI.setResTab('recruit')">招贤劝降馆 (${recruitables.length})</button>
   </div>
   <div class="card-list">${app.resTab==='heroes'?heroes.map(h=>{
    const st=derived(c.spec(h,0)),cost=c.trainingCost(h.id),need=h.level<200?c.needXp(h.level):0;
    const jobOpts=Object.entries(CLASSES).map(([k,v])=>`<option value="${k}" ${h.job===k?'selected':''}>${v.name}</option>`).join('');
    const slotHtml=['weapon','armor','accessory','mount'].map(slot=>{
     const cur=h.gear[slot]||'',curItem=byId[cur];
     const avail=EQUIPMENT.filter(e=>e.slot===slot&&c.allowed(h,e)&&((s.equipment[e.id]||0)>c.equippedCount(e.id,h)||e.id===cur));
     const opts=`<option value="">无${SLOT_LABEL[slot]}</option>`+avail.map(e=>`<option value="${e.id}" ${e.id===cur?'selected':''}>[${e.color}]${e.name}${s.redTemper[e.id]?'+'+s.redTemper[e.id]:''}</option>`).join('');
     return `<div class="gear-slot ${curItem?'rarity-'+curItem.rarity:''}"><span>${SLOT_LABEL[slot]}</span><select onchange="UI.equipHero('${h.id}','${slot}',this.value)">${opts}</select></div>`;
    }).join('');
    return `<div class="card">
     <div class="card-head"><span>${h.name} · L${h.level} (XP ${h.xp}/${need})</span>
      <select onchange="UI.changeJob('${h.id}',this.value)">${jobOpts}</select></div>
     <div class="card-meta">血${st.hp} 攻${st.atk} 智${st.int} 防${st.def} 速${Math.round(st.speed)} 劳${st.work}</div>
     <div class="gear-grid">${slotHtml}</div>
     <div class="card-actions">
      ${h.level<200?`<button class="primary" onclick="UI.train('${h.id}')">金币特训升1级 (${cost}金)</button>`:'<span>已满200级</span>'}
      ${h.job==='mage'&&h.learned.length<SPELLS.length?`<button onclick="UI.learnAllSpells('${h.id}')">研习新法术(200金)</button>`:''}
     </div></div>`;
   }).join(''):(recruitables.length?recruitables.slice(0,30).map(eh=>{
    const can=c.canRecruitHero(eh.id),cost=c.recruitCost(eh.id),ef=s.factions.find(f=>f.id===eh.faction);
    return `<div class="card ${eh.signature?'rarity-5':''}">
     <div class="card-head"><span>${eh.name} (L${eh.level} ${CLASSES[eh.job].name})</span><span>${ef?.name||''}</span></div>
     <div class="card-meta">已击败 ${s.defeatedHeroes[eh.id]||0} 次 ${eh.signature?'| ★本命红装：【'+byId[eh.signature]?.name+'】':''}</div>
     <div class="card-actions">
      <button class="primary" ${can?'':'disabled'} onclick="UI.recruit('${eh.id}')">${can?'招揽入队 ('+cost+'金)':'需攻占其势力或单挑击败2次'}</button>
     </div></div>`;
   }).join(''):'<div class="card-meta">先在大地图单挑击败名将或攻克城池，即可在此劝降收服天下英雄！</div>')}</div>`;
 }else if(app.cityZone==='farm'){
  const farmers=s.heroes.filter(h=>h.faction==='player'&&h.job==='farmer');
  const monthly=s.city.farmlands*3+s.city.paddies*6,pop=c.totalPopulation();
  const plots=[...Array(s.city.paddies).fill('paddy'),...Array(s.city.farmlands).fill('farmland')];
  box.innerHTML=`<div class="panel-title"><span>🌾 良田水乡（无限粮仓 & 月结口粮）</span></div>${zoneBar}
   <div class="card">
    <div class="card-head"><span>无限粮仓存量：<b>${s.food}</b> 粮（上限：无限）</span></div>
    <div class="card-meta">每30天月结田产：旱田 ${s.city.farmlands}×3 + 水稻田 ${s.city.paddies}×6 = <b>+${monthly} 粮/月</b>（另加种地农夫日产与领地周贡）</div>
    <div class="card-meta">每30天月结人口消耗：总人口 ${pop} × 1 = <b>-${pop} 粮/月</b>（民居容量 ${c.housingCap()}）</div>
    <div class="card-actions">
     <button class="primary" onclick="UI.buildFarm('farmland')">扩建旱农田 (100金+6木, +3粮)</button>
     <button class="ok" ${s.city.paddyUnlocked?'':'disabled'} onclick="UI.buildFarm('paddy')">${s.city.paddyUnlocked?'扩建水稻田 (240金+12木, +6粮)':'水稻田(占领江夏/江东解锁)'}</button>
     <button onclick="UI.buildHouse()">扩建民居 (150金+10木)</button>
    </div>
    <div class="farm-grid">${plots.slice(0,24).map(k=>`<div class="plot-tile ${k==='paddy'?'paddy':''}">${k==='paddy'?'水稻田 +6':'旱农田 +3'}</div>`).join('')}</div>
   </div>
   <div class="panel-title"><span>👨‍🌾 农夫职责分派（种地组 vs 工坊组）</span></div>
   <div class="card-list">${farmers.map(f=>{
    const z=s.city.farmerZones[f.id]||'workshop',st=derived(c.spec(f,0));
    return `<div class="card"><div class="card-head"><span>${f.name} (L${f.level} 劳力${st.work}${f.gear.mount?'·骑'+byId[f.gear.mount]?.name:''})</span>
     <span>当前：<b>${z==='farm'?'农耕种地区':'百工生产区'}</b></span></div>
     <div class="card-actions">
      <button class="${z==='farm'?'active-tab':''}" onclick="UI.setFarmerZone('${f.id}','farm')">派去种地(产粮)</button>
      <button class="${z==='workshop'?'active-tab':''}" onclick="UI.setFarmerZone('${f.id}','workshop')">派去工坊(产矿与商品)</button>
     </div></div>`;
   }).join('')}</div>`;
 }else if(app.cityZone==='workshop'){
  const lv=s.city.forgeLevel;
  const list=EQUIPMENT.filter(e=>e.forgeable&&e.rarity===app.forgeRarity);
  const reds=Object.keys(s.equipment).filter(id=>byId[id]?.rarity===5&&s.equipment[id]>0);
  const smeltable=Object.keys(s.equipment).filter(id=>(s.equipment[id]-c.equippedCount(id))>0);
  box.innerHTML=`<div class="panel-title"><span>⚒️ 百工矿冶（${lv}阶锻造炉 · 熔炼回炉鼎）</span>
    ${lv<4?`<button class="primary" onclick="UI.upgradeForge()">升至 ${lv+1} 阶神炉</button>`:'<span>已满4阶天工炉</span>'}</div>${zoneBar}
   <div class="card-meta">铁律：普通铁/木/布最高只可造【蓝装】；【紫装】需秘银+灵材；【金装】需玄铁+龙晶；<b>【红装】铁匠铺禁造（仅限兽王/名将/招贤/大陆BOSS获取）！</b></div>
   <div class="sub-tabs">
    <button class="${app.workTab==='forge'?'active-tab':''}" onclick="UI.setWorkTab('forge')">锻造与商店</button>
    <button class="${app.workTab==='temper'?'active-tab':''}" onclick="UI.setWorkTab('temper')">红装神炉强化 (${reds.length})</button>
    <button class="${app.workTab==='smelt'?'active-tab':''}" onclick="UI.setWorkTab('smelt')">熔炼回炉鼎 (${smeltable.length})</button>
   </div>
   ${app.workTab==='forge'?`
    <div class="sub-tabs">${[1,2,3,4].map(r=>`<button class="${app.forgeRarity===r?'active-tab':''} rarity-${r}" onclick="UI.setForgeRarity(${r})">${['','白装(1阶)','蓝装(2阶·普矿封顶)','紫装(3阶·秘银)','金装(4阶·玄铁)'][r]}</button>`).join('')}</div>
    <div class="card-list">${list.map(e=>`
     <div class="card rarity-${e.rarity}">
      <div class="card-head"><span>[${e.color}] ${e.name} (L${e.level} ${SLOT_LABEL[e.slot]})</span><span>库存 ${s.equipment[e.id]||0}</span></div>
      <div class="card-meta">${JSON.stringify(e.stats).replace(/["{}]/g,'')} | 职业:${e.jobs?e.jobs.map(j=>CLASSES[j].glyph).join('/'):'通用'}</div>
      <div class="card-actions">
       <button class="primary" ${lv>=e.rarity?'':'disabled'} onclick="UI.forgeItem('${e.id}')">锻造 (${Math.floor(e.price*.45)}金)</button>
       ${e.shoppable?`<button onclick="UI.buyItem('${e.id}')">直购 (${e.price}金)</button>`:''}
      </div></div>`).join('')}</div>`
   :app.workTab==='temper'?`<div class="card-list">${reds.length?reds.map(id=>{
    const e=byId[id],rk=s.redTemper[id]||0;
    return `<div class="card rarity-5"><div class="card-head"><span>[红] ${e.name} +${rk} (属性x${c.temperMultiplier(id).toFixed(2)})</span></div>
     <div class="card-meta">本命红装可在4阶天工炉强化至+5（每阶全属性+12%）</div>
     <div class="card-actions"><button class="primary" ${lv>=4&&rk<5?'':'disabled'} onclick="UI.temperRed('${id}')">${rk>=5?'已满+5神阶':lv<4?'需4阶天工炉':'强化至+'+(rk+1)}</button></div></div>`;
   }).join(''):'<div class="card-meta">尚未获得红装。去讨伐秘境兽王、大陆BOSS或击败/收服吕布关羽赵云亚瑟王等绝世名将吧！</div>'}</div>`
   :`<div class="card-list">${smeltable.map(id=>{
    const e=byId[id],free=s.equipment[id]-c.equippedCount(id);
    return `<div class="card rarity-${e.rarity}"><div class="card-head"><span>[${e.color}] ${e.name}</span><span>闲置可拆: ${free}</span></div>
     <div class="card-actions"><button class="danger" onclick="UI.smeltItem('${id}',1)">熔炼1件返材</button>
      ${free>1?`<button onclick="UI.smeltItem('${id}',${free})">全部熔炼(${free})</button>`:''}</div></div>`;
   }).join('')}</div>`}`;
 }else if(app.cityZone==='market'){
  box.innerHTML=`<div class="panel-title"><span>🏮 繁华坊市 & 五系王牌军营</span>
    <span>税收倍率 x${c.taxMultiplier().toFixed(2)}</span></div>${zoneBar}
   <div class="card">
    <div class="card-head"><span>市场仓位 ${Object.values(s.market.stock).reduce((a,b)=>a+b,0)} / ${s.market.capacity}</span>
     <button class="primary" onclick="UI.stockAllGoods()">一键上架全部商品</button></div>
    <div class="card-meta">${GOODS.map(g=>`${g.name}:库${s.goods[g.id]||0}/架${s.market.stock[g.id]||0}(${g.price}金)`).join(' | ')}</div>
   </div>
   <div class="panel-title"><span>🏪 九大国风商铺扩建</span></div>
   <div class="card-actions">${SHOPS.map(sh=>{
    const built=s.city.shops.includes(sh.id);
    return `<button ${built?'disabled':''} onclick="UI.buildShop('${sh.id}')">${built?'✅'+sh.name:sh.name+'('+sh.price+'金)'}</button>`;
   }).join('')}</div>
   <div class="panel-title"><span>🛡️ 五系军团与名城特种兵换装 (已解锁 ${s.armyPool.unlockedSpecials.length}/16)</span></div>
   <div class="card-list">${Object.values(BASE_TROOPS).map(bt=>{
    const curSp=s.armyPool.equippedSpecials[bt.id]||'',unlocked=Object.values(SPECIAL_TROOPS).filter(sp=>sp.base===bt.id&&s.armyPool.unlockedSpecials.includes(sp.id));
    return `<div class="card"><div class="card-head"><span>${bt.name}（${CLASSES[bt.leaderJob].name}统率 · 兵力 ${s.armyPool.troops[bt.id]||0}）</span>
     <select onchange="UI.setSpecialTroop('${bt.id}',this.value)"><option value="">基础${bt.name}</option>${unlocked.map(sp=>`<option value="${sp.id}" ${sp.id===curSp?'selected':''}>★${sp.name}</option>`).join('')}</select></div></div>`;
   }).join('')}</div>`;
 }else if(app.cityZone==='arena'){
  const allOwn=s.heroes.filter(h=>h.faction==='player'&&!c.busyHeroIds().has(h.id));
  box.innerHTML=`<div class="panel-title"><span>🏟️ 自家演武擂台（电子斗蛐蛐专区）</span></div>${zoneBar}
   ${!s.city.arenaUnlocked?`<div class="card"><div class="card-head"><span>🔒 演武擂台尚未解锁</span></div>
    <div class="card-meta">前往【东境诸国】攻占第19据点【虎牢无双军（吕布）】即可永久解锁自家无损斗蛐蛐擂台！</div></div>`
   :`<div class="card"><div class="card-meta">规则：勾选下方自家武将分入【红队】或【蓝队】（或全员混战），<b>严格 0 经验、0 奖励、0 损耗</b>！</div>
    <div class="card-actions">
     <button class="primary" onclick="UI.launchSparring('duel')">前2名选中武将 1v1 单挑</button>
     <button class="ok" onclick="UI.launchSparring('team')">红蓝分队团战对轰</button>
     <button class="danger" onclick="UI.launchSparring('ffa')">全选中武将大乱斗吃鸡</button>
    </div></div>
    <div class="card-list">${allOwn.map(h=>{
     const side=app.sparringTeams[h.id]??'off';
     return `<div class="card"><div class="card-head"><span>${h.name} (L${h.level} ${CLASSES[h.job].name}${h.gear.mount?'·'+byId[h.gear.mount]?.name:''})</span>
      <div class="sub-tabs">
       <button class="${side==='off'?'active-tab':''}" onclick="UI.setSparSide('${h.id}','off')">观战</button>
       <button class="${side===0?'active-tab':''}" onclick="UI.setSparSide('${h.id}',0)">🟦蓝队</button>
       <button class="${side===1?'active-tab':''}" onclick="UI.setSparSide('${h.id}',1)">🟥红队</button>
      </div></div></div>`;
    }).join('')}</div>`}`;
 }
}

function renderAnnouncements(){
 const c=app.campaign,anns=c.getAnnouncements().slice().reverse();
 document.getElementById('annBox').innerHTML=anns.length?anns.map(a=>{
  const cls=a.type.startsWith('ai_')?'ai':a.type.startsWith('challenge')?'challenge':a.type.startsWith('wild')?'wild':'';
  return `<div class="log-line ${cls}">${a.text}</div>`;
 }).join(''):'<div class="log-line">江湖平静，推进天数将触发各大陆势力名将决斗、混斗、野怪异兽与挑战书……</div>';

 const bLog=c.active?.battle?.log||[];
 document.getElementById('battleLogBox').innerHTML=bLog.length?bLog.slice(0,30).map(l=>`<div class="log-line">[${l.at.toFixed(1)}s] ${l.text}</div>`).join('')
  :`<div class="log-line">${app.toastMsg}</div>`;
}

function renderUI(){
 renderTopAndAlerts();
 renderSidePanel();
 renderAnnouncements();
 const titles={city:'🏯 玩家主城（点击画布5大分区直接管理）',map:'🗺️ 四大陆战略沙盘（点击城池、野怪兽王或BOSS）',battle:'⚔️ 960×540 实时 2D 像素战场'};
 document.getElementById('stageTitle').textContent=titles[app.view]||'';
}

// Canvas 点击命中检测
function onCanvasClick(ev){
 const canvas=ev.currentTarget,rect=canvas.getBoundingClientRect();
 const x=(ev.clientX-rect.left)*(960/rect.width),y=(ev.clientY-rect.top)*(540/rect.height);
 if(app.view==='city'){
  const z=CITY_ZONES.find(z=>x>=z.x&&x<=z.x+z.w&&y>=z.y&&y<=z.y+z.h);
  if(z){app.cityZone=z.id;renderUI();}
 }else if(app.view==='map'){
  for(const n of app.mapNodes){
   if(Math.hypot(x-n.x,y-n.y)<=n.r){
    if(n.kind==='faction'){app.selectedFaction=n.id;renderUI();return;}
    if(n.kind==='boss'){UI.startExplore(n.mapId,true);return;}
    if(n.kind==='explore'){UI.startExplore(n.mapId,false);return;}
    if(n.kind==='wild'){UI.huntWild(n.id);return;}
   }
  }
 }
}

// 60FPS 主渲染与实时战斗/自动天数循环
function loop(){
 app.animTick++;
 const canvas=document.getElementById('gameCanvas');
 if(canvas){
  const ctx=canvas.getContext('2d');
  const c=app.campaign;
  if(app.armyAnim){
   app.armyAnim.progress+=.02;
   drawArmyClash(ctx,app.armyAnim,app.animTick);
   if(app.armyAnim.progress>=1.45){app.armyAnim=null;renderUI();}
  }else if(app.view==='battle'&&c.active){
   if(!app.paused&&!c.active.battle.finished){
    for(let i=0;i<app.battleSpeed;i++){
     c.tick(c.active.ticket,1/30);
     if(c.active.battle.finished){renderUI();break;}
    }
    if(app.animTick%15===0){renderTopAndAlerts();renderAnnouncements();}
   }
   drawBattleScene(ctx,c.active.battle,app.animTick,app.battleMeta||{});
  }else if(app.view==='map'){
   app.mapNodes=drawContinentMap(ctx,c,c.state.currentMap,app.animTick,app.selectedFaction);
  }else{
   drawCityMap(ctx,c,app.animTick,app.cityZone);
  }
  if(app.autoDay&&!c.active&&!app.armyAnim){
   app.autoTimer++;
   if(app.autoTimer>=45){app.autoTimer=0;c.day();saveLocal();renderUI();}
  }
 }
 requestAnimationFrame(loop);
}

// 导出给 HTML 按钮调用的操作集
root.UI={
 navCity(){if(app.campaign.active)return notify('请先完成或结算当前战斗！');app.view='city';renderUI();},
 navMap(id){if(app.campaign.active)return notify('请先完成或结算当前战斗！');app.campaign.viewMap(id);app.view='map';const f=app.campaign.state.factions.find(x=>x.map===id);if(f)app.selectedFaction=f.id;renderUI();},
 selectZone(z){app.cityZone=z;renderUI();},
 setResTab(t){app.resTab=t;renderUI();},
 setWorkTab(t){app.workTab=t;renderUI();},
 setForgeRarity(r){app.forgeRarity=r;renderUI();},
 stepDays(n){safeAction(()=>{if(app.campaign.active)throw Error('战斗中无法手动跳天');for(let i=0;i<n;i++)app.campaign.day();notify(`已推进 ${n} 天（当前第 ${app.campaign.state.day} 天）`);});},
 toggleAutoDay(){app.autoDay=!app.autoDay;document.getElementById('autoDayBtn').textContent=app.autoDay?'⏸ 停止自动流逝':'▶ 自动流逝';},
 train(id){safeAction(()=>{const r=app.campaign.trainHero(id);notify(`${app.campaign.hero(id).name} 升至 L${r.level}（花费 ${r.cost} 金）`);});},
 changeJob(id,job){safeAction(()=>{app.campaign.changeJob(id,job);notify(`已转职为 ${CLASSES[job].name}`);});},
 equipHero(id,slot,item){safeAction(()=>{const h=app.campaign.hero(id);if(!item){delete h.gear[slot];}else app.campaign.equip(id,item);});},
 learnAllSpells(id){safeAction(()=>{const h=app.campaign.hero(id);const next=SPELLS.find(s=>!h.learned.includes(s.id));if(next){app.campaign.learn(id,next.id);notify(`${h.name} 领悟法术【${next.name}】！`);}});},
 hireVillager(){safeAction(()=>{if(app.campaign.state.gold<300)throw Error('需300金币');app.campaign.state.gold-=300;const idx=app.campaign.state.heroes.filter(h=>h.faction==='player').length+1;app.campaign.addHero('p_vil_'+Date.now(),'新锐'+idx,'farmer',1);notify('成功招募一名新村民（可在英杰苑自由转职）！');});},
 recruit(id){safeAction(()=>{const r=app.campaign.recruitHero(id);notify(`成功收服名将【${r.hero.name}】！`+(r.signatureReward?`获赠本命红装【${byId[r.signatureReward].name}】！`:''));});},
 buildFarm(kind){safeAction(()=>{app.campaign.buildFarm(kind,1);notify('农田扩建完成！');});},
 buildHouse(){safeAction(()=>{app.campaign.buildHouse(1);notify('民居扩建完成，人口上限提升！');});},
 setFarmerZone(id,z){safeAction(()=>{app.campaign.assignFarmerZone(id,z);});},
 upgradeForge(){safeAction(()=>{const lv=app.campaign.upgradeForge();notify(`神兵锻造炉已升至 ${lv} 阶！`);});},
 forgeItem(id){safeAction(()=>{app.campaign.forge(id);notify(`成功锻造【${byId[id].color}·${byId[id].name}】！`);});},
 buyItem(id){safeAction(()=>{app.campaign.buy(id);notify(`已购买【${byId[id].name}】！`);});},
 temperRed(id){safeAction(()=>{const r=app.campaign.temperRedGear(id);notify(`【${byId[id].name}】强化升至 +${r.rank} 阶！`);});},
 smeltItem(id,n){safeAction(()=>{app.campaign.smelt(id,n);notify(`已熔炼分解 ${n} 件【${byId[id].name}】返还锻材！`);});},
 stockAllGoods(){safeAction(()=>{let total=0;for(const g of GOODS){const qty=app.campaign.state.goods[g.id]||0,cap=app.campaign.state.market.capacity-Object.values(app.campaign.state.market.stock).reduce((a,b)=>a+b,0);const put=Math.min(qty,cap);if(put>0){app.campaign.stock(g.id,put);total+=put;}}notify(`已上架 ${total} 件商品待售！`);});},
 buildShop(id){safeAction(()=>{app.campaign.buildShop(id);notify('新商铺开业，市场容量与全国税收加成提升！');});},
 setSpecialTroop(base,sp){safeAction(()=>{app.campaign.equipSpecialTroop(base,sp||null);notify('军营特种兵换装完毕！');});},
 setSparSide(id,side){app.sparringTeams[id]=side;renderUI();},
 launchSparring(mode){safeAction(()=>{
  const picked=app.campaign.state.heroes.filter(h=>h.faction==='player'&&(app.sparringTeams[h.id]===0||app.sparringTeams[h.id]===1));
  if(mode==='duel'){if(picked.length<2)throw Error('请先将至少2名武将设为蓝队/红队');app.campaign.beginSparring([picked[0].id,picked[1].id],'duel');}
  else if(mode==='team'){if(picked.length<2)throw Error('请先选入红蓝两队武将');app.campaign.beginSparring(picked.map(h=>h.id),picked.map(h=>app.sparringTeams[h.id]));}
  else{if(picked.length<2)throw Error('请至少选中2名武将混战');app.campaign.beginSparring(picked.map(h=>h.id).slice(0,20),'ffa');}
  enterBattle({title:'主城演武擂台 · 自家斗蛐蛐',theme:'arena'});
 });},
 startMarch(fid){safeAction(()=>{const cmds=playerCombatHeroes().slice(0,5).map(h=>h.id);app.campaign.marchToFaction(fid,cmds);notify('远征军已出发，行军需30天（可点击横幅一键加速抵达）！');});},
 fastMarch(){safeAction(()=>{app.campaign.advanceMarch();notify('已推进30天，大军兵临城下！');});},
 cancelMarch(){safeAction(()=>{app.campaign.cancelMarch();notify('远征军已撤回主城。');});},
 launchSiege(){safeAction(()=>{
  const f=app.campaign.faction(app.campaign.state.march.factionId);
  const res=app.campaign.resolveArmyBattle();
  app.armyAnim={factionName:f.name,progress:0,result:res};
  notify(res.conquered?`攻克【${f.name}】！解锁每周进贡${res.unlockedTroop?'与王牌军【'+SPECIAL_TROOPS[res.unlockedTroop].name+'】':''}！`:`攻城未克，已将敌军削弱至 ${res.remainingEnemyArmy} 兵！`);
 });},
 duelFactionHero(fid){safeAction(()=>{
  const f=app.campaign.faction(fid),p=playerCombatHeroes()[0];if(!p)throw Error('无空闲战斗武将，请在英杰苑准备武将');
  const enemyId=f.heroIds[0];app.campaign.beginPersonal([p.id,enemyId],[{x:140,y:270},{x:820,y:270}],'duel');
  enterBattle({title:`名将单挑：${p.name} VS ${app.campaign.hero(enemyId).name}`,theme:f.map});
 });},
 teamRaidFaction(fid){safeAction(()=>{
  const f=app.campaign.faction(fid),ps=playerCombatHeroes().slice(0,Math.min(10,20-f.heroIds.length));
  if(!ps.length)throw Error('无空闲战斗武将');
  const ids=[...ps.map(h=>h.id),...f.heroIds];
  const pos=ids.map((_,i)=>i<ps.length?{x:140,y:70+i*42}:{x:820,y:70+(i-ps.length)*42});
  app.campaign.beginPersonal(ids,pos,'team');
  enterBattle({title:`武将团战：讨伐 ${f.name}`,theme:f.map});
 });},
 startExplore(mapId,isBoss){safeAction(()=>{
  const ps=playerCombatHeroes().slice(0,8);if(!ps.length)throw Error('无空闲战斗武将');
  const stg=app.campaign.randomStage(mapId,isBoss);
  app.campaign.beginExpedition(stg.id,ps.map(h=>h.id),ps.map((_,i)=>({x:140,y:70+i*50})));
  enterBattle({title:(isBoss?'大陆终极BOSS：':'秘境摸索：')+stg.name,theme:mapId,isBoss});
 });},
 forceSpawnWild(mapId){safeAction(()=>{const ev=app.campaign.spawnWildEvent(mapId);if(ev)notify(`发现野怪踪迹：${ev.name}！`);});},
 huntWild(wildId){safeAction(()=>{
  const ps=playerCombatHeroes().slice(0,6);if(!ps.length)throw Error('无空闲战斗武将');
  const ev=app.campaign.state.wildEvents.find(w=>w.id===wildId);
  app.campaign.fightWildEvent(wildId,ps.map(h=>h.id));
  enterBattle({title:`野怪坐骑狩猎：${ev.name}`,theme:ev.map,isBoss:ev.isBoss});
 });},
 acceptDuel(){safeAction(()=>{const sel=document.getElementById('duelAcceptHero')?.value;if(!sel)throw Error('请选择出战武将');app.campaign.acceptChallenge(sel);enterBattle({title:'应战敌将决斗申请',theme:app.campaign.state.currentMap});});},
 declineDuel(){safeAction(()=>{app.campaign.declineChallenge();notify('已婉拒敌将决斗申请。');});},
 setSpeed(n){app.battleSpeed=n;app.paused=false;renderUI();},
 togglePause(){app.paused=!app.paused;renderUI();},
 settleBattle(){finishActiveBattle();},
 exportSave(){
  const blob=new Blob([app.campaign.save()],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`jiuzhou_cycle${app.campaign.state.cycle}_day${app.campaign.state.day}.json`;a.click();
 },
 importSave(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.json';
  inp.onchange=e=>{const file=e.target.files[0];if(!file)return;file.text().then(txt=>{safeAction(()=>{app.campaign=new Campaign(1,txt);app.view='city';notify('存档导入成功！');});});};
  inp.click();
 },
 newCycle(){if(confirm('确定开启新周目？将完整保留我方所有名将、等级与五色神装坐骑，重置四大陆80城池！'))safeAction(()=>{const cyc=app.campaign.nextCycle();app.view='city';notify(`已开启第 ${cyc} 周目征程！`);});},
 resetSave(){if(confirm('确定清空当前存档从头开始新游戏吗？')){localStorage.removeItem(SAVE_KEY);app.campaign=createStarterCampaign();saveLocal();app.view='city';renderUI();}}
};

window.addEventListener('DOMContentLoaded',()=>{
 loadOrInit();
 document.getElementById('gameCanvas').addEventListener('click',onCanvasClick);
 renderUI();
 requestAnimationFrame(loop);
});
})(typeof globalThis==='object'?globalThis:this);