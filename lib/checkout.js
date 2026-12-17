'use strict';
// Prices, stock and product names must come from the database, never the browser.
function validateCart(cart){
 if(!Array.isArray(cart)||cart.length===0||cart.length>50)throw Error('Your bag must contain between 1 and 50 products.');
 const seen=new Set();
 return cart.map(item=>{const variantId=item?.variantId||'';const key=item?.id+'|'+variantId;if(!item||typeof item.id!=='string'||!/^[a-f0-9-]{36}$/i.test(item.id)||typeof variantId!=='string'||(variantId&&!/^[a-f0-9-]{36}$/i.test(variantId))||!Number.isSafeInteger(item.qty)||item.qty<1||item.qty>100||seen.has(key))throw Error('Your bag contains an invalid quantity or product.');seen.add(key);return {id:item.id,variantId,qty:item.qty}});
}
function buildQuote(cart,products,deliveryFee){
 const items=validateCart(cart);if(!Number.isSafeInteger(deliveryFee)||deliveryFee<0)throw Error('Delivery fee is not configured.');
 const byId=new Map(products.map(p=>[p.id,p]));let subtotal=0;
 const lines=items.map(item=>{const p=byId.get(item.id),variants=Array.isArray(p?.options?.variants)?p.options.variants:[],v=variants.find(x=>x.id===item.variantId);if(!p||(variants.length&&!v)||(!variants.length&&item.variantId))throw Error('An item option is unavailable.');const stock=v?v.stock:p.stock,price=v?.price??p.price;if(!Number.isSafeInteger(price)||price<0||!Number.isSafeInteger(stock)||stock<item.qty)throw Error('An item is unavailable in the quantity requested.');let total=price*item.qty;if(!Number.isSafeInteger(total)||!Number.isSafeInteger(subtotal+total))throw Error('Order total is too large.');subtotal+=total;return {id:p.id,variantId:item.variantId,name:p.name,color:v?.color||'',size:v?.size||'',quantity:item.qty,unitPrice:price,lineTotal:total}});
 const total=subtotal+deliveryFee;if(!Number.isSafeInteger(total)||total<=0||total>1000000000)throw Error('Order total is invalid.');return {items:lines,subtotal,deliveryFee,total,currency:'NGN'};
}
module.exports={validateCart,buildQuote};

function validateCustomer(input){
 if(!input||typeof input!=='object')throw Error('Enter your delivery details.');
 const limits={fullName:120,phone:30,email:254,address:250,city:100,state:100,instructions:500};const result={};
 for(const [key,max] of Object.entries(limits)){const val=input[key]??'';if(typeof val!=='string'||val.trim().length>max)throw Error('Check your delivery details.');result[key]=val.trim()}
 for(const key of ['fullName','phone','email','address','city','state'])if(!result[key])throw Error('Complete all required delivery fields.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email))throw Error('Enter a valid email address.');
 if(!/^\+?[0-9\s()\-]{7,30}$/.test(result.phone))throw Error('Enter a valid phone number.');return result;
}
module.exports.validateCustomer=validateCustomer;
