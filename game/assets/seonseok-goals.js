'use strict';
// Main campaign objectives. Capture, ownership changes, pathfinding and damage
// are handled by the shared game. Never count a save or a resume as a turn.
const SeonseokGoals = (() => {
 const owned=id=>cities[id].f===player;
 const guarded=d=>d.defenseSites||d.protect||[];
 const targets=d=>[...guarded(d),...(d.seize||[]),...(d.oneOf||[]),...(d.relief!=null?[d.relief]:[])];
 const secure=d=>d.seize.every(owned)&&(!d.oneOf||d.oneOf.some(owned));
 const convoy=p=>units.find(u=>u.id===p.escortId&&u.f===player&&u.hp>0);
 const relief=d=>d.relief!=null&&owned(d.relief);
 const counting=d=>!!d.holdRequired&&!d.defenseSites;

 function initialize(d,p,tile,deploying){
  if(d.number>1)p.deploying=deploying;
  if(counting(d))Object.assign(p,{holdStart:null,holdTurns:0});
  if(d.escort){
   const e=d.escort,unit=makeUnit(player,e.type,tile(e.q,e.r),1);
   unit.missionRole='seonseok-escort';
   unit.missionName=e.name;
   p.escortId=unit.id;
   p.exit=tile(d.exit.q,d.exit.r);
   p.initialFriendly.push(unit.id);
  }
 }

 function valid(d,s){
  const p=s.missionProgress;
  if(d.number>1&&typeof p.deploying!=='boolean')return false;
  if(counting(d)){
   if(p.holdStart!==null&&(!Number.isInteger(p.holdStart)||p.holdStart<1||p.holdStart>s.turn))return false;
   if(p.holdTurns!==(p.holdStart===null?0:Math.min(s.turn-p.holdStart,d.holdRequired)))return false;
  }
  if(d.escort){
   const exit=index(d.map.origin.x+d.exit.q,d.map.origin.y+d.exit.r);
   if(!Number.isInteger(p.escortId)||p.exit!==exit)return false;
   if(p.result!=='lost'&&!s.units.some(u=>u?.id===p.escortId&&u.f===d.player&&u.missionRole==='seonseok-escort'&&u.type===d.escort.type))return false;
  }
  if(![null,'won','lost'].includes(p.result)||!Array.isArray(p.triggered)||
     !Array.isArray(p.waves)||new Set(p.waves).size!==p.waves.length||
     !p.waves.every(n=>d.waves.some(w=>w.turn===n&&(n<=s.turn||w.afterCapture||w.whenOwned!=null)))||
     !Number.isInteger(p.lastTurn)||p.lastTurn<0||p.lastTurn>s.turn||
     !Number.isInteger(p.waveSerial)||p.waveSerial<0||!Array.isArray(p.pending))return false;
  const pendingIds=new Set();
  for(const item of p.pending){
   const w=d.waves.find(w=>w.turn===item?.wave);
   if(!w||!p.waves.includes(item.wave)||!TYPES[item.type]||!Number.isInteger(item.serial)||
      item.serial<0||item.serial>=p.waveSerial||pendingIds.has(item.serial)||
      item.entry?.q!==w.entry.q||item.entry.r!==w.entry.r)return false;
   pendingIds.add(item.serial);
  }
  return true;
 }

 function waveDue(d,w){
  if(w.whenOwned!=null)return owned(w.whenOwned);
  return turn>=w.turn||w.afterCapture&&secure(d);
 }

 function tick(d,p){
  if(!counting(d))return;
  if(!secure(d)){
   if(p.holdStart!==null)worldNotice('거점 상실 · 연속 방어 초기화');
   p.holdStart=null;
   p.holdTurns=0;
  }else{
   if(p.holdStart===null){
    p.holdStart=turn;
    worldNotice('거점 확보 · 연속 방어 시작 0/'+d.holdRequired+'턴');
   }
   p.holdTurns=Math.min(turn-p.holdStart,d.holdRequired);
  }
 }

 // A fixed defense includes the last enemy phase. A captured objective has
 // held for zero turns until the first *subsequent* friendly turn starts.
 function check(d,p){
  if(p.result||p.deploying)return;
  const lost=guarded(d).find(id=>!owned(id));
  if(lost!=null)p.failure='site';
  else if(d.escort&&!convoy(p))p.failure='escort';
  else if(!cities.some(q=>q.f===player))p.failure='base';
  else if(busy)return;
  else if(d.defenseSites){
   if(turn>d.holdRequired||relief(d))p.result='won';
  }else if(turn>CampaignRules.rules(d)[0])p.failure='timeout';
  else if(secure(d)&&(!d.escort||convoy(p).tile===p.exit)&&(!d.holdRequired||p.holdTurns===d.holdRequired))p.result='won';
  if(p.failure)p.result='lost';
 }

 function failure(d,s){
  switch(s.missionProgress.failure){
   case 'timeout':return '제한 '+CampaignRules.rules(d)[0]+'턴 안에 목표를 달성하지 못했습니다.';
   case 'escort':return d.escort.name+' 파괴 · 호위에 실패했습니다.';
   case 'base':return '아군 거점을 모두 잃었습니다.';
   default:return guarded(d).filter(id=>s.cities[id].f!==d.player).map(id=>d.cities[id][0]).join(' · ')+' 상실';
  }
 }

 function rows(d,p){
  const list=guarded(d).map(id=>({label:cities[id].name+' 사수',done:owned(id),
   value:owned(id)?'아군 통제 · 내구도 '+Math.ceil(cities[id].hp):'상실'}));
  if(d.defenseSites){
   const next=d.waves.find(w=>!p.waves.includes(w.turn));
   list.push({label:'방어 '+Math.min(d.holdRequired,turn-1)+' / '+d.holdRequired+'턴',done:turn>d.holdRequired,
    value:next?next.turn+'턴 · '+next.name:p.pending.length?'적 증원 진입 대기 중':d.arrival});
   if(d.relief!=null)list.push({label:'조기 승리 · '+cities[d.relief].name,done:relief(d),value:relief(d)?'탈환 완료':'점령 즉시 방어 성공'});
   return list;
  }
  if(d.oneOf){
   const held=d.oneOf.filter(owned);
   list.push({label:d.oneOf.map(id=>cities[id].name).join(' 또는 '),done:held.length>0,
    value:held.length?held.map(id=>cities[id].name).join(' · ')+' 확보':'두 길 중 한 곳을 점령하십시오.'});
  }
  for(const id of d.seize)list.push({label:cities[id].name+' 확보',done:owned(id),
   value:owned(id)?'아군 통제':cities[id].hp>0?'적 통제 · 내구도 '+Math.ceil(cities[id].hp):'소총수 진입 필요'});
  if(d.escort){
   const u=convoy(p);
   list.push({label:d.escort.name+' · 동쪽 출구 도달',done:u?.tile===p.exit,
    value:u?'내구도 '+Math.ceil(u.hp)+' · 출구까지 '+distance(u.tile,p.exit)+'칸':'파괴'});
  }
  if(d.holdRequired)list.push({label:'연속 방어 '+p.holdTurns+' / '+d.holdRequired+'턴',done:p.holdTurns===d.holdRequired,
   value:p.holdStart===null?'목표를 함께 확보하면 시작':'한 곳이라도 잃으면 0턴으로 초기화'});
  return list;
 }
 function objective(d,p){
  const list=rows(d,p),elapsed=Math.min(d.holdRequired||0,turn-1);
  const done=list.filter(row=>row.done).length;
  const status=d.defenseSites?list[guarded(d).length]:list.find(row=>!row.done)||list.at(-1);
  const ratio=d.defenseSites?elapsed/d.holdRequired:done/list.length;
  return {label:status.label,value:status.value,percent:p.result==='won'?100:Math.min(99,Math.floor(100*ratio))};
 }
 return {initialize,valid,targets,waveDue,tick,check,failure,rows,objective};
})();
