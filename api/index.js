'use strict';
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { neon } = require('@neondatabase/serverless');
const { put } = require('@vercel/blob');
const { validateOptions } = require('../lib/product-options');
const scrypt = promisify(crypto.scrypt);
const cookieName = '__Host-lewa_admin';
const send = (res, code, body) => { res.statusCode=code; res.setHeader('Content-Type','application/json; charset=utf-8'); res.setHeader('Cache-Control','no-store'); res.end(JSON.stringify(body)); };
const valid = p => p && validateOptions(p.options) && typeof p.name==='string' && p.name.trim().length>0 && p.name.length<=150 && typeof p.category==='string' && p.category.trim().length>0 && p.category.length<=100 && Number.isSafeInteger(p.price) && p.price>=0 && p.price<=1000000000 && Number.isSafeInteger(p.stock) && p.stock>=0 && p.stock<=10000000 && typeof p.description==='string' && p.description.length<=3000 && typeof p.image==='string' && p.image.length<=2000 && (!p.image || /^https:\/\/[^\s]+$/i.test(p.image) || /^assets\/[a-zA-Z0-9._-]+$/.test(p.image));
const sign = text => crypto.createHmac('sha256',process.env.ADMIN_SESSION_SECRET).update(text).digest('base64url');
function authorized(req){const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);if(!token||!process.env.ADMIN_SESSION_SECRET)return false;const [expiry,nonce,mac]=token.split('.');if(!expiry||!nonce||!mac||Number(expiry)<Date.now()||Number(expiry)>Date.now()+8*3600e3)return false;let expected=Buffer.from(sign(expiry+'.'+nonce));let actual=Buffer.from(mac);return expected.length===actual.length&&crypto.timingSafeEqual(expected,actual)}
function sameOrigin(req){try{return new URL(req.headers.origin).host===req.headers.host && new URL(req.headers.origin).protocol==='https:'}catch{return false}}
function body(req){if(req.body && typeof req.body==='object')return req.body;try{return JSON.parse(req.body||'{}')}catch{return null}}
module.exports=async(req,res)=>{try{
 if(!process.env.DATABASE_URL)return send(res,503,{error:'Store database is not configured.'});
 const sql=neon(process.env.DATABASE_URL), url=new URL(req.url,'https://local');const route=url.pathname==='/api/index'&&url.searchParams.has('route')?'/api/'+url.searchParams.get('route'):url.pathname;
 if(req.method==='GET'&&route==='/api/products'){const rows=await sql`SELECT id,name,category,price,stock,description,image,COALESCE(to_jsonb(products)->'options', '{"images":[],"variants":[]}'::jsonb) AS options FROM products ORDER BY created_at DESC, id DESC`;return send(res,200,rows)}
 if(!route.startsWith('/api/admin/'))return send(res,404,{error:'Not found.'});
 if(!process.env.ADMIN_SESSION_SECRET)return send(res,503,{error:'Store management has not been configured.'});
 if(req.method!=='GET'&&!sameOrigin(req))return send(res,403,{error:'Request origin not allowed.'});
 if(route==='/api/admin/session'&&req.method==='POST'){
  let input=body(req);if(!input||typeof input.password!=='string'||input.password.length>256)return send(res,400,{error:'Enter your password.'});
  const lock=await sql`SELECT attempts, locked_until FROM admin_login_limit WHERE id=1`;if(lock[0]?.locked_until&&new Date(lock[0].locked_until)>new Date())return send(res,429,{error:'Too many attempts. Please try again later.'});
  const credentials=await sql`SELECT password_hash FROM admin_credentials WHERE id=1`; if(!credentials.length)return send(res,503,{error:'Store management has not been configured.'}); const [salt,hash]=credentials[0].password_hash.split(':');if(!salt||!hash)return send(res,503,{error:'Store management has not been configured.'});const derived=await scrypt(input.password,Buffer.from(salt,'hex'),64);const expected=Buffer.from(hash,'hex');const ok=expected.length===derived.length&&crypto.timingSafeEqual(expected,derived);
  if(!ok){await sql`INSERT INTO admin_login_limit (id,attempts,locked_until) VALUES (1,1,NULL) ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN admin_login_limit.locked_until<NOW() THEN 1 ELSE admin_login_limit.attempts+1 END, locked_until=CASE WHEN admin_login_limit.locked_until<NOW() THEN NULL WHEN admin_login_limit.attempts+1>=5 THEN NOW()+INTERVAL '15 minutes' ELSE NULL END`;return send(res,401,{error:'Incorrect password.'})}
  await sql`DELETE FROM admin_login_limit WHERE id=1`;const expiry=String(Date.now()+8*3600e3),value=expiry+'.'+crypto.randomBytes(24).toString('base64url');res.setHeader('Set-Cookie',`${cookieName}=${value}.${sign(value)}; Path=/; Max-Age=28800; HttpOnly; Secure; SameSite=Strict`);return send(res,200,{ok:true});
 }
 if(route==='/api/admin/session'&&req.method==='GET')return send(res,authorized(req)?200:401,{ok:authorized(req)});
 if(route==='/api/admin/session'&&req.method==='DELETE'){res.setHeader('Set-Cookie',`${cookieName}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`);return send(res,200,{ok:true})}
 if(!authorized(req))return send(res,401,{error:'Please sign in again.'});
 if(route==='/api/admin/upload'&&req.method==='POST'){
  if(req.headers['content-type']!=='application/octet-stream')return send(res,415,{error:'Choose a JPEG, PNG or WebP image.'});
  const bytes=req.body;if(!Buffer.isBuffer(bytes)||bytes.length===0)return send(res,400,{error:'Choose a photo to upload.'});
  if(bytes.length>3*1024*1024)return send(res,413,{error:'The photo must be 3 MB or smaller.'});
  let extension,contentType;
  if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff){extension='jpg';contentType='image/jpeg'}
  else if(bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){extension='png';contentType='image/png'}
  else if(bytes.length>=12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'){extension='webp';contentType='image/webp'}
  else return send(res,415,{error:'Choose a valid JPEG, PNG or WebP image.'});
  const uploaded=await put(`products/${crypto.randomUUID()}.${extension}`,bytes,{access:'public',contentType,addRandomSuffix:true});
  return send(res,201,{url:uploaded.url});
 }
 if(route==='/api/admin/products'&&req.method==='POST'){let p=body(req);if(!valid(p))return send(res,400,{error:'Check the product details and try again.'});let id=crypto.randomUUID();await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS options JSONB NOT NULL DEFAULT '{"images":[],"variants":[]}'::jsonb`;const opt=JSON.stringify(p.options||{images:[],variants:[]});await sql`INSERT INTO products (id,name,category,price,stock,description,image,options) VALUES (${id},${p.name.trim()},${p.category.trim()},${p.price},${p.stock},${p.description},${p.image},${opt}::jsonb)`;return send(res,201,{id})}
 let match=route.match(/^\/api\/admin\/products\/([a-f0-9-]{36})$/i);
 if(match&&req.method==='PUT'){let p=body(req);if(!valid(p))return send(res,400,{error:'Check the product details and try again.'});await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS options JSONB NOT NULL DEFAULT '{"images":[],"variants":[]}'::jsonb`;const opt=p.options===undefined?null:JSON.stringify(p.options);let rows=await sql`UPDATE products SET name=${p.name.trim()},category=${p.category.trim()},price=${p.price},stock=${p.stock},description=${p.description},image=${p.image},options=COALESCE(${opt}::jsonb,options) WHERE id=${match[1]} RETURNING id`;return send(res,rows.length?200:404,{ok:!!rows.length})}
 if(match&&req.method==='DELETE'){let rows=await sql`DELETE FROM products WHERE id=${match[1]} RETURNING id`;return send(res,rows.length?200:404,{ok:!!rows.length})}
 return send(res,404,{error:'Not found.'});
 }catch(e){console.error('Store API error',e.message);return send(res,500,{error:'The store could not complete that request.'})}};
