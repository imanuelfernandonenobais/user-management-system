const config = {
    apiBase: new URL('/api', window.location.origin).href
};
const app = document.getElementById('app');
let currentUser = null;
const brand = '<div class="brand"><span class="brandmark" aria-hidden="true">U</span><span>User Management</span></div>';
async function api(path, method='GET', data) {
  const response = await fetch(config.apiBase+path,{method,credentials:'same-origin',...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const result=await response.json();
  if(!response.ok) throw Object.assign(new Error(result.message||'Request failed.'),{status:response.status});
  return result;
}
function auth(mode,notice='') {
  const register=mode==='register';
  app.innerHTML='<main class="auth"><div class="auth-inner">'+brand+'<section class="auth-card"><h1>'+(register?'Create account':'Welcome back')+'</h1><p class="muted">'+(register?'Register to get started':'Login to your account')+'</p><form id="auth-form">'+(register?'<div class="field"><label for="name">Full Name</label><input id="name" name="name" autocomplete="name" maxlength="100" required placeholder="Enter your full name"></div>':'')+'<div class="field"><label for="email">Email</label><input type="email" id="email" name="email" autocomplete="email" required maxlength="254" placeholder="Enter your email"></div><div class="field"><label for="password">Password</label><input type="password" id="password" name="password" autocomplete="'+(register?'new-password':'current-password')+'" required maxlength="128" '+(register?'minlength="8"':'')+' placeholder="'+(register?'At least 8 characters':'Enter your password')+'"></div>'+(register?'<div class="field"><label for="confirm">Confirm Password</label><input type="password" id="confirm" name="confirm" autocomplete="new-password" required placeholder="Confirm your password"></div>':'')+'<button class="primary" type="submit">'+(register?'Register':'Login')+'</button><p class="status" id="message" role="status" aria-live="polite"></p></form><p class="auth-footer">'+(register?'Already have an account? <a href="#login">Login</a>':'Don’t have an account? <a href="#register">Register</a>')+'</p></section></div></main>';
  const form=document.getElementById('auth-form'); const status=document.getElementById('message');
  if(notice){status.textContent=notice;status.classList.add('ok');}
  form.addEventListener('submit',async event=>{
    event.preventDefault(); const button=form.querySelector('button'); const fields=Object.fromEntries(new FormData(form));
    status.classList.remove('ok'); status.textContent='';
    if(register && fields.password!==fields.confirm){status.textContent='Passwords do not match.';return;}
    button.disabled=true;
    try {
      if(register){await api('/register','POST',{name:fields.name,email:fields.email,password:fields.password}); history.replaceState(null,'','#login'); auth('login','Registration successful. Please log in.');}
      else {const result=await api('/login','POST',{email:fields.email,password:fields.password});currentUser=result.user;location.hash='dashboard';}
    } catch(e){status.textContent=e.message;} finally{button.disabled=false;}
  });
}
function dashboard(view='dashboard') {
  if(!currentUser){location.hash='login';return;}
  app.innerHTML='<header class="topbar">'+brand+'<div class="profile"><span id="profile-name"></span><div class="avatar" id="avatar"></div></div></header><div class="layout"><nav class="sidebar" aria-label="Main navigation"><div class="nav-label">Workspace</div><button class="nav-button" data-view="dashboard">▦ Dashboard</button><button class="nav-button" data-view="users">♙ Users</button><button class="nav-button" data-view="settings">⚙ Profile</button><button class="nav-button logout" id="logout">↪ Logout</button></nav><main class="main"><section class="overview" id="content"></section></main></div>';
  document.getElementById('profile-name').textContent=currentUser.name;
  document.getElementById('avatar').textContent=currentUser.name[0].toUpperCase();
  app.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.addEventListener('click',()=>location.hash=b.dataset.view);});
  document.getElementById('logout').addEventListener('click',async()=>{try{await api('/logout','POST',{});currentUser=null;location.hash='login';}catch(e){alert(e.message);}});
  let content=document.getElementById('content');
  if(view==='settings'){
    content.innerHTML='<h1>Profile</h1><p class="muted">View your account information.</p><div class="panel"><p><strong>Name</strong></p><p id="setting-name"></p><p><strong>Email</strong></p><p id="setting-email"></p></div>';
    document.getElementById('setting-name').textContent=currentUser.name;document.getElementById('setting-email').textContent=currentUser.email;return;
  }
  content.innerHTML='<h1 id="heading"></h1><p class="muted">View account activity and your user record.</p>'+(view==='dashboard'?'<div class="stats"><div class="stat"><div class="stat-label">Total Users</div><div class="stat-value blue" id="total">—</div></div><div class="stat"><div class="stat-label">Active Users</div><div class="stat-value green" id="active">—</div></div><div class="stat"><div class="stat-label">Inactive Users</div><div class="stat-value red" id="inactive">—</div></div></div>':'')+'<section class="panel"><div class="panel-header"><h2>User record</h2><input type="search" class="search" id="search" aria-label="Search user record" placeholder="Search users..."></div><table><thead><tr><th>ID</th><th>Name</th><th>Status</th></tr></thead><tbody id="rows"></tbody></table><p class="note">For privacy, only your own account record is displayed. Active means a currently valid login session.</p><p class="status" id="message" role="status"></p></section>';
  document.getElementById('heading').textContent=view==='dashboard'?'Welcome, '+currentUser.name+'!':'Users';
  api('/dashboard').then(data=>{
    if(!content.isConnected)return;
    for(const key of ['total','active','inactive']){const el=document.getElementById(key);if(el)el.textContent=data[key];}
    const rows=document.getElementById('rows'), search=document.getElementById('search');
    function render(){
      rows.replaceChildren();
      const found=data.users.filter(u=>u.name.toLowerCase().includes(search.value.toLowerCase()));
      if(!found.length){const tr=rows.insertRow();const td=tr.insertCell();td.colSpan=3;td.textContent='No matching user.';td.className='empty';return;}
      for(const u of found){const tr=rows.insertRow();tr.insertCell().textContent=u.id.slice(0,8);tr.insertCell().textContent=u.name;const pill=document.createElement('span');pill.className='pill';pill.textContent=u.status;tr.insertCell().append(pill);}
    }
    search.addEventListener('input',render);render();
  }).catch(e=>{if(!content.isConnected)return;if(e.status===401){currentUser=null;location.hash='login';}else document.getElementById('message').textContent=e.message;});
}
function route(){
  const view=location.hash.slice(1);
  if(currentUser)dashboard(['users','settings'].includes(view)?view:'dashboard');
  else auth(view==='register'?'register':'login');
}
window.addEventListener('hashchange',route);
api('/me').then(result=>{currentUser=result.user;}).catch(()=>{}).finally(route);
