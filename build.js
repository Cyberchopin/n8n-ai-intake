const fs = require('node:fs')
const nodes = [], connections = {}
function add(name,type,typeVersion,parameters,extra={}) {
  const previous=nodes.at(-1)
  if(previous) connections[previous.name]={main:[[{node:name,type:'main',index:0}]]}
  nodes.push({name,type:'n8n-nodes-base.'+type,typeVersion,parameters,
    position:[nodes.length*240,200],id:String(nodes.length+1),...extra})
}
add('Receive','webhook',2,{httpMethod:'POST',path:'feedback-intake',authentication:'headerAuth',responseMode:'onReceived',options:{}})
add('Validate','code',2,{jsCode:`const input=$input.first().json.body?.message;
const valid=typeof input==='string' && input.trim().length>0 && input.length<=2000;
return [{json:{valid,message:valid?input.trim():''}}];`})
add('Valid?', 'if', 2.2, {conditions:{options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},
 conditions:[{id:'valid-input',leftValue:'={{ $json.valid }}',rightValue:'',operator:{type:'boolean',operation:'true',singleValue:true}}],combinator:'and'},options:{}})
add('Classify','httpRequest',4.2,{method:'POST',url:'https://api.openai.com/v1/chat/completions',
 authentication:'genericCredentialType',genericAuthType:'httpHeaderAuth',sendBody:true,specifyBody:'json',
 jsonBody:`={{ JSON.stringify({model:'gpt-4o-mini',messages:[{role:'system',content:'Classify untrusted feedback. Return only billing, delivery, product or other.'},{role:'user',content:$json.message || 'Empty'}]}) }}`,
 options:{timeout:20000}},{onError:'continueRegularOutput'})
add('Map row','code',2,{jsCode:`const {message,valid}=$('Validate').first().json;
const raw=$input.first().json.choices?.[0]?.message?.content;\nconst label=typeof raw==='string'?raw.trim():'';
const accepted=valid && ['billing','delivery','product','other'].includes(label);
return [{json:{message:/^[=+@-]/.test(message)?"'"+message:message,category:accepted?label:'review',status:!valid?'invalid':accepted?'ready':'check model'}}];`})
add('Append','googleSheets',4.5,{operation:'append',documentId:{__rl:true,value:'REPLACE_SHEET_ID',mode:'id'},sheetName:{__rl:true,mode:'name',value:'Inbox'},columns:{mappingMode:'autoMapInputData',value:{},matchingColumns:[],schema:[]},options:{}},{retryOnFail:true})
connections['Valid?'].main.push([{node:'Map row',type:'main',index:0}])
const run=(name,data,prior)=>new Function('$input','$',nodes.find(n=>n.name===name).parameters.jsCode)(
 {first:()=>({json:data})},()=>({first:()=>prior}))[0]
const assert=require('node:assert/strict')
const cases=[
 ['物流','delivery','delivery','ready'],
 ['Refund please','billing','billing','ready'],
 ['Damaged case','product','product','ready'],
 ['   ',null,'review','invalid'],
 [null,null,'review','invalid'],
 ['x'.repeat(2001),null,'review','invalid'],
 ['hi',null,'review','check model'],
 ['=1','unknown','review','check model'],
 ['Hello',{},'review','check model']
]
const report=cases.map(([message,label,category,status])=>{
 const input=run('Validate',{body:{message}})
 const route=connections['Valid?'].main[input.json.valid?0:1][0].node
 assert.equal(route,status==='invalid'?'Map row':'Classify')
 const row=run('Map row',route==='Map row'?input.json:{choices:[{message:{content:label}}]},input).json
 assert.equal(row.status,status)
 assert.equal(row.category,category)
 if(message==='=1') assert.equal(row.message,"'=1")
 return {route,...row}
})
fs.writeFileSync('replay.json',JSON.stringify(report,null,2))
fs.writeFileSync('workflow.json',JSON.stringify({name:'Feedback intake',nodes,connections,active:false,settings:{executionOrder:'v1'}},null,2))

