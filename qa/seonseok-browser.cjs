'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{spawn}=require('node:child_process');
const playRound=require('./seonseok-orders.cjs');

// Run from the title screen, without changing ownership, granting victories,
// pre-populating unlocks or replacing the normal result controller.
(async()=>{
 const server=spawn('python3',['-m','http.server','8794','--bind','127.0.0.1'],{
  cwd:process.env.TERHA_TEST_ROOT||path.resolve(__dirname,'..'),stdio:'ignore'
 });
 let browser,page;
 const errors=[],shots='qa/campaign-previews/seonseok';
 fs.mkdirSync(shots,{recursive:true});
 const capture=async name=>page.screenshot({path:shots+'/'+name+'.png'});
 try{
  browser=await chromium.launch({executablePath:process.env.TERHA_CHROME_EXECUTABLE||undefined,headless:true});
  page=await browser.newPage({viewport:{width:960,height:540}});
  page.setDefaultTimeout(60000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().includes('/game/assets/'))errors.push(r.url());});
  const click=id=>page.click('#'+id);
  const select=n=>page.locator('.mcStageCard').nth(n-1).click();
  const stages=async()=>{
   await page.goto('http://127.0.0.1:8794/game/assets/index.html');
   await page.locator('#appStart:not([disabled])').click();
   for(const id of ['battle','campaignMode','mainCampaign','mcSkip','mcWar'])await click(id);
  };
  const checkCount=async n=>{
   assert.equal(await page.locator('.mcStageCard').count(),10);
   assert.equal(await page.locator('.mcStageCard[aria-disabled=true]').count(),Math.max(0,9-n));
   assert.equal(await page.locator('.mcStageProgress b').textContent(),n+' / 10');
   assert.equal(await page.locator('.mcStageCard .cpStarGroup').count(),n);
   assert.equal(await page.locator('#mcSummary').count(),Number(n===10));
  };
  const ready=async n=>{
   await page.waitForFunction(i=>!campaignLoading&&CampaignBattle.definition()?.number===i&&appScreen==='game'&&CampaignBattle.ready(),n);
   assert(await page.evaluate(()=>CampaignBattle.valid(snapshot())));
  };
  const clickDeploy=async n=>{
   await page.waitForSelector('#maDeploy');
   await ready(n);
   assert(await page.evaluate(()=>readSave().missionProgress.deploying&&!!campaignRenderedFrames));
   assert.equal(await page.locator('.cpRatingTier').count(),n===5?0:3);
   const run=await page.evaluate(()=>appRunId);
   await click('maDeploy');
   assert.equal(await page.evaluate(()=>appRunId),run);
   assert(await page.evaluate(()=>!readSave().missionProgress.deploying&&!$('modal').classList.contains('campaignDeployment')));
  };
  await stages();
  await page.evaluate(()=>{
   localStorage.setItem('terha-v1','conquest fixture');
   localStorage.setItem('terha-campaign-iron-crown-v1','side campaign fixture');
  });
  await checkCount(0);
  await page.locator('.mcStageCard').nth(9).dispatchEvent('click');
  assert(await page.locator('#mcStageNotice').isVisible());
  await capture('locked');
  for(let n=1;n<=10;n++){
   console.log('START',n);
   await select(n);
   assert.equal(await page.evaluate(()=>MainCampaign.getView()),'stage-intro');
   const length=await page.evaluate(i=>SEONSEOK_STORY.chapters[i].intro.length,n);
   assert.equal(await page.locator('#maPage').textContent(),'1 / '+length);
   if(n===2){
    await click('maNext');
    await page.locator('.maPortrait').evaluate(e=>e.decode());
    assert((await page.locator('.cpSpeaker').textContent()).includes('로웰'));
    await click('maHistory');
    assert.equal(await page.locator('.cpHistoryItem').count(),2);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#maHistorySheet').count(),0);
   }
   await click('maSkip');
   assert.equal(await page.locator('.maStartCard h1').textContent(),await page.evaluate(i=>SEONSEOK_BATTLES[i-1].title,n));
   assert.equal(await page.evaluate(()=>activeScenario),null);
   await page.evaluate(()=>{rngSeed=74123;});
   await click('maPlay');
   await ready(n);
   if(n===2){
    await page.waitForSelector('#maDeploy');
    await capture('deployment');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>activeScenario),null);
    await checkCount(1);
    await stages();
    await select(2);
    await click('maResume');
   }
   if(n>1)await clickDeploy(n);
   if(n===4){
    await click('menu');await click('campaignRestart');await click('confirmNo');
    await click('campaignRestart');await click('confirmYes');await clickDeploy(n);
    assert.equal(await page.evaluate(()=>turn),1);
   }
   assert.equal(await page.evaluate(()=>player),n%2?3:2);
   assert.equal(await page.evaluate(()=>logs.filter(line=>line===CampaignBattle.definition().order).length),1);
   if([2,4,5,7,9,10].includes(n)){
    await click('mapbtn');
    await page.evaluate(()=>clearWorldNotices());
    await capture('field-'+n);
    await click('mapbtn');
   }
   await click('campaignObjectives');
   assert.equal(await page.locator('.campaignGoalList li').count(),await page.evaluate(()=>CampaignBattle.goalRows().length));
   assert.equal(await page.locator('.cpGoalRating').count(),[1,5].includes(n)?0:1);
   if(n===10)await capture('objectives');
   await click('appBack');
   let result;
   for(let i=0;i<52;i++){
    result=await page.evaluate(playRound,{route:2,rush:true});
    if(process.env.TRACE)console.log('ROUND',n,JSON.stringify(result));
    if(result.result)break;
    if(n===3&&i===2){
     const before=await page.evaluate(()=>({turn,ids:units.map(u=>u.id),waveSerial:CampaignBattle.inspect().progress.waveSerial}));
     await click('menu');await click('manualSave');await click('slotSave4');await click('slotLoad4');
     await ready(n);
     assert.equal(await page.evaluate(()=>activeSlot),4);
     await stages();await select(n);await click('maResume');await ready(n);
     assert.deepEqual(await page.evaluate(()=>({turn,ids:units.map(u=>u.id),waveSerial:CampaignBattle.inspect().progress.waveSerial})),before);
     assert.equal(await page.locator('#maDeploy').count(),0);
    }
   }
   assert.equal(result.result,'won','Stage '+n+' '+JSON.stringify(result));
   if(n>1){
    await page.waitForSelector('#maContinue');
    assert.equal(await page.evaluate(()=>activeScenario),null);
    const earned=await page.locator('.cpResultStars .earned').count();
    assert(earned>0);
    if(n===10)await capture('victory');
    await click('maContinue');
   }
   await page.waitForSelector('#maPage');
   assert.equal(await page.evaluate(()=>MainCampaign.getView()),'stage-outro');
   assert.equal(await page.evaluate(i=>SeonseokRecords.campaign().count===i,n),true);
   if(n===7)assert.match(await page.locator('#maLine').getAttribute('aria-label'),/남쪽 풍차/);
   if(n===9)assert.match(await page.locator('#maLine').getAttribute('aria-label'),/북쪽 세관문/);
   if(n===10){
    await click('maNext');
    await click('maLeave');
    await stages();await checkCount(10);await select(10);await click('maEnding');
    assert.equal(await page.locator('#maPage').textContent(),'2 / 31');
   }
   await click('maSkip');
   if(n===10){
    await page.waitForSelector('#maSummary');
    assert.match(await page.locator('#maSummary h1').textContent(),/2차 선석전쟁 종결/);
    await capture('complete');
    await click('maReplayFinal');assert.equal(await page.locator('#maPage').textContent(),'1 / 31');
    await click('maSkip');await click('maSummaryStages');
   }
   await checkCount(n);
   assert.deepEqual(errors,[]);
   console.log('WON',n,result.turn,result.control);
  }
  await capture('cleared');
  // Exercise the real browser quota with all ten autosaves and 100 manual
  // slots. Preserve the slot created via the stage 03 menu above.
  const usage=await page.evaluate(()=>{
   let slots=0,chars=0;
   for(const d of SEONSEOK_BATTLES){
    const original=readSave(0,d.id);
    if(original?.missionProgress.result!=='won')throw Error('No victory autosave for '+d.id);
    const saved=JSON.stringify(CampaignBattle.forStorage(original));
    for(let k=0;k<=SAVE_SLOTS;k++){
     const key=saveKey(k,d.id);
     if(!localStorage.getItem(key))localStorage.setItem(key,saved);
     if(readSave(k,d.id)?.scenario!==d.id)throw Error(key);
     slots++;chars+=key.length+localStorage.getItem(key).length;
    }
   }
   return {slots,chars};
  });
  assert.equal(usage.slots,110);console.log('SLOTS',usage);
  await stages();await checkCount(10);
  assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('terha-v1'),localStorage.getItem('terha-campaign-iron-crown-v1'),
   localStorage.getItem(CampaignRules.storageKey),SeonseokRecords.campaign().entries.every(e=>e.endingSeen)]),
   ['conquest fixture','side campaign fixture',null,true]);
  await click('mcSummary');await click('maCampaigns');await click('mcBack');
  await click('campaignMode');await click('subCampaign');
  assert(await page.locator('#cpCampaignIron').isVisible());
  assert.deepEqual(errors,[]);
  console.log('PASS all ten victories, deployment restore, restart, manual save, chapter unlocks, variants, epilogue, 10/10 summary and reload');
 }catch(error){
  if(page)await capture('failure').catch(()=>{});
  console.error(errors);throw error;
 }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
