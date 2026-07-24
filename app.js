const initial = [
  {merchant:"Manner Coffee", category:"餐饮", account:"招商银行", amount:-28, icon:"☕", tone:"sage", time:"今天 09:42"},
  {merchant:"盒马鲜生", category:"日用", account:"微信支付", amount:-126.8, icon:"⌂", tone:"clay", time:"昨天 19:16"},
  {merchant:"七月工资", category:"收入", account:"建设银行", amount:18500, icon:"↗", tone:"blue", time:"7月22日"},
  {merchant:"滴滴出行", category:"交通", account:"支付宝", amount:-36.5, icon:"↝", tone:"sand", time:"7月21日"}
];
const categoryNames = ["餐饮","交通","日用","娱乐","医疗","收入"];
let items = [...initial];
let selected = "餐饮";
const list = document.querySelector("#transaction-list");
const backdrop = document.querySelector("#backdrop");

function money(value) {
  return Math.abs(value).toLocaleString("zh-CN", {minimumFractionDigits:2, maximumFractionDigits:2});
}
function render() {
  list.innerHTML = items.slice(0, 5).map(item => `
    <article class="transaction">
      <span class="tx-icon ${item.tone}">${item.icon}</span>
      <span class="tx-main"><strong>${item.merchant}</strong><small>${item.category} · ${item.account}</small></span>
      <span class="tx-value"><strong class="${item.amount > 0 ? "income" : ""}">${item.amount > 0 ? "+" : "−"} ¥ ${money(item.amount)}</strong><small>${item.time}</small></span>
    </article>`).join("");
  const spent = Math.abs(items.filter(x => x.amount < 0).reduce((sum, x) => sum + x.amount, 0));
  document.querySelector("#spent").textContent = `已用 ¥ ${money(spent)}`;
}
function renderCategories() {
  document.querySelector("#categories").innerHTML = categoryNames.map(name => `<button class="${name === selected ? "selected" : ""}" data-category="${name}">${name}</button>`).join("");
}
function openSheet(mode) {
  document.querySelector("#sheet-kicker").textContent = mode === "scan" ? "已从屏幕识别" : "快速记一笔";
  document.querySelector("#sheet-title").textContent = mode === "scan" ? "请确认这笔消费" : "今天花了多少？";
  document.querySelector("#recognition").hidden = mode !== "scan";
  backdrop.hidden = false;
  document.body.classList.add("locked");
}
function closeSheet() {
  backdrop.hidden = true;
  document.body.classList.remove("locked");
}

document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openSheet(button.dataset.open)));
document.querySelector("#close").addEventListener("click", closeSheet);
backdrop.addEventListener("click", event => { if (event.target === backdrop) closeSheet(); });
document.querySelector("#categories").addEventListener("click", event => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  selected = button.dataset.category;
  renderCategories();
});
document.querySelector("#save").addEventListener("click", () => {
  const value = Number(document.querySelector("#amount").value);
  const merchant = document.querySelector("#merchant").value.trim() || "一笔消费";
  if (!value) return;
  items.unshift({merchant, category:selected, account:"招商银行", amount:-Math.abs(value), icon:selected === "餐饮" ? "☕" : "·", tone:"sage", time:"刚刚"});
  render();
  const save = document.querySelector("#save");
  save.textContent = "✓ 已记入账本";
  setTimeout(() => { save.textContent = "确认记账"; closeSheet(); }, 800);
});
renderCategories();
render();
