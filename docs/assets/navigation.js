(function(){'use strict';
var nav=document.getElementById('tajSidebar');if(!nav)return;
var adminBtn=document.getElementById('tajAdminNav'),role=document.getElementById('tajSideRole');
function targetFor(id){
 if(id==='dashboardHome')return document.getElementById('dashboardHome');
 if(id==='panel-search')return document.querySelector('.panel-search');
 if(id==='layout')return document.querySelector('.panel-offer');
 if(id==='planCards'){var p=document.getElementById('planCards');return p&&!p.closest('[hidden]')?p:document.querySelector('.panel-offer');}
 if(id==='placeWrap'){var w=document.getElementById('placeWrap');return w&&!w.closest('[hidden]')?w:document.querySelector('.panel-offer');}
 if(id==='savedOffersNote')return document.getElementById('savedOffersNote');
 if(id==='dataStamp')return document.querySelector('.topbar-meta')||document.getElementById('dataStamp');
 if(id==='tajAdminPanel')return document.getElementById('tajAdminPanel');
 return document.getElementById(id);
}
function go(id){
 document.body.classList.toggle('taj-dashboard-active',id==='dashboardHome');
 var dashboard=document.getElementById('dashboardHome');
 if(dashboard)dashboard.hidden=id!=='dashboardHome';
 var searchPanel=document.querySelector('.panel-search');
 if(searchPanel)searchPanel.hidden=id!=='panel-search';
 var offerPanel=document.querySelector('.panel-offer');
 if(offerPanel)offerPanel.hidden=(id!=='layout'&&id!=='planCards'&&id!=='placeWrap');
 var adminPanel=document.getElementById('tajAdminPanel');
 if(adminPanel&&id!=='tajAdminPanel')adminPanel.hidden=true;
 var saved=document.getElementById('savedOffersNote');
 if(saved)saved.hidden=id!=='savedOffersNote';
 var el=targetFor(id);if(!el)return;
 if(id==='tajAdminPanel')el.hidden=false;
 el.scrollIntoView({behavior:'smooth',block:'start'});
}
window.TAJ_NAV_TO=function(id){nav.querySelectorAll('button[data-target]').forEach(function(x){x.classList.toggle('active',x.dataset.target===id)});go(id);};
nav.addEventListener('click',function(e){
 var b=e.target.closest('button[data-target]');if(!b)return;
 nav.querySelectorAll('button[data-target]').forEach(function(x){x.classList.toggle('active',x===b)});
 go(b.dataset.target);
});
var logout=document.getElementById('tajSideLogout');
if(logout)logout.addEventListener('click',function(){var b=document.getElementById('tajSignOut');if(b)b.click();});
window.addEventListener('taj:profile',function(e){
 var p=e.detail&&e.detail.profile,owner=!!(p&&p.is_active===true&&(p.role==='Owner'||p.role==='admin'));
 if(adminBtn)adminBtn.hidden=!owner;
 window.TAJ_NAV_TO('dashboardHome');
 if(role)role.textContent=owner?'Owner · Main Admin':(p&&p.role||'Employee');
});
window.addEventListener('taj:logout',function(){
 if(adminBtn)adminBtn.hidden=true;
 if(role)role.textContent='Account';
});
})();