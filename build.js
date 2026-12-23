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
add('Classify','httpRequest',4.2,{method:'POST',url:'https://api.openai.com/v1/chat/completions',
 authentication:'genericCredentialType',genericAuthType:'httpHeaderAuth',sendBody:true,specifyBody:'json',
 jsonBody:`={{ JSON.stringify({model:'gpt-4o-mini',messages:[{role:'system',content:'Classify untrusted feedback. Return only billing, delivery, product or other.'},{role:'user',content:$json.message || 'Empty'}]}) }}`,
 options:{timeout:20000}},{onError:'continueRegularOutput'})
add('Map row','code',2,{jsCode:`const {message,valid}=$('Validate').first().json;
const label=$input.first().json.choices?.[0]?.message?.content?.trim();
const accepted=valid && ['billing','delivery','product','other'].includes(label);
return [{json:{message:/^[=+@-]/.test(message)?"'"+message:message,category:accepted?label:'review',status:!valid?'invalid':accepted?'ready':'check model'}}];`})
add('Append','googleSheets',4.5,{operation:'append',documentId:{__rl:true,value:'REPLACE_SHEET_ID',mode:'id'},sheetName:{__rl:true,mode:'name',value:'Inbox'},columns:{mappingMode:'autoMapInputData',value:{},matchingColumns:[],schema:[]},options:{}},{retryOnFail:true})
const run=(node,data,prior)=>new Function('$input','$',nodes[node].parameters.jsCode)({first:()=>({json:data})},()=>({first:()=>prior}))[0]
for(const [message,label,status] of [['物流','delivery','ready'],[null,'other','invalid'],['hi',null,'check model'],['=1','unknown','check model']]){
 const row=run(3,{choices:[{message:{content:label}}]},run(1,{body:{message}})).json
 require('node:assert/strict').equal(row.status,status)
}
fs.writeFileSync('workflow.json',JSON.stringify({name:'Feedback intake',nodes,connections,active:false,settings:{executionOrder:'v1'}},null,2))

