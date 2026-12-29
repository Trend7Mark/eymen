import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read = name => readFileSync(new URL('./App/'+name+'.js', import.meta.url),'utf8');
const AsyncFunction = (async()=>{}).constructor;
const summary = new AsyncFunction('fetch',read('Summary'));
assert.equal(await summary(async()=>({status:401})),'login');
await assert.rejects(summary(async()=>({ok:false})));
const data = {monthlyPayments:{'2026-11':{totalFeeCalculated:600,paidAmount:100},'2026-12':{totalFeeCalculated:150,paidAmount:150},'2026-13':{}},documents:{main:{items:[{name:'B',endDate:'2027-05-01',note:'omit'},{name:'A',endDate:'2027-01-01'}]}}};
const run = async data => JSON.parse(await summary(async (url,options)=>{
 assert.equal(url,'./api/index.php?action=data');
 assert.equal(options.credentials,'same-origin');
 return {ok:true,json:async()=>({ok:true,authenticated:true,data})};
}));
assert.deepEqual(await run({}),{items:[],payments:[]});
const snapshot=await run(data);
assert.equal(snapshot.payments[0].month,'2026-12');
assert.equal(snapshot.payments[1].paid,100);
assert.equal(snapshot.items[0].name,'A');
assert.ok(!JSON.stringify(snapshot).includes('omit'));
let click, message;
const window={webkit:{messageHandlers:{eymen:{postMessage:m=>message=m}}}};
class Reader { readAsDataURL(){this.result='data:,YWJj';this.onload()} }
new Function('window','document','FileReader',read('Bridge'))(window,{addEventListener:(_,fn)=>click=fn},Reader);
window.print();
assert.equal(message.type,'print');
for (const type of ['ics','pdf']) {
 const href=URL.createObjectURL(new Blob(['abc']));
 await click({target:{closest:()=>({href,download:'test.'+type})},preventDefault(){}});
 assert.deepEqual(message,{type,data:'YWJj'});
 URL.revokeObjectURL(href);
}
console.log("OK");
