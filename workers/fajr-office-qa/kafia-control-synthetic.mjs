/**
 * Synthetic server-side contract for KAFIA Control Center.
 * Not a live handler. No secrets, network transport, durable store or real providers.
 * A future integration requires independently verified platform-creator authority.
 */
export function createSyntheticKafiaControl({authorize}={}){
 if(typeof authorize!=='function')throw new TypeError('Synthetic authorization required');
 const profiles=['fast','default','deep'];
 const catalog=Object.freeze({'fixture-a':Object.freeze(['small','balanced']),'fixture-b':Object.freeze(['compact'])});
 const empty=()=>Object.fromEntries(profiles.map(p=>[p,null]));
 let state={revision:0,mode:'disabled',routes:empty()},audit=[],previous=null;
 const clone=v=>structuredClone(v);
 const fail=error=>({ok:false,error});
 function run(principal,request){
  if(authorize(principal)!==true)return fail('forbidden');
  if(!request||typeof request!=='object'||Array.isArray(request))return fail('invalid_request');
  const {op,revision,profile,provider,model}=request;
  const fields={status:['op'],preview:['op','revision','profile','provider','model'],apply:['op','revision','profile','provider','model'],disable:['op','revision'],rollback:['op','revision']};
  if(!Object.hasOwn(fields,op)||Object.keys(request).some(k=>!fields[op].includes(k)))return fail('invalid_request');
  if(op==='status')return {ok:true,synthetic:true,state:clone(state),audit:clone(audit)};
  if(!Number.isSafeInteger(revision)||revision!==state.revision)return fail('revision_conflict');
  let next;
  if(op==='preview'||op==='apply'){
   if(!profiles.includes(profile)||!Object.hasOwn(catalog,provider)||!catalog[provider].includes(model))return fail('unapproved_fixture');
   next={revision:state.revision+1,mode:'synthetic_only',routes:{...state.routes,[profile]:{provider,model}}};
   if(op==='preview')return {ok:true,synthetic:true,preview:clone(next)};
  }else if(op==='disable'){
   next={revision:state.revision+1,mode:'disabled',routes:empty()};
  }else{
   if(!previous)return fail('no_rollback');
   next={...clone(previous),revision:state.revision+1};
  }
  const before=clone(state);
  previous=before;state=next;
  audit.push({revision:state.revision,action:op,mode:state.mode});
  return {ok:true,synthetic:true,state:clone(state)};
 }
 return Object.freeze({run});
}
