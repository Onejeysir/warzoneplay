(() => {
  // src/js/lib/constants.js
  var LIMITS = { maxPhotos: 5, maxMB: 5 };

  // src/js/lib/config.js
  var CONFIG = {
    brand: "PIXEL PLAY",
    whatsapp: "237697692598",
    phoneDisplay: "+237 697 692 598",
    phoneTel: "+237697692598",
    email: "jeysonudalric150@gmail.com",
    // adresse e-mail officielle : destinataire des propositions de vente envoyées par e-mail
    address: "Bonamoussadi, face Petit Terrain",
    city: "Douala, Cameroun",
    mapQuery: "Bonamoussadi, face Petit Terrain, Douala, Cameroun",
    // Supabase (facultatif). Laissez `url` vide : le site reste 100 % local et n'envoie aucune requête vers Supabase.
    // Renseignez l'URL du projet et la clé PUBLIABLE (sb_publishable_…). Jamais la clé secrète (sb_secret_…).
    supabase: { url: "", publishableKey: "", bucket: "product-images", timeoutMs: 4e3 },
    orderApi: "/api/order",
    // fonction serveur d'envoi des commandes par e-mail (voir api/order.js et README) ; nécessite un hébergement qui l'exécute (Vercel)
    deliveryFee: null,
    // frais de livraison en FCFA (entier) ; null = « À confirmer »
    pageSize: 8,
    // nombre d'appareils par page dans le catalogue de l'accueil
    maxPerItem: 10,
    // quantité max par produit quand le stock n'est pas chiffré
    imageMaxDim: 1600,
    // côté max (px) après compression
    imageQuality: 0.82,
    // qualité WebP/JPEG
    uploadTimeoutMs: 6e4,
    maxPhotos: LIMITS.maxPhotos,
    maxPhotoMB: LIMITS.maxMB,
    photoTypes: ["image/jpeg", "image/png", "image/webp"]
  };

  // src/js/lib/devices.js
  var DEVICE_CATS = [
    { key: "ordinateur", label: "Ordinateurs", short: "Ordinateur" },
    { key: "telephone", label: "T\xE9l\xE9phones", short: "T\xE9l\xE9phone" },
    { key: "console", label: "Consoles de jeux", short: "Console" }
  ];
  var CAT_KEYS = DEVICE_CATS.map((c) => c.key);
  function deviceCat(p2) {
    if (!p2) return null;
    if (p2.type === "console") return "console";
    if (p2.type !== "appareil") return null;
    const t = String(p2.platform || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    if (t.startsWith("ordinateur")) return "ordinateur";
    if (t.startsWith("telephone")) return "telephone";
    if (t.startsWith("console")) return "console";
    return null;
  }
  var isDevice = (p2) => deviceCat(p2) !== null;
  var distinct = (list, key) => [...new Set(list.map((p2) => p2[key]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "fr", { numeric: true }));

  // src/js/lib/filters.js
  var norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  var SYNONYMS = { ordinateur: "pc laptop portable bureau", telephone: "smartphone mobile portable gsm", console: "playstation manette", "jeu-physique": "jeu jeux disque cd blu-ray", "jeu-numerique": "jeu jeux numerique digital dematerialise" };
  var label = (p2) => {
    var _a;
    return ((_a = DEVICE_CATS.find((c) => c.key === deviceCat(p2))) == null ? void 0 : _a.label) || "";
  };
  var fields = (p2) => [norm(p2.name), norm(`${p2.brand || ""} ${p2.variant || ""}`), norm(`${p2.platform || ""} ${p2.condition || ""} ${label(p2)} ${SYNONYMS[deviceCat(p2) || p2.type] || ""}`)];
  function searchScore(p2, q) {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return 1;
    const [name, brand, rest] = fields(p2);
    let score = 0;
    const starts = (text, w) => text.split(/[^a-z0-9]+/).some((t) => t.startsWith(w));
    for (const w of words) {
      if (starts(name, w)) score += 4;
      else if (name.includes(w) && w.length > 2) score += 3;
      else if (starts(brand, w)) score += 2;
      else if (starts(rest, w)) score += 1;
      else return 0;
    }
    return score;
  }
  function filterProducts(list, f = {}) {
    const scored = list.map((p2) => ({ p: p2, s: f.q ? searchScore(p2, f.q) : 1 })).filter(({ p: p2, s }) => s > 0 && (!f.cat || deviceCat(p2) === f.cat) && (!f.platform || p2.platform === f.platform) && (!f.brand || p2.brand === f.brand) && (!f.ram || p2.ram === f.ram) && (!f.storage || p2.storage === f.storage) && (!f.condition || p2.condition === f.condition) && (!f.variant || p2.variant === f.variant) && (!f.minPrice || p2.price >= +f.minPrice) && (!f.maxPrice || p2.price <= +f.maxPrice) && (!f.inStock || p2.stock));
    if (f.q && !f.sort) scored.sort((a, b) => b.s - a.s);
    let r = scored.map((x) => x.p);
    if (f.sort === "asc") r = [...r].sort((a, b) => a.price - b.price);
    if (f.sort === "desc") r = [...r].sort((a, b) => b.price - a.price);
    return r;
  }

  // src/js/lib/whatsapp.js
  var formatPrice = (n) => new Intl.NumberFormat("fr-FR").format(n).replace(/[\u202f\u00a0]/g, " ") + " FCFA";
  var waUrl = (text) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
  var GENERIC = "Bonjour PIXEL PLAY, j'ai une question.";
  var TYPE_LABEL = { "jeu-numerique": "Num\xE9rique", "jeu-physique": "Disque", console: "Console", appareil: "Appareil" };
  var join = (a) => a.filter((x) => x != null && x !== false).join("\n");
  function sellMessage(d, channel = "whatsapp") {
    const n = d.photoCount || 0, where = channel === "email" ? "cet e-mail" : "cette conversation WhatsApp";
    return join([
      "Bonjour PIXEL PLAY,",
      "",
      "Je souhaite proposer un appareil pour estimation et \xE9ventuel rachat.",
      "",
      "INFORMATIONS DU VENDEUR",
      `- Nom : ${d.name}`,
      `- T\xE9l\xE9phone : ${d.phone}`,
      d.email ? `- E-mail : ${d.email}` : null,
      "",
      "INFORMATIONS DE L'APPAREIL",
      `- Appareil : ${d.product}`,
      `- \xC9tat : ${d.condition}`,
      `- Prix souhait\xE9 : ${d.price ? formatPrice(d.price) : "non renseign\xE9"}`,
      d.description ? `- Description : ${d.description}` : null,
      "",
      "PHOTOS",
      `- Nombre d'images s\xE9lectionn\xE9es : ${n}`,
      n ? `- Je les joins dans ${where}.` : null,
      "",
      "Merci d'\xE9tudier ma proposition et de me communiquer une estimation."
    ]);
  }
  function sellMailto(d, to = CONFIG.email) {
    const subject = `Proposition de vente : ${String(d.product).slice(0, 80)}`;
    const body = sellMessage(d, "email").replace(/\n/g, "\r\n");
    return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  // src/js/lib/messages.js
  var mapUrl = () => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(CONFIG.mapQuery);

  // src/js/ui/html.js
  var MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  var esc = (s) => String(s != null ? s : "").replace(/[&<>"']/g, (c) => MAP[c]);
  var Raw = class {
    constructor(s) {
      this.s = s;
    }
    toString() {
      return this.s;
    }
  };
  var raw = (s) => new Raw(String(s));
  var val = (v) => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join("") : v == null || v === false ? "" : esc(v);
  function html(strings, ...vals) {
    let out = "";
    strings.forEach((s, i) => {
      out += s;
      if (i < vals.length) out += val(vals[i]);
    });
    return new Raw(out);
  }
  var mount = (el, tpl) => {
    if (el) el.innerHTML = val(tpl);
  };
  var $ = (sel, root = document) => root.querySelector(sel);
  var $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // src/js/lib/cart.js
  var CART_KEY = "pixelplay-cart-v1";
  var CART_TYPES = ["console", "jeu-physique", "jeu-numerique", "appareil"];
  var CAT = { console: "Console", "jeu-physique": "Jeu physique", "jeu-numerique": "Jeu num\xE9rique" };
  var int = (n) => Math.max(0, Math.trunc(Number(n)) || 0);
  var isCartable = (p2) => !!p2 && CART_TYPES.includes(p2.type);
  var categoryLabel = (p2) => {
    var _a;
    return (p2.type === "appareil" ? (_a = DEVICE_CATS.find((c) => c.key === deviceCat(p2))) == null ? void 0 : _a.short : null) || CAT[p2.type] || "Produit";
  };
  var maxQty = (p2) => !p2 ? 0 : typeof p2.stock === "number" ? int(p2.stock) : p2.stock ? CONFIG.maxPerItem : 0;
  function addItem(items2, p2, qty = 1) {
    const cur = items2.find((i) => i.id === p2.id), have = cur ? cur.qty : 0;
    const n = Math.min(int(qty), maxQty(p2) - have);
    if (!isCartable(p2) || n <= 0) return { items: items2, added: 0 };
    const next = cur ? items2.map((i) => i.id === p2.id ? { ...i, qty: have + n } : i) : [...items2, { id: p2.id, qty: n, price: int(p2.price), name: p2.name }];
    return { items: next, added: n };
  }
  var removeItem = (items2, id) => items2.filter((i) => i.id !== id);
  function setQty(items2, id, qty, catalog) {
    const cur = items2.find((i) => i.id === id);
    if (!cur) return items2;
    const q = int(qty);
    if (q < 1) return removeItem(items2, id);
    const max = maxQty(catalog.find((x) => x.id === id));
    const allowed = q <= cur.qty ? q : Math.min(q, Math.max(cur.qty, max));
    return items2.map((i) => i.id === id ? { ...i, qty: allowed } : i);
  }
  var ackPrices = (items2, catalog) => items2.map((i) => {
    const p2 = catalog.find((x) => x.id === i.id);
    return p2 ? { ...i, price: int(p2.price) } : i;
  });
  function resolve(items2, catalog) {
    const lines2 = items2.map((i) => {
      const p2 = catalog.find((x) => x.id === i.id), max = maxQty(p2), unit = p2 ? int(p2.price) : i.price, issues = [];
      if (!p2) issues.push("missing");
      else if (!max) issues.push("unavailable");
      else if (i.qty > max) issues.push("qty");
      if (p2 && unit !== i.price) issues.push("price");
      return { id: i.id, product: p2, category: p2 ? categoryLabel(p2) : "", name: p2 ? p2.name : i.name, qty: i.qty, unit, oldPrice: i.price, max, subtotal: unit * i.qty, issues };
    });
    const count = lines2.reduce((n, l) => n + l.qty, 0), subtotal = lines2.reduce((n, l) => n + l.subtotal, 0);
    const delivery = CONFIG.deliveryFee == null ? null : int(CONFIG.deliveryFee);
    const blocked = lines2.some((l) => l.issues.some((x) => x !== "price")), priceChanged = lines2.some((l) => l.issues.includes("price"));
    return { lines: lines2, count, subtotal, delivery, total: subtotal + (delivery != null ? delivery : 0), blocked, priceChanged, canOrder: lines2.length > 0 && !blocked && !priceChanged };
  }
  function orderMessage(s) {
    const out = ["Bonjour PIXEL PLAY,", "", "Je souhaite passer une commande.", "", "R\xC9CAPITULATIF DE MA COMMANDE", ""];
    s.lines.forEach((l, i) => {
      const p2 = l.product;
      out.push(`${i + 1}. Produit : ${l.name}`, `   Cat\xE9gorie : ${categoryLabel(p2)}`);
      if (p2.type === "appareil") {
        if (p2.brand) out.push(`   Marque : ${p2.brand}`);
        if (p2.condition) out.push(`   \xC9tat : ${p2.condition}`);
      } else if (p2.type !== "console") out.push(`   Plateforme : ${p2.platform}`);
      else if (p2.variant) out.push(`   Variante : ${p2.variant}`);
      out.push(`   Quantit\xE9 : ${l.qty}`, `   Prix unitaire : ${formatPrice(l.unit)}`, `   Sous-total : ${formatPrice(l.subtotal)}`, `   R\xE9f\xE9rence : ${p2.reference || p2.id}`, "");
    });
    out.push(
      "R\xC9CAPITULATIF FINANCIER",
      "",
      `Nombre total d'articles : ${s.count}`,
      `Sous-total : ${formatPrice(s.subtotal)}`,
      `Livraison : ${s.delivery == null ? "\xC0 confirmer" : formatPrice(s.delivery)}`,
      `TOTAL : ${formatPrice(s.total)}`,
      "",
      "Merci de confirmer :",
      "",
      "- La disponibilit\xE9 des produits.",
      "- Le montant d\xE9finitif.",
      "- Les modalit\xE9s de livraison ou de retrait.",
      "- Les moyens de paiement disponibles."
    );
    return out.join("\n");
  }
  function loadCart() {
    try {
      const raw2 = JSON.parse(localStorage.getItem(CART_KEY));
      if (!Array.isArray(raw2)) return [];
      return raw2.filter((i) => i && typeof i.id === "string" && Number.isInteger(i.qty) && i.qty > 0 && Number.isInteger(i.price) && i.price >= 0).map((i) => ({ id: i.id, qty: i.qty, price: i.price, name: typeof i.name === "string" ? i.name : i.id }));
    } catch {
      return [];
    }
  }
  function saveCart(items2) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items2));
    } catch {
    }
  }

  // src/js/lib/product.js
  var STATUS_LABEL = { available: "Disponible", low: "Derniers articles", out: "Rupture de stock", disabled: "Temporairement indisponible" };
  var TYPE_BY_SLUG = { consoles: "console", "jeux-physiques": "jeu-physique", "jeux-numeriques": "jeu-numerique", appareils: "appareil" };
  function stockStatus(qty, threshold, enabled = true) {
    if (!enabled) return "disabled";
    if (qty <= 0) return "out";
    if (qty <= threshold) return "low";
    return "available";
  }
  function categoryType(cat, byId) {
    for (let c = cat, i = 0; c && i < 5; c = c.parent_id ? byId.get(c.parent_id) : null, i++) if (TYPE_BY_SLUG[c.slug]) return TYPE_BY_SLUG[c.slug];
    return "appareil";
  }
  function normalizeProduct(r, type, imageUrls = []) {
    var _a;
    const s = r.specifications || {}, status = stockStatus(r.stock_quantity, r.stock_alert_threshold, r.availability_enabled);
    return {
      id: r.id,
      reference: r.reference,
      slug: r.slug,
      type,
      name: r.name,
      description: r.description || "",
      platform: s.platform || s.generation || "",
      brand: s.brand || (type === "console" ? "Sony" : ""),
      ram: s.ram || "",
      storage: s.storage || "",
      variant: [s.model, s.version].filter(Boolean).join(" ") || null,
      condition: type === "jeu-numerique" ? null : r.condition === "new" ? "Neuf" : "Occasion",
      price: (_a = r.promotional_price) != null ? _a : r.price,
      oldPrice: r.promotional_price != null ? r.price : null,
      stock: status === "out" || status === "disabled" ? 0 : r.stock_quantity,
      status,
      image: imageUrls[0] || null,
      images: imageUrls,
      featured: !!r.featured,
      specs: s,
      demo: !!r.demo
    };
  }
  function buildCatalog(rows, cats, urlOf2) {
    const byId = new Map(cats.map((c) => [c.id, c]));
    return rows.map((r) => {
      const imgs = [...r.product_images || []].sort((a, b) => b.is_primary - a.is_primary || a.display_order - b.display_order);
      return normalizeProduct(r, categoryType(byId.get(r.category_id), byId), imgs.map((i) => urlOf2(i.storage_path)));
    });
  }
  function applySettings(config, s) {
    if (!s || !/^\d{8,15}$/.test(String(s.whatsapp || ""))) return false;
    Object.assign(config, { brand: s.business_name, whatsapp: s.whatsapp, email: /^\S+@\S+\.\S+$/.test(String(s.email || "")) ? s.email : config.email, phoneDisplay: s.phone, phoneTel: String(s.phone).replace(/[^\d+]/g, ""), address: s.address, city: s.city, mapQuery: s.map_query });
    return true;
  }

  // src/js/lib/data.js
  var p = (id, type, name, platform, variant, condition, price, stock, description, extra = {}) => ({ id, type, name, platform, variant, condition, price, stock, description, image: null, demo: true, ...type === "console" ? { brand: "Sony" } : {}, ...extra });
  var EX = "Exemple de d\xE9monstration.";
  var PRODUCTS = [
    p("c-ps5-std", "console", "PlayStation 5 Standard", "PS5", "PS5 Standard (lecteur)", "Neuf", 45e4, 3, "Console PS5 avec lecteur de disque. Exemple de d\xE9monstration."),
    p("c-ps5-dig", "console", "PlayStation 5 Digital Edition", "PS5", "PS5 Digital Edition", "Neuf", 4e5, true, "Console PS5 sans lecteur de disque. Exemple de d\xE9monstration."),
    p("c-ps5-slim", "console", "PlayStation 5 Slim", "PS5", "PS5 Slim", "Occasion", 38e4, false, "Exemple de d\xE9monstration."),
    p("c-ps4-slim", "console", "PlayStation 4 Slim 500 Go", "PS4", "PS4 Slim", "Occasion", 12e4, true, "Exemple de d\xE9monstration."),
    p("c-ps4-pro", "console", "PlayStation 4 Pro 1 To", "PS4", "PS4 Pro", "Occasion", 16e4, true, "Exemple de d\xE9monstration."),
    p("c-ps4-std", "console", "PlayStation 4 Standard", "PS4", "PS4 Standard", "Occasion", 9e4, true, "Exemple de d\xE9monstration."),
    p("g-gow", "jeu-physique", "God of War Ragnar\xF6k", "PS5", null, "Neuf", 25e3, 2, "Jeu sur disque. Exemple de d\xE9monstration."),
    p("g-gt7", "jeu-physique", "Gran Turismo 7", "PS4", null, "Occasion", 12e3, true, "Jeu sur disque. Exemple de d\xE9monstration."),
    p("g-sm2", "jeu-physique", "Marvel's Spider-Man 2", "PS5", null, "Occasion", 2e4, false, "Jeu sur disque. Exemple de d\xE9monstration."),
    p("g-tlou", "jeu-physique", "The Last of Us Part II", "PS4", null, "Occasion", 1e4, true, "Jeu sur disque. Exemple de d\xE9monstration."),
    p("n-gow", "jeu-numerique", "God of War Ragnar\xF6k (num\xE9rique)", "PS5", null, null, 22e3, true, "Produit num\xE9rique. Conditions pr\xE9cis\xE9es avant commande. Exemple de d\xE9monstration."),
    p("n-gt7", "jeu-numerique", "Gran Turismo 7 (num\xE9rique)", "PS4", null, null, 1e4, true, "Produit num\xE9rique. Conditions pr\xE9cis\xE9es avant commande. Exemple de d\xE9monstration."),
    p("a-lap", "appareil", 'HP portable 15" (exemple)', "Ordinateur", null, "Occasion", 18e4, true, EX, { brand: "HP", ram: "8 Go", storage: "256 Go SSD" }),
    p("a-lap2", "appareil", 'Dell portable 14" (exemple)', "Ordinateur", null, "Occasion", 26e4, true, EX, { brand: "Dell", ram: "16 Go", storage: "512 Go SSD" }),
    p("a-lap3", "appareil", 'Lenovo portable 15" (exemple)', "Ordinateur", null, "Occasion", 15e4, 2, EX, { brand: "Lenovo", ram: "8 Go", storage: "1 To HDD" }),
    p("a-lap4", "appareil", 'Asus portable 15" (exemple)', "Ordinateur", null, "Neuf", 35e4, 1, EX, { brand: "Asus", ram: "16 Go", storage: "512 Go SSD" }),
    p("a-lap5", "appareil", 'Acer portable 15" (exemple)', "Ordinateur", null, "Occasion", 95e3, true, EX, { brand: "Acer", ram: "4 Go", storage: "500 Go HDD" }),
    p("a-tel", "appareil", "Samsung smartphone 128 Go (exemple)", "T\xE9l\xE9phone", null, "Occasion", 9e4, true, EX, { brand: "Samsung", ram: "6 Go", storage: "128 Go" }),
    p("a-tel2", "appareil", "Apple iPhone 64 Go (exemple)", "T\xE9l\xE9phone", null, "Occasion", 14e4, true, EX, { brand: "Apple", storage: "64 Go" }),
    p("a-tel3", "appareil", "Tecno smartphone 128 Go (exemple)", "T\xE9l\xE9phone", null, "Neuf", 85e3, 4, EX, { brand: "Tecno", ram: "4 Go", storage: "128 Go" }),
    p("a-tel4", "appareil", "Infinix smartphone 64 Go (exemple)", "T\xE9l\xE9phone", null, "Neuf", 65e3, true, EX, { brand: "Infinix", ram: "4 Go", storage: "64 Go" }),
    p("a-tel5", "appareil", "Xiaomi smartphone 128 Go (exemple)", "T\xE9l\xE9phone", null, "Occasion", 75e3, false, EX, { brand: "Xiaomi", ram: "6 Go", storage: "128 Go" }),
    p("a-tel6", "appareil", "Samsung smartphone 256 Go (exemple)", "T\xE9l\xE9phone", null, "Neuf", 21e4, 2, EX, { brand: "Samsung", ram: "8 Go", storage: "256 Go" })
  ];
  var SELL_CONDITIONS = ["Comme neuf", "Bon \xE9tat", "\xC9tat moyen", "\xC0 r\xE9parer / pour pi\xE8ces"];
  for (const p2 of PRODUCTS) {
    p2.reference = p2.id;
    p2.status = !p2.stock ? "out" : typeof p2.stock === "number" && p2.stock <= 3 ? "low" : "available";
  }

  // src/js/lib/admin.js
  var SPEC_FIELDS = {
    console: [["generation", "G\xE9n\xE9ration", ["PS4", "PS5"]], ["model", "Mod\xE8le (ex. Slim, Pro)"], ["version", "Version"], ["capacity", "Capacit\xE9"], ["drive", "Type de lecteur", ["Avec lecteur", "Digital (sans lecteur)"]], ["accessories", "Accessoires inclus"]],
    "jeu-physique": [["platform", "Plateforme", ["PS4", "PS5"]], ["disc_type", "Type de disque", ["Blu-ray", "CD"]], ["edition", "\xC9dition"]],
    "jeu-numerique": [["platform", "Plateforme", ["PS4", "PS5", "Autre"]], ["offer_type", "Type d'offre", ["Jeu num\xE9rique", "Compte de jeu", "Autre"]], ["access_conditions", "Conditions d'acc\xE8s", "textarea"]],
    appareil: [["platform", "Type d'appareil", ["Ordinateur", "T\xE9l\xE9phone", "Console"]], ["brand", "Marque"], ["model", "Mod\xE8le"], ["ram", "M\xE9moire RAM (ex. 8 Go)"], ["storage", "Stockage (ex. 256 Go SSD)"]]
  };

  // src/js/lib/sim/store.js
  var PREFIX = "pixelplay-sim-";
  var DB_KEY = `${PREFIX}db`;
  var SESSION_KEY = `${PREFIX}session`;
  var memory = () => {
    const m = /* @__PURE__ */ new Map();
    return { __memory: true, getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => {
      m.set(k, String(v));
    }, removeItem: (k) => {
      m.delete(k);
    } };
  };
  var adapter = null;
  function storage() {
    if (adapter) return adapter;
    try {
      const t = `${PREFIX}t`;
      globalThis.localStorage.setItem(t, "1");
      globalThis.localStorage.removeItem(t);
      adapter = globalThis.localStorage;
    } catch {
      adapter = memory();
    }
    return adapter;
  }
  var listeners = /* @__PURE__ */ new Set();
  var bound = false;
  function emit(external = false) {
    for (const f of [...listeners]) {
      try {
        f({ external });
      } catch {
      }
    }
  }
  function subscribe(f) {
    listeners.add(f);
    if (!bound && typeof window !== "undefined" && window.addEventListener) {
      bound = true;
      window.addEventListener("storage", (e) => {
        if (!e.key || e.key === DB_KEY) emit(true);
      });
    }
    return () => listeners.delete(f);
  }
  var IDB = "pixelplay-sim";
  var ST = "blobs";
  var opening = null;
  var memBlobs = /* @__PURE__ */ new Map();
  var urls = /* @__PURE__ */ new Map();
  function open() {
    if (opening) return opening;
    opening = new Promise((res) => {
      try {
        if (typeof indexedDB === "undefined") return res(null);
        const r = indexedDB.open(IDB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(ST);
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
        r.onblocked = () => res(null);
      } catch {
        res(null);
      }
      return void 0;
    });
    return opening;
  }
  var run = (db, mode, fn) => new Promise((res, rej) => {
    const t = db.transaction(ST, mode);
    const rq = fn(t.objectStore(ST));
    t.oncomplete = () => res(rq ? rq.result : void 0);
    t.onerror = () => rej(t.error || new Error("IndexedDB"));
    t.onabort = () => rej(t.error || new Error("IndexedDB"));
  });
  async function getBlob(id) {
    const db = await open();
    return db ? await run(db, "readonly", (s) => s.get(id)) || null : memBlobs.get(id) || null;
  }
  async function loadUrls(ids) {
    await Promise.all([...new Set(ids)].filter((i) => !urls.has(i)).map(async (i) => {
      try {
        const b = await getBlob(i);
        if (b) urls.set(i, URL.createObjectURL(b));
      } catch {
      }
    }));
  }
  var urlOf = (id) => urls.get(id) || null;

  // src/js/lib/sim/db.js
  var VERSION = 2;
  var DEFAULTS = Object.freeze({ business_name: CONFIG.brand, whatsapp: CONFIG.whatsapp, phone: CONFIG.phoneDisplay, email: CONFIG.email, address: CONFIG.address, city: CONFIG.city, map_query: CONFIG.mapQuery, latitude: null, longitude: null, stock_alert_default: 3, contact_info: null });
  var CATS = [["consoles", "Consoles", "PlayStation 4 et PlayStation 5"], ["jeux-physiques", "Jeux physiques", "Jeux sur disque PS4 et PS5"], ["jeux-numeriques", "Jeux num\xE9riques", "Offres num\xE9riques autoris\xE9es"], ["appareils", "Appareils", "Ordinateurs, t\xE9l\xE9phones et consoles d'occasion"]];
  var CAT_OF = { console: "cat-consoles", "jeu-physique": "cat-jeux-physiques", "jeu-numerique": "cat-jeux-numeriques", appareil: "cat-appareils" };
  var now = () => (/* @__PURE__ */ new Date()).toISOString();
  var uid = (p2) => {
    var _a, _b;
    return p2 + (((_b = (_a = globalThis.crypto) == null ? void 0 : _a.randomUUID) == null ? void 0 : _b.call(_a)) || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);
  };
  var fail = (m) => {
    throw new Error(m);
  };
  function seed() {
    const t0 = Date.now(), at = (h) => new Date(t0 - h * 36e5).toISOString();
    const categories = CATS.map(([slug, name, description]) => ({ id: `cat-${slug}`, name, slug, parent_id: null, description }));
    const products = PRODUCTS.map((p2, i) => {
      const specifications = p2.type === "console" ? { generation: p2.platform, ...p2.variant ? { model: p2.variant } : {} } : { platform: p2.platform, ...p2.brand ? { brand: p2.brand } : {}, ...p2.ram ? { ram: p2.ram } : {}, ...p2.storage ? { storage: p2.storage } : {} };
      const qty = typeof p2.stock === "number" ? p2.stock : p2.stock ? 5 : 0;
      return {
        id: p2.id,
        reference: p2.id.toUpperCase(),
        slug: p2.id,
        name: p2.name,
        description: p2.description,
        category_id: CAT_OF[p2.type],
        price: p2.price,
        promotional_price: null,
        stock_quantity: qty,
        stock_alert_threshold: DEFAULTS.stock_alert_default,
        availability_enabled: true,
        featured: i < 4,
        condition: p2.condition === "Neuf" ? "new" : "used",
        specifications,
        product_images: [],
        demo: true,
        created_at: at(i + 1),
        updated_at: at(i + 1)
      };
    });
    const requests = [
      {
        id: "r-demo-1",
        reference: "PP-DEMO0001",
        customer_name: "Client de d\xE9monstration",
        phone: "690000001",
        location: "Bonamoussadi, Douala",
        device_type: "telephone",
        brand: "Samsung",
        model: "Galaxy A54",
        condition: "Bon \xE9tat",
        specifications: { "Capacit\xE9 de stockage": "128 Go", "\xC9tat de l'\xE9cran": "Intact", "Accessoires fournis": "Chargeur" },
        expected_price: 12e4,
        description: "Exemple de d\xE9monstration.",
        status: "new",
        internal_notes: "",
        photos: [],
        demo: true,
        created_at: at(5)
      },
      {
        id: "r-demo-2",
        reference: "PP-DEMO0002",
        customer_name: "Autre client (d\xE9mo)",
        phone: "690000002",
        location: "Akwa, Douala",
        device_type: "console",
        brand: "Sony",
        model: "PlayStation 4 Slim",
        condition: "Comme neuf",
        specifications: { "Capacit\xE9 de stockage": "500 Go", "Nombre de manettes": "2" },
        expected_price: null,
        description: "Exemple de d\xE9monstration.",
        status: "accepted",
        internal_notes: "Exemple : rachat accept\xE9.",
        photos: [],
        demo: true,
        created_at: at(30)
      }
    ];
    const movements = products.filter((p2) => p2.stock_quantity > 0).map((p2) => mv(p2, 0, p2.stock_quantity, "Stock initial (d\xE9monstration)", p2.created_at));
    return { v: VERSION, categories, products, movements, requests, settings: { ...DEFAULTS } };
  }
  var mv = (p2, prev, next, reason, at = now()) => ({ id: uid("m-"), product_id: p2.id, product_name: p2.name, reference: p2.reference, previous_quantity: prev, changed_quantity: next - prev, new_quantity: next, reason, created_at: at, by: "Administrateur (d\xE9mo)" });
  function write(doc, notify = true) {
    try {
      storage().setItem(DB_KEY, JSON.stringify(doc));
    } catch {
      fail("Espace de stockage du navigateur plein ou indisponible : enregistrement impossible.");
    }
    if (notify) emit();
  }
  function read() {
    let doc = null;
    try {
      doc = JSON.parse(storage().getItem(DB_KEY));
    } catch {
      doc = null;
    }
    if (!doc || doc.v !== VERSION) {
      doc = seed();
      write(doc, false);
    }
    return doc;
  }
  var readSettings = () => ({ ...read().settings });
  async function loadCatalog() {
    const d = read();
    await loadUrls(d.products.flatMap((p2) => p2.product_images.map((i) => i.id)));
    const rows = d.products.map((p2) => ({ ...p2, product_images: p2.product_images.filter((i) => urlOf(i.id)) }));
    return buildCatalog(rows, d.categories, urlOf);
  }

  // src/js/lib/remote.js
  var CACHE_KEY = "pixelplay-remote-catalog-v1";
  var remoteEnabled = () => {
    var _a, _b;
    return Boolean(((_a = CONFIG.supabase) == null ? void 0 : _a.url) && ((_b = CONFIG.supabase) == null ? void 0 : _b.publishableKey));
  };
  var base = () => CONFIG.supabase.url.replace(/\/+$/, "");
  var publicUrl = (path) => `${base()}/storage/v1/object/public/${CONFIG.supabase.bucket}/${String(path).split("/").map(encodeURIComponent).join("/")}`;
  async function get(path) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), CONFIG.supabase.timeoutMs || 4e3);
    try {
      const r = await fetch(`${base()}/rest/v1/${path}`, { headers: { apikey: CONFIG.supabase.publishableKey, Accept: "application/json" }, signal: ctl.signal });
      if (!r.ok) throw new Error(`Supabase a r\xE9pondu ${r.status}`);
      return await r.json();
    } finally {
      clearTimeout(timer);
    }
  }
  function readCache() {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY));
      return Array.isArray(c == null ? void 0 : c.products) && c.products.length ? c.products : null;
    } catch {
      return null;
    }
  }
  function writeCache(products) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), products }));
    } catch {
    }
  }
  async function loadRemoteCatalog() {
    if (!remoteEnabled()) return null;
    try {
      const [cats, rows] = await Promise.all([
        get("categories?select=id,name,slug"),
        get("products?select=*,product_images(storage_path,is_primary,display_order)&order=created_at.desc")
      ]);
      if (!Array.isArray(cats) || !Array.isArray(rows) || !rows.length) return readCache();
      const products = buildCatalog(rows.map((r) => ({ ...r, id: r.slug, demo: r.is_demo })), cats, publicUrl);
      writeCache(products);
      return products;
    } catch (e) {
      console.warn("Supabase indisponible, catalogue local utilis\xE9 :", (e == null ? void 0 : e.message) || e);
      return readCache();
    }
  }

  // src/js/ui/state.js
  var state = { products: [], ready: false, error: null };
  var fns = /* @__PURE__ */ new Set();
  var onCatalog = (f) => {
    fns.add(f);
    return () => fns.delete(f);
  };
  async function loadAll() {
    try {
      applySettings(CONFIG, readSettings());
      state.products = await loadRemoteCatalog() || await loadCatalog();
      state.error = null;
    } catch (e) {
      state.products = [];
      state.error = (e == null ? void 0 : e.message) || "Catalogue indisponible.";
    }
    state.ready = true;
    fns.forEach((f) => {
      try {
        f();
      } catch (e) {
        console.error(e);
      }
    });
  }
  function startSync() {
    let t;
    subscribe(() => {
      clearTimeout(t);
      t = setTimeout(loadAll, 60);
    });
  }

  // src/js/ui/cart-store.js
  var items = loadCart();
  var fns2 = /* @__PURE__ */ new Set();
  var commit = (n) => {
    items = n;
    saveCart(n);
    fns2.forEach((f) => f());
  };
  var cart = {
    get items() {
      return items;
    },
    get count() {
      return items.reduce((n, i) => n + i.qty, 0);
    },
    qtyOf: (id) => {
      var _a;
      return ((_a = items.find((i) => i.id === id)) == null ? void 0 : _a.qty) || 0;
    },
    add(p2, qty = 1) {
      const r = addItem(items, p2, qty);
      if (r.added) commit(r.items);
      return r.added;
    },
    setQty: (id, q) => commit(setQty(items, id, q, state.products)),
    remove: (id) => commit(removeItem(items, id)),
    clear: () => commit([]),
    ackPrices: () => commit(ackPrices(items, state.products)),
    on(f) {
      fns2.add(f);
      return () => fns2.delete(f);
    }
  };
  window.addEventListener("storage", (e) => {
    if (e.key === CART_KEY) {
      items = loadCart();
      fns2.forEach((f) => f());
    }
  });

  // src/js/ui/layout.js
  function bindConfig() {
    $$("[data-cfg]").forEach((el) => {
      const v = CONFIG[el.dataset.cfg];
      if (v != null) el.textContent = v;
    });
    const links = { tel: `tel:${CONFIG.phoneTel}`, wa: waUrl(GENERIC), map: mapUrl(), mail: `mailto:${CONFIG.email}` };
    $$("[data-link]").forEach((a) => {
      a.href = links[a.dataset.link];
    });
  }
  function updateBadge() {
    const n = cart.count, b = $("#cart-badge"), a = $("#cart-link");
    if (b) {
      b.textContent = n > 99 ? "99+" : n;
      b.hidden = n === 0;
    }
    if (a) a.setAttribute("aria-label", `Panier, ${n} article${n > 1 ? "s" : ""}`);
  }
  var tt;
  function toast(text) {
    const el = $("#toast");
    if (!el) return;
    clearTimeout(tt);
    el.textContent = text;
    el.classList.add("show");
    tt = setTimeout(() => {
      el.classList.remove("show");
    }, 2600);
  }
  function initLayout(whenReady) {
    const cur = document.body.dataset.nav;
    $$("#menu a[data-nav]").forEach((a) => {
      if (a.dataset.nav === cur) a.setAttribute("aria-current", "page");
    });
    const menu = $("#menu"), burger = $("#burger"), bar = $("#searchbar"), sbtn = $("#search-toggle");
    const setMenu = (o) => {
      menu.classList.toggle("open", o);
      burger.setAttribute("aria-expanded", String(o));
      burger.querySelector("[data-i=open]").hidden = o;
      burger.querySelector("[data-i=close]").hidden = !o;
    };
    const setSearch = (o) => {
      bar.hidden = !o;
      sbtn.setAttribute("aria-expanded", String(o));
      if (o) {
        setMenu(false);
        $("#q").focus();
      }
    };
    burger.addEventListener("click", () => {
      setMenu(!menu.classList.contains("open"));
      if (menu.classList.contains("open")) bar.hidden = true, sbtn.setAttribute("aria-expanded", "false");
    });
    sbtn.addEventListener("click", () => setSearch(bar.hidden));
    menu.addEventListener("click", (e) => {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (menu.classList.contains("open")) {
          setMenu(false);
          burger.focus();
        }
        if (!bar.hidden) {
          setSearch(false);
          sbtn.focus();
        }
      }
    });
    document.addEventListener("click", (e) => {
      if (menu.classList.contains("open") && !e.target.closest("#menu, #burger")) setMenu(false);
    });
    matchMedia("(min-width:1024px)").addEventListener("change", (m) => {
      if (m.matches) setMenu(false);
    });
    $("#search-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = $("#q").value.trim();
      if (!q) {
        $("#q").focus();
        return;
      }
      await whenReady;
      const hit = filterProducts(state.products, { q })[0];
      const dev = hit && deviceCat(hit), page = !hit ? "jeux.html" : dev ? "index.html" : hit.type === "jeu-numerique" ? "jeux-numeriques.html" : "jeux-physiques.html";
      location.href = `${page}?${dev ? `cat=${dev}&` : ""}q=${encodeURIComponent(q)}${dev ? "#catalogue" : ""}`;
    });
    document.addEventListener("error", (e) => {
      var _a, _b;
      if ((_b = (_a = e.target).matches) == null ? void 0 : _b.call(_a, "img[data-photo]")) e.target.remove();
    }, true);
    cart.on(updateBadge);
    updateBadge();
    bindConfig();
  }

  // src/js/lib/palette.js
  var LIGHT = {
    ink: "#26242E",
    // texte principal
    surface: "#FFFFFF",
    // fond des pages, en-tête, champs
    mist: "#F6F6F8",
    // fond des cartes et séparations
    line: "#E4E2EA",
    // filets et bordures
    edge: "#8E8A9E",
    // bordure des champs (contraste >= 3:1)
    mute: "#666473",
    // texte secondaire
    lav: "#F3EFFE",
    soft: "#E4DBFD",
    mid: "#C4B5FD",
    // lavande : fonds de sections, survols, accents
    deep: "#5A2FD0",
    // violet des liens et textes sur fond clair
    vdark: "#2E1766",
    // texte posé sur la lavande
    okFg: "#17703A",
    okBg: "#E8F5EC",
    warnFg: "#8A4A00",
    warnBg: "#FFF4E5",
    warnNote: "#FFF9ED",
    badFg: "#B3261E",
    badBg: "#FDECEA",
    toast: "#26242E",
    toastFg: "#FFFFFF",
    side: "#26242E"
    // notification et menu d'administration
  };
  var DARK = {
    ink: "#ECEAF4",
    surface: "#14121C",
    mist: "#1B1827",
    line: "#2F2B44",
    edge: "#6E6987",
    mute: "#A7A3B8",
    lav: "#211C38",
    soft: "#2D2650",
    mid: "#4B3F82",
    deep: "#B7A5FF",
    vdark: "#DCD3FF",
    okFg: "#5CD38D",
    okBg: "#12301F",
    warnFg: "#F0B35B",
    warnBg: "#352711",
    warnNote: "#2E230F",
    badFg: "#FF8F86",
    badBg: "#3A1613",
    toast: "#ECEAF4",
    toastFg: "#14121C",
    side: "#0F0D16"
  };
  var FIXED = {
    violet: "#6C3BEA",
    // violet de la marque : boutons, bandeau d'accueil, éléments actifs (texte WhiteSmoke dessus, contraste 5,6:1)
    hover: "#5A2FD0",
    // survol des boutons
    smoke: "#F5F5F5",
    // WhiteSmoke : texte posé sur le violet
    tile: "#F3EFFE",
    // fond clair des vignettes produits (les photos et illustrations restent sur fond clair, même en mode sombre)
    wa: "#25D366",
    waHover: "#1FBD5B",
    // vert WhatsApp : réservé aux éléments WhatsApp
    fog: "#D5D2E0",
    fog2: "#B9B6C4"
    // textes sur fond sombre
  };

  // src/js/ui/theme.js
  var THEME_KEY = "pixelplay-theme";
  var reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  var currentTheme = () => document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  var saved = () => {
    try {
      const v = localStorage.getItem(THEME_KEY);
      return v === "light" || v === "dark" ? v : null;
    } catch {
      return null;
    }
  };
  function paint(t) {
    var _a;
    document.documentElement.dataset.theme = t;
    (_a = document.querySelector("meta[name=theme-color]")) == null ? void 0 : _a.setAttribute("content", t === "dark" ? DARK.surface : FIXED.violet);
    syncThemeButtons(t);
  }
  function syncThemeButtons(t = currentTheme()) {
    document.querySelectorAll(".theme-btn").forEach((b) => b.setAttribute("aria-label", t === "dark" ? "Activer le mode clair" : "Activer le mode sombre"));
  }
  function setTheme(t, { persist = true } = {}) {
    const root = document.documentElement;
    if (!reduced()) {
      root.classList.add("theme-anim");
      setTimeout(() => root.classList.remove("theme-anim"), 350);
    }
    paint(t);
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, t);
      } catch {
      }
    }
    document.dispatchEvent(new CustomEvent("themechange", { detail: t }));
  }
  function initTheme() {
    paint(currentTheme());
    document.addEventListener("click", (e) => {
      if (e.target.closest(".theme-btn")) setTheme(currentTheme() === "dark" ? "light" : "dark");
    });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (m) => {
      if (!saved()) setTheme(m.matches ? "dark" : "light", { persist: false });
    });
    addEventListener("storage", (e) => {
      if (e.key === THEME_KEY && (e.newValue === "light" || e.newValue === "dark")) paint(e.newValue);
    });
  }

  // src/js/lib/paginate.js
  function paginate(list, page = 1, size = 8) {
    const n = Math.max(1, Math.trunc(size) || 1), total = list.length, pages = Math.max(1, Math.ceil(total / n));
    const cur = Math.min(Math.max(1, Math.trunc(Number(page)) || 1), pages);
    return { items: list.slice((cur - 1) * n, cur * n), page: cur, pages, total, from: total ? (cur - 1) * n + 1 : 0, to: Math.min(cur * n, total) };
  }
  function pageItems(page, pages) {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    const set = /* @__PURE__ */ new Set([1, pages, page - 1, page, page + 1]);
    if (page <= 3) [2, 3, 4].forEach((n) => set.add(n));
    if (page >= pages - 2) [pages - 3, pages - 2, pages - 1].forEach((n) => set.add(n));
    const nums = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b), out = [];
    nums.forEach((n, i) => {
      if (i && n - nums[i - 1] > 1) out.push("\u2026");
      out.push(n);
    });
    return out;
  }

  // src/js/ui/icons.js
  var P = {
    wa: '<path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88zM20.46 3.49A11.8 11.8 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.9 11.9 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.42z"/>',
    cart: '<path d="M2 3h3l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 7H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="9" cy="19.5" r="1.6" fill="currentColor"/><circle cx="17" cy="19.5" r="1.6" fill="currentColor"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15.5 15.5 5.5 5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    close: '<path d="m5 5 14 14M19 5 5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    back: '<path d="M20 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/>',
    check: '<path d="m4 12.5 5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="m3.5 7 8.5 6.5L20.5 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    bell: '<path d="M6 17V11a6 6 0 1 1 12 0v6l1.5 2h-15zM10 21a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    sun: '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5m14 0h2.5M5.3 5.3l1.8 1.8m9.8 9.8 1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    sliders: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9M13 4v6m-6 4v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
  };
  var icon = (name, cls = "h-5 w-5") => raw(`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[name]}</svg>`);

  // src/js/ui/art.js
  var V = FIXED.violet;
  var DEEP = LIGHT.deep;
  var DARK2 = LIGHT.vdark;
  var LAV = LIGHT.lav;
  var SOFT = LIGHT.soft;
  var MID = LIGHT.mid;
  var INK = LIGHT.ink;
  var LINE = LIGHT.line;
  var CASE = [DEEP, DARK2, INK, "#4B3F7A"];
  var hash = (s) => [...String(s)].reduce((h, c) => h * 31 + c.charCodeAt(0) >>> 0, 7);
  var clean = (s) => String(s).replace(/\s*\((numérique|exemple)\)\s*/gi, " ").trim();
  function lines(text, max = 11, maxLines = 4) {
    const out = [];
    let cur = "";
    for (const w of clean(text).toUpperCase().split(/\s+/)) {
      if (cur && (cur + " " + w).length > max) {
        out.push(cur);
        cur = w;
      } else cur = cur ? cur + " " + w : w;
    }
    if (cur) out.push(cur);
    if (out.length > maxLines) {
      out.length = maxLines;
      out[maxLines - 1] = out[maxLines - 1].replace(/\s?\S{0,2}$/, "") + "\u2026";
    }
    return out;
  }
  var titleSvg = (text, x, y, w, color = "#fff") => {
    const ls = lines(text, 11, 4), longest = Math.max(...ls.map((l) => l.length), 1);
    const fs = Math.max(12, Math.min(24, w / (longest * 0.58))), lh = fs * 0.98;
    return ls.map((l, i) => `<text x="${x}" y="${y + i * lh}" font-size="${fs.toFixed(1)}" fill="${color}" class="afont">${esc(l)}</text>`).join("");
  };
  var consoleArt = (p2) => {
    const ps5 = /PS5/i.test(p2.platform), digital = /digital/i.test(p2.variant || p2.name);
    const label2 = `<text x="160" y="222" text-anchor="middle" font-size="22" fill="${DEEP}" class="afont">${esc(p2.platform || "PS")}</text>`;
    if (ps5) {
      return `<ellipse cx="160" cy="200" rx="86" ry="8" fill="${SOFT}"/>
      <path d="M104 62c0-18 12-32 30-32h-8c-16 0-24 10-24 26v132h14z" fill="${DEEP}"/><path d="M216 62c0-18-12-32-30-32h8c16 0 24 10 24 26v132h-14z" fill="${DEEP}"/>
      <rect x="120" y="28" width="80" height="164" rx="14" fill="#fff" stroke="${LINE}" stroke-width="2"/>
      ${digital ? `<rect x="132" y="44" width="56" height="3" rx="1.5" fill="${LINE}"/>` : `<rect x="132" y="56" width="56" height="4" rx="2" fill="${INK}"/><rect x="132" y="64" width="56" height="2" rx="1" fill="${MID}"/>`}
      <circle cx="146" cy="170" r="4" fill="${V}"/><circle cx="160" cy="170" r="4" fill="${MID}"/>
      <rect x="96" y="190" width="128" height="10" rx="5" fill="${INK}"/>${label2}`;
    }
    return `<ellipse cx="160" cy="190" rx="100" ry="9" fill="${SOFT}"/>
    <path d="M62 140 224 108l36 20v22L98 182 62 160z" fill="${INK}"/><path d="M62 140 224 108l36 20-162 32z" fill="${DEEP}"/>
    <path d="M98 160l162-32v22L98 182z" fill="${DARK2}"/><path d="M114 168l120-24" stroke="${V}" stroke-width="5" stroke-linecap="round"/>
    <rect x="130" y="130" width="46" height="4" rx="2" fill="${V}" transform="rotate(-11 130 130)"/>${label2}`;
  };
  var caseArt = (p2) => {
    const c = CASE[hash(p2.name) % CASE.length], cond = p2.condition ? p2.condition.toUpperCase() : "";
    return `<ellipse cx="160" cy="222" rx="70" ry="6" fill="${SOFT}"/>
    <rect x="96" y="22" width="128" height="196" rx="5" fill="${INK}"/><rect x="96" y="22" width="14" height="196" rx="5" fill="${INK}"/>
    <rect x="112" y="28" width="106" height="184" fill="${c}"/>
    <rect x="112" y="28" width="106" height="22" fill="#fff"/><text x="120" y="44" font-size="15" fill="${INK}" class="afont">${esc(p2.platform)}</text>
    ${titleSvg(p2.name, 120, 88, 90)}
    ${cond ? `<rect x="112" y="190" width="106" height="22" fill="#00000033"/><text x="122" y="205" font-size="12" fill="#fff" class="afont">${esc(cond)}</text>` : ""}`;
  };
  var digitalArt = (p2) => `<ellipse cx="160" cy="206" rx="90" ry="6" fill="${SOFT}"/>
  <rect x="62" y="46" width="196" height="150" rx="6" fill="${DEEP}"/><rect x="62" y="46" width="196" height="26" fill="#fff"/>
  <text x="72" y="64" font-size="16" fill="${INK}" class="afont">${esc(p2.platform)}</text><text x="248" y="64" text-anchor="end" font-size="14" fill="${V}" class="afont">NUM\xC9RIQUE</text>
  ${titleSvg(p2.name, 74, 108, 150)}
  <path d="M226 132v34m-12-12 12 12 12-12" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  var deviceArt = (p2) => {
    if (/téléphone/i.test(p2.platform)) return `<ellipse cx="160" cy="214" rx="46" ry="5" fill="${SOFT}"/><rect x="124" y="20" width="72" height="190" rx="14" fill="${INK}"/><rect x="131" y="36" width="58" height="150" rx="3" fill="${LAV}"/><rect x="150" y="26" width="20" height="4" rx="2" fill="${DEEP}"/><circle cx="160" cy="198" r="4" fill="${DEEP}"/><rect x="140" y="62" width="40" height="40" rx="4" fill="${V}"/>`;
    if (/console/i.test(p2.platform)) return consoleArt({ ...p2, platform: "PS" });
    return `<ellipse cx="160" cy="208" rx="116" ry="6" fill="${SOFT}"/><rect x="82" y="46" width="156" height="104" rx="7" fill="${INK}"/><rect x="90" y="54" width="140" height="88" rx="2" fill="${LAV}"/><rect x="104" y="68" width="68" height="8" fill="${V}"/><rect x="104" y="84" width="44" height="6" fill="${MID}"/><path d="M58 158h204l-14 20H72z" fill="${DEEP}"/><rect x="140" y="160" width="40" height="4" rx="2" fill="${V}"/>`;
  };
  function artSvg(p2) {
    const body = p2.type === "console" ? consoleArt(p2) : p2.type === "jeu-physique" ? caseArt(p2) : p2.type === "jeu-numerique" ? digitalArt(p2) : deviceArt(p2);
    return raw(`<svg class="h-full w-full" viewBox="0 0 320 240" role="img" aria-label="Illustration : ${esc(clean(p2.name))}" preserveAspectRatio="xMidYMid meet">${body}</svg>`);
  }
  var tile = (p2, extra = "") => raw(`<div class="tile ${extra}">${artSvg(p2)}${p2.image ? `<img class="photo absolute inset-0" src="${esc(p2.image)}" alt="${esc(p2.name)}" loading="lazy" decoding="async" data-photo>` : ""}${p2.demo ? '<span class="absolute left-0 top-0 bg-violet-lav px-2 py-1 text-[0.6875rem] font-semibold text-violet-dark">D\xE9mo</span>' : ""}</div>`);

  // src/js/ui/card.js
  var subtitle = (p2) => ({
    console: [p2.variant || p2.platform, p2.condition],
    appareil: [p2.brand, p2.platform, p2.condition],
    "jeu-physique": [p2.platform, p2.condition],
    "jeu-numerique": [p2.platform, "Num\xE9rique"]
  }[p2.type] || [p2.platform]).filter(Boolean).join(" \xB7 ");
  var productUrl = (p2) => `produit.html?id=${encodeURIComponent(p2.id)}`;
  var listUrl = (p2) => deviceCat(p2) ? `index.html?cat=${deviceCat(p2)}#catalogue` : { "jeu-numerique": "jeux-numeriques.html", "jeu-physique": "jeux-physiques.html" }[p2.type] || "jeux.html";
  function stockLabel(p2) {
    const st = p2.status || (p2.stock ? "available" : "out");
    return html`<p class="status ${st === "available" ? "ok" : st === "low" ? "low" : "ko"}">${STATUS_LABEL[st] || "Indisponible"}</p>`;
  }
  var priceHtml = (p2, cls = "text-lg") => html`<p class="price ${cls}">${formatPrice(p2.price)}${p2.oldPrice ? html` <s class="ml-1 text-sm font-medium text-mute">${formatPrice(p2.oldPrice)}</s>` : ""}</p>`;
  function actions(p2, { wide = false } = {}) {
    if (!maxQty(p2)) return html`<button type="button" class="btn grow" disabled>${STATUS_LABEL[p2.status] || "Indisponible"}</button>`;
    return html`<button type="button" class="btn grow ${wide ? "" : "!px-3 min-[480px]:!px-6"}" data-action="add" data-id="${p2.id}">${icon("cart")}<span data-label class="max-[479px]:hidden">Ajouter au panier</span><span data-label class="min-[480px]:hidden">Ajouter</span></button>`;
  }
  var viewActions = (p2) => html`<a class="btn grow !px-4" href="${productUrl(p2)}" aria-label="Voir le produit : ${p2.name.replace(/"/g, "&quot;")}"><span class="max-[479px]:hidden">Voir le produit</span><span class="min-[480px]:hidden">Détails</span>${icon("arrow")}</a>`;
  var card = (p2, { view = false } = {}) => html`
<article class="card max-[479px]:flex-row" data-card>
  <a href="${productUrl(p2)}" tabindex="-1" aria-hidden="true" class="block max-[479px]:w-[38%] max-[479px]:flex-none">${tile(p2, "max-[479px]:!aspect-auto max-[479px]:h-full max-[479px]:min-h-[140px]")}</a>
  <div class="flex min-w-0 flex-1 flex-col gap-1 p-4 max-[479px]:p-3">
    <p class="tag">${subtitle(p2)}</p>
    <h3 class="text-[1.0625rem] font-semibold leading-snug"><a class="no-underline hover:text-violet-deep hover:underline" href="${productUrl(p2)}">${p2.name}</a></h3>
    ${priceHtml(p2)}
    ${stockLabel(p2)}
    <div class="mt-auto flex gap-2 pt-4">${view ? viewActions(p2) : actions(p2)}</div>
  </div>
</article>`;

  // src/js/pages/catalog.js
  var EMPTY = { cat: "", platform: "", brand: "", ram: "", storage: "", variant: "", condition: "", minPrice: "", maxPrice: "", sort: "", inStock: false, page: 1 };
  var GAME_CHIPS = [["platform", "Plateforme"], ["condition", "\xC9tat"]];
  var smooth = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  function initCatalog() {
    var _a;
    const root = $("#app");
    if (!root) return;
    const types = (document.body.dataset.types || "").split(",");
    const withCats = document.body.dataset.cats === "1";
    const params = new URLSearchParams(location.search);
    const f = { ...EMPTY, q: params.get("q") || "", cat: CAT_KEYS.includes(params.get("cat")) ? params.get("cat") : "", page: Number(params.get("page")) || 1 };
    const mine = () => state.products.filter((p2) => types.includes(p2.type));
    let built = false;
    const syncUrl = () => {
      const u = new URL(location.href);
      for (const [k, v] of [["cat", f.cat], ["q", f.q], ["page", f.page > 1 ? f.page : ""]]) v ? u.searchParams.set(k, v) : u.searchParams.delete(k);
      history.replaceState(null, "", u);
    };
    const chips = (name, label2, values) => values.length < 2 ? "" : html`
    <fieldset class="min-w-0"><legend class="label">${label2}</legend>
      <div class="flex flex-wrap gap-2">${values.map((v) => html`<button type="button" class="chip" data-chip="${name}" data-value="${v}" aria-pressed="${String(f[name] === v)}">${v}</button>`)}</div>
    </fieldset>`;
    const scope = () => withCats && f.cat ? mine().filter((p2) => deviceCat(p2) === f.cat) : mine();
    const searchBox = () => html`
    <div><label class="label" for="f-q">Rechercher un produit</label>
      <div class="relative"><span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute">${icon("search")}</span>
      <input class="field !pl-11" id="f-q" type="search" name="q" value="${f.q}" placeholder="Nom, marque, catégorie… (ex. PS5, Samsung, ordinateur)" autocomplete="off" enterkeyhint="search"></div></div>`;
    function build() {
      const list = scope(), demo = mine().some((p2) => p2.demo);
      const notice = demo ? html`<p class="notice mb-6">Données de démonstration : produits, prix et stocks sont des exemples. Ils se modifient dans <a class="link" href="admin.html">l'espace admin</a> (simulation propre à ce navigateur).</p>` : "";
      const panel = withCats ? html`<form id="filters" role="search" aria-label="Rechercher un produit" class="mb-6" autocomplete="off">${searchBox()}</form>` : html`
      <details id="filters-box" class="mb-6 border border-line bg-surface">
        <summary class="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold md:hidden">
          <span class="flex items-center gap-2">${icon("sliders")}Filtres <span id="fcount" class="text-sm font-medium text-mute"></span></span><span aria-hidden="true" class="text-xl text-violet-deep">+</span>
        </summary>
        <form id="filters" role="search" aria-label="Filtrer les produits" class="grid gap-5 p-4 md:p-6" autocomplete="off">
          <div class="grid gap-4 md:grid-cols-[1fr_220px]">
            ${searchBox()}
            <div><label class="label" for="f-sort">Trier par</label><select class="field" id="f-sort" name="sort"><option value="">Pertinence</option><option value="asc">Prix croissant</option><option value="desc">Prix décroissant</option></select></div>
          </div>
          <div class="flex flex-wrap gap-x-10 gap-y-4">${GAME_CHIPS.map(([k, l]) => chips(k, l, distinct(list, k)))}</div>
          <div class="flex flex-wrap items-end gap-x-4 gap-y-3">
            <div class="w-[calc(50%-8px)] sm:w-40"><label class="label" for="f-min">Prix min (FCFA)</label><input class="field" id="f-min" name="minPrice" type="number" min="0" step="1000" inputmode="numeric" value="${f.minPrice}"></div>
            <div class="w-[calc(50%-8px)] sm:w-40"><label class="label" for="f-max">Prix max (FCFA)</label><input class="field" id="f-max" name="maxPrice" type="number" min="0" step="1000" inputmode="numeric" value="${f.maxPrice}"></div>
            <label class="flex min-h-[48px] cursor-pointer items-center gap-2 font-medium"><input type="checkbox" name="inStock" class="h-5 w-5 accent-violet" ${f.inStock ? raw("checked") : ""}>Disponibles seulement</label>
            <button type="button" class="linkbtn" data-reset>Réinitialiser les filtres</button>
          </div>
        </form>
      </details>`;
      mount(root, html`
      ${notice}${panel}
      <p id="count" tabindex="-1" class="mb-4 text-sm font-semibold text-mute outline-none" role="status" aria-live="polite"></p>
      <div id="results" class="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"></div>
      <nav id="pager" aria-label="Pagination" class="mt-8 flex flex-wrap items-center justify-center gap-2" hidden></nav>`);
      if (!withCats) {
        $("#f-sort").value = f.sort;
        if (matchMedia("(min-width:768px)").matches) $("#filters-box").open = true;
      }
      built = true;
    }
    const pager = (pg) => html`
    <button type="button" class="pg" data-goto="${pg.page - 1}" aria-label="Page précédente" ${pg.page <= 1 ? "disabled" : ""}><span aria-hidden="true">‹</span><span class="ml-1 max-[479px]:hidden">Précédent</span></button>
    ${pageItems(pg.page, pg.pages).map((n) => n === "\u2026" ? html`<span class="pg-gap" aria-hidden="true">…</span>` : html`<button type="button" class="pg" data-goto="${n}" aria-label="Page ${n}" ${n === pg.page ? raw('aria-current="page"') : ""}>${n}</button>`)}
    <button type="button" class="pg" data-goto="${pg.page + 1}" aria-label="Page suivante" ${pg.page >= pg.pages ? "disabled" : ""}><span class="mr-1 max-[479px]:hidden">Suivant</span><span aria-hidden="true">›</span></button>`;
    function results() {
      const res = filterProducts(scope(), f), pg = paginate(res, f.page, CONFIG.pageSize);
      f.page = pg.page;
      const active = ["q", "platform", "brand", "ram", "storage", "variant", "condition", "minPrice", "maxPrice", "sort"].filter((k) => f[k]).length + (f.inStock ? 1 : 0);
      const q = f.q.trim();
      $("#count").textContent = withCats && q ? `${res.length} r\xE9sultat${res.length > 1 ? "s" : ""} pour \xAB ${q} \xBB${pg.pages > 1 ? ` \xB7 affich\xE9s : ${pg.from} \xE0 ${pg.to} \xB7 page ${pg.page} sur ${pg.pages}` : ""}` : `${res.length} produit${res.length > 1 ? "s" : ""}${active ? " correspondant \xE0 vos filtres" : ""}${pg.pages > 1 ? ` \xB7 affich\xE9s : ${pg.from} \xE0 ${pg.to} \xB7 page ${pg.page} sur ${pg.pages}` : ""}`;
      const fc = $("#fcount");
      if (fc) fc.textContent = active ? `(${active} actif${active > 1 ? "s" : ""})` : "";
      const elsewhere = withCats && f.cat && q ? filterProducts(mine(), { q }).length : 0;
      const empty = html`<div class="col-span-full border border-dashed border-edge bg-surface p-8 text-center"><p class="font-semibold">${q ? html`Aucun produit ne correspond à « ${q} ».` : "Aucun produit dans cette cat\xE9gorie pour le moment."}</p>
      <p class="mt-1 text-mute">${withCats ? "V\xE9rifiez l'orthographe, essayez un autre mot (marque, mod\xE8le, cat\xE9gorie) ou retirez un mot." : "Modifiez ou r\xE9initialisez les filtres."}</p>
      <div class="mt-4 flex flex-wrap justify-center gap-3">
        ${elsewhere ? html`<button type="button" class="btn btn-sm" data-allcats>Chercher dans toutes les catégories (${elsewhere})</button>` : ""}
        ${q || !withCats ? html`<button type="button" class="btn btn-ghost btn-sm" data-reset>${withCats ? "Effacer la recherche" : "R\xE9initialiser les filtres"}</button>` : ""}
      </div></div>`;
      mount($("#results"), res.length ? pg.items.map((p2) => card(p2, { view: withCats })) : empty);
      const nav = $("#pager");
      nav.hidden = pg.pages < 2;
      if (pg.pages > 1) mount(nav, pager(pg));
      if (withCats) {
        const base2 = mine();
        $$("[data-count]").forEach((el) => {
          const n = base2.filter((p2) => !el.dataset.count || deviceCat(p2) === el.dataset.count).length;
          el.textContent = `${n} produit${n > 1 ? "s" : ""}`;
        });
        $$("#cats [data-cat]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === f.cat)));
      }
      syncUrl();
    }
    function render() {
      if (!state.ready) {
        mount(root, html`<p role="status" class="py-10 text-mute">Chargement du catalogue…</p>`);
        return;
      }
      if (state.error) {
        mount(root, html`<div class="notice error" role="alert">${state.error} <button type="button" class="linkbtn" data-reload>Réessayer</button></div>`);
        built = false;
        return;
      }
      if (!built) build();
      results();
    }
    function resetFilters({ keepQuery = true } = {}) {
      const { cat, q } = f;
      Object.assign(f, EMPTY, { cat, q: keepQuery ? q : "" });
      built = false;
      render();
    }
    function setCat(cat) {
      if (cat === f.cat) return;
      Object.assign(f, EMPTY, { q: f.q, cat });
      built = false;
      render();
    }
    root.addEventListener("input", (e) => {
      const t = e.target;
      if (!t.name) return;
      f[t.name] = t.type === "checkbox" ? t.checked : t.value;
      f.page = 1;
      results();
    });
    root.addEventListener("click", (e) => {
      var _a2, _b;
      const chip = e.target.closest("[data-chip]");
      if (chip) {
        const { chip: k, value } = chip.dataset;
        f[k] = f[k] === value ? "" : value;
        f.page = 1;
        $$(`[data-chip="${k}"]`, root).forEach((c) => c.setAttribute("aria-pressed", String(f[k] === c.dataset.value)));
        results();
        return;
      }
      const pgBtn = e.target.closest("[data-goto]");
      if (pgBtn && !pgBtn.disabled) {
        f.page = Number(pgBtn.dataset.goto);
        results();
        $("#count").scrollIntoView({ block: "center", behavior: smooth() });
        $("#count").focus({ preventScroll: true });
        return;
      }
      if (e.target.closest("[data-allcats]")) {
        setCat("");
        (_a2 = $("#f-q")) == null ? void 0 : _a2.focus();
        return;
      }
      if (e.target.closest("[data-reset]")) {
        resetFilters({ keepQuery: false });
        (_b = $("#f-q")) == null ? void 0 : _b.focus();
        return;
      }
      if (e.target.closest("[data-reload]")) location.reload();
    });
    (_a = $("#cats")) == null ? void 0 : _a.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cat]");
      if (b) setCat(b.dataset.cat);
    });
    root.addEventListener("submit", (e) => e.preventDefault());
    onCatalog(render);
    render();
  }

  // src/js/lib/validation.js
  function validatePhone(v) {
    const s = String(v || "").replace(/[\s.\-()]/g, "");
    return /^(\+?237)?[236]\d{8}$/.test(s) || /^\+\d{8,15}$/.test(s);
  }
  function validatePhotos(files, existing = 0) {
    const ok = [], errors = [];
    for (const f of files) {
      if (!CONFIG.photoTypes.includes(f.type)) errors.push(`\xAB ${f.name} \xBB : format non autoris\xE9 (JPEG, PNG ou WebP uniquement).`);
      else if (f.size > CONFIG.maxPhotoMB * 1048576) errors.push(`\xAB ${f.name} \xBB d\xE9passe ${CONFIG.maxPhotoMB} Mo.`);
      else if (existing + ok.length >= CONFIG.maxPhotos) errors.push(`Maximum ${CONFIG.maxPhotos} photos.`);
      else ok.push(f);
    }
    return { ok, errors: [...new Set(errors)] };
  }
  var validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());
  function validateSell(d) {
    const e = {}, need = "Ce champ est obligatoire.";
    if (!d.product || d.product.length < 2) e.product = "Indiquez le nom de l'appareil (ex. HP 15, Samsung A54, PS4 Slim).";
    if (!d.condition) e.condition = "Choisissez l'\xE9tat de l'appareil.";
    if (!d.name || d.name.length < 2) e.name = "Indiquez votre nom.";
    if (!d.phone) e.phone = need;
    else if (!validatePhone(d.phone)) e.phone = "Num\xE9ro invalide (ex. 6XX XX XX XX ou +237\u2026).";
    if (d.email && !validateEmail(d.email)) e.email = "Adresse e-mail invalide (ex. nom@exemple.com).";
    const pr = String(d.price || "").replace(/[\s.]/g, "");
    if (pr && !/^\d+$/.test(pr)) e.price = "Indiquez un montant en chiffres.";
    return e;
  }

  // src/js/lib/order.js
  var ORDER_LIMITS = { name: [2, 80], address: [5, 240], maxItems: 30, maxQty: 99, maxUnit: 1e8, text: 120 };
  var clean2 = (v, max) => String(v != null ? v : "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  function validateCustomer(c = {}) {
    const e = {}, [nMin, nMax] = ORDER_LIMITS.name, [aMin, aMax] = ORDER_LIMITS.address;
    const name = clean2(c.name, 200), address = clean2(c.address, 500);
    if (!name) e.name = "Indiquez votre nom complet.";
    else if (name.length < nMin) e.name = "Le nom est trop court.";
    else if (name.length > nMax) e.name = `Le nom est trop long (${nMax} caract\xE8res maximum).`;
    if (!clean2(c.phone, 40)) e.phone = "Indiquez votre num\xE9ro de t\xE9l\xE9phone.";
    else if (!validatePhone(c.phone)) e.phone = "Num\xE9ro invalide (ex. 6XX XX XX XX ou +237\u2026).";
    if (!address) e.address = "Indiquez votre adresse ou votre lieu de livraison.";
    else if (address.length < aMin) e.address = "Pr\xE9cisez davantage l'adresse ou le lieu de livraison.";
    else if (address.length > aMax) e.address = `L'adresse est trop longue (${aMax} caract\xE8res maximum).`;
    return e;
  }
  function buildOrderPayload(summary, customer) {
    return {
      customer: { name: clean2(customer.name, 80), phone: clean2(customer.phone, 40), address: clean2(customer.address, 240) },
      items: summary.lines.map((l) => {
        var _a;
        return { ref: String(((_a = l.product) == null ? void 0 : _a.reference) || l.id), name: l.name, category: l.category || "", qty: l.qty, unit: l.unit };
      }),
      website: ""
      // piège à robots : toujours vide pour un vrai visiteur
    };
  }

  // src/js/pages/cart.js
  var ISSUE = {
    missing: () => "Ce produit n'est plus au catalogue : supprimez-le pour commander.",
    unavailable: () => "Ce produit est actuellement indisponible : supprimez-le pour commander.",
    qty: (l) => `Seulement ${l.max} en stock : r\xE9duisez la quantit\xE9.`,
    price: (l) => `Le prix a chang\xE9 : ${formatPrice(l.oldPrice)} \u2192 ${formatPrice(l.unit)}.`
  };
  var FAIL = {
    not_configured: "Le service d'envoi des commandes par e-mail n'est pas encore configur\xE9 sur ce site. Votre commande n'a pas \xE9t\xE9 envoy\xE9e.",
    rate_limited: "Trop de commandes envoy\xE9es en peu de temps. Patientez quelques minutes puis r\xE9essayez. Votre commande n'a pas \xE9t\xE9 envoy\xE9e.",
    send_failed: "Le service d'e-mail n'a pas pu envoyer la commande. Vos informations sont conserv\xE9es : r\xE9essayez dans un instant. Votre commande n'a pas \xE9t\xE9 envoy\xE9e.",
    network: "Connexion impossible avec le serveur. V\xE9rifiez votre connexion puis r\xE9essayez. Votre commande n'a pas \xE9t\xE9 envoy\xE9e.",
    unavailable: "L'envoi par e-mail n'est pas disponible depuis cette page (le serveur d'envoi n'est pas joignable). Votre commande n'a pas \xE9t\xE9 envoy\xE9e."
  };
  var MAIL_FIELDS = [["name", "Nom complet", { type: "text", auto: "name", max: 80 }], ["phone", "Num\xE9ro de t\xE9l\xE9phone", { type: "tel", auto: "tel", ph: "6XX XX XX XX ou +237\u2026", mode: "tel" }], ["address", "Adresse ou lieu de livraison", { area: true, auto: "street-address", max: 240, ph: "Quartier, rep\xE8re, ville\u2026" }]];
  function openMailOrder(summary, trigger) {
    const dlg = document.getElementById("mail-dlg") || Object.assign(document.createElement("dialog"), { id: "mail-dlg", className: "w-[min(92vw,520px)] border-t-[6px] border-violet" });
    if (!dlg.isConnected) {
      dlg.setAttribute("aria-labelledby", "mail-title");
      document.body.append(dlg);
    }
    let vals = { name: "", phone: "", address: "" }, sending = false;
    const recap = html`<section aria-labelledby="mail-recap" class="border border-line bg-mist p-4"><h3 id="mail-recap" class="text-sm font-bold">Récapitulatif de la commande</h3>
    <ul class="mt-2 divide-y divide-line text-sm">${summary.lines.map((l) => html`<li class="flex justify-between gap-4 py-2"><span class="min-w-0">${l.name}<span class="block text-mute">${l.qty} × ${formatPrice(l.unit)}</span></span><span class="font-semibold tabular-nums">${formatPrice(l.subtotal)}</span></li>`)}</ul>
    <p class="mt-2 flex justify-between border-t border-line pt-2 font-bold"><span>Total${summary.delivery == null ? " (livraison \xE0 confirmer)" : ""}</span><span class="tabular-nums">${formatPrice(summary.total)}</span></p></section>`;
    const head = html`<div class="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6"><h2 id="mail-title" class="!text-3xl" tabindex="-1">Commander par e-mail</h2><button type="button" class="iconbtn -mr-2 flex-none" data-close aria-label="Fermer la fenêtre">${icon("close")}</button></div>`;
    const field = ([n, label2, o]) => html`<div><label class="label" for="m_${n}">${label2} <span class="text-bad" aria-hidden="true">*</span><span class="sr"> (obligatoire)</span></label>
    ${o.area ? html`<textarea class="field" id="m_${n}" name="${n}" rows="2" maxlength="${o.max}" autocomplete="${o.auto}" placeholder="${o.ph || ""}" aria-describedby="me_${n}">${vals[n]}</textarea>` : html`<input class="field" id="m_${n}" name="${n}" type="${o.type}" value="${vals[n]}" ${o.max ? raw(`maxlength="${o.max}"`) : ""} autocomplete="${o.auto}" ${o.mode ? raw(`inputmode="${o.mode}"`) : ""} placeholder="${o.ph || ""}" aria-describedby="me_${n}">`}
    <p class="err" id="me_${n}" role="alert"></p></div>`;
    const form = () => html`${head}<form id="mail-form" novalidate class="grid gap-5 px-5 py-5 sm:px-6" autocomplete="on">
    <input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="sr" value="">
    <p class="hint">Tous les champs sont obligatoires. Vos informations servent uniquement à traiter votre commande.</p>
    ${MAIL_FIELDS.map(field)}${recap}
    <p id="mail-error" role="alert" class="notice error" hidden></p>
    <div class="flex flex-wrap gap-3"><button type="submit" class="btn" id="mail-send">${icon("mail")}<span>Envoyer la commande</span></button><button type="button" class="btn btn-ghost" data-close>Annuler</button></div></form>`;
    const done = (ref, phone, lines2) => html`${head}<div class="grid gap-4 px-5 py-6 sm:px-6" role="status">
    <p class="flex items-center gap-2 text-lg font-bold text-ok">${icon("check")}Commande transmise à PIXEL PLAY</p>
    <p>Référence : <strong class="tabular-nums">${ref}</strong></p>
    <p class="text-mute">Votre commande a bien été envoyée par e-mail. PIXEL PLAY l'étudie et vous contacte au <strong class="text-ink">${phone}</strong> pour confirmer la disponibilité, le montant et la livraison. <strong>Elle n'est pas encore validée</strong> et le stock n'est pas réservé avant cette confirmation. Gardez cette référence.</p>
    ${recap}<div class="flex flex-wrap gap-3"><button type="button" class="btn" data-close>Fermer</button><a class="btn btn-ghost" href="index.html">Continuer mes achats</a></div></div>`;
    const show = (tpl) => {
      mount(dlg, tpl);
    };
    const err = (k, m) => {
      const p2 = dlg.querySelector(`#me_${k}`), i = dlg.querySelector(`#m_${k}`);
      if (p2) p2.textContent = m || "";
      if (i) m ? i.setAttribute("aria-invalid", "true") : i.removeAttribute("aria-invalid");
    };
    const banner = (m) => {
      const b = dlg.querySelector("#mail-error");
      b.hidden = !m;
      b.textContent = m || "";
      if (m) b.scrollIntoView({ block: "nearest" });
    };
    const read2 = () => Object.fromEntries(MAIL_FIELDS.map(([n]) => {
      var _a;
      return [n, (((_a = dlg.querySelector(`#m_${n}`)) == null ? void 0 : _a.value) || "").trim()];
    }));
    dlg.onclick = (e) => {
      if (e.target === dlg || e.target.closest("[data-close]")) dlg.close();
    };
    dlg.onclose = () => {
      dlg.onclick = dlg.onsubmit = dlg.oninput = null;
      dlg.replaceChildren();
      if (trigger == null ? void 0 : trigger.isConnected) trigger.focus();
    };
    dlg.oninput = (e) => {
      if (e.target.name && e.target.name !== "website") {
        err(e.target.name, "");
        banner("");
      }
    };
    dlg.onsubmit = async (e) => {
      var _a;
      e.preventDefault();
      if (sending) return;
      vals = read2();
      const er = validateCustomer(vals);
      MAIL_FIELDS.forEach(([n]) => err(n, er[n]));
      banner("");
      const first = MAIL_FIELDS.find(([n]) => er[n]);
      if (first) {
        dlg.querySelector(`#m_${first[0]}`).focus();
        return;
      }
      if (dlg.querySelector("[name=website]").value) return;
      sending = true;
      const btn = dlg.querySelector("#mail-send");
      btn.disabled = true;
      btn.querySelector("span").textContent = "Envoi en cours\u2026";
      const stop = () => {
        sending = false;
        btn.disabled = false;
        btn.querySelector("span").textContent = "Envoyer la commande";
      };
      try {
        const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 15e3);
        const res = await fetch(CONFIG.orderApi, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(buildOrderPayload(summary, vals)), signal: ctrl.signal });
        clearTimeout(t);
        let data = null;
        try {
          data = await res.json();
        } catch {
        }
        if (res.ok && (data == null ? void 0 : data.ok) && data.reference) {
          show(done(data.reference, vals.phone));
          cart.clear();
          dlg.querySelector("#mail-title").focus();
          return;
        }
        stop();
        if ((data == null ? void 0 : data.error) === "invalid" && data.fields) {
          MAIL_FIELDS.forEach(([n]) => err(n, data.fields[n]));
          banner(data.fields.items || data.fields._ || (Object.keys(data.fields).some((k) => MAIL_FIELDS.some(([n]) => n === k)) ? "" : FAIL.send_failed));
          (_a = dlg.querySelector("[aria-invalid]")) == null ? void 0 : _a.focus();
        } else banner(FAIL[data == null ? void 0 : data.error] || FAIL.unavailable);
      } catch {
        stop();
        banner(FAIL.network);
      }
    };
    show(form());
    dlg.showModal();
    dlg.querySelector("#m_name").focus();
  }
  function initCart() {
    const root = $("#app");
    if (!root) return;
    function render() {
      var _a, _b, _c;
      if (!state.ready) {
        mount(root, html`<p role="status" class="py-10 text-mute">Chargement…</p>`);
        return;
      }
      const focus = ((_b = (_a = document.activeElement) == null ? void 0 : _a.dataset) == null ? void 0 : _b.action) ? { a: document.activeElement.dataset.action, id: document.activeElement.dataset.id } : null;
      const s = resolve(cart.items, state.products);
      if (!s.lines.length) {
        mount(root, html`<div class="border border-dashed border-edge bg-mist px-6 py-14 text-center"><p class="font-display text-3xl font-extrabold italic uppercase">Votre panier est vide</p><p class="mt-2 text-mute">Ajoutez des consoles, des appareils ou des jeux, puis envoyez votre commande par WhatsApp ou par e-mail.</p><p class="mt-6 flex flex-wrap justify-center gap-3"><a class="btn" href="index.html?cat=console#catalogue">Voir les consoles</a><a class="btn btn-ghost" href="jeux.html">Voir les jeux</a></p></div>`);
        return;
      }
      mount(root, html`
      ${s.priceChanged ? html`<div class="notice warn mb-6" role="alert">Des prix ont changé depuis l'ajout au panier. Vérifiez-les avant de commander. <button type="button" class="linkbtn ml-1" data-action="ack">Accepter les nouveaux prix</button></div>` : ""}
      <div class="grid items-start gap-8 lg:grid-cols-[1fr_380px] lg:gap-12">
        <ul class="divide-y divide-line border-y border-line">
          ${s.lines.map((l) => html`
          <li class="grid grid-cols-[96px_1fr] gap-4 py-5 sm:grid-cols-[140px_1fr] sm:gap-6">
            <a href="${l.product ? productUrl(l.product) : "#"}" tabindex="-1" aria-hidden="true" class="block self-start">${l.product ? tile(l.product, "!aspect-square sm:!aspect-[4/3]") : ""}</a>
            <div class="min-w-0">
              <p class="tag">${l.product ? categoryLabel(l.product) + (l.product.type !== "console" ? " \xB7 " + l.product.platform : l.product.variant ? " \xB7 " + l.product.variant : "") : "Produit"}</p>
              <h2 class="!font-sans !text-base !font-semibold !not-italic !normal-case !leading-snug !tracking-normal">${l.name}</h2>
              <p class="text-sm text-mute">${formatPrice(l.unit)} l'unité</p>
              ${l.issues.map((k) => html`<p class="notice error mt-2" role="alert">${ISSUE[k](l)}</p>`)}
              <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <div class="qty" role="group" aria-label="Quantité de ${l.name}">
                  <button type="button" data-action="dec" data-id="${l.id}" aria-label="Diminuer la quantité">−</button><output>${l.qty}</output>
                  <button type="button" data-action="inc" data-id="${l.id}" aria-label="Augmenter la quantité" ${l.qty >= l.max ? "disabled" : ""}>+</button>
                </div>
                <button type="button" class="linkbtn danger" data-action="del" data-id="${l.id}">Supprimer</button>
                <p class="price ml-auto text-lg">${formatPrice(l.subtotal)}</p>
              </div>
            </div>
          </li>`)}
        </ul>
        <aside class="border border-line bg-mist p-5 sm:p-6 lg:sticky lg:top-28" aria-label="Récapitulatif">
          <h2 class="!text-3xl">Récapitulatif</h2>
          <dl class="mt-4 grid grid-cols-[1fr_auto] gap-y-2 text-[0.9375rem]">
            <dt class="text-mute">Articles</dt><dd class="text-right font-semibold tabular-nums">${s.count}</dd>
            <dt class="text-mute">Sous-total</dt><dd class="text-right font-semibold tabular-nums">${formatPrice(s.subtotal)}</dd>
            <dt class="text-mute">Livraison</dt><dd class="text-right font-semibold">${s.delivery == null ? "\xC0 confirmer" : formatPrice(s.delivery)}</dd>
            <dt class="border-t border-line pt-3 text-lg font-bold">Total</dt><dd class="border-t border-line pt-3 text-right text-lg font-bold tabular-nums">${formatPrice(s.total)}</dd>
          </dl>
          <div class="mt-5 grid gap-3">
            ${s.canOrder ? html`<a class="btn btn-wa w-full" href="${waUrl(orderMessage(s))}" target="_blank" rel="noopener noreferrer">${icon("wa")}<span>Passer ma commande sur WhatsApp</span></a>
                <button type="button" class="btn btn-ghost w-full" data-action="mail">${icon("mail")}<span>Commander par e-mail</span></button>` : html`<button type="button" class="btn btn-wa w-full" disabled>${icon("wa")}<span>Passer ma commande sur WhatsApp</span></button>
                <button type="button" class="btn btn-ghost w-full" disabled>${icon("mail")}<span>Commander par e-mail</span></button><p class="hint">Corrigez les points signalés pour pouvoir commander.</p>`}
          </div>
          <p class="hint mt-4">Envoyer la commande ne la valide pas : PIXEL PLAY confirme disponibilité, montant et modalités. <strong>Le stock n'est pas réservé</strong> avant cette confirmation.</p>
          <p class="mt-4 flex flex-wrap items-center gap-x-5"><a class="link" href="jeux.html">Continuer mes achats</a><button type="button" class="linkbtn danger" data-action="clear">Vider le panier</button></p>
        </aside>
      </div>`);
      if (focus) (_c = root.querySelector(`[data-action="${focus.a}"][data-id="${focus.id}"]:not([disabled])`) || root.querySelector(`[data-action="${focus.a}"]:not([disabled])`)) == null ? void 0 : _c.focus();
    }
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-action]");
      if (!b) return;
      const { action, id } = b.dataset, cur = cart.qtyOf(id);
      if (action === "inc") cart.setQty(id, cur + 1);
      else if (action === "dec") cart.setQty(id, cur - 1);
      else if (action === "del") cart.remove(id);
      else if (action === "ack") cart.ackPrices();
      else if (action === "clear" && window.confirm("Vider le panier ?")) cart.clear();
      else if (action === "mail") openMailOrder(resolve(cart.items, state.products), b);
    });
    cart.on(render);
    onCatalog(render);
    render();
  }

  // src/js/pages/home.js
  var SLIDES = 6;
  var DELAY = 5e3;
  var reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  var slide = (p2, i, n) => html`
  <div class="car-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} sur ${n}">
    <article class="grid items-center gap-5 bg-violet-lav p-5 pb-6 sm:p-7 md:grid-cols-2 md:gap-10 md:p-10">
      <a href="${productUrl(p2)}" tabindex="-1" aria-hidden="true">${tile(p2, "!bg-white")}</a>
      <div class="min-w-0 md:pr-10">
        <p class="tag">${subtitle(p2)}</p>
        <h3 class="mt-1 font-display text-4xl font-extrabold italic uppercase leading-[.95] md:text-5xl">${p2.name}</h3>
        <p class="price mt-3 text-2xl">${formatPrice(p2.price)}</p>
        <a class="btn mt-5" href="${productUrl(p2)}">Voir le produit ${icon("arrow")}</a>
      </div>
    </article>
  </div>`;
  function carousel(root, items2) {
    const n = items2.length;
    mount(root, html`
    <div class="relative" role="region" aria-roledescription="carrousel" aria-label="Appareils à la une">
      <div class="car-track" id="car-track" tabindex="-1">${items2.map((p2, i2) => slide(p2, i2, n))}</div>
      ${n > 1 ? html`
        <button type="button" class="car-btn left-2 md:left-3" data-go="-1" aria-label="Appareil précédent" aria-controls="car-track"><span class="rotate-180">${icon("arrow")}</span></button>
        <button type="button" class="car-btn right-2 md:right-3" data-go="1" aria-label="Appareil suivant" aria-controls="car-track">${icon("arrow")}</button>` : ""}
    </div>
    ${n > 1 ? html`<div class="mt-2 flex items-center justify-center gap-1">
      ${items2.map((p2, i2) => html`<button type="button" class="car-dot" data-dot="${i2}" aria-label="Aller à l'appareil ${i2 + 1}" aria-current="${String(i2 === 0)}"></button>`)}
      <button type="button" class="chip ml-3 !px-3 !text-xs" id="car-play" aria-pressed="false">Pause</button>
    </div>` : ""}`);
    if (n < 2) return () => {
    };
    const track = $("#car-track", root), play = $("#car-play", root);
    let i = 0, paused = reduceMotion(), hover = false, focus = false, touchedAt = 0, timer;
    const dots = () => $$("[data-dot]", root).forEach((d, k) => d.setAttribute("aria-current", String(k === i)));
    const label2 = () => {
      play.textContent = paused ? "Lecture" : "Pause";
      play.setAttribute("aria-pressed", String(paused));
    };
    const go = (k, smooth2 = true) => {
      i = (k + n) % n;
      track.scrollTo({ left: i * track.clientWidth, behavior: smooth2 && !reduceMotion() ? "smooth" : "auto" });
      dots();
    };
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-go]"), d = e.target.closest("[data-dot]");
      if (b) go(i + Number(b.dataset.go));
      else if (d) go(Number(d.dataset.dot));
      else if (e.target.closest("#car-play")) {
        paused = !paused;
        label2();
      }
    });
    let t;
    track.addEventListener("scroll", () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const k = Math.round(track.scrollLeft / track.clientWidth);
        if (k !== i) {
          i = k;
          dots();
        }
      }, 80);
    }, { passive: true });
    root.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") hover = true;
    });
    root.addEventListener("pointerleave", () => {
      hover = false;
    });
    root.addEventListener("pointerdown", () => {
      touchedAt = Date.now();
    });
    root.addEventListener("focusin", (e) => {
      focus = e.target.matches(":focus-visible");
    });
    root.addEventListener("focusout", () => {
      focus = false;
    });
    const onResize = () => go(i, false);
    addEventListener("resize", onResize);
    label2();
    timer = setInterval(() => {
      if (!paused && !hover && !focus && !document.hidden && Date.now() - touchedAt > 8e3) go(i + 1);
    }, DELAY);
    return () => {
      clearInterval(timer);
      removeEventListener("resize", onResize);
    };
  }
  function initHome() {
    const box = $("#carousel-box"), root = $("#carousel");
    if (!root) return;
    let stop = () => {
    }, sig = "";
    const render = () => {
      if (!state.ready || state.error) return;
      const top = state.products.filter((p2) => isDevice(p2) && p2.stock).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)).slice(0, SLIDES);
      const key = top.map((p2) => `${p2.id}:${p2.price}:${p2.image || ""}`).join("|");
      if (key === sig) return;
      sig = key;
      stop();
      box.hidden = top.length === 0;
      stop = top.length ? carousel(root, top) : () => {
      };
    };
    onCatalog(render);
    render();
  }

  // src/js/pages/product.js
  var LABELS = Object.fromEntries(Object.values(SPEC_FIELDS).flat().map(([k, l]) => [k, l]));
  function initProduct() {
    const root = $("#app");
    if (!root) return;
    const id = new URLSearchParams(location.search).get("id");
    let qty = 1;
    const back = (p2) => html`<a id="back" class="mb-6 inline-flex min-h-[44px] items-center gap-2 font-semibold text-violet-deep no-underline hover:text-violet-dark" href="${p2 ? listUrl(p2) : "jeux.html"}">${icon("back")}Retour</a>`;
    const specRows = (p2) => {
      const rows = [["Cat\xE9gorie", TYPE_LABEL[p2.type]], ["Plateforme", p2.platform], p2.variant ? ["Variante", p2.variant] : null, p2.condition ? ["\xC9tat", p2.condition] : null].filter(Boolean);
      for (const [k, v] of Object.entries(p2.specs || {})) if (v && !["platform", "generation", "model", "version"].includes(k)) rows.push([LABELS[k] || k, v]);
      rows.push(["R\xE9f\xE9rence", p2.reference || p2.id]);
      return rows;
    };
    function render() {
      var _a;
      if (!state.ready) {
        mount(root, html`<p role="status" class="py-10 text-mute">Chargement…</p>`);
        return;
      }
      const p2 = state.products.find((x) => x.id === id);
      if (!p2) {
        document.title = "Produit introuvable | PIXEL PLAY";
        mount(root, html`${back()}<h1>Produit introuvable</h1><p class="prose-p mt-4 text-mute">Ce produit n'existe plus ou a été retiré du catalogue.</p><p class="mt-6"><a class="btn" href="jeux.html">Voir le catalogue</a></p>`);
        return;
      }
      document.title = `${p2.name} | PIXEL PLAY`;
      const nav = deviceCat(p2) ? "home" : "jeux";
      document.querySelectorAll("#menu a[data-nav]").forEach((a) => a.dataset.nav === nav ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
      (_a = document.querySelector("meta[name=description]")) == null ? void 0 : _a.setAttribute("content", `${p2.name} chez PIXEL PLAY, Douala. ${subtitle(p2)}. Commande par WhatsApp ou e-mail.`);
      const max = maxQty(p2), left = max - cart.qtyOf(p2.id), shown = Math.min(qty, Math.max(left, 1)), inCart = cart.qtyOf(p2.id);
      mount(root, html`
      ${back(p2)}
      <div class="grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div class="lg:sticky lg:top-28 lg:self-start">${tile(p2, "!aspect-[4/3] lg:!aspect-square")}</div>
        <div>
          <p class="tag">${subtitle(p2)}</p>
          <h1 class="mt-1 !text-[clamp(2.2rem,5.5vw,3.6rem)]">${p2.name}</h1>
          <div class="mt-4 flex flex-wrap items-baseline gap-x-4">${priceHtml(p2, "text-3xl")}${stockLabel(p2)}</div>
          ${p2.description ? html`<p class="prose-p mt-5 text-mute">${p2.description}</p>` : ""}
          ${p2.demo ? html`<p class="notice mt-5">Produit de démonstration : prix, stock et description sont des exemples.</p>` : ""}
          ${p2.type === "jeu-numerique" ? html`<p class="notice mt-5">Produit numérique : les conditions d'accès, de restriction et de transfert sont précisées par PIXEL PLAY avant toute commande. Ne communiquez jamais de mot de passe ni de code de vérification.</p>` : ""}
          <div class="mt-6 border-t border-line pt-6">
            ${max > 0 && left > 0 && p2.type !== "appareil" ? html`<div class="mb-4 flex items-center gap-4"><span class="label !mb-0">Quantité</span>
              <div class="qty" role="group" aria-label="Quantité à ajouter"><button type="button" data-qty="-1" aria-label="Diminuer la quantité">−</button><output aria-live="polite">${shown}</output><button type="button" data-qty="1" aria-label="Augmenter la quantité">+</button></div></div>` : ""}
            <div class="flex flex-col gap-3 sm:flex-row" id="pa">${actions(p2, { qty: shown, wide: true })}</div>
            ${inCart > 0 ? html`<p class="hint mt-3">${inCart} dans votre panier · <a class="link" href="panier.html">Voir le panier</a></p>` : ""}
            <p class="hint mt-4">Pas de paiement en ligne : la disponibilité, le prix actuel et les modalités sont confirmés avec PIXEL PLAY après l'envoi de votre commande (WhatsApp ou e-mail).</p>
          </div>
          <dl class="mt-8 divide-y divide-line border-y border-line text-[0.9375rem]">
            ${specRows(p2).map(([k, v]) => html`<div class="flex justify-between gap-6 py-3"><dt class="text-mute">${k}</dt><dd class="text-right font-semibold">${v}</dd></div>`)}
          </dl>
        </div>
      </div>`);
      const b = $("#back");
      if (b && history.length > 1 && document.referrer && new URL(document.referrer, location.href).host === location.host) b.onclick = (e) => {
        e.preventDefault();
        history.back();
      };
    }
    root.addEventListener("click", (e) => {
      var _a;
      const q = e.target.closest("[data-qty]");
      if (!q) return;
      const p2 = state.products.find((x) => x.id === id), left = maxQty(p2) - cart.qtyOf(id);
      qty = Math.max(1, Math.min(left, qty + Number(q.dataset.qty)));
      render();
      (_a = $('[data-qty="' + q.dataset.qty + '"]')) == null ? void 0 : _a.focus();
    });
    cart.on(render);
    onCatalog(render);
    render();
  }

  // src/js/pages/sell.js
  function initSell() {
    const root = $("#app");
    if (!root) return;
    let files = [], keys = 0;
    const field = (n, label2, { req, type = "text", extra = "", hint = "" } = {}) => html`
    <div><label class="label" for="${n}">${label2}${req ? html` <span class="text-bad" aria-hidden="true">*</span><span class="sr"> (obligatoire)</span>` : html` <span class="font-normal text-mute">(facultatif)</span>`}</label>
      <input class="field" id="${n}" name="${n}" type="${type}" aria-describedby="e_${n}" ${raw(extra)}>
      ${hint ? html`<p class="hint mt-1">${hint}</p>` : ""}<p class="err" id="e_${n}" role="alert"></p></div>`;
    mount(root, html`
    <form id="sell" novalidate class="grid gap-6" autocomplete="on">
      <input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="sr" value="">
      <p class="hint">Les champs marqués <span class="text-bad" aria-hidden="true">*</span> sont obligatoires.</p>
      <fieldset class="grid gap-4 border border-line p-5 sm:p-6"><legend class="px-2 font-display text-2xl font-extrabold italic uppercase">Votre appareil</legend>
        ${field("product", "Nom du produit ou de l'appareil", { req: true, extra: 'maxlength="80" placeholder="Ex. HP 15, Samsung A54, PS4 Slim" autocomplete="off"' })}
        <div><label class="label" for="condition">État de l'appareil <span class="text-bad" aria-hidden="true">*</span><span class="sr"> (obligatoire)</span></label>
          <select class="field" id="condition" name="condition" aria-describedby="e_condition"><option value="">Choisir…</option>${SELL_CONDITIONS.map((o) => html`<option>${o}</option>`)}</select>
          <p class="err" id="e_condition" role="alert"></p></div>
        <div><label class="label" for="description">Description courte <span class="font-normal text-mute">(facultatif)</span></label>
          <textarea class="field" id="description" name="description" rows="3" maxlength="400" placeholder="Caractéristiques, accessoires fournis, défauts éventuels…"></textarea></div>
        ${field("price", "Prix souhait\xE9 en FCFA", { extra: 'inputmode="numeric" placeholder="Si vous avez une id\xE9e de prix"' })}
      </fieldset>
      <fieldset class="border border-line p-5 sm:p-6"><legend class="px-2 font-display text-2xl font-extrabold italic uppercase">Photos <span class="text-base font-normal normal-case not-italic text-mute">(facultatif)</span></legend>
        <p class="hint mb-3">JPEG, PNG ou WebP · ${CONFIG.maxPhotos} photos maximum · ${CONFIG.maxPhotoMB} Mo chacune. <strong class="text-ink">Le site ne peut pas envoyer vos photos :</strong> vous les joindrez vous-même dans la conversation WhatsApp ou dans votre e-mail.</p>
        <input id="photos" class="field !p-2 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-violet file:px-4 file:py-2 file:font-bold file:text-smoke" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-describedby="e_photos">
        <p class="err" id="e_photos" role="alert"></p>
        <ul id="prev" class="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5"></ul>
      </fieldset>
      <fieldset class="grid gap-4 border border-line p-5 sm:p-6"><legend class="px-2 font-display text-2xl font-extrabold italic uppercase">Vos coordonnées</legend>
        ${field("name", "Votre nom", { req: true, extra: 'autocomplete="name"' })}
        <div class="grid gap-4 sm:grid-cols-2">
          ${field("phone", "T\xE9l\xE9phone", { req: true, type: "tel", extra: 'autocomplete="tel" inputmode="tel" placeholder="6XX XX XX XX"' })}
          ${field("email", "E-mail", { type: "email", extra: 'autocomplete="email" inputmode="email"' })}
        </div>
        <p class="hint">Ne communiquez jamais de mot de passe ni de code de vérification. Ces informations servent uniquement à vous répondre.</p>
      </fieldset>
      <div>
        <p class="mb-3 font-semibold">Choisissez comment envoyer votre proposition :</p>
        <div class="grid gap-3 sm:grid-cols-2">
          <button type="button" class="btn btn-wa" data-send="whatsapp">${icon("wa")}Envoyer ma proposition par WhatsApp</button>
          <button type="button" class="btn" data-send="email">${icon("mail")}Envoyer ma proposition par e-mail</button>
        </div>
        <p class="hint mt-3">Rien n'est envoyé tant que vous n'avez pas appuyé sur « Envoyer » dans WhatsApp ou dans votre messagerie. Il s'agit d'une demande d'estimation : PIXEL PLAY étudie votre proposition, rien n'est acheté automatiquement.</p>
      </div>
      <div id="done" tabindex="-1" hidden class="border-2 border-violet p-5 outline-none sm:p-6"></div>
    </form>`);
    const form = $("#sell");
    const val2 = (k) => {
      var _a;
      return (((_a = form.elements[k]) == null ? void 0 : _a.value) || "").trim();
    };
    const collect = () => ({
      product: val2("product"),
      condition: val2("condition"),
      description: val2("description"),
      price: val2("price").replace(/[\s.]/g, ""),
      name: val2("name"),
      phone: val2("phone"),
      email: val2("email"),
      photoCount: files.length
    });
    const showErrors = (er) => {
      $$(".err", form).forEach((p2) => {
        if (p2.id !== "e_photos") p2.textContent = "";
      });
      $$("[aria-invalid]", form).forEach((i) => i.removeAttribute("aria-invalid"));
      for (const [k, m] of Object.entries(er)) {
        const p2 = $(`#e_${k}`), i = $(`#${k}`);
        if (p2) p2.textContent = m;
        if (i) i.setAttribute("aria-invalid", "true");
      }
    };
    const renderPhotos = () => mount($("#prev"), files.map((f) => html`<li class="relative aspect-square overflow-hidden bg-mist"><img class="h-full w-full object-cover" src="${f.preview}" alt="Aperçu de la photo ${f.n}"><button type="button" class="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink shadow-soft hover:bg-violet" data-rm="${f.key}" aria-label="Retirer la photo ${f.n}">${icon("close", "h-4 w-4")}</button></li>`));
    function send(channel) {
      var _a;
      const d = collect(), er = validateSell(d);
      showErrors(er);
      const first = Object.keys(er)[0];
      if (first) {
        (_a = $(`#${first}`)) == null ? void 0 : _a.focus();
        $("#done").hidden = true;
        return;
      }
      if (val2("website")) return;
      const msg = sellMessage(d, channel), url = channel === "email" ? sellMailto(d) : waUrl(msg), n = d.photoCount;
      if (channel === "email") location.href = url;
      else {
        const a = Object.assign(document.createElement("a"), { href: url, target: "_blank", rel: "noopener noreferrer" });
        document.body.append(a);
        a.click();
        a.remove();
      }
      const el = $("#done");
      el.hidden = false;
      mount(el, html`
      <h2 class="!text-3xl">${channel === "email" ? "Votre e-mail est pr\xEAt" : "Votre message WhatsApp est pr\xEAt"}</h2>
      <p class="prose-p mt-3">${channel === "email" ? `Votre messagerie s'ouvre avec le message pr\xE9rempli, adress\xE9 \xE0 ${CONFIG.email}. Relisez-le, puis envoyez-le.` : "WhatsApp s'ouvre avec le message pr\xE9rempli, adress\xE9 \xE0 PIXEL PLAY. Relisez-le, puis appuyez sur \xAB Envoyer \xBB."}
        ${n ? html` <strong>Pensez à joindre vos ${n} photo${n > 1 ? "s" : ""}</strong> ${channel === "email" ? "en pi\xE8ces jointes" : "dans la conversation"} : le site ne peut pas le faire pour vous.` : ""}</p>
      <p class="prose-p mt-2 text-mute">Votre proposition n'est transmise qu'une fois le message envoyé. Rien n'est enregistré sur ce site.</p>
      <details class="faq mt-3"><summary>Voir le message</summary><pre class="mb-4 overflow-x-auto whitespace-pre-wrap break-words bg-mist p-4 font-sans text-sm" id="msg">${msg}</pre></details>
      <div class="mt-3 flex flex-wrap gap-3">
        ${channel === "email" ? html`<a class="btn btn-sm" href="${url}">${icon("mail")}Ouvrir mon e-mail</a>` : html`<a class="btn btn-wa btn-sm" href="${url}" target="_blank" rel="noopener noreferrer">${icon("wa")}Ouvrir WhatsApp</a>`}
        <button type="button" class="btn btn-ghost btn-sm" data-copy>Copier le message</button>
      </div>`);
      el.dataset.msg = msg;
      el.focus();
    }
    form.addEventListener("submit", (e) => e.preventDefault());
    form.addEventListener("input", (e) => {
      var _a;
      const k = e.target.name;
      if (k && ((_a = $(`#e_${k}`)) == null ? void 0 : _a.textContent)) {
        $(`#e_${k}`).textContent = "";
        e.target.removeAttribute("aria-invalid");
      }
    });
    form.addEventListener("change", (e) => {
      if (e.target.id !== "photos") return;
      const { ok, errors } = validatePhotos([...e.target.files], files.length);
      files = [...files, ...ok.map((file) => ({ key: ++keys, n: 0, file, preview: URL.createObjectURL(file) }))].map((f, i) => ({ ...f, n: i + 1 }));
      $("#e_photos").textContent = errors.join(" ");
      e.target.value = "";
      renderPhotos();
      $("#done").hidden = true;
    });
    form.addEventListener("click", async (e) => {
      const s = e.target.closest("[data-send]");
      if (s) {
        send(s.dataset.send);
        return;
      }
      const rm = e.target.closest("[data-rm]");
      if (rm) {
        const k = Number(rm.dataset.rm), it = files.find((f) => f.key === k);
        if (it) URL.revokeObjectURL(it.preview);
        files = files.filter((f) => f.key !== k).map((f, i) => ({ ...f, n: i + 1 }));
        renderPhotos();
        $("#done").hidden = true;
        $("#photos").focus();
        return;
      }
      const c = e.target.closest("[data-copy]");
      if (c) {
        try {
          await navigator.clipboard.writeText($("#done").dataset.msg);
          c.textContent = "Message copi\xE9 \u2713";
        } catch {
          c.textContent = "Copie impossible : s\xE9lectionnez le texte";
        }
      }
    });
    window.addEventListener("pagehide", () => files.forEach((f) => URL.revokeObjectURL(f.preview)));
  }

  // src/js/app.js
  var PAGES = { home: () => {
    initHome();
    initCatalog();
  }, catalog: initCatalog, product: initProduct, cart: initCart, sell: initSell };
  function onAdd(e) {
    var _a;
    const b = e.target.closest('[data-action="add"]');
    if (!b) return;
    const p2 = state.products.find((x) => x.id === b.dataset.id);
    if (!p2) return;
    const qty = Number((_a = document.querySelector(".qty output")) == null ? void 0 : _a.textContent) || 1;
    const n = cart.add(p2, document.body.dataset.page === "product" ? qty : 1);
    if (!n) {
      toast("Quantit\xE9 maximale atteinte pour ce produit.");
      return;
    }
    toast(`${p2.name} ajout\xE9 au panier`);
    const labels = [...b.querySelectorAll("[data-label]")], old = labels.map((l) => l.textContent);
    labels.forEach((l) => {
      l.textContent = "Ajout\xE9 \u2713";
    });
    setTimeout(() => labels.forEach((l, i) => {
      l.textContent = old[i];
    }), 1500);
  }
  function start() {
    const ready = loadAll();
    initTheme();
    initLayout(ready);
    startSync();
    document.addEventListener("click", onAdd);
    const init = PAGES[document.body.dataset.page];
    if (init) init();
    ready.then(bindConfig);
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
})();
