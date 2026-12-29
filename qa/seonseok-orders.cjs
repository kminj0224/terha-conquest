'use strict';
// Reproducible reference player. Only normal gameplay commands advance the
// battle. Use the game's fast-forward mode for animations on both sides.
module.exports=async function playRound({route=1,rush=false,split=false}={}){
 const d=CampaignBattle.definition(),p=CampaignBattle.inspect().progress;
 const stats={built:0,shots:0,moves:0,captures:0};
 const allies=()=>units.filter(u=>u.f===player&&u.hp>0);
 const foes=()=>units.filter(u=>atWar(player,u.f)&&u.hp>0&&!u.carriedBy);
 const guards=(d.defenseSites||d.protect||[]).map(id=>cities[id]);
 const targets=[
  ...(d.oneOf?[route]:[]),...(d.seize||[]),...(rush&&d.relief!=null?[d.relief]:[])
 ].map(id=>cities[id]);
 const exit=p.exit;
 function paths(u,destination){
  const cost=new Map([[destination,0]]),queue=[destination];
  for(const at of queue){
   for(const i of neighbors(at)){
    if(cost.has(i)||moveCost(u,i)>=999||unitAt(i)&&unitAt(i)!==u)continue;
    const q=cityAt(i);
    if(q&&q.f!==player&&q.hp>0)continue;
    cost.set(i,cost.get(at)+1);queue.push(i);
   }
  }
  return cost;
 }
 const scoreTarget=(u,v)=>Number(unitAttack(u)>=v.hp)*120+Number(TYPES[v.type].branch==='artillery')*34+
  Number(canCaptureCityUnit(v))*13+Number(!!cityAt(v.tile))*20-v.hp*.06;
 const own=cities.filter(q=>q.f===player);
 if(tech[player]<5&&!militaryResearchJobs[player]&&money[player]>=(tech[player]+1)*450){
  selectCity(own[0],true);research();
 }
 for(const u of allies())if(u.hp<unitMaxHp(u)*.65&&canResupply(u))repair(u);
 for(const q of own){
  const count=k=>allies().filter(u=>u.type===k).length;
  const order=count(0)<4?[0]:count(2)<3?[2,1,9,0]:count(1)<4?[1,9,0]:[9,0];
  if(allies().length<23&&order.some(k=>produce(q,k,k===0?2:4,false)||produce(q,k,1,false)))stats.built++;
 }
 aiTurnActive=true;enableAIFastForward();
 try{
  const priority=u=>u.missionRole?3:TYPES[u.type].branch==='artillery'?0:canCaptureCityUnit(u)?2:1;
  for(const u of allies().sort((a,b)=>priority(a)-priority(b))){
   if(!units.includes(u))continue;
   for(let action=0;action<5&&u.ap>0&&units.includes(u);action++){
    const movingToExit=exit!=null&&targets.every(q=>q.f===player);
    const enemy=foes(),art=TYPES[u.type].branch==='artillery',rifle=canCaptureCityUnit(u);
    const order=targets.filter(q=>q.f!==player);
    // Divide the force by proximity, keeping a small garrison on every
    // captured objective. The ungrouped approach also exercises recaptures.
    if(split)order.sort((a,b)=>distance(a.tile,u.tile)-distance(b.tile,u.tile));
    const goal=order[0];
    const spots=mayMove(u)?[...reachable(u).costs.keys()].filter(i=>i!==u.tile):[];
    if(u.missionRole){
     if(movingToExit&&spots.length){
      const path=paths(u,exit);
      const best=spots.filter(i=>path.has(i)).sort((a,b)=>path.get(a)-path.get(b))[0];
      if(best!==undefined&&path.get(best)<(path.get(u.tile)??Infinity)&&moveUnit(u,best,true))stats.moves++;
     }
     break;
    }
    if(rifle&&spots.length){
     const q=order.find(q=>!q.hp&&spots.includes(q.tile)&&!unitAt(q.tile));
     if(q&&moveUnit(u,q.tile,true)){stats.captures++;stats.moves++;continue}
    }
    const shot=enemy.filter(v=>canAttack(u,v)).sort((a,b)=>scoreTarget(u,b)-scoreTarget(u,a))[0];
    const wall=order.find(q=>canAttackCity(u,q)&&(!art||q.hp>1));
    if(shot){
     await attack(u,shot,true);stats.shots++;continue;
    }
    if(wall){
     await attackCity(u,wall,true);stats.shots++;continue;
    }
    if(!spots.length||guards.some(q=>q.tile===u.tile))break;
    if(split&&targets.some(q=>q.f===player&&distance(u.tile,q.tile)<=2&&
     (u.tile===q.tile||allies().filter(v=>distance(v.tile,q.tile)<=2).length<=4)))break;
    const anchor=goal||[...guards,...targets].sort((a,b)=>distance(u.tile,a.tile)-distance(u.tile,b.tile))[0];
    if(!anchor)break;
    const routeCost=rifleRoute(player,anchor);
    const range=TYPES[u.type].range;
    function score(i){
     const r=routeCost[i]===-1?distance(i,anchor.tile)+4:routeCost[i];
     const threat=enemy.filter(v=>distance(v.tile,i)<=TYPES[v.type].range).length;
     const canHit=enemy.some(v=>distance(v.tile,i)<=range);
     const canSiege=goal&&goal.hp>0&&distance(i,goal.tile)<=range;
     let value=goal?Math.abs(r-(art?range:1)):Math.abs(r-(art?2:1))*.8;
     value+=threat*(art?2.7:.65)-(canHit?4:0)-(canSiege?1.6:0);
     if(movingToExit&&distance(i,exit)<=3)value+=10;
     if(!goal&&rifle&&i===anchor.tile)value-=3;
     if(!goal&&enemy.length)value+=Math.min(...enemy.map(v=>distance(v.tile,i)))*.25;
     return value;
    }
    let best=u.tile,cost=score(best);
    for(const i of spots){const value=score(i);if(value<cost){cost=value;best=i}}
    if(best===u.tile||!moveUnit(u,best,true))break;
    stats.moves++;
   }
   CampaignBattle.check();
   if(CampaignBattle.inspect().progress.result)break;
  }
 }finally{aiTurnActive=false;aiFastForward=false}
 CampaignBattle.check();
 if(!CampaignBattle.inspect().progress.result){
  const next=endTurn();enableAIFastForward();await next;
 }
 const progress=CampaignBattle.inspect().progress;
 return {...stats,turn,result:progress.result,failure:progress.failure,hold:progress.holdTurns,waves:progress.waves,
  control:cities.map(q=>q.f),army:allies().length,enemies:foes().length};
};
