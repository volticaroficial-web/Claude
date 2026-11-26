const token = process.env.MP_ACCESS_TOKEN;
if (!token) { console.log("MP_ACCESS_TOKEN missing"); process.exit(1); }
const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({
    items: [{ id: "1", title: "Teste VoltiCar", quantity: 1, unit_price: 1.0, currency_id: "BRL" }],
    metadata: { test: true },
  }),
});
const data = await r.json();
console.log("status:", r.status, "id:", data.id, "init_point:", data.init_point);
