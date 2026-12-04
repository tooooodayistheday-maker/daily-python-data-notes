/* Public-site interaction events. No code contents, search text or personal identifiers. */
(()=>{
 const GA4_ID='G-WJ7L68TGLN';
 const article=document.querySelector('main.article');
 const pageLesson=location.pathname.match(/\/entries\/(\d{4}-\d{2}-\d{2})\.html$/)?.[1]||'';
 const title=article?.querySelector('h1')?.textContent.trim()||'';
 const trackName=article?.querySelector('.article-meta span:last-child')?.textContent.trim()||'';
 const debug=new URLSearchParams(location.search).get('analytics_debug')==='1';
 const production=location.hostname==='tooooodayistheday-maker.github.io'&&location.pathname.startsWith('/daily-python-data-notes/');
 const allowed=new Set(['lesson_open','lesson_select','code_copy','practice_download','lesson_search','lesson_read_progress','example_output_open','resource_open']);
 const debugRows=[];
 let debugPanel=null;
 function recordDebug(name,parameters){
  if(!debug)return;
  if(!debugPanel){
   debugPanel=document.createElement('details');
   debugPanel.id='analytics-debug';
   debugPanel.open=true;
   const summary=document.createElement('summary');
   summary.textContent='事件檢查（僅此測試網址顯示）';
   debugPanel.appendChild(summary);
   const output=document.createElement('pre');
   output.id='analytics-debug-output';
   debugPanel.appendChild(output);
   document.body.appendChild(debugPanel);
  }
  debugRows.push({event:name,parameters});
  if(debugRows.length>30)debugRows.shift();
  document.querySelector('#analytics-debug-output').textContent=JSON.stringify(debugRows,null,2);
 }
 function event(name,parameters={}){
  if(!allowed.has(name)||(!production&&!debug))return false;
  const payload={
   send_to:GA4_ID,
   page_type:article?'lesson':'home',
   ...(pageLesson?{lesson_id:pageLesson,lesson_title:title,lesson_track:trackName}:{}),
   ...parameters,
   ...(debug?{debug_mode:true}:{})
  };
  try{
   window.dataLayer=window.dataLayer||[];
   if(typeof window.gtag!=='function')window.gtag=function(){window.dataLayer.push(arguments);};
   window.gtag('event',name,payload);
   recordDebug(name,payload);
   return true;
  }catch{return false;}
 }
 window.LearningAnalytics=Object.freeze({track:event});
 if(article)event('lesson_open');
 const search=document.querySelector('#search');
 let searchTimer=null,lastSearch='';
 search?.addEventListener('input',()=>{
  const term=search.value.trim().toLocaleLowerCase();
  let count=0;
  document.querySelectorAll('.archive-grid .entry-card').forEach(card=>{
   card.hidden=!card.textContent.toLocaleLowerCase().includes(term);
   if(!card.hidden)count++;
  });
  document.querySelector('#empty-search').hidden=count!==0;
  clearTimeout(searchTimer);
  if(!term){lastSearch='';return;}
  searchTimer=setTimeout(()=>{
   if(term===lastSearch)return;
   lastSearch=term;
   event('lesson_search',{search_length:Array.from(term).length,result_count:count});
  },700);
 });
 document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{
  const code=document.getElementById(button.dataset.copy);
  try{
   await navigator.clipboard.writeText(code.textContent);
   event('code_copy',{example_id:button.dataset.copy,copy_method:'clipboard'});
   const status=document.querySelector('#copy-status');
   status.textContent='已複製，記得先預測結果再執行。';status.style.display='block';
   clearTimeout(window.copyTimer);window.copyTimer=setTimeout(()=>status.style.display='none',3000);
  }catch{
   const selection=window.getSelection();const range=document.createRange();range.selectNodeContents(code);selection.removeAllRanges();selection.addRange(range);
   button.textContent='已選取，請手動複製';
  }
 }));
 document.addEventListener('click',action=>{
  if(action.button>0)return;
  const anchor=action.target.closest('a[href]');
  if(!anchor)return;
  let target;
  try{target=new URL(anchor.href,location.href);}catch{return;}
  if(target.protocol!=='https:'&&target.protocol!=='http:')return;
  if(target.origin===location.origin){
   const targetLesson=target.pathname.match(/\/entries\/(\d{4}-\d{2}-\d{2})\.html$/)?.[1];
   if(targetLesson){
    const position=anchor.closest('.hero')?'hero':anchor.closest('.featured')?'latest':anchor.closest('.archive-grid')?'archive':anchor.classList.contains('previous')?'previous_lesson':'other';
    event('lesson_select',{target_lesson_id:targetLesson,source_position:position});
   }else if(/\/examples\/[^/]+\.zip$/.test(target.pathname)){
    event('practice_download',{file_name:target.pathname.split('/').pop(),file_extension:'zip'});
   }
  }else if(anchor.closest('.sources')){
   event('resource_open',{link_domain:target.hostname,resource_type:'reference'});
  }
 });
 const openedExamples=new Set();
 document.querySelectorAll('.lesson-section details').forEach((details,index)=>{
  details.addEventListener('toggle',()=>{
   if(!details.open||openedExamples.has(index))return;
   openedExamples.add(index);
   event('example_output_open',{example_id:details.closest('.lesson-section')?.querySelector('code[id]')?.id||'example-'+(index+1)});
  });
 });
 if(article){
  const reached=new Set();
  let framePending=false;
  function checkDepth(){
   framePending=false;
   if(document.visibilityState==='hidden')return;
   const bounds=article.getBoundingClientRect();
   const viewport=window.innerHeight;
   const distance=bounds.height-viewport;
   const percent=distance>0?Math.min(100,Math.max(0,Math.floor(-bounds.top/distance*100))):(bounds.top>=0&&bounds.bottom<=viewport?100:0);
   for(const threshold of [25,50,75,100]){
    if(percent>=threshold&&!reached.has(threshold)){
     reached.add(threshold);
     event('lesson_read_progress',{percent_scrolled:threshold});
    }
   }
  }
  function scheduleDepth(){if(!framePending){framePending=true;requestAnimationFrame(checkDepth);}}
  window.addEventListener('scroll',scheduleDepth,{passive:true});
  window.addEventListener('resize',scheduleDepth);
  document.addEventListener('visibilitychange',scheduleDepth);
  checkDepth();
 }
})();
