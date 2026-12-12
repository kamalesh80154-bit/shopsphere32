import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { getConfig } from "../src/config/env.js";
import { createPool, closePool, setPool, withTransaction } from "../src/config/database.js";
import { runMigrations } from "../migrations/migrate.js";

const __filename = fileURLToPath(import.meta.url);

const CATEGORIES = [
  {
    name: "Audio & Wearables",
    slug: "audio-wearables",
    description: "Wireless headphones, earbuds, and smartwatches engineered for everyday performance.",
    sortOrder: 1,
  },
  {
    name: "Electronics & Workspaces",
    slug: "electronics-workspaces",
    description: "Mechanical keyboards, ergonomic mice, USB-C hubs, and smart desk essentials.",
    sortOrder: 2,
  },
  {
    name: "Apparel & Essentials",
    slug: "apparel-essentials",
    description: "Premium organic cotton tees, hoodies, and everyday travel wear.",
    sortOrder: 3,
  },
  {
    name: "Home & Living",
    slug: "home-living",
    description: "Minimalist desk lamps, insulated drinkware, and ceramic tableware.",
    sortOrder: 4,
  },
  {
    name: "Bags & Travel",
    slug: "bags-travel",
    description: "Water-resistant laptop backpacks, tech organizers, and carry-on sleeves.",
    sortOrder: 5,
  },
  {
    name: "Fitness & Hydration",
    slug: "fitness-hydration",
    description: "Smart bottles, resistance gear, and studio yoga mats.",
    sortOrder: 6,
  },
];

const PRODUCTS = [
  {
    categorySlug: "audio-wearables",
    name: "AeroSound ANC Wireless Headphones",
    slug: "aerosound-anc-wireless-headphones",
    sku: "AUD-AERO-001",
    shortDescription: "40-hour battery life with hybrid active noise cancellation and multipoint Bluetooth 5.4.",
    description: "Designed for deep focus and rich studio acoustics with memory foam cushions, fast USB-C charging, and crystal-clear call mics.",
    brand: "AeroSound",
    pricePaise: 799900,
    compareAtPricePaise: 999900,
    taxRateBps: 1800,
    isFeatured: true,
    images: [
      { url: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80", altText: "AeroSound ANC Wireless Headphones", isPrimary: true },
    ],
    variants: [
      { sku: "AUD-AERO-001-BLK", title: "Obsidian Black", attributes: { color: "Black" }, pricePaise: 799900, stock: 35 },
      { sku: "AUD-AERO-001-SLV", title: "Brushed Silver", attributes: { color: "Silver" }, pricePaise: 829900, stock: 18 },
    ],
  },
  {
    categorySlug: "audio-wearables",
    name: "PulseFit AMOLED Smartwatch",
    slug: "pulsefit-amoled-smartwatch",
    sku: "AUD-PULSE-002",
    shortDescription: "1.43-inch AMOLED display, GPS tracking, SpO2 monitoring, and 10-day battery.",
    description: "Track workouts, sleep quality, and notifications effortlessly with 5ATM water resistance and interchangeable silicone straps.",
    brand: "PulseFit",
    pricePaise: 549900,
    compareAtPricePaise: 699900,
    taxRateBps: 1800,
    isFeatured: true,
    stock: 28,
    images: [
      { url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80", altText: "PulseFit AMOLED Smartwatch", isPrimary: true },
    ],
  },
  {
    categorySlug: "electronics-workspaces",
    name: "KeyCraft 75% Mechanical Keyboard",
    slug: "keycraft-75-mechanical-keyboard",
    sku: "ELC-KEY-003",
    shortDescription: "Hot-swappable gasket-mount mechanical keyboard with PBT keycaps and tri-mode wireless.",
    description: "Tactile typing feel with aluminum rotary knob, per-key white backlight, and macOS/Windows switch.",
    brand: "KeyCraft",
    pricePaise: 649900,
    compareAtPricePaise: 749900,
    taxRateBps: 1800,
    isFeatured: true,
    images: [
      { url: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80", altText: "KeyCraft Mechanical Keyboard", isPrimary: true },
    ],
    variants: [
      { sku: "ELC-KEY-003-TAC", title: "Tactile Brown Switch", attributes: { switch: "Tactile Brown" }, pricePaise: 649900, stock: 22 },
      { sku: "ELC-KEY-003-LIN", title: "Linear Red Switch", attributes: { switch: "Linear Red" }, pricePaise: 649900, stock: 4 },
    ],
  },
  {
    categorySlug: "electronics-workspaces",
    name: "ErgoGlide Vertical Wireless Mouse",
    slug: "ergoglide-vertical-wireless-mouse",
    sku: "ELC-MOUSE-004",
    shortDescription: "4000 DPI silent wireless mouse sculpted to reduce wrist strain.",
    description: "Connect up to 3 devices via Bluetooth or 2.4GHz USB receiver with silent micro-switches and rechargeable battery.",
    brand: "ErgoGlide",
    pricePaise: 229900,
    compareAtPricePaise: 299900,
    taxRateBps: 1800,
    isFeatured: false,
    stock: 42,
    images: [
      { url: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=900&q=80", altText: "ErgoGlide Wireless Mouse", isPrimary: true },
    ],
  },
  {
    categorySlug: "apparel-essentials",
    name: "TerraWeave Heavyweight Organic Tee",
    slug: "terraweave-heavyweight-organic-tee",
    sku: "APP-TEE-005",
    shortDescription: "240 GSM combed organic cotton relaxed-fit crew neck t-shirt.",
    description: "Pre-shrunk, breathable, and enzyme-washed for an ultra-soft drape designed to last years.",
    brand: "TerraWeave",
    pricePaise: 99900,
    compareAtPricePaise: 129900,
    taxRateBps: 1200,
    isFeatured: true,
    images: [
      { url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80", altText: "TerraWeave Heavyweight Tee", isPrimary: true },
    ],
    variants: [
      { sku: "APP-TEE-005-M-WHT", title: "Medium / Chalk White", attributes: { size: "M", color: "White" }, pricePaise: 99900, stock: 50 },
      { sku: "APP-TEE-005-L-OLV", title: "Large / Sage Olive", attributes: { size: "L", color: "Olive" }, pricePaise: 99900, stock: 30 },
    ],
  },
  {
    categorySlug: "home-living",
    name: "Lumina Minimalist LED Desk Lamp",
    slug: "lumina-minimalist-led-desk-lamp",
    sku: "HOM-LAMP-006",
    shortDescription: "Stepless dimming aluminum architect lamp with adjustable color temperature.",
    description: "Flicker-free CRI 95+ illumination for late-night reading and creative studio setups.",
    brand: "Lumina",
    pricePaise: 349900,
    compareAtPricePaise: 429900,
    taxRateBps: 1800,
    isFeatured: false,
    stock: 19,
    images: [
      { url: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80", altText: "Lumina LED Desk Lamp", isPrimary: true },
    ],
  },
  {
    categorySlug: "bags-travel",
    name: "NomadPro 24L Tech Backpack",
    slug: "nomadpro-24l-tech-backpack",
    sku: "BAG-NOMAD-007",
    shortDescription: "Weatherproof ballistic nylon backpack with suspended 16-inch laptop compartment.",
    description: "Thoughtful pockets for chargers, passport, water bottle, and luggage pass-through strap.",
    brand: "NomadPro",
    pricePaise: 429900,
    compareAtPricePaise: 549900,
    taxRateBps: 1800,
    isFeatured: true,
    stock: 25,
    images: [
      { url: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80", altText: "NomadPro 24L Tech Backpack", isPrimary: true },
    ],
  },
  {
    categorySlug: "fitness-hydration",
    name: "HydroVault Vacuum Insulated Flask (1L)",
    slug: "hydrovault-vacuum-insulated-flask",
    sku: "FIT-FLASK-008",
    shortDescription: "Double-wall 18/8 stainless steel bottle keeping drinks cold 24h or hot 12h.",
    description: "Powder-coated matte finish with leakproof chug cap and wide-mouth ice opening.",
    brand: "HydroVault",
    pricePaise: 129900,
    compareAtPricePaise: 159900,
    taxRateBps: 1800,
    isFeatured: false,
    stock: 60,
    images: [
      { url: "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=80", altText: "HydroVault Insulated Flask", isPrimary: true },
    ],
  },
  {
    categorySlug: "home-living",
    name: "Artisan Matte Ceramic Pour-Over Set",
    slug: "artisan-matte-ceramic-pour-over-set",
    sku: "HOM-BREW-009",
    shortDescription: "Hand-glazed ceramic coffee dripper and 600ml server carafe.",
    description: "Thermal-retaining stoneware engineered for clean extraction and smooth morning rituals.",
    brand: "Kanso Home",
    pricePaise: 189900,
    compareAtPricePaise: 249900,
    taxRateBps: 1200,
    isFeatured: false,
    stock: 3,
    images: [
      { url: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=80", altText: "Ceramic Pour-Over Coffee Set", isPrimary: true },
    ],
  },
  {
    categorySlug: "fitness-hydration",
    name: "AlignPro Natural Cork Yoga Mat (5mm)",
    slug: "alignpro-natural-cork-yoga-mat",
    sku: "FIT-YOGA-010",
    shortDescription: "Non-slip sustainably harvested Portuguese cork top with natural tree rubber base.",
    description: "Antimicrobial surface with enhanced grip during hot sessions plus complimentary carry strap.",
    brand: "AlignPro",
    pricePaise: 279900,
    compareAtPricePaise: 329900,
    taxRateBps: 1200,
    isFeatured: false,
    stock: 15,
    images: [
      { url: "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?auto=format&fit=crop&w=900&q=80", altText: "AlignPro Cork Yoga Mat", isPrimary: true },
    ],
  },
];

const COUPONS = [
  {
    code: "WELCOME10",
    description: "10% off your first order above Rs. 999 (max discount Rs. 500)",
    discountType: "percentage",
    discountValue: 10,
    minOrderPaise: 99900,
    maxDiscountPaise: 50000,
    usageLimit: 1000,
    perUserLimit: 1,
  },
  {
    code: "FLAT250",
    description: "Flat Rs. 250 off orders of Rs. 2,000 or more",
    discountType: "fixed",
    discountValue: 25000,
    minOrderPaise: 200000,
    maxDiscountPaise: 25000,
    usageLimit: 500,
    perUserLimit: 2,
  },
  {
    code: "FESTIVE20",
    description: "20% festive savings above Rs. 3,000 (max discount Rs. 1,500)",
    discountType: "percentage",
    discountValue: 20,
    minOrderPaise: 300000,
    maxDiscountPaise: 150000,
    usageLimit: 250,
    perUserLimit: 1,
  },
];

export async function seedDatabase(config = getConfig()) {
  if (config.isProduction) {
    throw new Error("Refusing to run development seed script in production environment");
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@shopsphere.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "ChangeMeAdmin!123";
  const customerEmail = process.env.SEED_CUSTOMER_EMAIL || "customer@shopsphere.local";
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || "ChangeMeCustomer!123";

  const rounds = config.auth.bcryptRounds;
  const adminHash = await bcrypt.hash(adminPassword, rounds);
  const customerHash = await bcrypt.hash(customerPassword, rounds);

  return withTransaction(async (client) => {
    const adminRes = await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_email_verified)
       VALUES ($1, $2, $3, $4, 'admin', TRUE, TRUE)
       ON CONFLICT (LOWER(email)) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id, email, role`,
      ["ShopSphere Admin", adminEmail, "+919800000001", adminHash]
    );

    const customerRes = await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active, is_email_verified)
       VALUES ($1, $2, $3, $4, 'customer', TRUE, TRUE)
       ON CONFLICT (LOWER(email)) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id, email, role`,
      ["Aarav Sharma", customerEmail, "+919800000002", customerHash]
    );
    const customerId = customerRes.rows[0].id;

    const existingAddr = await client.query(
      "SELECT id FROM user_addresses WHERE user_id = $1 LIMIT 1",
      [customerId]
    );
    if (existingAddr.rowCount === 0) {
      await client.query(
        `INSERT INTO user_addresses
          (user_id, label, recipient_name, phone, line1, line2, city, state, postal_code, country, is_default)
         VALUES ($1, 'Home', 'Aarav Sharma', '+919800000002', '42 Indiranagar 100 Feet Road', 'Near CMH Park', 'Bengaluru', 'Karnataka', '560038', 'IN', TRUE)`,
        [customerId]
      );
    }

    const categoryMap = new Map();
    for (const cat of CATEGORIES) {
      const catRes = await client.query(
        `INSERT INTO categories (name, slug, description, sort_order, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description
         RETURNING id, slug`,
        [cat.name, cat.slug, cat.description, cat.sortOrder]
      );
      categoryMap.set(cat.slug, catRes.rows[0].id);
    }

    let productCount = 0;
    for (const prod of PRODUCTS) {
      const categoryId = categoryMap.get(prod.categorySlug);
      const prodRes = await client.query(
        `INSERT INTO products
          (category_id, name, slug, sku, short_description, description, brand, price_paise, compare_at_price_paise, tax_rate_bps, currency, is_featured, is_active, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'INR', $11, TRUE, 'active')
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, price_paise = EXCLUDED.price_paise
         RETURNING id`,
        [
          categoryId,
          prod.name,
          prod.slug,
          prod.sku,
          prod.shortDescription,
          prod.description,
          prod.brand,
          prod.pricePaise,
          prod.compareAtPricePaise ?? null,
          prod.taxRateBps,
          prod.isFeatured,
        ]
      );
      const productId = prodRes.rows[0].id;
      productCount += 1;

      const existingImages = await client.query(
        "SELECT id FROM product_images WHERE product_id = $1 LIMIT 1",
        [productId]
      );
      if (existingImages.rowCount === 0 && prod.images?.length) {
        for (let i = 0; i < prod.images.length; i += 1) {
          const img = prod.images[i];
          await client.query(
            `INSERT INTO product_images (product_id, url, alt_text, storage_provider, is_primary, sort_order)
             VALUES ($1, $2, $3, 'external', $4, $5)`,
            [productId, img.url, img.altText || prod.name, Boolean(img.isPrimary), i]
          );
        }
      }

      if (prod.variants?.length) {
        for (const variant of prod.variants) {
          const varRes = await client.query(
            `INSERT INTO product_variants (product_id, sku, title, attributes, price_paise, is_active)
             VALUES ($1, $2, $3, $4::jsonb, $5, TRUE)
             ON CONFLICT (sku) DO UPDATE SET title = EXCLUDED.title, price_paise = EXCLUDED.price_paise
             RETURNING id`,
            [productId, variant.sku, variant.title, JSON.stringify(variant.attributes), variant.pricePaise]
          );
          const variantId = varRes.rows[0].id;

          await client.query(
            `INSERT INTO inventory (product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
             VALUES ($1, $2, $3, 0, 5)
             ON CONFLICT (variant_id) WHERE variant_id IS NOT NULL DO NOTHING`,
            [productId, variantId, variant.stock]
          );
        }
      } else {
        await client.query(
          `INSERT INTO inventory (product_id, variant_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
           VALUES ($1, NULL, $2, 0, 5)
           ON CONFLICT (product_id) WHERE variant_id IS NULL DO NOTHING`,
          [productId, prod.stock ?? 20]
        );
      }
    }

    for (const coupon of COUPONS) {
      await client.query(
        `INSERT INTO coupons
          (code, description, discount_type, discount_value, min_order_paise, max_discount_paise, usage_limit, per_user_limit, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
         ON CONFLICT (code) DO NOTHING`,
        [
          coupon.code,
          coupon.description,
          coupon.discountType,
          coupon.discountValue,
          coupon.minOrderPaise,
          coupon.maxDiscountPaise,
          coupon.usageLimit,
          coupon.perUserLimit,
        ]
      );
    }

    return {
      adminEmail: adminRes.rows[0].email,
      customerEmail: customerRes.rows[0].email,
      categoriesSeeded: CATEGORIES.length,
      productsSeeded: productCount,
      couponsSeeded: COUPONS.length,
    };
  });
}

async function cli() {
  const config = getConfig();
  const pool = createPool(config);
  setPool(pool);

  try {
    await runMigrations(pool);
    const result = await seedDatabase(config);
    console.log("Seed completed:", JSON.stringify(result));
  } finally {
    await closePool();
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  cli().catch((err) => {
    console.error("Seed error:", err.message);
    process.exit(1);
  });
}
