CREATE TABLE IF NOT EXISTS "USERS" (
    "user_id" TEXT NOT NULL PRIMARY KEY,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "CONCERTS" (
    "concert_id" TEXT NOT NULL PRIMARY KEY,
    "nama_konser" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "tanggal" DATETIME NOT NULL,
    "lokasi" TEXT NOT NULL,
    "poster_url" TEXT,
    "status" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "TICKET_CATEGORIES" (
    "category_id" TEXT NOT NULL PRIMARY KEY,
    "concert_id" TEXT NOT NULL,
    "nama_kategori" TEXT NOT NULL,
    "harga" INTEGER NOT NULL,
    "kuota" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    CONSTRAINT "TICKET_CATEGORIES_concert_id_fkey" FOREIGN KEY ("concert_id") REFERENCES "CONCERTS" ("concert_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "ORDERS" (
    "order_id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "kode_pesanan" TEXT NOT NULL,
    "tanggal_pesan" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total_harga" INTEGER NOT NULL,
    "status_pesanan" TEXT NOT NULL,
    CONSTRAINT "ORDERS_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "USERS" ("user_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "ORDER_DETAILS" (
    "detail_id" TEXT NOT NULL PRIMARY KEY,
    "order_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "harga_tiket" INTEGER NOT NULL,
    "subtotal" INTEGER NOT NULL,
    CONSTRAINT "ORDER_DETAILS_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "ORDERS" ("order_id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ORDER_DETAILS_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "TICKET_CATEGORIES" ("category_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "PAYMENTS" (
    "payment_id" TEXT NOT NULL PRIMARY KEY,
    "order_id" TEXT NOT NULL,
    "metode" TEXT NOT NULL,
    "bukti_pembayaran" TEXT,
    "status_pembayaran" TEXT NOT NULL,
    "catatan_penolakan" TEXT,
    "waktu_verifikasi" DATETIME,
    CONSTRAINT "PAYMENTS_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "ORDERS" ("order_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "E_TICKETS" (
    "ticket_id" TEXT NOT NULL PRIMARY KEY,
    "detail_id" TEXT NOT NULL,
    "ticket_code" TEXT NOT NULL,
    "qr_code" TEXT NOT NULL,
    "ticket_status" TEXT NOT NULL,
    "issued_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "E_TICKETS_detail_id_fkey" FOREIGN KEY ("detail_id") REFERENCES "ORDER_DETAILS" ("detail_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "USERS_email_key" ON "USERS"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "ORDERS_kode_pesanan_key" ON "ORDERS"("kode_pesanan");
CREATE UNIQUE INDEX IF NOT EXISTS "PAYMENTS_order_id_key" ON "PAYMENTS"("order_id");
CREATE UNIQUE INDEX IF NOT EXISTS "E_TICKETS_ticket_code_key" ON "E_TICKETS"("ticket_code");

