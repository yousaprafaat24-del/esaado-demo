// إسعاده — نسخة العرض. تعمل بفتح index.html مباشرة، دون خادم أو إنترنت.
// كل البيانات في الذاكرة: إعادة تحميل الصفحة (F5) تُرجع البيانات الأصلية.

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

// Creates an element. Text is always added safely (never as HTML).
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null && child !== false && child !== undefined));
  return node;
}

const percent = (n) => `${n.toLocaleString("ar-EG")}٪`;

const formatDate = (day) =>
  day ? new Date(`${day}T12:00:00Z`).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" }) : "";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());

// Arabic-friendly search: ignores hamza forms, ta marbuta and diacritics.
const normalize = (text) =>
  text.toLowerCase().replace(/[ً-ٟـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim();

let view = "home"; // the page now on screen
const showMessage = (text, isError = false) => {
  const box = $(`#msg-${view}`);
  if (!box) return;
  box.textContent = text;
  box.classList.toggle("error", isError);
};

let toastTimer;
function toast(text) {
  const box = $("#toast");
  box.textContent = text;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.hidden = true), 3500);
}

/* ================= Data (in memory only) ================= */

let data = structuredClone(window.DEMO_DATA);
let loggedIn = false;
const editing = { shops: null, categories: null };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// What a visitor may see: the same visibility and date rules as the full project.
function publicData() {
  const categories = data.categories.filter((c) => !c.hidden);
  const now = today();
  const shops = data.shops
    .filter((s) => !s.hidden && categories.some((c) => c.id === s.category))
    .map((s) => ({ ...s, status: s.startDate && now < s.startDate ? "upcoming" : s.endDate && now > s.endDate ? "expired" : "live" }));
  return { categories, shops };
}

/* ================= Public pages ================= */

const categoryName = (data, id) => data.categories.find((c) => c.id === id)?.name || "";
const liveShops = (data) => data.shops.filter((shop) => shop.status === "live");
const shopLink = (shop) => `#/shop?id=${encodeURIComponent(shop.id)}`;
const demoBadge = (item) => (item.demo ? el("span", { className: "badge", textContent: "تجريبي" }) : null);

const ICONS = ["clothing", "restaurants", "food", "health", "hotels"];
const shopImage = (shop, className) =>
  el("img", {
    className: shop.image ? className : `${className} placeholder`,
    src: shop.image || `images/${ICONS.includes(shop.category) ? shop.category : "store"}.svg`,
    alt: shop.image ? `صورة ${shop.name}` : "",
    loading: "lazy",
  });

const offerCard = (data, shop) =>
  el("a", { className: "card", href: shopLink(shop) },
    el("span", { className: "percent", textContent: percent(shop.discount) }),
    el("strong", { textContent: shop.name }),
    el("span", { textContent: shop.summary }),
    el("small", {}, `${categoryName(data, shop.category)} `, demoBadge(shop)),
  );

const categoryLink = (c, className, text = c.name) =>
  el("a", { className, href: `#/discounts?category=${encodeURIComponent(c.id)}`, textContent: text });

function homePage(data) {
  const live = liveShops(data);
  $("#latest").replaceChildren(...live.slice(-4).reverse().map((shop) => offerCard(data, shop)));
  $("#top").replaceChildren(...[...live].sort((a, b) => b.discount - a.discount).slice(0, 4).map((shop) => offerCard(data, shop)));
  $("#tiles").replaceChildren(
    el("a", { className: "tile dark", href: "#/discounts", textContent: "الخصومات" }),
    ...data.categories.slice(0, 3).map((c) => categoryLink(c, "tile")),
  );
  $("#categories").replaceChildren(...data.categories.map((c) => categoryLink(c, "category")));
  showMessage("");
}

function categoriesPage(data) {
  $("#all-categories").replaceChildren(
    ...data.categories.map((c) => {
      const count = liveShops(data).filter((s) => s.category === c.id).length;
      return categoryLink(c, "category", `${c.name} (${count.toLocaleString("ar-EG")})`);
    }),
  );
}

let category = "";

function discountsPage() {
  const data = publicData();
  if (!data.categories.some((c) => c.id === category)) category = "";

  const row = (shop) =>
    el("article", { className: "row" },
      el("div", { className: "row-percent", textContent: percent(shop.discount) }),
      shopImage(shop, "row-image"),
      el("div", { className: "row-text" },
        el("h3", {}, `${shop.name} `, demoBadge(shop)),
        el("small", { textContent: [categoryName(data, shop.category), shop.address].filter(Boolean).join(" · ") }),
        el("span", { textContent: shop.summary }),
      ),
      el("a", { className: "btn primary", href: shopLink(shop), textContent: "استخدم الخصم" }),
    );

  const words = normalize($("#search").value).split(/\s+/);
  const results = liveShops(data)
    .filter((shop) => !category || shop.category === category)
    .filter((shop) => {
      const text = normalize(`${shop.name} ${shop.summary} ${shop.description} ${shop.address} ${categoryName(data, shop.category)}`);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => b.discount - a.discount);
  $("#results").replaceChildren(...results.map(row));
  showMessage(results.length ? `عدد النتائج: ${results.length.toLocaleString("ar-EG")}` : "لا توجد نتائج مطابقة.");

  $("#filters").replaceChildren(
    ...[{ id: "", name: "الكل" }, ...data.categories].map((c) => {
      const button = el("button", {
        type: "button",
        textContent: c.name,
        onclick: () => (location.hash = c.id ? `#/discounts?category=${encodeURIComponent(c.id)}` : "#/discounts"),
      });
      button.setAttribute("aria-pressed", String(c.id === category));
      return button;
    }),
  );
}

function shopPage(data, id) {
  const shop = data.shops.find((s) => s.id === id);
  $("#shop").replaceChildren();
  if (!shop) return showMessage("هذا المحل غير موجود أو لم يعد متاحًا.", true);
  document.title = `${shop.name} | إسعاده`;
  showMessage("");

  const live = shop.status === "live";
  const block = (title, text) => (text ? el("div", {}, el("h3", { textContent: title }), el("p", { textContent: text })) : null);

  $("#shop").replaceChildren(
    el("div", { className: "panel shop-head" },
      shopImage(shop, "shop-image"),
      el("div", { className: "shop-title" },
        el("div", {},
          el("h1", { textContent: shop.name }),
          el("p", {}, `${categoryName(data, shop.category)} `, demoBadge(shop)),
        ),
        live && el("p", { className: "big-percent", textContent: percent(shop.discount) }),
      ),
    ),
    !live ? el("p", { className: "notice", textContent: shop.status === "expired" ? "انتهى هذا العرض." : "هذا العرض لم يبدأ بعد." }) : "",
    el("div", { className: "shop-details" },
      live && el("section", { className: "panel soft" },
        el("h2", { textContent: "تفاصيل العرض" }),
        el("p", { textContent: shop.description || shop.summary }),
        block("شروط العرض", shop.conditions),
        block("بداية العرض", formatDate(shop.startDate)),
        block("ساري حتى", formatDate(shop.endDate)),
      ),
      el("section", { className: "panel" },
        el("h2", { textContent: "بيانات التواصل" }),
        block("العنوان", shop.address || "غير متوفر"),
        shop.phone && el("p", {}, el("a", { href: location.hash, onclick: (e) => { e.preventDefault(); toast("في النسخة الحقيقية يبدأ الاتصال بالمحل."); }, textContent: shop.phone, dir: "ltr" })),
        el("button", { type: "button", className: "btn primary", textContent: "الموقع على خرائط جوجل", onclick: () => toast("في النسخة الحقيقية يفتح موقع المحل على خرائط جوجل.") }),
      ),
    ),
  );
}

/* ================= Admin dashboard (temporary changes) ================= */

// Applies a change to a copy of the data. Nothing is sent or stored anywhere.
function save(change, success) {
  const copy = structuredClone(data);
  change(copy);
  data = copy;
  render();
  showMessage(`${success} (تعديل مؤقت)`);
  return true;
}

function shopState(shop) {
  if (shop.hidden) return "مخفي";
  if (data.categories.find((c) => c.id === shop.category)?.hidden) return "القسم مخفي";
  if (shop.endDate && today() > shop.endDate) return "منتهي";
  if (shop.startDate && today() < shop.startDate) return "لم يبدأ";
  return "ساري";
}

function actions(type, item) {
  const name = item.name || item.title;
  const button = (text, onclick, className = "") => el("button", { type: "button", className: `small ${className}`, textContent: text, onclick });
  return el("td", { className: "actions" },
    button("تعديل", () => openForm(type, item)),
    button(item.hidden ? "إظهار" : "إخفاء", () =>
      save((d) => (d[type].find((x) => x.id === item.id).hidden = !item.hidden), item.hidden ? "تم الإظهار." : "تم الإخفاء."),
    ),
    button("حذف", () => {
      if (type === "categories" && data.shops.some((s) => s.category === item.id)) {
        return showMessage("لا يمكن حذف قسم به محلات. انقل المحلات أو احذفها أولًا.", true);
      }
      if (confirm(`هل تريد حذف «${name}» نهائيًا؟`)) {
        save((d) => (d[type] = d[type].filter((x) => x.id !== item.id)), "تم الحذف.");
      }
    }, "danger"),
  );
}

function render() {
  const live = data.shops.filter((s) => shopState(s) === "ساري").length;
  $("#stats").replaceChildren(
    ...[["إجمالي المحلات", data.shops.length], ["العروض السارية", live], ["مخفية أو غير سارية", data.shops.length - live], ["الأقسام", data.categories.length]].map(
      ([label, value]) => el("div", { className: "panel" }, el("small", { textContent: label }), el("strong", { textContent: value.toLocaleString("ar-EG") })),
    ),
  );

  const cell = (...content) => el("td", {}, ...content);
  const query = normalize($("#admin-search").value);
  $("#shops-table").replaceChildren(
    ...data.shops.filter((s) => normalize(s.name).includes(query)).map((s) =>
      el("tr", {}, cell(`${s.name} `, demoBadge(s)), cell(categoryName(data, s.category)), cell(percent(s.discount)), cell(shopState(s)), actions("shops", s)),
    ),
  );
  $("#categories-table").replaceChildren(
    ...data.categories.map((c) =>
      el("tr", {}, cell(c.name), cell(data.shops.filter((s) => s.category === c.id).length.toLocaleString("ar-EG")), cell(c.hidden ? "مخفي" : "ظاهر"), actions("categories", c)),
    ),
  );
}

function openForm(type, item) {
  const form = $(`#${type}-form`);
  form.reset();
  editing[type] = item?.id || null;
  if (type === "shops") {
    form.category.replaceChildren(...data.categories.map((c) => el("option", { value: c.id, textContent: c.name })));
    form.image.value = "";
  }
  for (const [key, value] of Object.entries(item || {})) {
    const input = form.elements[key];
    if (!input || key === "id") continue;
    if (input.type === "checkbox") input.checked = value;
    else input.value = value;
  }
  if (type === "shops") showPreview(form.image.value);
  form.hidden = false;
  form.scrollIntoView({ block: "start" });
}

function submitForm(type, form) {
  const values = {};
  for (const input of form.elements) {
    if (!input.name) continue;
    values[input.name] = input.type === "checkbox" ? input.checked : input.value.trim();
  }
  if (type === "shops") {
    values.discount = Number(values.discount);
    if (values.mapUrl && !/^https:\/\//i.test(values.mapUrl)) return showMessage("رابط الخريطة يجب أن يبدأ بـ https://", true);
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      return showMessage("تاريخ الانتهاء يجب أن يكون بعد تاريخ البدء.", true);
    }
  }
  if (values.name === "") return showMessage("اكمل الحقول المطلوبة.", true);
  const id = editing[type];
  save((d) => {
    if (id) Object.assign(d[type].find((x) => x.id === id), values);
    else d[type].push({ id: newId(), ...values });
  }, "تم الحفظ.");
  form.hidden = true;
}

function showPreview(url) {
  const image = $("#image-preview");
  image.hidden = !url;
  if (url) image.src = url;
}

// The photo stays in the browser's memory; nothing is uploaded.
async function uploadImage(event) {
  const file = event.target.files[0];
  if (!file) return;
  const form = $("#shops-form");
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
    const canvas = el("canvas", { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    form.image.value = canvas.toDataURL("image/jpeg", 0.8);
    showPreview(form.image.value);
    showMessage("تمت إضافة الصورة. اضغط «حفظ».");
  } catch {
    showMessage("تعذر قراءة الصورة. استخدم JPG أو PNG.", true);
  }
}

/* ================= Navigation (one file, pages after "#") ================= */

const TITLES = { home: "الرئيسية", categories: "الأقسام", discounts: "المحلات والخصومات", shop: "تفاصيل العرض", login: "دخول الإدارة", admin: "لوحة التحكم" };

function route() {
  const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(query);
  let name = TITLES[path] ? path : "home";
  if (name === "admin" && !loggedIn) name = "login";
  if (name === "login" && loggedIn) name = "admin";
  view = name;
  const isPublic = view !== "admin" && view !== "login";

  $$("[data-view]").forEach((node) => (node.hidden = !(node.dataset.view === view || (node.dataset.view === "public" && isPublic))));
  $$("[data-nav]").forEach((link) => {
    if (link.dataset.nav === name) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.body.className = view === "admin" ? "admin-page" : view === "login" ? "login-page" : "";
  document.title = `${TITLES[name]} | إسعاده`;
  $("#toast").hidden = true;

  if (view === "home") homePage(publicData());
  if (view === "categories") categoriesPage(publicData());
  if (view === "discounts") {
    category = params.get("category") || "";
    discountsPage();
  }
  if (view === "shop") shopPage(publicData(), params.get("id"));
  if (view === "admin") {
    render();
    showMessage("");
    $("#dashboard").hidden = false;
  }

  window.scrollTo({ top: 0, behavior: "instant" });
}

function setUp() {
  $("#search").addEventListener("input", discountsPage);
  $("#login-form").addEventListener("submit", (event) => {
    event.preventDefault();
    loggedIn = true; // demo only: there is no real login in this copy
    location.hash = "#/admin";
    route();
  });
  for (const type of Object.keys(editing)) {
    const form = $(`#${type}-form`);
    $(`[data-new="${type}"]`).onclick = () => openForm(type);
    form.querySelector("[data-cancel]").onclick = () => (form.hidden = true);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitForm(type, form);
    });
  }
  $$("[data-tab]").forEach((tab) => {
    tab.onclick = () => {
      $$("[data-tab]").forEach((t) => t.setAttribute("aria-pressed", String(t === tab)));
      $$("[data-panel]").forEach((panel) => (panel.hidden = panel.dataset.panel !== tab.dataset.tab));
    };
  });
  $("#admin-search").addEventListener("input", render);
  $("#image-file").addEventListener("change", uploadImage);
  $("#logout").onclick = () => {
    loggedIn = false;
    location.hash = "#/";
  };
  $("#reset").onclick = () => {
    if (!confirm("إرجاع كل البيانات التجريبية كما كانت؟")) return;
    data = structuredClone(window.DEMO_DATA);
    $$("form.panel").forEach((form) => (form.hidden = true));
    render();
    showMessage("تم إرجاع البيانات الأصلية.");
  };
  window.addEventListener("hashchange", route);
  route();
}

setUp();
