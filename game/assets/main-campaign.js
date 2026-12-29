'use strict';
const MainCampaign = (() => {
 let stagePage = 0, autoTimer = null, typewriter = null;
 let stage=SEONSEOK_BATTLES[0],record=null;
 let page = 0, frame = 0, root = null, view = 'closed', ready = false, resetClock = null;
 // One streaming player preserves playback position across pages in each music range.
 const music = createGameMusic();
 music.loop = true; music.preload = 'auto';
 let musicSource = '';
 function syncAudio() {
  const number = page+1;
  const source = view !== 'intro' ? '' : number >= 2 && number <= 34 ? 'main-campaign-ruins.mp3' : number >= 38 ? 'main-campaign-tomb.mp3' : '';
  if (source !== musicSource) {
   music.pause();
   try { music.currentTime = 0; } catch {}
   musicSource = source;
   if (source) music.src = source;
  }
  music.volume = appSettings.music;
  if (source && !document.hidden && appSettings.music > 0) {
   if (music.paused) music.play()?.catch(()=>{});
  } else if (!music.paused) music.pause();
 }
 const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function stop() { typewriter?.cancel(); typewriter=null; if (autoTimer) clearTimeout(autoTimer); autoTimer = null; if (frame) cancelAnimationFrame(frame); frame = 0; resetClock = null; ready = false; }
 function leave() { stop(); root = null; view = 'closed'; syncAudio(); }
 function open() {
  if (busy) return;
  if (closeCampaignPicker) closeCampaignPicker();
  page = 0;
  setAppScreen('mainIntro');
  view = 'intro';
  render();
 }
 function render() {
  stop();
  syncAudio();
  const line = MAIN_CAMPAIGN_INTRO[page];
  $('modal').innerHTML = '<section id="mainIntro" class="mcIntro mc-'+line.layout+'" tabindex="-1" aria-label="메인 캠페인 서막">'+
   (line.image?'<img class="mcImage" src="'+line.image+'" alt="">':'')+
   '<button id="mcSkip" class="mcSkip" aria-label="서막 건너뛰기">Skip</button>'+
   '<div class="mcTextArea"><div class="mcText" aria-label="'+esc(line.text)+'"><span class="mcMeasure" aria-hidden="true">'+esc(line.text)+'</span><span id="mcVisible" aria-hidden="true"></span></div></div>'+
   (line.layout==='banner'?'<button id="mcNext" class="mcNext" aria-label="다음 페이지" hidden disabled>&gt;</button>':'')+'</section>';
  root = $('mainIntro');
  if ($('mcNext')) $('mcNext').onclick = next;
  $('mcSkip').onclick = selection;
  const visible = $('mcVisible');
  let elapsed = 0, last = performance.now();
  resetClock = () => { last = performance.now(); };
  let update;
  if (line.layout === 'center') {
   visible.textContent = line.text;
   visible.style.opacity = '0';
   // Illustrated center pages retain their two-second opening delay.
   const pace = page === 0 ? 2 : 1;
   const delay = (line.image ? 2000 : 1000)*pace, fade = 850*pace, hold = 3000*pace;
   const ease = t => { t = Math.max(0, Math.min(1, t)); return t*t*(3-2*t); };
   update = time => {
    if (time >= delay+fade+hold+fade) { advance(); return false; }
    const opacity = time < delay ? 0 : time < delay+fade ? ease((time-delay)/fade) : time < delay+fade+hold ? 1 : 1-ease((time-delay-fade-hold)/fade);
    visible.style.opacity = String(opacity);
    return true;
   };
  } else {
   // Reserve the full paragraph's layout so typing never shifts the banner.
   const characters = Array.from(line.text);
   update = time => {
    const count = Math.min(characters.length, Math.floor(time/42));
    visible.textContent = characters.slice(0, count).join('');
    if (count < characters.length) return true;
    ready = true;
    $('mcNext').hidden = false;
    $('mcNext').disabled = false;
    return false;
   };
  }
  const animate = now => {
   frame = 0;
   if (view !== 'intro' || !visible.isConnected) return;
   if (!document.hidden) elapsed += Math.max(0, now-last);
   last = now;
   if (update(elapsed) && visible.isConnected) frame = requestAnimationFrame(animate);
  };
  frame = requestAnimationFrame(animate);
  root.focus?.({preventScroll:true});
 }
 function advance() { if (view !== 'intro') return; if (page+1 === MAIN_CAMPAIGN_INTRO.length) selection(); else { page++; render(); } }
 function next() { if (view === 'intro' && MAIN_CAMPAIGN_INTRO[page].layout === 'banner' && ready) advance(); }
 function selection() {
  stop(); root = null; view = 'selection'; setAppScreen('mainCampaign');
  $('modal').innerHTML = '<section class="mcSelection" id="mainCampaignSelection"><header><button id="mcBack" aria-label="뒤로">‹</button><h1>'+tr('메인 캠페인 선택','MAIN CAMPAIGN')+'</h1><button id="mcReplay">'+tr('서막 다시 보기','REPLAY INTRO')+'</button></header><div class="mcCampaignGrid"><button id="mcWar" class="mcCampaignCard"><img src="main-campaign-scene-7.png" alt=""><span><small>MAIN CAMPAIGN</small><strong>2차 선석전쟁</strong></span></button></div></section>';
  $('mcBack').onclick = close;
  $('mcReplay').onclick = open;
  $('mcWar').onclick = stages;
 }
 const lockIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></svg>';
 const poster=d=>d.poster||SEONSEOK_STORY.covers[d.number]||d.map.image;
 const finalStage=()=>stage.number===SEONSEOK_BATTLES.length;
 const faction=d=>d.player===3?'아이리아 제17군단':'스테토피아 원정군';
 function stageCard(d,r,cleared){
  const locked=d.number>cleared+1,done=d.number<=cleared,current=d.number===cleared+1;
  const status=locked?tr('잠김','LOCKED'):r.ongoing?tr('이어하기','RESUME'):done?tr('클리어','CLEARED'):tr('진행 가능','AVAILABLE');
  const best=done?`${r.bestTurns}턴 · 별 ${r.stars}개`:'';
  return `<button class="mcStageCard" aria-disabled="${locked}" ${current?'aria-current="step"':''}
    aria-label="${d.code} ${esc(d.title)} · ${status} ${best}" data-chapter="${d.number}">
    <img src="${poster(d)}" alt=""><span class="mcStageShade"></span><span class="mcStageNumber">${d.code}</span>
    <span class="mcStageCaption"><small>${faction(d)}</small><strong>${esc(d.title)}</strong>
     <span class="mcStageStatus">${status}${done?CampaignRules.row(r.stars,3):''}</span>
    </span>${locked?'<span class="mcStageLock">'+lockIcon+'</span>':''}</button>`;
 }
 function stages(){
  setAppScreen('mainCampaign');
  stop();root=null;view='stages';syncAudio();
  const {entries,count,finished}=SeonseokRecords.campaign();
  $('modal').innerHTML=`<main class="mcStages" id="mainCampaignStages" tabindex="-1" aria-labelledby="mcStagesTitle">
   <header class="mcStageHeader"><button id="mcStagesBack">‹ ${tr('캠페인 목록','CAMPAIGNS')}</button>
    <div class="mcStageHeading"><small>MAIN CAMPAIGN / 01</small><h1 id="mcStagesTitle">${tr('2차 선석전쟁','SECOND SEONSEOK WAR')}</h1>
     <p>${tr('스테이지 선택','SELECT STAGE')} <span>01 — 10</span></p></div>
    <div class="mcStageProgress">${tr('전역 진행도','CAMPAIGN PROGRESS')} <b>${count} <span>/ ${entries.length}</span></b>
     <i style="--progress:${100*count/entries.length}%"></i></div></header>
   <div class="mcStageBody"><div class="mcStageList">
    ${SEONSEOK_BATTLES.map((d,i)=>stageCard(d,entries[i],count)).join('')}
   </div></div>
   <footer class="mcStageFooter">${finished?
    CampaignRules.check+'<span>전 전역 클리어</span><button id="mcSummary">종전 기록 보기</button>':
    lockIcon+'<span>'+tr('다음 전역은 순서대로 개방됩니다.','Further stages unlock in order.')+'</span>'}
    <p id="mcStageNotice" role="status" hidden></p></footer></main>`;
  $('mcStagesBack').onclick=selection;
  if(finished)$('mcSummary').onclick=summary;
  document.querySelectorAll('.mcStageCard').forEach((button,i)=>button.onclick=()=>openStage(i));
  $('mainCampaignStages').focus({preventScroll:true});
  document.querySelector?.('.mcStageCard[aria-current]')?.scrollIntoView({block:'nearest'});
 }
 function openStage(index){
  const {count,entries}=SeonseokRecords.campaign();
  if(index>count||!entries[index]){
   const notice=$('mcStageNotice');
   if(!notice)return stages();
   notice.hidden=false;
   notice.textContent=SEONSEOK_BATTLES[count].code+' '+SEONSEOK_BATTLES[count].title+' 전역을 먼저 완료하십시오.';
   return;
  }
  stage=SEONSEOK_BATTLES[index];
  if(entries[index].cleared||SeonseokRecords.battle(stage))stageStart();
  else beginIntro();
 }
 function mountStage(content){
  stop();syncAudio();
  $('modal').innerHTML='<div id="campaignRoot" class="mcAiria">'+content+'</div>';
  root=$('campaignRoot');
 }
 const stageDialogue=()=>view==='stage-intro'||view==='stage-outro';
 const stageLines=()=>SEONSEOK_STORY.chapters[stage.number][view==='stage-outro'?'outro':'intro'];
 const lineText=line=>line.variants&&Object.hasOwn(line.variants,record?.outcome)?line.variants[record.outcome]:line.text;
 function beginIntro(){
  stagePage=0;view='stage-intro';stageVN();
 }
 function showEnding(page=0){
  setAppScreen('mainCampaign');
  view='stage-outro';
  goToStagePage(page);
 }
 function finishStageVN(continueWar=false){
  if(view!=='stage-outro')return stageStart();
  record.endingPage=0;record.endingSeen=true;
  SeonseokRecords.write(stage,record);
  if(finalStage())return summary();
  if(continueWar&&stage.number>1)return openStage(stage.number);
  stages();
 }
 function stageVN(){
  const ending=view==='stage-outro',lines=stageLines();
  const line=lines[stagePage],person=SEONSEOK_STORY.characters[line.speaker],text=lineText(line);
  const nextLabel=stagePage<lines.length-1?'다음':!ending?'미션 시작':finalStage()?'종전 기록':stage.number===1?'전역 선택':'다음 전역';
  mountStage(`<section class="cpVN maField ma-scene-${line.speaker}" aria-label="${esc(line.location)}" style="background-image:url('${line.background}')">
   ${person.image?`<img class="maPortrait ma-${line.speaker}" src="${person.image}" alt="${person.name}">`:''}
   <div class="cpVNTop"><span class="cpEyebrow">${esc(line.location)}</span><div class="cpVNTools">
    <button id="maHistory">기록</button><button id="maAuto">자동</button><button id="maSkip">건너뛰기</button><button id="maLeave">나가기</button>
   </div></div>
   <div class="cpDialogue"><div class="cpSpeaker">${person.name}</div>
    <p class="cpLine" id="maLine"></p><div class="cpVNFooter"><span id="maPage">${stagePage+1} / ${lines.length}</span>
    <div><button id="maPrev" ${stagePage===0?'disabled':''}>이전</button><button id="maNext" class="gold">${nextLabel}</button></div>
   </div></div></section>`);
  typewriter=DialogueTypewriter.start($('maLine'),$('maNext'),text);
  $('maPrev').onclick=()=>{if(stagePage>0)goToStagePage(stagePage-1);};
  $('maNext').onclick=stageNext;
  $('maLeave').onclick=stages;
  $('maSkip').onclick=()=>finishStageVN();
  $('maHistory').onclick=stageHistory;
  $('maAuto').onclick=()=>{if(autoTimer)cancelAuto();else startAuto();};
 }
 function goToStagePage(n){
  stagePage=n;
  if(view==='stage-outro'){
   record.endingPage=n;record.endingSeen=false;
   SeonseokRecords.write(stage,record);
  }
  stageVN();
 }
 function cancelAuto(){
  if(autoTimer)clearTimeout(autoTimer);
  autoTimer=null;
  if($('maAuto'))$('maAuto').textContent='자동';
 }
 function startAuto(){
  if(!stageDialogue()||document.hidden)return;
  $('maAuto').textContent='자동 중';
  const current=view;
  autoTimer=setTimeout(()=>{
   autoTimer=null;
   if(document.hidden||view!==current)return;
   stageNext();
   if(view===current)startAuto();
  },Math.max(3500,lineText(stageLines()[stagePage]).length*85));
 }
 function stageNext(){
  if(!stageDialogue()||!typewriter?.ready)return;
  if(stagePage<stageLines().length-1)goToStagePage(stagePage+1);
  else finishStageVN(true);
 }
 function stageHistory(){
  cancelAuto();
  if($('maHistorySheet'))return;
  const sheet=document.createElement('section');sheet.id='maHistorySheet';sheet.className='cpSheet';
  sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-label','대화 기록');
  sheet.innerHTML='<h2>대화 기록</h2>'+stageLines().slice(0,stagePage+1).map(l=>'<div class="cpHistoryItem"><b>'+SEONSEOK_STORY.characters[l.speaker].name+'</b><div>'+esc(lineText(l))+'</div></div>').join('')+'<button id="maHistoryClose">닫기</button>';
  const scene=root.firstElementChild;scene.inert=true;root.appendChild(sheet);
  $('maHistoryClose').onclick=()=>{sheet.remove();scene.inert=false;$('maHistory').focus();};$('maHistoryClose').focus();
 }

 function stageStart(){
  view='stage-start';
  const saved=SeonseokRecords.battle(stage),ongoing=saved&&!saved.missionProgress.result;
  record=SeonseokRecords.read(stage,saved);
  const progress=ongoing?(saved.missionProgress.deploying?'배치 확인 대기':saved.turn+'턴 진행 중'):'';
  const best=record.cleared?'최고 기록 '+record.bestTurns+'턴 '+CampaignRules.row(SeonseokRecords.medals(stage,record),3):'';
  const endingLabel=record.endingSeen?'다시 보기':record.endingPage?'이어 보기':'보기';
  mountStage(`<section class="maStart" style="--ma-art:url('${poster(stage)}')">
   <button id="maStartBack" class="maBack">‹ 전역 선택</button><article class="maStartCard">
   <small>OPERATION ${stage.code}</small><h1>${esc(stage.title)}</h1>
   <div class="maStartRule">${faction(stage)}</div>
   <p>${esc(stage.briefing)}</p><p class="maCaution">${esc(stage.caution)}</p>
   ${progress||best?`<div class="maRecord">${progress}${progress&&best?' · ':''}${best}</div>`:''}
   <div class="maStartActions">
    ${ongoing?'<button id="maResume" class="gold">이어하기</button>':''}
    <button id="maPlay" class="${ongoing?'':'gold'}">${saved||record.cleared?'새 전투':'플레이'}</button>
    ${record.cleared?`<button id="maEnding">${finalStage()?'엔딩':'전투 후 이야기'} ${endingLabel}</button>`:''}
    ${saved||record.cleared?'<button id="maRewatch">도입 다시 보기</button>':''}
   </div></article></section>`);
  $('maStartBack').onclick=stages;
  $('maPlay').onclick=async()=>{
   if(ongoing&&!await askApp('진행 중인 전투를 처음부터 다시 시작하시겠습니까?'))return;
   // Preserve a completed battle recovered from its autosave after interruption.
   if(saved?.missionProgress.result==='won')SeonseokRecords.write(stage,record);
   stagePlay();
  };
  if(ongoing)$('maResume').onclick=()=>stagePlay(saved);
  if(record.cleared)$('maEnding').onclick=()=>showEnding(record.endingSeen?0:record.endingPage);
  if($('maRewatch'))$('maRewatch').onclick=beginIntro;
 }
 async function stagePlay(saved=null){
  if(busy||campaignLoading)return false;
  stop();
  const loaded=await runCampaignLoading(()=>{
   $('modal').innerHTML='';
   return CampaignBattle.start(saved,1,{id:stage.id,deploying:stage.number>1});
  });
  if(loaded!==false){
   if(loaded.missionProgress.deploying)showDeployment();
   return true;
  }
  if(activeScenario?.id===stage.id)CampaignBattle.leave();
  setAppScreen('mainCampaign');stageStart();
  return false;
 }
 function awardCard(title,content){
  return `<section class="cpAwardStage"><article class="cpAwardCard" role="dialog" aria-modal="true" aria-labelledby="maAward">
   <div class="cpAwardKicker">OPERATION ${stage.code}</div><h1 id="maAward">${esc(title)}</h1>${content}</article></section>`;
 }
 const checkButton=(id,label)=>`<button id="${id}" class="cpAwardConfirm" aria-label="${label}" title="${label}">${CampaignRules.check}</button>`;
 function showDeployment(){
  // Loading has already prepared the real map. The check button only clears
  // the deployment flag and never rebuilds a unit or rerolls a save.
  view='deployment';
  $('modal').classList.add('campaignModal','campaignDeployment');
  $('modal').style.display='flex';
  const tiers=stage.starTurns;
  const rating=tiers?`<div class="cpRatingGrid">${tiers.map((max,i)=>`<div class="cpRatingTier">${CampaignRules.row(i+1)}<strong>${max}<small>턴 이내</small></strong></div>`).join('')}</div><div class="cpAwardLimit">제한 ${tiers[0]}턴</div>`:
   `<div class="cpResultStars">${CampaignRules.row(3)}</div><div class="cpAwardLimit">두 거점 동시 방어 · ${stage.holdRequired}턴</div>`;
  mountStage(awardCard(stage.title,`<div class="cpAwardDivider"><span>작전 평가</span></div>${rating}${checkButton('maDeploy','작전 시작')}`));
  $('maDeploy').onclick=()=>{
   if(!CampaignBattle.confirmDeployment())return;
   dismissDeployment();
   setAppScreen('game');
   CampaignPresentation.alignGoalsButton();
  };
  $('maDeploy').focus({preventScroll:true});
 }
 function dismissDeployment(){
  $('modal').classList.remove('campaignModal','campaignDeployment');
  $('modal').innerHTML='';leave();
 }
 function onResult(win,saved){
  stage=SEONSEOK_BATTLES.find(d=>d.id===saved.scenario);
  if(win)record=SeonseokRecords.award(stage,saved);
  CampaignBattle.leave();
  if(win&&stage.number===1){showEnding();return;}
  setAppScreen('mainCampaign');
  view=win?'stage-won':'stage-lost';
  const turns=SeonseokRecords.turns(stage,saved);
  const rating=CampaignRules.row(CampaignRules.stars(turns,win,stage),3);
  const message=win?stage.title:SeonseokGoals.failure(stage,saved);
  const result=win?'작전 성공':stage.number===1?'황금항 방어 실패':'작전 실패';
  const actions=win?checkButton('maContinue','전투 후 이야기'):
   '<div class="cpAwardActions"><button id="maRetry" class="gold">다시하기</button><button id="maResultBack">전역 선택</button></div>';
  mountStage(`<div class="cpAwardBackdrop" style="background-image:url('${stage.map.image}')"></div>`+
   awardCard(result,`<div class="cpAwardMission">${esc(message)}</div><div class="cpResultStars">${rating}</div>
    <div class="cpResultTurn"><strong>${turns}</strong><span>턴</span></div>${actions}`));
  if(win)$('maContinue').onclick=()=>showEnding();
  else{
   $('maRetry').onclick=()=>stagePlay();
   $('maResultBack').onclick=stages;
  }
 }
 function summary(){
  const {entries,finished}=SeonseokRecords.campaign();
  if(!finished)return stages();
  view='stage-summary';
  const stars=entries.reduce((total,r)=>total+r.stars,0);
  mountStage(`<section id="maSummary" class="maStart maSummary" style="--ma-art:url('seonseok-harbor.webp')">
   <article class="maStartCard"><small>MAIN CAMPAIGN / 01</small><h1>2차 선석전쟁 종결</h1>
    <div class="maStartRule">황금항 강화조약</div>
    <p>아이리아 제17군단 · 스테토피아 원정군</p>
    <div class="maTotals"><span>전역 <strong>${entries.length} / ${entries.length}</strong></span><span>획득한 별 <strong>${stars} / ${entries.length*3}</strong></span></div>
    <div class="maStartActions"><button class="gold" id="maCampaigns">캠페인 목록</button>
     <button id="maSummaryStages">전역 선택</button><button id="maReplayFinal">엔딩 다시 보기</button></div>
   </article></section>`);
  $('maCampaigns').onclick=selection;
  $('maSummaryStages').onclick=stages;
  $('maReplayFinal').onclick=()=>{
   stage=SEONSEOK_BATTLES.at(-1);record=SeonseokRecords.read(stage);showEnding();
  };
 }
 async function restart(){
  if(busy||campaignLoading||!await askApp('현재 임무를 처음부터 다시 시작하시겠습니까?'))return false;
  if(!CampaignBattle.definition()?.main)return false;
  stage=CampaignBattle.definition();
  return stagePlay();
 }
 function close() { leave(); showBattlefield(); }
 const oldScreen = setAppScreen;
 setAppScreen = function(name) {
  if (!['mainIntro','mainCampaign'].includes(name)) leave();
  return oldScreen(name);
 };
 const oldBack = window.terhaBack;
 window.terhaBack = function() {
  if (appConfirm||campaignLoading) return oldBack();
  if(view==='deployment'){
   if(CampaignBattle.leave()){dismissDeployment();stages();}
   return;
  }
  if (view.startsWith('stage-')) { if($('maHistoryClose'))$('maHistoryClose').click();else stages();return; }
  if (view === 'intro') return;
  if (view === 'stages') { selection(); return; }
  if (view === 'selection') { close(); return; }
  return oldBack();
 };
 document.addEventListener('keydown', e => {
  // The shared shell already routes Back/Escape through terhaBack.
  if(e.defaultPrevented&&['Escape','BrowserBack'].includes(e.key))return;
  if(view.startsWith('stage-')){
   if(e.key==='Escape'){e.preventDefault();window.terhaBack();return;}
   if(stageDialogue()&&!$('maHistorySheet')&&!['BUTTON','INPUT','SELECT'].includes(e.target?.tagName)){
    if(['Enter',' ','ArrowRight'].includes(e.key)){e.preventDefault();stageNext();}
    else if(e.key==='ArrowLeft'&&stagePage>0){e.preventDefault();goToStagePage(stagePage-1);}
   }
   return;
  }
  if (view === 'stages' && e.key === 'Escape') { e.preventDefault(); selection(); return; }
  if (view !== 'intro') return;
  if (['ArrowLeft','ArrowRight','Enter',' '].includes(e.key) && e.target !== $('mcSkip')) { e.preventDefault(); if (e.key !== 'ArrowLeft') next(); }
 });
 document.addEventListener('visibilitychange', () => { resetClock?.(); if(document.hidden)cancelAuto(); });
 return Object.freeze({open, close, getView:()=>view, getPage:()=>page, getStagePage:()=>stagePage, onResult, restart, syncAudio});
})();
window.TerhaMainCampaign = MainCampaign;
