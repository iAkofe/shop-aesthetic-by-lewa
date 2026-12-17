-- Run only after the payment and delivery configuration is approved and tested.
-- Amounts in this schema are whole naira; provider requests convert to kobo.
CREATE TABLE IF NOT EXISTS checkout_orders (
  id UUID PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  delivery_city TEXT NOT NULL,
  delivery_state TEXT NOT NULL,
  delivery_instructions TEXT NOT NULL DEFAULT '',
  subtotal_naira BIGINT NOT NULL CHECK (subtotal_naira >= 0),
  delivery_fee_naira BIGINT NOT NULL CHECK (delivery_fee_naira >= 0),
  total_naira BIGINT NOT NULL CHECK (total_naira > 0),
  currency CHAR(3) NOT NULL DEFAULT 'NGN',
  payment_reference TEXT UNIQUE NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed','cancelled','review')),
  fulfillment_status TEXT NOT NULL DEFAULT 'unfulfilled' CHECK (fulfillment_status IN ('unfulfilled','processing','completed','cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS checkout_order_items (
  order_id UUID NOT NULL REFERENCES checkout_orders(id),
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_naira BIGINT NOT NULL CHECK (unit_price_naira >= 0),
  PRIMARY KEY (order_id, product_id)
);
