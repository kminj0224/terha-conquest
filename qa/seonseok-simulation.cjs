'use strict';
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const assert=require('node:assert/strict');
const playRound=require('./seonseok-orders.cjs');

// Use exactly the same real Canvas and game scripts as the native regression suite.
function loadGame(){
 const filename=path.join(__dirname,'native-test.cjs');
 const source=fs.readFileSync(filename,'utf8').split('fs.writeFileSync(path.resolve(__dirname,\'canonical-units.json\')')[0];
 const m=new Module(filename,module);m.filename=filename;m.paths=Module._nodeModulePaths(__dirname);
 m._compile(source+'module.exports={run,pending,errors,stored}',filename);
 return m.exports;
}
async function main(){
 const {run,pending,errors}=loadGame();
 await Promise.all(pending);
 run('setup();started=true;setAppScreen("game");window.playRound='+playRound.toString());
 const failures=[];
 for(const n of (process.argv.length>2?process.argv.slice(2).map(Number):[1,2,3,4,5,6,7,8,9,10])){
  const cases=n===7?[{route:1},{route:2}]:n===9?[{rush:false},{rush:true}]:n===10?[{split:true},{split:false}]:[{}];
  for(const opts of cases){
   run(`rngSeed=${Number(process.env.SEED||74123)};CampaignBattle.start(null,1,{id:SEONSEOK_BATTLES[${n-1}].id})`);
   await Promise.all(pending);
   assert(run('CampaignBattle.valid(snapshot())&&CampaignBattle.ready()'));
   let current,built=0,shots=0,moves=0;
   for(let i=0;i<55;i++){
    current=await run('playRound('+JSON.stringify(opts)+')');
    built+=current.built;shots+=current.shots;moves+=current.moves;
    if(process.env.TRACE)console.log(n,JSON.stringify(current));
    if(current.result)break;
   }
   console.log('STAGE',n,JSON.stringify({opts,...current,built,shots,moves}));
   if(current.result!=='won'||!shots||!built||!moves)failures.push(n);
   if(n===7&&current.control[opts.route]!==3)failures.push('07 wrong route');
   if(n===9&&opts.rush&&current.control[2]!==3)failures.push('09 early');
   if(n===9&&!opts.rush&&(current.control[2]!==1||current.turn!==13))failures.push('09 defense');
   if(n===10&&!current.waves.includes(21))failures.push('10 vault response');
   // One tested approach in every operation must be able to earn all stars.
   if((n!==9||opts.rush)&&(n!==10||opts.split)){
    const stars=run('SeonseokRecords.medals(CampaignBattle.definition(),SeonseokRecords.read(CampaignBattle.definition(),snapshot()))');
    if(stars!==3)failures.push(n+' earned '+stars+' stars');
   }
   assert(run('CampaignBattle.valid(snapshot())&&save()&&readSave()?.missionProgress.result==="won"'));
   assert(run('CampaignBattle.leave()'));
  }
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(failures,[],'Failed playthrough');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports=loadGame;
