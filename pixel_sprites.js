/* 九州异界 · 纯代码 2D 像素精灵、28坐骑纸娃娃、4大BOSS、主城5分区与四大陆地图渲染器 */
(function(root){
'use strict';

const CITY_ZONES=[
 {id:'residence',name:'英杰苑（武将/招贤）',x:50,y:45,w:265,h:205,color:'#4d3b63',roof:'#8c4343'},
 {id:'farm',name:'良田水乡（农田/粮仓）',x:348,y:45,w:265,h:205,color:'#2f5233',roof:'#5b8c4a'},
 {id:'workshop',name:'百工矿冶（锻造/熔炼）',x:645,y:45,w:265,h:205,color:'#4f3a2c',roof:'#b5632a'},
 {id:'market',name:'繁华坊市（商铺/税收）',x:130,y:288,w:315,h:205,color:'#4f4028',roof:'#c99a3e'},
 {id:'arena',name:'自家演武擂台（斗蛐蛐）',x:515,y:288,w:315,h:205,color:'#4a2531',roof:'#b83b48'}
];

const MOUNT_STYLE={
 old_horse:{c:'#8b6b4a',h:'#5e452c',kind:'horse'},pony:{c:'#b5895a',h:'#7d5934',kind:'horse'},
 date_horse:{c:'#9e3a2b',h:'#5c1e16',kind:'horse'},warhorse:{c:'#706c75',h:'#d4af37',kind:'horse',armor:true},
 green_ox:{c:'#4f7a63',h:'#d9d2b6',kind:'ox'},grey_wolf:{c:'#7d8491',h:'#c4ccd9',kind:'wolf'},
 white_horse:{c:'#eef2f7',h:'#9bb8e8',kind:'horse'},fierce_tiger:{c:'#e89d38',h:'#fff5e6',kind:'tiger'},
 war_bear:{c:'#4a372b',h:'#8c96a6',kind:'bear',armor:true},spirit_deer:{c:'#7fd4a8',h:'#e3fcef',kind:'deer'},
 shadow_panther:{c:'#231f2e',h:'#8c52ff',kind:'wolf'},iron_rhino:{c:'#666d78',h:'#cfd6e0',kind:'rhino'},
 wuzhui:{c:'#26262e',h:'#e6e8f0',kind:'horse'},griffin:{c:'#d6a64f',h:'#fff3d1',kind:'winged'},
 cerberus:{c:'#5c1f24',h:'#ff6a3d',kind:'cerberus'},nightmare:{c:'#291a36',h:'#b54cff',kind:'horse',flame:true},
 lava_lizard:{c:'#47231d',h:'#ff6224',kind:'rhino',flame:true},pegasus:{c:'#f2f7ff',h:'#8ae8ff',kind:'winged'},
 mech_lion:{c:'#d9a738',h:'#70e8ff',kind:'tiger',armor:true},red_hare:{c:'#d92626',h:'#ffcc4d',kind:'horse',flame:true},
 jueying:{c:'#1f1c29',h:'#7d6bff',kind:'horse'},fire_qilin:{c:'#e64522',h:'#ffd24d',kind:'qilin',flame:true},
 holy_unicorn:{c:'#fafcff',h:'#ffd966',kind:'deer'},frost_mammoth:{c:'#5c7a99',h:'#eef7ff',kind:'mammoth'},
 frost_bone_dragon:{c:'#c7d8eb',h:'#5ce1ff',kind:'dragon'},crimson_demon_dragon:{c:'#8f1822',h:'#ff7733',kind:'dragon',flame:true},
 thunder_qilin:{c:'#6a3de8',h:'#9ef0ff',kind:'qilin'},star_phoenix:{c:'#ff6b2b',h:'#ffe766',kind:'winged',flame:true}
};

const JOB_COLOR={
 warrior:'#d68b5c',archer:'#7bbd8e',assassin:'#af8fe1',knight:'#e3c679',mage:'#72bbe7',farmer:'#c6b68b'
};

function pxRect(ctx,x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}

function drawPixelMount(ctx,x,y,mountId,dir,step){
 const ms=MOUNT_STYLE[mountId]||MOUNT_STYLE.pony;
 const leg=((step>>3)&1)?2:-2;
 if(ms.flame){
  pxRect(ctx,x-dir*14,y-4,8,6,'#ff7722');
  pxRect(ctx,x-dir*18,y-2,5,4,'#ffd24d');
 }
 if(ms.kind==='mammoth'){
  pxRect(ctx,x-16,y-12,32,18,ms.c);
  pxRect(ctx,x+dir*12,y-14,10,14,ms.c);
  pxRect(ctx,x+dir*18,y-4,dir*10,4,ms.h); // 巨牙
  pxRect(ctx,x-12+leg,y+6,6,8,ms.c);pxRect(ctx,x+6-leg,y+6,6,8,ms.c);
  return -12;
 }
 if(ms.kind==='dragon'||ms.kind==='winged'){
  pxRect(ctx,x-13,y-7,26,11,ms.c);
  const wingY=y-15+(((step>>2)&1)?-3:2);
  pxRect(ctx,x-8,wingY,16,9,ms.h);
  pxRect(ctx,x+dir*10,y-12,8,8,ms.c);
  pxRect(ctx,x-dir*17,y-5,7,4,ms.c);
  pxRect(ctx,x-9+leg,y+4,4,6,ms.c);pxRect(ctx,x+5-leg,y+4,4,6,ms.c);
  return -8;
 }
 // 标准四足异兽/战马/虎熊鹿犀牛
 const bw=ms.kind==='bear'||ms.kind==='rhino'||ms.kind==='ox'?24:20;
 const bh=ms.kind==='bear'||ms.kind==='rhino'?12:9;
 pxRect(ctx,x-bw/2,y-bh+2,bw,bh,ms.c);
 if(ms.armor)pxRect(ctx,x-bw/2+2,y-bh+3,bw-4,5,ms.h);
 if(ms.kind==='tiger'){pxRect(ctx,x-5,y-bh+2,3,bh,'#1a1410');pxRect(ctx,x+2,y-bh+2,3,bh,'#1a1410');}
 // 头部与角
 pxRect(ctx,x+(dir>0?bw/2-3:-bw/2-5),y-bh-3,8,8,ms.c);
 if(ms.kind==='ox'||ms.kind==='rhino'||ms.kind==='deer'||ms.kind==='qilin'){
  pxRect(ctx,x+(dir>0?bw/2+2:-bw/2-7),y-bh-8,4,6,ms.h);
 }
 if(ms.kind==='cerberus'){
  pxRect(ctx,x+(dir>0?bw/2-1:-bw/2-7),y-bh+1,7,6,ms.h);
 }
 pxRect(ctx,x-bw/2+2+leg,y+2,4,6,ms.c);
 pxRect(ctx,x+bw/2-6-leg,y+2,4,6,ms.c);
 return -bh+1;
}

function drawBossSprite(ctx,u,tick){
 const x=Math.round(u.x),y=Math.round(u.y),bob=((tick>>3)&1)?-2:1;
 ctx.fillStyle='rgba(0,0,0,0.45)';
 ctx.beginPath();ctx.ellipse(x,y+18,24,8,0,0,Math.PI*2);ctx.fill();
 if(u.name.includes('裂地兽')||u.job==='warrior'){
  pxRect(ctx,x-18,y-22+bob,36,28,'#7a261f');
  pxRect(ctx,x-14,y-18+bob,28,12,'#c94b31');
  pxRect(ctx,x-20,y-28+bob,8,8,'#ffd266');pxRect(ctx,x+12,y-28+bob,8,8,'#ffd266');
  pxRect(ctx,x-10,y-14+bob,6,5,'#fff275');pxRect(ctx,x+4,y-14+bob,6,5,'#fff275');
 }else if(u.name.includes('泰坦')||u.job==='knight'){
  pxRect(ctx,x-20,y-28+bob,40,34,'#536d8a');
  pxRect(ctx,x-14,y-24+bob,28,16,'#9cc4e4');
  pxRect(ctx,x-8,y-34+bob,16,10,'#d9ecff');
  pxRect(ctx,x+18,y-26+bob,7,32,'#eef7ff');
 }else if(u.name.includes('古龙')||u.job==='mage'){
  const wing=((tick>>2)&1)?-6:2;
  pxRect(ctx,x-32,y-26+wing,20,18,'#b3202a');pxRect(ctx,x+12,y-26+wing,20,18,'#b3202a');
  pxRect(ctx,x-16,y-22+bob,32,28,'#6e1119');
  pxRect(ctx,x-10,y-32+bob,20,14,'#d9362b');
  pxRect(ctx,x-6,y-28+bob,4,4,'#ffe066');pxRect(ctx,x+2,y-28+bob,4,4,'#ffe066');
 }else{
  pxRect(ctx,x-24,y-26+bob,48,10,'#6329a8');
  pxRect(ctx,x-14,y-28+bob,28,34,'#221238');
  pxRect(ctx,x-8,y-36+bob,16,12,'#b666ff');
  pxRect(ctx,x-22,y-14+bob,10,4,'#ff477e');pxRect(ctx,x+12,y-14+bob,10,4,'#ff477e');
 }
 pxRect(ctx,x-14,y+6,10,10,'#362838');pxRect(ctx,x+4,y+6,10,10,'#362838');
}

function drawPixelUnit(ctx,u,tick,isBossUnit){
 if(isBossUnit){drawBossSprite(ctx,u,tick);return;}
 const x=Math.round(u.x),y=Math.round(u.y),dir=u.team===0?1:-1;
 const step=tick+u.id*5,bob=((step>>3)&1)?-1:0;
 ctx.fillStyle='rgba(0,0,0,0.35)';
 ctx.beginPath();ctx.ellipse(x,y+11,11,4,0,0,Math.PI*2);ctx.fill();

 let riderOffset=0;
 if(u.mount){riderOffset=drawPixelMount(ctx,x,y+5,u.mount,dir,step);}

 const by=y+riderOffset+bob;
 const armorColor=u.team===0?(JOB_COLOR[u.job]||'#d68b5c'):'#b84646';
 const trimColor=u.team===0?'#ffe299':'#ff9e9e';
 // 双腿
 if(!u.mount){
  const stride=((step>>3)&1)?2:-2;
  pxRect(ctx,x-5+stride,by+4,4,6,'#33293a');
  pxRect(ctx,x+1-stride,by+4,4,6,'#33293a');
 }
 // 躯干铠甲与头部
 pxRect(ctx,x-6,by-7,12,12,armorColor);
 pxRect(ctx,x-4,by-5,8,4,trimColor);
 pxRect(ctx,x-5,by-15,10,8,'#f2c9a0');
 // 职业头冠/帽饰
 if(u.job==='mage')pxRect(ctx,x-7,by-19,14,5,'#3d6cb9');
 else if(u.job==='farmer')pxRect(ctx,x-8,by-17,16,4,'#d4b46a');
 else if(u.job==='assassin')pxRect(ctx,x-5,by-16,10,5,'#2c2038');
 else pxRect(ctx,x-6,by-17,12,4,u.team===0?'#b89552':'#6e2c2c');

 // 6大职业手持像素武器
 const wx=x+dir*8;
 if(u.job==='warrior'){pxRect(ctx,wx,by-12,3,15,'#dfe6f0');pxRect(ctx,wx-2,by-2,7,3,'#d4af37');}
 else if(u.job==='knight'){pxRect(ctx,wx,by-16,dir*12,3,'#e6edf5');pxRect(ctx,wx-2,by-17,4,5,'#ffd257');}
 else if(u.job==='archer'){pxRect(ctx,wx,by-12,2,14,'#b87a3d');pxRect(ctx,wx-dir*2,by-10,2,10,'#e8e8e8');}
 else if(u.job==='assassin'){pxRect(ctx,wx,by-7,dir*7,3,'#d1a3ff');pxRect(ctx,x-dir*9,by-5,dir*6,3,'#d1a3ff');}
 else if(u.job==='mage'){pxRect(ctx,wx,by-15,3,18,'#7d532d');pxRect(ctx,wx-1,by-18,5,5,'#66e0ff');}
 else{pxRect(ctx,wx,by-9,3,11,'#7d532d');pxRect(ctx,wx,by-11,dir*6,3,'#cfd6df');}

 if(u.frozenUntil>0&&u.frozenUntil>(u._battleTime||0)){
  ctx.strokeStyle='#8ce8ff';ctx.lineWidth=2;ctx.strokeRect(x-11,by-18,22,28);
 }
}

function drawUnitBars(ctx,u,isBoss){
 const x=Math.round(u.x),y=Math.round(u.y)-(isBoss?42:u.mount?32:24);
 const w=isBoss?54:30;
 pxRect(ctx,x-w/2-1,y-1,w+2,6,'#0e0b12');
 const hpPct=Math.max(0,Math.min(1,u.hp/Math.max(1,u.st.hp)));
 pxRect(ctx,x-w/2,y,w*hpPct,4,u.team===0?'#5ce07a':'#ff5252');
 if(u.st.mana>0){
  pxRect(ctx,x-w/2,y+5,w*Math.min(1,u.mana/u.st.mana),2,'#59bfff');
 }
 ctx.fillStyle='#f5efe2';
 ctx.font='10px monospace';
 ctx.textAlign='center';
 ctx.fillText(u.name+' L'+u.level,x,y-4);
}

function drawBattleScene(ctx,battle,tick,opts={}){
 const W=960,H=540,theme=opts.theme||'east';
 // 像素战场背景地砖
 const bg={east:'#2b4228',west:'#3f4a24',abyss:'#331717',sky:'#1c2642',arena:'#3b2b28'}[theme]||'#2b4228';
 const tile={east:'#334d30',west:'#4a572b',abyss:'#451d1d',sky:'#253357',arena:'#4a3632'}[theme]||'#334d30';
 pxRect(ctx,0,0,W,H,bg);
 for(let gx=0;gx<W;gx+=32){
  for(let gy=0;gy<H;gy+=32){
   if(((gx+gy)>>5)&1)pxRect(ctx,gx,gy,32,32,tile);
  }
 }
 if(theme==='arena'){
  ctx.strokeStyle='#d4a753';ctx.lineWidth=4;ctx.strokeRect(45,35,W-90,H-70);
  ctx.fillStyle='rgba(255,215,130,0.12)';ctx.font='bold 24px sans-serif';ctx.textAlign='center';
  ctx.fillText('主 城 演 武 擂 台 · 无 损 切 磋',W/2,H/2+8);
 }else if(theme==='abyss'){
  for(let i=0;i<6;i++)pxRect(ctx,80+i*150,20+(i%2)*460,75,16,'#d9411e');
 }else if(theme==='sky'){
  ctx.strokeStyle='#6e8ce6';ctx.lineWidth=3;ctx.strokeRect(16,16,W-32,H-32);
 }

 const sorted=[...battle.units].filter(u=>u.alive).sort((a,b)=>a.y-b.y);
 for(const u of sorted){
  u._battleTime=battle.time;
  const isBoss=!!opts.isBoss&&u.team===1&&battle.units.filter(x=>x.team===1).length===1;
  drawPixelUnit(ctx,u,tick,isBoss);
  drawUnitBars(ctx,u,isBoss);
 }

 // 技能弹道、闪现、冲刺、冰环与陨星特效
 for(const f of battle.fx){
  const age=Math.max(0,1-(battle.time-f.t)/Math.max(.01,f.ttl));
  ctx.save();ctx.globalAlpha=Math.min(1,age+.15);
  if(f.type==='projectile'){
   const p=1-age,cx=f.x+(f.tx-f.x)*p,cy=f.y+(f.ty-f.y)*p;
   pxRect(ctx,cx-4,cy-4,8,8,f.color);
  }else if(f.type==='line'){
   ctx.strokeStyle=f.color;ctx.lineWidth=3;
   ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.tx,f.ty);ctx.stroke();
   if(f.label){ctx.fillStyle=f.color;ctx.font='bold 11px sans-serif';ctx.fillText(f.label,f.tx,f.ty-12);}
  }else if(f.type==='area'){
   ctx.strokeStyle=f.color;ctx.lineWidth=3;
   ctx.beginPath();ctx.arc(f.tx,f.ty,58*(1.15-age*.4),0,Math.PI*2);ctx.stroke();
   if(f.label){ctx.fillStyle=f.color;ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(f.label,f.tx,f.ty-20);}
  }else if(f.type==='text'){
   ctx.fillStyle=f.color;ctx.font='bold 12px monospace';ctx.textAlign='center';
   ctx.fillText(f.label,f.tx,f.ty-24-(1-age)*22);
  }
  ctx.restore();
 }
}

// 绘制主城 4+1 五大点击互动沙盘
function drawCityMap(ctx,campaign,tick,selectedZone){
 const s=campaign.state;
 pxRect(ctx,0,0,960,540,'#263823');
 // 十字主城石板大道与护城河
 pxRect(ctx,0,256,960,24,'#6e655f');
 pxRect(ctx,466,0,26,540,'#6e655f');
 pxRect(ctx,12,12,936,8,'#2c6b9e');pxRect(ctx,12,520,936,8,'#2c6b9e');

 for(const z of CITY_ZONES){
  const locked=z.id==='arena'&&!s.city.arenaUnlocked;
  pxRect(ctx,z.x,z.y,z.w,z.h,locked?'#26222b':z.color);
  ctx.strokeStyle=selectedZone===z.id?'#ffe27a':locked?'#554c5e':'#b89552';
  ctx.lineWidth=selectedZone===z.id?4:2;
  ctx.strokeRect(z.x,z.y,z.w,z.h);
  // 像素屋顶牌坊
  pxRect(ctx,z.x+16,z.y+12,z.w-32,26,locked?'#443d4d':z.roof);
  ctx.fillStyle='#fff6e0';ctx.font='bold 14px sans-serif';ctx.textAlign='center';
  ctx.fillText(z.name,z.x+z.w/2,z.y+30);

  // 各分区内部微缩像素动态景物
  if(z.id==='residence'){
   const heroes=s.heroes.filter(h=>h.faction==='player'&&h.job!=='farmer').slice(0,8);
   heroes.forEach((h,i)=>{
    const hx=z.x+42+(i%4)*58+Math.sin((tick+i*11)*.05)*5,hy=z.y+88+Math.floor(i/4)*62;
    drawPixelUnit(ctx,{id:i+1,name:h.name,job:h.job,level:h.level,team:0,x:hx,y:hy,mount:h.gear.mount,st:{hp:100,mana:0},hp:100,mana:0},tick,false);
   });
   ctx.fillStyle='#e5d4ff';ctx.font='12px sans-serif';
   ctx.fillText('驻留名将 '+s.heroes.filter(h=>h.faction==='player'&&h.job!=='farmer').length+' 人 · 点击特训/配装/招贤',z.x+z.w/2,z.y+z.h-12);
  }else if(z.id==='farm'){
   const totalPlots=Math.min(12,s.city.farmlands+s.city.paddies);
   for(let i=0;i<totalPlots;i++){
    const isPaddy=i<s.city.paddies;
    const px=z.x+24+(i%4)*56,py=z.y+52+Math.floor(i/4)*42;
    pxRect(ctx,px,py,46,32,isPaddy?'#277868':'#6e552c');
    pxRect(ctx,px+6,py+8,34,16,isPaddy?'#6be898':'#a8c44b');
   }
   ctx.fillStyle='#c9f5be';ctx.font='12px sans-serif';
   ctx.fillText('旱田 '+s.city.farmlands+' (+3) | 水田 '+s.city.paddies+' (+6) | 无限粮仓 '+s.food,z.x+z.w/2,z.y+z.h-12);
  }else if(z.id==='workshop'){
   const fire=((tick>>2)&1)?'#ff7722':'#ffcc33';
   pxRect(ctx,z.x+45,z.y+68,68,64,'#332824');pxRect(ctx,z.x+62,z.y+88,34,30,fire); // 锻造神炉
   pxRect(ctx,z.x+155,z.y+72,62,58,'#2e3b47');pxRect(ctx,z.x+170,z.y+86,32,26,'#6be0ff'); // 熔炼鼎
   ctx.fillStyle='#ffd5a8';ctx.font='12px sans-serif';
   ctx.fillText(s.city.forgeLevel+'阶锻造炉（蓝装普矿封顶/红装禁造）· 熔炼鼎',z.x+z.w/2,z.y+z.h-12);
  }else if(z.id==='market'){
   s.city.shops.slice(0,6).forEach((id,i)=>{
    const sx=z.x+24+(i%3)*94,sy=z.y+56+Math.floor(i/3)*56;
    pxRect(ctx,sx,sy,78,42,'#6b4c2a');pxRect(ctx,sx-4,sy-6,86,12,'#d99b38');
   });
   ctx.fillStyle='#ffe7a8';ctx.font='12px sans-serif';
   ctx.fillText('已建商铺 '+s.city.shops.length+'/9 · 税收倍率 x'+campaign.taxMultiplier().toFixed(2),z.x+z.w/2,z.y+z.h-12);
  }else if(z.id==='arena'){
   ctx.strokeStyle=locked?'#665b70':'#ff7373';ctx.lineWidth=3;
   ctx.strokeRect(z.x+48,z.y+56,z.w-96,105);
   ctx.fillStyle=locked?'#9e93a8':'#ffb8b8';ctx.font='bold 13px sans-serif';
   ctx.fillText(locked?'【未解锁】攻占东境「虎牢无双军」解锁':'点击挑选自家名将 1v1 / 分队 / 20人斗蛐蛐！',z.x+z.w/2,z.y+114);
   ctx.font='11px sans-serif';
   ctx.fillText('演武切磋：0 损耗 · 0 经验 · 0 奖励',z.x+z.w/2,z.y+z.h-12);
  }
 }
}

// 绘制四大陆 20×4=80 城池战略连线大地图 + 30天行军旗帜 + 随机野怪坐骑事件 + 大陆BOSS巢穴
function drawContinentMap(ctx,campaign,mapId,tick,selectedFactionId){
 const s=campaign.state,m=campaign.resolveMap(mapId);
 const factions=s.factions.filter(f=>f.map===m.id);
 const palette={
  east:{bg:'#1f3b24',land:'#2d5232',water:'#1f5478',road:'#9c8867',accent:'#7be082'},
  west:{bg:'#38451e',land:'#4d5c28',water:'#2a6f9e',road:'#c4b384',accent:'#ffe07d'},
  abyss:{bg:'#261012',land:'#3b181b',water:'#c93818',road:'#754343',accent:'#ff6e4a'},
  sky:{bg:'#131c36',land:'#253661',water:'#0b1021',road:'#ffd670',accent:'#8ce8ff'}
 }[m.id];

 pxRect(ctx,0,0,960,540,palette.bg);
 // 大陆地貌特征像素装饰（东境江河竹山、西境河网平原、暗渊岩浆火山、天域云海浮岛）
 for(let i=0;i<7;i++){
  pxRect(ctx,60+i*125,35+(i*83)%420,110,75,palette.land);
 }
 pxRect(ctx,0,248,960,36,palette.water);
 if(m.id==='abyss'){
  pxRect(ctx,420,25,90,65,'#591c1c');pxRect(ctx,448,15,34,22,'#ff551a'); // 喷发火山
 }else if(m.id==='sky'){
  pxRect(ctx,435,215,85,105,'#fff2b2');pxRect(ctx,462,165,30,55,'#ffffff'); // 中央圣光高塔
 }

 // 道路连线
 const byFid=Object.fromEntries(factions.map(f=>[f.id,f]));
 ctx.strokeStyle=palette.road;ctx.lineWidth=3;
 for(const f of factions){
  for(const nid of f.neighbors){
   const nb=byFid[nid];if(!nb||nb.index<f.index)continue;
   ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(nb.x,nb.y);ctx.stroke();
  }
 }

 // 主城地标（仅在第一图东境显示）
 if(m.id==='east'){
  pxRect(ctx,20,245,48,44,'#b8862d');
  ctx.strokeStyle='#fff0a6';ctx.lineWidth=2;ctx.strokeRect(20,245,48,44);
  ctx.fillStyle='#fff9db';ctx.font='bold 11px sans-serif';ctx.textAlign='center';
  ctx.fillText('我方主城',44,271);
 }

 // 20 座势力城池节点
 const nodes=[];
 for(const f of factions){
  const unlocked=campaign.isFactionUnlocked(f.id);
  const color=f.owned?'#3ca85b':unlocked?'#c74444':'#4b4654';
  const sz=f.index===19?20:f.index>=14?16:13;
  pxRect(ctx,f.x-sz,f.y-sz,sz*2,sz*2,color);
  ctx.strokeStyle=selectedFactionId===f.id?'#ffe66d':f.owned?'#9ef7b4':'#1c1721';
  ctx.lineWidth=selectedFactionId===f.id?3:2;
  ctx.strokeRect(f.x-sz,f.y-sz,sz*2,sz*2);
  if(f.specialTroop)pxRect(ctx,f.x+sz-5,f.y-sz-5,8,8,'#ffd24d');
  ctx.fillStyle=unlocked||f.owned?'#f7f0e4':'#978fa3';
  ctx.font='11px sans-serif';ctx.textAlign='center';
  ctx.fillText(f.name,f.x,f.y+sz+13);
  ctx.font='10px monospace';
  ctx.fillStyle=palette.accent;
  ctx.fillText('L'+f.level+' 兵'+f.army,f.x,f.y-sz-4);
  nodes.push({kind:'faction',id:f.id,x:f.x,y:f.y,r:sz+8});
 }

 // 大陆终极 BOSS 巢穴入口（右上角）
 const bx=890,by=66,bob=((tick>>3)&1)?-2:2;
 pxRect(ctx,bx-26,by-22+bob,52,44,'#5e1628');
 ctx.strokeStyle='#ff4d5e';ctx.lineWidth=2;ctx.strokeRect(bx-26,by-22+bob,52,44);
 ctx.fillStyle='#ffb8c0';ctx.font='bold 11px sans-serif';ctx.textAlign='center';
 ctx.fillText('大陆BOSS',bx,by-3+bob);
 ctx.font='10px sans-serif';ctx.fillText(m.boss.slice(0,5),bx,by+13+bob);
 nodes.push({kind:'boss',mapId:m.id,x:bx,y:by,r:32});

 // 随机探索入口（右下角）
 const ex=890,ey=474;
 pxRect(ctx,ex-28,ey-20,56,40,'#294d66');
 ctx.strokeStyle='#7fd4ff';ctx.strokeRect(ex-28,ey-20,56,40);
 ctx.fillStyle='#d9f3ff';ctx.font='bold 11px sans-serif';
 ctx.fillText('随机摸索',ex,ey+4);
 nodes.push({kind:'explore',mapId:m.id,x:ex,y:ey,r:32});

 // 当前大陆活跃的随机野怪坐骑事件图标
 const wilds=s.wildEvents.filter(w=>w.map===m.id);
 wilds.forEach((w,wi)=>{
  const wx=175+(wi*165)%620,wy=36+(wi%2)*462;
  pxRect(ctx,wx-18,wy-14,36,28,w.isBoss?'#7a1c1c':'#24593a');
  ctx.strokeStyle=w.isBoss?'#ff5252':'#7bf2a1';ctx.lineWidth=2;ctx.strokeRect(wx-18,wy-14,36,28);
  ctx.fillStyle='#fff6db';ctx.font='bold 10px sans-serif';
  ctx.fillText(w.isBoss?'兽王':'野怪',wx,wy+3);
  ctx.fillText(w.name.slice(0,5),wx,wy+25);
  nodes.push({kind:'wild',id:w.id,x:wx,y:wy,r:24});
 });

 // 30天远征行军动态旗帜
 if(s.march){
  const target=s.factions.find(f=>f.id===s.march.factionId);
  if(target&&target.map===m.id){
   const pct=1-s.march.daysLeft/Math.max(1,s.march.totalDays);
   const sx=44,sy=270,mx=sx+(target.x-sx)*pct,my=sy+(target.y-sy)*pct;
   ctx.strokeStyle='#ffe066';ctx.setLineDash([5,4]);
   ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(target.x,target.y);ctx.stroke();ctx.setLineDash([]);
   pxRect(ctx,mx-10,my-14,20,16,'#e69d28');
   ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';
   ctx.fillText(s.march.arrived?'兵临城下!':'行军'+s.march.daysLeft+'天',mx,my-18);
  }
 }
 return nodes;
}

// 军团五系兵种方阵攻城演出画面
function drawArmyClash(ctx,anim,tick){
 pxRect(ctx,0,0,960,540,'#293824');
 pxRect(ctx,0,150,960,240,'#394a31');
 const p=Math.min(1,anim.progress);
 const meet=p<.5?p*2:1;
 const lx=140+meet*260,rx=820-meet*260;
 for(let r=0;r<5;r++){
  for(let c=0;c<6;c++){
   const jitter=p>=.5?Math.sin(tick*.3+r+c)*5:0;
   pxRect(ctx,lx-c*22+jitter,175+r*42,14,18,'#4aa3ff');
   pxRect(ctx,rx+c*22-jitter,175+r*42,14,18,'#e04f4f');
  }
 }
 ctx.fillStyle='#ffe484';ctx.font='bold 22px sans-serif';ctx.textAlign='center';
 ctx.fillText('五系特种兵军团合战 · '+anim.factionName,480,70);
 if(p>=.95){
  ctx.fillStyle=anim.result.conquered?'#6df28d':'#ff7575';
  ctx.font='bold 26px sans-serif';
  ctx.fillText(anim.result.conquered?'攻城大捷！领地已纳入版图！':'攻城受挫！敌军已被削弱至 '+anim.result.remainingEnemyArmy+' 兵',480,465);
 }
}

root.RealmSprites={CITY_ZONES,drawCityMap,drawContinentMap,drawBattleScene,drawArmyClash};
})(typeof globalThis==='object'?globalThis:this);