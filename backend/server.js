const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {promisify} = require('node:util');
const scrypt = promisify(crypto.scrypt);

const root = path.resolve(__dirname, '../frontend');
const db = process.env.DATA_FILE || path.join(__dirname, 'data', 'users.json');
const sessions = new Map();
const originPort = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const sessionLifetime = 1000 * 60 * 60 * 8;
const secureCookie = process.env.SECURE_COOKIE === '1';
fs.mkdirSync(path.dirname(db), {recursive:true});
function getUsers() {
  if (!fs.existsSync(db)) return [];
  return JSON.parse(fs.readFileSync(db, 'utf8'));
}
function persist(users) {
  const temp = db + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(users, null, 2), {mode: 0o600});
  fs.renameSync(temp, db);
}
function publicUser(u) {
  return {id:u.id, name:u.name, email:u.email, createdAt:u.createdAt};
}
function send(res, status, value, extra={}) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store', ...extra});
  res.end(JSON.stringify(value));
}
async function body(req) {
  if (!(req.headers['content-type'] || '').startsWith('application/json')) throw Object.assign(new Error('JSON required.'), {status:415});
  let total = 0; const chunks=[];
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 16384) throw Object.assign(new Error('Request too large.'), {status:413});
    chunks.push(chunk);
  }
  try { const value=JSON.parse(Buffer.concat(chunks).toString()); if (!value || typeof value!=='object' || Array.isArray(value)) throw new Error(); return value; }
  catch { throw Object.assign(new Error('Invalid JSON.'), {status:400}); }
}
function cookie(token, age) {
  return 'session=' + token + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + age + (secureCookie ? '; Secure' : '');
}
function identity(req) {
  const token = (req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith('session='))?.slice(8);
  const s = sessions.get(token);
  if (!s || s.expires <= Date.now()) { if(token) sessions.delete(token); return null; }
  const user = getUsers().find(u => u.id === s.userId);
  return user ? {token,user} : null;
}
const assets = {
  '/': ['index.html','text/html; charset=utf-8'],
  '/index.html': ['index.html','text/html; charset=utf-8'],
  '/styles.css': ['styles.css','text/css; charset=utf-8'],
  '/app.js': ['app.js','application/javascript; charset=utf-8']
};

const server = http.createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const url = new URL(req.url, 'http://localhost');
    const route = url.pathname, method = req.method;
    if (method === 'GET' && assets[route]) {
      const [file,type] = assets[route];
      res.writeHead(200, {'Content-Type':type}); return res.end(fs.readFileSync(path.join(root,file)));
    }
    if (method === 'GET' && route === '/api/health') return send(res,200,{status:'ok'});
    if (method === 'POST' && route === '/api/register') {
      const data = await body(req);
      const name = typeof data.name==='string' ? data.name.trim() : '';
      const email = typeof data.email==='string' ? data.email.trim().toLowerCase() : '';
      const password = typeof data.password==='string' ? data.password : '';
      if (!name || name.length>100 || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<8 || password.length>128) return send(res,400,{message:'Enter a valid name, email, and password (8–128 characters).'});
      const salt=crypto.randomBytes(16).toString('hex');
      const hash=(await scrypt(password,salt,64)).toString('hex');
      const users=getUsers();
      if (users.some(u=>u.email===email)) return send(res,409,{message:'Email is already registered.'});
      const user={id:crypto.randomUUID(), name,email,salt,hash,createdAt:new Date().toISOString()};
      users.push(user); persist(users);
      return send(res,201,{message:'Account created. Please log in.'});
    }
    if (method === 'POST' && route === '/api/login') {
      const data=await body(req);
      const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
      const password=typeof data.password==='string'?data.password:'';
      const user=getUsers().find(u=>u.email===email);
      if (!user || !password || password.length>128) return send(res,401,{message:'Email or password is incorrect.'});
      const calculated=await scrypt(password,user.salt,64);
      if (!crypto.timingSafeEqual(calculated,Buffer.from(user.hash,'hex'))) return send(res,401,{message:'Email or password is incorrect.'});
      const existing=identity(req); if(existing) sessions.delete(existing.token);
      const token=crypto.randomBytes(32).toString('hex');
      sessions.set(token,{userId:user.id,expires:Date.now()+sessionLifetime});
      return send(res,200,{user:publicUser(user)},{'Set-Cookie':cookie(token,sessionLifetime/1000)});
    }
    if (method === 'POST' && route === '/api/logout') {
      const a=identity(req); if(a) sessions.delete(a.token);
      return send(res,200,{message:'Logged out.'},{'Set-Cookie':cookie('',0)});
    }
    if (method === 'GET' && route === '/api/me') {
      const a=identity(req); return a?send(res,200,{user:publicUser(a.user)}):send(res,401,{message:'Please log in.'});
    }
    if (method === 'GET' && route === '/api/dashboard') {
      const a=identity(req);
      if (!a) return send(res,401,{message:'Please log in.'});
      const users=getUsers();
      const activeIds=new Set([...sessions.values()].filter(s=>s.expires>Date.now()).map(s=>s.userId));
      // The class prototype shows aggregate counts and the signed-in user's own record only.
      const active=users.filter(u=>activeIds.has(u.id)).length;
      return send(res,200,{total:users.length,active,inactive:users.length-active,users:[{id:a.user.id,name:a.user.name,status:'Active'}]});
    }
    return send(res,404,{message:'Not found.'});
  } catch(error) {
    if (!res.headersSent) send(res,error.status||500,{message:error.status?error.message:'Internal server error.'});
    else res.end();
    if(!error.status) console.error(error);
  }
});
server.listen(originPort,host,()=>console.log('User Management System: http://'+host+':'+server.address().port));
