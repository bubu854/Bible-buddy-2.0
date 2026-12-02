(function(){
"use strict";
const $=s=>document.querySelector(s);
const api="https://bible.helloao.org/api";
const readKey="bb_read_chapters";
let selectedVerse=null,busy=false;
const translations=()=>{
 const fo=String($("#languageSelect")?.value||"").toLowerCase();
 return fo.includes("føroys")||fo.includes("faroese");
};
const copy={
 en:{title:"Study this chapter",intro:"Simple help to understand what you are reading.",mark:"Mark chapter as read",done:"✓ Chapter read — tap to undo",saved:"Your reading progress is saved on this device.",summary:"Chapter summary",explain:"Explain selected verse",related:"Related chapters & books",word:"A difficult word?",placeholder:"Type a word from this chapter",go:"Explain",choose:"Select a verse, then tap “Explain selected verse”.",needVerse:"Tap a verse in the chapter first, then try again.",needChapter:"Choose a Bible chapter first.",needWord:"Type a word you want explained.",working:"Buddy is preparing an explanation…",error:"Buddy could not connect just now. Please try again in a moment.",empty:"No chapter text is visible yet. Wait for the chapter to load.",summaryPrompt:"Give a short, clear summary of this Bible chapter in 3–5 bullet points. Explain the main events and message without inventing details.",explainPrompt:"Explain this Bible verse in simple language. Give its context and main meaning. Do not invent quotations.",relatedPrompt:"Suggest 3–5 related Bible chapters or books that connect to this chapter. Give exact references and one short reason for each. Do not invent references.",wordPrompt:"Explain this word as it is used in this Bible chapter. Give a simple definition and a short example."},
 fo:{title:"Granska henda kapittulin",intro:"Einføld hjálp til at skilja tað, tú lesur.",mark:"Merk kapittul sum lisnan",done:"✓ Kapittul lisin — trýst fyri at taka merkið burtur",saved:"Lesiframgongdin verður goymd á hesi eindini.",summary:"Samandráttur av kapitlinum",explain:"Greið frá valda ørindinum",related:"Kapittlar og bøkur, ið hanga saman",word:"Eitt torført orð?",placeholder:"Skriva eitt orð úr kapitlinum",go:"Greið frá",choose:"Vel eitt ørindi og trýst síðani á “Greið frá valda ørindinum”.",needVerse:"Trýst fyrst á eitt ørindi í kapitlinum.",needChapter:"Vel fyrst ein bíbliukapittul.",needWord:"Skriva orðið, tú vilt hava greitt frá.",working:"Buddy fyrireikar eina frágreiðing…",error:"Buddy fekk ikki samband beint nú. Royn aftur um eina løtu.",empty:"Eingin kapittulstekstur sæst enn. Bíð til kapittulin er liðugt at lesa.",summaryPrompt:"Ger ein stuttan og greiðan samandrátt av hesum bíbliukapitlinum í 3–5 punktum. Greið frá høvuðshendingunum og boðskapinum uttan at finna uppá upplýsingar.",explainPrompt:"Greið frá hesum bíbliuørindinum við einfaldum føroyskum. Greið frá samanhanginum og høvuðsmerkingini. Finn ikki uppá bíbliutilvitnanir.",relatedPrompt:"Skjóta upp 3–5 bíbliukapittlar ella bøkur, sum hava samband við hetta evnið. Gev neyvar tilvísingar og eina stutta grundgeving fyri hvørja. Finn ikki uppá tilvísingar.",wordPrompt:"Greið frá hesum orðinum, soleiðis sum tað verður brúkt í hesum bíbliukapitlinum. Gev eina einfalda frágreiðing og eitt stutt dømi."}
};
function t(){return copy[translations()?"fo":"en"]}
function getRead(){try{const a=JSON.parse(localStorage.getItem(readKey)||"[]");return Array.isArray(a)?a:[]}catch(e){return []}}
function setRead(a){localStorage.setItem(readKey,JSON.stringify(a))}
function current(){
 const lang=$("#bibleLanguageSelect")?.value||"";
 const book=$("#bookSelect")?.value||"";
 const chapter=$("#chapterSelect")?.value||"";
 const title=$("#readingArea h2")?.textContent?.split(" · ")[0]||"";
 return {lang,book,chapter,title,ref:title||((book||"")+" "+chapter)};
}
function key(){const c=current();return [c.lang,c.book,c.chapter].join("|")}
function updateReadButton(){
 const button=$("#markChapterRead"),status=$("#chapterReadStatus");
 if(!button||!status)return;
 const c=current(),done=getRead().includes(key()),ready=!!(c.lang&&c.book&&c.chapter&&$("#readingArea .bible-verse"));
 button.disabled=!ready;
 button.textContent=done?t().done:t().mark;
 status.textContent=ready?t().saved:t().needChapter;
}
function renderLabels(){
 const x=t();
 const map={studyToolsTitle:x.title,studyToolsIntro:x.intro,markChapterRead:x.mark,chapterReadStatus:x.saved,difficultWordLabel:x.word,explainDifficultWord:x.go};
 Object.keys(map).forEach(id=>{const el=$("#"+id);if(el)el.textContent=map[id]});
 const input=$("#difficultWordInput");if(input)input.placeholder=x.placeholder;
 document.querySelectorAll("[data-study-action]").forEach(b=>{b.textContent=x[b.dataset.studyAction]});
 const result=$("#studyToolsResult");if(result&&!busy&&!selectedVerse)result.textContent=x.choose;
 updateReadButton();
}
function chapterText(){return [...document.querySelectorAll("#readingArea .bible-verse")].map(p=>p.textContent.trim()).join("\n")}
function selectedContext(){
 const c=current(),p=selectedVerse;
 return {reference:c.ref,verse:p?.textContent?.trim()||"",chapterText:chapterText(),translation:c.lang};
}
async function ask(prompt,context,maxTokens){
 const x=t(),result=$("#studyToolsResult");
 if(busy)return;
 const c=current(),text=chapterText();
 if(!text){result.textContent=x.empty;return}
 busy=true;result.textContent=x.working;
 document.querySelectorAll("[data-study-action],#explainDifficultWord").forEach(b=>b.disabled=true);
 try{
  const helper=window.fetchBuddyCompletion;
  if(typeof helper!=="function")throw new Error("Study helper unavailable");
  const languageInstruction=translations()?"Answer in clear, natural Faroese (Føroyskt).":"Answer in clear, simple English.";
  const data=await helper({model:"Meta-Llama-3_3-70B-Instruct",messages:[
   {role:"system",content:"You are Buddy, a kind and careful Bible study helper. "+languageInstruction+" Be concise, explain the Bible in context, respect different Christian interpretations, and never invent Bible references or direct quotations. Keep the answer suitable for all ages."},
   {role:"user",content:"Bible passage: "+c.ref+"\nTranslation ID: "+c.lang+"\n"+prompt+"\n\n"+context+"\n\nChapter text:\n"+text.slice(0,14000)}
  ],max_tokens:maxTokens,temperature:0.25,stream:false});
  let answer=data?.choices?.[0]?.message?.content;
  if(Array.isArray(answer))answer=answer.map(p=>p?.text||"").join("");
  if(typeof answer!=="string"||!answer.trim())throw new Error("Empty answer");
  result.textContent=answer.trim();
 }catch(e){console.error("Bible study helper:",e);result.textContent=x.error}
 finally{busy=false;document.querySelectorAll("[data-study-action],#explainDifficultWord").forEach(b=>b.disabled=false)}
}
function runAction(action){
 const x=t(),ctx=selectedContext();
 if(action==="summary")return ask(x.summaryPrompt,"Summarise "+ctx.reference+".",420);
 if(action==="explain"){
  if(!ctx.verse){$("#studyToolsResult").textContent=x.needVerse;return}
  return ask(x.explainPrompt,"Selected verse: "+ctx.verse,300);
 }
 if(action==="related")return ask(x.relatedPrompt,"Find passages connected to "+ctx.reference+".",360);
}
function init(){
 const panel=$("#bibleStudyTools"),reader=$("#readingArea");
 if(!panel||!reader)return;
 renderLabels();
 reader.addEventListener("click",e=>{
  const verse=e.target.closest(".bible-verse");
  if(!verse)return;
  reader.querySelectorAll(".bible-verse.study-selected").forEach(p=>p.classList.remove("study-selected"));
  verse.classList.add("study-selected");
  selectedVerse=verse;
  const result=$("#studyToolsResult");if(result&&!busy)result.textContent=t().choose;
 });
 document.addEventListener("click",e=>{
  const b=e.target.closest("[data-study-action]");
  if(b){e.preventDefault();runAction(b.dataset.studyAction)}
 });
 $("#explainDifficultWord")?.addEventListener("click",()=>{
  const word=$("#difficultWordInput")?.value.trim();
  if(!word){$("#studyToolsResult").textContent=t().needWord;return}
  ask(t().wordPrompt,'Word to explain: "'+word+'". Explain it in the context of '+current().ref+".",220);
 });
 $("#difficultWordInput")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("#explainDifficultWord").click()}});
 $("#markChapterRead")?.addEventListener("click",()=>{
  const c=current();if(!c.lang||!c.book||!c.chapter||!reader.querySelector(".bible-verse"))return;
  const a=getRead(),k=key(),i=a.indexOf(k);
  if(i>=0)a.splice(i,1);else a.push(k);
  setRead(a);updateReadButton();
 });
 ["#bibleLanguageSelect","#bookSelect","#chapterSelect"].forEach(sel=>$(sel)?.addEventListener("change",()=>{
  selectedVerse=null;
  setTimeout(updateReadButton,250);
  setTimeout(updateReadButton,900);
 }));
 $("#languageSelect")?.addEventListener("change",renderLabels);
 const observer=new MutationObserver(()=>{selectedVerse=null;updateReadButton()});
 observer.observe(reader,{childList:true,subtree:true});
 updateReadButton();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();