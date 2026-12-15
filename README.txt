PCCOER SMART CANTEEN v3
/            customer app        /host.html   staff portal (PIN)
Payments: (1) UPI QR to the configured UPI ID, staff confirms by UTR  (2) PayU (test mode by default)
Vercel env vars (all optional except storage):
  HOST_PIN   staff PIN (default 2026)
  UPI_ID, UPI_NAME   QR receiver (default amanshaikh91722@oksbi / Aman Shaikh)
  PAYU_KEY, PAYU_SALT, PAYU_ENV=live   only when you have a live PayU merchant account
Storage: Vercel > Storage > Upstash Redis > connect (needed so orders are shared across devices)
