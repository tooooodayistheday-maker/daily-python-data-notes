const search=document.querySelector('#search');
search?.addEventListener('input',()=>{
 const term=search.value.trim().toLocaleLowerCase();
 let count=0;
 document.querySelectorAll('.archive-grid .entry-card').forEach(card=>{
  card.hidden=!card.textContent.toLocaleLowerCase().includes(term);
  if(!card.hidden)count++;
 });
 document.querySelector('#empty-search').hidden=count!==0;
});
document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{
 const code=document.getElementById(button.dataset.copy);
 try{
  await navigator.clipboard.writeText(code.textContent);
  const status=document.querySelector('#copy-status');
  status.textContent='已複製，記得先預測結果再執行。';status.style.display='block';
  clearTimeout(window.copyTimer);window.copyTimer=setTimeout(()=>status.style.display='none',3000);
 }catch{
  const selection=window.getSelection();const range=document.createRange();range.selectNodeContents(code);selection.removeAllRanges();selection.addRange(range);
  button.textContent='已選取，請手動複製';
 }
}));
