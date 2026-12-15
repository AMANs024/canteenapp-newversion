// Shared helpers (not a route). Storage, PayU hashing, UPI details, order finalisation.
const crypto = require("crypto");
const R = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const T = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const mem = {};
const redis = async cmd => (await (await fetch(R, {method: "POST", headers: {Authorization: "Bearer " + T}, body: JSON.stringify(cmd)})).json()).result;
const rd = async k => { if (!R) return mem[k] ?? null; const v = await redis(["GET", k]); return v ? JSON.parse(v) : null; };
const wr = async (k, v) => { if (!R) { mem[k] = v; return; } await redis(["SET", k, JSON.stringify(v)]); };
const day = t => new Date(t + 19800000).toISOString().slice(0, 10); // IST day
const sha = s => crypto.createHash("sha512").update(s).digest("hex");
// PayU: defaults are PayU's public sandbox credentials (test mode, no real money).
const PK = process.env.PAYU_KEY || "gtKFFx", PS = process.env.PAYU_SALT || "eCwWELxi";
const PENV = process.env.PAYU_ENV === "live" ? "live" : "test";
const PURL = PENV === "live" ? "https://secure.payu.in/_payment" : "https://test.payu.in/_payment";
const UPI = {vpa: process.env.UPI_ID || "amanshaikh91722@oksbi", name: process.env.UPI_NAME || "Aman Shaikh"};
function finalize(orders, o, pay) {
  if (o.paid) return;
  o.pay = pay; o.tok = 100 + orders.filter(x => x.paid).length + 1;
  o.bill = "INV-" + day(Date.now()).replace(/-/g, "") + "-" + o.tok;
  o.pt = Math.floor(o.total / 10); o.paid = true; o.status = "Placed"; o.t = Date.now();
}
module.exports = {rd, wr, day, sha, PK, PS, PENV, PURL, UPI, finalize};
