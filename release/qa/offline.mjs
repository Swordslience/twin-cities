export async function offline(page,url,context,log,tier){
 await page.goto(url+'/?city=beijing&tier='+tier+'&cache=1');
 await page.waitForSelector('#save:visible:not([disabled])',{timeout:45000});
 await page.click('#save');
 await page.waitForFunction(()=>document.querySelector('#notice')?.textContent.includes('本章已准备好')||document.querySelector('#notice')?.textContent.includes('缓存未完成'),null,{timeout:240000});
 const status=await page.evaluate(()=>({status:document.querySelector('#status').textContent,notice:document.querySelector('#notice').textContent,hidden:document.querySelector('#open').hidden,edition:document.querySelector('#tier').value}));
 log('cached',JSON.stringify(status));if(status.hidden||status.edition!==tier)throw Error('offline incomplete');
 await context.setOffline(true);
 await page.reload({waitUntil:'load',timeout:30000});
 await page.waitForSelector('#open:visible',{timeout:30000});
 await page.click('#open');await page.waitForURL('**/beijing/**',{timeout:30000});log('offline',page.url())
}
