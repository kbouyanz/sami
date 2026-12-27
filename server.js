const http = require("http");
const fs = require("fs/promises");
const path = require("path");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const PRODUCTS_FILE = path.join(ROOT, "data", "products.json");
const ORDERS_FILE = path.join(ROOT, "data", "orders.json");

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, "utf8"));
}

async function writeJson(file, value) {
  await fs.writeFile(file, JSON.stringify(value, null, 2), "utf8");
}

function send(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(value));
}

async function readBody(req) {
  let body = "";
  for await (const chunk of req) body += chunk;
  if (!body) return {};
  try { return JSON.parse(body); } catch { throw new Error("JSON invalide"); }
}

function validSession(req) {
  const session = req.headers["x-session-id"];
  return typeof session === "string" && /^[a-zA-Z0-9_-]{8,80}$/.test(session) ? session : null;
}

const carts = new Map();

async function handleApi(req, res, url) {
  const products = await readJson(PRODUCTS_FILE);

  if (req.method === "GET" && url.pathname === "/api/products") {
    return send(res, 200, { products });
  }

  if (req.method === "GET" && url.pathname === "/api/health") {
    return send(res, 200, { ok: true, service: "NOVA API" });
  }

  const session = validSession(req);
  if (!session) return send(res, 400, { error: "Identifiant de session requis" });

  if (req.method === "GET" && url.pathname === "/api/cart") {
    const cart = carts.get(session) || [];
    return send(res, 200, { cart });
  }

  if (req.method === "POST" && url.pathname === "/api/cart") {
    const body = await readBody(req);
    const productId = Number(body.productId);
    const quantity = Math.max(1, Math.min(10, Number(body.quantity) || 1));
    const product = products.find(item => item.id === productId);
    if (!product) return send(res, 404, { error: "Produit introuvable" });

    const cart = carts.get(session) || [];
    const existing = cart.find(item => item.productId === productId);
    const nextQuantity = existing ? existing.quantity + quantity : quantity;
    if (nextQuantity > product.stock) return send(res, 409, { error: "Stock insuffisant" });

    if (existing) existing.quantity = nextQuantity;
    else cart.push({ productId, quantity });
    carts.set(session, cart);
    return send(res, 200, { cart });
  }

  if (req.method === "PUT" && url.pathname === "/api/cart") {
    const body = await readBody(req);
    const productId = Number(body.productId);
    const quantity = Number(body.quantity);
    const cart = carts.get(session) || [];
    const product = products.find(item => item.id === productId);
    if (!product) return send(res, 404, { error: "Produit introuvable" });

    if (quantity <= 0) carts.set(session, cart.filter(item => item.productId !== productId));
    else {
      if (quantity > product.stock) return send(res, 409, { error: "Stock insuffisant" });
      const existing = cart.find(item => item.productId === productId);
      if (existing) existing.quantity = quantity;
    }
    return send(res, 200, { cart: carts.get(session) || [] });
  }

  if (req.method === "DELETE" && url.pathname === "/api/cart") {
    carts.set(session, []);
    return send(res, 200, { cart: [] });
  }

  if (req.method === "POST" && url.pathname === "/api/checkout") {
    const body = await readBody(req);
    const cart = carts.get(session) || [];
    if (!cart.length) return send(res, 400, { error: "Votre panier est vide" });

    const customer = body.customer || {};
    if (!customer.name || !customer.email) return send(res, 400, { error: "Nom et adresse email requis" });

    const items = [];
    let total = 0;
    for (const entry of cart) {
      const product = products.find(item => item.id === entry.productId);
      if (!product || entry.quantity > product.stock) return send(res, 409, { error: `Stock insuffisant pour ${product?.name || "ce produit"}` });
      product.stock -= entry.quantity;
      total += product.price * entry.quantity;
      items.push({ productId: product.id, name: product.name, unitPrice: product.price, quantity: entry.quantity });
    }

    await writeJson(PRODUCTS_FILE, products);
    const orders = await readJson(ORDERS_FILE);
    const order = {
      id: `NOVA-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      customer: { name: String(customer.name).trim(), email: String(customer.email).trim() },
      items,
      total,
      status: "confirmée"
    };
    orders.push(order);
    await writeJson(ORDERS_FILE, orders);
    carts.set(session, []);
    return send(res, 201, { order });
  }

  return send(res, 404, { error: "Route introuvable" });
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon"
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);

    const requested = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
    const filePath = path.resolve(ROOT, requested);
    if (!filePath.startsWith(ROOT + path.sep)) return send(res, 403, { error: "Accès interdit" });

    const data = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(data);
  } catch (error) {
    if (error.code === "ENOENT") {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Page introuvable");
    } else {
      console.error(error);
      send(res, 500, { error: "Erreur serveur" });
    }
  }
});

server.listen(PORT, () => console.log(`NOVA démarrée sur http://localhost:${PORT}`));
