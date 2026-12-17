'use strict';
const imageOK = x => typeof x==='string' && x.length<=2000 && (!x || /^https:\/\/[^\s]+$/i.test(x) || /^assets\/[a-zA-Z0-9._/-]+$/.test(x));
function validateOptions(options){
 if(options===undefined)return true;
 if(!options||typeof options!=='object'||!Array.isArray(options.images)||!Array.isArray(options.variants)||options.images.length>10||options.variants.length>60)return false;
 if(!options.images.every(x=>x&&imageOK(x)))return false;
 const seen=new Set(),ids=new Set();
 for(const v of options.variants){if(!v||typeof v.id!=='string'||!/^[a-f0-9-]{36}$/i.test(v.id)||ids.has(v.id)||typeof v.color!=='string'||typeof v.size!=='string'||v.color.length>60||v.size.length>60||(!v.color.trim()&&!v.size.trim())||(v.price!=null&&(!Number.isSafeInteger(v.price)||v.price<0||v.price>1000000000))||!Number.isSafeInteger(v.stock)||v.stock<0||v.stock>10000000||!Array.isArray(v.images)||v.images.length>10||!v.images.every(x=>x&&imageOK(x)))return false;let key=v.color.trim().toLowerCase()+'\u0000'+v.size.trim().toLowerCase();if(seen.has(key))return false;seen.add(key);ids.add(v.id)}
 // A product must use the same dimensions for all combinations.
 const useColor=options.variants.some(v=>v.color.trim()),useSize=options.variants.some(v=>v.size.trim());
 return options.variants.every(v=>(!useColor||!!v.color.trim())&&(!useSize||!!v.size.trim()));
}
module.exports={validateOptions};
