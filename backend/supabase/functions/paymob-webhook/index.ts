// Supabase Edge Function: Paymob "transaction processed" callback.
// Verifies the HMAC before trusting anything, then marks the order paid.
//
// Env: PAYMOB_HMAC_SECRET (from the Paymob dashboard, Settings > Account info)
//
// The HMAC is SHA-512 over these fields of `obj`, concatenated in this exact order.
// Check the list against Paymob's current docs before going live.
const FIELDS = [
  "amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id",
  "integration_id", "is_3d_secure", "is_auth", "is_capture", "is_refunded", "is_standalone_payment",
  "is_voided", "order.id", "owner", "pending", "source_data.pan", "source_data.sub_type",
  "source_data.type", "success",
];

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const hmac = url.searchParams.get("hmac") || "";
  const payload = await req.json().catch(() => null);
  const obj = payload?.obj;
  if (!obj) return new Response("bad", { status: 400 });

  const get = (path: string) => path.split(".").reduce((v: any, k) => (v == null ? v : v[k]), obj);
  const msg = FIELDS.map((f) => String(get(f) ?? "")).join("");
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(Deno.env.get("PAYMOB_HMAC_SECRET")),
    { name: "HMAC", hash: "SHA-512" }, false, ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg)));
  const hex = [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex !== hmac.toLowerCase()) return new Response("invalid hmac", { status: 401 });

  if (obj.success === true && obj.pending === false) {
    // TODO (with the database): mark order obj.order.merchant_order_id / special_reference as paid,
    // create the subscription, and send the welcome message with the month's pack link.
    console.log("paid", obj.id, obj.amount_cents);
  }
  return new Response("ok");
});
