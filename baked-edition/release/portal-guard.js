(()=>{
 const release='__TC_RELEASE__';
 const note=document.getElementById('note'),button=document.getElementById('cache');
 function problem(){
   button.disabled=true;
   note.textContent='课前缓存不可用，清单缺失或版本不一致。请联网刷新，或直接打开章节和图览。';
 }
 const timer=setTimeout(problem,12000);
 button.disabled=true;
 const tag=document.createElement('script');
 tag.src='book.js?v='+release;
 tag.onerror=()=>{clearTimeout(timer);problem()};
 tag.onload=()=>{
   clearTimeout(timer);
   if(window.BOOK?.release!==release)return problem();
   button.disabled=false;
   try{__TC_PORTAL_CODE__}catch(e){problem();console.error(e)}
 };
 document.head.appendChild(tag)
})();
