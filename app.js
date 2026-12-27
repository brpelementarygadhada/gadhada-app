const $=s=>document.querySelector(s), view=$('#view');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let token=localStorage.getItem('token'), D=null, DM=new Map();
const toast=m=>{const t=$('#toast');t.textContent=m;t.className='show';clearTimeout(t.h);t.h=setTimeout(()=>t.className='',3000)};
async function api(action,data={}){
  if(!navigator.onLine){toast('No internet');throw new Error('offline')}
  document.body.classList.add('busy');
  try{
    const r=await (await fetch(API_URL,{method:'POST',body:JSON.stringify({action,token,...data})})).json();
    if(!r.ok){if(r.error==='LOGIN')logout();else toast(r.error);throw new Error(r.error)}
    return r.data;
  }catch(e){if(e instanceof TypeError||e instanceof SyntaxError)toast('Cannot reach the server. Try again.');throw e}
  finally{document.body.classList.remove('busy')}
}
function use(d){D=d;DM=new Map(d.status.map(s=>[s.item+s.school,s.time]));render()}
const load=async()=>use(await api('data'));
function logout(){token=D=null;localStorage.removeItem('token');history.replaceState(null,'','#login');render()}
const go=h=>location.hash=h;
const role=()=>D.me.role, boss=()=>role()==='admin'||role()==='cluster';
const when=s=>s?s.replace('T',' '):'';
const cname=c=>D.clusters[c]||c;
const TASK=['form','sheet','file'], ICON={form:'📝',sheet:'📊',file:'📎'};
const has=(l,v)=>!l||l.split('|').includes(v);
const fits=(i,p)=>(!i.cluster||i.cluster===p.cluster)&&(p.role==='cluster'||(has(i.cats,p.category)&&has(i.mgmts,p.management)));
const aud=i=>(i.aud||'school').split('|');
const targets=i=>D.people.filter(p=>aud(i).includes(p.role)&&fits(i,p));
const done=(i,u)=>DM.get(i+u);
const mine=i=>aud(i).includes(role());
const manages=i=>boss()||(role()==='school'&&aud(i).includes('teacher'));
const tasks=()=>D.items.filter(i=>TASK.includes(i.type));
const pending=()=>tasks().filter(i=>mine(i)&&!i.closed&&!done(i.id,D.me.id)).length;
const del=i=>i.mine?`<button class="ghost" onclick="delItem('${i.id}')">Delete</button>`:'';
const files=(item,user)=>D.uploads.filter(f=>f.item===item&&f.user===user).map(f=>`<button class="ghost" onclick="download('${esc(f.file)}')">⬇ ${esc(f.name)}</button>`).join('');

function card(i){
  const me=mine(i), ok=me&&done(i.id,D.me.id), m=manages(i), t=m?targets(i):[], n=t.filter(s=>done(i.id,s.id)).length;
  return `<div class="card task ${ok?'done':i.closed?'late':''}" data-s="${i.closed?'closed':ok?'filled':'pending'}"><b>${ICON[i.type]} ${esc(i.title)}</b><small>For ${aud(i).join(', ')} | ${i.end?(i.closed?'Closed ':'Last date ')+when(i.end):'No last date'}${me?(ok?' | ✅ Filled':' | 🕒 Pending'):''}</small>
  ${m?`<div class="bar"><i style="width:${t.length?n/t.length*100:0}%"></i></div><small>${n} of ${t.length} filled</small>`:''}
  <button onclick="go('item/${i.id}')">Open</button>${m?`<button class="alt" onclick="go('status/${i.id}')">Status</button>`:''}${del(i)}</div>`;
}
function show(k){document.querySelectorAll('.task').forEach(c=>c.hidden=k!=='all'&&c.dataset.s!==k);document.querySelectorAll('.chips button').forEach(b=>b.classList.toggle('alt',b.dataset.k===k))}
function embed(u){let m;
  if((m=u.match(/folders\/([\w-]+)/)))return `https://drive.google.com/embeddedfolderview?id=${m[1]}#grid`;
  if((m=u.match(/file\/d\/([\w-]+)/)))return `https://drive.google.com/file/d/${m[1]}/preview`;
  if(u.includes('/forms/'))return u+(u.includes('?')?'&':'?')+'embedded=true';
  return u}
const link=(u,t)=>`<a class="btn alt" target="_blank" rel="noopener" href="${esc(u)}">${t}</a>`;
const frame=(u,hide)=>`${hide?'':link(u,'Open in new tab')}<iframe src="${esc(embed(u))}"></iframe>`;
const menu=()=>[['home','🏠','Home'],['forms','📝','Forms'],['events','📅','Events'],['albums','📷','Albums'],boss()&&['add','➕','Add new'],role()==='admin'&&['news','📢','News'],role()==='admin'&&['passwords','👥','Users'],['profile','👤','Profile'],['account','🔒','Change password']].filter(Boolean);
const where=m=>m.role==='teacher'?D.schools[m.school]:m.role==='admin'?'Block office':m.role==='school'?cname(m.cluster):'Cluster';

const pages={
  home(){const today=new Date().toLocaleDateString('en-CA'), ev=D.items.filter(i=>i.type==='event'&&i.date>=today).sort((x,y)=>x.date.localeCompare(y.date)).slice(0,3);
    const stat=(n,t,h)=>`<a href="#${h}"><span>${n}</span>${t}</a>`;
    return `<div class="hero"><h2>Welcome, ${esc(D.me.name)}</h2><p>${esc(where(D.me))}</p></div>
    ${D.me.mobile?'':`<div class="card late">Add your mobile number and email.<br><button onclick="go('profile')">Complete profile</button></div>`}
    <div class="tiles">${role()==='admin'?stat(D.people.filter(p=>p.role==='school').length,'Schools','passwords')+stat(D.people.filter(p=>p.role==='teacher').length,'Teachers','passwords'):stat(pending(),'Pending','forms')}${stat(tasks().filter(i=>!i.closed).length,'Open forms','forms')}${stat(ev.length,'Coming events','events')}</div>
    ${ev.map(e=>`<div class="card"><b>📅 ${esc(e.title)}</b><small>${esc(e.date)}</small></div>`).join('')}`},
  news(){if(role()!=='admin')return 'Not allowed';
    return `<h2>News ticker</h2><div class="card"><input id="nt" maxlength="200" placeholder="Write the news"><button onclick="addNews()">Add news</button></div>`+D.items.filter(i=>i.type==='news').map(n=>`<div class="card">${esc(n.title)}<br>${del(n)}</div>`).join('')},
  profile(){const m=D.me;return `<h2>Profile</h2><div class="card">Login ID<input value="${esc(m.id)}" disabled>Name<input id="pn" value="${esc(m.name)}">Mobile<input id="pm" type="tel" inputmode="numeric" maxlength="10" value="${esc(m.mobile)}">Email<input id="pe" type="email" value="${esc(m.email)}">
    <small>${esc(m.role)} | ${esc(where(m))} ${esc(m.category)} ${esc(m.management)}</small><button onclick="saveProfile()">Save profile</button></div>`},
  forms(){return `<h2>Forms, sheets and uploads</h2><div class="chips">${['all','pending','filled','closed'].map(k=>`<button class="ghost ${k==='all'?'alt':''}" data-k="${k}" onclick="show('${k}')">${k}</button>`).join('')}</div>${tasks().map(card).join('')||'<p>Nothing to fill now.</p>'}`},
  item(id){const i=D.items.find(x=>x.id===id);if(!i)return 'Not found';
    const me=mine(i), head=`<h2>${esc(i.title)}</h2>`;
    if(i.type==='file')return head+(me&&!i.closed?`<div class="card">Choose a file (PDF, photo, Word, Excel; up to 5 MB)<input type="file" id="f" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"><button onclick="upload('${id}')">Upload</button></div>`:'')+(i.url?link(i.url,'Download format'):'')+`<div>${files(id,D.me.id)}</div>`;
    if(i.type==='sheet'){if(!me&&!i.mine)return head+'<p>Tap Status on the Forms page to see who has filled it.</p>';
      setTimeout(()=>loadRow(id));return head+(i.mine?link(i.url,'Open in Google Sheets'):'')+'<div class="card" id="sheetrow">Loading…</div>';}
    if(i.type==='form'&&me&&!i.closed&&i.source&&!i.ext){setTimeout(()=>loadForm(id));
      return head+`<button class="ghost" onclick="answers('${id}')">What I filled</button><div id="ans"></div><div id="gform"><div class="card">Loading form…</div></div>`;}
    const tools=me?`${i.closed?'':`<button onclick="mark('${id}')">✅ I have filled it</button>`}${i.source||i.type==='sheet'?`<button class="ghost" onclick="answers('${id}')">What I filled</button>`:''}<div id="ans"></div>`:'';
    if(!i.url)return head+'<p>This is closed.</p>'+tools;
    const u=i.url.replace(/\{ID\}|%7BID%7D/g,encodeURIComponent(D.me.id));
    return head+tools+(i.ext?`<p>This form uploads files. It opens in Google; sign in with a Google account.</p>${link(u,'Open form')}`:frame(u,!i.mine))},
  status(id){const i=D.items.find(x=>x.id===id);if(!i)return 'Not found';
    const t=targets(i), pend=t.filter(s=>!done(id,s.id)).length;
    return `<h2>${esc(i.title)}</h2><p>✅ ${t.length-pend} filled, 🕒 ${pend} pending</p>
    ${i.type==='file'?'':`<button onclick="sync('${id}')">Check responses</button>`}<button class="alt" onclick="csv('${id}')">Excel (CSV)</button><button class="ghost" onclick="remind('${id}')">WhatsApp reminder</button>
    <input placeholder="Search name, ID or school" oninput="filter(this.value)">`+
    [...new Set(t.map(s=>s.cluster))].sort().map(c=>{const g=t.filter(s=>s.cluster===c);
      return `<details class="card"><summary><b>${esc(cname(c))}: ${g.filter(s=>done(id,s.id)).length}/${g.length}</b></summary>${g.map(s=>`<div class="row">${done(id,s.id)?'✅':'🕒'} ${esc(s.name)}<small>${esc(s.id)}${s.role==='teacher'?' | '+esc(D.schools[s.school]):s.role==='cluster'?' | cluster login':''} ${when(done(id,s.id))}</small>${files(id,s.id)}</div>`).join('')}</details>`}).join('')},
  events(){const l=D.items.filter(i=>i.type==='event').sort((a,b)=>a.date.localeCompare(b.date)), today=new Date().toLocaleDateString('en-CA');
    const show=(h,a)=>`<h2>${h}</h2>`+(a.map(e=>`<div class="card"><b>📅 ${esc(e.title)}</b><small>${esc(e.date)} | ${esc(e.level)} level ${esc(cname(e.cluster))}</small><button onclick="go('album/${e.id}')">Photos</button>${del(e)}</div>`).join('')||'<p>No events.</p>');
    return show('Upcoming events',l.filter(e=>e.date>=today))+show('Past events',l.filter(e=>e.date<today).reverse())},
  albums(){return '<h2>Albums by event</h2>'+(D.items.filter(i=>i.type==='event').map(e=>`<div class="card"><b>📷 ${esc(e.title)}</b><small>${D.items.filter(a=>a.eventId===e.id).length} albums</small><button onclick="go('album/${e.id}')">View</button></div>`).join('')||'<p>No events yet.</p>')},
  album(id){const e=D.items.find(x=>x.id===id);if(!e)return 'Not found';
    const can=role()===e.level||(role()==='admin'&&e.level!=='school');
    return `<h2>${esc(e.title)}</h2>${can?`<div class="card"><input id="al" placeholder="Google Drive folder link"><button onclick="addAlbum('${id}')">Add album</button></div>`:''}`+D.items.filter(a=>a.eventId===id).map(a=>`<div class="card"><b>${esc(a.title)}</b>${del(a)}<br>${frame(a.url)}</div>`).join('')},
  add(){if(!boss())return 'Not allowed';
    const ck=(n,a)=>a.map(v=>`<label class="ck"><input type="checkbox" name="${n}" value="${esc(v)}"> ${esc(v)}</label>`).join('');
    return `<h2>Add new</h2><div class="card">Type<select id="type"><option value="form">Google Form</option><option value="sheet">Google Sheet</option><option value="file">File upload in app</option><option value="event">Event</option></select>
    <p>Who fills it</p>${(role()==='admin'?['cluster','school','teacher']:['school','teacher']).map(v=>`<label class="ck"><input type="checkbox" name="aud" value="${v}" ${v==='school'?'checked':''}> ${v}</label>`).join('')}<br>
    Title<input id="title">Link (form, sheet, or upload format)<input id="url" placeholder="{ID} in a pre-filled link adds the login ID">
    Form edit link (to read answers)<input id="source"><label class="ck"><input type="checkbox" id="ext"> This Google Form has a file upload question</label>
    <br>Last date and time<input type="datetime-local" id="end">Event date<input type="date" id="date">Event level (who adds photos)<select id="level">${role()==='admin'?'<option>block</option>':''}<option>cluster</option><option>school</option></select>
    <p>School category (none ticked = all)</p>${ck('cats',D.cats)}<p>School management, SchMgt (none ticked = all)</p>${[...new Set([...Object.values(MGT),...D.mgmts])].map(v=>{const c=Object.keys(MGT).find(k=>MGT[k]===v);return `<label class="ck"><input type="checkbox" name="mgmts" value="${esc(v)}"> ${c?c+' - ':''}${esc(v)}</label>`}).join('')}<br><button onclick="save()">Publish</button></div>`},
  passwords(){if(role()!=='admin')return 'Not allowed';setTimeout(()=>users(''));
    return `<h2>Users and passwords</h2><button class="alt" onclick="allDetails()">Download all details (CSV)</button><input placeholder="Search name or ID" oninput="users(this.value)"><div id="ul"></div>
    <h2>Update school or teacher data</h2><div class="card">Data<select id="kind"><option value="school">Schools and clusters</option><option value="teacher">Teachers</option></select>
    <button class="ghost" onclick="exportList()">Download current list</button><br>Excel or CSV file<input type="file" id="imp" accept=".xlsx,.xls,.csv">
    <label class="ck"><input type="checkbox" id="rep"> My file is the full list: remove anyone not in it</label><br><button onclick="importList()">Upload and update</button></div>`},
  account(){return `<h2>Change password</h2>${D.me.mustChange?'<p>Set a new password to continue.</p>':''}<div class="card">Old password<input type="password" id="old">New password<input type="password" id="pw"><button onclick="changePw()">Save password</button></div><button class="ghost" onclick="logout()">Log out</button>`}
};
function users(v){v=v.toLowerCase();
  $('#ul').innerHTML=D.accounts.filter(u=>v?(u.id+' '+u.name).toLowerCase().includes(v):u.reset).slice(0,40).map(u=>`<div class="card ${u.reset?'late':''}"><b>${esc(u.name)}</b><small>${esc(u.id)} ${esc(u.role)} ${u.reset?'| asked for reset':''}</small>${u.mobile?`<a href="tel:${esc(u.mobile)}">📞 ${esc(u.mobile)}</a> `:''}${u.email?`<a href="mailto:${esc(u.email)}">✉️ ${esc(u.email)}</a>`:''}<br><button class="ghost" data-p="${esc(u.password)}" onclick="this.textContent=this.dataset.p">Show</button><button onclick="setpw('${esc(u.id)}')">Change</button></div>`).join('')||'<p>Search to find a user. Reset requests show here.</p>'}
const CAT={"1": "Primary only with grades 1 to 5", "10": "Higher Secondary with grades 9 to 12", "11": "Higher Sec. only with grades 11 & 12", "12": "Pre-Primary Only", "2": "Upper Primary with grades 1 to 8", "3": "Higher Secondary with grades 1 to 12 ", "6": "Secondary with grades 1 to 10", "8": "Secondary only with grades 9 & 10"}, MGT={"1": "Department of Education", "13": "RMSA School", "2": "Tribal Welfare Department", "3": "Local Body", "4": "Government Aided", "5": "Private Unaided"};
const sheetLib=()=>window.XLSX?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=ok;s.onerror=()=>{toast('Could not load the Excel reader');no()};document.head.append(s)});
// Only these columns leave the device; other columns in the file are ignored
function mapRow(row,kind){const r={};for(const k in row)r[k.toLowerCase().replace(/[^a-z]/g,'')]=String(row[k]).trim();
  const g=(...k)=>k.map(x=>r[x]).find(Boolean)||'';
  if(kind==='teacher')return{id:g('teachercode','tchcd'),name:g('name','tchname'),school:g('schoolid','schcd')};
  return{id:g('schoolid','schcd'),name:g('name','school','schname'),cluster:g('clusterid','clucd'),clusterName:g('clustername','cluster','cluname'),
    category:g('category','schcatdesc')||CAT[g('schcat')]||'',management:g('management','schmgtdesc')||MGT[g('schmgt')]||''}}
function readList(data,type,kind){const w=XLSX.read(data,{type,raw:true});
  const l=XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]],{defval:'',raw:true}).map(r=>mapRow(r,kind));
  return kind==='school'?[...new Map(l.map(x=>[x.id,x])).values()]:l}
async function importList(){const f=$('#imp').files[0],kind=$('#kind').value,replace=$('#rep').checked;if(!f)return toast('Choose a file first');
  await sheetLib();const csvFile=/\.csv$/i.test(f.name);
  const list=readList(csvFile?await f.text():await f.arrayBuffer(),csvFile?'string':'array',kind);
  if(!confirm(`Update ${list.length} ${kind}s?${replace?' Others will be REMOVED.':''}`))return;
  const n=await api('import',{kind,list,replace});await load();toast(n+' rows updated')}
async function exportList(){const kind=$('#kind').value;await sheetLib();
  const rows=D.people.filter(p=>p.role===kind).map(p=>kind==='teacher'?{TeacherCode:p.id,Name:p.name,SchoolId:p.school}:
    {SchoolId:p.id,Name:p.name,ClusterId:p.cluster,ClusterName:cname(p.cluster),Category:p.category,Management:p.management});
  const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.json_to_sheet(rows),kind);XLSX.writeFile(w,kind+'s.xlsx')}
function render(){
  const [p,id]=(location.hash.slice(1)||'home').split('/');
  document.body.classList.toggle('auth',!D);
  if(!D){view.innerHTML=token?'<div class="spin"></div><p class="mid"><button class="ghost" onclick="load()">Retry</button> <button class="ghost" onclick="logout()">Log in again</button></p>':
    `<div class="login"><img src="icon.png" alt=""><h1>BLOCK : GADHADA</h1><div class="card"><input id="uid" inputmode="numeric" placeholder="Block / Cluster / School / Teacher ID"><input id="upw" type="password" placeholder="Password" onkeydown="if(event.key==='Enter')login()"><button onclick="login()">Log in</button><button class="ghost" onclick="forgot()">Forgot password</button></div></div>`;return}
  const page=D.me.mustChange?'account':Object.hasOwn(pages,p)?p:'home';
  $('#menu').innerHTML=menu().map(([k,ic,n])=>`<a href="#${k}" class="${k===page?'on':''}" onclick="document.body.classList.remove('open')"><span>${ic}</span>${n}</a>`).join('')+'<a href="#login" onclick="event.preventDefault();document.body.classList.remove(\'open\');logout()"><span>🚪</span>Log out</a><small style="padding:10px 18px">Version 4</small>';
  $('#who').innerHTML=`<b>${esc(D.me.name)}</b><small>${esc(role())} | ${esc(D.me.id)}<br>${esc(where(D.me))}</small>`;
  const news=D.items.filter(i=>i.type==='news').map(n=>n.title).join('   ✦   '), tk=$('#ticker');
  if(tk.dataset.t!==news){tk.dataset.t=news;tk.textContent=news?'📢 '+news:'BLOCK : GADHADA';tk.style.animationDuration=Math.max(12,news.length/6)+'s'}
  view.innerHTML=pages[page](id);
  view.classList.remove('in');void view.offsetWidth;view.classList.add('in');
}
async function login(){const r=await api('login',{id:$('#uid').value.trim(),password:$('#upw').value});token=r.token;localStorage.setItem('token',token);history.replaceState(null,'','#home');use(r.data)}
async function forgot(){const id=$('#uid').value.trim();if(!id)return toast('Type your ID first');await api('forgot',{id});toast('Request sent to Block admin')}
async function changePw(){await api('password',{old:$('#old').value,pw:$('#pw').value});toast('Password changed');await load();go('home')}
async function setpw(id){const pw=prompt('New password for '+id);if(pw){await api('setpw',{id,pw});await load();toast('Password changed')}}
async function delItem(itemId){if(confirm('Delete this?')){await api('delete',{itemId});await load()}}
// Draws every heading row, keeping the sheet's merged cells
const table=(r,body)=>{const span=(y,x)=>{for(const g of r.merges)if(y>=g.r&&y<g.r+g.rs&&x>=g.c&&x<g.c+g.cs)return y===g.r&&x===g.c?` rowspan="${g.rs}" colspan="${g.cs}"`:null;return''};
  return `<div class="scroll"><table class="grid"><thead>${r.top.map((row,y)=>`<tr>${row.map((h,x)=>{const a=span(y,x);return a===null?'':`<th${a}>${esc(h)}</th>`}).join('')}</tr>`).join('')}</thead><tbody>${body}</tbody></table></div>`};
async function loadRow(itemId){const r=await api('row',{itemId}), box=$('#sheetrow');if(!box)return;
  if(r.all){box.innerHTML=`<input placeholder="Search" oninput="filter(this.value)">`+table(r,r.rows.map(x=>`<tr class="row">${x.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join(''));return}
  box.innerHTML=table(r,`<tr>${r.heads.map((h,i)=>`<td><input class="cell" data-i="${i}" aria-label="${esc(h)}" value="${esc(r.values[i])}" ${i===r.id||!r.open||!h?'readonly':''}></td>`).join('')}</tr>`)+(r.open?`<small>Slide the table sideways to see all columns.</small><br><button onclick="saveRow('${itemId}')">Save</button>`:'<p>This is closed.</p>')}
async function saveRow(itemId){const values=[];document.querySelectorAll('.cell').forEach(x=>values[x.dataset.i]=x.value);await api('saveRow',{itemId,values});toast('Saved');await load()}
function field(q){
  if(q.type==='SECTION_HEADER'||q.type==='PAGE_BREAK')return `<h2>${esc(q.title)}</h2><p>${esc(q.help)}</p>`;
  const n='q'+q.id, pick=(t,a)=>a.map(v=>`<label class="opt"><input type="${t}" name="${n}" value="${esc(v)}"> ${esc(v)}</label>`).join('');
  const box=q.type==='PARAGRAPH_TEXT'?`<textarea name="${n}" rows="4"></textarea>`:q.type==='MULTIPLE_CHOICE'?pick('radio',q.choices):q.type==='CHECKBOX'?pick('checkbox',q.choices):
    q.type==='SCALE'?pick('radio',Array.from({length:q.hi-q.lo+1},(_,k)=>q.lo+k)):q.type==='LIST'?`<select name="${n}"><option value="">Choose</option>${q.choices.map(v=>`<option>${esc(v)}</option>`).join('')}</select>`:
    `<input name="${n}" type="${q.type==='DATE'?'date':q.type==='TIME'?'time':'text'}" ${q.fixed?`value="${esc(q.fixed)}" readonly`:''}>`;
  return `<div class="card q" data-id="${q.id}" data-type="${q.type}"><b>${esc(q.title)}${q.req?' <span class="req">*</span>':''}</b><small>${esc(q.help)}</small>${box}</div>`}
async function loadForm(itemId){const r=await api('form',{itemId}), box=$('#gform'), i=D.items.find(x=>x.id===itemId);if(!box)return;
  if(!r){box.innerHTML=`<button onclick="mark('${itemId}')">✅ I have filled it</button>`+frame(i.url.replace(/\{ID\}|%7BID%7D/g,encodeURIComponent(D.me.id)),true);if(!/\{ID\}|%7BID%7D/.test(i.url))prefill(itemId);return}
  box.innerHTML=(r.filled?'<div class="card done">✅ You have already submitted. Submit again only to send a correction.</div>':'')+r.items.map(field).join('')+`<button onclick="sendForm('${itemId}')">Submit</button>`}
async function sendForm(itemId){const answers={};document.querySelectorAll('.q').forEach(c=>{
    const all=[...c.querySelectorAll('[name]')], val=all.filter(x=>!['radio','checkbox'].includes(x.type)||x.checked).map(x=>x.value);
    answers[c.dataset.id]=c.dataset.type==='CHECKBOX'?val:val[0]||''});
  await api('submitForm',{itemId,answers});toast('Submitted');await load()}
async function prefill(itemId){const u=await api('prefill',{itemId}), f=document.querySelector('iframe');if(u&&f&&location.hash==='#item/'+itemId)f.src=embed(u)}
async function mark(itemId){await api('mark',{itemId});toast('Marked as filled');await load()}
async function sync(itemId){await api('sync',{itemId});await load()}
async function answers(itemId){const r=await api('answers',{itemId});
  $('#ans').innerHTML=r&&r.length?r.map(x=>`<div class="card">${x.map(([q,a])=>`<div class="row"><small>${esc(q)}</small>${esc(a)}</div>`).join('')}</div>`).join(''):'<p>No answers found for your ID.</p>'}
function upload(itemId){const f=$('#f').files[0];if(!f)return toast('Choose a file first');if(f.size>5e6)return toast('File must be under 5 MB');
  const r=new FileReader();r.onload=async()=>{await api('upload',{itemId,name:f.name,mime:f.type,data:r.result.split(',')[1]});toast('Uploaded');await load()};r.readAsDataURL(f)}
function saveBlob(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()}
async function download(file){const r=await api('download',{file});saveBlob(new Blob([Uint8Array.from(atob(r.data),c=>c.charCodeAt(0))],{type:r.mime}),r.name)}
async function save(){const item={};['type','title','url','source','end','date','level'].forEach(k=>item[k]=$('#'+k).value.trim());
  item.ext=$('#ext').checked?'yes':'';
  ['aud','cats','mgmts'].forEach(n=>item[n]=[...document.querySelectorAll(`[name=${n}]:checked`)].map(x=>x.value).join('|'));
  if(item.type==='event'&&!item.date)return toast('Choose the event date');
  await api('add',{item});await load();go(item.type==='event'?'events':'forms')}
async function addAlbum(eventId){await api('add',{item:{type:'album',eventId,title:D.me.name,url:$('#al').value.trim()}});await load()}
function filter(v){v=v.toLowerCase();document.querySelectorAll('.row').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(v));document.querySelectorAll('details').forEach(d=>d.open=!!v)}
const writeCsv=(rows,name)=>saveBlob(new Blob(['\ufeff'+rows.map(r=>r.map(c=>{c=String(c??'');if(/^[+\-@]|^=(?!"\d+"$)/.test(c))c="'"+c;return `"${c.replace(/"/g,'""')}"`}).join(',')).join('\n')]),name);
const idc=v=>v?'="'+v+'"':'';
function csv(id){const i=D.items.find(x=>x.id===id);
  writeCsv([['ID','Name','Role','School','Cluster','Status','Time'],...targets(i).map(s=>[idc(s.id),s.name,s.role,s.role==='teacher'?D.schools[s.school]:'',cname(s.cluster),done(id,s.id)?'Filled':'Pending',when(done(id,s.id))])],'status.csv')}
function allDetails(){const n=Object.fromEntries(D.accounts.map(u=>[u.id,u.name]));
  writeCsv([['ID','Role','Name','School','Cluster','Category','Management','Mobile','Email'],...D.accounts.map(u=>[idc(u.id),u.role,u.name,n[u.school]||'',cname(u.cluster),u.category,u.management,idc(u.mobile),u.email])],'all_details.csv')}
async function saveProfile(){await api('profile',{name:$('#pn').value,mobile:$('#pm').value,email:$('#pe').value});toast('Profile saved');await load()}
async function addNews(){const title=$('#nt').value.trim();if(!title)return toast('Write the news first');await api('add',{item:{type:'news',title}});await load()}
const drawer=()=>document.body.classList.toggle('open');
function remind(id){const i=D.items.find(x=>x.id===id),l=targets(i).filter(s=>!done(id,s.id)).map(s=>s.name);
  open('https://wa.me/?text='+encodeURIComponent(`${i.title}: ${l.length} pending\n${l.slice(0,60).join('\n')}${l.length>60?'\n...':''}`))}
const net=()=>{$('#offline').hidden=navigator.onLine;if(navigator.onLine&&token&&!D)load()};
addEventListener('online',net);addEventListener('offline',net);addEventListener('hashchange',()=>document.body.classList.remove('open'));addEventListener('hashchange',render);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
render();net();
