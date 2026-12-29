'use strict';
// A cleared chapter survives a failed replay. Keep this record small and
// separate from both the battle autosave and the Iron Crown ratings table.
const SeonseokRecords = (() => {
 const key=d=>'terha-'+d.id;
 // Score a completed defense and an expired deadline by the last playable turn.
 const turns=(d,s)=>Math.min(s.turn,d.defenseSites?d.holdRequired:CampaignRules.rules(d)[0]);
 const medals=(d,r)=>r.cleared?CampaignRules.stars(r.bestTurns,true,d):0;
 const battle=d=>readSave(0,d.id);
 function read(d,s=battle(d)){
  const r=readAppJSON(key(d),{});
  const win=s?.missionProgress.result==='won';
  const cleared=r.cleared===true||win;
  const fixed=d.defenseSites&&!d.starTurns;
  // v1.12.14 cleared records have no turn count. Stage 01 always took eight.
  const old=Number.isInteger(r.bestTurns)&&r.bestTurns>0&&r.bestTurns<=CampaignRules.rules(d)[0]?r.bestTurns:null;
  const bestTurns=cleared?(fixed?d.holdRequired:win?Math.min(old||Infinity,turns(d,s)):old):null;
  const endingPage=Number.isInteger(r.endingPage)&&SEONSEOK_STORY.chapters[d.number].outro[r.endingPage]?r.endingPage:0;
  const outcome=win?SEONSEOK_STORY.outcome(d,s):typeof r.outcome==='string'?r.outcome:'';
  return {cleared:cleared&&bestTurns!==null,bestTurns,endingPage,endingSeen:r.endingSeen===true,outcome};
 }
 function write(d,record){
  try{localStorage.setItem(key(d),JSON.stringify(record));}
  catch{toast('클리어 기록을 저장하지 못했습니다.');}
 }
 function award(d,s){
  const record={...read(d,s),endingPage:0,endingSeen:false};
  write(d,record);
  return record;
 }
 function campaign(){
  const entries=SEONSEOK_BATTLES.map(d=>{
   const s=battle(d),r=read(d,s);
   return {...r,stars:medals(d,r),ongoing:!!s&&!s.missionProgress.result};
  });
  // A stray record for a later mission must never open a gap in the story.
  const first=entries.findIndex(r=>!r.cleared);
  const count=first<0?entries.length:first;
  return {entries,count,finished:count===entries.length};
 }
 return Object.freeze({battle,read,write,turns,medals,award,campaign});
})();
