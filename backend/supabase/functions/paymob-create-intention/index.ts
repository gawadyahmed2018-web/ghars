// Supabase Edge Function: creates a Paymob payment intention and returns its client_secret.
// The secret key never reaches the browser. Prices are decided here, not by the page.
//
// Env (supabase secrets set ...):
//   PAYMOB_SECRET_KEY      egy_sk_test_... (test) or egy_sk_live_... (live)
//   PAYMOB_CARD_ID         integration id for cards
//   PAYMOB_WALLET_ID       integration id for mobile wallets
//   PAYMOB_KIOSK_ID        integration id for Fawry/Aman kiosk (optional)
//   SITE_URL               e.g. https://gawadyahmed2018-web.github.io/ghars/
//   WEBHOOK_URL            the public URL of the paymob-webhook function

// m/y = one child (monthly/yearly), fm/fy = family plan up to 3 kids.
// "first" = what is charged now (launch offer on the first month).
const PLANS: Record<string, { name: string; first: number }> = {
  m: { name: "Ghars child plan - first month", first: 99 },
  y: { name: "Ghars child plan - yearly", first: 1490 },
  fm: { name: "Ghars family plan - first month", first: 149 },
  fy: { name: "Ghars family plan - yearly", first: 1990 },
};
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const o = await req.json();
    const plan = PLANS[o.plan];
    if (!plan) return json({ error: "plan" }, 400);
    if (!/^01[0125]\d{8}$/.test(String(o.phone || ""))) return json({ error: "phone" }, 400);
    if (!/^\S+@\S+\.\S+$/.test(String(o.email || ""))) return json({ error: "email" }, 400);

    const methodId = {
      card: Deno.env.get("PAYMOB_CARD_ID"),
      wallet: Deno.env.get("PAYMOB_WALLET_ID"),
      kiosk: Deno.env.get("PAYMOB_KIOSK_ID"),
    }[o.method as "card" | "wallet" | "kiosk"];
    if (!methodId) return json({ error: "method" }, 400);

    const items = [{ name: plan.name, amount: plan.first * 100, description: `age ${o.age}`, quantity: 1 }];
    const amount = items.reduce((s, i) => s + i.amount * i.quantity, 0);

    const [first, ...rest] = String(o.name || "Ghars").trim().split(/\s+/);
    const ref = `GH-${Date.now()}`;
    const body = {
      amount,
      currency: "EGP",
      payment_methods: [Number(methodId)],
      items,
      billing_data: {
        first_name: first || "NA", last_name: rest.join(" ") || "NA",
        phone_number: o.phone, email: o.email, country: "EG",
        apartment: "NA", floor: "NA", street: "NA", building: "NA", city: "NA", state: "NA",
      },
      special_reference: ref,
      extras: { plan: o.plan, age: o.age },
      notification_url: Deno.env.get("WEBHOOK_URL"),
      redirection_url: Deno.env.get("SITE_URL"),
    };

    const r = await fetch("https://accept.paymob.com/v1/intention/", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Token ${Deno.env.get("PAYMOB_SECRET_KEY")}` },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (!r.ok || !j.client_secret) return json({ error: "paymob", detail: j }, 502);
    // TODO (with the database): save {ref, plan, email, phone, age, status:'pending'} here.
    return json({ client_secret: j.client_secret, ref });
  } catch (_e) {
    return json({ error: "server" }, 500);
  }
});

function json(b: unknown, status = 200) {
  return new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
}
