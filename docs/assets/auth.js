(function(){
'use strict';
var APP_URL='https://abdelrahman232.github.io/taj-misr-offer-studio/';
var SUPABASE_URL='https://inwsvucasolcngqcelpy.supabase.co';
var SUPABASE_KEY='sb_publishable_0SJcfhb7N6x9bX5ZfmTTTw_PIBc7mMd';
var gate=document.getElementById('tajAuthGate');
var form=document.getElementById('tajLoginForm');
var forgot=document.getElementById('tajForgotPassword');
var resetForm=document.getElementById('tajNewPasswordForm');
var registerForm=document.getElementById('tajRegisterForm');
var showRegister=document.getElementById('tajShowRegister');
var backLogin=document.getElementById('tajBackToLogin');
var msg=document.getElementById('tajAuthMessage');
var btn=document.getElementById('tajLoginButton');
var bar=document.getElementById('tajUserBar');
var label=document.getElementById('tajUserLabel');
var client=null;
function say(s){if(msg)msg.textContent=s||'';}
function showApp(user){
 document.body.classList.add('taj-auth-ok');
 if(window.TAJ_PLAY_POST_LOGIN_INTRO) window.TAJ_PLAY_POST_LOGIN_INTRO();
 document.body.classList.remove('taj-auth-pending');
 if(gate)gate.hidden=true;
 if(bar)bar.hidden=false;
 if(label)label.textContent=(user.email||'حساب الموظف');
}
function lockApp(){
 window.dispatchEvent(new CustomEvent('taj:logout'));
 document.body.classList.remove('taj-auth-ok');
 document.body.classList.add('taj-auth-pending');
 if(gate)gate.hidden=false;
 if(bar)bar.hidden=true;
}
async function verifyProfile(user){
 var result=await client.from('employee_profiles').select('role,is_active').eq('user_id',user.id).maybeSingle();
 if(result.error) throw new Error('تعذر التحقق من صلاحيات الحساب: '+result.error.message);
 if(!result.data) throw new Error('الحساب غير مضاف إلى قائمة موظفي Taj Misr. تواصل مع المدير.');
 if(result.data.is_active===false) throw new Error('هذا الحساب موقوف. تواصل مع المدير.');
 return result.data;
}
async function acceptSession(session){
 if(!session||!session.user){lockApp();return;}
 var profile=await verifyProfile(session.user);
 showApp(session.user);
 window.dispatchEvent(new CustomEvent('taj:profile',{detail:{user:session.user,profile:profile}}));
}
async function boot(){
 lockApp();
 if(!window.supabase||!window.supabase.createClient){say('تعذر تحميل خدمة تسجيل الدخول. حدّث الصفحة بعد قليل.');return;}
 client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 // Preserve recovery sessions returned from the email link; otherwise require explicit sign-in.
 var isRecovery=(window.location.hash||'').indexOf('type=recovery')!==-1;
 if(!isRecovery) await client.auth.signOut();
 lockApp();
 client.auth.onAuthStateChange(function(event,session){
  if(event==='PASSWORD_RECOVERY'){
   if(form)form.hidden=true;
   if(resetForm)resetForm.hidden=false;
   say('اكتب كلمة المرور الجديدة.');
   return;
  }
  if(event==='SIGNED_OUT'||!session){lockApp();return;}
  if(event==='SIGNED_IN'||event==='TOKEN_REFRESHED'){
   setTimeout(async function(){try{await acceptSession(session);}catch(e){await client.auth.signOut();say(e.message);}},0);
  }
 });
}
if(forgot)forgot.addEventListener('click',async function(){
 var email=document.getElementById('tajEmail').value.trim();
 if(!email){say('اكتب بريدك الإلكتروني أولاً.');document.getElementById('tajEmail').focus();return;}
 forgot.disabled=true;say('جاري إرسال رابط استعادة كلمة المرور...');
 try{
  var result=await client.auth.resetPasswordForEmail(email,{redirectTo:APP_URL});
  if(result.error)throw result.error;
  say('تم إرسال رابط الاستعادة إلى بريدك. افتح Gmail واضغط على الرابط.');
 }catch(err){say(err.message||'تعذر إرسال رابط الاستعادة.');}
 finally{forgot.disabled=false;}
});
if(resetForm)resetForm.addEventListener('submit',async function(e){
 e.preventDefault();var password=document.getElementById('tajNewPassword').value;
 say('جاري حفظ كلمة المرور...');
 try{var result=await client.auth.updateUser({password:password});if(result.error)throw result.error;
  await client.auth.signOut();if(resetForm)resetForm.hidden=true;if(form)form.hidden=false;
  history.replaceState(null,'',window.location.pathname);say('تم تغيير كلمة المرور. سجل الدخول بالكلمة الجديدة.');
 }catch(err){say(err.message||'تعذر تغيير كلمة المرور.');}
});
if(showRegister)showRegister.addEventListener('click',function(){form.hidden=true;resetForm.hidden=true;registerForm.hidden=false;say('');});
if(backLogin)backLogin.addEventListener('click',function(){registerForm.hidden=true;resetForm.hidden=true;form.hidden=false;say('');});
if(registerForm)registerForm.addEventListener('submit',async function(e){
 e.preventDefault();
 var name=document.getElementById('tajRegName').value.trim();
 var email=document.getElementById('tajRegEmail').value.trim();
 var phone=document.getElementById('tajRegPhone').value.trim();
 var job=document.getElementById('tajRegTitle').value.trim();
 var password=document.getElementById('tajRegPassword').value;
 var confirm=document.getElementById('tajRegConfirm').value;
 if(password!==confirm){say('كلمتا المرور غير متطابقتين.');return;}
 var rb=document.getElementById('tajRegisterButton');rb.disabled=true;say('جاري إنشاء طلب الحساب...');
 try{
  var result=await client.auth.signUp({email:email,password:password,options:{emailRedirectTo:APP_URL,data:{full_name:name,phone:phone,job_title:job,account_type:'employee',approval_status:'pending'}}});
  if(result.error)throw result.error;
  registerForm.hidden=true;form.hidden=false;
  document.getElementById('tajEmail').value=email;
  say('تم إرسال طلب إنشاء الحساب. راجع بريدك لتأكيده، وسيظل الدخول موقوفًا حتى يضيف المدير حسابك ويوافق عليه.');
 }catch(err){say(err.message||'تعذر إنشاء الحساب.');}
 finally{rb.disabled=false;}
});
if(form)form.addEventListener('submit',async function(e){
 e.preventDefault();say('جاري التحقق من الحساب...');btn.disabled=true;
 try{
  var auth=await client.auth.signInWithPassword({email:document.getElementById('tajEmail').value.trim(),password:document.getElementById('tajPassword').value});
  if(auth.error)throw auth.error;
  await acceptSession(auth.data.session);
 }catch(err){say(err.message||'تعذر تسجيل الدخول. راجع البريد وكلمة المرور.');}
 finally{btn.disabled=false;}
});
var signOut=document.getElementById('tajSignOut');
if(signOut)signOut.addEventListener('click',async function(){if(client)await client.auth.signOut();lockApp();});
boot();
})();