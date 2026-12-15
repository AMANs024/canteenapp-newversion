// Single serverless API: menu, slots, orders, UPI QR confirmation flow, PayU hash, host actions.
const L = require("./_lib");
const MENU = [
 {id:1,n:"Pune Misal Pav",p:60,c:"Breakfast",e:"🍛",d:"Spicy sprouted usal, farsan & 2 pav",t:"4m",a:"Gluten",sp:1},
 {id:2,n:"Kanda Poha",p:25,c:"Breakfast",e:"🍚",d:"With sev & lemon",t:"3m",a:"Peanuts"},
 {id:3,n:"Cutting Chai",p:15,c:"Beverages",e:"☕",d:"Ginger & cardamom",t:"2m",a:"Dairy"},
 {id:4,n:"Vada Pav",p:20,c:"Snacks",e:"🍔",d:"Freshly fried at 10:15 AM",t:"3m",a:"Gluten"},
 {id:5,n:"Punjabi Samosa",p:20,c:"Snacks",e:"🥟",d:"Crispy, with chutney",t:"4m",a:"Gluten"},
 {id:6,n:"Grilled Veg Sandwich",p:45,c:"Fast Food",e:"🥪",d:"Cheese & green chutney",t:"5m",a:"Gluten, Dairy"},
 {id:7,n:"Veg Thali",p:90,c:"Meals",e:"🍱",d:"Roti, sabzi, dal, rice",t:"6m",a:"Gluten, Dairy"},
 {id:8,n:"Chole Bhature",p:70,c:"Meals",e:"🫓",d:"Spicy chole, 2 bhature",t:"6m",a:"Gluten"},
 {id:9,n:"Masala Dosa",p:55,c:"Meals",e:"🥞",d:"With sambar & chutney",t:"6m",a:""},
 {id:10,n:"Veg Burger",p:40,c:"Fast Food",e:"🍔",d:"Aloo tikki burger",t:"5m",a:"Gluten"},
 {id:11,n:"Cold Coffee",p:40,c:"Beverages",e:"🧋",d:"Thick & chilled",t:"3m",a:"Dairy"},
 {id:12,n:"Lemon Soda",p:25,c:"Beverages",e:"🥤",d:"Sweet or salted",t:"2m",a:""},
 {id:99,n:"Test Item",p:1,c:"Snacks",e:"🍴",d:"Use this to test payments (₹1)",t:"1m",a:""}];
const SLOTS = [
 {id:"m",n:"Morning Break",t:"10:30 AM – 10:45 AM",cap:40,cut:"10:25 AM",w:"2–3 mins"},
 {id:"l",n:"Lunch Break",t:"1:00 PM – 1:30 PM",cap:60,cut:"12:55 PM",w:"5–7 mins"},
 {id:"e",n:"Evening Break",t:"3:30 PM – 3:45 PM",cap:45,cut:"3:25 PM",w:"2–3 mins"}];
const FLOW = ["Placed", "Preparing", "Ready", "Collected"];

module.exports = async (req, res) => {
  const PIN = process.env.HOST_PIN || "2026";
  let b = req.body || {}; if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  const a = (req.query && req.query.a) || b.a, J = (o, s = 200) => res.status(s).json(o);
  try {
    const off = (await L.rd("off")) || [], orders = (await L.rd("orders")) || [];
    const menu = () => MENU.map(m => ({...m, off: off.includes(m.id)}));
    const find = () => orders.find(x => x.id === b.id);
    if (a === "menu") return J({menu: menu(), payu: L.PENV, upi: L.UPI});
    if (a === "slots") return J({slots: SLOTS.map(s => ({...s, left: Math.max(0, s.cap - orders.filter(o => o.paid && o.slot === s.id && L.day(o.t) === L.day(Date.now())).length)}))});
    if (a === "create") {
      const items = (b.items || []).map(i => { const m = MENU.find(x => x.id == i.id); return m && !off.includes(m.id) && i.q > 0 ? {n: m.n, p: m.p, q: Math.min(i.q | 0, 20)} : null; }).filter(Boolean);
      const sl = SLOTS.find(s => s.id === b.slot);
      if (!items.length || !b.name || !sl) return J({error: "Invalid order"}, 400);
      const sub = items.reduce((t, i) => t + i.p * i.q, 0), total = sub + 5, id = "o" + Date.now() + (Math.random() * 1e3 | 0);
      orders.push({id, name: String(b.name).slice(0, 60), roll: String(b.roll || "").slice(0, 30), slot: sl.id, slotName: sl.n + " · " + sl.t, items, sub, eco: 5, total, paid: false, status: "Pending", t: Date.now()});
      await L.wr("orders", orders.slice(-500));
      return J({id, total, upi: L.UPI});
    }
    if (a === "payu") {
      const o = find(); if (!o || o.paid) return J({error: "Order not found"}, 404);
      const base = "https://" + req.headers.host, amount = o.total.toFixed(2);
      const fn = (o.name.replace(/[^A-Za-z0-9 ]/g, "").trim() || "Student").slice(0, 30);
      const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email || "") ? b.email : "student@pccoer.edu";
      const phone = /^\d{10}$/.test(b.phone || "") ? b.phone : "9999999999";
      const f = {key: L.PK, txnid: o.id, amount, productinfo: "Canteen order", firstname: fn, email, phone, surl: base + "/api/payu", furl: base + "/api/payu"};
      f.hash = L.sha([f.key, f.txnid, f.amount, f.productinfo, f.firstname, f.email, "", "", "", "", "", "", "", "", "", "", L.PS].join("|"));
      return J({url: L.PURL, fields: f});
    }
    if (a === "utr") {
      const o = find(); if (!o || o.paid) return J({error: "Order not found"}, 404);
      const u = String(b.utr || "").trim();
      if (!/^\d{12}$/.test(u)) return J({error: "Enter a valid 12-digit UTR"}, 400);
      if (orders.some(x => x.id !== o.id && x.utr === u)) return J({error: "This UTR was already used for another order"}, 400);
      o.utr = u; o.status = "Verifying"; await L.wr("orders", orders); return J({ok: 1});
    }
    if (a === "mine") return J({orders: orders.filter(o => o.status !== "Pending" && (b.ids || []).includes(o.id))});
    if (b.pin !== PIN) return J({error: "Wrong PIN"}, 401);
    if (a === "host") return J({orders: orders.filter(o => o.paid), pending: orders.filter(o => o.status === "Verifying"), menu: menu()});
    if (a === "confirm") { const o = find(); if (o && o.status === "Verifying") { L.finalize(orders, o, "UPI QR · UTR " + o.utr); await L.wr("orders", orders); } return J({ok: 1}); }
    if (a === "reject") { const o = find(); if (o && !o.paid) { o.status = "Rejected"; await L.wr("orders", orders); } return J({ok: 1}); }
    if (a === "adv") { const o = find(); if (o && o.paid && FLOW.indexOf(o.status) < 3) { o.status = FLOW[FLOW.indexOf(o.status) + 1]; await L.wr("orders", orders); } return J({ok: 1}); }
    if (a === "stock") { const i = off.indexOf(b.id); i < 0 ? off.push(b.id) : off.splice(i, 1); await L.wr("off", off); return J({ok: 1}); }
    if (a === "reset") { await L.wr("orders", []); return J({ok: 1}); }
    return J({error: "Unknown action"}, 400);
  } catch (e) { return J({error: "Server error"}, 500); }
};
