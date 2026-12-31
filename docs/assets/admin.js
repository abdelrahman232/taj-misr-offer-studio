(function(){'use strict';
var panel=document.getElementById('tajAdminPanel');if(!panel)return;
var rows=document.getElementById('tajStaffRows'),message=document.getElementById('tajAdminMessage'),
    total=document.getElementById('tajStaffTotal'),pending=document.getElementById('tajStaffPending'),active=document.getElementById('tajStaffActive'),
    invitesBox=document.getElementById('tajInvites'),inviteList=document.getElementById('tajInviteList'),
    currentUser=null,client=null,employees=[];
var labels={admin:'المدير الرئيسي',manager:'مدير فريق',sales:'موظف مبيعات',viewer:'مشاهدة فقط'};
var SUPABASE_URL='https://inwsvucasolcngqcelpy.supabase.co';
var SUPABASE_KEY='sb_publishable_0SJcfhb7N6x9bX5ZfmTTTw_PIBc7mMd';

function say(t){if(message)message.textContent=t||'';}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function friendly(err){
  var m=String((err&&(err.message||err.error_description||err.details))||'');
  var low=m.toLowerCase();
  if(/could not find the function|does not exist|schema cache|pgrst202|42883/.test(low))
    return 'لوحة الإدارة محتاجة خطوة إعداد واحدة في Supabase: شغّل ملف docs/admin-control-setup.sql من SQL Editor، وبعدها اعمل تحديث للصفحة.';
  if(/taj_admin_set_password|taj_admin_delete_employee/.test(low))
    return 'الإجراء ده محتاج تفعيل في Supabase أولًا: شغّل ملف docs/admin-accounts-v4.sql من SQL Editor.';
  if(/permission denied|غير مصرح|not authorized|42501/.test(low))
    return 'الحساب اللي داخل بيه مش مدير مفعّل، فمش مسموح له بده.';
  if(/failed to fetch|network|load failed/.test(low)) return 'النت قطع. راجع الاتصال وحاول تاني.';
  return m||'حصل خطأ غير معروف.';
}
function statusOf(x){
  if(x.approval==='declined') return {cls:'declined',text:'مرفوض'};
  if(x.is_active===true) return {cls:'active',text:'مفعّل'};
  if(x.approval==='pending'||!x.approval) return {cls:'pending',text:'بانتظار الموافقة'};
  return {cls:'off',text:'موقوف'};
}
function render(){
  var list=Array.isArray(employees)?employees:[];
  var pend=list.filter(function(x){return x.is_active!==true && x.approval!=='declined';}).length;
  if(total)total.textContent=list.length;
  if(pending)pending.textContent=pend;
  if(active)active.textContent=list.filter(function(x){return x.is_active===true;}).length;
  if(!rows)return;
  if(!list.length){rows.innerHTML='<tr><td colspan="6">لا يوجد موظفون مسجلون حتى الآن.</td></tr>';return;}
  rows.innerHTML=list.map(function(x){
    var mine=currentUser&&x.user_id===currentUser.id;
    var isAdmin=x.role==='admin';
    var guarded=isAdmin||mine;
    var st=statusOf(x);
    var roleCell=isAdmin
      ? '<span class="taj-admin-status">'+labels.admin+'</span>'
      : '<select data-role="'+esc(x.user_id)+'">'+['manager','sales','viewer'].map(function(k){
          return '<option value="'+k+'" '+((x.role||'sales')===k?'selected':'')+'>'+labels[k]+'</option>';}).join('')+'</select>';
    var acts=[];
    if(guarded){acts.push('<span>محمي</span>');}
    else{
      if(x.is_active!==true && x.approval!=='declined'){acts.push('<button data-action="approve" data-id="'+esc(x.user_id)+'">موافقة وتفعيل</button>');}
      if(x.approval!=='declined'){acts.push('<button data-action="decline" data-id="'+esc(x.user_id)+'">رفض</button>');}
      if(x.is_active===true){acts.push('<button data-action="deactivate" data-id="'+esc(x.user_id)+'">إيقاف</button>');}
      if(x.is_active!==true && x.approval==='declined'){acts.push('<button data-action="approve" data-id="'+esc(x.user_id)+'">إعادة التفعيل</button>');}
      if(x.is_active!==true && x.approval==='approved'){acts.push('<button data-action="activate" data-id="'+esc(x.user_id)+'">تفعيل</button>');}
      acts.push('<button data-action="save-role" data-id="'+esc(x.user_id)+'">حفظ الصلاحية</button>');
      acts.push('<button data-action="password" data-id="'+esc(x.user_id)+'" data-mail="'+esc(x.email||'')+'">تغيير كلمة السر</button>');
      acts.push('<button data-action="delete" data-id="'+esc(x.user_id)+'" data-mail="'+esc(x.email||'')+'" class="taj-danger">حذف الحساب</button>');
    }
    return '<tr><td data-label="الموظف"><strong>'+esc(x.full_name||'موظف Taj Misr')+'</strong></td>'+
      '<td data-label="البريد" dir="ltr">'+esc(x.email)+'</td>'+
      '<td data-label="المسمى">'+esc(x.job_title||'—')+'</td>'+
      '<td data-label="الصلاحية">'+roleCell+'</td>'+
      '<td data-label="الحالة"><span class="taj-admin-status '+st.cls+'">'+st.text+'</span></td>'+
      '<td data-label="الإجراء"><div class="taj-admin-actions">'+acts.join('')+'</div></td></tr>';
  }).join('');
}
function renderInvites(list){
  if(!invitesBox||!inviteList)return;
  list=Array.isArray(list)?list:[];
  if(!list.length){invitesBox.hidden=true;inviteList.innerHTML='';return;}
  invitesBox.hidden=false;
  inviteList.innerHTML=list.map(function(i){
    var used=!!i.used_at;
    return '<li><span class="taj-inv-mail" dir="ltr">'+esc(i.email)+'</span>'+
      '<span>'+esc(i.full_name||'—')+'</span>'+
      '<span>'+esc(labels[i.role]||i.role||'—')+'</span>'+
      '<span class="taj-admin-status '+(used?'active':'pending')+'">'+(used?'سجّل ودخل':'بانتظار التسجيل')+'</span>'+
      (used?'<span></span>':'<button type="button" data-revoke="'+esc(i.email)+'">إلغاء</button>')+'</li>';
  }).join('');
}
async function load(){
  if(!client)return;
  say('جاري تحميل قائمة الموظفين…');
  var r=await client.rpc('taj_admin_list_employees');
  if(r.error){employees=[];render();if(invitesBox)invitesBox.hidden=true;say(friendly(r.error));return;}
  employees=r.data||[];render();
  var ri=await client.rpc('taj_admin_list_invites');
  renderInvites(ri.error?[]:(ri.data||[]));
  say('تم تحديث القائمة.');
}
async function act(id,action,select){
  say('جاري حفظ التغيير…');
  var args={p_user_id:id};
  if(action==='approve'){args.p_is_active=true;args.p_approval='approved';if(select)args.p_role=select.value;}
  else if(action==='decline'){args.p_is_active=false;args.p_approval='declined';}
  else if(action==='activate'){args.p_is_active=true;}
  else if(action==='deactivate'){args.p_is_active=false;}
  else if(action==='save-role'){if(select)args.p_role=select.value;}
  var r=await client.rpc('taj_admin_update_employee',args);
  if(r.error){say(friendly(r.error));return;}
  await load();
}
/* ---- change password / delete account: owner only, enforced again on the server ---- */
var modal=document.getElementById('tajAcctModal'),mTitle=document.getElementById('tajAcctTitle'),
    mBody=document.getElementById('tajAcctBody'),mOk=document.getElementById('tajAcctOk'),
    mCancel=document.getElementById('tajAcctCancel'),pending=null;
function openModal(o){ if(!modal)return; mTitle.textContent=o.title||''; mBody.innerHTML=o.body||'';
  mOk.textContent=o.ok||'تم'; mOk.hidden=!!o.okHidden; mOk.classList.toggle('taj-danger',!!o.danger);
  mCancel.textContent=o.cancel||'إلغاء'; mCancel.hidden=!!o.cancelHidden;
  pending=o.onOk||null; modal.hidden=false; document.body.classList.add('taj-modal-open'); }
function closeModal(){ if(!modal)return; modal.hidden=true; document.body.classList.remove('taj-modal-open'); mBody.innerHTML=''; pending=null; }
if(mOk)mOk.addEventListener('click',async function(){ if(typeof pending==='function'){ var fn=pending; pending=null; mOk.disabled=true; try{ await fn(); } finally { mOk.disabled=false; } } else { closeModal(); } });
if(mCancel)mCancel.addEventListener('click',closeModal);
if(modal)modal.addEventListener('click',function(e){ if(e.target===modal)closeModal(); });
function genPassword(){
  var abc='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', out='';
  var b=new Uint8Array(16); (window.crypto||window.msCrypto).getRandomValues(b);
  for(var i=0;i<16;i++){ out+=abc[b[i]%abc.length]; if(i===5||i===11) out+='-'; }
  return out+'!7';
}
function copyText(t){
  if(navigator.clipboard&&navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
  return new Promise(function(res,rej){ try{ var ta=document.createElement('textarea'); ta.value=t; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); res(); }catch(e){ rej(e); } });
}
async function changePassword(id,mail){
  say('جاري تغيير كلمة السر…');
  var pw=genPassword();
  var r=await client.rpc('taj_admin_set_password',{p_user_id:id,p_password:pw});
  if(r.error){ say(friendly(r.error)); return; }
  var msg='الإيميل: '+mail+'\nكلمة السر: '+pw;
  openModal({
    title:'كلمة سر جديدة',
    body:'<p class="taj-acct-lead">ابعت الرسالة دي للموظف، وخلّيه يغيّرها بعد أول دخول.</p>'+
         '<div class="taj-acct-line"><span>الإيميل</span><b dir="ltr">'+esc(mail)+'</b></div>'+
         '<div class="taj-acct-line"><span>كلمة السر</span><b dir="ltr" class="taj-acct-pw">'+esc(pw)+'</b></div>'+
         '<button type="button" class="taj-copy" id="tajCopyPw">نسخ الرسالة</button>'+
         '<p class="taj-acct-note">الكلمة دي بتظهر مرة واحدة بس. لو ضاعت، اعمل واحدة جديدة من نفس الزرار.</p>',
    ok:'تم', cancelHidden:true
  });
  var cp=document.getElementById('tajCopyPw');
  if(cp)cp.addEventListener('click',function(){ copyText(msg).then(function(){ cp.textContent='تم النسخ ✓'; }).catch(function(){ cp.textContent='حدد الكلمة وانسخها يدويًا'; }); });
  say('تم تغيير كلمة السر.');
  await load();
}
function deleteAccount(id,mail){
  openModal({
    title:'حذف الحساب',
    body:'<p class="taj-acct-lead">هيتحذف حساب <b dir="ltr">'+esc(mail)+'</b> نهائيًا:</p>'+
         '<ul class="taj-acct-list"><li>بيانات الحساب وصلاحياته</li><li>كل جلساته المفتوحة، وهيتطرد من التطبيق فورًا</li><li>الطلبات المرتبطة بالإيميل ده</li></ul>'+
         '<p class="taj-acct-note">الإيميل يرجع فاضي، فتقدر تعمل له حساب جديد من نفس الإيميل بعد كده. الحذف مش بيترجع.</p>',
    ok:'حذف نهائي', danger:true, cancel:'إلغاء',
    onOk:async function(){
      say('جاري حذف الحساب…');
      var r=await client.rpc('taj_admin_delete_employee',{p_user_id:id});
      closeModal();
      if(r.error){ say(friendly(r.error)); return; }
      say('تم حذف الحساب. تقدر تعمل له حساب جديد.');
      await load();
    }
  });
}
panel.addEventListener('click',async function(e){
  var b=e.target.closest('button[data-action]');
  if(b){
    var id=b.dataset.id,action=b.dataset.action;
    if(!id)return;
    if(action==='password'){ b.disabled=true; try{ await changePassword(id,b.dataset.mail||''); } finally { b.disabled=false; } return; }
    if(action==='delete'){ deleteAccount(id,b.dataset.mail||''); return; }
    var sel=panel.querySelector('select[data-role="'+id+'"]');
    b.disabled=true;
    try{await act(id,action,sel);}finally{b.disabled=false;}
    return;
  }
  var rv=e.target.closest('button[data-revoke]');
  if(rv){
    rv.disabled=true;
    say('جاري إلغاء الحساب…');
    var rr=await client.rpc('taj_admin_revoke_invite',{p_email:rv.dataset.revoke});
    if(rr.error){say(friendly(rr.error));rv.disabled=false;return;}
    await load();
  }
});
var submit=document.getElementById('tajNewSubmit');
if(submit)submit.addEventListener('click',async function(){
  var name=(document.getElementById('tajNewName')||{}).value||'';
  var email=(document.getElementById('tajNewEmail')||{}).value||'';
  var phone=(document.getElementById('tajNewPhone')||{}).value||'';
  var title=(document.getElementById('tajNewTitle')||{}).value||'';
  var role=(document.getElementById('tajNewRole')||{}).value||'sales';
  if(!email.trim()){say('اكتب البريد الإلكتروني للموظف.');return;}
  submit.disabled=true;say('جاري إنشاء الحساب…');
  var r=await client.rpc('taj_admin_invite_employee',{p_email:email.trim(),p_full_name:name.trim(),p_phone:phone.trim(),p_job_title:title.trim(),p_role:role});
  submit.disabled=false;
  if(r.error){say(friendly(r.error));return;}
  say(r.data||'تم إنشاء الحساب.');
  ['tajNewName','tajNewEmail','tajNewPhone','tajNewTitle'].forEach(function(id){var el=document.getElementById(id);if(el)el.value='';});
  await load();
});
if(document.getElementById('tajAdminRefresh'))document.getElementById('tajAdminRefresh').addEventListener('click',load);
panel.addEventListener('change',function(e){if(e.target.matches('select[data-role]'))say('اضغط «حفظ الصلاحية» لتأكيد التعديل.');});
window.addEventListener('taj:profile',function(e){
  currentUser=e.detail.user;
  var p=e.detail.profile;
  var admin=!!p&&(p.role==='admin'||p.role==='Owner'||(p.permissions&&p.permissions.employees===true))&&p.is_active===true;
  panel.hidden=true;
  if(admin){
    if(!client)client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
    load();
  }
});
window.addEventListener('taj:logout',function(){panel.hidden=true;currentUser=null;employees=[];if(modal&&!modal.hidden)closeModal();});
})();
