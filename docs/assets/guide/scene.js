const panelOnly = new URLSearchParams(location.search).get('panel') === '1';
const panelStyle = document.createElement('style');
panelStyle.textContent = window.GuidePanel.css;
document.head.prepend(panelStyle);
const panel = document.createElement('div');
panel.id = 'ifc-root';
panel.innerHTML = window.GuidePanel.html;
panel.inert = true;
document.getElementById('panel-mount').append(panel);
const textIds = {
 'ifc-start':'analyze','ifc-cancel':'cancel','ifc-copy':'copy','ifc-export':'export',
 'ifc-metric-followers':'followers','ifc-metric-following':'following','ifc-metric-notback':'notFollowing',
 'ifc-clear-filter':'clearFilter','ifc-select-all-text':'selectAll','ifc-speed-label':'unfollowSpeed',
 'ifc-speed-balanced':'balanced','ifc-speed-fast':'fast','ifc-speed-balanced-hint':'balancedHint',
 'ifc-speed-fast-hint':'fastHint','ifc-unfollow':'unfollowSelected','ifc-list-title':'detectedAccounts',
 'ifc-footer-text':'footer'
};
function setText(id,text) { const el=document.getElementById(id);if(el && text) el.textContent=text; }
function render({step=0,lang='es',playing=false}) {
 if(![0,1,2,3].includes(step)||!['es','en'].includes(lang)) return;
 const es=lang==='es';const t=window.GuidePanel.translations[lang];
 document.documentElement.lang=lang;
 document.body.className=`${panelOnly?'panel-only ':''}step-${step}${playing?' playing':''}`;
 document.querySelectorAll('[data-es]').forEach(el=>{el.textContent=el.dataset[lang];});
 document.getElementById('store').hidden=step!==0;
 document.getElementById('instagram').hidden=step===0;
 document.querySelector('.extensions-menu').hidden=step!==1;
 panel.hidden=step<2;
 setText('tab-title',step===0?'IG MutualCheck - Chrome Web Store':'Instagram');
 setText('address',step===0?'chromewebstore.google.com/detail/ig-mutualcheck':'instagram.com/demo.user/');
 Object.entries(textIds).forEach(([id,key])=>setText(id,t[key]));
 setText('ifc-account',`${es?'Cuenta':'Account'}: @demo.user`);
 setText('ifc-language-code',lang.toUpperCase());
 document.getElementById('ifc-language-flag').src=`../flags/4x3/${es?'es':'us'}.svg`;
 setText('ifc-status',step===2?(es?'Leyendo seguidores de @demo.user…':'Reading followers for @demo.user…'):(es?'Análisis terminado. 12 cuentas no te siguen de vuelta.':'Analysis complete. 12 accounts do not follow you back.'));
 ['ifc-followers','ifc-following','ifc-notback'].forEach((id,i)=>setText(id,String(step===2?[128,0,0][i]:[231,243,12][i])));
 document.getElementById('ifc-filter').placeholder=t.searchPlaceholder;
 document.getElementById('ifc-filter-mode').options[0].textContent=es?'Contiene':'Contains';
 document.getElementById('ifc-account-type').options[0].textContent=es?'Todas':'All';
 setText('ifc-filter-count',step===2 ? (es?'Mostrando 0 de 0 resultados':'Showing 0 of 0 results') : (es?'Mostrando 3 de 12 resultados':'Showing 3 of 12 results'));
 setText('ifc-selected-count',es?'11 de 12 seleccionadas':'11 of 12 selected');
 setText('ifc-list-selected-small',step===2 ? (es?'0 seleccionadas':'0 selected') : (es?'11 seleccionadas':'11 selected'));
 document.getElementById('ifc-selection-panel').style.display=step===3?'grid':'none';
 document.getElementById('ifc-select-all').indeterminate=step===3;
 document.getElementById('ifc-list').innerHTML=step===2?`<div class="ifc-empty">${es?'Todavía no hay resultados.':'No results yet.'}</div>`:[['sample.creator','Sample Creator',true],['demo.profile','Demo Profile',false],['travel.notes','Travel Notes',true]].map(([username,name,checked],i)=>`<div class="ifc-row"><div class="ifc-user-wrap"><input class="ifc-checkbox" type="checkbox" ${checked?'checked':''} tabindex="-1"><img class="ifc-avatar" src="../avatars/sample-account-${i===1?'two':'one'}.svg" alt=""><div class="ifc-user"><div class="ifc-username">@${username}</div><div class="ifc-fullname">${name}</div></div></div><span class="ifc-open">${es?'Abrir':'Open'}</span></div>`).join('');
 ['ifc-copy','ifc-export','ifc-unfollow'].forEach(id=>document.getElementById(id).disabled=step!==3);
 document.getElementById('ifc-cancel').disabled=step!==2;
 document.getElementById('ifc-start').disabled=step===2;
 panel.querySelector('.ifc-body').scrollTop=step===3 && !panelOnly?140:0;
}
window.addEventListener('message',event=>{
 if(event.source!==parent || event.data?.type!=='IFC_GUIDE_SCENE')return;
 render(event.data);
});
render({step:panelOnly?3:0});
parent.postMessage({type:'IFC_GUIDE_READY'},'*');
