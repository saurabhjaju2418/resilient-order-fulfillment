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
    themeSystem: "System", themeDay: "Day", gem: "Gem", gemDefault: "Default", role: "Role", operator: "Operator",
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
    helpTitle: "Help — how it works (plain English)",
    helpWhatH: "What is this for?",
    helpWhat: "Online shops sometimes create the same order twice — a double tap, a slow network, an automatic retry. This app shows how to stop that: one order stays one order, it moves step by step to delivery, and every step leaves proof.",
    helpWhoH: "Who uses it?",
    helpWho: "A shop or warehouse operator moves orders forward. A viewer can only watch. Customers never touch this screen — it is the back-office control panel. Trying it here is safe: sample data runs only in your browser.",
    helpStepsH: "Use it step by step",
    helpStep1: "Tap Create order. A new order appears as RECEIVED.",
    helpStep2: "Tap Replay same request. The same order comes back — no duplicate is created. That is the main trick.",
    helpStep3: "Open the order and tap the next-step button: RESERVED, then PICKING, SHIPPED, DELIVERED. Only allowed steps are shown.",
    helpStep4: "Try the three Failure drills below. The app refuses bad moves and explains why in plain words.",
    helpStep5: "To cancel, use the separate Cancel area (two taps) — only before shipping.",
    helpExampleH: "Example",
    helpExample: "Asha orders 2 red items. Her phone retries and sends the order twice, but only one order exists. The warehouse reserves stock, picks, ships and delivers. If someone tries to jump straight from RECEIVED to SHIPPED, the app says no and lists the allowed next step.",
    helpBgH: "What happens in the background (simple words)",
    helpBg: "Each create carries a unique key, like a ticket number. The system remembers the key, so a repeat returns the first order. A fixed step map blocks illegal jumps. Every change also writes a proof note (outbox event) in the same save, so the history can never disagree with the order.",
    apiNote: "/api/v1 in simple words: this is the address developers use to talk to the backend. v1 means version 1, so future changes will not break older apps. Not a developer? Ignore it — sample mode needs no backend.",
    footer: "Building (Phase A+B) — live demo console, sample mode by default. Sample mode runs fully in your browser; connect a backend for live data. MIT licence.",
    sampleMode: "Sample data — backend not connected. Everything still works in your browser.",
    liveMode: "Live backend connected: ", waking: "Backend is waking up (free tier can take 1–2 minutes) — sample data below works now and live data will replace it automatically. Sample changes will not carry over.",
    empty: "No orders yet. Create your first order above — it takes one tap.",
    loadingOrders: "Loading orders… the free backend can take up to a minute to wake up. Please wait — this screen is not stuck.",
    timeoutMsg: "The backend did not answer in 150 seconds.",
    wakeWaited: " Waited ", wakeSeconds: "s so far (trying again automatically).",
    wakeFailed: "Backend is still not reachable after 150 seconds — you are in sample mode and everything below still works. Tap Refresh to try waking it again.",
    timeoutFix: "It may still be waking up. Tap Refresh to try again, or use sample data meanwhile.",
    helpSafetyH: "Safety, in simple words",
    helpSafety: "This public demo needs no password, so anyone can try it — that is on purpose, and the data is only practice data. For real use, the owner can set a secret API key on the server (API_KEY); after that, only requests carrying that key can change anything, while viewing stays open. The server also refuses more than 120 requests a minute from one address, so nobody can flood it. Lists return at most 100 orders at a time, so the page stays fast even with lots of data.",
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
    themeSystem: "सिस्टम", themeDay: "दिन", gem: "रत्न", gemDefault: "डिफ़ॉल्ट", role: "भूमिका", operator: "ऑपरेटर",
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
    helpTitle: "मदद — यह कैसे काम करता है (आसान भाषा में)",
    helpWhatH: "यह किस काम का है?",
    helpWhat: "ऑनलाइन दुकानों में कभी-कभी एक ही order दो बार बन जाता है — double tap, धीमा network या अपने आप retry। यह app दिखाता है कि इसे कैसे रोकें: एक order एक ही रहता है, कदम-दर-कदम delivery तक जाता है, और हर कदम का सबूत रहता है।",
    helpWhoH: "इसे कौन इस्तेमाल करता है?",
    helpWho: "दुकान या warehouse का operator order आगे बढ़ाता है। Viewer सिर्फ देख सकता है। Customer इस screen को नहीं छूता — यह पीछे के office का control panel है। यहाँ आज़माना सुरक्षित है: sample data सिर्फ आपके browser में चलता है।",
    helpStepsH: "कदम-दर-कदम इस्तेमाल करें",
    helpStep1: "Create order दबाएँ। नया order RECEIVED स्थिति में दिखेगा।",
    helpStep2: "Replay same request दबाएँ। वही order वापस आएगा — duplicate नहीं बनेगा। यही मुख्य तरकीब है।",
    helpStep3: "Order खोलकर अगला कदम दबाएँ: RESERVED, फिर PICKING, SHIPPED, DELIVERED। सिर्फ सही कदम दिखते हैं।",
    helpStep4: "नीचे तीन Failure drills आज़माएँ। App गलत कदम रोककर आसान भाषा में कारण बताता है।",
    helpStep5: "Cancel करना हो तो अलग Cancel क्षेत्र इस्तेमाल करें (दो tap) — सिर्फ shipping से पहले।",
    helpExampleH: "उदाहरण",
    helpExample: "Asha 2 लाल चीज़ें मंगाती है। उसका phone retry करके order दो बार भेजता है, फिर भी order एक ही रहता है। Warehouse stock reserve करता है, picking, shipping और delivery होती है। कोई RECEIVED से सीधे SHIPPED जाने की कोशिश करे तो app मना करके सही अगला कदम बताता है।",
    helpBgH: "पीछे क्या होता है (आसान शब्दों में)",
    helpBg: "हर create के साथ एक अनोखी key जाती है, ticket number जैसी। System key याद रखता है, इसलिए दोहराने पर पहला order ही मिलता है। तय कदमों का नक्शा गलत jump रोकता है। हर बदलाव के साथ उसी save में सबूत की पर्ची (outbox event) लिखी जाती है, ताकि इतिहास order से कभी अलग न हो।",
    apiNote: "/api/v1 आसान शब्दों में: यह वह पता है जिससे developer backend से बात करते हैं। v1 मतलब version 1, ताकि आगे के बदलाव पुराने apps न तोड़ें। Developer नहीं हैं? इसे छोड़ दें — sample mode को backend नहीं चाहिए।",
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
    themeSystem: "النظام", themeDay: "نهاري", gem: "الجوهرة", gemDefault: "الافتراضي", role: "الدور", operator: "مشغّل",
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
    helpTitle: "مساعدة — كيف يعمل (بلغة بسيطة)",
    helpWhatH: "ما فائدة هذا؟",
    helpWhat: "أحيانًا تنشئ المتاجر الإلكترونية الطلب نفسه مرتين — نقرة مزدوجة أو شبكة بطيئة أو إعادة تلقائية. يوضح هذا التطبيق كيف نمنع ذلك: يبقى الطلب واحدًا، ويتحرك خطوة بخطوة حتى التسليم، وكل خطوة تترك دليلًا.",
    helpWhoH: "من يستخدمه؟",
    helpWho: "مشغّل المتجر أو المستودع يقدّم الطلبات. المشاهد يراقب فقط. العميل لا يلمس هذه الشاشة — إنها لوحة تحكم المكتب الخلفي. التجربة هنا آمنة: بيانات العينة تعمل في متصفحك فقط.",
    helpStepsH: "استخدمه خطوة بخطوة",
    helpStep1: "انقر إنشاء طلب. يظهر طلب جديد بحالة RECEIVED.",
    helpStep2: "انقر إعادة إرسال الطلب نفسه. يعود الطلب نفسه — دون إنشاء مكرر. هذه هي الحيلة الأساسية.",
    helpStep3: "افتح الطلب وانقر زر الخطوة التالية: RESERVED ثم PICKING ثم SHIPPED ثم DELIVERED. تظهر الخطوات المسموحة فقط.",
    helpStep4: "جرّب تدريبات الفشل الثلاثة بالأسفل. يرفض التطبيق الخطوات الخاطئة ويشرح السبب بلغة بسيطة.",
    helpStep5: "للإلغاء استخدم منطقة الإلغاء المنفصلة (نقرتان) — قبل الشحن فقط.",
    helpExampleH: "مثال",
    helpExample: "تطلب آشا قطعتين حمراوين. يعيد هاتفها الإرسال مرتين، لكن يبقى طلب واحد فقط. يحجز المستودع المخزون ثم يجهّز ويشحن ويسلّم. إذا حاول أحد القفز من RECEIVED إلى SHIPPED مباشرة، يرفض التطبيق ويعرض الخطوة التالية المسموحة.",
    helpBgH: "ماذا يحدث في الخلفية (بكلمات بسيطة)",
    helpBg: "كل إنشاء يحمل مفتاحًا فريدًا مثل رقم تذكرة. يتذكر النظام المفتاح، فتعيد المحاولة المكررة الطلب الأول. وخريطة خطوات ثابتة تمنع القفزات غير المسموحة. وكل تغيير يكتب ملاحظة دليل (حدث صادر) في الحفظ نفسه، فلا يختلف السجل عن الطلب أبدًا.",
    apiNote: "/api/v1 بكلمات بسيطة: هذا هو العنوان الذي يستخدمه المطورون للحديث مع الخادم. v1 تعني الإصدار 1، حتى لا تكسر التغييرات القادمة التطبيقات القديمة. لست مطورًا؟ تجاهله — وضع العينة لا يحتاج خادمًا.",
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
    themeSystem: "Sistema", themeDay: "Día", gem: "Gema", gemDefault: "Predeterminado", role: "Rol", operator: "Operador",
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
    helpTitle: "Ayuda — cómo funciona (lenguaje simple)",
    helpWhatH: "¿Para qué sirve?",
    helpWhat: "Las tiendas en línea a veces crean el mismo pedido dos veces: doble toque, red lenta o reintento automático. Esta app muestra cómo evitarlo: un pedido sigue siendo uno, avanza paso a paso hasta la entrega y cada paso deja una prueba.",
    helpWhoH: "¿Quién lo usa?",
    helpWho: "Un operador de tienda o almacén avanza los pedidos. Un espectador solo mira. El cliente nunca toca esta pantalla: es el panel de control interno. Probarlo aquí es seguro: los datos de muestra corren solo en tu navegador.",
    helpStepsH: "Úsalo paso a paso",
    helpStep1: "Toca Crear pedido. Aparece un pedido nuevo como RECEIVED.",
    helpStep2: "Toca Repetir la misma solicitud. Vuelve el mismo pedido, sin duplicado. Ese es el truco principal.",
    helpStep3: "Abre el pedido y toca el botón del siguiente paso: RESERVED, PICKING, SHIPPED, DELIVERED. Solo se muestran pasos permitidos.",
    helpStep4: "Prueba las tres pruebas de fallo de abajo. La app rechaza movimientos malos y explica por qué en palabras simples.",
    helpStep5: "Para cancelar usa la zona separada de Cancelar (dos toques), solo antes del envío.",
    helpExampleH: "Ejemplo",
    helpExample: "Asha pide 2 artículos rojos. Su teléfono reintenta y envía el pedido dos veces, pero existe un solo pedido. El almacén reserva, prepara, envía y entrega. Si alguien intenta saltar de RECEIVED a SHIPPED, la app dice no y muestra el paso permitido.",
    helpBgH: "Qué pasa por detrás (palabras simples)",
    helpBg: "Cada creación lleva una clave única, como un número de boleto. El sistema recuerda la clave, así una repetición devuelve el primer pedido. Un mapa fijo de pasos bloquea saltos ilegales. Cada cambio escribe también una nota de prueba (evento outbox) en el mismo guardado, así el historial nunca contradice al pedido.",
    apiNote: "/api/v1 en palabras simples: es la dirección que usan los desarrolladores para hablar con el backend. v1 significa versión 1, para que cambios futuros no rompan apps viejas. ¿No eres desarrollador? Ignóralo: el modo muestra no necesita backend.",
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
/* Cold-start mitigation (zero spend): the free Render backend sleeps after
   inactivity and can take 1-2 minutes to wake; that cannot be removed on the
   free tier. So: ping it the moment the page opens (before the user taps
   anything), show working sample data immediately, retry with backoff for up
   to 150s, then swap to live data automatically. Default = the public demo
   backend; only an explicit "Use sample data" choice (stored as "sample")
   turns the wake-up ping off. */
const DEFAULT_API = "https://resilient-order-fulfillment-api.onrender.com";
const storedApi = localStorage.getItem("rof-api");
const initialApi = storedApi === null ? DEFAULT_API
  : storedApi === "sample" ? "" : storedApi;
const state = {
  lang: localStorage.getItem("rof-lang") || "en",       // English default, never auto-switch
  theme: localStorage.getItem("rof-theme") || "glass",
  gem: ["default","sapphire","emerald","rubellite","topaz","amethyst","aquamarine",
        "peridot","tourmaline","onyx","diamond"].includes(localStorage.getItem("rof-gem"))
       ? localStorage.getItem("rof-gem") : "default",
  role: localStorage.getItem("rof-role") || "operator",
  apiBase: initialApi,
  live: false, waking: false, wakeElapsed: 0, wakeGen: 0, wakeFailed: false,
  orders: [], selectedId: null, events: [],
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
  // 150s timeout: cold starts have been measured over 120s on the free tier,
  // so 90s gave up too early; still bounded so the screen never hangs forever.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 150000);
  let res;
  try {
    res = await fetch(state.apiBase.replace(/\/$/, "") + path, {
      ...options, signal: controller.signal,
      headers: { "Content-Type": "application/json", "X-Role": state.role, ...(options.headers || {}) }
    });
  } catch (e) {
    if (e && e.name === "AbortError")
      throw { code: "TIMEOUT", message: t("timeoutMsg"), fix: t("timeoutFix") };
    throw e;
  } finally { clearTimeout(timer); }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw { code: body.code || "HTTP_" + res.status,
    message: body.message || res.statusText, fix: body.fix || "" };
  return { body, replay: res.headers.get("Idempotent-Replay") === "true" };
}
function requireOperator() {
  if (state.role !== "operator") throw { code: "VIEWER_READ_ONLY",
    message: t("viewerReason"), fix: t("viewerReason") };
}
function showSkeleton(show) {
  const el = $("orderSkeleton");
  if (!el) return;
  el.hidden = !show;
  el.setAttribute("aria-busy", show ? "true" : "false");
  const label = $("skeletonLabel");
  if (label) label.textContent = t("loadingOrders");
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* One wake probe: short per-attempt timeout so a hung socket retries instead
   of eating the whole budget. Probing the orders list (not just health) also
   warms the database connection, so the first real screen is fast. */
async function probeOnce(base, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(base.replace(/\/$/, "") + "/api/v1/orders",
      { signal: controller.signal, headers: { "X-Role": state.role } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}
function wakeBannerText() {
  return t("waking") + t("wakeWaited") + state.wakeElapsed + t("wakeSeconds");
}
/* Wake in the background; never blocks the sample UI. Generation counter
   cancels a stale loop when the user picks sample mode or another backend. */
async function wakeBackend() {
  if (!state.apiBase || state.live) return;
  const gen = ++state.wakeGen, base = state.apiBase, started = Date.now();
  state.waking = true; state.wakeFailed = false; state.wakeElapsed = 0;
  showSkeleton(true); render();
  const tick = setInterval(() => {
    if (gen !== state.wakeGen) { clearInterval(tick); return; }
    state.wakeElapsed = Math.round((Date.now() - started) / 1000);
    const banner = $("modeBanner");
    if (banner && state.waking) banner.textContent = wakeBannerText();
  }, 1000);
  const delays = [2000, 4000, 8000, 15000, 15000, 15000, 15000, 15000];
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        const orders = await probeOnce(base, 30000);
        if (gen !== state.wakeGen) return;
        state.live = true; state.waking = false;
        state.orders = Array.isArray(orders) ? orders : [];
        if (!state.orders.some((o) => o.id === state.selectedId))
          state.selectedId = state.orders.length ? state.orders[0].id : null;
        await loadEvents().catch(() => { state.events = []; });
        toastOk(t("connected"));
        render();
        return;
      } catch (e) {
        if (gen !== state.wakeGen) return;
        if (Date.now() - started > 150000) throw e;
        await sleep(delays[Math.min(attempt, delays.length - 1)]);
        if (gen !== state.wakeGen) return;
      }
    }
  } catch (e) {
    if (gen !== state.wakeGen) return;
    state.waking = false; state.wakeFailed = true; state.live = false;
    render();
  } finally {
    clearInterval(tick);
    if (gen === state.wakeGen) showSkeleton(false);
  }
}
/* While this tab stays open and live, a light ping every 10 minutes stops
   the free backend sleeping mid-session. It does nothing once the tab is
   closed - the backend will sleep again, which is expected on free tier. */
setInterval(() => {
  if (state.live && state.apiBase && !document.hidden)
    probeOnce(state.apiBase, 20000).catch(() => {});
}, 600000);
async function loadOrders() {
  if (state.live) {
    showSkeleton(true);
    try {
      const { body } = await api("/api/v1/orders");
      state.orders = body;
    } finally { showSkeleton(false); }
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
  document.documentElement.dataset.gem = state.gem;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $("lang").value = state.lang; $("theme").value = state.theme; $("gem").value = state.gem; $("role").value = state.role;
  $("modeBanner").textContent = state.live ? t("liveMode") + state.apiBase
    : state.waking ? wakeBannerText()
    : state.wakeFailed ? t("wakeFailed") : t("sampleMode");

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
$("refreshBtn").addEventListener("click", () => {
  if (!state.live && state.apiBase && !state.waking) { wakeBackend(); return; }
  act(async () => {});
});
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
$("gem").addEventListener("change", (e) => {
  state.gem = e.target.value; localStorage.setItem("rof-gem", state.gem); render();
});
$("role").addEventListener("change", (e) => {
  state.role = e.target.value; localStorage.setItem("rof-role", state.role); render();
});
$("saveApiBtn").addEventListener("click", async () => {
  state.wakeGen++; state.waking = false; state.live = false; state.wakeFailed = false;
  state.apiBase = $("apiBase").value.trim();
  localStorage.setItem("rof-api", state.apiBase || "sample");
  await loadOrders();          // sample first, never a blocked screen
  if (state.apiBase) wakeBackend();
});
$("sampleBtn").addEventListener("click", async () => {
  state.wakeGen++; state.waking = false; state.wakeFailed = false;
  state.live = false; state.apiBase = ""; $("apiBase").value = "";
  localStorage.setItem("rof-api", "sample");
  showSkeleton(false);
  await loadOrders();
});

/* ---------- boot ---------- */
freshKeyAndRef();
$("apiBase").value = state.apiBase;
/* Sample renders instantly; the wake ping starts at page load in parallel. */
(async () => { await loadOrders(); wakeBackend(); })();
