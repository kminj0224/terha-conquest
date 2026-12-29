'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs');

// Controlled reading positions for exhaustive layout and save-compatibility QA.
// The separate seonseok-browser run obtains every clear through real gameplay.
(async()=>{
 const server=spawn('python3',['-m','http.server','8795','--bind','127.0.0.1'],{
  cwd:process.env.TERHA_TEST_ROOT||path.resolve(__dirname,'..'),stdio:'ignore'
 });
 let browser,page;
 const errors=[],shots='qa/campaign-previews/seonseok',capture=name=>page.screenshot({path:shots+'/'+name+'.png'});
 fs.mkdirSync(shots,{recursive:true});
 try{
  browser=await chromium.launch({executablePath:process.env.TERHA_CHROME_EXECUTABLE||undefined,headless:true});
  page=await browser.newPage({viewport:{width:960,height:540}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().includes('/game/assets/'))errors.push(r.url());});
  await page.goto('http://127.0.0.1:8795/game/assets/index.html');
  await page.locator('#appStart:not([disabled])').waitFor({timeout:60000});
  for(const id of ['appStart','battle','campaignMode','mainCampaign','mcSkip'])await page.click('#'+id);
  const click=id=>page.evaluate(i=>$(i).click(),id);
  const select=i=>page.evaluate(n=>document.querySelectorAll('.mcStageCard')[n-1].click(),i);
  // One old clear can open only the second stage. Ignore bad JSON / out-of-order clears.
  await page.evaluate(()=>{
   localStorage.setItem('terha-main-airia-m01',JSON.stringify({cleared:true,endingPage:6,endingSeen:false}));
   localStorage.setItem('terha-main-airia-m02','{');
   localStorage.setItem('terha-main-airia-m03',JSON.stringify({cleared:true,bestTurns:10}));
  });
  await click('mcWar');
  assert.equal(await page.locator('.mcStageCard[aria-disabled="false"]').count(),2);
  await select(1);await click('maEnding');
  assert.equal(await page.locator('#maPage').textContent(),'7 / 14');
  await click('maSkip');await click('mcStagesBack');
  await page.evaluate(()=>{
   for(const d of SEONSEOK_BATTLES.slice(1)){
    localStorage.setItem('terha-'+d.id,JSON.stringify({cleared:true,bestTurns:d.starTurns?.[1]||d.holdRequired,
     endingSeen:true,outcome:d.number===7?'north':d.number===9?'tide':''}));
   }
  });
  await click('mcWar');
  await page.evaluate(async()=>{
   await document.fonts.ready;
   const art=new Set();
   for(const chapter of Object.values(SEONSEOK_STORY.chapters))for(const line of [...chapter.intro,...chapter.outro]){
    const person=SEONSEOK_STORY.characters[line.speaker];
    if(!person?.name||!line.text||!line.background||!line.location)throw Error('Incomplete page '+JSON.stringify(line));
    if(person.image)art.add(person.image);
    art.add(line.background);
   }
   for(const name of art){const im=document.createElement('img');im.src=name;await im.decode();if(!im.naturalWidth)throw Error(name);}
  });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now()+1000));
  const chapters=await page.evaluate(()=>SEONSEOK_STORY.chapters);
  const issues=[];
  for(const [width,height] of [[640,360],[390,844],[844,390],[1280,720]]){
   await page.setViewportSize({width,height});
   await page.clock.fastForward(50);
   if(width>=560)assert(await page.locator('.mcStageBody').evaluate(e=>e.scrollHeight<=e.clientHeight+1),'landscape stage list fits');
   if(width===640||width===390)await capture('stages-'+width);
   let count=0;
   for(let i=1;i<=10;i++){
    await select(i);
    const fit=await page.evaluate(()=>{
     const ids=['maPlay','maStartBack','maEnding','maRewatch'];
     return ids.filter(id=>{const r=$(id).getBoundingClientRect();return r.left<0||r.top<0||r.bottom>innerHeight+1||r.right>innerWidth+1;});
    });
    if(fit.length)issues.push([width,i,'start',fit]);
    if(i===10&&width<=640)await capture('brief-'+width);
    await click('maRewatch');
    for(const part of ['intro','outro']){
     const lines=chapters[i][part];
     if(part==='outro')await click('maEnding');
     for(let n=0;n<lines.length;n++){
      await page.clock.fastForward(12000);
      const info=await page.evaluate(()=>{
       const frame=document.querySelector('.cpDialogue'),portrait=document.querySelector('.maPortrait');
       const inBounds=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1;};
       const overflow=frame.scrollHeight>frame.clientHeight+1||frame.scrollWidth>frame.clientWidth+1;
       const head=portrait?.getBoundingClientRect();
       const top=document.querySelector('.cpVNTop').getBoundingClientRect();
       // The original wide Nagorn portrait extends his cape and tail to
       // both sides of the mobile viewport. The head and shoulders must fit.
       const margin=portrait?.classList.contains('ma-nagorn')?head.width*.235:0;
       return {page:MainCampaign.getStagePage(),text:document.querySelector('#maLine .vnVisible').textContent,
        overflow,buttons:['maAuto','maSkip','maHistory','maLeave','maPrev','maNext'].every(id=>inBounds($(id))),
        covered:!!head&&(head.top+4<top.bottom||head.left+margin< -1||head.right-margin>innerWidth+1),
        next:!$('maNext').disabled,paused:menuMusic.paused};
      });
      assert.equal(info.page,n);
      assert.equal(info.text,lines[n].text);
      assert(info.next&&info.paused);
      if(info.overflow||!info.buttons||info.covered)issues.push([width,i,part,n,info]);
      if((width===390&&part==='intro'&&i===1&&n===1)||width===640&&((part==='intro'&&((i===2&&n===1)||(i===4&&n===1)||(i===8&&n===11)||(i===10&&n===1)))||
        (part==='outro'&&((i===5&&n===0)||(i===10&&[13,30].includes(n)))))){
       await page.evaluate(async()=>{const im=document.querySelector('.maPortrait');if(im)await im.decode();});
       await capture('page-'+i+'-'+part+'-'+n);
      }
      count++;
      if(n===lines.length-1&&part==='outro'&&i!==1&&i!==10){
       await click('maNext');
       assert.equal(await page.evaluate(()=>MainCampaign.getView()),'stage-start');
       assert.equal(await page.locator('.maStartCard h1').textContent(),await page.evaluate(k=>SEONSEOK_BATTLES[k].title,i));
       await click('maStartBack');
      }else await click('maNext');
     }
    }
    if(i===10){
     assert(await page.locator('#maSummary').isVisible());
     await capture('epilogue-'+width);await click('maSummaryStages');
    }
   }
   assert.equal(count,377);
   console.log('CHECKED',width,height,count,'pages, cumulative layout errors',issues.length);
  }
  assert.deepEqual(errors,[]);
  if(issues.length)console.error(JSON.stringify(issues.slice(0,8)));
  assert.equal(issues.length,0);
  console.log('PASS legacy clear and ending, series gates, all 377 pages at four viewports, portraits, controls and chapter transitions');
 }catch(e){if(page)await capture('layout-failure').catch(()=>{});throw e;}
 finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
