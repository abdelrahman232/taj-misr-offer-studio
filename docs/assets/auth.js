(function(){
'use strict';
var APP_URL='https://abdelrahman232.github.io/taj-misr-offer-studio/';
var SUPABASE_URL='https://inwsvucasolcngqcelpy.supabase.co';
var SUPABASE_KEY='sb_publishable_0SJcfhb7N6x9bX5ZfmTTTw_PIBc7mMd';
var gate=document.getElementById('tajGate'),loginForm=document.getElementById('tajLoginForm'),registerForm=document.getElementById('tajRegisterForm');
var resetForm=document.getElementById('tajNewPasswordForm'),message=document.getElementById('tajAuthMessage');
var loginButton=document.getElementById('tajLoginButton'),client=null,profile=null,currentUser=null;
function say(t){if(message)message.textContent=t||'';}
function showScreen(id){['tajIntro','tajLogin','tajDashboard'].forEach(function(x){var el=document.getElementById(x);if(el)el.classList.toggle('active',x===id);});}
function showLogin(){if(gate)gate.style.display='flex';showScreen('tajLogin');}
function showDashboard(){if(gate)gate.style.display='flex';showScreen('tajDashboard');}
function setOwnerEntries(show){['navEmployees','quickEmployees','mobileEmployees'].forEach(function(id){var el=document.getElementById(id);if(el)el.hidden=!show;});}
function lockApp(){document.body.classList.remove('taj-auth-ok','workspace-open');document.body.classList.add('taj-auth-pending');if(gate)gate.style.display='flex';showScreen('tajIntro');var p=document.getElementById('tajAdminPanel');if(p)p.hidden=true;setOwnerEntries(false);window.dispatchEvent(new CustomEvent('taj:logout'));}
function revealApp(user,p){currentUser=user;profile=p;document.body.classList.remove('taj-auth-pending');document.body.classList.add('taj-auth-ok');var admin=!!p&&p.role==='admin'&&p.is_active===true;setOwnerEntries(admin);var userName=document.querySelector('.lux-user b');if(userName)userName.textContent=p.full_name||user.email||'موظف Taj Misr';var job=document.querySelector('.lux-user small');if(job)job.textContent=p.job_title||({admin:'System Owner',manager:'Manager',sales:'Property Consultant',viewer:'Viewer'}[p.role]||'Taj Misr Staff');showDashboard();window.dispatchEvent(new CustomEvent('taj:profile',{detail:{user:user,profile:p}}));say('');}
var PROFILE_SELECTS=['role,is_active,full_name,job_title,permissions','role,is_active,full_name,permissions','role,is_active'];
function friendly(err){var m=String((err&&(err.message||err.error_description||err.msg))||'');var low=m.toLowerCase();
 if(/invalid login credentials|invalid_credentials|user not found/.test(low))return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
 if(/email not confirmed/.test(low))return 'لازم تأكد بريدك من الرسالة اللي وصلك الأول، وبعدها استنى موافقة المدير.';
 if(/rate limit|too many|security purposes/.test(low))return 'محاولات كتير في وقت قصير. استنى دقيقة وحاول تاني.';
 if(/failed to fetch|network|load failed/.test(low))return 'النت قطع. راجع الاتصال وحاول تاني.';
 if(/already registered|already exists/.test(low))return 'البريد ده متسجل قبل كده. سجل الدخول أو استرجع كلمة المرور.';
 if(/password should be|weak password|at least/.test(low))return 'كلمة المرور ضعيفة. اختار كلمة أقوى (8 أحرف على الأقل).';
 if(window.console&&console.warn)console.warn('auth error',err);
 return 'تعذر إكمال العملية. حاول تاني، ولو المشكلة فضلت كلم المدير.';}
async function fetchProfile(user){var last=null;
 for(var i=0;i<PROFILE_SELECTS.length;i++){var r=await client.from('employee_profiles').select(PROFILE_SELECTS[i]).eq('user_id',user.id).maybeSingle();
  if(!r.error)return r.data;
  last=r.error;var t=String((r.error&&r.error.code)||'')+' '+String((r.error&&r.error.message)||'');
  if(!(/42703|PGRST204|does not exist/i.test(t)))break;}
 throw last||new Error('profile query failed');}
async function verifyProfile(user){var data=null;
 try{data=await fetchProfile(user);}catch(err){if(window.console&&console.warn)console.warn('profile check failed',err);
  throw new Error('تعذر التحقق من حسابك دلوقتي. حاول تاني بعد شوية، ولو المشكلة فضلت كلم المدير.');}
 if(!data)throw new Error('الحساب ده مش مسجل في قائمة موظفي Taj Misr. كلم المدير يضيفك.');
 if(data.is_active!==true)throw new Error('الحساب مش مفعّل لسه. كلم المدير يفعّله.');
 return data;}
async function acceptSession(session){if(!session||!session.user){showLogin();return;}try{var p=await verifyProfile(session.user);revealApp(session.user,p);}catch(e){await client.auth.signOut();showLogin();say(e.message);}}
function loadSupabaseLib(){return new Promise(function(resolve){var tries=0;function attempt(){if(window.supabase&&window.supabase.createClient){return resolve(true);}if(tries>=4){return resolve(false);}tries++;var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';s.onload=function(){setTimeout(attempt,80);};s.onerror=function(){setTimeout(attempt,1200);};document.head.appendChild(s);}attempt();});}
async function boot(){lockApp();if(!window.supabase||!window.supabase.createClient){var libOk=await loadSupabaseLib();if(!libOk){showLogin();say('تعذر تحميل خدمة تسجيل الدخول. حدّث الصفحة وحاول مرة أخرى.');return;}}client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});client.auth.onAuthStateChange(function(event,session){if(event==='PASSWORD_RECOVERY'){showLogin();if(loginForm)loginForm.hidden=true;if(resetForm)resetForm.hidden=false;say('اكتب كلمة المرور الجديدة.');return;}if(event==='SIGNED_OUT'){showLogin();return;}if(!session){return;}if(event==='SIGNED_IN'||event==='INITIAL_SESSION'||event==='TOKEN_REFRESHED'){setTimeout(function(){acceptSession(session);},0);}});var sessionResult=await client.auth.getSession();if(sessionResult.error){showLogin();say(friendly(sessionResult.error));return;}if(sessionResult.data.session){await acceptSession(sessionResult.data.session);}else if((window.location.hash||'').indexOf('type=recovery')!==-1){showLogin();if(loginForm)loginForm.hidden=true;if(resetForm)resetForm.hidden=false;say('اكتب كلمة المرور الجديدة.');}}
if(loginForm)loginForm.addEventListener('submit',async function(e){e.preventDefault();var email=document.getElementById('tajEmail').value.trim(),password=document.getElementById('tajPassword').value;loginButton.disabled=true;say('جاري التحقق من الحساب...');try{var r=await client.auth.signInWithPassword({email:email,password:password});if(r.error)throw r.error;await acceptSession(r.data.session);}catch(err){say(friendly(err));}finally{loginButton.disabled=false;}});
var forgot=document.getElementById('tajForgotPassword');if(forgot)forgot.addEventListener('click',async function(){var email=document.getElementById('tajEmail').value.trim();if(!email){say('اكتب بريدك الإلكتروني أولاً.');document.getElementById('tajEmail').focus();return;}forgot.disabled=true;say('جاري إرسال رابط استعادة كلمة المرور...');try{var r=await client.auth.resetPasswordForEmail(email,{redirectTo:APP_URL});if(r.error)throw r.error;say('تم إرسال رابط الاستعادة إلى بريدك الإلكتروني.');}catch(err){say(friendly(err));}finally{forgot.disabled=false;}});
var newPass=document.getElementById('tajNewPassword');if(resetForm)resetForm.addEventListener('submit',async function(e){e.preventDefault();try{var r=await client.auth.updateUser({password:newPass.value});if(r.error)throw r.error;await client.auth.signOut();resetForm.hidden=true;loginForm.hidden=false;history.replaceState(null,'',window.location.pathname);say('تم تغيير كلمة المرور. سجل الدخول من جديد.');}catch(err){say(friendly(err));}});
var showReg=document.getElementById('tajShowRegister'),back=document.getElementById('tajBackToLogin');if(showReg)showReg.addEventListener('click',function(){loginForm.hidden=true;if(resetForm)resetForm.hidden=true;registerForm.hidden=false;say('املأ بياناتك لإرسال طلب إنشاء حساب موظف.');});if(back)back.addEventListener('click',function(){registerForm.hidden=true;loginForm.hidden=false;say('');});
if(registerForm)registerForm.addEventListener('submit',async function(e){e.preventDefault();var name=document.getElementById('tajRegName').value.trim(),email=document.getElementById('tajRegEmail').value.trim(),phone=document.getElementById('tajRegPhone').value.trim(),job=document.getElementById('tajRegTitle').value.trim(),password=document.getElementById('tajRegPassword').value,confirm=document.getElementById('tajRegConfirm').value;if(password.length<8){say('كلمة المرور لازم تكون 8 أحرف على الأقل.');return;}if(password!==confirm){say('كلمتا المرور غير متطابقتين.');return;}var b=document.getElementById('tajRegisterButton');b.disabled=true;say('جاري إرسال طلب التسجيل...');try{var r=await client.auth.signUp({email:email,password:password,options:{emailRedirectTo:APP_URL,data:{full_name:name,phone:phone,job_title:job,account_type:'employee'}}});if(r.error)throw r.error;if(r.data.session)await client.auth.signOut();registerForm.hidden=true;loginForm.hidden=false;document.getElementById('tajEmail').value=email;say('تم استلام طلبك. راجع بريدك لتأكيد الحساب، وسيظل الدخول غير متاح حتى موافقة المدير وتفعيل الحساب.');}catch(err){say(friendly(err));}finally{b.disabled=false;}});
function doSignOut(){return Promise.resolve(client&&client.auth.signOut()).catch(function(){}).then(function(){try{localStorage.removeItem('taj:view');}catch(e){}lockApp();showLogin();say('');});}
var signOut=document.getElementById('tajLogout');if(signOut)signOut.addEventListener('click',function(){doSignOut();});
window.TAJ_AUTH={signOut:doSignOut,getProfile:function(){return profile;},getUser:function(){return currentUser;}};
boot();
})();

