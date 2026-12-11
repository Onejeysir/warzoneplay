(() => {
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
  var isPersistent = () => !storage().__memory;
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
  async function putBlob(id, blob) {
    const db = await open();
    if (!db) memBlobs.set(id, blob);
    else await run(db, "readwrite", (s) => s.put(blob, id));
  }
  async function getBlob(id) {
    const db = await open();
    return db ? await run(db, "readonly", (s) => s.get(id)) || null : memBlobs.get(id) || null;
  }
  function revoke(id) {
    const u = urls.get(id);
    if (u) {
      URL.revokeObjectURL(u);
      urls.delete(id);
    }
  }
  async function delBlob(id) {
    revoke(id);
    const db = await open();
    if (!db) memBlobs.delete(id);
    else await run(db, "readwrite", (s) => s.delete(id));
  }
  async function clearBlobs() {
    [...urls.keys()].forEach(revoke);
    const db = await open();
    if (!db) memBlobs.clear();
    else await run(db, "readwrite", (s) => s.clear());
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

  // src/js/lib/sim/auth.js
  var DEMO_ADMIN = Object.freeze({ email: "admin@pixelplay.cm", password: "PixelPlay2026!" });
  var TTL = 8 * 36e5;
  function signIn(email, password) {
    if (String(email != null ? email : "").trim().toLowerCase() !== DEMO_ADMIN.email || String(password != null ? password : "") !== DEMO_ADMIN.password) return { ok: false, error: "Identifiant ou mot de passe incorrect." };
    const session = { email: DEMO_ADMIN.email, full_name: "Administrateur (d\xE9mo)", role: "admin", exp: Date.now() + TTL };
    try {
      storage().setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      return { ok: false, error: "Stockage du navigateur indisponible : connexion impossible." };
    }
    return { ok: true, session };
  }
  function getSession() {
    try {
      const s = JSON.parse(storage().getItem(SESSION_KEY));
      if (s && s.email === DEMO_ADMIN.email && s.exp > Date.now()) return s;
    } catch {
    }
    return null;
  }
  var signOut = () => {
    try {
      storage().removeItem(SESSION_KEY);
    } catch {
    }
  };

  // src/js/lib/constants.js
  var LIMITS = { maxPhotos: 5, maxMB: 5 };
  var ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];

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
  var CAT_LABEL = { ordinateur: "Ordinateur", telephone: "T\xE9l\xE9phone", console: "Console" };
  for (const p2 of PRODUCTS) {
    p2.reference = p2.id;
    p2.status = !p2.stock ? "out" : typeof p2.stock === "number" && p2.stock <= 3 ? "low" : "available";
  }

  // src/js/lib/admin.js
  var REQUEST_STATUS = { new: "En attente", accepted: "Accept\xE9e", rejected: "Refus\xE9e" };
  var MOVEMENT_REASONS = ["R\xE9ception de stock", "Vente confirm\xE9e (WhatsApp)", "Correction d'inventaire", "Retour client", "Casse / perte", "Autre"];
  var SPEC_FIELDS = {
    console: [["generation", "G\xE9n\xE9ration", ["PS4", "PS5"]], ["model", "Mod\xE8le (ex. Slim, Pro)"], ["version", "Version"], ["capacity", "Capacit\xE9"], ["drive", "Type de lecteur", ["Avec lecteur", "Digital (sans lecteur)"]], ["accessories", "Accessoires inclus"]],
    "jeu-physique": [["platform", "Plateforme", ["PS4", "PS5"]], ["disc_type", "Type de disque", ["Blu-ray", "CD"]], ["edition", "\xC9dition"]],
    "jeu-numerique": [["platform", "Plateforme", ["PS4", "PS5", "Autre"]], ["offer_type", "Type d'offre", ["Jeu num\xE9rique", "Compte de jeu", "Autre"]], ["access_conditions", "Conditions d'acc\xE8s", "textarea"]],
    appareil: [["platform", "Type d'appareil", ["Ordinateur", "T\xE9l\xE9phone", "Console"]], ["brand", "Marque"], ["model", "Mod\xE8le"], ["ram", "M\xE9moire RAM (ex. 8 Go)"], ["storage", "Stockage (ex. 256 Go SSD)"]]
  };
  var slugify = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  var newSlug = (name) => `${slugify(name) || "produit"}-${Math.random().toString(36).slice(2, 6)}`;
  function toWaNumber(phone) {
    const d = String(phone || "").replace(/\D/g, "").replace(/^00/, "");
    if (/^6\d{8}$/.test(d)) return `237${d}`;
    return d.length >= 8 && d.length <= 15 ? d : null;
  }
  var int = (v) => /^\d+$/.test(String(v != null ? v : "").trim());
  function validateProduct(f) {
    var _a;
    const e = {};
    if (!((_a = f.name) == null ? void 0 : _a.trim())) e.name = "Nom obligatoire.";
    if (!/^[A-Za-z0-9._-]{2,40}$/.test(f.reference || "")) e.reference = "R\xE9f\xE9rence : 2 \xE0 40 caract\xE8res (lettres, chiffres, . _ -).";
    if (!f.category_id) e.category_id = "Choisissez une cat\xE9gorie.";
    if (!int(f.price)) e.price = "Prix en FCFA (nombre entier).";
    if (f.promotional_price !== "" && f.promotional_price != null) {
      if (!int(f.promotional_price)) e.promotional_price = "Prix promotionnel invalide.";
      else if (int(f.price) && +f.promotional_price >= +f.price) e.promotional_price = "Le prix promotionnel doit \xEAtre inf\xE9rieur au prix.";
    }
    if (!int(f.stock_quantity)) e.stock_quantity = "Quantit\xE9 enti\xE8re (0 ou plus).";
    if (!int(f.stock_alert_threshold)) e.stock_alert_threshold = "Seuil d'alerte entier (0 ou plus).";
    if (!["new", "used"].includes(f.condition)) e.condition = "\xC9tat invalide.";
    return e;
  }
  function checkImages(files) {
    const errors = [];
    for (const f of files) {
      if (!ALLOWED_MIME.includes(f.type)) errors.push(`\xAB ${f.name} \xBB : format non autoris\xE9 (JPEG, PNG ou WebP).`);
      else if (f.size > LIMITS.maxMB * 1048576) errors.push(`\xAB ${f.name} \xBB d\xE9passe ${LIMITS.maxMB} Mo.`);
    }
    return { ok: errors.length === 0, errors };
  }
  function friendly(e) {
    const m = String((e == null ? void 0 : e.message) || e || "");
    if (/quota|storage|stockage/i.test(m) && !/Espace de stockage|Impossible d'enregistrer/.test(m)) return "Espace de stockage du navigateur plein ou indisponible.";
    return m || "Une erreur est survenue.";
  }
  var fmtDate = (d) => d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "\u2014";

  // src/js/lib/sim/db.js
  var VERSION = 2;
  var DEFAULTS = Object.freeze({ business_name: CONFIG.brand, whatsapp: CONFIG.whatsapp, phone: CONFIG.phoneDisplay, email: CONFIG.email, address: CONFIG.address, city: CONFIG.city, map_query: CONFIG.mapQuery, latitude: null, longitude: null, stock_alert_default: 3, contact_info: null });
  var CORE_SLUGS = ["consoles", "jeux-physiques", "jeux-numeriques", "appareils"];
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
  var isInt = (v) => Number.isInteger(v) && v >= 0;
  function seed() {
    const t0 = Date.now(), at = (h) => new Date(t0 - h * 36e5).toISOString();
    const categories2 = CATS.map(([slug, name, description]) => ({ id: `cat-${slug}`, name, slug, parent_id: null, description }));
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
    return { v: VERSION, categories: categories2, products, movements, requests, settings: { ...DEFAULTS } };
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
  function mutate(fn) {
    const d = read(), r = fn(d);
    write(d);
    return r;
  }
  var find = (d, id) => d.products.find((p2) => p2.id === id) || fail("Produit introuvable.");
  var sorted = (imgs) => [...imgs].sort((a, b) => b.is_primary - a.is_primary || a.display_order - b.display_order);
  var withUrls = async (rows) => {
    await loadUrls(rows.flatMap((p2) => p2.product_images.map((i) => i.id)));
    return rows.map((p2) => ({ ...p2, product_images: sorted(p2.product_images).map((i) => ({ ...i, url: urlOf(i.id) })) }));
  };
  var readSettings = () => ({ ...read().settings });
  async function listCategories() {
    const d = read();
    return [...d.categories].sort((a, b) => a.name.localeCompare(b.name, "fr")).map((c) => ({ ...c, core: CORE_SLUGS.includes(c.slug), products: d.products.filter((p2) => p2.category_id === c.id).length }));
  }
  async function createCategory({ name, parent_id = null, description = "" }) {
    return mutate((d) => {
      const n = String(name || "").trim(), slug = slugify(n);
      if (!slug) fail("Nom de cat\xE9gorie invalide.");
      if (d.categories.some((c2) => c2.slug === slug || c2.name.toLowerCase() === n.toLowerCase())) fail("Une cat\xE9gorie portant ce nom existe d\xE9j\xE0.");
      if (parent_id && !d.categories.some((c2) => c2.id === parent_id)) fail("Cat\xE9gorie parente introuvable.");
      const c = { id: uid("cat-"), name: n, slug, parent_id: parent_id || null, description: String(description || "").trim() || null };
      d.categories.push(c);
      return c;
    });
  }
  async function updateCategory(id, { name, description }) {
    return mutate((d) => {
      const c = d.categories.find((x) => x.id === id) || fail("Cat\xE9gorie introuvable."), n = String(name != null ? name : c.name).trim();
      if (!n) fail("Nom de cat\xE9gorie invalide.");
      if (d.categories.some((x) => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) fail("Une cat\xE9gorie portant ce nom existe d\xE9j\xE0.");
      c.name = n;
      if (description !== void 0) c.description = String(description).trim() || null;
      return c;
    });
  }
  async function deleteCategory(id) {
    return mutate((d) => {
      const c = d.categories.find((x) => x.id === id) || fail("Cat\xE9gorie introuvable.");
      if (CORE_SLUGS.includes(c.slug)) fail("Cat\xE9gorie de base : elle pilote l'affichage du site et ne peut pas \xEAtre supprim\xE9e.");
      const n = d.products.filter((p2) => p2.category_id === id).length;
      if (n) fail(`Suppression impossible : ${n} produit(s) sont rattach\xE9s \xE0 \xAB ${c.name} \xBB. D\xE9placez-les ou supprimez-les d'abord.`);
      if (d.categories.some((x) => x.parent_id === id)) fail(`Suppression impossible : \xAB ${c.name} \xBB contient des sous-cat\xE9gories.`);
      d.categories = d.categories.filter((x) => x.id !== id);
    });
  }
  function check(d, r, selfId) {
    var _a, _b, _c, _d;
    const name = String((_a = r.name) != null ? _a : "").trim(), reference = String((_b = r.reference) != null ? _b : "").trim();
    if (!name) fail("Nom obligatoire.");
    if (!/^[A-Za-z0-9._-]{2,40}$/.test(reference)) fail("R\xE9f\xE9rence : 2 \xE0 40 caract\xE8res (lettres, chiffres, . _ -).");
    if (d.products.some((p2) => p2.id !== selfId && p2.reference.toLowerCase() === reference.toLowerCase())) fail("Cette r\xE9f\xE9rence existe d\xE9j\xE0.");
    if (!d.categories.some((c) => c.id === r.category_id)) fail("Cat\xE9gorie introuvable.");
    const price = Number(r.price), promo = r.promotional_price == null || r.promotional_price === "" ? null : Number(r.promotional_price);
    if (!isInt(price)) fail("Prix en FCFA : nombre entier.");
    if (promo != null && (!isInt(promo) || promo >= price)) fail("Le prix promotionnel doit \xEAtre inf\xE9rieur au prix.");
    const thr = Number((_c = r.stock_alert_threshold) != null ? _c : d.settings.stock_alert_default);
    if (!isInt(thr)) fail("Seuil d'alerte : nombre entier (0 ou plus).");
    if (!["new", "used"].includes(r.condition)) fail("\xC9tat invalide.");
    return { name, reference, description: String((_d = r.description) != null ? _d : "").trim(), category_id: r.category_id, price, promotional_price: promo, stock_alert_threshold: thr, condition: r.condition, availability_enabled: r.availability_enabled !== false, featured: !!r.featured, specifications: r.specifications || {} };
  }
  async function listProducts() {
    const d = read();
    return withUrls([...d.products].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  }
  async function getProduct(id) {
    const d = read();
    return (await withUrls([find(d, id)]))[0];
  }
  async function createProduct(row) {
    return mutate((d) => {
      var _a;
      const p2 = check(d, row, null), qty = Number((_a = row.stock_quantity) != null ? _a : 0);
      if (!isInt(qty)) fail("Quantit\xE9 en stock : nombre entier (0 ou plus).");
      const t = now(), rec = { id: uid("p-"), slug: newSlug(p2.name), product_images: [], demo: false, created_at: t, updated_at: t, ...p2, stock_quantity: qty };
      d.products.unshift(rec);
      if (qty > 0) d.movements.unshift(mv(rec, 0, qty, "Stock initial"));
      return rec;
    });
  }
  async function updateProduct(id, patch) {
    return mutate((d) => {
      const cur = find(d, id);
      Object.assign(cur, check(d, { ...cur, ...patch }, id), { updated_at: now() });
      return cur;
    });
  }
  async function adjustStock(id, newQty, reason) {
    return mutate((d) => {
      const p2 = find(d, id), n = Number(newQty);
      if (!isInt(n)) fail("Quantit\xE9 : nombre entier (0 ou plus).");
      if (n === p2.stock_quantity) return p2;
      d.movements.unshift(mv(p2, p2.stock_quantity, n, String(reason || "").trim() || "Ajustement"));
      d.movements.length = Math.min(d.movements.length, 500);
      p2.stock_quantity = n;
      p2.updated_at = now();
      return p2;
    });
  }
  async function removeProduct(id) {
    let ids = [];
    mutate((d) => {
      const p2 = find(d, id);
      ids = p2.product_images.map((i) => i.id);
      d.products = d.products.filter((x) => x.id !== id);
    });
    await Promise.all(ids.map((i) => delBlob(i).catch(() => {
    })));
  }
  function checkBlobs(blobs, max) {
    if (blobs.length > max) fail(`${max} photo(s) maximum.`);
    for (const b of blobs) {
      if (!ALLOWED_MIME.includes(b.type)) fail("Format non autoris\xE9 (JPEG, PNG ou WebP).");
      if (b.size > LIMITS.maxMB * 1048576) fail(`Image trop lourde (${LIMITS.maxMB} Mo maximum).`);
    }
  }
  async function addProductImages(id, blobs) {
    if (!blobs.length) return [];
    checkBlobs(blobs, 12);
    find(read(), id);
    const ids = [];
    try {
      for (const b of blobs) {
        const i = uid("img-");
        await putBlob(i, b);
        ids.push(i);
      }
    } catch {
      await Promise.all(ids.map((i) => delBlob(i).catch(() => {
      })));
      fail("Impossible d'enregistrer l'image dans ce navigateur (stockage indisponible ou plein).");
    }
    try {
      mutate((d) => {
        const p2 = find(d, id);
        let order = Math.max(-1, ...p2.product_images.map((i) => i.display_order)) + 1, primary = p2.product_images.some((i) => i.is_primary);
        for (const i of ids) {
          p2.product_images.push({ id: i, storage_path: i, is_primary: !primary, display_order: order++ });
          primary = true;
        }
        p2.updated_at = now();
      });
    } catch (e) {
      await Promise.all(ids.map((i) => delBlob(i).catch(() => {
      })));
      throw e;
    }
    return ids;
  }
  async function setPrimaryImage(id, imageId) {
    mutate((d) => {
      const p2 = find(d, id);
      if (!p2.product_images.some((i) => i.id === imageId)) fail("Image introuvable.");
      p2.product_images.forEach((i) => {
        i.is_primary = i.id === imageId;
      });
      p2.updated_at = now();
    });
  }
  async function removeProductImage(id, imageId) {
    mutate((d) => {
      const p2 = find(d, id), was = p2.product_images.find((i) => i.id === imageId) || fail("Image introuvable.");
      p2.product_images = p2.product_images.filter((i) => i.id !== imageId);
      if (was.is_primary && p2.product_images[0]) p2.product_images[0].is_primary = true;
      p2.updated_at = now();
    });
    await delBlob(imageId).catch(() => {
    });
  }
  async function listMovements(productId) {
    const d = read();
    return d.movements.filter((m) => !productId || m.product_id === productId).slice(0, 100);
  }
  async function listRequests() {
    return [...read().requests];
  }
  async function getRequest(id) {
    const r = read().requests.find((x) => x.id === id) || fail("Demande introuvable.");
    await loadUrls(r.photos.map((p2) => p2.id));
    return { ...r, photos: r.photos.map((p2) => ({ ...p2, url: urlOf(p2.id) })) };
  }
  async function updateRequest(id, patch) {
    return mutate((d) => {
      const r = d.requests.find((x) => x.id === id) || fail("Demande introuvable.");
      if (patch.status !== void 0) {
        if (!REQUEST_STATUS[patch.status]) fail("Statut invalide.");
        r.status = patch.status;
      }
      if (patch.internal_notes !== void 0) r.internal_notes = String(patch.internal_notes).slice(0, 2e3);
      return r;
    });
  }
  async function deleteRequest(id) {
    let ids = [];
    mutate((d) => {
      const r = d.requests.find((x) => x.id === id) || fail("Demande introuvable.");
      ids = r.photos.map((p2) => p2.id);
      d.requests = d.requests.filter((x) => x.id !== id);
    });
    await Promise.all(ids.map((i) => delBlob(i).catch(() => {
    })));
  }
  async function getSettings() {
    return readSettings();
  }
  async function saveSettings(s) {
    return mutate((d) => {
      var _a;
      const n = { ...d.settings, ...s };
      for (const k of ["business_name", "phone", "address", "city", "map_query"]) if (!String((_a = n[k]) != null ? _a : "").trim()) fail("Nom, t\xE9l\xE9phone, adresse, ville et recherche cartographique sont obligatoires.");
      if (n.email && !/^\S+@\S+\.\S+$/.test(String(n.email))) fail("Adresse e-mail invalide.");
      if (!/^\d{8,15}$/.test(String(n.whatsapp))) fail("Num\xE9ro WhatsApp : 8 \xE0 15 chiffres, sans espace ni \xAB + \xBB.");
      n.stock_alert_default = Number(n.stock_alert_default);
      if (!isInt(n.stock_alert_default)) fail("Seuil d'alerte : nombre entier (0 ou plus).");
      d.settings = n;
      return n;
    });
  }
  async function counts() {
    const d = read();
    return { products: d.products.length, categories: d.categories.length, requests: d.requests.length };
  }
  async function resetDemoData() {
    await clearBlobs();
    write(seed());
  }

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
  var $ = (sel2, root2 = document) => root2.querySelector(sel2);
  var $$ = (sel2, root2 = document) => [...root2.querySelectorAll(sel2)];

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
    const root2 = document.documentElement;
    if (!reduced()) {
      root2.classList.add("theme-anim");
      setTimeout(() => root2.classList.remove("theme-anim"), 350);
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

  // src/js/lib/whatsapp.js
  var formatPrice = (n) => new Intl.NumberFormat("fr-FR").format(n).replace(/[\u202f\u00a0]/g, " ") + " FCFA";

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
    const label = `<text x="160" y="222" text-anchor="middle" font-size="22" fill="${DEEP}" class="afont">${esc(p2.platform || "PS")}</text>`;
    if (ps5) {
      return `<ellipse cx="160" cy="200" rx="86" ry="8" fill="${SOFT}"/>
      <path d="M104 62c0-18 12-32 30-32h-8c-16 0-24 10-24 26v132h14z" fill="${DEEP}"/><path d="M216 62c0-18-12-32-30-32h8c16 0 24 10 24 26v132h-14z" fill="${DEEP}"/>
      <rect x="120" y="28" width="80" height="164" rx="14" fill="#fff" stroke="${LINE}" stroke-width="2"/>
      ${digital ? `<rect x="132" y="44" width="56" height="3" rx="1.5" fill="${LINE}"/>` : `<rect x="132" y="56" width="56" height="4" rx="2" fill="${INK}"/><rect x="132" y="64" width="56" height="2" rx="1" fill="${MID}"/>`}
      <circle cx="146" cy="170" r="4" fill="${V}"/><circle cx="160" cy="170" r="4" fill="${MID}"/>
      <rect x="96" y="190" width="128" height="10" rx="5" fill="${INK}"/>${label}`;
    }
    return `<ellipse cx="160" cy="190" rx="100" ry="9" fill="${SOFT}"/>
    <path d="M62 140 224 108l36 20v22L98 182 62 160z" fill="${INK}"/><path d="M62 140 224 108l36 20-162 32z" fill="${DEEP}"/>
    <path d="M98 160l162-32v22L98 182z" fill="${DARK2}"/><path d="M114 168l120-24" stroke="${V}" stroke-width="5" stroke-linecap="round"/>
    <rect x="130" y="130" width="46" height="4" rx="2" fill="${V}" transform="rotate(-11 130 130)"/>${label}`;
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

  // src/js/admin/fake.js
  var FAKE_LABEL = "Donn\xE9es fictives (d\xE9monstration)";
  var FAKE_NOTE = "Ces chiffres sont invent\xE9s pour montrer l'aspect du tableau de bord. Ils ne viennent pas de vos ventes r\xE9elles.";
  var DEMO_KEY = "pixelplay-admin-demo";
  var demoOn = () => {
    try {
      return localStorage.getItem(DEMO_KEY) !== "off";
    } catch {
      return true;
    }
  };
  var setDemo = (on) => {
    try {
      localStorage.setItem(DEMO_KEY, on ? "on" : "off");
    } catch {
    }
  };
  var rng = (seed2) => () => {
    seed2 = seed2 + 1831565813 | 0;
    let t = Math.imul(seed2 ^ seed2 >>> 15, 1 | seed2);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  var DAY = 864e5;
  var round500 = (n) => Math.round(n / 500) * 500;
  var pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
  var ORDER_STATUS = { new: "Nouvelle", confirmed: "Confirm\xE9e", delivered: "Livr\xE9e", cancelled: "Annul\xE9e" };
  var ORDER_PILL = { new: "pill-new", confirmed: "pill-low", delivered: "pill-ok", cancelled: "pill-ko" };
  var CHANNELS = { whatsapp: "WhatsApp", email: "E-mail" };
  var USER_ROLES = { admin: "Administrateur", manager: "Gestionnaire", customer: "Client" };
  var FIRST = ["A\xEFcha", "Brice", "Carine", "Davy", "Estelle", "Franck", "Gr\xE2ce", "Herv\xE9", "In\xE8s", "Jo\xEBl", "Karelle", "Landry", "Mireille", "No\xEBl", "Oc\xE9ane", "Patrick", "Rosine", "Steve", "Th\xE9r\xE8se", "Ulrich", "Vanessa", "Wilfried", "Yvan", "Zo\xE9"];
  var CITIES = ["Douala", "Douala", "Douala", "Yaound\xE9", "Bafoussam", "Kribi", "Limb\xE9", "Buea"];
  var LINES = [["Console PS5", "Consoles", 35e4, 45e4], ["Console PS4", "Consoles", 14e4, 22e4], ["Jeu PS5", "Jeux", 25e3, 45e3], ["Jeu PS4", "Jeux", 12e3, 3e4], ["Ordinateur portable", "Appareils", 18e4, 45e4], ["T\xE9l\xE9phone", "Appareils", 6e4, 3e5], ["Manette", "Consoles", 25e3, 45e3]];
  var cache = null;
  function build() {
    const now2 = Date.now(), r = rng(20260601);
    const daily = Array.from({ length: 60 }, (_, k) => {
      const date = new Date(now2 - (59 - k) * DAY), weekend = [0, 6].includes(date.getDay());
      const orders3 = Math.max(2, Math.round(5 + r() * 7 + (weekend ? 3 : 0) + k / 20));
      return { date, orders: orders3, revenue: round500(orders3 * (55e3 + r() * 9e4)) };
    });
    const first = new Date(now2);
    first.setDate(1);
    const monthly = Array.from({ length: 12 }, (_, k) => {
      const d = new Date(first.getFullYear(), first.getMonth() - (11 - k), 1);
      return { date: d, orders: Math.round(150 + k * 14 + r() * 60), revenue: round500(22e5 + k * 19e4 + r() * 8e5) };
    });
    const orders2 = Array.from({ length: 60 }, (_, k) => {
      const age = Math.floor(k * 0.95 + r() * 2), created = new Date(now2 - age * DAY - Math.floor(r() * DAY * 0.6));
      const lines2 = Array.from({ length: 1 + Math.floor(r() * 3) }, () => {
        const [label, cat, lo, hi] = pick(r, LINES);
        return { label, cat, qty: 1 + (r() > 0.85 ? 1 : 0), price: round500(lo + r() * (hi - lo)) };
      });
      const status = age < 2 ? pick(r, ["new", "new", "confirmed"]) : age < 8 ? pick(r, ["confirmed", "delivered", "delivered", "new"]) : r() < 0.14 ? "cancelled" : "delivered";
      return {
        id: `DEMO-${String(60 - k).padStart(4, "0")}`,
        created,
        status,
        channel: r() < 0.72 ? "whatsapp" : "email",
        customer: `${pick(r, FIRST)} ${String.fromCharCode(65 + Math.floor(r() * 26))}.`,
        city: pick(r, CITIES),
        lines: lines2,
        items: lines2.reduce((n, l) => n + l.qty, 0),
        total: lines2.reduce((n, l) => n + l.price * l.qty, 0)
      };
    });
    const users2 = Array.from({ length: 40 }, (_, k) => {
      const first2 = pick(r, FIRST), initial = String.fromCharCode(65 + Math.floor(r() * 26)), role = k === 0 ? "admin" : k < 3 ? "manager" : "customer";
      return {
        id: `U-${String(k + 1).padStart(3, "0")}`,
        name: `${first2} ${initial}.`,
        role,
        active: r() > 0.16,
        city: pick(r, CITIES),
        email: `${first2.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()}.${initial.toLowerCase()}${k + 1}@example.com`,
        joined: new Date(now2 - Math.floor(3 + r() * 520) * DAY),
        lastSeen: new Date(now2 - Math.floor(r() * 40) * DAY),
        orders: role === "customer" ? Math.floor(r() * 9) : 0
      };
    });
    return { daily, monthly, orders: orders2, users: users2 };
  }
  var data = () => cache || (cache = build());
  var fakeOrders = () => data().orders;
  var fakeUsers = () => data().users;
  var fakeDaily = () => data().daily.slice(30);
  var fakeMonthly = () => data().monthly;
  function fakeKpis() {
    const { daily, orders: orders2, users: users2 } = data(), cur = daily.slice(30), prev = daily.slice(0, 30);
    const sum = (a, k) => a.reduce((n, d) => n + d[k], 0), pct2 = (a, b) => b ? Math.round((a - b) / b * 100) : 0;
    const o = sum(cur, "orders"), op = sum(prev, "orders"), rev = sum(cur, "revenue"), revp = sum(prev, "revenue");
    const avg = Math.round(rev / o), avgp = Math.round(revp / op);
    const fresh = users2.filter((u) => u.role === "customer" && Date.now() - u.joined < 30 * DAY).length;
    return {
      orders: { value: o, delta: pct2(o, op), spark: cur.map((d) => d.orders) },
      revenue: { value: rev, delta: pct2(rev, revp), spark: cur.map((d) => d.revenue) },
      basket: { value: avg, delta: pct2(avg, avgp), spark: cur.map((d) => d.orders ? Math.round(d.revenue / d.orders) : 0) },
      customers: { value: users2.filter((u) => u.role === "customer").length, fresh },
      byStatus: Object.keys(ORDER_STATUS).map((k) => ({ key: k, label: ORDER_STATUS[k], n: orders2.filter((x) => x.status === k).length }))
    };
  }

  // src/js/admin/ui.js
  var tt;
  function toast(text, type = "ok") {
    const el = $("#toast");
    if (!el) return;
    clearTimeout(tt);
    el.textContent = (type === "error" ? "Erreur : " : "") + text;
    el.classList.toggle("!bg-bad", type === "error");
    el.classList.add("show");
    tt = setTimeout(() => el.classList.remove("show"), type === "error" ? 5e3 : 2600);
  }
  async function run2(fn, okMsg) {
    try {
      const r = await fn();
      if (okMsg) toast(okMsg);
      return { ok: true, value: r };
    } catch (e) {
      toast(friendly(e), "error");
      return { ok: false };
    }
  }
  var head = (title, sub, actions = "") => html`<div class="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div class="min-w-0"><h1 class="!text-[clamp(2rem,4.5vw,2.8rem)]">${title}</h1>${sub ? html`<p class="mt-1 text-mute">${sub}</p>` : ""}</div><div class="flex flex-wrap gap-2">${actions}</div></div>`;
  var empty = (title, text = "", action = "") => html`<div class="border border-dashed border-edge bg-surface px-6 py-12 text-center"><p class="font-semibold">${title}</p>${text ? html`<p class="mt-1 text-mute">${text}</p>` : ""}${action ? html`<div class="mt-4">${action}</div>` : ""}</div>`;
  var stockPill = (st) => html`<span class="pill ${st === "available" ? "pill-ok" : st === "low" ? "pill-low" : st === "disabled" ? "pill-off" : "pill-ko"}">${STATUS_LABEL[st]}</span>`;
  var fld = (n, label, v = "", { type = "text", req = false, attrs = "", hint = "", cls = "" } = {}) => html`<div class="${cls}"><label class="label" for="${n}">${label}${req ? " *" : ""}</label><input class="field" id="${n}" name="${n}" type="${type}" value="${v != null ? v : ""}" ${raw(attrs)} aria-describedby="e_${n}">${hint ? html`<p class="hint mt-1">${hint}</p>` : ""}<p class="err" id="e_${n}" role="alert"></p></div>`;
  var sel = (n, label, options, v = "", { req = false, cls = "", blank = "" } = {}) => html`<div class="${cls}"><label class="label" for="${n}">${label}${req ? " *" : ""}</label><select class="field" id="${n}" name="${n}" aria-describedby="e_${n}">${blank ? html`<option value="">${blank}</option>` : ""}${options.map(([k, l]) => html`<option value="${k}" ${String(k) === String(v) ? "selected" : ""}>${l}</option>`)}</select><p class="err" id="e_${n}" role="alert"></p></div>`;
  var area = (n, label, v = "", { rows = 3, cls = "", hint = "" } = {}) => html`<div class="${cls}"><label class="label" for="${n}">${label}</label><textarea class="field" id="${n}" name="${n}" rows="${rows}">${v != null ? v : ""}</textarea>${hint ? html`<p class="hint mt-1">${hint}</p>` : ""}</div>`;
  var check2 = (n, label, on) => html`<label class="flex min-h-[44px] cursor-pointer items-center gap-3 font-medium"><input type="checkbox" name="${n}" class="h-5 w-5 accent-violet" ${on ? "checked" : ""}>${label}</label>`;
  function showErrors(root2, errs) {
    var _a;
    $$(".err", root2).forEach((p2) => {
      p2.textContent = "";
    });
    $$("[aria-invalid]", root2).forEach((i) => i.removeAttribute("aria-invalid"));
    for (const [k, m] of Object.entries(errs)) {
      const p2 = $(`#e_${k}`, root2), i = $(`#${k}`, root2);
      if (p2) p2.textContent = m;
      if (i) i.setAttribute("aria-invalid", "true");
    }
    const first = Object.keys(errs)[0];
    if (first) (_a = $(`#${first}`, root2)) == null ? void 0 : _a.focus();
  }
  function thumb(p2, types, cls = "h-12 w-12") {
    var _a, _b;
    const url = (_b = (_a = p2.product_images) == null ? void 0 : _a[0]) == null ? void 0 : _b.url, s = p2.specifications || {};
    const art = artSvg({ type: (types == null ? void 0 : types.get(p2.category_id)) || "appareil", name: p2.name, platform: s.platform || s.generation || "", variant: s.model || "", condition: p2.condition === "new" ? "Neuf" : "Occasion" });
    return html`<span class="relative block flex-none overflow-hidden bg-violet-lav ${cls}">${art}${url ? html`<img src="${url}" alt="" class="absolute inset-0 h-full w-full object-cover" data-photo>` : ""}</span>`;
  }
  var demoBanner = (on, text = FAKE_NOTE) => html`<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-dashed border-warn bg-warn-note px-4 py-3 text-sm text-warn" role="note"><p class="min-w-0"><strong>${FAKE_LABEL}.</strong> ${text}</p><button type="button" class="linkbtn !text-warn" data-demo-toggle aria-pressed="${String(on)}">${on ? "Masquer les donn\xE9es fictives" : "Afficher les donn\xE9es fictives"}</button></div>`;
  var demoTag = () => html`<span class="pill pill-low" title="${FAKE_LABEL}">Fictif</span>`;

  // src/js/admin/charts.js
  var H = 224;
  var trim = (n) => String(n).replace(/\.0$/, "").replace(".", ",");
  var compact = (n) => n >= 1e6 ? `${trim((n / 1e6).toFixed(1))} M` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n);
  var nf = (n) => new Intl.NumberFormat("fr-FR").format(n).replace(/[  ]/g, " ");
  var niceMax = (v) => {
    if (v <= 0) return 5;
    const p2 = 10 ** Math.floor(Math.log10(v)), f = v / p2;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p2;
  };
  var chartFrame = (id, label) => `<figure class="m-0" data-chart="${esc(id)}"><p class="mb-2 min-h-[1.5rem] text-sm font-semibold" data-readout aria-live="off"></p><div class="w-full" data-plot style="height:${H}px" role="img" aria-label="${esc(label)}"></div><div class="sr" data-table></div></figure>`;
  function mountChart(host, draw) {
    const plot = host.querySelector("[data-plot]"), readout = host.querySelector("[data-readout]"), tbl = host.querySelector("[data-table]");
    let st = null, last = 0;
    const reset = () => {
      var _a;
      readout.textContent = st.summary;
      (_a = plot.querySelector("[data-mark]")) == null ? void 0 : _a.setAttribute("opacity", "0");
    };
    const paint2 = () => {
      const w = Math.floor(plot.clientWidth);
      if (!w || w === last) return;
      last = w;
      st = draw(w);
      plot.innerHTML = st.svg;
      if (tbl) tbl.innerHTML = st.table || "";
      reset();
    };
    const mark = (clientX) => {
      if (!(st == null ? void 0 : st.hover)) return;
      const i = st.hover.index(clientX - plot.getBoundingClientRect().left);
      if (i == null) return;
      readout.textContent = st.hover.text(i);
      const m = plot.querySelector("[data-mark]");
      if (!m) return;
      m.setAttribute("opacity", "1");
      m.setAttribute("transform", `translate(${st.hover.x(i)} 0)`);
      const dot = m.querySelector("circle");
      if (dot) dot.setAttribute("cy", st.hover.y(i));
    };
    plot.addEventListener("pointermove", (e) => mark(e.clientX));
    plot.addEventListener("pointerdown", (e) => mark(e.clientX));
    plot.addEventListener("pointerleave", () => st && reset());
    if (typeof ResizeObserver === "function") new ResizeObserver(() => {
      if (plot.isConnected) paint2();
    }).observe(plot);
    else paint2();
    paint2();
  }
  var axes = (w, pad, max, fmt, ticks = 5) => {
    let g = "";
    for (let i = 0; i <= ticks; i++) {
      const y = pad.t + (H - pad.t - pad.b) * (1 - i / ticks);
      g += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y}" y2="${y}" class="stroke-line" stroke-width="1"/><text x="${pad.l - 8}" y="${y + 4}" text-anchor="end" class="fill-mute" font-size="11">${esc(fmt(max * i / ticks))}</text>`;
    }
    return g;
  };
  var xLabels = (w, pad, labels, xs, slot) => {
    const every = Math.max(1, Math.ceil(46 / Math.max(slot, 1)));
    return labels.map((l, i) => i % every === 0 ? `<text x="${xs[i]}" y="${H - 6}" text-anchor="middle" class="fill-mute" font-size="11">${esc(l)}</text>` : "").join("");
  };
  var table = (caption, labels, values, fmt) => `<table><caption>${esc(caption)}</caption><thead><tr><th>P\xE9riode</th><th>Valeur</th></tr></thead><tbody>${labels.map((l, i) => `<tr><td>${esc(l)}</td><td>${esc(fmt(values[i]))}</td></tr>`).join("")}</tbody></table>`;
  function lineChart(w, { labels, values, fmt = nf, caption = "", summary = "" }) {
    const pad = { l: w < 420 ? 36 : 46, r: 14, t: 12, b: 26 }, max = niceMax(Math.max(...values)), n = values.length;
    const iw = w - pad.l - pad.r, ih = H - pad.t - pad.b, step = iw / Math.max(1, n - 1);
    const xs = values.map((_, i) => pad.l + i * step), ys = values.map((v) => pad.t + ih * (1 - v / max));
    const line = xs.map((x, i) => `${i ? "L" : "M"}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join("");
    const area2 = `${line}L${xs[n - 1].toFixed(1)} ${pad.t + ih}L${xs[0].toFixed(1)} ${pad.t + ih}Z`;
    const svg = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true" class="block touch-pan-y select-none">${axes(w, pad, max, (v) => compact(Math.round(v)))}
    <path d="${area2}" class="fill-violet/10"/><path d="${line}" fill="none" class="stroke-violet" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${xLabels(w, pad, labels, xs, step)}
    <g data-mark opacity="0"><line y1="${pad.t}" y2="${pad.t + ih}" class="stroke-edge" stroke-dasharray="3 3"/><circle r="5" class="fill-surface stroke-violet" stroke-width="2.5" cy="0"/></g></svg>`;
    return {
      svg,
      summary,
      table: table(caption, labels, values, fmt),
      hover: { index: (px) => Math.min(n - 1, Math.max(0, Math.round((px - pad.l) / step))), x: (i) => xs[i], y: (i) => ys[i], text: (i) => `${labels[i]} : ${fmt(values[i])}` }
    };
  }
  function barChart(w, { labels, values, fmt = nf, caption = "", summary = "" }) {
    const pad = { l: w < 420 ? 36 : 46, r: 8, t: 12, b: 26 }, max = niceMax(Math.max(...values)), n = values.length;
    const iw = w - pad.l - pad.r, ih = H - pad.t - pad.b, slot = iw / n, bw = Math.max(6, Math.min(36, slot * 0.62));
    const xs = values.map((_, i) => pad.l + slot * i + slot / 2);
    const bars = values.map((v, i) => {
      const h = Math.max(1, v / max * ih);
      return `<rect x="${(xs[i] - bw / 2).toFixed(1)}" y="${(pad.t + ih - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" class="fill-violet"/>`;
    }).join("");
    const svg = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true" class="block touch-pan-y select-none">${axes(w, pad, max, (v) => compact(Math.round(v)))}${bars}${xLabels(w, pad, labels, xs, slot)}
    <g data-mark opacity="0"><line y1="${pad.t}" y2="${pad.t + ih}" class="stroke-violet-deep" stroke-width="2" stroke-dasharray="3 3"/></g></svg>`;
    return {
      svg,
      summary,
      table: table(caption, labels, values, fmt),
      hover: { index: (px) => Math.min(n - 1, Math.max(0, Math.floor((px - pad.l) / slot))), x: (i) => xs[i], y: () => 0, text: (i) => `${labels[i]} : ${fmt(values[i])}` }
    };
  }
  function donut(parts, size = 132) {
    const total = parts.reduce((n, p2) => n + p2.n, 0) || 1, R = 38, C = 2 * Math.PI * R;
    let off = 0;
    const arcs = parts.filter((p2) => p2.n).map((p2) => {
      const len = p2.n / total * C, a = `<circle cx="50" cy="50" r="${R}" fill="none" class="${p2.cls}" stroke-width="14" stroke-dasharray="${Math.max(0, len - 1.5).toFixed(2)} ${(C - len + 1.5).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 50 50)"/>`;
      off += len;
      return a;
    }).join("");
    return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" class="flex-none"><circle cx="50" cy="50" r="${R}" fill="none" class="stroke-line" stroke-width="14"/>${arcs}<text x="50" y="49" text-anchor="middle" class="fill-ink" font-size="17" font-weight="800">${total}</text><text x="50" y="62" text-anchor="middle" class="fill-mute" font-size="8">commandes</text></svg>`;
  }
  function spark(values, w = 84, h = 30) {
    const max = Math.max(...values), min = Math.min(...values), span = max - min || 1, step = w / Math.max(1, values.length - 1);
    const pts = values.map((v, i) => `${i ? "L" : "M"}${(i * step).toFixed(1)} ${(h - 3 - (v - min) / span * (h - 6)).toFixed(1)}`).join("");
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" class="flex-none"><path d="${pts}" fill="none" class="stroke-violet" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  // src/js/admin/dashboard.js
  var I = {
    box: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
    alert: "M12 3l10 18H2zM12 10v5M12 18v.01",
    clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
    mail: "M4 5h16v11H8l-4 4zM8 9h8M8 12h5",
    cart: "M3 4h2l2.4 11h10.2L20 7H6M9 20v.01M17 20v.01",
    coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 10c0-1.5 1.3-2 3-2s3 .5 3 2-1.5 1.8-3 2-3 .5-3 2 1.3 2 3 2 3-.5 3-2M12 6.5V8m0 8v1.5",
    basket: "M5 9h14l-1.5 10h-11zM9 9l3-5 3 5",
    users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .5 3.5 2 3.5 5.5"
  };
  var icon2 = (k) => html`<span class="flex h-10 w-10 flex-none items-center justify-center bg-violet-lav text-violet-dark" aria-hidden="true"><svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${I[k]}"/></svg></span>`;
  var kpi = ({ label, value, note = "", tone = "", ic, bar, extra = "", tag = "" }) => html`
  <article class="kpi flex flex-col">
    <div class="flex items-start justify-between gap-3"><p class="min-w-0 text-sm font-semibold text-mute">${label}</p>${ic ? icon2(ic) : ""}</div>
    <p class="mt-1 break-words font-display text-[2.6rem] font-extrabold italic leading-none sm:text-5xl ${tone}">${value}</p>
    ${note ? html`<p class="mt-2 text-sm text-mute">${note}</p>` : ""}
    ${bar ? html`<div class="mt-auto pt-4"><div class="h-1.5 bg-mist" aria-hidden="true"><div class="h-1.5 ${bar.cls}" style="width:${Math.min(100, Math.max(bar.pct > 0 ? 3 : 0, bar.pct))}%"></div></div><p class="mt-1.5 text-xs text-mute">${bar.text}</p></div>` : ""}
    ${extra}${tag}
  </article>`;
  var trend = (d) => html`<span class="inline-flex items-center gap-1 whitespace-nowrap text-sm font-bold ${d >= 0 ? "text-ok" : "text-bad"}"><span aria-hidden="true">${d >= 0 ? "\u25B2" : "\u25BC"}</span>${d >= 0 ? "+" : "\u2212"}${Math.abs(d)} %<span class="sr"> par rapport aux 30 jours précédents</span></span>`;
  var pct = (n, t) => t ? Math.round(n / t * 100) : 0;
  var panelHead = (title, link, label) => html`<div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 class="!text-2xl">${title}</h2>${link ? html`<a class="link flex-none whitespace-nowrap text-sm" href="${link}">${label}</a>` : ""}</div>`;
  async function dashboard(view) {
    const [prods, reqs, mov, cats] = await Promise.all([listProducts(), listRequests(), listMovements(), listCategories()]);
    const st = (p2) => stockStatus(p2.stock_quantity, p2.stock_alert_threshold, p2.availability_enabled);
    const out = prods.filter((p2) => st(p2) === "out"), low = prods.filter((p2) => st(p2) === "low"), ok = prods.filter((p2) => st(p2) === "available");
    const value = prods.reduce((n, p2) => {
      var _a;
      return n + ((_a = p2.promotional_price) != null ? _a : p2.price) * p2.stock_quantity;
    }, 0);
    const pending = reqs.filter((r) => r.status === "new"), max = Math.max(1, ...cats.map((c) => c.products));
    const feed = [
      ...mov.slice(0, 8).map((m) => ({ at: m.created_at, kind: "stock", title: m.product_name, text: `Stock ${m.changed_quantity >= 0 ? "+" : ""}${m.changed_quantity} \xB7 ${m.reason}`, href: "#/stocks" })),
      ...reqs.slice(0, 8).map((r) => ({ at: r.created_at, kind: "req", title: `${r.brand} ${r.model}`, text: `Demande de rachat \xB7 ${r.customer_name}`, href: `#/demandes/${r.id}` }))
    ].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 7);
    const on = demoOn(), k = on ? fakeKpis() : null;
    const demo = on ? html`
    <div class="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      ${kpi({ label: "Commandes (30 jours)", value: nf(k.orders.value), ic: "cart", extra: html`<div class="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">${trend(k.orders.delta)}${raw(spark(k.orders.spark))}</div>` })}
      ${kpi({ label: "Chiffre d'affaires (30 jours)", value: compact(k.revenue.value), note: formatPrice(k.revenue.value), ic: "coin", extra: html`<div class="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">${trend(k.revenue.delta)}${raw(spark(k.revenue.spark))}</div>` })}
      ${kpi({ label: "Panier moyen", value: compact(k.basket.value), note: formatPrice(k.basket.value), ic: "basket", extra: html`<div class="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">${trend(k.basket.delta)}${raw(spark(k.basket.spark))}</div>` })}
      ${kpi({ label: "Clients", value: nf(k.customers.value), note: `dont ${k.customers.fresh} inscrits depuis 30 jours`, ic: "users" })}
    </div>
    <div class="mt-4 grid gap-4 xl:grid-cols-2">
      <section class="panel" aria-labelledby="c1"><div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 id="c1" class="!text-2xl">Commandes par jour</h2>${demoTag()}</div><div class="p-4">${raw(chartFrame("orders", "Courbe du nombre de commandes par jour sur 30 jours (donn\xE9es fictives)"))}</div></section>
      <section class="panel" aria-labelledby="c2"><div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 id="c2" class="!text-2xl">Ventes par mois</h2>${demoTag()}</div><div class="p-4">${raw(chartFrame("sales", "Barres des ventes en FCFA par mois sur 12 mois (donn\xE9es fictives)"))}</div></section>
    </div>
    <div class="mt-4 grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section class="panel" aria-labelledby="c3"><div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 id="c3" class="!text-2xl">Commandes par statut</h2>${demoTag()}</div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-4 p-4">${raw(donut(k.byStatus.map((s) => ({ ...s, cls: { new: "stroke-violet-mid", confirmed: "stroke-violet", delivered: "stroke-ok", cancelled: "stroke-bad" }[s.key] }))))}
          <ul class="grid min-w-[180px] flex-1 gap-2 text-sm">${k.byStatus.map((s) => html`<li class="flex items-center justify-between gap-3"><span class="pill ${ORDER_PILL[s.key]}">${s.label}</span><span class="font-bold tabular-nums">${s.n}</span></li>`)}</ul></div></section>
      <section class="panel" aria-labelledby="c4"><div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 id="c4" class="!text-2xl">Dernières commandes</h2><span class="flex items-center gap-3">${demoTag()}<a class="link whitespace-nowrap text-sm" href="#/commandes">Tout voir</a></span></div>
        <ul class="divide-y divide-line">${fakeOrders().slice(0, 5).map((o) => html`<li class="flex items-center justify-between gap-3 px-4 py-3"><span class="min-w-0"><span class="block truncate font-semibold">${o.customer} <span class="font-mono text-xs font-normal text-mute">${o.id}</span></span><span class="block truncate text-sm text-mute">${o.lines.map((l) => l.label).join(", ")}</span></span><span class="flex flex-none flex-col items-end gap-1"><span class="font-bold tabular-nums">${nf(o.total)} FCFA</span><span class="pill ${ORDER_PILL[o.status]}">${ORDER_STATUS[o.status]}</span></span></li>`)}</ul></section>
    </div>` : "";
    mount(view, html`
    ${head("Tableau de bord", "Vue d'ensemble du catalogue, des stocks et des demandes de rachat.", html`<a class="btn btn-sm" href="#/produits/nouveau">Ajouter un produit</a><a class="btn btn-ghost btn-sm" href="index.html">Voir le site</a>`)}

    <section aria-labelledby="real-t">
      <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1"><h2 id="real-t" class="!text-3xl">Catalogue et demandes</h2><span class="pill pill-ok">Données réelles de la simulation</span></div>
      <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        ${kpi({ label: "Produits", value: prods.length, note: `${cats.length} cat\xE9gories \xB7 stock ${formatPrice(value)}`, ic: "box", bar: { pct: pct(ok.length, prods.length), cls: "bg-violet", text: `${ok.length} disponible${ok.length > 1 ? "s" : ""} (${pct(ok.length, prods.length)} %)` } })}
        ${kpi({ label: "Ruptures de stock", value: out.length, note: "\xE0 r\xE9approvisionner", tone: out.length ? "text-bad" : "", ic: "alert", bar: { pct: pct(out.length, prods.length), cls: "bg-bad", text: `${pct(out.length, prods.length)} % du catalogue` } })}
        ${kpi({ label: "Bient\xF4t \xE9puis\xE9s", value: low.length, note: "sous le seuil d'alerte", tone: low.length ? "text-warn" : "", ic: "clock", bar: { pct: pct(low.length, prods.length), cls: "bg-warn", text: `${pct(low.length, prods.length)} % du catalogue` } })}
        ${kpi({ label: "Demandes en attente", value: pending.length, note: `${reqs.length} demande${reqs.length > 1 ? "s" : ""} au total`, tone: pending.length ? "text-violet-deep" : "", ic: "mail", bar: { pct: pct(pending.length, reqs.length), cls: "bg-violet-deep", text: `${pct(pending.length, reqs.length)} % des demandes` } })}
      </div>
      <div class="mt-4 grid gap-4 xl:grid-cols-2">
        <section class="panel" aria-labelledby="a1">${panelHead("Activit\xE9 r\xE9cente", "#/stocks", "Historique")}
          ${feed.length ? html`<ul class="divide-y divide-line" id="a1">${feed.map((f) => html`<li><a class="flex items-start gap-3 px-4 py-3 no-underline hover:bg-mist" href="${f.href}"><span class="mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${f.kind === "req" ? "bg-violet" : "bg-edge"}" aria-hidden="true"></span><span class="min-w-0 flex-1"><span class="block truncate font-semibold">${f.title}</span><span class="block truncate text-sm text-mute">${f.text}</span></span><span class="flex-none text-xs text-mute">${fmtDate(f.at)}</span></a></li>`)}</ul>` : html`<p class="p-4 text-mute">Aucune activité pour le moment.</p>`}
        </section>
        <section class="panel">${panelHead("\xC0 r\xE9approvisionner", "#/stocks", "G\xE9rer les stocks")}
          ${out.length + low.length ? html`<ul class="divide-y divide-line">${[...out, ...low].slice(0, 6).map((p2) => html`<li class="flex items-center justify-between gap-3 px-4 py-3"><a class="min-w-0 truncate font-semibold no-underline hover:underline" href="#/produits/${p2.id}">${p2.name}</a><span class="flex flex-none items-center gap-3"><span class="text-sm tabular-nums text-mute">${p2.stock_quantity} en stock</span>${stockPill(st(p2))}</span></li>`)}</ul>` : html`<p class="p-4 text-mute">Aucun produit à réapprovisionner.</p>`}
        </section>
        <section class="panel">${panelHead("Derni\xE8res demandes de rachat", "#/demandes", "Tout voir")}
          ${reqs.length ? html`<ul class="divide-y divide-line">${reqs.slice(0, 5).map((r) => html`<li class="flex items-center justify-between gap-3 px-4 py-3"><a class="min-w-0 no-underline hover:underline" href="#/demandes/${r.id}"><span class="block truncate font-semibold">${r.brand} ${r.model}</span><span class="block truncate text-sm text-mute">${r.customer_name} · ${fmtDate(r.created_at)}</span></a><span class="pill flex-none ${r.status === "new" ? "pill-new" : r.status === "accepted" ? "pill-ok" : "pill-ko"}">${REQUEST_STATUS[r.status]}</span></li>`)}</ul>` : html`<p class="p-4 text-mute">Aucune demande reçue sur ce navigateur.</p>`}
        </section>
        <section class="panel">${panelHead("Catalogue par cat\xE9gorie")}
          <ul class="grid gap-3 p-4">${cats.map((c) => html`<li><div class="flex justify-between gap-3 text-sm"><span class="font-semibold">${c.name}</span><span class="tabular-nums text-mute">${c.products}</span></div><div class="mt-1 h-2 bg-mist" aria-hidden="true"><div class="h-2 bg-violet" style="width:${Math.round(c.products / max * 100)}%"></div></div></li>`)}</ul>
        </section>
      </div>
    </section>

    <section class="mt-10" aria-labelledby="demo-t">
      <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1"><h2 id="demo-t" class="!text-3xl">Commandes et ventes</h2><span class="pill pill-low">${FAKE_LABEL}</span></div>
      ${demoBanner(on, "Le site ne conserve pas les commandes (elles partent par WhatsApp ou par e-mail) : cette zone montre seulement \xE0 quoi ressemblerait un suivi des ventes.")}
      ${demo}
    </section>`);
    if (on) {
      const d = fakeDaily(), m = fakeMonthly(), fd = (x) => x.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
      const tot = d.reduce((n, x) => n + x.orders, 0), tm = m.reduce((n, x) => n + x.revenue, 0);
      mountChart($("[data-chart=orders]", view), (w) => lineChart(w, { labels: d.map((x) => fd(x.date)), values: d.map((x) => x.orders), fmt: (v) => `${v} commande${v > 1 ? "s" : ""}`, caption: "Commandes par jour (donn\xE9es fictives)", summary: `Total : ${tot} commandes sur 30 jours. Survolez le graphique pour le d\xE9tail.` }));
      mountChart($("[data-chart=sales]", view), (w) => barChart(w, { labels: m.map((x) => x.date.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")), values: m.map((x) => x.revenue), fmt: (v) => `${nf(v)} FCFA`, caption: "Ventes par mois en FCFA (donn\xE9es fictives)", summary: `Total sur 12 mois : ${nf(tm)} FCFA. Survolez une barre pour le d\xE9tail.` }));
    }
  }

  // src/js/lib/images.js
  async function compressImage(file, { maxDim = CONFIG.imageMaxDim, quality = CONFIG.imageQuality } = {}) {
    var _a;
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      const k = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      (_a = bmp.close) == null ? void 0 : _a.call(bmp);
      const to = (t) => new Promise((r) => c.toBlob(r, t, quality));
      let out = await to("image/webp");
      if (!out || out.type !== "image/webp") out = await to("image/jpeg");
      return out && out.size < file.size ? out : file;
    } catch {
      return file;
    }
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

  // src/js/admin/table.js
  var fold = (s) => String(s != null ? s : "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function dataTable(host, o) {
    var _a, _b;
    const { id, columns, filters = [], sorts = [], size = 8, noun = ["r\xE9sultat", "r\xE9sultats"] } = o;
    let rows = o.rows;
    const st = { q: "", page: 1, sort: (_b = (_a = sorts[0]) == null ? void 0 : _a[0]) != null ? _b : "", f: Object.fromEntries(filters.map((x) => [x.key, ""])) };
    const grid = filters.length + (sorts.length ? 1 : 0) >= 3 ? "xl:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]" : filters.length + (sorts.length ? 1 : 0) === 2 ? "xl:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))]" : "xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]";
    mount(host, html`
    <div class="panel overflow-hidden">
      <form class="grid gap-3 border-b border-line p-4 sm:grid-cols-2 ${grid}" role="search" novalidate>
        <div class="sm:col-span-2 xl:col-span-1"><label class="label" for="${id}-q">Rechercher</label><input class="field" id="${id}-q" type="search" autocomplete="off" placeholder="${o.placeholder || "Rechercher\u2026"}"></div>
        ${filters.map((x) => html`<div><label class="label" for="${id}-f-${x.key}">${x.label}</label><select class="field" id="${id}-f-${x.key}" data-f="${x.key}"><option value="">Tous</option>${x.options.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select></div>`)}
        ${sorts.length ? html`<div><label class="label" for="${id}-sort">Trier par</label><select class="field" id="${id}-sort">${sorts.map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select></div>` : ""}
      </form>
      <p id="${id}-n" class="border-b border-line px-4 py-2.5 text-sm font-semibold text-mute" role="status" aria-live="polite" tabindex="-1"></p>
      <div id="${id}-body" class="relative overflow-x-auto"></div>
      <nav id="${id}-pager" aria-label="Pagination" class="flex flex-wrap items-center justify-center gap-2 border-t border-line p-3" hidden></nav>
    </div>`);
    const body = $(`#${id}-body`, host), pager = $(`#${id}-pager`, host), count = $(`#${id}-n`, host);
    const visible = () => {
      const q = fold(st.q).trim().split(/\s+/).filter(Boolean);
      let list = rows.filter((r) => (!q.length || q.every((t) => fold(o.search(r)).includes(t))) && filters.every((x) => !st.f[x.key] || x.test(r, st.f[x.key])));
      const s = sorts.find((x) => x[0] === st.sort);
      if (s) list = [...list].sort(s[2]);
      return list;
    };
    const draw = () => {
      const list = visible(), pg = paginate(list, st.page, size);
      st.page = pg.page;
      const active = Boolean(st.q.trim()) || filters.some((x) => st.f[x.key]);
      count.textContent = list.length ? `${pg.from}\u2013${pg.to} sur ${list.length} ${list.length > 1 ? noun[1] : noun[0]}${active ? " (filtr\xE9s)" : ""}` : `0 ${noun[0]}`;
      if (!list.length) {
        mount(body, active ? empty(o.emptyTitle || "Aucun r\xE9sultat.", "Modifiez la recherche ou les filtres.", html`<button type="button" class="btn btn-ghost btn-sm" data-reset>Réinitialiser</button>`) : empty(o.noneTitle || o.emptyTitle || "Rien \xE0 afficher pour le moment.", o.noneText || o.emptyText || "", o.emptyAction || ""));
        pager.hidden = true;
        return;
      }
      mount(body, html`<table class="tbl ${o.wide ? "tbl-wide" : ""}"><thead><tr>${columns.map((c) => html`<th scope="col">${c.srOnly ? html`<span class="sr">${c.label}</span>` : c.label}</th>`)}</tr></thead><tbody>
      ${pg.items.map((r) => html`<tr>${columns.map((c) => html`<td data-label="${c.main || c.srOnly ? "" : c.label}"${c.cls ? raw(` class="${c.cls}"`) : ""}>${c.cell(r)}</td>`)}</tr>`)}
    </tbody></table>`);
      pager.hidden = pg.pages <= 1;
      mount(pager, html`
      <button type="button" class="pg" data-goto="${pg.page - 1}" aria-label="Page précédente" ${pg.page <= 1 ? "disabled" : ""}><span aria-hidden="true">‹</span><span class="ml-1 max-[479px]:hidden">Précédent</span></button>
      ${pageItems(pg.page, pg.pages).map((n) => n === "\u2026" ? html`<span class="pg-gap" aria-hidden="true">…</span>` : html`<button type="button" class="pg" data-goto="${n}" aria-label="Page ${n}" ${n === pg.page ? raw('aria-current="page"') : ""}>${n}</button>`)}
      <button type="button" class="pg" data-goto="${pg.page + 1}" aria-label="Page suivante" ${pg.page >= pg.pages ? "disabled" : ""}><span class="mr-1 max-[479px]:hidden">Suivant</span><span aria-hidden="true">›</span></button>`);
    };
    const form = $("form", host);
    form.addEventListener("submit", (e) => e.preventDefault());
    form.addEventListener("input", (e) => {
      if (e.target.type === "search") {
        st.q = e.target.value;
        st.page = 1;
        draw();
      }
    });
    form.addEventListener("change", (e) => {
      const t = e.target;
      if (t.dataset.f) {
        st.f[t.dataset.f] = t.value;
        st.page = 1;
        draw();
      } else if (t.id === `${id}-sort`) {
        st.sort = t.value;
        st.page = 1;
        draw();
      }
    });
    host.addEventListener("click", (e) => {
      const g = e.target.closest("[data-goto]");
      if (g && !g.disabled) {
        st.page = Number(g.dataset.goto);
        draw();
        count.scrollIntoView({ block: "nearest" });
        count.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest("[data-reset]")) {
        st.q = "";
        st.page = 1;
        filters.forEach((x) => {
          st.f[x.key] = "";
        });
        $(`#${id}-q`, host).value = "";
        host.querySelectorAll("select[data-f]").forEach((s) => {
          s.value = "";
        });
        draw();
      }
    });
    draw();
    return { refresh(next) {
      if (next) rows = next;
      draw();
    } };
  }

  // src/js/admin/products.js
  var typesOf = (cats) => {
    const by = new Map(cats.map((c) => [c.id, c]));
    return new Map(cats.map((c) => [c.id, categoryType(c, by)]));
  };
  async function productList(view, go2) {
    const [prods, cats] = await Promise.all([listProducts(), listCategories()]), types = typesOf(cats), cname = new Map(cats.map((c) => [c.id, c.name]));
    const status = (p2) => stockStatus(p2.stock_quantity, p2.stock_alert_threshold, p2.availability_enabled);
    mount(view, html`
    ${head("Produits", `${prods.length} produit(s) au catalogue. Prix et stock se modifient directement dans la liste.`, html`<a class="btn btn-sm" href="#/produits/nouveau">Ajouter un produit</a>`)}
    <div id="pt"></div>`);
    const table2 = dataTable($("#pt"), {
      id: "pt",
      rows: prods,
      size: 8,
      wide: true,
      placeholder: "Nom ou r\xE9f\xE9rence",
      noun: ["produit", "produits"],
      search: (p2) => `${p2.name} ${p2.reference}`,
      filters: [
        { key: "cat", label: "Cat\xE9gorie", options: cats.map((c) => [c.id, c.name]), test: (p2, v) => p2.category_id === v },
        { key: "st", label: "Statut", options: [["available", "Disponible"], ["low", "Derniers articles"], ["out", "Rupture"], ["disabled", "Indisponible"]], test: (p2, v) => status(p2) === v }
      ],
      sorts: [["recent", "Plus r\xE9cents", (a, b) => String(b.created_at).localeCompare(String(a.created_at))], ["name", "Nom (A \u2192 Z)", (a, b) => a.name.localeCompare(b.name, "fr")], ["pa", "Prix croissant", (a, b) => a.price - b.price], ["pd", "Prix d\xE9croissant", (a, b) => b.price - a.price], ["stock", "Stock croissant", (a, b) => a.stock_quantity - b.stock_quantity]],
      emptyTitle: "Aucun produit ne correspond.",
      noneTitle: "Le catalogue est vide.",
      noneText: "Ajoutez votre premier produit.",
      emptyAction: html`<a class="btn btn-sm" href="#/produits/nouveau">Ajouter un produit</a>`,
      columns: [
        { label: "Produit", main: true, cell: (p2) => html`<div class="flex min-w-0 items-center gap-3">${thumb(p2, types)}<span class="min-w-0 text-left"><a class="block truncate font-semibold no-underline hover:underline" href="#/produits/${p2.id}">${p2.name}</a><span class="block truncate text-xs text-mute">${p2.reference}${p2.demo ? " \xB7 d\xE9mo" : ""}</span></span></div>` },
        { label: "Cat\xE9gorie", cell: (p2) => cname.get(p2.category_id) || "\u2014" },
        { label: "Prix", cell: (p2) => html`<input class="field !w-32" type="number" min="0" step="500" inputmode="numeric" value="${p2.price}" data-price="${p2.id}" aria-label="Prix de ${p2.name} (FCFA)">` },
        { label: "Stock", cell: (p2) => html`<input class="field !w-24" type="number" min="0" inputmode="numeric" value="${p2.stock_quantity}" data-stock="${p2.id}" aria-label="Stock de ${p2.name}">` },
        { label: "Statut", cell: (p2) => stockPill(status(p2)) },
        { label: "Actions", srOnly: true, cell: (p2) => html`<span class="flex flex-wrap justify-end gap-x-4"><a class="linkbtn" href="#/produits/${p2.id}">Modifier</a><button type="button" class="linkbtn danger" data-del="${p2.id}">Supprimer</button></span>` }
      ]
    });
    view.onchange = async (e) => {
      const t = e.target, pid = t.dataset.price, sid = t.dataset.stock, id = pid || sid;
      if (!id) return;
      const p2 = prods.find((x) => x.id === id), v = t.value.trim();
      if (!/^\d+$/.test(v)) {
        toast("Saisissez un nombre entier.", "error");
        t.value = pid ? p2.price : p2.stock_quantity;
        return;
      }
      const r = await run2(() => pid ? updateProduct(id, { price: Number(v) }) : adjustStock(id, Number(v), "Correction depuis la liste"), pid ? "Prix mis \xE0 jour" : "Stock mis \xE0 jour");
      if (!r.ok) {
        t.value = pid ? p2.price : p2.stock_quantity;
        return;
      }
      Object.assign(p2, pid ? { price: Number(v) } : { stock_quantity: Number(v) });
      table2.refresh();
    };
    view.onclick = async (e) => {
      const b = e.target.closest("[data-del]");
      if (!b) return;
      const p2 = prods.find((x) => x.id === b.dataset.del);
      if (!window.confirm(`Supprimer \xAB ${p2.name} \xBB ? Cette action est d\xE9finitive.`)) return;
      if ((await run2(() => removeProduct(p2.id), "Produit supprim\xE9")).ok) go2("#/produits"), productList(view, go2);
    };
  }
  async function productForm(view, id, go2) {
    var _a, _b;
    const isNew = id === "nouveau", cats = await listCategories(), types = typesOf(cats);
    let p2;
    try {
      p2 = isNew ? { name: "", reference: "", category_id: (_a = cats[0]) == null ? void 0 : _a.id, condition: "new", price: "", promotional_price: "", stock_quantity: 0, stock_alert_threshold: 3, availability_enabled: true, featured: false, description: "", specifications: {}, product_images: [] } : await getProduct(id);
    } catch {
      mount(view, html`${head("Produit introuvable")}<p class="notice error">Ce produit n'existe plus.</p><p class="mt-4"><a class="btn" href="#/produits">Retour aux produits</a></p>`);
      return;
    }
    view.dataset.form = "1";
    let pending = [], keys = 0;
    const specs = (cat) => (SPEC_FIELDS[types.get(cat)] || []).map(([k, l, o]) => o === "textarea" ? area("spec_" + k, l, p2.specifications[k] || "", { rows: 3, cls: "sm:col-span-2" }) : Array.isArray(o) ? sel("spec_" + k, l, o.map((x) => [x, x]), p2.specifications[k] || "", { blank: "Choisir\u2026" }) : fld("spec_" + k, l, p2.specifications[k] || ""));
    mount(view, html`
    <p class="mb-3"><a class="link" href="#/produits">← Produits</a></p>
    ${head(isNew ? "Nouveau produit" : "Modifier le produit", isNew ? "Les champs marqu\xE9s * sont obligatoires." : `${p2.reference} \xB7 modifi\xE9 le ${fmtDate(p2.updated_at)}`)}
    <form id="pf" class="grid gap-6 xl:grid-cols-[1fr_380px]" novalidate>
      <div class="grid gap-6">
        <section class="panel grid gap-4 p-5 sm:grid-cols-2 sm:p-6"><h2 class="!text-2xl sm:col-span-2">Informations</h2>
          ${fld("name", "Nom du produit", p2.name, { req: true, cls: "sm:col-span-2" })}
          ${fld("reference", "R\xE9f\xE9rence", p2.reference, { req: true, hint: "Lettres, chiffres, point, tiret. Unique." })}
          ${sel("category_id", "Cat\xE9gorie", cats.map((c) => [c.id, c.name]), p2.category_id, { req: true })}
          ${sel("condition", "\xC9tat", [["new", "Neuf"], ["used", "Occasion"]], p2.condition, { req: true })}
          ${area("description", "Description", p2.description, { rows: 4, cls: "sm:col-span-2" })}
        </section>
        <section class="panel grid gap-4 p-5 sm:grid-cols-2 sm:p-6"><h2 class="!text-2xl sm:col-span-2">Prix et stock</h2>
          ${fld("price", "Prix (FCFA)", p2.price, { req: true, type: "number", attrs: 'min="0" step="500" inputmode="numeric"' })}
          ${fld("promotional_price", "Prix promotionnel (facultatif)", (_b = p2.promotional_price) != null ? _b : "", { type: "number", attrs: 'min="0" step="500" inputmode="numeric"' })}
          ${fld("stock_quantity", isNew ? "Quantit\xE9 initiale" : "Quantit\xE9 en stock", p2.stock_quantity, { req: true, type: "number", attrs: 'min="0" inputmode="numeric"', hint: isNew ? "" : "Une modification est enregistr\xE9e dans l'historique des stocks." })}
          ${fld("stock_alert_threshold", "Seuil d'alerte", p2.stock_alert_threshold, { req: true, type: "number", attrs: 'min="0" inputmode="numeric"', hint: "En dessous : \xAB Derniers articles \xBB." })}
        </section>
        <section class="panel p-5 sm:p-6"><h2 class="!text-2xl">Caractéristiques</h2><div id="specs" class="mt-4 grid gap-4 sm:grid-cols-2">${specs(p2.category_id)}</div></section>
      </div>
      <div class="grid content-start gap-6">
        <section class="panel p-5 sm:p-6"><h2 class="!text-2xl">Visibilité</h2>
          ${check2("availability_enabled", "Disponible \xE0 la commande", p2.availability_enabled)}${check2("featured", "Afficher \xAB \xC0 la une \xBB sur l'accueil", p2.featured)}</section>
        <section class="panel p-5 sm:p-6"><h2 class="!text-2xl">Images</h2>
          <ul id="imgs" class="mt-4 grid grid-cols-2 gap-3"></ul>
          <label class="label mt-4" for="files">Ajouter des images</label>
          <input id="files" class="field !p-2 file:mr-3 file:border-0 file:bg-violet-lav file:px-3 file:py-2 file:font-semibold file:text-violet-dark" type="file" accept="image/jpeg,image/png,image/webp" multiple>
          <p class="hint mt-1">JPEG, PNG ou WebP, 5 Mo maximum. Sans image, une illustration est affichée.</p><p id="e_files" class="err" role="alert"></p>
        </section>
        <div class="flex flex-wrap gap-3"><button class="btn" type="submit" id="save">Enregistrer</button><a class="btn btn-ghost" href="#/produits">Annuler</a></div>
      </div>
    </form>`);
    const imgs = () => mount($("#imgs"), html`${p2.product_images.map((i, n) => html`<li class="grid gap-1"><img class="aspect-square w-full bg-mist object-cover" src="${i.url}" alt="Image ${n + 1} de ${p2.name}">${i.is_primary ? html`<span class="pill pill-new justify-center">Principale</span>` : html`<button type="button" class="linkbtn !min-h-[32px] text-sm" data-primary="${i.id}">Définir principale</button>`}<button type="button" class="linkbtn danger !min-h-[32px] text-sm" data-rmimg="${i.id}">Supprimer</button></li>`)}${pending.map((f, n) => html`<li class="grid gap-1"><img class="aspect-square w-full bg-mist object-cover" src="${f.preview}" alt="Nouvelle image ${n + 1}"><span class="pill pill-off justify-center">À enregistrer</span><button type="button" class="linkbtn danger !min-h-[32px] text-sm" data-rmnew="${f.key}">Retirer</button></li>`)}`);
    imgs();
    const form = $("#pf");
    form.addEventListener("change", async (e) => {
      const t = e.target;
      if (t.id === "category_id") {
        p2.category_id = t.value;
        Array.from($$("[name^=spec_]", form)).forEach((i) => {
          p2.specifications[i.name.slice(5)] = i.value;
        });
        mount($("#specs"), html`${specs(t.value)}`);
      }
      if (t.id === "files") {
        const files = [...t.files], c = checkImages(files);
        t.value = "";
        $("#e_files").textContent = c.errors.join(" ");
        if (!c.ok) return;
        pending.push(...files.map((file) => ({ key: ++keys, file, preview: URL.createObjectURL(file) })));
        imgs();
      }
    });
    form.addEventListener("input", (e) => {
      if (e.target.name === "name" && isNew && !$("#reference", form).dataset.touched && !$("#reference", form).value) {
      }
      if (e.target.id === "reference") e.target.dataset.touched = "1";
    });
    form.addEventListener("focusout", (e) => {
      const r = $("#reference", form);
      if (isNew && e.target.id === "name" && r && !r.dataset.touched && e.target.value.trim()) r.value = e.target.value.trim().toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
    });
    form.addEventListener("click", async (e) => {
      const t = e.target.closest("button");
      if (!t) return;
      if (t.dataset.primary) {
        if ((await run2(() => setPrimaryImage(id, t.dataset.primary))).ok) {
          p2 = await getProduct(id);
          imgs();
        }
      }
      if (t.dataset.rmimg && window.confirm("Supprimer cette image ?")) {
        if ((await run2(() => removeProductImage(id, t.dataset.rmimg), "Image supprim\xE9e")).ok) {
          p2 = await getProduct(id);
          imgs();
        }
      }
      if (t.dataset.rmnew) {
        const k = Number(t.dataset.rmnew), it = pending.find((x) => x.key === k);
        if (it) URL.revokeObjectURL(it.preview);
        pending = pending.filter((x) => x.key !== k);
        imgs();
      }
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const g = (n) => {
        var _a2, _b2, _c;
        return (_c = (_b2 = (_a2 = form.elements[n]) == null ? void 0 : _a2.value) == null ? void 0 : _b2.trim()) != null ? _c : "";
      };
      const spec = {};
      $$("[name^=spec_]", form).forEach((i) => {
        if (i.value.trim()) spec[i.name.slice(5)] = i.value.trim();
      });
      const row = {
        name: g("name"),
        reference: g("reference"),
        category_id: g("category_id"),
        condition: g("condition"),
        description: g("description"),
        price: g("price"),
        promotional_price: g("promotional_price"),
        stock_quantity: g("stock_quantity"),
        stock_alert_threshold: g("stock_alert_threshold"),
        availability_enabled: form.elements.availability_enabled.checked,
        featured: form.elements.featured.checked,
        specifications: spec
      };
      const er = validateProduct(row);
      showErrors(form, er);
      if (Object.keys(er).length) return;
      const btn = $("#save");
      btn.disabled = true;
      btn.textContent = "Enregistrement\u2026";
      const r = await run2(async () => {
        const data2 = { ...row, price: Number(row.price), promotional_price: row.promotional_price === "" ? null : Number(row.promotional_price), stock_alert_threshold: Number(row.stock_alert_threshold) };
        let pid = id;
        if (isNew) pid = (await createProduct({ ...data2, stock_quantity: Number(row.stock_quantity) })).id;
        else {
          await updateProduct(id, data2);
          if (Number(row.stock_quantity) !== p2.stock_quantity) await adjustStock(id, Number(row.stock_quantity), "Correction depuis la fiche produit");
        }
        if (pending.length) {
          const blobs = [];
          for (const f of pending) blobs.push(await compressImage(f.file));
          await addProductImages(pid, blobs);
        }
      }, "Produit enregistr\xE9");
      btn.disabled = false;
      btn.textContent = "Enregistrer";
      if (r.ok) {
        pending.forEach((f) => URL.revokeObjectURL(f.preview));
        go2("#/produits");
      }
    });
  }

  // src/js/admin/inventory.js
  async function inventory(view) {
    const [prods, cats, mov] = await Promise.all([listProducts(), listCategories(), listMovements()]);
    const by = new Map(cats.map((c) => [c.id, c])), types = new Map(cats.map((c) => [c.id, categoryType(c, by)]));
    const st = (p2) => stockStatus(p2.stock_quantity, p2.stock_alert_threshold, p2.availability_enabled);
    mount(view, html`
    ${head("Stocks", "Ajustez les quantit\xE9s ; chaque modification est enregistr\xE9e dans l'historique.")}
    <div id="it"></div>
    <section class="mt-10"><h2 class="mb-4 !text-3xl">Historique des mouvements</h2>
      ${mov.length ? html`<div class="panel relative overflow-x-auto"><table class="tbl"><thead><tr><th>Date</th><th>Produit</th><th>Mouvement</th><th>Nouveau stock</th><th>Motif</th></tr></thead><tbody>
        ${mov.slice(0, 40).map((m) => html`<tr><td data-label="Date" class="whitespace-nowrap">${fmtDate(m.created_at)}</td><td data-label="Produit" class="font-semibold">${m.product_name}</td><td data-label="Mouvement" class="font-bold tabular-nums ${m.changed_quantity >= 0 ? "text-ok" : "text-bad"}">${m.changed_quantity > 0 ? "+" : ""}${m.changed_quantity}</td><td data-label="Nouveau stock" class="tabular-nums">${m.new_quantity}</td><td data-label="Motif">${m.reason}</td></tr>`)}</tbody></table></div>` : empty("Aucun mouvement enregistr\xE9.")}
    </section>`);
    dataTable($("#it"), {
      id: "it",
      rows: prods,
      size: 8,
      wide: true,
      placeholder: "Nom ou r\xE9f\xE9rence",
      noun: ["produit", "produits"],
      search: (p2) => `${p2.name} ${p2.reference}`,
      filters: [{ key: "st", label: "\xC9tat du stock", options: [["out", "Ruptures"], ["low", "Bient\xF4t \xE9puis\xE9s"], ["available", "Disponibles"], ["disabled", "Indisponibles"]], test: (p2, v) => st(p2) === v }],
      sorts: [["stock", "Stock croissant", (a, b) => a.stock_quantity - b.stock_quantity], ["name", "Nom (A \u2192 Z)", (a, b) => a.name.localeCompare(b.name, "fr")], ["stockd", "Stock d\xE9croissant", (a, b) => b.stock_quantity - a.stock_quantity]],
      emptyTitle: "Aucun produit dans cet \xE9tat.",
      noneTitle: "Aucun produit au catalogue.",
      columns: [
        { label: "Produit", main: true, cell: (p2) => html`<div class="flex min-w-0 items-center gap-3">${thumb(p2, types, "h-10 w-10")}<span class="min-w-0 truncate text-left font-semibold">${p2.name}</span></div>` },
        { label: "Stock", cls: "font-bold tabular-nums", cell: (p2) => p2.stock_quantity },
        { label: "Seuil", cls: "tabular-nums", cell: (p2) => p2.stock_alert_threshold },
        { label: "Statut", cell: (p2) => stockPill(st(p2)) },
        { label: "Ajuster", cell: (p2) => html`<form class="flex flex-wrap items-center justify-end gap-2" data-adjust="${p2.id}"><input class="field !w-20" type="number" min="0" inputmode="numeric" value="${p2.stock_quantity}" name="qty" aria-label="Nouvelle quantité de ${p2.name}"><select class="field !w-44" name="reason" aria-label="Motif">${MOVEMENT_REASONS.map((r) => html`<option>${r}</option>`)}</select><button class="btn btn-sm" type="submit">Appliquer</button></form>` }
      ]
    });
    view.onsubmit = async (e) => {
      const f = e.target.closest("[data-adjust]");
      if (!f) return;
      e.preventDefault();
      const v = f.elements.qty.value.trim();
      if (!/^\d+$/.test(v)) {
        f.elements.qty.focus();
        return run2(() => {
          throw new Error("Quantit\xE9 : nombre entier (0 ou plus).");
        });
      }
      if ((await run2(() => adjustStock(f.dataset.adjust, Number(v), f.elements.reason.value), "Stock mis \xE0 jour")).ok) inventory(view);
    };
  }

  // src/js/admin/categories.js
  async function categories(view) {
    const cats = await listCategories();
    mount(view, html`
    ${head("Cat\xE9gories", "Les 4 cat\xE9gories de base pilotent l'affichage du site : elles se renomment mais ne se suppriment pas.")}
    <div class="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div class="panel relative overflow-x-auto"><table class="tbl"><thead><tr><th>Catégorie</th><th>Description</th><th>Produits</th><th><span class="sr">Actions</span></th></tr></thead><tbody>
        ${cats.map((c) => html`<tr data-id="${c.id}"><td data-label="Catégorie" class="font-semibold">${c.name}${c.core ? html` <span class="pill pill-new ml-1">Base</span>` : ""}</td><td data-label="Description" class="text-mute">${c.description || "\u2014"}</td><td data-label="Produits" class="tabular-nums">${c.products}</td>
          <td data-label=""><span class="flex flex-wrap justify-end gap-x-4"><button type="button" class="linkbtn" data-edit="${c.id}">Modifier</button>${c.core ? "" : html`<button type="button" class="linkbtn danger" data-del="${c.id}">Supprimer</button>`}</span></td></tr>`)}
      </tbody></table></div>
      <form id="cf" class="panel grid h-fit content-start gap-4 p-5 sm:p-6" novalidate><h2 class="!text-2xl" id="ct">Nouvelle catégorie</h2>
        <input type="hidden" name="id" value="">
        ${fld("name", "Nom", "", { req: true })}
        ${area("description", "Description (facultatif)", "", { rows: 2 })}
        <div class="flex flex-wrap gap-3"><button class="btn" type="submit" id="cs">Ajouter</button><button class="btn btn-ghost hidden" type="button" id="cc">Annuler</button></div>
      </form>
    </div>`);
    const f = $("#cf"), reset = () => {
      f.reset();
      f.elements.id.value = "";
      $("#ct").textContent = "Nouvelle cat\xE9gorie";
      $("#cs").textContent = "Ajouter";
      $("#cc").classList.add("hidden");
      showErrors(f, {});
    };
    $("#cc").onclick = reset;
    view.onclick = async (e) => {
      const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
      if (ed) {
        const c = cats.find((x) => x.id === ed.dataset.edit);
        f.elements.id.value = c.id;
        f.elements.name.value = c.name;
        f.elements.description.value = c.description || "";
        $("#ct").textContent = "Modifier la cat\xE9gorie";
        $("#cs").textContent = "Enregistrer";
        $("#cc").classList.remove("hidden");
        f.elements.name.focus();
      }
      if (del) {
        const c = cats.find((x) => x.id === del.dataset.del);
        if (window.confirm(`Supprimer la cat\xE9gorie \xAB ${c.name} \xBB ?`) && (await run2(() => deleteCategory(c.id), "Cat\xE9gorie supprim\xE9e")).ok) categories(view);
      }
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const name = f.elements.name.value.trim();
      if (!name) {
        showErrors(f, { name: "Le nom est obligatoire." });
        return;
      }
      const id = f.elements.id.value, d = f.elements.description.value;
      if ((await run2(() => id ? updateCategory(id, { name, description: d }) : createCategory({ name, description: d }), id ? "Cat\xE9gorie modifi\xE9e" : "Cat\xE9gorie ajout\xE9e")).ok) categories(view);
    };
  }

  // src/js/admin/requests.js
  var pill = (s) => html`<span class="pill ${s === "new" ? "pill-new" : s === "accepted" ? "pill-ok" : "pill-ko"}">${REQUEST_STATUS[s]}</span>`;
  async function requestList(view) {
    const reqs = await listRequests();
    mount(view, html`${head("Demandes de rachat", "Demandes d'estimation enregistr\xE9es dans ce navigateur (formulaire \xAB Vendre mon appareil \xBB).")}<div id="rt"></div>`);
    dataTable($("#rt"), {
      id: "rt",
      rows: reqs,
      size: 8,
      placeholder: "R\xE9f\xE9rence, client, marque ou mod\xE8le",
      noun: ["demande", "demandes"],
      search: (r) => `${r.reference} ${r.customer_name} ${r.phone} ${r.brand} ${r.model}`,
      filters: [{ key: "status", label: "Statut", options: Object.entries(REQUEST_STATUS), test: (r, v) => r.status === v }, { key: "type", label: "Appareil", options: Object.entries(CAT_LABEL), test: (r, v) => r.device_type === v }],
      sorts: [["recent", "Plus r\xE9centes", (a, b) => String(b.created_at).localeCompare(String(a.created_at))], ["old", "Plus anciennes", (a, b) => String(a.created_at).localeCompare(String(b.created_at))]],
      emptyTitle: "Aucune demande ne correspond.",
      noneTitle: "Aucune demande.",
      noneText: "Les demandes envoy\xE9es depuis le formulaire public apparaissent ici (sur ce navigateur).",
      emptyAction: html`<a class="btn btn-sm" href="vendre-mon-appareil.html">Tester le formulaire</a>`,
      columns: [
        { label: "Date", cls: "whitespace-nowrap", cell: (r) => fmtDate(r.created_at) },
        { label: "R\xE9f\xE9rence", cls: "font-mono text-sm", cell: (r) => `${r.reference}${r.demo ? " (d\xE9mo)" : ""}` },
        { label: "Client", cell: (r) => html`<span class="block sm:text-left"><span class="block font-semibold">${r.customer_name}</span><span class="block text-sm text-mute">${r.phone}</span></span>` },
        { label: "Appareil", cell: (r) => `${CAT_LABEL[r.device_type] || r.device_type} \xB7 ${r.brand} ${r.model}` },
        { label: "Statut", cell: (r) => pill(r.status) },
        { label: "Ouvrir", srOnly: true, cell: (r) => html`<a class="btn btn-sm btn-ghost" href="#/demandes/${r.id}">Ouvrir</a>` }
      ]
    });
  }
  async function requestDetail(view, id, go2) {
    let r;
    try {
      r = await getRequest(id);
    } catch {
      mount(view, html`${head("Demande introuvable")}<p class="mt-4"><a class="btn" href="#/demandes">Retour</a></p>`);
      return;
    }
    view.dataset.form = "1";
    const wa = toWaNumber(r.phone), msg = `Bonjour ${r.customer_name}, ici PIXEL PLAY. Concernant votre demande ${r.reference} (${r.brand} ${r.model}) :`;
    const specs = Object.entries(r.specifications || {});
    mount(view, html`
    <p class="mb-3"><a class="link" href="#/demandes">← Demandes de rachat</a></p>
    ${head(`${r.brand} ${r.model}`, `R\xE9f\xE9rence ${r.reference} \xB7 re\xE7ue le ${fmtDate(r.created_at)}`, pill(r.status))}
    <div class="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div class="grid gap-6">
        <section class="panel p-5 sm:p-6"><h2 class="!text-2xl">Client</h2>
          <dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[0.9375rem]"><dt class="font-semibold">Nom</dt><dd>${r.customer_name}</dd><dt class="font-semibold">Téléphone</dt><dd>${r.phone}</dd><dt class="font-semibold">Localisation</dt><dd>${r.location || "\u2014"}</dd></dl></section>
        <section class="panel p-5 sm:p-6"><h2 class="!text-2xl">Appareil</h2>
          <dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[0.9375rem]"><dt class="font-semibold">Catégorie</dt><dd>${CAT_LABEL[r.device_type] || r.device_type}</dd><dt class="font-semibold">État général</dt><dd>${r.condition || "\u2014"}</dd><dt class="font-semibold">Prix souhaité</dt><dd>${r.expected_price ? formatPrice(r.expected_price) : "non renseign\xE9"}</dd>
          ${specs.map(([k, v]) => html`<dt class="font-semibold">${k}</dt><dd class="break-words">${v}</dd>`)}</dl>
          ${r.description ? html`<p class="mt-4 border-t border-line pt-4 text-mute">${r.description}</p>` : ""}</section>
        <section class="panel p-5 sm:p-6"><h2 class="!text-2xl">Photos (${r.photos.length})</h2>
          ${r.photos.length ? html`<ul class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">${r.photos.map((p2, i) => html`<li><button type="button" class="block w-full cursor-zoom-in" data-photo="${p2.url}" aria-label="Agrandir la photo ${i + 1}"><img class="aspect-square w-full object-cover" src="${p2.url}" alt="Photo ${i + 1} de l'appareil"></button></li>`)}</ul>` : html`<p class="mt-3 text-mute">Aucune photo enregistrée dans ce navigateur. Le client les joint dans la conversation WhatsApp.</p>`}</section>
      </div>
      <form id="rf" class="panel grid h-fit content-start gap-4 p-5 sm:p-6"><h2 class="!text-2xl">Traitement</h2>
        <div><label class="label" for="status">Statut</label><select class="field" id="status">${Object.entries(REQUEST_STATUS).map(([k, l]) => html`<option value="${k}" ${r.status === k ? "selected" : ""}>${l}</option>`)}</select></div>
        <div><label class="label" for="notes">Note interne</label><textarea class="field" id="notes" rows="5" maxlength="2000">${r.internal_notes}</textarea><p class="hint mt-1">Visible uniquement ici.</p></div>
        <button class="btn" type="submit">Enregistrer</button>
        ${wa ? html`<a class="btn btn-wa" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener noreferrer"><svg class="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2z"/></svg>Contacter sur WhatsApp</a>` : ""}
        <button type="button" class="linkbtn danger justify-self-start" id="del">Supprimer cette demande</button>
      </form>
    </div>
    <dialog id="lb" aria-label="Photo agrandie"><form method="dialog" class="flex justify-end bg-ink"><button class="px-4 py-3 font-semibold text-white" aria-label="Fermer">Fermer ×</button></form><img id="lbimg" class="max-h-[80vh] w-full object-contain" alt="Photo agrandie"></dialog>`);
    view.onclick = (e) => {
      const b = e.target.closest("[data-photo]");
      if (b) {
        $("#lbimg").src = b.dataset.photo;
        $("#lb").showModal();
      }
    };
    $("#rf").onsubmit = async (e) => {
      e.preventDefault();
      await run2(() => updateRequest(id, { status: $("#status").value, internal_notes: $("#notes").value }), "Demande mise \xE0 jour");
    };
    $("#del").onclick = async () => {
      if (window.confirm("Supprimer cette demande et ses photos ?") && (await run2(() => deleteRequest(id), "Demande supprim\xE9e")).ok) go2("#/demandes");
    };
  }

  // src/js/admin/settings.js
  async function settings(view, go2) {
    const s = await getSettings(), c = await counts();
    view.dataset.form = "1";
    mount(view, html`
    ${head("Param\xE8tres", "Coordonn\xE9es affich\xE9es sur le site et utilis\xE9es pour les commandes WhatsApp.")}
    <div class="grid gap-6 xl:grid-cols-[1fr_380px]">
      <form id="sf" class="panel grid gap-4 p-5 sm:grid-cols-2 sm:p-6" novalidate>
        ${fld("business_name", "Nom commercial", s.business_name, { req: true, cls: "sm:col-span-2" })}
        ${fld("whatsapp", "Num\xE9ro WhatsApp", s.whatsapp, { req: true, attrs: 'inputmode="numeric"', hint: "Format international sans \xAB + \xBB ni espaces (ex. 237697692598)." })}
        ${fld("phone", "T\xE9l\xE9phone affich\xE9", s.phone, { req: true, type: "tel" })}
        ${fld("email", "E-mail officiel", s.email || "", { type: "email", hint: "Destinataire des propositions de vente envoy\xE9es par e-mail." })}
        ${fld("address", "Adresse", s.address, { req: true, cls: "sm:col-span-2" })}
        ${fld("city", "Ville et pays", s.city, { req: true })}
        ${fld("map_query", "Recherche cartographique", s.map_query, { req: true, hint: "Texte envoy\xE9 \xE0 Google Maps pour \xAB Voir sur la carte \xBB." })}
        ${fld("stock_alert_default", "Seuil d'alerte par d\xE9faut", s.stock_alert_default, { req: true, type: "number", attrs: 'min="0" inputmode="numeric"' })}
        <div class="sm:col-span-2"><button class="btn" type="submit">Enregistrer les paramètres</button></div>
      </form>
      <div class="grid h-fit gap-6">
        <section class="panel p-5 sm:p-6"><h2 class="!text-2xl">Données de démonstration</h2>
          <p class="mt-3 text-[0.9375rem] text-mute">${c.products} produits · ${c.categories} catégories · ${c.requests} demandes, enregistrés ${isPersistent() ? "dans ce navigateur (LocalStorage et IndexedDB)" : "en m\xE9moire seulement (stockage du navigateur indisponible)"}.</p>
          <p class="mt-3 text-[0.9375rem] text-mute">Ils persistent après actualisation mais ne sont <strong class="text-ink">pas partagés</strong> entre visiteurs ni entre appareils.</p>
          <button type="button" class="btn btn-ghost mt-4" id="reset">Réinitialiser les données de démonstration</button></section>
        <section class="panel p-5 sm:p-6"><h2 class="!text-2xl">Sécurité</h2><p class="mt-3 text-[0.9375rem] text-mute">L'identifiant et le mot de passe de démonstration sont écrits dans le code du site : <strong class="text-ink">ils ne protègent rien</strong>. Avant une mise en ligne réelle, remplacez cette simulation par un vrai serveur avec authentification.</p></section>
      </div>
    </div>`);
    $("#sf").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, v = Object.fromEntries(new FormData(f)), er = {};
      for (const k of ["business_name", "phone", "address", "city", "map_query"]) if (!v[k].trim()) er[k] = "Ce champ est obligatoire.";
      if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) er.email = "Adresse e-mail invalide.";
      if (!/^\d{8,15}$/.test(v.whatsapp.trim())) er.whatsapp = "8 \xE0 15 chiffres, sans espace ni \xAB + \xBB.";
      if (!/^\d+$/.test(v.stock_alert_default.trim())) er.stock_alert_default = "Nombre entier (0 ou plus).";
      showErrors(f, er);
      if (Object.keys(er).length) return;
      await run2(() => saveSettings(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()]))), "Param\xE8tres enregistr\xE9s");
    };
    $("#reset").onclick = async () => {
      if (!window.confirm("R\xE9initialiser toutes les donn\xE9es de d\xE9monstration ? Vos produits, images, demandes et r\xE9glages seront remplac\xE9s par les exemples.")) return;
      if ((await run2(() => resetDemoData(), "Donn\xE9es de d\xE9monstration r\xE9tablies")).ok) go2("#/");
    };
  }

  // src/js/admin/orders.js
  var day = (d) => d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  function orders(view) {
    const on = demoOn();
    if (!on) {
      mount(view, html`${head("Commandes", "Suivi des commandes clients.")}${demoBanner(false)}
      <div class="mt-4">${empty("Aucune commande enregistr\xE9e ici.", "Les commandes de vos clients arrivent par WhatsApp ou par e-mail : elles ne sont pas stock\xE9es dans cette administration.")}</div>`);
      return;
    }
    const rows = fakeOrders(), money = rows.filter((o) => o.status !== "cancelled").reduce((n, o) => n + o.total, 0);
    mount(view, html`
    ${head("Commandes", `${rows.length} commandes d'exemple \xB7 ${formatPrice(money)} hors annulations.`)}
    ${demoBanner(true, "Les commandes r\xE9elles passent par WhatsApp ou par e-mail et ne sont pas enregistr\xE9es ici. Cette liste montre seulement comment elles pourraient s'afficher.")}
    <div class="mt-4" id="ot"></div>`);
    dataTable($("#ot"), {
      id: "ot",
      rows,
      size: 10,
      placeholder: "R\xE9f\xE9rence, client, ville ou produit",
      noun: ["commande", "commandes"],
      search: (o) => `${o.id} ${o.customer} ${o.city} ${o.lines.map((l) => l.label).join(" ")}`,
      filters: [
        { key: "status", label: "Statut", options: Object.entries(ORDER_STATUS), test: (o, v) => o.status === v },
        { key: "channel", label: "Canal", options: Object.entries(CHANNELS), test: (o, v) => o.channel === v }
      ],
      sorts: [["recent", "Plus r\xE9centes", (a, b) => b.created - a.created], ["old", "Plus anciennes", (a, b) => a.created - b.created], ["high", "Montant d\xE9croissant", (a, b) => b.total - a.total], ["low", "Montant croissant", (a, b) => a.total - b.total]],
      columns: [
        { label: "Commande", main: true, cell: (o) => html`<span class="block text-left"><span class="block font-mono text-sm font-semibold">${o.id}</span><span class="block text-xs text-mute">${day(o.created)}</span></span>` },
        { label: "Client", cell: (o) => html`<span class="block sm:text-left"><span class="block font-semibold">${o.customer}</span><span class="block text-xs text-mute">${o.city}</span></span>` },
        { label: "Articles", cell: (o) => html`<span class="block max-w-[260px] truncate sm:max-w-none">${o.lines.map((l) => `${l.qty > 1 ? `${l.qty} \xD7 ` : ""}${l.label}`).join(", ")}</span>` },
        { label: "Canal", cell: (o) => CHANNELS[o.channel] },
        { label: "Montant", cls: "whitespace-nowrap font-bold tabular-nums", cell: (o) => `${nf(o.total)} FCFA` },
        { label: "Statut", cell: (o) => html`<span class="pill ${ORDER_PILL[o.status]}">${ORDER_STATUS[o.status]}</span>` }
      ]
    });
  }

  // src/js/admin/users.js
  var day2 = (d) => d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  var initials = (n) => n.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  var avatar = (n) => html`<span class="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-violet-lav font-display text-base font-extrabold italic text-violet-dark" aria-hidden="true">${initials(n)}</span>`;
  function users(view, session) {
    const on = demoOn();
    const me = html`<section class="panel mb-4 flex items-center gap-4 p-4" aria-labelledby="me-t">${avatar(session.full_name)}<div class="min-w-0"><h2 id="me-t" class="!text-xl">Votre compte</h2><p class="truncate text-sm text-mute">${session.full_name} · ${session.email}</p></div><span class="pill pill-ok ml-auto">Connecté</span></section>`;
    if (!on) {
      mount(view, html`${head("Utilisateurs", "Comptes ayant acc\xE8s \xE0 l'administration et clients.")}${me}${demoBanner(false)}
      <div class="mt-4">${empty("Aucun autre utilisateur enregistr\xE9.", "En mode simulation, un seul compte existe (le v\xF4tre). Les comptes multiples demandent une vraie base d'authentification.")}</div>`);
      return;
    }
    const rows = fakeUsers();
    mount(view, html`
    ${head("Utilisateurs", `${rows.length} comptes d'exemple.`)}${me}
    ${demoBanner(true, "En mode simulation, un seul compte r\xE9el existe : le v\xF4tre, ci-dessus. La liste ci-dessous est invent\xE9e.")}
    <div class="mt-4" id="ut"></div>`);
    dataTable($("#ut"), {
      id: "ut",
      rows,
      size: 10,
      placeholder: "Nom, e-mail ou ville",
      noun: ["utilisateur", "utilisateurs"],
      search: (u) => `${u.name} ${u.email} ${u.city}`,
      filters: [
        { key: "role", label: "R\xF4le", options: Object.entries(USER_ROLES), test: (u, v) => u.role === v },
        { key: "active", label: "Statut", options: [["on", "Actif"], ["off", "Inactif"]], test: (u, v) => v === "on" === u.active }
      ],
      sorts: [["name", "Nom (A \u2192 Z)", (a, b) => a.name.localeCompare(b.name, "fr")], ["recent", "Inscription r\xE9cente", (a, b) => b.joined - a.joined], ["seen", "Derni\xE8re connexion", (a, b) => b.lastSeen - a.lastSeen], ["orders", "Nombre de commandes", (a, b) => b.orders - a.orders]],
      columns: [
        { label: "Utilisateur", main: true, cell: (u) => html`<span class="flex min-w-0 items-center gap-3 text-left">${avatar(u.name)}<span class="min-w-0"><span class="block truncate font-semibold">${u.name}</span><span class="block truncate text-xs text-mute">${u.email}</span></span></span>` },
        { label: "R\xF4le", cell: (u) => USER_ROLES[u.role] },
        { label: "Ville", cell: (u) => u.city },
        { label: "Inscrit le", cls: "whitespace-nowrap", cell: (u) => day2(u.joined) },
        { label: "Derni\xE8re connexion", cls: "whitespace-nowrap", cell: (u) => day2(u.lastSeen) },
        { label: "Commandes", cls: "tabular-nums", cell: (u) => u.role === "customer" ? u.orders : "\u2014" },
        { label: "Statut", cell: (u) => html`<span class="pill ${u.active ? "pill-ok" : "pill-off"}">${u.active ? "Actif" : "Inactif"}</span>` }
      ]
    });
  }

  // src/js/admin/main.js
  var IC = {
    home: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",
    box: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
    grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    bars: "M4 20V10m6 10V4m6 16v-7m4 7H2",
    cart: "M3 4h2l2.4 11h10.2L20 7H6M9 20v.01M17 20v.01",
    mail: "M4 5h16v11H8l-4 4zM8 9h8M8 12h5",
    users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .5 3.5 2 3.5 5.5",
    cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6 8.5 4 8l-1 3 2 1v2l-2 1 1 3 2-.5L7.5 19l-.5 2 3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3-2-1z"
  };
  var NAV = [
    ["Pilotage", [["", "Tableau de bord", "home"]]],
    ["Catalogue", [["produits", "Produits", "box"], ["categories", "Cat\xE9gories", "grid"], ["stocks", "Stocks", "bars"]]],
    ["Ventes", [["commandes", "Commandes", "cart", true], ["demandes", "Demandes de rachat", "mail"]]],
    ["\xC9quipe", [["utilisateurs", "Utilisateurs", "users", true]]],
    ["Syst\xE8me", [["parametres", "Param\xE8tres", "cog"]]]
  ];
  var TITLES = { "": "Tableau de bord", produits: "Produits", stocks: "Stocks", categories: "Cat\xE9gories", commandes: "Commandes", demandes: "Demandes de rachat", utilisateurs: "Utilisateurs", parametres: "Param\xE8tres" };
  var root = $("#root");
  var unsub = null;
  var shellOn = false;
  var route = () => {
    const [a = "", b = ""] = location.hash.replace(/^#\/?/, "").split("/");
    return { a, b: decodeURIComponent(b) };
  };
  var go = (h) => {
    location.hash = h;
  };
  function loginView() {
    shellOn = false;
    document.title = "Connexion | Administration PIXEL PLAY";
    mount(root, html`
  <div class="grid min-h-screen place-items-center bg-mist px-4 py-10">
    <div class="w-full max-w-[440px]">
      <p class="mb-6 flex items-center justify-between gap-3"><a class="link" href="index.html">← Retour au site</a><button type="button" class="iconbtn theme-btn" aria-label="Activer le mode sombre"><span class="i-moon">${icon("moon")}</span><span class="i-sun">${icon("sun")}</span></button></p>
      <form id="login" class="panel p-6 sm:p-8" novalidate>
        <img src="assets/img/logo.png" alt="" width="48" height="48" class="logo-light h-12 w-12"><img src="assets/img/logo-white.png" alt="" width="48" height="48" class="logo-dark h-12 w-12">
        <h1 class="mt-4 !text-4xl">Administration</h1>
        <p class="mt-1 text-mute">Espace de gestion PIXEL PLAY (démonstration).</p>
        <p class="notice warn mt-5">Mode simulation : les données restent dans ce navigateur et cette connexion n'est pas sécurisée. Ne l'utilisez pas en production.</p>
        <div class="mt-5 grid gap-4">
          <div><label class="label" for="email">Adresse e-mail</label><input class="field" id="email" name="email" type="email" autocomplete="username" required></div>
          <div><label class="label" for="password">Mot de passe</label><div class="flex gap-2"><input class="field" id="password" name="password" type="password" autocomplete="current-password" required><button type="button" class="btn btn-ghost btn-sm flex-none" data-toggle aria-pressed="false">Afficher</button></div></div>
        </div>
        <p id="login-err" class="err mt-3" role="alert"></p>
        <button class="btn mt-4 w-full" type="submit">Se connecter</button>
        <div class="mt-6 border-t border-line pt-4 text-sm text-mute">
          <p>Compte de démonstration : <strong class="text-ink">${DEMO_ADMIN.email}</strong> / <strong class="text-ink">${DEMO_ADMIN.password}</strong></p>
          <button type="button" class="linkbtn mt-1" data-fill>Remplir les identifiants de démonstration</button>
        </div>
      </form>
    </div>
  </div>`);
    const f = $("#login");
    f.addEventListener("click", (e) => {
      if (e.target.closest("[data-fill]")) {
        $("#email").value = DEMO_ADMIN.email;
        $("#password").value = DEMO_ADMIN.password;
        $("#password").focus();
      }
      const t = e.target.closest("[data-toggle]");
      if (t) {
        const p2 = $("#password"), show = p2.type === "password";
        p2.type = show ? "text" : "password";
        t.textContent = show ? "Masquer" : "Afficher";
        t.setAttribute("aria-pressed", String(show));
      }
    });
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const r = signIn($("#email").value, $("#password").value);
      if (!r.ok) {
        $("#login-err").textContent = r.error;
        $("#password").value = "";
        $("#password").focus();
        return;
      }
      render();
    });
    syncThemeButtons();
    $("#email").focus();
  }
  var sv = (d) => `<svg viewBox="0 0 24 24" class="h-5 w-5 flex-none" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  var initials2 = (n) => String(n || "?").split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  function shell(session) {
    shellOn = true;
    mount(root, html`
  <div class="min-h-screen lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
    <a class="skip" href="#view">Aller au contenu</a>
    <aside id="side" class="flex flex-col bg-side text-white lg:sticky lg:top-0 lg:h-screen" aria-label="Menu d'administration">
      <div class="flex h-16 flex-none items-center justify-between gap-2 border-b border-white/10 px-4"><a class="flex items-center gap-2.5 no-underline" href="#/"><img src="assets/img/logo-white.png" alt="" width="36" height="36" class="h-9 w-9"><span class="font-display text-2xl font-extrabold italic uppercase leading-none">Pixel Play</span></a><button type="button" class="iconbtn !text-white hover:!bg-white/10 lg:hidden" data-close aria-label="Fermer le menu"><svg viewBox="0 0 24 24" class="h-5 w-5"><path d="m5 5 14 14M19 5 5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
      <nav class="flex-1 overflow-y-auto py-2" aria-label="Sections">
        ${NAV.map(([group, items]) => html`<p class="mt-3 px-4 pb-1 text-xs font-semibold text-white/60">${group}</p>${items.map(([k, l, ic, fake]) => html`<a class="side-link" href="#/${k}" data-nav="${k}">${raw(sv(IC[ic]))}<span class="flex-1">${l}</span>${k === "demandes" ? html`<span id="req-badge" hidden class="bg-violet px-1.5 text-xs font-bold text-smoke"></span>` : ""}${fake ? html`<span class="bg-white/15 px-1.5 text-[0.6875rem] font-semibold text-white" title="Données fictives (démonstration)">Fictif</span>` : ""}</a>`)}`)}
      </nav>
      <div class="flex-none border-t border-white/10 py-2"><a class="side-link" href="index.html">${raw(sv("M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"))}Voir le site</a><button type="button" class="side-link w-full cursor-pointer bg-transparent text-left" data-logout>${raw(sv("M9 4H5v16h4M16 8l4 4-4 4M20 12H9"))}Déconnexion</button></div>
    </aside>
    <div class="flex min-w-0 flex-col">
      <header class="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface px-3 sm:gap-3 sm:px-6">
        <button type="button" class="iconbtn lg:hidden" data-open aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="side"><svg viewBox="0 0 24 24" class="h-5 w-5"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
        <p id="crumb" class="min-w-0 flex-1 truncate font-display text-xl font-extrabold italic uppercase sm:text-2xl"></p>
        <span class="pill pill-low hidden md:inline-flex" title="Les données restent dans ce navigateur">Mode simulation</span>
        <button type="button" class="iconbtn theme-btn" aria-label="Activer le mode sombre"><span class="i-moon">${icon("moon")}</span><span class="i-sun">${icon("sun")}</span></button>
        <div class="relative">
          <button type="button" id="bell" class="iconbtn relative" aria-label="Notifications" aria-expanded="false" aria-controls="notif">${icon("bell")}<span id="bell-n" hidden class="absolute right-0.5 top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-violet px-1 text-[0.6875rem] font-bold text-smoke"></span></button>
          <section id="notif" hidden aria-label="Notifications" class="fixed inset-x-3 top-[68px] z-40 max-h-[75vh] overflow-y-auto border border-line bg-surface shadow-soft sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px]">
            <div class="border-b border-line px-4 py-3"><h2 class="!text-xl">Notifications</h2><p class="text-xs text-mute">Alertes calculées sur vos données réelles de la simulation.</p></div>
            <ul id="notif-list" class="divide-y divide-line"></ul>
          </section>
        </div>
        <span class="hidden items-center gap-2 border-l border-line pl-3 sm:flex"><span class="flex h-9 w-9 items-center justify-center rounded-full bg-violet font-display text-base font-extrabold italic text-smoke" aria-hidden="true">${initials2(session.full_name)}</span><span class="hidden text-sm font-semibold lg:inline">${session.full_name}</span></span>
        <button type="button" class="btn btn-ghost btn-sm hidden sm:inline-flex" data-logout>Déconnexion</button>
      </header>
      <p class="border-b border-line bg-warn-note px-4 py-2 text-[0.8125rem] text-warn sm:px-6" role="note">Simulation : données enregistrées uniquement dans ce navigateur, non partagées entre appareils. Cette administration n'est pas un système sécurisé de production.</p>
      <main id="view" tabindex="-1" class="min-w-0 flex-1 p-4 outline-none sm:p-6 lg:p-8"></main>
    </div>
  </div>
  <div id="drawer-overlay" hidden></div>`);
    syncThemeButtons();
  }
  var setDrawer = (o) => {
    const side = $("#side");
    if (!side) return;
    side.classList.toggle("open", o);
    $("#drawer-overlay").hidden = !o;
    $("[data-open]").setAttribute("aria-expanded", String(o));
    if (o) $("a", side).focus();
  };
  var setNotif = (o, focus = false) => {
    const pop = $("#notif"), bell = $("#bell");
    if (!pop) return;
    pop.hidden = !o;
    bell.setAttribute("aria-expanded", String(o));
    if (!o && focus) bell.focus();
  };
  root.addEventListener("click", (e) => {
    if (e.target.closest("[data-open]")) setDrawer(true);
    else if (e.target.closest("[data-close]") || e.target.id === "drawer-overlay" || e.target.closest("#side a")) setDrawer(false);
    if (e.target.closest("[data-logout]")) {
      signOut();
      location.hash = "";
      render();
      return;
    }
    if (e.target.closest("#bell")) {
      setNotif($("#notif").hidden);
      return;
    }
    if ($("#notif") && (!e.target.closest("#notif") || e.target.closest("#notif a"))) setNotif(false);
    if (e.target.closest("[data-demo-toggle]")) {
      setDemo(!demoOn());
      render();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setDrawer(false);
      if ($("#notif") && !$("#notif").hidden) setNotif(false, true);
    }
  });
  async function badge() {
    const [reqs, prods] = await Promise.all([listRequests(), listProducts()]);
    const pend = reqs.filter((r) => r.status === "new"), b = $("#req-badge");
    if (b) {
      b.textContent = pend.length;
      b.hidden = pend.length === 0;
    }
    const st = (p2) => stockStatus(p2.stock_quantity, p2.stock_alert_threshold, p2.availability_enabled);
    const out = prods.filter((p2) => st(p2) === "out"), low = prods.filter((p2) => st(p2) === "low");
    const names = (l) => `${l.slice(0, 3).map((p2) => p2.name).join(", ")}${l.length > 3 ? ` et ${l.length - 3} autre${l.length > 4 ? "s" : ""}` : ""}`;
    const items = [
      out.length && { tone: "bg-bad", href: "#/stocks", title: `${out.length} produit${out.length > 1 ? "s" : ""} en rupture`, text: names(out) },
      low.length && { tone: "bg-warn", href: "#/stocks", title: `${low.length} produit${low.length > 1 ? "s" : ""} bient\xF4t \xE9puis\xE9${low.length > 1 ? "s" : ""}`, text: names(low) },
      pend.length && { tone: "bg-violet", href: pend.length === 1 ? `#/demandes/${pend[0].id}` : "#/demandes", title: `${pend.length} demande${pend.length > 1 ? "s" : ""} de rachat en attente`, text: pend.slice(0, 3).map((r) => `${r.brand} ${r.model}`).join(", ") }
    ].filter(Boolean);
    const n = $("#bell-n"), list = $("#notif-list"), bell = $("#bell");
    if (!n || !list) return;
    n.textContent = items.length;
    n.hidden = items.length === 0;
    bell.setAttribute("aria-label", items.length ? `Notifications, ${items.length} \xE0 traiter` : "Notifications, aucune");
    mount(list, items.length ? html`${items.map((i) => html`<li><a class="flex items-start gap-3 px-4 py-3 no-underline hover:bg-mist" href="${i.href}"><span class="mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${i.tone}" aria-hidden="true"></span><span class="min-w-0"><span class="block font-semibold">${i.title}</span><span class="block text-sm text-mute">${i.text}</span></span></a></li>`)}` : html`<li class="px-4 py-6 text-center text-sm text-mute">Rien à signaler : stocks suffisants, aucune demande en attente.</li>`);
  }
  async function render() {
    var _a;
    const session = getSession();
    if (!session) {
      if (unsub) {
        unsub();
        unsub = null;
      }
      loginView();
      return;
    }
    if (!shellOn || !$("#view")) shell(session);
    const { a, b } = route(), view = $("#view");
    view.onclick = view.onchange = view.oninput = view.onsubmit = null;
    $$("#side [data-nav]").forEach((l) => l.dataset.nav === a ? l.setAttribute("aria-current", "page") : l.removeAttribute("aria-current"));
    const title = (_a = TITLES[a]) != null ? _a : "Page introuvable";
    $("#crumb").textContent = title;
    document.title = `${title} | Administration PIXEL PLAY`;
    view.dataset.form = "";
    try {
      if (a === "") await dashboard(view);
      else if (a === "produits") await (b ? productForm(view, b, go) : productList(view, go));
      else if (a === "stocks") await inventory(view);
      else if (a === "categories") await categories(view);
      else if (a === "commandes") orders(view);
      else if (a === "utilisateurs") users(view, session);
      else if (a === "demandes") await (b ? requestDetail(view, b, go) : requestList(view));
      else if (a === "parametres") await settings(view, go);
      else mount(view, html`<h1>Page introuvable</h1><p class="mt-3"><a class="btn" href="#/">Tableau de bord</a></p>`);
    } catch (e) {
      console.error(e);
      mount(view, html`<div class="notice error" role="alert">Impossible d'afficher cette page : ${e.message}</div>`);
    }
    badge();
    if (!unsub) unsub = subscribe(({ external }) => {
      var _a2;
      if (external && !((_a2 = $("#view")) == null ? void 0 : _a2.dataset.form)) render();
      else badge();
    });
  }
  if (!isPersistent()) setTimeout(() => toast("Stockage du navigateur indisponible : les modifications seront perdues \xE0 la fermeture de l'onglet.", "error"), 500);
  window.addEventListener("hashchange", () => {
    var _a, _b;
    $("#notif") && ($("#notif").hidden = true);
    (_a = $("#bell")) == null ? void 0 : _a.setAttribute("aria-expanded", "false");
    render();
    (_b = $("#view")) == null ? void 0 : _b.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  initTheme();
  render();
})();
