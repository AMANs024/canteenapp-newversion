// PayU success/failure callback (PayU POSTs here). Verifies the response hash before marking an order paid.
const L = require("./_lib");
module.exports = async (req, res) => {
  const b = req.body && typeof req.body === "object" ? req.body : {};
  let ok = false;
  try {
    const orders = (await L.rd("orders")) || [], o = orders.find(x => x.id === b.txnid);
    const parts = [L.PS, b.status]; for (let n = 10; n >= 1; n--) parts.push(b["udf" + n] || "");
    parts.push(b.email, b.firstname, b.productinfo, b.amount, b.txnid, L.PK);
    let s = parts.join("|"); if (b.additionalCharges) s = b.additionalCharges + "|" + s;
    const valid = L.sha(s) === String(b.hash || "").toLowerCase();
    if (o && valid && b.status === "success" && Number(b.amount).toFixed(2) === o.total.toFixed(2)) {
      L.finalize(orders, o, "PayU · " + (b.mihpayid || "ref")); await L.wr("orders", orders); ok = true;
    }
  } catch (e) {}
  res.writeHead(303, {Location: "/?pay=" + (ok ? "ok" : "fail") + "&id=" + encodeURIComponent(b.txnid || "")}); res.end();
};
