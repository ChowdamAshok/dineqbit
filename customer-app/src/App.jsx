import Legal from "./legal";
import History from "./history";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Search,
  X,
  Plus,
  Minus,
  ShoppingBag,
  UtensilsCrossed,
  ScanLine,
  ReceiptText,
  Gamepad2,
  Moon,
  Sun,
  User,
  Clock,
  Leaf,
  Flame,
  Tag,
  Gift,
  ChevronLeft,
  Trash2,
  Smartphone,
  Banknote,
  BellRing,
  Droplets,
  ChefHat,
  Download,
  PenLine,
  BookOpen,
  List as ListIcon,
  Timer,
  Ticket,
  Coins,
  LogOut,
  ArrowRight,
  Users,
  ShieldCheck,
} from "lucide-react";
import { call, money } from "./api";
import {
  TK,
  auth,
  ss,
  newRef,
  fmtMMSS,
  safeUrl,
  dq,
  eff,
  isStarter,
  emoji,
  NOTE_CHIPS,
} from "./session";
import {
  Toaster,
  ConfirmHost,
  confirmBox,
  toast,
  useTheme,
  Empty,
  Skeleton,
  PasswordInput,
  ForgotModal,
} from "./ui";
import { ScanPanel, ScanGate } from "./scan";
import { G2048, Sudoku, Snake, Ludo } from "./games";
import BookView from "./book";
import Flow, { FLOW } from "./flow";
import { receipt } from "./receipt";
import {
  Pic,
  VegDot,
  Stars,
  useFly,
  useLive,
  UpiQR,
  Welcome,
  Maintenance,
  NoteEditor,
  Loyalty,
  FeedbackBox,
  Reserve,
  Profile,
} from "./parts";

const RES = (() => {
  const q = new URLSearchParams(location.search);
  const r = (q.get("r") || "").toUpperCase();
  return q.get("reserve") && /^[A-Z0-9]{4,12}$/.test(r) ? r : "";
})();
if (RES) sessionStorage.setItem("dq_rest", RES);
const initTable = () => {
  const q = new URLSearchParams(location.search),
    t = q.get("table"),
    r = (q.get("r") || "").toUpperCase();
  if (t && r && /^\d{1,3}$/.test(t)) {
    sessionStorage.setItem("dq_table", t);
    sessionStorage.setItem("dq_rest", r);
    return t;
  }
  return sessionStorage.getItem("dq_rest")
    ? sessionStorage.getItem("dq_table") || ""
    : "";
};
const ACTIVE = ["NEW", "ACCEPTED", "PREPARING", "READY"];
const STEP = ["Received", "Preparing", "Ready", "Served"],
  IDX = { NEW: 0, ACCEPTED: 0, PREPARING: 1, READY: 2, SERVED: 3 };
const RANK = {
  READY: 0,
  PREPARING: 1,
  ACCEPTED: 2,
  NEW: 2,
  SERVED: 3,
  CANCELLED: 4,
};
const SORTS = [
  ["rec", "Recommended"],
  ["price-asc", "Price: low to high"],
  ["price-desc", "Price: high to low"],
  ["rating", "Top rated"],
  ["quick", "Quickest to prepare"],
];
const queueText = (o, a) =>
  o.status === "READY"
    ? "Ready — bringing it to your table"
    : ["NEW", "ACCEPTED"].includes(o.status)
      ? a > 0
        ? `${a} order${a > 1 ? "s" : ""} ahead of yours in the kitchen`
        : "You're next — the kitchen will start soon"
      : a > 0
        ? `Being prepared · ${a} earlier order${a > 1 ? "s" : ""} still cooking`
        : "Your food is being prepared now";

export default function App() {
  const [screen, setScreen] = useState("menu"),
    [menu, setMenu] = useState([]),
    [cart, setCart] = useState({}),
    [notes, setNotes] = useState({}),
    [orderNote, setOrderNote] = useState(""),
    [noteOpen, setNoteOpen] = useState({});
  const [cat, setCat] = useState("All"),
    [q, setQ] = useState(""),
    [vegOnly, setVegOnly] = useState(false),
    [sort, setSort] = useState("rec"),
    [view, setView] = useState("list");
  const [item, setItem] = useState(null),
    [qty, setQty] = useState(1),
    [itemNote, setItemNote] = useState(""),
    [order, setOrder] = useState(null),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [pay, setPay] = useState("upi");
  const [user, setUser] = useState(null),
    [end, setEnd] = useState(+ss("dq_end") || 0),
    [now, setNow] = useState(Date.now()),
    [ref, setRef] = useState(newRef);
  const [form, setForm] = useState({
      mode: "login",
      name: "",
      email: "",
      password: "",
    }),
    [tab, setTab] = useState("Games"),
    [board, setBoard] = useState([]),
    [game, setGame] = useState(null),
    [gk, setGk] = useState(0),
    [gmode, setGmode] = useState("");
  const [tcount, setTcount] = useState(0),
    [cfg, setCfg] = useState({
      upi: "",
      name: "",
      loyaltyGoal: 0,
      coupons: false,
    }),
    [utr, setUtr] = useState(""),
    [loaded, setLoaded] = useState(false),
    [minDone, setMin] = useState(false),
    [table, setTableS] = useState(initTable);
  const [reqs, setReqs] = useState([]),
    [promos, setPromos] = useState([]),
    [orders, setOrders] = useState([]),
    [fb, setFb] = useState({}),
    [reviews, setReviews] = useState([]),
    [coinsUsed, setCoinsUsed] = useState(0),
    [gone, setGone] = useState(false);
  const [prep, setPrep] = useState(null),
    [coupon, setCoupon] = useState(null),
    [cInput, setCInput] = useState(""),
    [offers, setOffers] = useState([]),
    [freeId, setFreeId] = useState(null),
    [osort, setOsort] = useState("new"),
    [maint, setMaint] = useState("");
  const [forgot, setForgot] = useState(false);
  const [theme, flipTheme] = useTheme(
    "dq_theme",
    matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  );
  const { cartRef, fly, bump } = useFly();
  const left = end ? Math.max(0, Math.round((end - now) / 1000)) : 0,
    active = left > 0;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [tx, setTx] = useState(null),
    txBusy = useRef(false);
  /** Switching pages: a coloured liquid pours up over the screen, the page changes underneath, then it drains away. */
  const go = (s) => {
    setErr("");
    if (s === screenRef.current) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (txBusy.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setScreen(s);
      window.scrollTo({ top: 0 });
      return;
    }
    txBusy.current = true;
    setTx({ phase: "cover", ...(FLOW[s] || FLOW.menu) });
    setTimeout(() => {
      setScreen(s);
      window.scrollTo({ top: 0 });
      setTx((t) => t && { ...t, phase: "reveal" });
    }, 390);
    setTimeout(() => {
      setTx(null);
      txBusy.current = false;
    }, 830);
  };

  useEffect(() => {
    const h = (e) => setMaint(e.detail || " ");
    window.addEventListener("dq-maint", h);
    return () => window.removeEventListener("dq-maint", h);
  }, []);
  useEffect(() => {
    if (RES) return;
    call("/api/menu")
      .then((m) => {
        setMenu(m);
        setLoaded(true);
      })
      .catch((e) => {
        setErr("Cannot reach the server: " + e.message);
        setLoaded(true);
      });
  }, []);
  useEffect(() => {
    if (RES) return;
    call("/api/tables")
      .then((r) => setTcount(r.count))
      .catch(() => {});
    call("/api/config")
      .then((c) => {
        setCfg(c);
        document.title = c.name || "DineQbit";
        if (!c.upi) setPay("cash");
      })
      .catch((e) => {
        setPay("cash");
        if (/restaurant/i.test(e.message)) {
          sessionStorage.removeItem("dq_rest");
          sessionStorage.removeItem("dq_table");
          setTableS("");
        }
      });
  }, []);
  useEffect(() => {
    if (RES) return;
    const t = localStorage.getItem(TK());
    if (t)
      call("/api/customers/me", auth())
        .then(setUser)
        .catch(() => localStorage.removeItem(TK()));
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setMin(true), 1700);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (loaded && minDone) {
      const t = setTimeout(() => setGone(true), 600);
      return () => clearTimeout(t);
    }
  }, [loaded, minDone]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), end ? 1000 : 20000);
    return () => clearInterval(t);
  }, [end]);
  useEffect(() => {
    if (end && left === 0) setScreen("expired");
  }, [end, left]);
  useEffect(() => {
    if (table && !RES) {
      call("/api/promos")
        .then(setPromos)
        .catch(() => {});
    }
  }, [table]);
  useEffect(() => {
    if (table && cfg.coupons)
      call("/api/coupons/public")
        .then(setOffers)
        .catch(() => {});
  }, [table, cfg.coupons]);
  useEffect(() => {
    if (!table || RES) return;
    const f = () =>
      call("/api/prep-time")
        .then(setPrep)
        .catch(() => {});
    f();
    const t = setInterval(f, 60000);
    return () => clearInterval(t);
  }, [table]);
  useEffect(() => {
    if (table && screen === "menu")
      call("/api/feedback/summary")
        .then(setFb)
        .catch(() => {});
  }, [table, screen]);
  useEffect(() => {
    if (screen === "item" && item) {
      setReviews([]);
      call("/api/feedback/dish/" + item.id)
        .then(setReviews)
        .catch(() => {});
    }
  }, [screen, item]);
  useEffect(() => {
    if (screen !== "track" || !table) return;
    const f = () =>
      call("/api/requests/open?table=" + table)
        .then(setReqs)
        .catch(() => {});
    f();
    const t = setInterval(f, 8000);
    return () => clearInterval(t);
  }, [screen, table]);
  useEffect(() => {
    if (screen === "games" && tab === "Leaderboard")
      call("/api/leaderboard")
        .then(setBoard)
        .catch(() => {});
  }, [screen, tab]);

  const orderSig = useRef("");
  const refresh = async () => {
    const list = JSON.parse(ss("dq_orders") || "[]");
    if (!list.length) {
      setOrders([]);
      return;
    }
    try {
      const r = await call(
        "/api/orders/track?refs=" + list.map((x) => x.ref).join(","),
      );
      const sg = JSON.stringify(r);
      if (sg !== orderSig.current) {
        orderSig.current = sg;
        setOrders(r);
        if (r.length) setOrder(r[0].order);
      }
    } catch {}
    if (screen === "track" && table)
      call("/api/requests/open?table=" + table)
        .then(setReqs)
        .catch(() => {});
  };
  const refreshRef = useRef();
  refreshRef.current = refresh;
  useEffect(() => {
    if (!RES) refreshRef.current();
  }, []);
  useLive(
    sessionStorage.getItem("dq_rest") || "",
    orders.some((x) => ACTIVE.includes(x.order.status)),
    refreshRef,
  );

  /* ---------- derived menu + cart ---------- */
  const qq = q.trim().toLowerCase();
  const matches = (m) =>
    (!vegOnly || m.veg === true) &&
    (!qq ||
      m.name.toLowerCase().includes(qq) ||
      (m.category || "").toLowerCase().includes(qq) ||
      (m.description || "").toLowerCase().includes(qq));
  const cats = useMemo(() => {
    const c = {};
    menu
      .filter(matches)
      .forEach((m) => (c[m.category] = (c[m.category] || 0) + 1));
    return c;
  }, [menu, qq, vegOnly]);
  const shown = useMemo(() => {
    const l = menu.filter(
      (m) => (cat === "All" || m.category === cat) && matches(m),
    );
    const by = {
      "price-asc": (a, b) => eff(a) - eff(b),
      "price-desc": (a, b) => eff(b) - eff(a),
      rating: (a, b) => (fb[b.id]?.avg || 0) - (fb[a.id]?.avg || 0),
      quick: (a, b) => (a.prepMinutes || 999) - (b.prepMinutes || 999),
    }[sort];
    return by ? [...l].sort(by) : l;
  }, [menu, cat, qq, vegOnly, sort, fb]);
  const hasVeg = menu.some((m) => m.veg != null);
  const lines = menu.filter((m) => cart[m.id]),
    count = Object.values(cart).reduce((a, b) => a + b, 0);
  const starters = lines.filter(isStarter),
    freeLine =
      freeId && cart[freeId] ? menu.find((m) => m.id === freeId) : null,
    freeDisc = freeLine ? eff(freeLine) : 0;
  const sub = lines.reduce((s, m) => s + eff(m) * cart[m.id], 0) - freeDisc,
    gst = Math.round(sub * 0.05),
    cdisc = coupon ? Math.min(coupon.discount, sub) : 0,
    total = Math.max(0, sub + gst - cdisc);
  const maxC = 0,
    cuse = 0;
  useEffect(() => {
    if (freeId && !cart[freeId]) setFreeId(null);
  }, [cart, freeId]);
  useEffect(() => {
    // keep the coupon honest when the cart changes
    if (!coupon) return;
    if (!lines.length) {
      setCoupon(null);
      return;
    }
    call("/api/coupons/validate", {
      method: "POST",
      body: JSON.stringify({ code: coupon.code, subtotal: sub }),
      ...auth(),
    })
      .then((r) => {
        if (r.discount !== coupon.discount)
          setCoupon({ code: r.code, title: r.title, discount: r.discount });
      })
      .catch((e) => {
        toast.err(e.message);
        setCoupon(null);
      });
  }, [sub, coupon?.code]);

  const add = (id, d, el) => {
    const m = menu.find((x) => x.id === id);
    if (d > 0 && el) fly(el, m);
    else if (d > 0) fly(null, m);
    setCart((c) => {
      const n = (c[id] || 0) + d,
        x = { ...c };
      n > 0 ? (x[id] = n) : delete x[id];
      return x;
    });
  };
  const applyCoupon = async (code) => {
    setErr("");
    try {
      const r = await call("/api/coupons/validate", {
        method: "POST",
        body: JSON.stringify({ code, subtotal: sub }),
        ...auth(),
      });
      setCoupon({ code: r.code, title: r.title, discount: r.discount });
      setCInput("");
      toast("Coupon applied — you save " + money(r.discount));
    } catch (e) {
      toast.err(e.message);
    }
  };
  const sendReq = async (type, oid) => {
    try {
      await call("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          tableNo: +table,
          type,
          orderId: oid ?? order?.id,
        }),
      });
      setReqs(await call("/api/requests/open?table=" + table));
      toast("Request sent — someone is on the way");
    } catch (e) {
      setErr(e.message);
    }
  };
  const claim = async (o) => {
    try {
      setUser(
        await call(`/api/orders/${o.id}/claim`, {
          method: "POST",
          body: JSON.stringify({ ref: o.clientRef }),
          ...auth(),
        }),
      );
      refreshRef.current();
    } catch {}
  };
  const place = async () => {
    setBusy(true);
    setErr("");
    try {
      const o = await call("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          tableNo: +table,
          clientRef: ref,
          payMethod: pay === "upi" ? "UPI" : "CASH",
          payRef: utr,
          coinsUsed: cuse,
          note: orderNote,
          couponCode: coupon?.code || "",
          freeItemId: freeLine ? freeLine.id : null,
          items: lines.map((m) => ({
            menuItemId: m.id,
            qty: cart[m.id],
            note: notes[m.id] || "",
          })),
        }),
        ...auth(),
      });
      const e = Date.now() + 20 * 60000;
      setUtr("");
      setCoinsUsed(0);
      setCoupon(null);
      setFreeId(null);
      setNotes({});
      setOrderNote("");
      ss("dq_order", o.id);
      ss(
        "dq_orders",
        JSON.stringify([
          ...JSON.parse(ss("dq_orders") || "[]"),
          { id: o.id, ref: o.clientRef },
        ]),
      );
      refreshRef.current();
      ss("dq_end", e);
      setEnd(e);
      setOrder(o);
      setCart({});
      setRef(newRef());
      if (user) {
        await claim(o);
        call("/api/customers/me", auth())
          .then(setUser)
          .catch(() => {});
      }
      go("success");
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };
  const login = async () => {
    setBusy(true);
    setErr("");
    try {
      const u = await call(
        form.mode === "login"
          ? "/api/customers/login"
          : "/api/customers/signup",
        { method: "POST", body: JSON.stringify(form) },
      );
      localStorage.setItem(TK(), u.token);
      setUser(u);
      for (const x of orders) if (!x.order.customerId) await claim(x.order);
      go(active ? "games" : order ? "track" : "menu");
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };
  const submit = async (g, score) => {
    try {
      const r = await call("/api/games/score", {
        method: "POST",
        body: JSON.stringify({ game: g, score }),
        ...auth(),
      });
      setUser((u) => ({ ...u, coins: r.coins }));
      return r.gained > 0 ? "Score saved" : "Score saved";
    } catch (e) {
      return e.message;
    }
  };
  const cancelOrder = async (o) => {
    if (
      !(await confirmBox(
        "Cancel this order? The kitchen has not started yet.",
        { title: "Cancel order", danger: true, ok: "Yes, cancel" },
      ))
    )
      return;
    try {
      await call("/api/orders/cancel", {
        method: "POST",
        body: JSON.stringify({ ref: o.clientRef }),
      });
      toast("Order cancelled");
      refreshRef.current();
    } catch (e) {
      toast.err(e.message);
    }
  };
  const switchTable = async (t) => {
    if (t.r === (sessionStorage.getItem("dq_rest") || "") && t.t === table) {
      go("menu");
      return;
    }
    if (
      !(await confirmBox(
        "Switch to table " +
          t.t +
          "? Your current cart and session will be cleared.",
        { title: "Switch table", ok: "Switch" },
      ))
    )
      return;
    sessionStorage.removeItem("dq_order");
    sessionStorage.removeItem("dq_orders");
    sessionStorage.removeItem("dq_end");
    sessionStorage.setItem("dq_table", t.t);
    sessionStorage.setItem("dq_rest", t.r);
    location.replace(location.pathname + "?r=" + t.r + "&table=" + t.t);
  };
  const rescan = () => {
    ss("dq_end", null);
    ss("dq_order", null);
    ss("dq_orders", null);
    setOrders([]);
    sessionStorage.removeItem("dq_table");
    sessionStorage.removeItem("dq_rest");
    history.replaceState(null, "", location.pathname);
    setTableS("");
    setCart({});
    setEnd(0);
    setOrder(null);
    setGame(null);
    go("menu");
  };

  /* ---------- small view helpers ---------- */
  const Stepper = ({ m, big }) =>
    !m.available ? (
      <span className="unavail">Unavailable</span>
    ) : cart[m.id] ? (
      <span
        className={"qty" + (big ? " lg" : "")}
        onClick={(e) => e.stopPropagation()}
      >
        <button aria-label="Remove one" onClick={() => add(m.id, -1)}>
          <Minus className="ico sm" />
        </button>
        <b key={cart[m.id]} className="bump">
          {cart[m.id]}
        </b>
        <button
          aria-label="Add one"
          onClick={(e) => add(m.id, 1, e.currentTarget)}
        >
          <Plus className="ico sm" />
        </button>
      </span>
    ) : (
      <button
        className="addbtn"
        onClick={(e) => {
          e.stopPropagation();
          add(m.id, 1, e.currentTarget);
        }}
      >
        <Plus className="ico sm" />
        Add
      </button>
    );
  const open = (m) => {
    setItem(m);
    setQty(cart[m.id] || 1);
    setItemNote(notes[m.id] || "");
    go("item");
  };
  const Err = () =>
    err ? (
      <p className="err-text" style={{ margin: "8px 0" }}>
        {err}
      </p>
    ) : null;
  const Back = ({ to = "menu", label = "Back" }) => (
    <button className="back" onClick={() => go(to)}>
      <ChevronLeft className="ico" />
      {label}
    </button>
  );
  const ov = !gone && (
    <Welcome name={cfg.name} table={table} done={loaded && minDone} />
  );
  const agoT = (t) => {
    const m = Math.max(0, Math.floor((now - new Date(t)) / 60000));
    return m < 1 ? "just now" : m + " min ago";
  };
  const rateBlock = (m) => {
    const f = fb[m.id];
    if (!f || !f.count) return null;
    return (
      <div className="rate">
        <Stars v={f.avg} />
        <b>{f.avg}</b>
        <span className="muted">({f.count})</span>
      </div>
    );
  };
  const meta = (m) => (
    <div className="dmeta">
      {m.prepMinutes > 0 && (
        <span>
          <Timer className="ico sm" />
          {m.prepMinutes} min
        </span>
      )}
      {rateBlock(m)}
    </div>
  );
  const sortOrders = (l) =>
    [...l].sort((a, b) =>
      osort === "old"
        ? a.order.id - b.order.id
        : osort === "status"
          ? RANK[a.order.status] - RANK[b.order.status] ||
            b.order.id - a.order.id
          : b.order.id - a.order.id,
    );
  const goal = cfg.loyaltyGoal || 0;

  if (maint)
    return (
      <>
        <Maintenance message={maint.trim()} />
        <Toaster />
      </>
    );
  if (RES)
    return (
      <>
        <Reserve />
        <Toaster />
      </>
    );
  if (!table)
    return (
      <>
        {ov}
        <ScanGate
          name={cfg.name}
          onFound={(t) => {
            sessionStorage.setItem("dq_table", t.t);
            sessionStorage.setItem("dq_rest", t.r);
            location.replace(location.pathname + "?r=" + t.r + "&table=" + t.t);
          }}
        />
        <Toaster />
      </>
    );
  if (tcount && !(+table >= 1 && +table <= tcount))
    return (
      <>
        {ov}
        <div className="shell gate page">
          <div className="gate-ic">
            <UtensilsCrossed />
          </div>
          <h2>Table {table} doesn't exist</h2>
          <p className="sub">
            This restaurant has tables 1 to {tcount}. Please scan the QR code on
            your table.
          </p>
          <button
            className="btn primary lg"
            onClick={() => {
              sessionStorage.removeItem("dq_table");
              sessionStorage.removeItem("dq_rest");
              history.replaceState(null, "", location.pathname);
              setTableS("");
            }}
          >
            Scan again
          </button>
        </div>
      </>
    );

  const offerStarters = menu.filter(
    (m) => isStarter(m) && m.offerPercent > 0 && m.available && !cart[m.id],
  );
  const activeOrders = sortOrders(
      orders.filter((x) => ACTIVE.includes(x.order.status)),
    ),
    doneOrders = sortOrders(
      orders.filter((x) => !ACTIVE.includes(x.order.status)),
    );
  let body;
  if (screen === "expired")
    body = (
      <Empty
        icon={Clock}
        title="Session ended"
        hint="Your 20-minute session has expired."
      >
        <button className="btn primary lg" onClick={rescan}>
          Scan the QR code again
        </button>
      </Empty>
    );
  else if (screen === "item" && item)
    body = (
      <div className="page">
        <Back />
        <div
          className="pic"
          style={{
            width: "100%",
            height: 230,
            fontSize: 110,
            borderRadius: 20,
          }}
        >
          {item.imageUrl ? (
            <img src={item.imageUrl} alt="" />
          ) : (
            emoji(item.name)
          )}
        </div>
        <div
          className="row between"
          style={{ marginTop: 16, alignItems: "flex-start" }}
        >
          <div>
            <h2 style={{ fontSize: 24 }}>{item.name}</h2>
            <div className="dmeta" style={{ marginTop: 4 }}>
              <VegDot veg={item.veg} />
              <span>{item.category}</span>
              {item.prepMinutes > 0 && (
                <span>
                  <Timer className="ico sm" />
                  About {item.prepMinutes} min
                </span>
              )}
              {rateBlock(item)}
            </div>
          </div>
          <div className="price" style={{ fontSize: 22, textAlign: "right" }}>
            {item.offerPercent > 0 && <s>{money(item.price)}</s>}
            {money(eff(item))}
            {item.offerPercent > 0 && (
              <div>
                <span className="offtag">{item.offerPercent}% off</span>
              </div>
            )}
          </div>
        </div>
        {item.description && (
          <p className="sub" style={{ marginTop: 10 }}>
            {item.description}
          </p>
        )}
        <div className="card pad col" style={{ marginTop: 16 }}>
          <div className="row between">
            <b className="row" style={{ gap: 8 }}>
              <PenLine className="ico sm" />
              Cooking instructions
            </b>
            <span className="muted" style={{ fontSize: 12.5 }}>
              Optional
            </span>
          </div>
          <NoteEditor
            value={itemNote}
            onChange={setItemNote}
            chips={NOTE_CHIPS}
          />
        </div>
        <div className="row" style={{ marginTop: 16, gap: 12 }}>
          <span className="qty lg">
            <button onClick={() => setQty(Math.max(1, qty - 1))}>
              <Minus className="ico" />
            </button>
            <b>{qty}</b>
            <button onClick={() => setQty(qty + 1)}>
              <Plus className="ico" />
            </button>
          </span>
          <button
            className="btn primary xl grow"
            disabled={!item.available}
            onClick={(e) => {
              if (!cart[item.id]) fly(e.currentTarget, item);
              setCart((c) => ({ ...c, [item.id]: qty }));
              setNotes((n) => ({ ...n, [item.id]: itemNote }));
              go("menu");
            }}
          >
            {item.available
              ? `Add to cart · ${money(eff(item) * qty)}`
              : "Unavailable"}
          </button>
        </div>
        <h3 className="sec" style={{ marginTop: 26 }}>
          Reviews
        </h3>
        {!reviews.length && (
          <p className="muted">
            No reviews yet — be the first after your order is served.
          </p>
        )}
        {reviews.map((v, i) => (
          <div key={i} className="card pad" style={{ marginBottom: 8 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <b>{v.name}</b>
              {v.rating > 0 && <Stars v={v.rating} />}
              {v.source === "STAFF" && (
                <span className="badge">Restaurant note</span>
              )}
            </div>
            {v.message && (
              <p className="sub" style={{ marginTop: 4 }}>
                {v.message}
              </p>
            )}
            {v.reply && (
              <div className="reply">
                <b>Reply from {cfg.name || "the restaurant"}</b>
                {v.reply}
              </div>
            )}
            <small className="muted">
              {new Date(v.createdAt).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
              })}
            </small>
          </div>
        ))}
      </div>
    );
  else if (screen === "cart")
    body = (
      <div className="page">
        <h2 style={{ fontSize: 24, marginBottom: 14 }}>Your cart</h2>
        {!lines.length ? (
          <Empty
            icon={ShoppingBag}
            title="Your cart is empty"
            hint="Add a few dishes from the menu to get started."
          >
            <button className="btn primary" onClick={() => go("menu")}>
              Browse the menu
            </button>
          </Empty>
        ) : (
          <div className="col" style={{ gap: 12 }}>
            {lines.map((m, i) => (
              <div key={m.id} className="line rise" style={{ "--i": i }}>
                <div
                  className="row"
                  style={{ alignItems: "flex-start", gap: 12 }}
                >
                  <Pic m={m} s={60} r={12} />
                  <div className="dinfo">
                    <h4>
                      <VegDot veg={m.veg} />
                      {m.name}
                    </h4>
                    <span className="price" style={{ fontSize: 15 }}>
                      {freeLine && freeLine.id === m.id ? (
                        <>
                          <s>{money(eff(m))}</s>
                          {cart[m.id] > 1
                            ? money(eff(m) * (cart[m.id] - 1))
                            : "FREE"}
                        </>
                      ) : (
                        money(eff(m) * cart[m.id])
                      )}
                    </span>
                  </div>
                  <Stepper m={m} />
                </div>
                {notes[m.id] && !noteOpen[m.id] && (
                  <span className="notetag">
                    <PenLine className="ico sm" />
                    {notes[m.id]}
                  </span>
                )}
                <button
                  className="notebtn"
                  onClick={() =>
                    setNoteOpen((o) => ({ ...o, [m.id]: !o[m.id] }))
                  }
                >
                  <PenLine className="ico sm" />
                  {noteOpen[m.id]
                    ? "Done"
                    : notes[m.id]
                      ? "Edit instructions"
                      : "Add cooking instructions"}
                </button>
                {noteOpen[m.id] && (
                  <NoteEditor
                    value={notes[m.id] || ""}
                    onChange={(v) => setNotes((n) => ({ ...n, [m.id]: v }))}
                    chips={NOTE_CHIPS}
                  />
                )}
              </div>
            ))}
            <div className="card pad col" style={{ gap: 8 }}>
              <b className="row" style={{ gap: 8 }}>
                <ChefHat className="ico sm" />
                Note for the kitchen
              </b>
              <textarea
                className="textarea"
                maxLength={200}
                placeholder="Allergies, serving order, anything the chef should know…"
                value={orderNote}
                onChange={(e) => setOrderNote(e.target.value)}
                style={{ minHeight: 64 }}
              />
            </div>
            {user?.freeStarters > 0 && (
              <div
                className="card pad col"
                style={{
                  gap: 10,
                  borderColor: "var(--accent)",
                  background: "var(--accent-soft)",
                }}
              >
                <b className="row" style={{ gap: 8, color: "var(--accent)" }}>
                  <Gift className="ico" />
                  You have {user.freeStarters} free starter
                  {user.freeStarters > 1 ? "s" : ""}
                </b>
                {starters.length ? (
                  <>
                    <span className="sub" style={{ fontSize: 13.5 }}>
                      Choose the starter you'd like on the house:
                    </span>
                    <div className="notechips">
                      {starters.map((m) => (
                        <button
                          key={m.id}
                          className={freeId === m.id ? "on" : ""}
                          onClick={() =>
                            setFreeId(freeId === m.id ? null : m.id)
                          }
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <span className="sub" style={{ fontSize: 13.5 }}>
                    Add any starter to your cart to claim it.
                  </span>
                )}
              </div>
            )}
            <div className="card pad">
              <b className="row" style={{ gap: 8, marginBottom: 10 }}>
                <Ticket className="ico sm" />
                Coupon
              </b>
              {coupon ? (
                <div className="applied">
                  <Tag className="ico sm" />
                  <span className="grow">
                    {coupon.code} applied — you save {money(cdisc)}
                  </span>
                  <button
                    onClick={() => setCoupon(null)}
                    aria-label="Remove coupon"
                  >
                    <X className="ico sm" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="coupon">
                    <input
                      className="input"
                      placeholder="Have a code?"
                      value={cInput}
                      onChange={(e) => setCInput(e.target.value.toUpperCase())}
                      maxLength={20}
                    />
                    <button
                      className="btn primary"
                      disabled={!cInput.trim() || !cfg.coupons}
                      onClick={() => applyCoupon(cInput)}
                    >
                      Apply
                    </button>
                  </div>
                  {offers.length > 0 && (
                    <div className="offers">
                      {offers.map((o) => (
                        <button
                          key={o.code}
                          className="offer"
                          onClick={() => applyCoupon(o.code)}
                        >
                          <b>{o.code}</b>
                          {o.title ||
                            (o.kind === "FLAT"
                              ? "₹" + o.amount + " off"
                              : o.amount + "% off")}
                          {o.minOrder > 0 && (
                            <div className="muted">
                              Min. {money(o.minOrder)}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="card pad sum">
              <div className="r">
                <span>Subtotal</span>
                <span>{money(sub)}</span>
              </div>
              {freeDisc > 0 && (
                <div className="r g">
                  <span>Free starter</span>
                  <span>{money(freeDisc)} off</span>
                </div>
              )}
              <div className="r">
                <span>GST (5%)</span>
                <span>{money(gst)}</span>
              </div>
              {cdisc > 0 && (
                <div className="r g">
                  <span>Coupon {coupon.code}</span>
                  <span>− {money(cdisc)}</span>
                </div>
              )}
              <div className="r t">
                <span>Total</span>
                <span>{money(total)}</span>
              </div>
            </div>
            <button className="btn primary xl block" onClick={() => go("pay")}>
              <ShieldCheck className="ico" />
              Proceed to payment
            </button>
            <button
              className="btn ghost block"
              onClick={() => {
                setCart({});
                setCoupon(null);
                setFreeId(null);
              }}
            >
              <Trash2 className="ico" />
              Clear cart
            </button>
          </div>
        )}
        {offerStarters.length > 0 && (
          <>
            <h3 className="sec" style={{ marginTop: 24 }}>
              <Flame className="ico" style={{ color: "var(--accent)" }} />
              Starters on offer
            </h3>
            <div className="dishes" style={{ marginTop: 0 }}>
              {offerStarters.map((m) => (
                <div key={m.id} className="dish" style={{ cursor: "default" }}>
                  <Pic m={m} s={64} />
                  <div className="dinfo">
                    <h4>
                      {m.name}{" "}
                      <span className="offtag">{m.offerPercent}% off</span>
                    </h4>
                    <span className="price">
                      <s>{money(m.price)}</s>
                      {money(eff(m))}
                    </span>
                  </div>
                  <Stepper m={m} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  else if (screen === "pay") {
    const upiOk = !!cfg.upi,
      disc = cuse / 10,
      payable = total - disc,
      link = `upi://pay?pa=${encodeURIComponent(cfg.upi)}&pn=${encodeURIComponent(cfg.name || "DineQbit")}&am=${payable}&cu=INR&tn=${encodeURIComponent("Table " + table)}`,
      need = payable > 0 && pay === "upi" && !/^\d{12}$/.test(utr);
    body = (
      <div className="page">
        <Back to="cart" />
        <h2 style={{ fontSize: 24, marginBottom: 14 }}>
          Payment · Table {table}
        </h2>
        <div className="col" style={{ gap: 12 }}>
          <div className="card pad sum">
            <div className="r">
              <span>Bill (incl. GST)</span>
              <span>{money(sub + gst)}</span>
            </div>
            {cdisc > 0 && (
              <div className="r g">
                <span>Coupon {coupon.code}</span>
                <span>− {money(cdisc)}</span>
              </div>
            )}
            {cuse > 0 && (
              <div className="r g">
                <span>{cuse} coins used</span>
                <span>− {money(disc)}</span>
              </div>
            )}
            <div className="r t">
              <span>To pay</span>
              <span>{money(payable)}</span>
            </div>
          </div>
          {maxC >= 100 && (
            <div className="card pad col" style={{ gap: 8 }}>
              <div className="row between">
                <b className="row" style={{ gap: 8 }}>
                  <Coins className="ico sm" />
                  Use your coins
                </b>
                <span className="badge brand">{user.coins} available</span>
              </div>
              <small className="muted">100 coins = ₹10 off your bill</small>
              <div className="row between">
                <span className="qty">
                  <button onClick={() => setCoinsUsed(Math.max(0, cuse - 100))}>
                    <Minus className="ico sm" />
                  </button>
                  <b style={{ minWidth: 60 }}>{cuse}</b>
                  <button
                    onClick={() => setCoinsUsed(Math.min(maxC, cuse + 100))}
                  >
                    <Plus className="ico sm" />
                  </button>
                </span>
                <button
                  className="btn soft sm"
                  onClick={() => setCoinsUsed(cuse ? 0 : maxC)}
                >
                  {cuse ? "Remove" : "Use max"}
                </button>
              </div>
            </div>
          )}
          {!user && (
            <div className="card pad row between">
              <span className="sub" style={{ fontSize: 13.5 }}>
                Log in to save your order history and collect stamps.
              </span>
              <button className="btn soft sm" onClick={() => go("login")}>
                Log in
              </button>
            </div>
          )}
          {payable > 0 ? (
            <>
              {[
                [
                  "upi",
                  Smartphone,
                  "Pay with UPI",
                  upiOk
                    ? "Scan the QR or tap the button, pay, then enter the reference number."
                    : "UPI is not set up for this restaurant yet.",
                ],
                [
                  "cash",
                  Banknote,
                  "Cash at the counter",
                  "Pay the cashier when you finish.",
                ],
              ].map(([k, I, t, d]) => (
                <div
                  key={k}
                  className={"paycard" + (pay === k ? " on" : "")}
                  style={{
                    opacity: k === "upi" && !upiOk ? 0.5 : 1,
                    cursor: k === "upi" && !upiOk ? "not-allowed" : "pointer",
                  }}
                  onClick={() => (k !== "upi" || upiOk) && setPay(k)}
                >
                  <div className="pc-i">
                    <I className="ico" />
                  </div>
                  <div>
                    <b>{t}</b>
                    <br />
                    <small className="muted">{d}</small>
                  </div>
                </div>
              ))}
              {pay === "upi" && upiOk && (
                <div
                  className="card pad col"
                  style={{ alignItems: "center", textAlign: "center" }}
                >
                  <UpiQR link={link} />
                  <b>{cfg.upi}</b>
                  <a
                    href={link}
                    style={{ width: "100%", textDecoration: "none" }}
                  >
                    <span className="btn block">Open UPI app</span>
                  </a>
                  <p className="sub" style={{ fontSize: 13.5 }}>
                    After paying {money(payable)}, enter the 12-digit UPI
                    reference (UTR):
                  </p>
                  <input
                    className="input"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="e.g. 412345678901"
                    value={utr}
                    onChange={(e) => setUtr(e.target.value.replace(/\D/g, ""))}
                  />
                </div>
              )}
            </>
          ) : (
            <div className="card pad center">
              <b>Fully covered by your rewards</b>
            </div>
          )}
          <Err />
          <button
            className="btn primary xl block"
            disabled={busy || !lines.length || need}
            onClick={place}
          >
            {busy
              ? "Placing order…"
              : payable <= 0
                ? "Place order"
                : pay === "upi"
                  ? "I have paid · Place order"
                  : "Confirm and place order"}
          </button>
          <p className="muted" style={{ fontSize: 12.5 }}>
            If you or the restaurant cancel an order you paid online, please
            call the waiter for your refund.
          </p>
        </div>
      </div>
    );
  } else if (screen === "success" && order)
    body = (
      <div className="success page">
        <div className="confetti">
          {Array.from({ length: 22 }, (_, i) => (
            <i
              key={i}
              style={{
                left: i * 4.6 + "%",
                animationDelay: (i % 8) * 0.12 + "s",
                background: [
                  "#1D5C45",
                  "#B3761A",
                  "#52B68E",
                  "#E2A64E",
                  "#2F6592",
                ][i % 5],
              }}
            />
          ))}
        </div>
        <svg className="tick" viewBox="0 0 84 84">
          <circle cx="42" cy="42" r="40" />
          <circle className="ring" cx="42" cy="42" r="38" />
          <path d="M26 43l11 11 21-23" />
        </svg>
        <div>
          <h2 style={{ fontSize: 26 }}>Order confirmed</h2>
          <p className="sub" style={{ marginTop: 4 }}>
            Order {dq(order)} · {money(order.total)} ·{" "}
            {order.paid
              ? "Paid via " +
                (order.payMethod === "COINS" ? "rewards" : order.payMethod)
              : order.payMethod === "UPI"
                ? "UPI — the restaurant is verifying it"
                : "Pay at the counter"}
          </p>
        </div>
        {prep?.avgMinutes && (
          <div className="eta" style={{ justifyContent: "center" }}>
            <Timer className="ico" />
            Usually ready in about {prep.avgMinutes} minutes
          </div>
        )}
        <div className="card pad" style={{ textAlign: "left" }}>
          <b className="row" style={{ gap: 8 }}>
            <Gamepad2 className="ico sm" />
            20 minutes of game time unlocked
          </b>
          <small className="muted">
            Enjoy the games until your session ends.
          </small>
        </div>
        {!user && (
          <div className="card pad">
            Log in to keep your order history{goal ? " and loyalty stamps" : ""}
            .
          </div>
        )}
        <button
          className="btn primary xl block"
          onClick={() => go(user ? "track" : "login")}
        >
          Continue
          <ArrowRight className="ico" />
        </button>
      </div>
    );
  else if (screen === "scan")
    body = (
      <div className="page col center" style={{ gap: 14, paddingTop: 10 }}>
        <div className="gate-ic">
          <ScanLine />
        </div>
        <h2>Scan a table QR code</h2>
        <p className="sub">
          Scan another table's QR code, or pick a photo of it from your gallery,
          to open that table's menu.
        </p>
        <ScanPanel onFound={switchTable} />
      </div>
    );
  else if (screen === "account" && user)
    body = (
      <Profile
        user={user}
        setUser={setUser}
        goal={user.goal ?? goal}
        onLogout={() => {
          localStorage.removeItem(TK());
          setUser(null);
          go("menu");
        }}
      />
    );
  else if (screen === "login")
    body = (
      <div className="page col" style={{ gap: 14, paddingTop: 8 }}>
        <div className="center">
          <h2 style={{ fontSize: 26 }}>
            {form.mode === "login" ? "Welcome back" : "Create your account"}
          </h2>
          <p className="sub" style={{ marginTop: 4 }}>
            See your orders
            {goal ? `, earn a free starter every ${goal} orders` : ""} and play
            games.
          </p>
          <Legal />
        </div>
        {form.mode === "signup" && (
          <input
            className="input"
            placeholder="Your name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        )}
        <input
          className="input"
          placeholder="Email address"
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <PasswordInput
          placeholder={
            form.mode === "signup" ? "Password (8+ characters)" : "Password"
          }
          autoComplete={
            form.mode === "signup" ? "new-password" : "current-password"
          }
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          onKeyDown={(e) => e.key === "Enter" && login()}
        />
        {form.mode === "login" && (
          <button
            className="linkbtn"
            style={{ alignSelf: "flex-end", marginTop: -6 }}
            onClick={() => setForgot(true)}
          >
            Forgot password?
          </button>
        )}
        <Err />
        {form.mode === "signup" && /already registered/i.test(err) && (
          <button
            className="btn soft block"
            onClick={() => {
              setErr("");
              setForm({ ...form, mode: "login" });
            }}
          >
            Log in with this email instead
          </button>
        )}
        <button
          className="btn primary xl block"
          disabled={busy}
          onClick={login}
        >
          {busy ? "Please wait…" : form.mode === "login" ? "Log in" : "Sign up"}
        </button>
        <p className="center">
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              setErr("");
              setForm({
                ...form,
                mode: form.mode === "login" ? "signup" : "login",
              });
            }}
          >
            {form.mode === "login"
              ? "New here? Create an account"
              : "Have an account? Log in"}
          </a>
        </p>
        <button
          className="btn ghost block"
          onClick={() => go(order ? "track" : "menu")}
        >
          Skip for now
        </button>
      </div>
    );
  else if (screen === "track")
    body =
      user && !orders.length ? (
        <History />
      ) : !orders.length ? (
        <Empty
          icon={ReceiptText}
          title="No orders yet"
          hint="Your orders and their live status will show up here."
        >
          <button className="btn primary" onClick={() => go("menu")}>
            Browse the menu
          </button>
        </Empty>
      ) : (
        <div className="page col" style={{ gap: 14 }}>
          <div className="row between wrap">
            <h2 style={{ fontSize: 24 }}>Your orders</h2>
            <select
              className="select sm"
              style={{ width: "auto" }}
              value={osort}
              onChange={(e) => setOsort(e.target.value)}
              aria-label="Sort orders"
            >
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="status">By status</option>
            </select>
          </div>
          <Err />
          {activeOrders.map(({ order: o, ahead, refund }) => {
            const el = Math.max(0, (now - new Date(o.createdAt)) / 60000),
              rem = prep?.avgMinutes ? prep.avgMinutes - el : null,
              sv = o.items.filter((l) => l.itemStatus === "SERVED").length,
              rd = o.items.filter((l) => l.itemStatus === "DONE").length,
              ck = o.items.filter((l) => l.itemStatus === "PREPARING").length;
            return (
              <div key={o.id} className="card ocard rise">
                <div className="row between">
                  <b style={{ fontSize: 16 }}>Order {dq(o)}</b>
                  <span className="tag">
                    <Clock className="ico sm" />
                    {agoT(o.createdAt)}
                  </span>
                </div>
                <div className="otrack">
                  {STEP.map((t, i) => (
                    <div
                      key={t}
                      className={
                        "ostep" +
                        (i <= IDX[o.status] ? " on" : "") +
                        (i === IDX[o.status] ? " now" : "")
                      }
                    >
                      <i>
                        {i < IDX[o.status] || o.status === "SERVED"
                          ? "✓"
                          : i + 1}
                      </i>
                      {t}
                    </div>
                  ))}
                </div>
                <div className="eta">
                  <Timer className="ico" />
                  <span>
                    {sv + rd > 0 && o.status !== "NEW"
                      ? `${sv} of ${o.items.length} dishes served${rd ? " · " + rd + " ready, coming to your table" : ""}${ck ? " · " + ck + " cooking" : ""}`
                      : o.status === "READY"
                        ? queueText(o, ahead)
                        : rem != null
                          ? rem > 1.5
                            ? `Ready in about ${Math.round(rem)} min`
                            : "Should be ready any moment"
                          : queueText(o, ahead)}
                  </span>
                </div>
                <div className="col" style={{ gap: 8 }}>
                  {o.items.map((l, i) => (
                    <div key={i} className="oitem">
                      <div>
                        <span>
                          {l.qty} × {l.name}
                        </span>
                        {l.itemStatus &&
                          (l.itemStatus !== "PENDING" ||
                            ["PREPARING", "READY"].includes(o.status)) && (
                            <span className={"is " + l.itemStatus}>
                              {
                                {
                                  PENDING: "Waiting",
                                  PREPARING: "Cooking",
                                  DONE: "Ready · coming to your table",
                                  SERVED: "Served",
                                }[l.itemStatus]
                              }
                            </span>
                          )}
                        {l.note && (
                          <div className="notetag" style={{ marginTop: 4 }}>
                            <PenLine className="ico sm" />
                            {l.note}
                          </div>
                        )}
                      </div>
                      <span>
                        {l.price === 0 ? "FREE" : money(l.price * l.qty)}
                      </span>
                    </div>
                  ))}
                </div>
                {o.note && (
                  <div className="notetag">
                    <ChefHat className="ico sm" />
                    {o.note}
                  </div>
                )}
                <div className="sum">
                  <div className="r">
                    <span>GST (5%)</span>
                    <span>
                      {money(
                        o.total +
                          (o.discount || 0) -
                          o.items.reduce((s, l) => s + l.price * l.qty, 0),
                      )}
                    </span>
                  </div>
                  {o.couponDiscount > 0 && (
                    <div className="r g">
                      <span>Coupon {o.couponCode}</span>
                      <span>− {money(o.couponDiscount)}</span>
                    </div>
                  )}
                  {o.coinsUsed > 0 && (
                    <div className="r g">
                      <span>{o.coinsUsed} coins used</span>
                      <span>− {money(o.coinsUsed / 10)}</span>
                    </div>
                  )}
                  <div className="r t">
                    <span>Total</span>
                    <span>{money(o.total)}</span>
                  </div>
                </div>
                <div className="row between">
                  <span className="sub">Payment</span>
                  <b>
                    {o.paid
                      ? "Paid · " +
                        (o.payMethod === "COINS" ? "rewards" : o.payMethod)
                      : o.payMethod === "UPI"
                        ? "UPI · being verified"
                        : "Pay at counter"}
                  </b>
                </div>

                <div className="row wrap">
                  {o.paid ? (
                    <button
                      className="btn sm"
                      onClick={() => receipt(o, cfg.name, cfg)}
                    >
                      <Download className="ico sm" />
                      Receipt
                    </button>
                  ) : (
                    (() => {
                      const on = reqs.some(
                        (r) => r.type === "BILL" && r.orderId === o.id,
                      );
                      return (
                        <button
                          className="btn sm"
                          disabled={on}
                          onClick={() => sendReq("BILL", o.id)}
                        >
                          <ReceiptText className="ico sm" />
                          {on ? "Bill requested" : "Request bill"}
                        </button>
                      );
                    })()
                  )}
                  {o.status === "NEW" && (
                    <button
                      className="btn sm outline-danger"
                      onClick={() => cancelOrder(o)}
                    >
                      <X className="ico sm" />
                      Cancel order
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          <div className="card pad col" style={{ gap: 10 }}>
            <b>Need something?</b>
            <div className="svc">
              {[
                ["WAITER", BellRing, "Call waiter"],
                ["STAFF", ChefHat, "Call staff"],
                ["WATER", Droplets, "Ask for water"],
              ].map(([t, I, l]) => {
                const on = reqs.some((r) => r.type === t);
                return (
                  <button
                    key={t}
                    className="btn"
                    disabled={on}
                    onClick={() => sendReq(t)}
                  >
                    <I className="ico" />
                    {on ? "On the way" : l}
                  </button>
                );
              })}
            </div>
          </div>
          {doneOrders.length > 0 && (
            <>
              <h3 className="sec" style={{ marginTop: 8 }}>
                Earlier orders
              </h3>
              {doneOrders.map(({ order: o, reviewed, refund }) =>
                o.status === "CANCELLED" ? (
                  <div key={o.id} className="card ocard done">
                    <div className="row between">
                      <b>Order {dq(o)}</b>
                      <span className="badge err">Cancelled</span>
                    </div>
                    <small className="muted">
                      {o.cancelledBy === "CUSTOMER"
                        ? "You cancelled this order."
                        : o.cancelReason && o.cancelReason !== "Cancelled"
                          ? o.cancelReason
                          : "The restaurant could not accept this order."}{" "}
                      · {agoT(o.createdAt)}
                    </small>
                    {refund && (
                      <div
                        className="eta"
                        style={{
                          background: "var(--info-soft)",
                          color: "var(--info)",
                        }}
                      >
                        Refund of {money(refund.amount)}:{" "}
                        {{
                          REQUESTED: "requested",
                          APPROVED: "approved",
                          REFUNDED: "sent to you",
                          REJECTED: "not approved",
                        }[refund.status] || refund.status.toLowerCase()}
                      </div>
                    )}
                  </div>
                ) : (
                  <div key={o.id} className="card ocard done">
                    <div className="row between">
                      <b>Order {dq(o)}</b>
                      <span className="badge ok">Served</span>
                    </div>
                    <div className="row between">
                      <small className="muted">
                        {o.items.map((l) => l.qty + "× " + l.name).join(", ")}
                      </small>
                      <b>{money(o.total)}</b>
                    </div>
                    <div className="row wrap">
                      {o.paid ? (
                        <button
                          className="btn sm"
                          onClick={() => receipt(o, cfg.name, cfg)}
                        >
                          <Download className="ico sm" />
                          Receipt
                        </button>
                      ) : (
                        <button
                          className="btn sm"
                          disabled={reqs.some(
                            (r) => r.type === "BILL" && r.orderId === o.id,
                          )}
                          onClick={() => sendReq("BILL", o.id)}
                        >
                          <ReceiptText className="ico sm" />
                          Request bill
                        </button>
                      )}
                    </div>
                    <FeedbackBox
                      o={o}
                      reviewed={reviewed}
                      onDone={() => {
                        refreshRef.current();
                        call("/api/feedback/summary")
                          .then(setFb)
                          .catch(() => {});
                      }}
                    />
                  </div>
                ),
              )}
            </>
          )}
        </div>
      );
  else if (screen === "games")
    body = !active ? (
      <Empty
        icon={Gamepad2}
        title="Games unlock with an order"
        hint="Place an order to play for 20 minutes and more."
      >
        <button className="btn primary" onClick={() => go("menu")}>
          Browse the menu
        </button>
      </Empty>
    ) : !user ? (
      <Empty
        icon={User}
        title="Log in to play"
        hint="Log in to play games and more."
      >
        <button className="btn primary" onClick={() => go("login")}>
          Log in or sign up
        </button>
      </Empty>
    ) : game ? (
      <div className="page">
        <button className="back" onClick={() => setGame(null)}>
          <ChevronLeft className="ico" />
          All games
        </button>
        {game === "2048" ? (
          <G2048 key={gk} submit={submit} />
        ) : game === "sudoku" ? (
          <Sudoku key={gk} submit={submit} />
        ) : game === "snake" ? (
          <Snake key={gk} submit={submit} />
        ) : (
          <Ludo key={gk} submit={submit} me={user.name} />
        )}
      </div>
    ) : (
      <div className="page">
        <div className="row between">
          <h2 style={{ fontSize: 24 }}>Game zone</h2>
        </div>
        <div className="seg" style={{ margin: "14px 0" }}>
          {["Games"].map((t) => (
            <button
              key={t}
              className={t === tab ? "on" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "Games" ? (
          <div className="tiles">
            {[
              ["ludo", "🎲", "Ludo", "Classic 4-colour board"],
              ["2048", "🔢", "2048", "Slide and merge"],
              ["sudoku", "🧩", "Sudoku", "3 difficulty levels"],
              ["snake", "🐍", "Snake", "Eat, grow, survive"],
            ].map(([k, e, n, d]) => (
              <div
                key={k}
                className="tile"
                onClick={() => {
                  setGk((g) => g + 1);
                  setGame(k);
                }}
              >
                <div className="pic">{e}</div>
                <b>{n}</b>
                <small className="muted">{d}</small>
              </div>
            ))}
          </div>
        ) : (
          <div className="card pad">
            {!board.length ? (
              <span className="muted">No players yet.</span>
            ) : (
              board.map((b, i) => (
                <div
                  key={i}
                  className="row between"
                  style={{ padding: "7px 0" }}
                >
                  <span>
                    {i + 1}. {b.name}
                  </span>
                  <b>{b.coins} coins</b>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  else
    body = (
      <div className="page">
        <div className="hero">
          <small>
            {cfg.name || "DineQbit"} · Table {table}
          </small>
          <h2>What are you craving today?</h2>
          <div className="hp">
            {prep?.avgMinutes ? (
              <span>
                <Timer className="ico sm" />
                Avg. wait ~{prep.avgMinutes} min
              </span>
            ) : (
              <span>
                <Timer className="ico sm" />
                Freshly cooked to order
              </span>
            )}
            {prep?.queue > 0 && (
              <span>
                <Users className="ico sm" />
                {prep.queue} in the kitchen
              </span>
            )}
          </div>
        </div>
        {goal > 0 && (
          <Loyalty
            user={user}
            goal={user?.goal ?? goal}
            onLogin={() => go("login")}
          />
        )}
        {promos.length > 0 && (
          <div className="promos">
            {promos.map((p) => {
              const L = safeUrl(p.linkUrl),
                I = safeUrl(p.imageUrl),
                T = L ? "a" : "div";
              return (
                <T
                  key={p.id}
                  className="promo"
                  {...(L
                    ? { href: L, target: "_blank", rel: "noreferrer noopener" }
                    : {})}
                >
                  {I && <img src={I} alt="" />}
                  <div>
                    <b>{p.title}</b>
                    <small>{p.message}</small>
                  </div>
                  <span className="ad">Offer</span>
                </T>
              );
            })}
          </div>
        )}
        <div className="filters">
          <div className="fr">
            <div className="searchbox grow">
              <Search className="ico" />
              <input
                className="input"
                placeholder="Search dishes, categories…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search food"
              />
              {q && (
                <button
                  className="btn ghost icon sm"
                  style={{ position: "absolute", right: 5, top: 5 }}
                  onClick={() => setQ("")}
                  aria-label="Clear search"
                >
                  <X className="ico sm" />
                </button>
              )}
            </div>
            {hasVeg && (
              <button
                className={"vtog" + (vegOnly ? " on" : "")}
                onClick={() => setVegOnly(!vegOnly)}
                aria-pressed={vegOnly}
              >
                <Leaf className="ico sm" />
                Veg
              </button>
            )}
          </div>
          <div className="chips">
            <button
              className={"chip" + (cat === "All" ? " on" : "")}
              onClick={() => setCat("All")}
            >
              All{" "}
              <small>{Object.values(cats).reduce((a, b) => a + b, 0)}</small>
            </button>
            {Object.keys(cats).map((c) => (
              <button
                key={c}
                className={"chip" + (c === cat ? " on" : "")}
                onClick={() => setCat(c)}
              >
                {c} <small>{cats[c]}</small>
              </button>
            ))}
          </div>
          <div className="fr">
            <select
              className="select sm grow"
              style={{ maxWidth: "none", height: 38 }}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort dishes"
            >
              {SORTS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <div className="seg" style={{ flex: "none" }}>
              {[
                ["list", ListIcon, "List view"],
                ["book", BookOpen, "Book view"],
              ].map(([k, I, t]) => (
                <button
                  key={k}
                  className={view === k ? "on" : ""}
                  style={{ width: 42 }}
                  onClick={() => setView(k)}
                  aria-label={t}
                  title={t}
                >
                  <I className="ico sm" />
                </button>
              ))}
            </div>
          </div>
        </div>
        <Err />
        {!loaded && (
          <div className="dishes">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} h={108} style={{ borderRadius: 16 }} />
            ))}
          </div>
        )}
        {loaded && !shown.length && !err && (
          <Empty
            icon={Search}
            title="No dishes found"
            hint="Try another word, or clear the filters."
          >
            <button
              className="btn"
              onClick={() => {
                setQ("");
                setCat("All");
                setVegOnly(false);
              }}
            >
              Clear filters
            </button>
          </Empty>
        )}
        {view === "book" && shown.length > 0 ? (
          <BookView
            items={shown}
            cfg={cfg}
            fb={fb}
            Stepper={Stepper}
            open={open}
            count={count}
            onCart={() => go("cart")}
          />
        ) : (
          <div className={"dishes" + (view === "grid" ? " grid" : "")}>
            {shown.map((m, ix) => (
              <div
                key={m.id}
                className="dish rise"
                style={{
                  "--i": Math.min(ix, 10),
                  opacity: m.available ? 1 : 0.55,
                }}
                onClick={() => open(m)}
              >
                <Pic m={m} s={view === "grid" ? 140 : 88} />
                <div className="dinfo">
                  <h4>
                    <VegDot veg={m.veg} />
                    {m.name}
                    {m.offerPercent > 0 && (
                      <span className="offtag">{m.offerPercent}% off</span>
                    )}
                  </h4>
                  {view !== "grid" && m.description && (
                    <p className="ddesc">{m.description}</p>
                  )}
                  {meta(m)}
                  <div className="dbot">
                    <span className="price">
                      {m.offerPercent > 0 && <s>{money(m.price)}</s>}
                      {money(eff(m))}
                    </span>
                    <Stepper m={m} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );

  const nav = [
    ["menu", UtensilsCrossed, "Menu"],
    ["cart", ShoppingBag, "Cart"],
    ["scan", ScanLine, "Scan"],
    ["track", ReceiptText, "Orders"],
    ["games", Gamepad2, "Play"],
  ];
  return (
    <>
      {ov}
      <div className="shell">
        <div className="top">
          <span className="logo">
            DineQbit
            <small style={{ display: "block", fontSize: 12, opacity: 0.75 }}>
              {cfg.name}
            </small>
          </span>
          <span className="row" style={{ gap: 6 }}>
            <button
              className="pill icon"
              aria-label="Toggle dark mode"
              onClick={flipTheme}
            >
              {theme === "dark" ? (
                <Sun className="ico sm" />
              ) : (
                <Moon className="ico sm" />
              )}
            </button>
            {user ? (
              <button
                className="pill"
                onClick={() => go("account")}
                aria-label="My profile"
                title="My profile"
              >
                <span className="av">
                  {(user.name || "?")[0].toUpperCase()}
                </span>
              </button>
            ) : (
              <button className="pill" onClick={() => go("login")}>
                <User className="ico sm" />
                Log in
              </button>
            )}
            <span className="pill">Table {table}</span>
            {end > 0 && (
              <span className={"pill" + (active && left < 120 ? " warn" : "")}>
                <Timer className="ico sm" />
                {active ? fmtMMSS(left) : "00:00"}
              </span>
            )}
          </span>
        </div>
        <div key={screen}>
          {body}
          {screen === "track" && user && orders.length > 0 && <History />}
        </div>
        {screen === "menu" && count > 0 && (
          <button className="minibar" key={count} onClick={() => go("cart")}>
            <span className="mb-l">
              <span className="mb-c">{count}</span>
              {count === 1 ? "item" : "items"} in your cart
            </span>
            <span className="row" style={{ gap: 6 }}>
              {money(sub + gst - cdisc)}
              <ArrowRight className="ico sm" />
            </span>
          </button>
        )}
        {screen !== "expired" && (
          <div className="nav">
            <div>
              {nav.map(([k, I, t]) => (
                <button
                  key={k}
                  ref={k === "cart" ? cartRef : null}
                  aria-label={t}
                  className={
                    (screen === k ? "on" : "") +
                    (k === "scan" ? " scanbtn" : "")
                  }
                  onClick={() => {
                    setGame(null);
                    setGmode("");
                    go(k);
                  }}
                >
                  {k === "scan" ? (
                    <span>
                      <I className="ico lg" />
                    </span>
                  ) : (
                    <>
                      <I className="ico" />
                      {t}
                    </>
                  )}
                  {k === "cart" && count > 0 && (
                    <b key={bump + ":" + count} className="cbadge bump">
                      {count}
                    </b>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {forgot && (
        <ForgotModal
          scope="customer"
          initialEmail={form.email}
          onClose={() => setForgot(false)}
        />
      )}
      <Flow tx={tx} />
      <Toaster />
      <ConfirmHost />
    </>
  );
}
