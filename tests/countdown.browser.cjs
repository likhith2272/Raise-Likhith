// Run with playwright-core on NODE_PATH and Chrome installed. No external accounts.
const {chromium}=require('playwright-core')
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const server=http.createServer((req,res)=>{
 const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html'
 if(!/^(assets\/)?[a-z0-9.-]+$/i.test(file)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 const ext=path.extname(file)
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html'})[ext]||'application/octet-stream')
 res.end(fs.readFileSync(file))
})
server.listen(0,'127.0.0.1',async()=>{
 let browser
 try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const url='http://localhost:'+server.address().port+'/#today'
  const context=await browser.newContext({viewport:{width:360,height:780}})
  const page=await context.newPage()
  page.setDefaultTimeout(4500)
  page.on('pageerror',err=>console.error('Browser:',err.message))
  page.on('dialog',d=>d.accept())

  await page.goto(url)
  const action=id=>page.click('[data-action="countdown-'+id+'"]')
  const save=()=>page.click('#countdownForm button[type=submit]')
  await action('add')
  await page.fill('#countdownName','Job switching')
  await page.fill('#countdownDays','100')
  await save()
  await page.waitForSelector('.countdown-card')
  assert.match(await page.innerText('.countdown-card'),/100 days left\s+for Job switching/)
  await page.reload()
  await action('edit')
  await page.fill('#countdownName','Interview preparation')
  await page.selectOption('#countdownMode','days')
  await page.fill('#countdownDays','90')
  await save()
  await action('add')
  await page.fill('#countdownName','Second goal')
  await page.selectOption('#countdownMode','date')
  await page.fill('#countdownDate',await page.evaluate(()=>Raise.shift(Raise.dateKey(),1)))
  await save()
  assert.deepEqual(await page.locator('.countdown-value').allTextContents(),['1 day left','90 days left'])
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.locator('.countdown-card').first().click()
  await action('delete')
  await page.reload()
  await page.waitForSelector('.countdown-card')
  assert.equal(await page.locator('.countdown-card').count(),1)
  assert.match(await page.innerText('.countdown-card'),/90 days left\s+for Interview preparation/)
  console.log('PASS mobile countdown creation, date, edit, sort, persistence, deletion')
 }catch(e){console.error(e);process.exitCode=1}
 finally{await browser?.close();server.close()}
})