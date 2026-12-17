'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {validateOptions}=require('../lib/product-options');
const id='7e57b0f6-9490-4513-ad9b-5b6328b4586d';
const a={id,color:'Pink',size:'M',stock:2,images:['assets/tote.jpg']};
test('validates images and unique complete option combinations',()=>{assert.equal(validateOptions({images:['assets/bags.jpg'],variants:[a]}),true);assert.equal(validateOptions({images:[],variants:[a,{...a,id:'b9623bf5-598a-4856-99d8-4ecc93ada31b',color:'pink'}]}),false);assert.equal(validateOptions({images:[],variants:[a,{...a,id:'b9623bf5-598a-4856-99d8-4ecc93ada31b',color:''}]}),false);assert.equal(validateOptions({images:['javascript:alert(1)'],variants:[]}),false);assert.equal(validateOptions({images:[],variants:[{...a,stock:-1}]}),false)});
test('preserves compatibility with older product updates',()=>assert.equal(validateOptions(undefined),true));
test('option prices may inherit the base price or use a valid whole-naira override',()=>{for(const price of [null,0,12500,undefined])assert.equal(validateOptions({images:[],variants:[{...a,price}]}),true);for(const price of [-1,1.5,'100',1000000001])assert.equal(validateOptions({images:[],variants:[{...a,price}]}),false)});
