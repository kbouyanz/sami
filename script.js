let products = [];
let activeCategory = "Tous";
let cart = [];

let sessionId = localStorage.getItem("nova-session-id");
if (!sessionId) {
  sessionId = `nova-${crypto.randomUUID().replaceAll("-", "")}`;
  localStorage.setItem("nova-session-id", sessionId);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Session-Id": sessionId,
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Erreur serveur");
  return data;
}

const productGrid = document.getElementById("productGrid");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const searchWrap = document.getElementById("searchWrap");
const cartPanel = document.getElementById("cartPanel");
const overlay = document.getElementById("overlay");
const cartItems = document.getElementById("cartItems");
const cartCount = document.getElementById("cartCount");
const cartTotal = document.getElementById("cartTotal");
const toast = document.getElementById("toast");

function formatPrice(price) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(price);
}

function renderProducts() {
  const query = searchInput.value.trim().toLowerCase();
  const filtered = products.filter(product => {
    const matchesCategory = activeCategory === "Tous" || product.category === activeCategory;
    const matchesSearch = product.name.toLowerCase().includes(query) || product.category.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  productGrid.innerHTML = filtered.map(product => `
    <article class="product-card">
      <div class="product-image" style="--card-bg:${product.bg}">
        <span class="product-tag">${product.tag}</span>
        <button class="favorite" aria-label="Ajouter ${product.name} aux favoris" data-favorite="${product.id}">♡</button>
        <span class="product-art" aria-hidden="true">${product.icon}</span>
      </div>
      <div class="product-info">
        <span class="product-category">${product.category}</span>
        <strong class="product-name">${product.name}</strong>
        <span class="product-price">${formatPrice(product.price)}</span>
        <button class="add-btn" data-add="${product.id}">Ajouter au panier</button>
      </div>
    </article>
  `).join("");
  emptyState.hidden = filtered.length !== 0;
}

function openCart() {
  cartPanel.classList.add("open");
  overlay.classList.add("open");
  cartPanel.setAttribute("aria-hidden", "false");
}

function closeCart() {
  cartPanel.classList.remove("open");
  overlay.classList.remove("open");
  cartPanel.setAttribute("aria-hidden", "true");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 1800);
}

async function addToCart(id) {
  try {
    const data = await api("/api/cart", {
      method: "POST",
      body: JSON.stringify({ productId: id, quantity: 1 })
    });
    cart = data.cart;
    renderCart();
    showToast("Ajouté au panier");
  } catch (error) {
    showToast(error.message);
  }
}

async function changeQuantity(id, delta) {
  const item = cart.find(entry => entry.productId === id);
  if (!item) return;
  try {
    const data = await api("/api/cart", {
      method: "PUT",
      body: JSON.stringify({ productId: id, quantity: item.quantity + delta })
    });
    cart = data.cart;
    renderCart();
  } catch (error) {
    showToast(error.message);
  }
}

function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => {
    const product = products.find(entry => entry.id === item.productId);
    return product ? sum + product.price * item.quantity : sum;
  }, 0);

  cartCount.textContent = count;
  cartTotal.textContent = formatPrice(total);

  if (!cart.length) {
    cartItems.innerHTML = '<p class="cart-empty">Votre panier est vide.</p>';
    return;
  }

  cartItems.innerHTML = cart.map(item => {
    const product = products.find(entry => entry.id === item.productId);
    if (!product) return "";
    return `
      <div class="cart-item">
        <div class="cart-thumb" style="--thumb-bg:${product.thumb}" aria-hidden="true">${product.icon}</div>
        <div>
          <div class="cart-item-name">${product.name}</div>
          <div class="cart-item-meta">${product.category}</div>
          <div class="quantity">
            <button aria-label="Retirer une unité" data-minus="${product.id}">−</button>
            <span>${item.quantity}</span>
            <button aria-label="Ajouter une unité" data-plus="${product.id}">+</button>
          </div>
        </div>
        <div class="cart-item-price">${formatPrice(product.price * item.quantity)}</div>
      </div>
    `;
  }).join("");
}

document.querySelectorAll(".category").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".category").forEach(category => category.classList.remove("active"));
    button.classList.add("active");
    activeCategory = button.dataset.category;
    renderProducts();
  });
});

searchInput.addEventListener("input", renderProducts);
productGrid.addEventListener("click", event => {
  const addButton = event.target.closest("[data-add]");
  const favoriteButton = event.target.closest("[data-favorite]");
  if (addButton) addToCart(Number(addButton.dataset.add));
  if (favoriteButton) {
    favoriteButton.classList.toggle("active");
    favoriteButton.textContent = favoriteButton.classList.contains("active") ? "♥" : "♡";
  }
});

cartItems.addEventListener("click", event => {
  const minus = event.target.closest("[data-minus]");
  const plus = event.target.closest("[data-plus]");
  if (minus) changeQuantity(Number(minus.dataset.minus), -1);
  if (plus) changeQuantity(Number(plus.dataset.plus), 1);
});

document.getElementById("cartToggle").addEventListener("click", openCart);
document.getElementById("cartClose").addEventListener("click", closeCart);
overlay.addEventListener("click", closeCart);
document.getElementById("searchToggle").addEventListener("click", () => {
  searchWrap.classList.toggle("open");
  if (searchWrap.classList.contains("open") && window.innerWidth <= 620) searchInput.focus();
  else if (window.innerWidth > 620) searchInput.focus();
});
document.getElementById("checkoutBtn").addEventListener("click", async () => {
  if (!cart.length) {
    showToast("Votre panier est vide");
    return;
  }

  const name = window.prompt("Nom complet pour la commande :");
  if (!name) return;
  const email = window.prompt("Adresse email :");
  if (!email) return;

  try {
    const data = await api("/api/checkout", {
      method: "POST",
      body: JSON.stringify({ customer: { name, email } })
    });
    cart = [];
    renderCart();
    showToast(`Commande ${data.order.id} confirmée`);
    await loadProducts();
  } catch (error) {
    showToast(error.message);
  }
});

async function loadProducts() {
  const data = await api("/api/products", { method: "GET" });
  products = data.products;
  renderProducts();
}

async function loadCart() {
  const data = await api("/api/cart", { method: "GET" });
  cart = data.cart;
  renderCart();
}

async function initialize() {
  try {
    await loadProducts();
    await loadCart();
  } catch (error) {
    showToast("Impossible de contacter le serveur");
  }
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeCart();
});

initialize();
