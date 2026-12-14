/* Editable examples run in a dedicated worker. Draft code never enters analytics. */
(()=>{'use strict';
 const scriptURL=document.currentScript.src;
 const examples=[...document.querySelectorAll('.lesson-section pre > code[id]')];
 if(!examples.length)return;
 let worker=null,active=null,serial=0,timer=null;
 const panels=[];
 const create=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;};
 const button=(text)=>{const b=create('button','',text);b.type='button';return b;};
 const fixtures=fetch(new URL('data/practice-files.json',scriptURL)).then(r=>{if(!r.ok)throw Error('練習資料載入失敗');return r.json();});
 // Handle a failed data fetch now; retry via a fresh page load, never fake results.
 fixtures.catch(()=>{});
 function finish(text){clearTimeout(timer);if(active){active.status.textContent=text;active.stop.disabled=true;active.editor.removeAttribute('aria-busy');}active=null;panels.forEach(p=>p.run.disabled=false);}
 function stop(text='已停止。可以修改程式後重新執行。'){if(worker)worker.terminate();worker=null;finish(text);}
 function engine(){
  if(worker)return worker;
  worker=new Worker(new URL('python-worker.js',scriptURL));
  worker.onmessage=({data})=>{
   const p=active;if(!p||data.id!==p.id)return;
   if(data.type==='status')p.status.textContent=data.text;
   else if(data.type==='output'){if(p.output.textContent.length<51000)p.output.textContent+=data.text;}
   else if(data.type==='image'){const img=create('img');img.alt='這次 Python 執行產生的圖表';img.src='data:image/png;base64,'+data.png;p.plots.append(img);}
   else if(data.type==='done'){if(!p.output.textContent&&!p.plots.children.length)p.output.textContent='程式已執行，沒有文字輸出；可加上 print() 查看資料。';finish('執行完成。請比較你的預測與實際結果。');}
   else if(data.type==='error'){p.output.textContent+='\n'+data.text;finish('執行未完成。請依錯誤訊息修正，或重設範例再試一次。');}
  };
  worker.onerror=()=>stop('執行環境載入失敗，請檢查網路後重試；原本教材仍可閱讀。');
  return worker;
 }
 for(const source of examples){
  const panel=create('details','python-practice');panel.open=true;
  panel.append(create('summary','','動手改寫，看看會發生什麼'));
  panel.append(create('p','practice-note','先猜輸出，再修改程式。首次執行會下載 Python；程式在你的瀏覽器運算，重新執行會清空上次變數與練習檔案。'));
  const label=create('label','','Python 程式碼');
  const editor=create('textarea','practice-editor');editor.id='practice-'+source.id;editor.spellcheck=false;editor.autocapitalize='off';editor.autocomplete='off';editor.value=source.textContent;editor.rows=Math.min(18,Math.max(5,source.textContent.split('\n').length+1));label.htmlFor=editor.id;panel.append(label,editor);
  const controls=create('div','practice-actions');const run=button('執行 Python'),halt=button('停止'),reset=button('重設範例'),indent=button('插入縮排');halt.disabled=true;controls.append(run,halt,reset,indent);panel.append(controls);
  const settings=create('details','practice-settings');settings.append(create('summary','','輸入資料與上傳檔案（選用）'));
  const inputLabel=create('label','','input() 輸入，每行一個答案');const stdin=create('textarea');stdin.id=editor.id+'-stdin';stdin.rows=3;inputLabel.htmlFor=stdin.id;settings.append(inputLabel,stdin);
  const fileLabel=create('label','','上傳 CSV／JSON／TXT，最多 5 個、合計 5 MB');const upload=create('input');upload.type='file';upload.multiple=true;upload.accept='.csv,.json,.txt';upload.id=editor.id+'-files';fileLabel.htmlFor=upload.id;const fileStatus=create('p','practice-note','內建教學檔案會自動準備；上傳的檔案只送至本頁的瀏覽器執行器。');settings.append(fileLabel,upload,fileStatus);panel.append(settings);
  const status=create('p','practice-status','準備好了。也可按 Ctrl／⌘ + Enter 執行。');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const output=create('pre','practice-output');output.setAttribute('aria-label','Python 執行輸出');output.textContent='執行結果會出現在這裡。';const plots=create('div','practice-plots');panel.append(status,output,plots);source.closest('pre').insertAdjacentElement('afterend',panel);
  const p={editor,run,stop:halt,status,output,plots,id:0};panels.push(p);
  indent.addEventListener('click',()=>{editor.setRangeText('    ',editor.selectionStart,editor.selectionEnd,'end');editor.focus();});
  reset.addEventListener('click',()=>{if(active===p)stop();editor.value=source.textContent;stdin.value='';upload.value='';plots.replaceChildren();output.textContent='已還原原始範例。';status.textContent='範例已重設。';fileStatus.textContent='使用內建教學檔案。';});
  halt.addEventListener('click',()=>stop());
  editor.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();run.click();}});
  upload.addEventListener('change',()=>{fileStatus.textContent=Array.from(upload.files).map(f=>f.name).join('、')||'使用內建教學檔案。';});
  run.addEventListener('click',async()=>{
   if(active)return;
   const selected=Array.from(upload.files);
   if(selected.length>5||selected.reduce((n,f)=>n+f.size,0)>5*1024*1024){status.textContent='檔案超過限制：最多 5 個、合計 5 MB。';return;}
   if(selected.some(f=>!/^[-\w .\u0080-\uffff]+\.(csv|json|txt)$/i.test(f.name))){status.textContent='請選擇 CSV、JSON 或 TXT 檔，檔名不可含路徑。';return;}
   p.id=++serial;const runId=p.id,code=editor.value,answers=stdin.value;active=p;panels.forEach(x=>x.run.disabled=true);halt.disabled=false;editor.setAttribute('aria-busy','true');status.textContent='準備執行環境…';output.textContent='';plots.replaceChildren();
   // Loading libraries can take longer on mobile; computation itself has a limit.
   timer=setTimeout(()=>stop('已停止：執行超過 90 秒。請簡化程式或減少資料後再試。'),90000);
   try{
    const files=await Promise.all(selected.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})));
    const data=await fixtures;if(active!==p||p.id!==runId)return;
    engine().postMessage({id:runId,code,stdin:answers,fixtures:data,files});
   }catch(error){if(active!==p||p.id!==runId)return;output.textContent=String(error.message||error);stop('準備失敗，請檢查檔案或重新整理後再試。');}
  });
 }
 window.addEventListener('pagehide',()=>{if(worker)worker.terminate();});
})();
