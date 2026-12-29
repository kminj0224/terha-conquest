'use strict';
let activeScenario=null;
const SAVE_SLOTS=10;
function saveKey(slot=0,scenario=activeScenario?.id){if(!scenario)return slot===0?'terha-v1':'terha-slot-'+slot;const prefix=scenario==='iron-crown-m01'?'terha-campaign-iron-crown':'terha-campaign-'+scenario;return slot===0?prefix+'-v2':prefix+'-slot-'+slot}
function readSave(slot=0,scenario=activeScenario?.id){
 try{
  const raw=JSON.parse(localStorage.getItem(saveKey(slot,scenario)));
  if(!raw||!Array.isArray(raw.units)||!Array.isArray(raw.cities))return null;
  if(!scenario)return !raw.scenario&&raw.gardaraSchema===2&&raw.cities.length===190?raw:null;
  if(raw.scenario!==scenario)return null;
  const s=window.TerhaScenario.fromStorage(raw);
  return window.TerhaScenario.valid(s)?s:null;
 }catch{return null}
}
function snapshot(){return{appVersion:'1.12.15',artilleryHealthSchema:1,antiTankHealthSchema:1,...(activeScenario?window.TerhaScenario.metadata():{}),danteExpansionSeeded,unitBalance42Schema:UNIT_BALANCE_42_SCHEMA,defenseSchema:2,campaignPatchSchema:1,aiTransportGrantTurn,shorelineSchema:SHORELINE_SCHEMA,cityPlacementSchema:CITY_PLACEMENT_SCHEMA,cityRosterSchema:CITY_ROSTER_SCHEMA,tierBalanceSchema:TIER_BALANCE_SCHEMA,navalSchema:1,missileBases,navalUid,food,foodTurn,industrySchema:INDUSTRY_SCHEMA,oil,strategicResearch,defeatedNotices:[...defeatedNotices],balanceSchema:BALANCE_SCHEMA,ruleSchema:RULE_SCHEMA,diplomacy,unitSchema:UNIT_SCHEMA,savedAt:Date.now(),units,cities,money,tech,turn,player,difficulty,uid,owners:tiles.map(t=>t.owner),cam,activeSlot}}
function save(slot=0){if(!Number.isInteger(slot)||slot<0||slot>SAVE_SLOTS)return false;try{if(slot>0)activeSlot=slot;const s=snapshot();localStorage.setItem(saveKey(slot),JSON.stringify(activeScenario?window.TerhaScenario.forStorage(s):s));if(activeScenario)window.TerhaScenario.onSaved(s);return true}catch(e){toast('저장 공간이 부족하거나 저장할 수 없습니다');return false}}
function load(slot=0){const s=readSave(slot);if(activeScenario)return !!s&&window.TerhaScenario.restore(s,slot);if(!s||!Array.isArray(s.owners)||![W*H,15552,tiles.length].includes(s.owners.length))return false;try{({units,cities,money,tech,turn,player,difficulty,uid,cam}=s);activeSlot=slot||s.activeSlot||0;tiles.forEach((t,i)=>{t.owner=s.owners[i]??-1;t.city=-1});cities.forEach(q=>tiles[q.tile].city=q.id);migrateArmy(s);selected=null;panelOpen=false;airTarget=null;aimMotions.clear();fireMotions.clear();fx=[];moving=[];reach.clear();started=true;busy=false;menuMode=false;refreshSelection();$('modal').style.display='none';updateHUD();if(slot>0)save();toast(slot>0?'슬롯 '+slot+' 작전을 불러왔습니다':'자동 저장된 작전을 불러왔습니다');return true}catch(e){return false}}
function migrateLegacySaves(){try{if(localStorage.getItem('terha-slots-migrated'))return;const s=readSave();if(s&&!readSave(1)){s.savedAt=s.savedAt||Date.now();localStorage.setItem(saveKey(1),JSON.stringify(s))}localStorage.setItem('terha-slots-migrated','1')}catch(e){}}
function showSaveSlots(){if(busy)return;const canSave=started;menuMode=true;$('modal').style.display='flex';$('modal').innerHTML='<div class="box"><div class="eyebrow">CAMPAIGN ARCHIVE / 10 SLOTS</div><h1>작전 저장 슬롯</h1><p>수동 슬롯 10개와 별도의 자동 저장. 슬롯 저장 버튼을 누르면 해당 슬롯에 현재 작전을 기록합니다.</p><div id="slotList"></div><button id="slotBack" class="gold">'+(canSave?'지휘소로':'국가 선택으로')+'</button></div>';for(let n=1;n<=SAVE_SLOTS;n++){const s=readSave(n),row=document.createElement('div');row.className='saveSlot';row.innerHTML='<div><b>슬롯 '+n+(n===activeSlot?' · 현재 작전':'')+'</b><p>'+(s?factions[s.player].name+' · '+s.turn+'턴 · 도시 '+s.cities.filter(q=>q.f===s.player).length+'<br>'+new Date(s.savedAt||Date.now()).toLocaleString('ko-KR'):'비어 있음')+'</p></div><div class="slotButtons">'+(canSave?'<button id="slotSave'+n+'">저장</button>':'')+'<button id="slotLoad'+n+'" '+(!s?'disabled':'')+'>불러오기</button></div>';$('slotList').appendChild(row);if(canSave)$('slotSave'+n).onclick=()=>{if(save(n)){save();showSaveSlots();toast('슬롯 '+n+' 저장 완료')}};$('slotLoad'+n).onclick=async()=>{if(!await load(n))toast('해당 슬롯을 불러올 수 없습니다')}}$('slotBack').onclick=()=>canSave?showMenu():showStart()}



















