const STORAGE_KEY = "muyu-ledger-device-v2";
const expenseCategories = ["餐饮","交通","日用","娱乐","医疗","住房","其他"];
const incomeCategories = ["工资","奖金","理财","退款","其他"];
const categoryMeta = {
  "餐饮":["☕","sage"],"交通":["↝","sand"],"日用":["⌂","clay"],"娱乐":["♫","blue"],"医疗":["＋","rose"],"住房":["◇","sand"],
  "工资":["↗","blue"],"奖金":["✦","clay"],"理财":["⌁","sage"],"退款":["↩","blue"],"还款":["↙","rose"],"其他":["·","sage"]
};
const defaultState = {
  budget: 9200,
  accounts: [
    {id:"cmb",name:"招商银行",kind:"asset",balance:42680,currency:"CNY"},
    {id:"ccb",name:"建设银行",kind:"asset",balance:73520,currency:"CNY"},
    {id:"wechat",name:"微信支付",kind:"asset",balance:6120.52,currency:"CNY"},
    {id:"alipay",name:"支付宝",kind:"asset",balance:4520,currency:"CNY"},
    {id:"huabei",name:"支付宝花呗",kind:"credit",limit:20000,debt:0,currency:"CNY"},
    {id:"cmb-credit",name:"招商银行信用卡",kind:"credit",limit:50000,debt:0,currency:"CNY"}
  ],
  transactions: [
    {id:"demo-1",merchant:"Manner Coffee",category:"餐饮",accountId:"cmb",amount:-28,date:"2026-07-25"},
    {id:"demo-2",merchant:"盒马鲜生",category:"日用",accountId:"wechat",amount:-126.8,date:"2026-07-24"},
    {id:"demo-3",merchant:"七月工资",category:"工资",accountId:"ccb",amount:18500,date:"2026-07-22"},
    {id:"demo-4",merchant:"滴滴出行",category:"交通",accountId:"alipay",amount:-36.5,date:"2026-07-21"},
    {id:"demo-5",merchant:"电影票",category:"娱乐",accountId:"alipay",amount:-98,date:"2026-07-18"},
    {id:"demo-6",merchant:"房租",category:"住房",accountId:"cmb",amount:-4200,date:"2026-07-02"}
  ]
};

let state = loadState();
let activeTab = "home";
let entryType = "expense";
let selectedCategory = "餐饮";
let detailFilter = "all";
let searchTerm = "";

const screen = document.querySelector("#screen");
const backdrop = document.querySelector("#backdrop");
const toast = document.querySelector("#toast");

function cloneDefault(){ return JSON.parse(JSON.stringify(defaultState)); }
function normalizeState(data){
  const next=data&&Array.isArray(data.accounts)&&Array.isArray(data.transactions)?data:cloneDefault();
  next.accounts=next.accounts.map(account=>account.kind?account:{...account,kind:"asset"});
  const creditDefaults=defaultState.accounts.filter(account=>account.kind==="credit");
  creditDefaults.forEach(account=>{if(!next.accounts.some(item=>item.id===account.id))next.accounts.push({...account});});
  return next;
}
function loadState(){
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return normalizeState(saved ? JSON.parse(saved) : cloneDefault());
  } catch { return cloneDefault(); }
}
function persist(){
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { showToast("保存失败，请检查 Safari 存储设置"); }
}
function escapeHtml(value){
  return String(value).replace(/[&<>'"]/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[char]));
}
function money(value){
  return Math.abs(Number(value)||0).toLocaleString("zh-CN",{minimumFractionDigits:2,maximumFractionDigits:2});
}
function signedMoney(value){ return `${value >= 0 ? "+" : "−"} ¥ ${money(value)}`; }
function balanceMoney(value){ return `${Number(value)<0?"− ":""}¥ ${money(value)}`; }
function accountById(id){ return state.accounts.find(account => account.id === id) || {name:"未知账户"}; }
function monthItems(){ return state.transactions.filter(item => item.date.startsWith("2026-07")); }
function monthExpense(){ return Math.abs(monthItems().filter(item => item.amount < 0).reduce((sum,item)=>sum+item.amount,0)); }
function monthIncome(){ return monthItems().filter(item => item.amount > 0).reduce((sum,item)=>sum+item.amount,0); }
function grossAssets(){ return state.accounts.filter(account=>account.kind==="asset").reduce((sum,account)=>sum+Number(account.balance||0),0); }
function totalDebt(){ return state.accounts.filter(account=>account.kind==="credit").reduce((sum,account)=>sum+Number(account.debt||0),0); }
function totalAssets(){ return grossAssets()-totalDebt(); }
function friendlyDate(value){
  if(value === "2026-07-25") return "今天";
  if(value === "2026-07-24") return "昨天";
  const parts=value.split("-"); return `${Number(parts[1])}月${Number(parts[2])}日`;
}
function showToast(message){
  toast.textContent=message; toast.hidden=false; clearTimeout(showToast.timer);
  showToast.timer=setTimeout(()=>{toast.hidden=true;},1800);
}
function transactionHTML(item){
  const meta=categoryMeta[item.category] || categoryMeta["其他"];
  if(item.kind==="repayment"){
    return `<article class="transaction" data-id="${escapeHtml(item.id)}">
      <span class="tx-icon ${meta[1]}">${meta[0]}</span>
      <span class="tx-main"><strong>${escapeHtml(item.merchant)}</strong><small>${escapeHtml(accountById(item.accountId).name)} → ${escapeHtml(accountById(item.targetAccountId).name)}</small></span>
      <span class="tx-value"><strong>− ¥ ${money(item.value)}</strong><small>${friendlyDate(item.date)}</small></span>
    </article>`;
  }
  return `<article class="transaction" data-id="${escapeHtml(item.id)}">
    <span class="tx-icon ${meta[1]}">${meta[0]}</span>
    <span class="tx-main"><strong>${escapeHtml(item.merchant)}</strong><small>${escapeHtml(item.category)} · ${escapeHtml(accountById(item.accountId).name)}</small></span>
    <span class="tx-value"><strong class="${item.amount>0?"income":""}">${signedMoney(item.amount)}</strong><small>${friendlyDate(item.date)}</small></span>
  </article>`;
}
function setHeader(kicker,title){
  document.querySelector("#page-kicker").textContent=kicker;
  document.querySelector("#page-title").textContent=title;
}
function updateTabs(){
  document.querySelectorAll("[data-tab]").forEach(button=>button.classList.toggle("active",button.dataset.tab===activeTab));
}
function render(){
  updateTabs();
  if(activeTab==="home") renderHome();
  if(activeTab==="detail") renderDetail();
  if(activeTab==="stats") renderStats();
  if(activeTab==="profile") renderProfile();
}
function renderHome(){
  setHeader("星期六 · 7月25日","早上好，路先生");
  const expense=monthExpense(); const income=monthIncome(); const remaining=state.budget-expense; const percent=Math.min(100,expense/state.budget*100);
  screen.innerHTML=`
    <section class="balance-card">
      <div class="row subtle"><span>净资产</span><span>人民币 CNY</span></div>
      <p class="balance"><small>${totalAssets()<0?"− ¥":"¥"}</small> ${money(totalAssets())}</p>
      <div class="row balance-foot"><span>资产 ¥ ${money(grossAssets())}</span><strong>欠款 − ¥ ${money(totalDebt())}</strong></div>
      <div class="accounts">${state.accounts.filter(a=>a.kind==="asset").slice(0,2).map(a=>`<span>${escapeHtml(a.name)} · ${money(a.balance)}</span>`).join("")}<button data-tab-target="profile">＋</button></div>
    </section>
    <section class="block">
      <div class="row section-head"><div><p class="eyebrow">随手记</p><h2>消费后，轻点一下</h2></div><span class="badge">背面轻点</span></div>
      <button class="scan-card" data-open="scan"><span class="scan-icon">⌁</span><span><strong>识别当前屏幕</strong><small>自动识别金额、商家与分类</small></span><b>›</b></button>
    </section>
    <section class="block budget">
      <div class="row section-head"><div><p class="eyebrow">七月预算</p><h2>${remaining>=0?`还可以花 ¥ ${money(remaining)}`:`已超支 ¥ ${money(remaining)}`}</h2></div><button data-tab-target="stats">明细</button></div>
      <div class="progress"><span style="width:${percent}%"></span></div>
      <div class="row progress-copy"><span>已用 ¥ ${money(expense)}</span><span>预算 ¥ ${money(state.budget)}</span></div>
    </section>
    <section class="block transactions">
      <div class="row section-head"><h2>最近账目</h2><button data-tab-target="detail">查看全部</button></div>
      <div class="transaction-list">${state.transactions.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(transactionHTML).join("")||emptyHTML("还没有账目")}</div>
    </section>`;
}
function emptyHTML(text){ return `<div class="empty"><span>○</span><p>${escapeHtml(text)}</p></div>`; }
function renderDetail(){
  setHeader("全部记录","收支明细");
  const filtered=state.transactions.filter(item=>{
    const matchesType=detailFilter==="all"||(detailFilter==="expense"&&item.amount<0)||(detailFilter==="income"&&item.amount>0);
    const haystack=`${item.merchant} ${item.category} ${accountById(item.accountId).name}`.toLowerCase();
    return matchesType&&haystack.includes(searchTerm.toLowerCase());
  }).sort((a,b)=>b.date.localeCompare(a.date));
  screen.innerHTML=`
    <section class="search-box"><span>⌕</span><input id="search" value="${escapeHtml(searchTerm)}" placeholder="搜索商家、分类或账户"></section>
    <div class="filter-row">${[["all","全部"],["expense","支出"],["income","收入"]].map(([value,label])=>`<button class="${detailFilter===value?"selected":""}" data-filter="${value}">${label}</button>`).join("")}</div>
    <section class="summary-strip"><div><span>本月支出</span><strong>¥ ${money(monthExpense())}</strong></div><div><span>本月收入</span><strong class="green-text">¥ ${money(monthIncome())}</strong></div></section>
    <section class="block detail-list"><div class="row section-head"><h2>${filtered.length} 笔账目</h2><span class="local-label">仅本机</span></div><div class="transaction-list">${filtered.map(transactionHTML).join("")||emptyHTML("没有符合条件的账目")}</div></section>`;
  document.querySelector("#search").focus({preventScroll:true});
}
function renderStats(){
  setHeader("2026年7月","收支统计");
  const expenses=monthItems().filter(item=>item.amount<0);
  const totals={}; expenses.forEach(item=>{totals[item.category]=(totals[item.category]||0)+Math.abs(item.amount)});
  const max=Math.max(...Object.values(totals),1);
  const bars=Object.entries(totals).sort((a,b)=>b[1]-a[1]).map(([category,value])=>{
    const meta=categoryMeta[category]||categoryMeta["其他"];
    return `<div class="stat-row"><span class="tx-icon ${meta[1]}">${meta[0]}</span><div><span><b>${escapeHtml(category)}</b><small>¥ ${money(value)}</small></span><i><em style="width:${value/max*100}%"></em></i></div></div>`;
  }).join("");
  const expense=monthExpense(); const income=monthIncome();
  screen.innerHTML=`
    <section class="stats-hero"><p class="eyebrow">本月结余</p><strong>${signedMoney(income-expense)}</strong><div><span>收入 ¥ ${money(income)}</span><span>支出 ¥ ${money(expense)}</span></div></section>
    <section class="block"><div class="row section-head"><h2>分类支出</h2><span class="local-label">${expenses.length} 笔</span></div><div class="stats-list">${bars||emptyHTML("本月还没有支出")}</div></section>
    <section class="block insight"><span>预算进度</span><strong>${Math.round(expense/state.budget*100)}%</strong><p>${expense<=state.budget?`本月预算还剩 ¥ ${money(state.budget-expense)}`:`本月已超出预算 ¥ ${money(expense-state.budget)}`}</p></section>`;
}
function renderProfile(){
  setHeader("本机安全版","账户与设置");
  const assets=state.accounts.filter(account=>account.kind==="asset");
  const credits=state.accounts.filter(account=>account.kind==="credit");
  screen.innerHTML=`
    <section class="device-banner"><span>✓</span><div><strong>数据仅保存在这台设备</strong><small>不会上传到 GitHub，也不会被其他人看到</small></div></section>
    <section class="net-summary"><span>净资产</span><strong>${balanceMoney(totalAssets())}</strong><small>资产 ¥ ${money(grossAssets())} − 欠款 ¥ ${money(totalDebt())}</small></section>
    <section class="block"><div class="row section-head"><h2>资产账户</h2><strong>¥ ${money(grossAssets())}</strong></div><div class="account-list">${assets.map(account=>`<article><span class="bank-mark">${escapeHtml(account.name.slice(0,1))}</span><div><strong>${escapeHtml(account.name)}</strong><small>储蓄 / 余额账户</small></div><b>¥ ${money(account.balance)}</b><button class="account-edit" data-edit-account="${escapeHtml(account.id)}">设置</button></article>`).join("")}</div></section>
    <section class="block"><div class="row section-head"><h2>信用账户</h2><strong class="debt-text">欠款 ¥ ${money(totalDebt())}</strong></div><div class="account-list credit-list">${credits.map(account=>{
      const available=Number(account.limit||0)-Number(account.debt||0);const percent=Math.min(100,Number(account.debt||0)/Math.max(Number(account.limit||0),1)*100);
      return `<article class="credit-account"><span class="bank-mark credit-mark">${escapeHtml(account.name.slice(0,1))}</span><div class="account-body"><strong>${escapeHtml(account.name)}</strong><small>欠款 ¥ ${money(account.debt)} · 可用 ${balanceMoney(available)}</small><i><em style="width:${percent}%"></em></i></div><b>额度 ¥ ${money(account.limit)}</b><span class="account-actions"><button data-repay="${escapeHtml(account.id)}">还款</button><button data-edit-account="${escapeHtml(account.id)}">设置</button></span></article>`;
    }).join("")}</div></section>
    <section class="block settings-list">
      <button data-setting="budget"><span><i>◷</i><b>月度预算</b></span><em>¥ ${money(state.budget)} ›</em></button>
      <button data-setting="export"><span><i>⇩</i><b>导出 CSV</b></span><em>共 ${state.transactions.length} 笔 ›</em></button>
      <button data-setting="backup"><span><i>▣</i><b>导出完整备份</b></span><em>存到“文件” ›</em></button>
      <button data-setting="restore"><span><i>↥</i><b>恢复完整备份</b></span><em>选择文件 ›</em></button>
      <button data-setting="reset" class="danger"><span><i>↺</i><b>恢复演示数据</b></span><em>›</em></button>
    </section>
    <p class="privacy-note">正式云同步、Face ID、微信/支付宝及银行账单导入将在下一阶段接入国内云端。</p>`;
}
function renderCategories(){
  const names=entryType==="expense"?expenseCategories:incomeCategories;
  if(!names.includes(selectedCategory)) selectedCategory=names[0];
  document.querySelector("#categories").innerHTML=names.map(name=>`<button class="${name===selectedCategory?"selected":""}" data-category="${name}">${name}</button>`).join("");
}
function openSheet(mode){
  entryType="expense"; selectedCategory="餐饮";
  document.querySelectorAll("[data-type]").forEach(button=>button.classList.toggle("selected",button.dataset.type===entryType));
  document.querySelector("#sheet-kicker").textContent=mode==="scan"?"已从屏幕识别":"快速记一笔";
  document.querySelector("#sheet-title").textContent=mode==="scan"?"请确认这笔消费":"今天花了多少？";
  document.querySelector("#recognition").hidden=mode!=="scan";
  document.querySelector("#amount").value=mode==="scan"?"28.00":"";
  document.querySelector("#merchant").value=mode==="scan"?"Manner Coffee":"";
  document.querySelector("#date").value="2026-07-25";
  document.querySelector("#account").innerHTML=state.accounts.map(account=>account.kind==="credit"
    ?`<option value="${escapeHtml(account.id)}">${escapeHtml(account.name)}（可用 ${balanceMoney(Number(account.limit||0)-Number(account.debt||0))}）</option>`
    :`<option value="${escapeHtml(account.id)}">${escapeHtml(account.name)}（余额 ¥ ${money(account.balance)}）</option>`).join("");
  renderCategories(); backdrop.hidden=false; document.body.classList.add("locked");
  setTimeout(()=>document.querySelector("#amount").focus(),100);
}
function closeSheet(){ backdrop.hidden=true; document.body.classList.remove("locked"); }
function saveEntry(){
  const value=Number(document.querySelector("#amount").value);
  const merchant=document.querySelector("#merchant").value.trim()||(entryType==="expense"?"一笔消费":"一笔收入");
  const accountId=document.querySelector("#account").value;
  const date=document.querySelector("#date").value||"2026-07-25";
  if(!value||value<0){ showToast("请输入正确金额"); return; }
  const account=state.accounts.find(item=>item.id===accountId);
  if(account?.kind==="credit"&&entryType==="expense"&&value>Number(account.limit||0)-Number(account.debt||0)){
    showToast("可用额度不足");return;
  }
  const signed=entryType==="expense"?-value:value;
  state.transactions.unshift({id:`tx-${Date.now()}`,merchant,category:selectedCategory,accountId,amount:signed,date});
  if(account?.kind==="credit"){
    if(entryType==="expense") account.debt=Number(account.debt||0)+value;
    else account.debt=Math.max(0,Number(account.debt||0)-value);
  }else if(account){account.balance=Number(account.balance||0)+signed;}
  persist(); closeSheet(); activeTab="home"; render(); showToast("✓ 已记入账本");
}
function exportCSV(){
  const header=["日期","类型","金额","分类","明细","账户","币种"];
  const rows=state.transactions.map(item=>item.kind==="repayment"
    ?[item.date,"还款",Number(item.value).toFixed(2),"还款",item.merchant,`${accountById(item.accountId).name} → ${accountById(item.targetAccountId).name}`,"CNY"]
    :[item.date,item.amount>=0?"收入":"支出",Math.abs(item.amount).toFixed(2),item.category,item.merchant,accountById(item.accountId).name,"CNY"]);
  const csv="\uFEFF"+[header,...rows].map(row=>row.map(value=>`"${String(value).replaceAll('"','""')}"`).join(",")).join("\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a"); link.href=url; link.download=`木鱼记账-${new Date().toISOString().slice(0,10)}.csv`; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); showToast("CSV 已导出");
}
function downloadFile(content,type,filename){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const link=document.createElement("a");link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportBackup(){
  const payload={format:"muyu-ledger-backup",version:3,exportedAt:new Date().toISOString(),data:state};
  downloadFile(JSON.stringify(payload,null,2),"application/json",`木鱼记账完整备份-${new Date().toISOString().slice(0,10)}.json`);
  showToast("完整备份已导出");
}
function isValidBackup(payload){
  return payload&&payload.format==="muyu-ledger-backup"&&payload.data&&Array.isArray(payload.data.accounts)&&Array.isArray(payload.data.transactions)&&Number(payload.data.budget)>=0;
}
async function restoreBackup(file){
  try{
    const payload=JSON.parse(await file.text());
    if(!isValidBackup(payload))throw new Error("invalid");
    if(!window.confirm(`将用备份中的 ${payload.data.transactions.length} 笔账目覆盖当前数据，确定继续吗？`))return;
    state=normalizeState(payload.data);persist();activeTab="home";render();showToast("✓ 备份恢复成功");
  }catch{showToast("无法识别这个备份文件");}
}
function updateBudget(){
  const value=window.prompt("请输入每月预算（人民币）",String(state.budget));
  if(value===null) return; const amount=Number(value);
  if(!amount||amount<0){showToast("请输入正确预算");return;}
  state.budget=amount;persist();render();showToast("预算已更新");
}
function editAccount(id){
  const account=accountById(id);
  if(account.kind==="credit"){
    const limitInput=window.prompt(`设置${account.name}总额度（人民币）`,String(account.limit||0));
    if(limitInput===null)return;
    const debtInput=window.prompt(`设置${account.name}当前欠款（人民币）`,String(account.debt||0));
    if(debtInput===null)return;
    const limit=Number(limitInput),debt=Number(debtInput);
    if(limit<0||debt<0||!Number.isFinite(limit)||!Number.isFinite(debt)){showToast("请输入正确的额度和欠款");return;}
    account.limit=limit;account.debt=debt;
  }else{
    const balanceInput=window.prompt(`设置${account.name}当前余额（人民币）`,String(account.balance||0));
    if(balanceInput===null)return;
    const balance=Number(balanceInput);
    if(!Number.isFinite(balance)){showToast("请输入正确余额");return;}
    account.balance=balance;
  }
  persist();render();showToast("账户已更新");
}
function repayCredit(id){
  const credit=accountById(id);const assets=state.accounts.filter(account=>account.kind==="asset");
  if(!Number(credit.debt||0)){showToast("当前没有待还欠款");return;}
  const choices=assets.map((account,index)=>`${index+1}. ${account.name}（余额 ¥ ${money(account.balance)}）`).join("\n");
  const sourceInput=window.prompt(`选择还款账户，输入序号：\n${choices}`,"1");
  if(sourceInput===null)return;
  const source=assets[Number(sourceInput)-1];if(!source){showToast("请选择正确账户");return;}
  const amountInput=window.prompt(`本次还款金额（${credit.name}欠款 ¥ ${money(credit.debt)}）`,String(credit.debt));
  if(amountInput===null)return;
  const requested=Number(amountInput);const amount=Math.min(requested,Number(credit.debt||0));
  if(!amount||amount<0||amount>Number(source.balance||0)){showToast("还款金额不正确或余额不足");return;}
  source.balance=Number(source.balance||0)-amount;credit.debt=Number(credit.debt||0)-amount;
  state.transactions.unshift({id:`repay-${Date.now()}`,kind:"repayment",merchant:`${credit.name}还款`,category:"还款",accountId:source.id,targetAccountId:credit.id,value:amount,amount:0,date:new Date().toISOString().slice(0,10)});
  persist();render();showToast("✓ 还款已记录");
}

document.addEventListener("click",event=>{
  const tabButton=event.target.closest("[data-tab]"); if(tabButton){activeTab=tabButton.dataset.tab;render();return;}
  const tabTarget=event.target.closest("[data-tab-target]"); if(tabTarget){activeTab=tabTarget.dataset.tabTarget;render();return;}
  const openButton=event.target.closest("[data-open]"); if(openButton){openSheet(openButton.dataset.open);return;}
  const filterButton=event.target.closest("[data-filter]"); if(filterButton){detailFilter=filterButton.dataset.filter;renderDetail();return;}
  const categoryButton=event.target.closest("[data-category]"); if(categoryButton){selectedCategory=categoryButton.dataset.category;renderCategories();return;}
  const typeButton=event.target.closest("[data-type]"); if(typeButton){entryType=typeButton.dataset.type;document.querySelectorAll("[data-type]").forEach(button=>button.classList.toggle("selected",button===typeButton));renderCategories();return;}
  const setting=event.target.closest("[data-setting]"); if(setting){
    if(setting.dataset.setting==="budget") updateBudget();
    if(setting.dataset.setting==="export") exportCSV();
    if(setting.dataset.setting==="backup") exportBackup();
    if(setting.dataset.setting==="restore") document.querySelector("#backup-input").click();
    if(setting.dataset.setting==="reset"&&window.confirm("确定恢复演示数据吗？你在本机新增的账目会被清除。")){state=cloneDefault();persist();render();showToast("已恢复演示数据");}
  }
  const editButton=event.target.closest("[data-edit-account]");if(editButton){editAccount(editButton.dataset.editAccount);return;}
  const repayButton=event.target.closest("[data-repay]");if(repayButton){repayCredit(repayButton.dataset.repay);return;}
});
document.querySelector("#close").addEventListener("click",closeSheet);
backdrop.addEventListener("click",event=>{if(event.target===backdrop)closeSheet();});
document.querySelector("#save").addEventListener("click",saveEntry);
document.querySelector("#backup-input").addEventListener("change",event=>{const file=event.target.files?.[0];if(file)restoreBackup(file);event.target.value="";});
document.addEventListener("input",event=>{if(event.target.id==="search"){searchTerm=event.target.value;renderDetail();}});

if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
render();
