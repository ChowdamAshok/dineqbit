import { useState } from "react";

const SUPPORT_EMAIL = "support@dineqbit.com";
const SUPPORT_PHONE = "7036351816"; // add your customer care number here, e.g. '+91 XXXXX XXXXX'

const DOCS = {
  Terms: [
    [
      "Orders",
      "The restaurant prepares and serves your food and is responsible for its quality, prices, taxes and allergen information. Tell staff about any allergy.",
    ],
    [
      "Payments and refunds",
      "A UPI order counts as paid only after the restaurant confirms receiving the money. If an order you paid for is cancelled, contact the waiter or restaurant for your refund.",
    ],
    ["Fair use", "Do not place false orders or use another table’s QR code."],
    [
      "Availability",
      "DineQbit may be interrupted at times. You can always order with the staff.",
    ],
  ],
  "Privacy notice": [
    [
      "What we collect",
      "Your name, email and phone number if you create an account; your table number, orders, reviews and payment reference numbers; and a random ID stored in your browser to show that a table is in use.",
    ],
    [
      "Why",
      "To take and serve your order, keep your order history, handle payments and refunds, and help staff reach you about your visit.",
    ],
    [
      "Who can see it",
      "The restaurant you order from, and the providers that host DineQbit, its database and its email. We do not sell your data.",
    ],
    [
      "Your choices",
      "You can order without an account. Contact DineQbit to see, correct or delete your data, or to make a complaint. Records are kept only as long as needed for these purposes and legal duties.",
    ],
  ],
};

export default function Legal() {
  const [open, setOpen] = useState(null);
  const link = {
    background: "none",
    border: 0,
    padding: 0,
    font: "inherit",
    color: "inherit",
    textDecoration: "underline",
    cursor: "pointer",
  };
  const contact = (
    <>
      Customer care: <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>
      {SUPPORT_PHONE && (
        <>
          {" "}
          ·{" "}
          <a href={"tel:" + SUPPORT_PHONE.replace(/\s/g, "")}>
            {SUPPORT_PHONE}
          </a>
        </>
      )}
    </>
  );
  return (
    <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>
      <p>
        By continuing you accept DineQbit’s{" "}
        <button type="button" style={link} onClick={() => setOpen("Terms")}>
          Terms
        </button>{" "}
        and{" "}
        <button
          type="button"
          style={link}
          onClick={() => setOpen("Privacy notice")}
        >
          Privacy notice
        </button>
        .
      </p>
      <p>{contact}</p>
      {open && (
        <div
          onClick={() => setOpen(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0,0,0,.55)",
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={open}
            className="card pad"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 480,
              maxHeight: "80vh",
              overflowY: "auto",
              textAlign: "left",
              fontSize: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h3>DineQbit {open}</h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(null)}
                style={{
                  ...link,
                  textDecoration: "none",
                  fontSize: 26,
                  padding: "0 6px",
                }}
              >
                ×
              </button>
            </div>
            {DOCS[open].map(([h, p]) => (
              <div key={h}>
                <b>{h}</b>
                <p>{p}</p>
              </div>
            ))}
            <p>{contact}</p>
          </div>
        </div>
      )}
    </div>
  );
}
