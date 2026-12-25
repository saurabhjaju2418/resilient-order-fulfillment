"use strict";
/* Glass console: live API when connected, full sample engine otherwise.
   Sample mode mirrors the real API rules (idempotency, lifecycle, outbox,
   viewer read-only) so drills behave the same in both modes. */

const FLOW = ["RECEIVED", "RESERVED", "PICKING", "SHIPPED", "DELIVERED"];
const ALLOWED = {
  RECEIVED: ["RESERVED", "CANCELLED"], RESERVED: ["PICKING", "CANCELLED"],
  PICKING: ["SHIPPED", "CANCELLED"], SHIPPED: ["DELIVERED"],
  DELIVERED: [], CANCELLED: []
};

const I18N = {
  en: {
    title: "Resilient Order Fulfillment", subtitle: "An order is never lost and never duplicated.",
    language: "Language", theme: "Theme", themeGlass: "Glass", themeDark: "Dark",
    themeSystem: "System", themeDay: "Day", role: "Role", operator: "Operator",
    viewer: "Viewer (read-only)", createOrder: "Create order",
    createHint: "Every create carries an Idempotency-Key. Sending the same request again returns the same order — never a duplicate.",
    externalRef: "Order reference", customerRef: "Customer reference", sku: "SKU",
    quantity: "Quantity", idemKey: "Idempotency-Key (auto-generated)",
    create: "Create order", replay: "Replay same request", newKey: "New key + reference",
    orders: "Orders", refresh: "Refresh", orderDetail: "Order detail",
    moveTo: "Move order to", dangerZone: "Cancel order",
    cancelHint: "Cancelling releases any reserved stock. It is kept separate from normal steps and needs two taps.",
    outbox: "Outbox events (proof of every step)", drills: "Failure drills",
    drillsHint: "Try to break it. The system answers in plain English and nothing is lost or duplicated.",
    drillDuplicate: "1. Send duplicate request", drillIllegal: "2. Try an illegal jump",
    drillStale: "3. Try a stale update", api: "API",
    apiBase: "Backend base URL (empty = sample mode)", connect: "Connect",
    useSample: "Use sample data", apiCreate: "create (Idempotency-Key required)",
    apiEvents: "outbox events", apiDocs: "OpenAPI docs on the backend",
    footer: "Building phase: Phase A+B. Sample mode runs fully in your browser; connect the Render backend for live data. MIT licence.",
    sampleMode: "Sample data — backend not connected. Everything still works in your browser.",
    liveMode: "Live backend connected: ", waking: "Backend is waking up (free tier can take a minute) — showing sample data meanwhile.",
    empty: "No orders yet. Create your first order above — it takes one tap.",
    viewerReason: "You are a viewer (read-only). Switch role to Operator to make changes.",
    created: "Order created: ", replayed: "Same request replayed — original order returned, no duplicate: ",
    moved: "Order moved to ", cancelled: "Order cancelled and reserved stock released.",
    cancel: "Cancel this order", cancelConfirm: "Tap again to confirm cancel",
    cancelUnavailable: "Cancel is not available now: shipped or finished orders cannot be cancelled.",
    selectFirst: "Select or create an order first, then run the drill.",
    drillDupOk: "Duplicate sent. Result: same order returned, no duplicate created. ",
    drillIllegalOk: "Illegal jump refused with a clear reason: ",
    drillStaleOk: "Stale update refused — reload before retrying: ",
    selected: "Selected", version: "version", lines: "Lines", reserved: "reserved",
    status: "Status", errorPrefix: "Error: ", fixPrefix: "Fix: ",
    connectFail: "Could not reach that backend. Check the URL, or keep using sample data.",
    connected: "Connected. Live orders loaded."
  },
  hi: {
    title: "Resilient Order Fulfillment", subtitle: "Order kabhi khoya nahi, kabhi duplicate nahi.",
    language: "भाषा", theme: "थीम", themeGlass: "ग्लास", themeDark: "डार्क",
    themeSystem: "सिस्टम", themeDay: "दिन", role: "भूमिका", operator: "ऑपरेटर",
    viewer: "दर्शक (केवल देखें)", createOrder: "Order बनाएँ",
    createHint: "हर create के साथ Idempotency-Key जाता है। वही request दोबारा भेजने पर वही order मिलता है — duplicate कभी नहीं।",
    externalRef: "Order reference", customerRef: "Customer reference", sku: "SKU",
    quantity: "मात्रा", idemKey: "Idempotency-Key (अपने आप बना)",
    create: "Order बनाएँ", replay: "वही request दोबारा भेजें", newKey: "नई key + reference",
    orders: "Orders", refresh: "Refresh करें", orderDetail: "Order की जानकारी",
    moveTo: "Order को आगे बढ़ाएँ", dangerZone: "Order cancel करें",
    cancelHint: "Cancel करने से reserved stock छूट जाता है। यह सामान्य steps से अलग है और दो tap चाहिए।",
    outbox: "Outbox events (हर step का सबूत)", drills: "Failure drills",
    drillsHint: "तोड़ने की कोशिश करो। System साफ़ भाषा में जवाब देगा, कुछ खोएगा या duplicate नहीं होगा।",
    drillDuplicate: "1. Duplicate request भेजें", drillIllegal: "2. गलत jump आज़माएँ",
    drillStale: "3. पुराना update आज़माएँ", api: "API",
    apiBase: "Backend base URL (खाली = sample mode)", connect: "Connect करें",
    useSample: "Sample data इस्तेमाल करें", apiCreate: "create (Idempotency-Key ज़रूरी)",
    apiEvents: "outbox events", apiDocs: "Backend पर OpenAPI docs",
    footer: "Building phase: Phase A+B. Sample mode पूरी तरह browser में चलता है; live data के लिए Render backend जोड़ें। MIT licence.",
    sampleMode: "Sample data — backend जुड़ा नहीं है। सब कुछ browser में काम करता है।",
    liveMode: "Live backend जुड़ा है: ", waking: "Backend जाग रहा है (free tier में एक मिनट लग सकता है) — तब तक sample data दिख रहा है।",
    empty: "अभी कोई order नहीं है। ऊपर पहला order बनाएँ — एक tap लगेगा।",
    viewerReason: "आप दर्शक हैं (केवल देखें)। बदलाव के लिए भूमिका Operator करें।",
    created: "Order बन गया: ", replayed: "वही request दोबारा गया — असली order मिला, duplicate नहीं: ",
    moved: "Order आगे बढ़ा: ", cancelled: "Order cancel हुआ और reserved stock छूट गया।",
    cancel: "यह order cancel करें", cancelConfirm: "पक्का करने के लिए फिर tap करें",
    cancelUnavailable: "अभी cancel नहीं हो सकता: shipped या पूरे हुए order cancel नहीं होते।",
    selectFirst: "पहले order चुनें या बनाएँ, फिर drill चलाएँ।",
    drillDupOk: "Duplicate भेजा। नतीजा: वही order मिला, duplicate नहीं बना। ",
    drillIllegalOk: "गलत jump साफ़ कारण के साथ रोका गया: ",
    drillStaleOk: "पुराना update रोका गया — दोबारा कोशिश से पहले reload करें: ",
    selected: "चुना गया", version: "version", lines: "Lines", reserved: "reserved",
    status: "स्थिति", errorPrefix: "गलती: ", fixPrefix: "ठीक करें: ",
    connectFail: "Backend तक नहीं पहुँच पाए। URL जाँचें, या sample data इस्तेमाल करते रहें।",
    connected: "जुड़ गया। Live orders आ गए।"
  },
  ar: {
    title: "تنفيذ الطلبات المرن", subtitle: "الطلب لا يضيع أبدًا ولا يتكرر أبدًا.",
    language: "اللغة", theme: "المظهر", themeGlass: "زجاجي", themeDark: "داكن",
    themeSystem: "النظام", themeDay: "نهاري", role: "الدور", operator: "مشغّل",
    viewer: "مشاهد (للقراءة فقط)", createOrder: "إنشاء طلب",
    createHint: "كل إنشاء يحمل مفتاح عدم تكرار. إرسال الطلب نفسه مرة أخرى يعيد الطلب الأصلي — دون تكرار أبدًا.",
    externalRef: "مرجع الطلب", customerRef: "مرجع العميل", sku: "رمز المنتج",
    quantity: "الكمية", idemKey: "مفتاح عدم التكرار (يُنشأ تلقائيًا)",
    create: "إنشاء الطلب", replay: "إعادة إرسال الطلب نفسه", newKey: "مفتاح ومرجع جديدان",
    orders: "الطلبات", refresh: "تحديث", orderDetail: "تفاصيل الطلب",
    moveTo: "نقل الطلب إلى", dangerZone: "إلغاء الطلب",
    cancelHint: "الإلغاء يحرر المخزون المحجوز. وهو منفصل عن الخطوات العادية ويحتاج نقرتين.",
    outbox: "أحداث الصادر (دليل كل خطوة)", drills: "تدريبات الفشل",
    drillsHint: "حاول كسر النظام. سيرد بلغة واضحة ولن يضيع أو يتكرر شيء.",
    drillDuplicate: "1. إرسال طلب مكرر", drillIllegal: "2. تجربة قفزة غير مسموحة",
    drillStale: "3. تجربة تحديث قديم", api: "واجهة البرمجة",
    apiBase: "رابط الخادم الأساسي (فارغ = وضع العينة)", connect: "اتصال",
    useSample: "استخدام بيانات العينة", apiCreate: "إنشاء (مفتاح عدم التكرار مطلوب)",
    apiEvents: "أحداث الصادر", apiDocs: "وثائق OpenAPI على الخادم",
    footer: "مرحلة البناء: A+B. وضع العينة يعمل بالكامل في المتصفح؛ صل خادم Render للبيانات الحية. رخصة MIT.",
    sampleMode: "بيانات عينة — الخادم غير متصل. كل شيء يعمل في متصفحك.",
    liveMode: "الخادم الحي متصل: ", waking: "الخادم يستيقظ (قد يستغرق دقيقة) — نعرض بيانات العينة في هذه الأثناء.",
    empty: "لا طلبات بعد. أنشئ أول طلب أعلاه — بنقرة واحدة.",
    viewerReason: "أنت مشاهد (للقراءة فقط). بدّل الدور إلى مشغّل لإجراء التغييرات.",
    created: "تم إنشاء الطلب: ", replayed: "أُعيد الطلب نفسه — عاد الطلب الأصلي دون تكرار: ",
    moved: "انتقل الطلب إلى ", cancelled: "أُلغي الطلب وحُرر المخزون المحجوز.",
    cancel: "إلغاء هذا الطلب", cancelConfirm: "انقر مرة أخرى لتأكيد الإلغاء",
    cancelUnavailable: "الإلغاء غير متاح الآن: الطلبات المشحونة أو المنتهية لا تُلغى.",
    selectFirst: "اختر طلبًا أو أنشئه أولًا ثم شغّل التدريب.",
    drillDupOk: "أُرسل المكرر. النتيجة: عاد الطلب نفسه دون إنشاء مكرر. ",
    drillIllegalOk: "رُفضت القفزة غير المسموحة بسبب واضح: ",
    drillStaleOk: "رُفض التحديث القديم — أعد التحميل قبل المحاولة: ",
    selected: "محدد", version: "الإصدار", lines: "البنود", reserved: "محجوز",
    status: "الحالة", errorPrefix: "خطأ: ", fixPrefix: "الإصلاح: ",
    connectFail: "تعذر الوصول إلى الخادم. تحقق من الرابط أو تابع ببيانات العينة.",
    connected: "تم الاتصال. حُمّلت الطلبات الحية."
  },
  es: {
    title: "Resilient Order Fulfillment", subtitle: "Un pedido nunca se pierde y nunca se duplica.",
    language: "Idioma", theme: "Tema", themeGlass: "Cristal", themeDark: "Oscuro",
    themeSystem: "Sistema", themeDay: "Día", role: "Rol", operator: "Operador",
    viewer: "Espectador (solo lectura)", createOrder: "Crear pedido",
    createHint: "Cada creación lleva una Idempotency-Key. Enviar la misma solicitud otra vez devuelve el mismo pedido, nunca un duplicado.",
    externalRef: "Referencia del pedido", customerRef: "Referencia del cliente", sku: "SKU",
    quantity: "Cantidad", idemKey: "Idempotency-Key (automática)",
    create: "Crear pedido", replay: "Repetir la misma solicitud", newKey: "Nueva clave + referencia",
    orders: "Pedidos", refresh: "Actualizar", orderDetail: "Detalle del pedido",
    moveTo: "Mover pedido a", dangerZone: "Cancelar pedido",
    cancelHint: "Cancelar libera el stock reservado. Está separado de los pasos normales y necesita dos toques.",
    outbox: "Eventos outbox (prueba de cada paso)", drills: "Pruebas de fallo",
    drillsHint: "Intenta romperlo. El sistema responde en lenguaje claro y nada se pierde ni se duplica.",
    drillDuplicate: "1. Enviar solicitud duplicada", drillIllegal: "2. Probar un salto ilegal",
    drillStale: "3. Probar una actualización vieja", api: "API",
    apiBase: "URL base del backend (vacío = modo muestra)", connect: "Conectar",
    useSample: "Usar datos de muestra", apiCreate: "crear (Idempotency-Key obligatoria)",
    apiEvents: "eventos outbox", apiDocs: "Docs OpenAPI en el backend",
    footer: "Fase de construcción: A+B. El modo muestra corre en tu navegador; conecta el backend de Render para datos en vivo. Licencia MIT.",
    sampleMode: "Datos de muestra — backend no conectado. Todo funciona en tu navegador.",
    liveMode: "Backend en vivo conectado: ", waking: "El backend está despertando (puede tardar un minuto); mientras tanto, datos de muestra.",
    empty: "Aún no hay pedidos. Crea el primero arriba, con un toque.",
    viewerReason: "Eres espectador (solo lectura). Cambia el rol a Operador para hacer cambios.",
    created: "Pedido creado: ", replayed: "Solicitud repetida: volvió el pedido original, sin duplicado: ",
    moved: "Pedido movido a ", cancelled: "Pedido cancelado y stock reservado liberado.",
    cancel: "Cancelar este pedido", cancelConfirm: "Toca otra vez para confirmar",
    cancelUnavailable: "Cancelar no está disponible ahora: los pedidos enviados o terminados no se cancelan.",
    selectFirst: "Selecciona o crea un pedido primero y luego ejecuta la prueba.",
    drillDupOk: "Duplicado enviado. Resultado: mismo pedido, sin duplicado. ",
    drillIllegalOk: "Salto ilegal rechazado con motivo claro: ",
    drillStaleOk: "Actualización vieja rechazada: recarga antes de reintentar: ",
    selected: "Seleccionado", version: "versión", lines: "Líneas", reserved: "reservado",
    status: "Estado", errorPrefix: "Error: ", fixPrefix: "Solución: ",
    connectFail: "No se pudo llegar al backend. Revisa la URL o sigue con datos de muestra.",
    connected: "Conectado. Pedidos en vivo cargados."
  }
};

const $ = (id) => document.getElementById(id);
const state = {
  lang: localStorage.getItem("rof-lang") || "en",       // English default, never auto-switch
  theme: localStorage.getItem("rof-theme") || "glass",
  role: localStorage.getItem("rof-role") || "operator",
  apiBase: localStorage.getItem("rof-api") || "",
  live: false, orders: [], selectedId: null, events: [],
  lastCreate: null, cancelArmed: false
};
const t = (k) => (I18N[state.lang] && I18N[state.lang][k]) || I18N.en[k] || k;
const uid = () => (crypto.randomUUID ? crypto.randomUUID()
  : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));

/* ---------- sample engine (mirrors API rules) ---------- */
const sample = { orders: [], byKey: new Map(), events: new Map() };
function sampleSeed() {
  if (sample.orders.length) return;
  const seed = [
    { externalRef: "WEB-1001", customerRef: "customer-demo", sku: "SKU-RED-01", quantity: 2, steps: ["RESERVED", "PICKING"] },
    { externalRef: "WEB-1002", customerRef: "customer-asha", sku: "SKU-BLU-07", quantity: 1, steps: [] },
    { externalRef: "WEB-1003", customerRef: "customer-omar", sku: "SKU-GRN-03", quantity: 5, steps: ["RESERVED", "PICKING", "SHIPPED", "DELIVERED"] }
  ];
  seed.forEach((s, i) => {
    const { order } = sampleCreate(s, "sample-key-" + i);
    s.steps.forEach((st) => sampleTransition(order.id, st));
  });
}
function sampleCreate(req, key) {
  const hash = JSON.stringify(req);
  if (sample.byKey.has(key)) {
    const prev = sample.byKey.get(key);
    if (prev.hash !== hash) throw { code: "IDEMPOTENCY_KEY_REUSED",
      message: "This Idempotency-Key was already used for a different order payload.",
      fix: "Use a new Idempotency-Key for a new order." };
    return { order: prev.order, replay: true };
  }
  if (sample.orders.some((o) => o.externalRef === req.externalRef)) throw {
    code: "EXTERNAL_REF_EXISTS",
    message: "An order with externalRef '" + req.externalRef + "' already exists.",
    fix: "Use a different externalRef." };
  const now = new Date().toISOString();
  const order = { id: uid(), externalRef: req.externalRef, customerRef: req.customerRef,
    status: "RECEIVED", version: 0, createdAt: now, updatedAt: now,
    lines: [{ sku: req.sku, quantity: req.quantity, reservedQuantity: 0 }] };
  sample.orders.unshift(order);
  sample.byKey.set(key, { hash, order });
  sample.events.set(order.id, [{ id: uid(), eventType: "ORDER_CREATED",
    payload: JSON.stringify({ orderId: order.id, status: "RECEIVED" }), createdAt: now }]);
  return { order, replay: false };
}
function sampleTransition(id, next, expectedVersion) {
  const order = sample.orders.find((o) => o.id === id);
  if (!order) throw { code: "ORDER_NOT_FOUND", message: "No such order.", fix: "Refresh the list." };
  if (expectedVersion != null && expectedVersion !== order.version) throw {
    code: "VERSION_CONFLICT",
    message: "Order was changed by someone else (expected version " + expectedVersion + ", current " + order.version + ").",
    fix: "Reload the order, then retry." };
  if (!ALLOWED[order.status].includes(next)) throw {
    code: "ILLEGAL_TRANSITION",
    message: "Cannot move order from " + order.status + " to " + next + ".",
    fix: "Allowed next: " + (ALLOWED[order.status].join(", ") || "none — finished") + "." };
  const from = order.status;
  order.status = next; order.version += 1; order.updatedAt = new Date().toISOString();
  if (next === "RESERVED") order.lines.forEach((l) => { l.reservedQuantity = l.quantity; });
  if (next === "CANCELLED") order.lines.forEach((l) => { l.reservedQuantity = 0; });
  sample.events.get(id).push({ id: uid(), eventType: "ORDER_STATUS_CHANGED",
    payload: JSON.stringify({ orderId: id, from, to: next }), createdAt: order.updatedAt });
  return order;
}

/* ---------- data layer ---------- */
async function api(path, options = {}) {
  const res = await fetch(state.apiBase.replace(/\/$/, "") + path, {
    ...options,
    headers: { "Content-Type": "application/json", "X-Role": state.role, ...(options.headers || {}) }
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw { code: body.code || "HTTP_" + res.status,
    message: body.message || res.statusText, fix: body.fix || "" };
  return { body, replay: res.headers.get("Idempotent-Replay") === "true" };
}
function requireOperator() {
  if (state.role !== "operator") throw { code: "VIEWER_READ_ONLY",
    message: t("viewerReason"), fix: t("viewerReason") };
}
async function loadOrders() {
  if (state.live) {
    const { body } = await api("/api/v1/orders");
    state.orders = body;
  } else {
    sampleSeed();
    state.orders = sample.orders;
  }
  if (!state.orders.some((o) => o.id === state.selectedId)) {
    state.selectedId = state.orders.length ? state.orders[0].id : null;
  }
  await loadEvents();
  render();
}
async function loadEvents() {
  if (!state.selectedId) { state.events = []; return; }
  if (state.live) {
    const { body } = await api("/api/v1/orders/" + state.selectedId + "/events");
    state.events = body;
  } else {
    state.events = sample.events.get(state.selectedId) || [];
  }
}
async function doCreate(req, key) {
  requireOperator();
  if (state.live) {
    const { body, replay } = await api("/api/v1/orders", {
      method: "POST", headers: { "Idempotency-Key": key },
      body: JSON.stringify({ externalRef: req.externalRef, customerRef: req.customerRef,
        lines: [{ sku: req.sku, quantity: req.quantity }] })
    });
    return { order: body, replay };
  }
  return sampleCreate(req, key);
}
async function doTransition(id, next, expectedVersion) {
  requireOperator();
  if (state.live) {
    const { body } = await api("/api/v1/orders/" + id + "/transitions", {
      method: "POST", body: JSON.stringify({ status: next, expectedVersion }) });
    return body;
  }
  return sampleTransition(id, next, expectedVersion);
}

/* ---------- rendering ---------- */
function showError(err) {
  const toast = $("toast");
  toast.hidden = false;
  toast.textContent = t("errorPrefix") + (err.message || err) +
    (err.fix ? " " + t("fixPrefix") + err.fix : "");
}
function clearError() { $("toast").hidden = true; }
function selected() { return state.orders.find((o) => o.id === state.selectedId) || null; }

function render() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === "ar" ? "rtl" : "ltr";
  const theme = state.theme === "system"
    ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "day")
    : state.theme;
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $("lang").value = state.lang; $("theme").value = state.theme; $("role").value = state.role;
  $("modeBanner").textContent = state.live ? t("liveMode") + state.apiBase : t("sampleMode");

  const viewer = state.role !== "operator";
  ["createBtn", "replayBtn", "drillDuplicate", "drillIllegal", "drillStale"].forEach((id) => { $(id).disabled = viewer; });
  $("createReason").textContent = viewer ? t("viewerReason") : "";

  const list = $("orderList");
  list.innerHTML = "";
  $("emptyState").hidden = state.orders.length > 0;
  $("emptyState").textContent = t("empty");
  state.orders.forEach((o) => {
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "order-card";
    btn.setAttribute("aria-pressed", o.id === state.selectedId ? "true" : "false");
    const badgeCls = o.status === "DELIVERED" ? "ok" : o.status === "CANCELLED" ? "bad" : "";
    btn.innerHTML = "";
    const ref = document.createElement("span"); ref.className = "ref";
    ref.textContent = (o.id === state.selectedId ? "✓ " + t("selected") + " · " : "") + o.externalRef;
    const meta = document.createElement("span"); meta.className = "meta";
    meta.textContent = o.customerRef + " · " + t("version") + " " + o.version + " · " +
      o.lines.map((l) => l.sku + " ×" + l.quantity).join(", ");
    const badge = document.createElement("span"); badge.className = "badge " + badgeCls;
    badge.textContent = o.status;
    btn.append(ref, meta, badge);
    btn.addEventListener("click", async () => {
      state.selectedId = o.id; state.cancelArmed = false;
      try { await loadEvents(); } catch (e) { showError(e); }
      render();
    });
    list.appendChild(btn);
  });

  const order = selected();
  $("detailPanel").hidden = !order;
  if (order) {
    const idx = FLOW.indexOf(order.status);
    const timeline = FLOW.map((s, i) => {
      const cls = order.status === "CANCELLED" ? "" : i < idx ? "done" : i === idx ? "current" : "";
      const mark = cls === "done" ? "✓ " : cls === "current" ? "● " : "";
      return `<li class="${cls}">${mark}${s}</li>`;
    }).join("") + (order.status === "CANCELLED" ? `<li class="current">✕ CANCELLED</li>` : "");
    $("detailBody").innerHTML =
      `<p><strong>${escapeHtml(order.externalRef)}</strong> · ${escapeHtml(order.customerRef)} · ` +
      `${t("status")}: <span class="badge">${order.status}</span> · ${t("version")} ${order.version}</p>` +
      `<ol class="timeline">${timeline}</ol>` +
      `<p>${t("lines")}: ${order.lines.map((l) =>
        `${escapeHtml(l.sku)} ×${l.quantity} (${t("reserved")} ${l.reservedQuantity})`).join(", ")}</p>`;

    const btns = $("transitionBtns"); btns.innerHTML = "";
    ALLOWED[order.status].filter((s) => s !== "CANCELLED").forEach((next) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "primary"; b.textContent = "→ " + next;
      b.disabled = viewer;
      b.addEventListener("click", () => act(async () => {
        await doTransition(order.id, next, order.version);
        toastOk(t("moved") + next + " · " + order.externalRef);
      }));
      btns.appendChild(b);
    });
    $("transitionReason").textContent = viewer ? t("viewerReason")
      : ALLOWED[order.status].filter((s) => s !== "CANCELLED").length === 0
        ? t("cancelUnavailable") : "";

    const canCancel = ALLOWED[order.status].includes("CANCELLED");
    const cancelBtn = $("cancelBtn");
    cancelBtn.textContent = state.cancelArmed ? t("cancelConfirm") : t("cancel");
    cancelBtn.classList.toggle("armed", state.cancelArmed);
    cancelBtn.disabled = viewer || !canCancel;
    $("cancelReason").textContent = viewer ? t("viewerReason")
      : canCancel ? "" : t("cancelUnavailable");

    $("eventList").innerHTML = state.events.map((e) =>
      `<li><strong>${escapeHtml(e.eventType)}</strong> <code>${escapeHtml(e.payload)}</code><br>` +
      `<span class="meta">${escapeHtml(e.createdAt)}</span></li>`).join("");
  }
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toastOk(msg) {
  const toast = $("toast"); toast.hidden = false; toast.textContent = msg;
}
async function act(fn) {
  clearError();
  try { await fn(); await loadOrders(); }
  catch (e) { showError(e); render(); }
}

/* ---------- wiring ---------- */
function freshKeyAndRef() {
  $("idemKey").value = uid();
  $("externalRef").value = "WEB-" + Math.floor(1000 + Math.random() * 9000);
}
function formRequest() {
  return { externalRef: $("externalRef").value.trim(),
    customerRef: $("customerRef").value.trim(),
    sku: $("sku").value.trim(),
    quantity: Math.max(1, parseInt($("quantity").value, 10) || 1) };
}
$("createBtn").addEventListener("click", () => act(async () => {
  const req = formRequest(), key = $("idemKey").value.trim() || uid();
  const { order, replay } = await doCreate(req, key);
  state.lastCreate = { req, key };
  state.selectedId = order.id;
  toastOk((replay ? t("replayed") : t("created")) + order.externalRef);
}));
$("replayBtn").addEventListener("click", () => act(async () => {
  const last = state.lastCreate || { req: formRequest(), key: $("idemKey").value.trim() };
  const { order } = await doCreate(last.req, last.key);
  state.selectedId = order.id;
  toastOk(t("replayed") + order.externalRef);
}));
$("newKeyBtn").addEventListener("click", () => { freshKeyAndRef(); clearError(); });
$("refreshBtn").addEventListener("click", () => act(async () => {}));
$("cancelBtn").addEventListener("click", () => {
  const order = selected(); if (!order) return;
  if (!state.cancelArmed) { state.cancelArmed = true; render(); return; }
  state.cancelArmed = false;
  act(async () => {
    await doTransition(order.id, "CANCELLED", order.version);
    toastOk(t("cancelled"));
  });
});
$("drillDuplicate").addEventListener("click", () => act(async () => {
  if (!state.lastCreate) {
    const req = formRequest(), key = $("idemKey").value.trim() || uid();
    const first = await doCreate(req, key);
    state.lastCreate = { req, key };
    state.selectedId = first.order.id;
  }
  const last = state.lastCreate;
  const { order } = await doCreate(last.req, last.key);
  $("drillResult").textContent = t("drillDupOk") + order.externalRef;
}));
$("drillIllegal").addEventListener("click", async () => {
  const order = selected();
  if (!order) { $("drillResult").textContent = t("selectFirst"); return; }
  const illegal = FLOW.concat("CANCELLED").find((s) => !ALLOWED[order.status].includes(s) && s !== order.status);
  try {
    await doTransition(order.id, illegal, order.version);
    $("drillResult").textContent = "Unexpected: transition succeeded.";
  } catch (e) {
    $("drillResult").textContent = t("drillIllegalOk") + e.message + " " + (e.fix || "");
  }
  render();
});
$("drillStale").addEventListener("click", async () => {
  const order = selected();
  if (!order) { $("drillResult").textContent = t("selectFirst"); return; }
  const next = ALLOWED[order.status].find((s) => s !== "CANCELLED") || "RESERVED";
  try {
    await doTransition(order.id, next, order.version + 99);
    $("drillResult").textContent = "Unexpected: stale update succeeded.";
  } catch (e) {
    $("drillResult").textContent = t("drillStaleOk") + e.message + " " + (e.fix || "");
  }
  render();
});
$("lang").addEventListener("change", (e) => {
  state.lang = e.target.value; localStorage.setItem("rof-lang", state.lang); render();
});
$("theme").addEventListener("change", (e) => {
  state.theme = e.target.value; localStorage.setItem("rof-theme", state.theme); render();
});
$("role").addEventListener("change", (e) => {
  state.role = e.target.value; localStorage.setItem("rof-role", state.role); render();
});
$("saveApiBtn").addEventListener("click", async () => {
  state.apiBase = $("apiBase").value.trim();
  localStorage.setItem("rof-api", state.apiBase);
  if (!state.apiBase) { state.live = false; await loadOrders(); return; }
  $("modeBanner").textContent = t("waking");
  try {
    state.live = true;
    await loadOrders();
    toastOk(t("connected"));
  } catch (e) {
    state.live = false;
    showError({ message: t("connectFail"), fix: "" });
    await loadOrders();
  }
});
$("sampleBtn").addEventListener("click", async () => {
  state.live = false; state.apiBase = ""; $("apiBase").value = "";
  localStorage.setItem("rof-api", "");
  await loadOrders();
});

/* ---------- boot ---------- */
freshKeyAndRef();
$("apiBase").value = state.apiBase;
(async () => {
  if (state.apiBase) {
    try { state.live = true; await loadOrders(); return; }
    catch (e) { state.live = false; }
  }
  await loadOrders();
})();
