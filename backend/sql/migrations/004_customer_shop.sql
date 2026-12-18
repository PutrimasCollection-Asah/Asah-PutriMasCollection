BEGIN;
CREATE TABLE app.customer_shop (
    user_id uuid PRIMARY KEY REFERENCES app.users(id) ON DELETE CASCADE,
    revision integer NOT NULL CHECK (revision > 0),
    wishlist jsonb NOT NULL CHECK (jsonb_array_length(wishlist) <= 50),
    cart jsonb NOT NULL CHECK (jsonb_array_length(cart) <= 20)
);
COMMIT;
