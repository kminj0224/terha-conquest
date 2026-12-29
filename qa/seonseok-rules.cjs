'use strict';
// Boundary cases use controlled fixtures. seonseok-simulation.cjs separately
// wins the missions with production, movement, combat and actual enemy turns.
const assert=require('node:assert/strict');
const loadGame=require('./seonseok-simulation.cjs');
async function main(){
 const {run,stored,pending,errors}=loadGame();
 await Promise.all(pending);
 run(`setup();started=true;setAppScreen('game');save();
  window.homeWorld={tiles,cities,units,player,turn};
  window.take=id=>{cities[id].f=player;buildRegions();CampaignBattle.check()};
  window.give=id=>{cities[id].f=1;buildRegions();CampaignBattle.check()};
  window.advance=n=>{turn+=n;CampaignBattle.check()};
  window.result=()=>CampaignBattle.inspect().progress.result;
  window.validCopy=()=>JSON.parse(JSON.stringify(snapshot()));
  window.connects=(start,end,filter=()=>true)=>{
   const seen=new Set([start]),queue=[start];
   for(const i of queue)for(const j of neighbors(i)){
    if(!seen.has(j)&&tiles[j].owner>=0&&filter(j)){queue.push(j);seen.add(j)}
   }
   return seen.has(end);
  };`);
 const conquest=stored.get('terha-v1');
 const start=(n,deploy=false)=>run(`if(activeScenario)CampaignBattle.leave();
  window.m=SEONSEOK_BATTLES[${n-1}];CampaignBattle.start(null,1,{id:m.id,deploying:${deploy}})`);
 assert.equal(run('new Set(SEONSEOK_BATTLES.map(d=>d.id)).size'),10);
 const keys=new Set();
 for(let i=1;i<=10;i++){
  const s=start(i,i>1);
  assert.equal(s.turn,1);
  assert.equal(s.missionProgress.result,null);
  assert.equal(run('CampaignBattle.controller()===MainCampaign'),true);
  if(i>1){
   assert.equal(s.missionProgress.deploying,true);
   assert(run('readSave().missionProgress.deploying'));
   assert(run('CampaignBattle.confirmDeployment()'));
   assert(!run('CampaignBattle.confirmDeployment()'));
   assert(!run('readSave().missionProgress.deploying'));
  }
  assert(run('CampaignBattle.valid(snapshot())'));
  assert(run('CampaignBattle.goalRows().length>=2&&CampaignBattle.objective().percent<100'));
  assert(run('!canProduce(cities[0],22)&&canProduce(cities[0],0)&&!upgradeCity(cities[0])'));
  assert(run('cities[0].level===3&&cities[0].f===player'));
  assert(run('new Set(units.map(u=>u.tile)).size===units.length'));
  const blocked=run(`[...m.cities,...m.friendly,...m.enemy,...m.waves.map(w=>[w.name,w.entry.q,w.entry.r]),
    ...[m.exit,m.escort].filter(Boolean).map(x=>['special',x.q,x.r])]
    .filter(([,q,r])=>{const i=CampaignBattle.tile(q,r);return !CampaignBattle.contains(i)||CampaignTerrain.blocked(i,m)||
     tiles[i].owner<0||!connects(cities[0].tile,i)})`);
  assert.equal(blocked.length,0,'Unreachable on '+i+': '+JSON.stringify(blocked));
  assert(run('CampaignOrders.points().every(q=>SeonseokGoals.targets(m).includes(q.id))'));
  for(const k of run('Array.from({length:11},(_,i)=>saveKey(i))')){
   assert(!keys.has(k));keys.add(k);
  }
  assert(run('Array.from({length:SAVE_SLOTS},(_,k)=>k+1).every(k=>save(k)&&JSON.stringify(readSave(k).owners)===JSON.stringify(snapshot().owners))'));
  assert(run('CampaignBattle.restore(readSave(10),10)&&activeSlot===10'));
  if(i===1)assert(run('Array.isArray(JSON.parse(localStorage.getItem(saveKey(10))).owners)'));
  else{
   assert(run('!JSON.parse(localStorage.getItem(saveKey(10))).owners'));
   for(const bad of ['[]','[-3,1]','[cities[0].tile]','[cities[0].tile,1,cities[0].tile,1]']){
    assert(run('CampaignBattle.fromStorage({...snapshot(),localOwners:'+bad+'})===null'));
   }
  }
  assert(run('!CampaignBattle.valid({...snapshot(),cities:[null]})'));
  assert(run('!CampaignBattle.valid({...snapshot(),units:[null]})'));
  run('window.bad=validCopy();bad.missionProgress.waves=[999]');
  assert(!run('CampaignBattle.valid(bad)'));
  if(i===1)run('window.legacy=validCopy()');
  else assert(!run('CampaignBattle.restore(legacy)'));
  run('advance(m.waves[0].turn-1);save();window.atWave=validCopy()');
  assert(run('atWave.missionProgress.waves.length===1&&units.some(u=>u.missionWave)'));
  assert(run('units.filter(u=>u.missionWave).every(u=>units.every(v=>v.f!==player||distance(u.tile,v.tile)>2))'));
  assert(run('CampaignBattle.restore(atWave)&&save()&&snapshot().missionProgress.waveSerial===atWave.missionProgress.waveSerial'));
  assert(run('units.length===atWave.units.length'));
  assert(run('CampaignBattle.leave()&&tiles===homeWorld.tiles&&cities===homeWorld.cities&&units===homeWorld.units&&turn===homeWorld.turn&&player===homeWorld.player'));
 }
 assert.equal(keys.size,110);
 const chars=[...keys].reduce((sum,key)=>sum+key.length+stored.get(key).length,0);
 assert(chars<5*1024*1024,'110 slots should fit in localStorage');
 console.log('Saved characters across 110 slots:',chars);
 // Timed defense counts completed enemy turns, and a lost site overrides time.
 for(const n of [1,5,9]){
  start(n);run('advance(m.holdRequired-1)');assert.equal(run('result()'),null);
  run('advance(1)');assert.equal(run('result()'),'won');
  start(n);run('cities[1].f=1;advance(m.holdRequired)');assert.equal(run('result()'),'lost');
 }
 start(2);run('advance(m.starTurns[0]-1);take(1)');assert.equal(run('result()'),null);
 run('take(2)');assert.equal(run('result()'),'won');
 start(2);run('advance(m.starTurns[0])');assert.equal(run('CampaignBattle.inspect().progress.failure'),'timeout');
 assert.equal(run('SeonseokRecords.turns(m,snapshot())'),32);
 start(3);
 assert(run('connects(cities[3].tile,cities[1].tile,i=>tiles[i].y<38)'));
 assert(run('connects(cities[0].tile,cities[2].tile,i=>tiles[i].y>=36)'));
 run('give(0)');assert.equal(run('result()'),'lost');
 start(4);run('take(1)');assert.equal(run('result()'),null);
 assert(run('connects(cities[0].tile,CampaignBattle.inspect().progress.exit,i=>tiles[i].y<=38)'));
 assert(run('connects(cities[0].tile,CampaignBattle.inspect().progress.exit,i=>tiles[i].y>=37)'));
 run('window.escort=units.find(u=>u.missionRole==="seonseok-escort");kill(escort);CampaignBattle.check()');
 assert.equal(run('CampaignBattle.inspect().progress.failure'),'escort');
 start(4);
 run('window.noEscort=validCopy();noEscort.units=noEscort.units.filter(u=>!u.missionRole)');
 assert(!run('CampaignBattle.valid(noEscort)'));
 run('units.find(u=>u.missionRole).tile=CampaignBattle.inspect().progress.exit;CampaignBattle.check()');
 assert.equal(run('result()'),null);
 run('take(1)');assert.equal(run('result()'),'won');
 for(const n of [3,6,10]){
  start(n);run('m.seize.forEach(take);advance(1);window.hold=validCopy()');
  assert.equal(run('hold.missionProgress.holdTurns'),1);
  assert(run('CampaignBattle.restore(hold)&&save()&&CampaignBattle.inspect().progress.holdTurns===1'));
  run('give(m.seize[0])');assert.equal(run('CampaignBattle.inspect().progress.holdTurns'),0);
  run('take(m.seize[0]);advance(m.holdRequired-1)');assert.equal(run('result()'),null);
  run('advance(1)');assert.equal(run('result()'),'won');
 }
 for(const site of [1,2]){
  start(7);run('take(3)');assert.equal(run('result()'),null);
  run('take('+site+')');assert.equal(run('result()'),'won');
 }
 start(8);run('take(1);give(3)');assert.equal(run('result()'),'lost');
 start(9);run('take(2)');assert.equal(run('result()'),'won');
 run('SeonseokRecords.award(m,snapshot())');
 assert.equal(run('SeonseokRecords.read(m).outcome'),'gate');
 start(9);run('advance(12);SeonseokRecords.award(m,snapshot())');
 assert.equal(run('SeonseokRecords.read(m).outcome'),'tide');
 assert.equal(run('SeonseokRecords.read(m).bestTurns'),1);
 start(9);run('give(0);save()');
 assert(run('SeonseokRecords.read(m).cleared&&SeonseokRecords.read(m).bestTurns===1'));
 start(10);run('take(3);save()');assert(run('readSave().missionProgress.waves.includes(21)'));
 assert(run('CampaignBattle.leave()'));assert.equal(stored.get('terha-v1'),conquest);
 await Promise.all(pending);assert.deepEqual(errors,[]);
 console.log('PASS 10 missions, 110 separate keys, terrain, waves, deployment, escort, deadlines, hold reset, two routes, early victory and conquest restoration');
}
main().catch(error=>{console.error(error);process.exitCode=1});
