import {readFileSync} from 'node:fs';
import {strict as verify} from 'node:assert';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const page=read('../public/index.html');
const bank=JSON.parse(read('../examples/demo.json'));
import {boot} from "./browser-stub.mjs";
let writes=0;
const store=new Map();
const dbMock={open(){
 const req={result:{transaction(){
  const tx={objectStore:()=>({
   put(value,key){writes++;store.set(key,structuredClone(value))},
   delete(key){store.delete(key)},
   get(key){const r={result:structuredClone(store.get(key))};queueMicrotask(()=>r.onsuccess());return r}
  })};
  queueMicrotask(()=>tx.oncomplete?.());return tx;
 }}};
 queueMicrotask(()=>req.onsuccess());return req;
}};
const init=()=>boot(page.match(/<script>([\s\S]*?)<\/script>/),dbMock);
const {registry:r,opt,setMode,BlobStub,chapterSel,modeSel,key}=await init();
const tick=()=>new Promise(resolve=>setTimeout(resolve,15));
verify.equal(r.libPanel.hidden,false);
r.tplBtn.click();verify.deepEqual(JSON.parse(BlobStub.last),bank);
verify.equal(bank.length,20);
verify.equal(new Set(bank.map(q=>q.id)).size,20);
verify.equal(new Set(bank.map(q=>q.chapter)).size,5);
verify.equal(bank.filter(q=>q.type==='X型').length,5);
r.demoBtn.click();
verify.equal(chapterSel.options.length,6);
setMode('confirm');
for(const [i,q] of bank.entries()){
 verify.equal(r.qText.textContent,q.question);
 for(const a of q.answer)opt(a).click();
 r.submitBtn.click();
 verify.ok(r.result.textContent.includes('回答正确') && r.result.textContent.includes(q.explanation),q.id);
 if(i===0)verify.equal(r.avatarImg.alt,'莉谢眨眼');
 if(i===1)verify.equal(r.avatarImg.alt,'莉谢开心大笑');
 r.next.click();
}
verify.equal(writes,0);
r.exitDemo.click();verify.equal(r.libPanel.hidden,false);
r.pasteText.value='[]';r.pasteKind.value='questions';r.pasteLoad.click();await tick();
verify.equal(r.libPanel.hidden,false);
r.pasteText.value=JSON.stringify(bank.slice(0,3).map((q,i)=>({...q,question:'个人练习'+i,subject:'个人'})));
r.pasteLoad.click();await tick();
verify.equal(r.qText.textContent,'个人练习0');
setMode('confirm');opt('A').click();r.submitBtn.click();r.star.click();r.next.click();await tick();
verify.equal(r.avatarImg.alt,'莉谢微笑');
verify.equal(store.get('progressData').idx,1);
verify.equal(store.get('progressData').mode,'confirm');
const before=writes;
r.libToggle.click();r.demoBtn.click();
verify.equal(r.starScope.textContent,'收藏夹 0');
verify.equal(r.wrongScope.textContent,'错题本 0');
opt('A').click();verify.equal(r.avatarImg.alt,'莉谢失落');
r.wrongScope.click();verify.ok(!opt('B').disabled);
r.reset.click();await tick();
setMode('recite');verify.ok(r.result.textContent.includes(bank[0].explanation));
setMode('test');opt('A').click();r.testSubmitBtn.click();
verify.equal(Number(r.modalWrong.textContent),1);
verify.equal(Number(r.modalUnanswered.textContent),19);
key('ArrowRight');verify.ok(r.qMeta.textContent.includes('第 1 题'));
r.resultModal.classList.remove('show');r.exitDemo.click();await tick();
verify.equal(writes,before);
verify.equal(r.qText.textContent,'个人练习1');
verify.equal(modeSel.value,'confirm');
verify.equal(r.starScope.textContent,'收藏夹 1');
verify.equal(r.wrongScope.textContent,'错题本 1');
r.wrongScope.click();r.libToggle.click();r.demoBtn.click();r.exitDemo.click();
verify.ok(!opt('B').disabled);
r.allScope.click();r.next.click();await tick();
r.libToggle.click();r.demoBtn.click();
const reload=await init();
verify.equal(reload.registry.qText.textContent,'个人练习1');
verify.equal(reload.registry.starScope.textContent,'收藏夹 1');
verify.equal(reload.registry.wrongScope.textContent,'错题本 1');
console.log('PASS 20 questions, explanations, download, four modes, review, isolated storage, restore');
