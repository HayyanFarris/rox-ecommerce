// prisma/seed.ts

import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "../generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const dbUrl = new URL(process.env.DATABASE_URL!);

const adapter = new PrismaMariaDb({
  host: dbUrl.hostname === "localhost" ? "127.0.0.1" : dbUrl.hostname,
  port: Number(dbUrl.port) || 3306,
  user: decodeURIComponent(dbUrl.username),
  password: decodeURIComponent(dbUrl.password),
  database: dbUrl.pathname.replace(/^\//, ""),
  connectionLimit: 5,
  allowPublicKeyRetrieval: true,
});

const prisma = new PrismaClient({ adapter });

type DummyProduct = {
  images?: string[];
  thumbnail?: string;
};

type VariantInput = {
  size: string;
  color: string;
  stock: number;
};

// [namaProduk, brand, hargaRp, diskonPersen, beratGram, warna1, warna2]
type CompactProduct = [
  name: string,
  brand: string,
  price: number,
  discountPercent: number,
  weight: number,
  color1: string,
  color2: string,
];

function fallbackImg(text: string, bg = "18181b", fg = "fdfcfa") {
  return `https://placehold.co/800x1000/${bg}/${fg}/png?text=${encodeURIComponent(text)}`;
}

function toSlug(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const DUMMY_SOURCE_MAP: Record<string, string[]> = {
  "pakaian-pria": ["mens-shirts"],
  "pakaian-wanita": ["womens-dresses", "tops"],
  "pakaian-anak": ["tops", "mens-shirts"],
  "sepatu-pria": ["mens-shoes"],
  "sepatu-wanita": ["womens-shoes"],
  tas: ["womens-bags"],
  aksesoris: ["sunglasses"],
  "jam-tangan": ["mens-watches", "womens-watches"],
  perhiasan: ["womens-jewellery"],
  "pakaian-olahraga": ["sports-accessories"],
  "kecantikan-perawatan": ["beauty", "skin-care", "fragrances"],
  "perlengkapan-bayi": ["skin-care", "womens-bags", "tops"],
};

const CATEGORY_PREFIX: Record<string, string> = {
  "pakaian-pria": "pp",
  "pakaian-wanita": "pw",
  "pakaian-anak": "pa",
  "sepatu-pria": "sp",
  "sepatu-wanita": "sw",
  tas: "tas",
  aksesoris: "aks",
  "jam-tangan": "jam",
  perhiasan: "per",
  "pakaian-olahraga": "olr",
  "kecantikan-perawatan": "kcp",
  "perlengkapan-bayi": "byi",
};

const CATEGORY_DESC_NOTE: Record<string, string> = {
  "pakaian-pria": "Berbahan katun pilihan yang adem dengan jahitan rapi, nyaman untuk aktivitas kerja maupun gaya kasual harian.",
  "pakaian-wanita": "Dirancang dengan potongan modern dan bahan breathable yang jatuh rapi untuk tampilan santai hingga semi-formal.",
  "pakaian-anak": "Menggunakan kain lembut ramah kulit sensitif anak, ringan dipakai, dan tetap fleksibel saat bermain aktif.",
  "sepatu-pria": "Dilengkapi outsole karet anti-slip dan insole busa empuk agar pijakan tetap stabil dan nyaman dipakai seharian.",
  "sepatu-wanita": "Memiliki bantalan dalam lembut dengan sol ringan yang menopang kaki dengan baik untuk rutinitas harian maupun acara spesial.",
  tas: "Dibuat dari material awet tahan cipratan air ringan dengan kompartemen organizer rapi untuk membawa kebutuhan esensial.",
  aksesoris: "Mengusung desain minimalis dengan material berkualitas yang tahan lama dan mudah dipadukan dengan berbagai gaya busana.",
  "jam-tangan": "Menggunakan mesin presisi dengan kaca mineral tahan gores ringan dan strap nyaman untuk pemakaian formal maupun kasual.",
  perhiasan: "Dikerjakan dengan finishing halus yang aman untuk kulit sensitif serta tahan pudar untuk pemakaian jangka panjang.",
  "pakaian-olahraga": "Memakai bahan cepat kering berteknologi sirkulasi udara yang mengikuti gerak tubuh saat lari, gym, maupun latihan harian.",
  "kecantikan-perawatan": "Diformulasikan ringan dan mudah meresap untuk membantu merawat kesehatan serta kesegaran kulit sepanjang hari.",
  "perlengkapan-bayi": "Mengutamakan material aman, bebas bahan berbahaya, dan ekstra lembut untuk mendukung kenyamanan si kecil setiap hari.",
};

async function fetchDummyPools(): Promise<Map<string, DummyProduct[]>> {
  const uniqueDummyCategories = Array.from(
    new Set(Object.values(DUMMY_SOURCE_MAP).flat())
  );

  const pool = new Map<string, DummyProduct[]>();

  await Promise.all(
    uniqueDummyCategories.map(async (dummyCat) => {
      try {
        const res = await fetch(
          `https://dummyjson.com/products/category/${dummyCat}?limit=30`,
          { signal: AbortSignal.timeout(10000) }
        );
        if (res.ok) {
          const data = (await res.json()) as { products?: DummyProduct[] };
          pool.set(dummyCat, data.products ?? []);
        } else {
          pool.set(dummyCat, []);
        }
      } catch {
        pool.set(dummyCat, []);
      }
    })
  );

  return pool;
}

function pickImagesForItem(
  pool: Map<string, DummyProduct[]>,
  categorySlug: string,
  itemIndex: number,
  fallbackText: string
): { url: string; isPrimary: boolean }[] {
  const dummyCats = DUMMY_SOURCE_MAP[categorySlug] ?? [];
  const combinedProducts = dummyCats.flatMap((cat) => pool.get(cat) ?? []);

  // Kumpulkan semua URL gambar unik dari pool kategori tersebut agar 20 produk punya variasi thumbnail maksimal
  const allUrls = Array.from(
    new Set(
      combinedProducts.flatMap((p) => {
        const imgs = p.images?.length ? p.images : p.thumbnail ? [p.thumbnail] : [];
        return imgs.filter(Boolean);
      })
    )
  );

  if (allUrls.length === 0) {
    return [{ url: fallbackImg(fallbackText), isPrimary: true }];
  }

  const primaryUrl = allUrls[itemIndex % allUrls.length];
  const secondaryUrl = allUrls[(itemIndex + 1) % allUrls.length];

  if (primaryUrl === secondaryUrl) {
    return [{ url: primaryUrl, isPrimary: true }];
  }

  return [
    { url: primaryUrl, isPrimary: true },
    { url: secondaryUrl, isPrimary: false },
  ];
}

function buildVariants(categorySlug: string, color1: string, color2: string): VariantInput[] {
  switch (categorySlug) {
    case "pakaian-pria":
    case "pakaian-wanita":
    case "pakaian-olahraga":
      return [
        { size: "M", color: color1, stock: 16 },
        { size: "L", color: color1, stock: 22 },
        { size: "XL", color: color1, stock: 12 },
        { size: "L", color: color2, stock: 14 },
      ];
    case "pakaian-anak":
      return [
        { size: "4-6Y", color: color1, stock: 14 },
        { size: "7-9Y", color: color1, stock: 18 },
        { size: "10-12Y", color: color2, stock: 10 },
      ];
    case "sepatu-pria":
      return [
        { size: "40", color: color1, stock: 8 },
        { size: "41", color: color1, stock: 14 },
        { size: "42", color: color1, stock: 16 },
        { size: "43", color: color2, stock: 9 },
      ];
    case "sepatu-wanita":
      return [
        { size: "37", color: color1, stock: 10 },
        { size: "38", color: color1, stock: 15 },
        { size: "39", color: color1, stock: 12 },
        { size: "40", color: color2, stock: 8 },
      ];
    case "jam-tangan":
      return [
        { size: "38mm", color: color1, stock: 12 },
        { size: "40mm", color: color2, stock: 9 },
      ];
    case "kecantikan-perawatan":
      return [
        { size: "50ml", color: color1, stock: 20 },
        { size: "100ml", color: color2, stock: 14 },
      ];
    case "perlengkapan-bayi":
      return [
        { size: "0-6M", color: color1, stock: 15 },
        { size: "6-12M", color: color2, stock: 18 },
      ];
    default:
      return [
        { size: "All Size", color: color1, stock: 20 },
        { size: "All Size", color: color2, stock: 15 },
      ];
  }
}

// 12 Kategori × 20 Produk = 240 Produk
const CATALOG_BY_CATEGORY: Record<string, CompactProduct[]> = {
  "pakaian-pria": [
    ["R.O.X. Heavyweight Boxy Tee 240gsm", "R.O.X. Studio", 189000, 15, 320, "Jet Black", "Broken White"],
    ["Manifest Workwear Canvas Overshirt", "R.O.X. Studio", 349000, 0, 540, "Charcoal", "Olive"],
    ["Vero Oxford Long-Sleeve Shirt", "Vero Menswear", 279000, 10, 360, "Sky Blue", "Crisp White"],
    ["Noir Relaxed Chino Trousers", "Noir Basics", 319000, 20, 480, "Khaki", "Dark Navy"],
    ["KALA Knit Polo Textured Shirt", "KALA Wear", 259000, 0, 340, "Espresso", "Cream"],
    ["Urban Utility Cargo Jacket", "R.O.X. Studio", 459000, 25, 680, "Forest Green", "Black"],
    ["Vero Linen Resort Short-Sleeve Shirt", "Vero Menswear", 249000, 0, 280, "Sand", "White"],
    ["Noir Selvedge Straight Denim", "Noir Basics", 489000, 15, 650, "Raw Indigo", "Washed Black"],
    ["Manifest Drop-Shoulder Sweatshirt", "R.O.X. Studio", 329000, 10, 520, "Heather Grey", "Charcoal"],
    ["Vero Tailored Wool-Blend Vest", "Vero Menswear", 379000, 0, 410, "Dark Grey", "Black"],
    ["KALA Waffle Henley Long-Sleeve", "KALA Wear", 219000, 10, 330, "Oatmeal", "Navy"],
    ["Noir Pleated Ankle Trousers", "Noir Basics", 339000, 15, 460, "Black", "Taupe"],
    ["Manifest Ripstop Cargo Shorts", "R.O.X. Studio", 229000, 0, 350, "Olive", "Khaki"],
    ["Vero Chambray Everyday Shirt", "Vero Menswear", 269000, 10, 340, "Light Denim", "Indigo"],
    ["R.O.X. Zip-Up Fleece Hoodie", "R.O.X. Studio", 389000, 20, 620, "Jet Black", "Ash Grey"],
    ["KALA Striped Camp Collar Shirt", "KALA Wear", 239000, 0, 290, "Navy Stripe", "Ecru Stripe"],
    ["Noir Lightweight Harrington Jacket", "Noir Basics", 499000, 15, 590, "Midnight Navy", "Stone"],
    ["Vero Slim Pique Polo Shirt", "Vero Menswear", 199000, 0, 300, "Burgundy", "White"],
    ["Manifest Double-Knee Carpenter Pants", "R.O.X. Studio", 399000, 20, 610, "Duck Brown", "Black"],
    ["KALA Fine-Gauge Crewneck Sweater", "KALA Wear", 349000, 10, 440, "Slate", "Espresso"],
  ],

  "pakaian-wanita": [
    ["KALA Structured Linen Midi Dress", "KALA Wear", 429000, 20, 420, "Oatmeal", "Terracotta"],
    ["Noir Pleated Wide-Leg Trousers", "Noir Basics", 289000, 10, 410, "Black", "Taupe"],
    ["Sora Satin Wrap Blouse", "Sora Studio", 249000, 0, 260, "Champagne", "Sage"],
    ["Aurelia Tailored Cropped Blazer", "Aurelia", 469000, 15, 490, "Ivory", "Charcoal"],
    ["Lume Ribbed Knit Cardigan", "Lume Wear", 239000, 0, 350, "Mocha", "Soft Grey"],
    ["Manifest Flowy Tiered Skirt", "R.O.X. Studio", 269000, 25, 380, "Off White", "Midnight Black"],
    ["KALA Poplin Oversized Shirt", "KALA Wear", 259000, 10, 310, "Crisp White", "Powder Blue"],
    ["Sora Ruched Jersey Midi Dress", "Sora Studio", 359000, 15, 390, "Espresso", "Black"],
    ["Noir High-Waist Straight Jeans", "Noir Basics", 389000, 0, 560, "Vintage Blue", "Washed Grey"],
    ["Aurelia Sleeveless Knit Vest", "Aurelia", 219000, 10, 280, "Cream", "Camel"],
    ["Lume Cotton Gauze Resort Tunic", "Lume Wear", 279000, 0, 320, "Sand", "Olive"],
    ["KALA A-Line Satin Slip Skirt", "KALA Wear", 299000, 20, 300, "Pearl", "Charcoal"],
    ["Sora Puff-Sleeve Square Neck Top", "Sora Studio", 229000, 0, 250, "Blush", "White"],
    ["Noir Belted Trench Coat", "Noir Basics", 689000, 25, 780, "Warm Beige", "Black"],
    ["Aurelia Relaxed Culotte Pants", "Aurelia", 269000, 10, 390, "Stone", "Navy"],
    ["Lume Soft Modal Essential Tee", "Lume Wear", 149000, 0, 210, "White", "Jet Black"],
    ["Manifest Cropped Denim Jacket", "R.O.X. Studio", 419000, 15, 580, "Light Wash", "Indigo"],
    ["KALA Smocked Summer Sundress", "KALA Wear", 339000, 10, 360, "Butter Yellow", "Sky Blue"],
    ["Sora Draped Asymmetric Top", "Sora Studio", 239000, 0, 240, "Burgundy", "Black"],
    ["Noir Knit Midi Pencil Skirt", "Noir Basics", 259000, 15, 340, "Charcoal", "Oatmeal"],
  ],

  "pakaian-anak": [
    ["Little ROX Cotton Fleece Hoodie", "R.O.X. Kids", 179000, 10, 320, "Crimson", "Heather Grey"],
    ["Mini Daily Graphic Combed Tee", "R.O.X. Kids", 99000, 0, 180, "Navy", "Mustard"],
    ["Kido Relaxed Jogger Pants", "Kido Wear", 139000, 15, 260, "Olive", "Charcoal"],
    ["Lila Chambray Kids Dress", "Kido Wear", 169000, 0, 240, "Denim Blue", "Dusty Pink"],
    ["Little Explorer Denim Jacket", "R.O.X. Kids", 229000, 20, 410, "Medium Wash", "Dark Indigo"],
    ["Comfy Stripe Pajama Set", "Kido Wear", 149000, 0, 250, "Blue Stripe", "Sage Stripe"],
    ["Little ROX Pocket Polo Shirt", "R.O.X. Kids", 119000, 10, 200, "White", "Forest Green"],
    ["Kido Soft Twill Chino Shorts", "Kido Wear", 125000, 0, 210, "Khaki", "Navy"],
    ["Lila Ruffle Cotton Blouse", "Kido Wear", 135000, 15, 190, "Cream", "Peach"],
    ["Little ROX Colorblock Windbreaker", "R.O.X. Kids", 219000, 20, 340, "Cobalt/Yellow", "Red/Navy"],
    ["Kido Waffle Knit Cardigan Kids", "Kido Wear", 165000, 0, 270, "Oatmeal", "Caramel"],
    ["Mini Everyday Legging Pack (Isi 2)", "Kido Wear", 115000, 10, 220, "Black/Grey", "Pink/Navy"],
    ["Little ROX Plaid Flannel Shirt", "R.O.X. Kids", 159000, 0, 260, "Red Plaid", "Blue Plaid"],
    ["Kido Dungaree Denim Overalls", "Kido Wear", 209000, 15, 380, "Classic Blue", "Washed Black"],
    ["Lila Floral Tiered Play Dress", "Kido Wear", 175000, 0, 230, "Lavender", "Mint"],
    ["Little ROX Crewneck Sweatshirt", "R.O.X. Kids", 155000, 10, 290, "Sky Blue", "Charcoal"],
    ["Kido Quick-Dry Active Tee Kids", "Kido Wear", 109000, 0, 170, "Royal Blue", "Lime"],
    ["Little ROX Cargo Utility Pants", "R.O.X. Kids", 169000, 15, 300, "Army Green", "Sand"],
    ["Lila Pleated School Jumper Skirt", "Kido Wear", 145000, 0, 250, "Navy", "Grey"],
    ["Kido Cozy Fleece Zip Vest", "Kido Wear", 149000, 10, 260, "Cream", "Espresso"],
  ],

  "sepatu-pria": [
    ["Veloce Low-Top Court Sneakers", "Veloce", 549000, 25, 950, "White/Gum", "Triple Black"],
    ["Aether Stride Running Shoes", "Aether Run", 629000, 15, 820, "Cobalt/White", "Graphite"],
    ["Vero Classic Leather Derby", "Vero Menswear", 689000, 0, 1050, "Black", "Dark Brown"],
    ["Manifest Canvas High-Top", "R.O.X. Studio", 419000, 10, 920, "Black/Egret", "Natural"],
    ["Nomad Suede Slip-On Loafers", "Nomad Foot", 499000, 0, 880, "Sand", "Espresso"],
    ["TrailX Outdoor Hiking Sneakers", "Aether Run", 749000, 20, 1100, "Olive/Black", "Stone"],
    ["Vero Cap-Toe Oxford Formal", "Vero Menswear", 729000, 10, 1080, "Jet Black", "Cognac"],
    ["Veloce Retro Suede Runners", "Veloce", 589000, 15, 890, "Grey/Navy", "Cream/Green"],
    ["Nomad Chelsea Leather Boots", "Nomad Foot", 799000, 20, 1200, "Black", "Dark Tan"],
    ["Manifest Minimalist Skate Shoes", "R.O.X. Studio", 449000, 0, 940, "Black/White", "Navy/Gum"],
    ["Aether Tempo Knit Trainers", "Aether Run", 579000, 15, 790, "Charcoal", "Ice Grey"],
    ["Vero Driving Moccasins", "Vero Menswear", 529000, 0, 810, "Chestnut", "Navy"],
    ["Nomad Waterproof Chukka Boots", "Nomad Foot", 769000, 15, 1180, "Timber Brown", "Black"],
    ["Veloce Chunky Dad Sneakers", "Veloce", 619000, 20, 980, "Off White/Grey", "Triple Black"],
    ["Manifest Everyday Slide Sandals", "R.O.X. Studio", 189000, 0, 480, "Matte Black", "Olive"],
    ["Vero Monk Strap Formal Shoes", "Vero Menswear", 749000, 10, 1060, "Espresso", "Black"],
    ["Aether Marathon Carbon Trainers", "Aether Run", 899000, 25, 760, "White/Red", "Black/Lime"],
    ["Nomad Canvas Espadrilles", "Nomad Foot", 329000, 0, 620, "Natural", "Navy"],
    ["Veloce Perforated Leather Sneakers", "Veloce", 559000, 10, 910, "Pure White", "Bone"],
    ["Nomad Mountain Recovery Sandals", "Nomad Foot", 279000, 15, 590, "Black", "Khaki"],
  ],

  "sepatu-wanita": [
    ["Aurelia Chunky Penny Loafers", "Aurelia", 459000, 0, 850, "Glossy Black", "Burgundy"],
    ["KALA Square-Toe Ballet Flats", "KALA Wear", 299000, 15, 550, "Nude Beige", "Black"],
    ["Sora Minimalist Block Heels 5cm", "Sora Studio", 389000, 10, 720, "Cream", "Espresso"],
    ["Veloce Cloud Platform Sneakers", "Veloce", 519000, 20, 860, "Pure White", "White/Sage"],
    ["Lume Strappy Summer Sandals", "Lume Wear", 229000, 0, 520, "Tan", "Black"],
    ["Noir Pointed Slingback Mules", "Noir Basics", 359000, 15, 640, "Black", "Off White"],
    ["Aurelia Mary Jane Buckle Flats", "Aurelia", 329000, 10, 580, "Cherry Red", "Black"],
    ["Sora Kitten Heel Pumps 4cm", "Sora Studio", 419000, 0, 690, "Champagne", "Jet Black"],
    ["Aether Breeze Women Running Shoes", "Aether Run", 599000, 20, 760, "Lilac/White", "Sand/White"],
    ["KALA Braided Leather Slide Sandals", "KALA Wear", 259000, 0, 540, "Ivory", "Caramel"],
    ["Noir Chelsea Ankle Boots", "Noir Basics", 649000, 25, 1020, "Black", "Taupe"],
    ["Veloce Retro Gum-Sole Sneakers", "Veloce", 539000, 15, 840, "Cream/Blue", "White/Pink"],
    ["Aurelia Woven Espadrille Wedges", "Aurelia", 399000, 10, 780, "Natural", "Black"],
    ["Lume Soft Knit Slip-On Sneakers", "Lume Wear", 379000, 0, 680, "Oatmeal", "Charcoal"],
    ["Sora Crystal Strap Evening Heels", "Sora Studio", 499000, 15, 740, "Silver", "Black"],
    ["KALA Minimalist Leather Moccasins", "KALA Wear", 429000, 0, 710, "Mocha", "White"],
    ["Noir Platform Fisherman Sandals", "Noir Basics", 349000, 20, 760, "Black", "Bone"],
    ["Aurelia Pointed-Toe Stiletto 7cm", "Aurelia", 469000, 10, 730, "Nude", "Black"],
    ["Veloce Canvas Low-Top Women", "Veloce", 369000, 0, 790, "Egret", "Sage"],
    ["Lume Cushioned Comfort Clogs", "Lume Wear", 299000, 15, 660, "Taupe Suede", "Espresso"],
  ],

  tas: [
    ["R.O.X. Utility Messenger Sling Bag", "R.O.X. Studio", 259000, 15, 450, "Matte Black", "Stone Grey"],
    ["KALA Structured Everyday Tote", "KALA Wear", 349000, 0, 620, "Espresso", "Black"],
    ["Nomad Commuter Laptop Backpack", "Nomad Gear", 429000, 20, 780, "Charcoal", "Navy"],
    ["Aurelia Mini Crescent Shoulder Bag", "Aurelia", 289000, 10, 380, "Ivory", "Jet Black"],
    ["Manifest Canvas Market Carryall", "R.O.X. Studio", 169000, 0, 390, "Ecru", "Washed Black"],
    ["Veloce Compact Crossbody Pouch", "Veloce", 199000, 15, 280, "Black", "Olive"],
    ["Nomad Roll-Top Waterproof Backpack", "Nomad Gear", 489000, 20, 840, "Black", "Forest Green"],
    ["Sora Quilted Chain Crossbody", "Sora Studio", 379000, 10, 440, "Cream", "Black"],
    ["KALA Soft Slouchy Hobo Bag", "KALA Wear", 319000, 0, 510, "Taupe", "Chocolate"],
    ["Vero Executive Leather Briefcase", "Vero Menswear", 649000, 15, 960, "Dark Brown", "Black"],
    ["Aurelia Bucket Drawstring Bag", "Aurelia", 329000, 10, 460, "Camel", "Ivory"],
    ["Nomad Weekender Travel Duffel 35L", "Nomad Gear", 549000, 25, 920, "Charcoal", "Olive"],
    ["Manifest Puffer Nylon Shoulder Bag", "R.O.X. Studio", 229000, 0, 320, "Black", "Silver"],
    ["Noir Minimalist Clutch Pouch", "Noir Basics", 219000, 10, 260, "Black", "Espresso"],
    ["Veloce Active Chest Waist Bag", "Veloce", 189000, 15, 290, "Graphite", "Navy"],
    ["KALA Laptop Sleeve Tote 15 Inch", "KALA Wear", 369000, 0, 580, "Warm Grey", "Black"],
    ["Aurelia Top-Handle Satchel Bag", "Aurelia", 449000, 20, 610, "Burgundy", "Black"],
    ["Nomad Modular Tech Organizer Bag", "Nomad Gear", 179000, 0, 250, "Black", "Slate"],
    ["Sora Woven Straw Summer Tote", "Sora Studio", 259000, 10, 420, "Natural", "Natural/Black"],
    ["Manifest Foldable Packable Daypack", "R.O.X. Studio", 219000, 15, 310, "Olive", "Black"],
  ],

  aksesoris: [
    ["Manifest Matte Frame Sunglasses", "R.O.X. Studio", 159000, 0, 160, "Matte Black", "Tortoise"],
    ["R.O.X. 6-Panel Washed Cap", "R.O.X. Studio", 129000, 10, 180, "Washed Navy", "Washed Charcoal"],
    ["Vero Full-Grain Minimalist Belt", "Vero Menswear", 189000, 0, 240, "Black", "Dark Brown"],
    ["Noir Slim RFID Cardholder", "Noir Basics", 139000, 15, 120, "Black", "Espresso"],
    ["KALA Silk-Feel Square Scarf", "KALA Wear", 119000, 0, 110, "Ivory Print", "Navy Print"],
    ["Urban Ribbed Knit Beanie", "R.O.X. Studio", 109000, 20, 150, "Charcoal", "Oatmeal"],
    ["Sora Cat-Eye Polarized Sunglasses", "Sora Studio", 179000, 10, 155, "Glossy Black", "Amber Tortoise"],
    ["Vero Bifold Leather Wallet", "Vero Menswear", 229000, 15, 170, "Espresso", "Jet Black"],
    ["Aurelia Pearl-Accent Claw Clip Set", "Aurelia", 79000, 0, 95, "Ivory/Gold", "Tortoise/Black"],
    ["Manifest Ripstop Bucket Hat", "R.O.X. Studio", 139000, 10, 165, "Olive", "Black"],
    ["Noir Reversible Dress Belt", "Noir Basics", 219000, 0, 250, "Black/Brown", "Black/Navy"],
    ["KALA Cashmere-Touch Winter Scarf", "KALA Wear", 189000, 15, 230, "Camel", "Heather Grey"],
    ["Veloce Sport Wrap-Around Sunglasses", "Veloce", 199000, 20, 150, "Matte Black", "Smoke Grey"],
    ["Nomad Paracord Keychain Carabiner", "Nomad Gear", 69000, 0, 90, "Black", "Olive"],
    ["Aurelia Long Zip-Around Wallet", "Aurelia", 249000, 10, 210, "Nude", "Black"],
    ["Manifest Heavy Ribbed Crew Socks (3-Pack)", "R.O.X. Studio", 99000, 0, 160, "White/Black/Grey", "Earth Tone"],
    ["Sora Slim Acetate Hair Headband", "Sora Studio", 89000, 10, 95, "Tortoise", "Black"],
    ["Vero Silk Jacquard Necktie", "Vero Menswear", 169000, 0, 130, "Midnight Navy", "Burgundy"],
    ["Nomad Compact Automatic Umbrella", "Nomad Gear", 159000, 15, 340, "Matte Black", "Navy"],
    ["Noir Magnetic Eyewear Case", "Noir Basics", 95000, 0, 140, "Black", "Tan"],
  ],

  "jam-tangan": [
    ["Chronos Minimalist Field Watch 38mm", "Chronos", 699000, 30, 280, "Black Dial/Olive", "Cream Dial/Black"],
    ["Chronos Heritage Leather Watch", "Chronos", 789000, 15, 290, "Silver/Brown", "Gold/Black"],
    ["Aurelia Petite Mesh Watch 30mm", "Aurelia", 649000, 10, 240, "Rose Gold", "Silver"],
    ["Veloce Chronograph Steel 42mm", "Veloce", 1190000, 20, 360, "Midnight Blue", "Stealth Black"],
    ["Noir Matte Digital Retro Watch", "Noir Basics", 349000, 0, 210, "Matte Black", "Gunmetal"],
    ["KALA Ceramic Dial Dress Watch", "KALA Wear", 859000, 15, 270, "Pearl White", "Obsidian"],
    ["Chronos Diver Automatic 40mm", "Chronos", 1490000, 25, 390, "Ocean Blue", "Emerald Green"],
    ["Aurelia Rectangular Tank Watch", "Aurelia", 729000, 10, 230, "Gold/Black Leather", "Silver/Brown"],
    ["Veloce Dual-Time Travel Watch", "Veloce", 949000, 15, 320, "Black/Red", "Silver/Navy"],
    ["Noir Bauhaus Slim Quartz 39mm", "Noir Basics", 599000, 0, 250, "White Dial", "Charcoal Dial"],
    ["Chronos Solar-Powered Field 40mm", "Chronos", 989000, 20, 300, "Khaki Strap", "Black Strap"],
    ["Sora Mother-of-Pearl Dial Watch", "Sora Studio", 799000, 15, 240, "Rose Gold", "Silver"],
    ["Veloce Silicone Sport Chronometer", "Veloce", 549000, 10, 260, "Matte Black", "Cobalt Blue"],
    ["Chronos Pilot Flieger Leather 41mm", "Chronos", 1090000, 20, 330, "Black/Tan", "Navy/Brown"],
    ["KALA Minimalist Bangle Watch 26mm", "KALA Wear", 679000, 0, 220, "Gold", "Silver"],
    ["Noir Skeleton Mechanical Watch", "Noir Basics", 1590000, 25, 370, "Gunmetal", "Silver"],
    ["Chronos Titanium Ultralight 39mm", "Chronos", 1250000, 15, 260, "Brushed Titanium", "Stealth Grey"],
    ["Aurelia Roman Numeral Classic 32mm", "Aurelia", 689000, 10, 240, "Champagne", "Silver"],
    ["Veloce Tactical Shock-Resist Digital", "Veloce", 459000, 0, 280, "Army Olive", "All Black"],
    ["KALA Two-Tone Jubilee Bracelet Watch", "KALA Wear", 899000, 15, 310, "Silver/Gold", "Silver/Rose Gold"],
  ],

  perhiasan: [
    ["Sora Stainless Curb Chain Necklace", "Sora", 149000, 0, 120, "Silver", "Gold"],
    ["Aurelia Freshwater Pearl Studs", "Aurelia", 179000, 15, 90, "White Pearl/Gold", "White Pearl/Silver"],
    ["Noir Signet Minimalist Ring", "Noir Basics", 129000, 10, 85, "Brushed Silver", "Matte Black"],
    ["Sora Dainty Herringbone Bracelet", "Sora", 139000, 0, 95, "Gold", "Silver"],
    ["KALA Sculptural Hoop Earrings", "KALA Wear", 159000, 20, 100, "Gold", "Silver"],
    ["Lume Layered Pendant Necklace", "Lume Studio", 189000, 0, 110, "Gold", "Rose Gold"],
    ["Aurelia Pavé Solitaire Ring", "Aurelia", 219000, 15, 90, "Silver", "Gold"],
    ["Sora Minimalist Ear Cuff Set (Isi 3)", "Sora", 119000, 0, 80, "Gold", "Silver"],
    ["Noir Braided Leather & Steel Bracelet", "Noir Basics", 149000, 10, 105, "Black/Silver", "Brown/Black"],
    ["KALA Baroque Pearl Drop Earrings", "KALA Wear", 199000, 15, 95, "Gold", "Silver"],
    ["Lume Paperclip Link Choker", "Lume Studio", 169000, 0, 115, "Gold", "Silver"],
    ["Aurelia Stackable Thin Ring Set (Isi 5)", "Aurelia", 159000, 20, 85, "Gold", "Rose Gold"],
    ["Sora Tennis Zirconia Bracelet", "Sora", 249000, 15, 100, "Silver", "Gold"],
    ["Noir Box Chain Pendant Necklace", "Noir Basics", 159000, 0, 115, "Brushed Silver", "Gunmetal"],
    ["KALA Twisted Croissant Dome Ring", "KALA Wear", 139000, 10, 85, "Gold", "Silver"],
    ["Lume Huggie Mini Hoop Earrings", "Lume Studio", 109000, 0, 80, "Gold", "Silver"],
    ["Aurelia Beaded Anklet Waterproof", "Aurelia", 115000, 10, 85, "Gold", "Silver"],
    ["Sora Open Cuff Bangle Minimalist", "Sora", 179000, 15, 110, "Gold", "Brushed Silver"],
    ["KALA Emerald-Cut Birthstone Pendant", "KALA Wear", 229000, 20, 95, "Emerald/Gold", "Sapphire/Silver"],
    ["Noir Matte Titanium Band Ring", "Noir Basics", 169000, 0, 90, "Matte Black", "Brushed Titanium"],
  ],

  "pakaian-olahraga": [
    ["Aether Dry-Fit Running Tee", "Aether Run", 199000, 20, 200, "Cobalt Blue", "Graphite"],
    ["Aether 2-in-1 Training Shorts", "Aether Run", 239000, 10, 260, "Black", "Slate Grey"],
    ["FlexForm High-Support Sports Bra", "FlexForm", 219000, 0, 190, "Black", "Sage"],
    ["FlexForm Sculpt Yoga Leggings", "FlexForm", 289000, 15, 300, "Charcoal", "Deep Plum"],
    ["Aether Packable Windbreaker Jacket", "Aether Run", 369000, 25, 290, "Black", "Neon Ash"],
    ["Veloce Compression Performance Socks", "Veloce", 89000, 0, 120, "White", "Black"],
    ["Aether Seamless Marathon Singlet", "Aether Run", 179000, 10, 160, "White", "Electric Blue"],
    ["FlexForm Biker Shorts 7 Inch", "FlexForm", 199000, 15, 220, "Jet Black", "Espresso"],
    ["Aether Thermal Long-Sleeve Base Layer", "Aether Run", 249000, 0, 250, "Black", "Navy"],
    ["Veloce Woven Track Pants", "Veloce", 319000, 15, 380, "Black", "Dark Grey"],
    ["FlexForm Cropped Mesh Workout Top", "FlexForm", 189000, 0, 190, "Cloud White", "Dusty Rose"],
    ["Aether Reflective Running Cap", "Aether Run", 139000, 10, 140, "Black", "White"],
    ["Veloce Zip-Up Training Hoodie", "Veloce", 359000, 20, 480, "Heather Grey", "Black"],
    ["FlexForm Flare Studio Yoga Pants", "FlexForm", 299000, 10, 320, "Black", "Olive"],
    ["Aether Half-Zip Running Pullover", "Aether Run", 279000, 15, 280, "Navy", "Slate"],
    ["Veloce Gym Sleeveless Muscle Tank", "Veloce", 159000, 0, 180, "Charcoal", "Off White"],
    ["FlexForm Cross-Back Pilates Top", "FlexForm", 209000, 10, 200, "Oatmeal", "Black"],
    ["Aether Split-Hem Racing Shorts", "Aether Run", 219000, 15, 190, "Black", "Crimson"],
    ["Veloce Sweat-Wicking Headband & Wristband", "Veloce", 95000, 0, 110, "Black", "White"],
    ["FlexForm Seamless Ribbed Active Set", "FlexForm", 399000, 20, 390, "Sage Green", "Charcoal"],
  ],

  "kecantikan-perawatan": [
    ["Lume Daily Ceramide Moisturizer", "Lume Care", 149000, 10, 210, "Original", "Refill Pack"],
    ["Lume Invisible UV Sunscreen SPF 50+", "Lume Care", 129000, 15, 160, "Dewy Finish", "Matte Finish"],
    ["Sora Velvet Matte Lip Tint", "Sora Beauty", 99000, 0, 110, "Rosewood", "Brick Terracotta"],
    ["Noir Cedarwood Eau de Parfum", "Noir Scent", 329000, 20, 340, "Cedarwood", "Amber Musk"],
    ["Lume Gentle Low-pH Facial Wash", "Lume Care", 89000, 0, 220, "Original", "Calming Tea Tree"],
    ["Sora Niacinamide Brightening Serum", "Sora Beauty", 169000, 15, 180, "Original", "Sensitive Formula"],
    ["Lume Hyaluronic Hydrating Toner", "Lume Care", 119000, 0, 260, "150ml Bottle", "Travel Duo"],
    ["Sora Cushion Foundation SPF 35", "Sora Beauty", 199000, 15, 190, "Ivory Neutral", "Warm Sand"],
    ["Noir Bergamot & Vetiver EDP", "Noir Scent", 349000, 10, 350, "Original", "Intense"],
    ["Lume Retinol Night Renewal Serum", "Lume Care", 189000, 20, 175, "0.5% Mild", "1% Advanced"],
    ["Sora Cream Blush Dewy Cheek", "Sora Beauty", 109000, 0, 120, "Peach Coral", "Soft Berry"],
    ["Lume Centella Calming Clay Mask", "Lume Care", 125000, 10, 240, "Centella", "Mugwort"],
    ["Sora Waterproof Micro Brow Pencil", "Sora Beauty", 79000, 0, 85, "Dark Brown", "Ash Grey"],
    ["Lume Deep Cleansing Oil Makeup Remover", "Lume Care", 159000, 15, 270, "Original", "Chamomile"],
    ["Sora Glossy Plumping Lip Oil", "Sora Beauty", 105000, 0, 115, "Clear Honey", "Sheer Cherry"],
    ["Lume Peptide Eye Cream", "Lume Care", 155000, 10, 140, "Original", "Cooling Tip"],
    ["Sora Translucent Loose Setting Powder", "Sora Beauty", 139000, 15, 185, "Translucent", "Natural Beige"],
    ["Lume AHA BHA Gentle Exfoliating Pads", "Lume Care", 145000, 0, 250, "60 Pads", "Refill Pack"],
    ["Noir Botanical Shea Hand Cream", "Noir Scent", 89000, 10, 150, "Fig & Vetiver", "Sandalwood"],
    ["Lume Rosewater Hydrating Face Mist", "Lume Care", 99000, 0, 210, "Rosewater", "Green Tea"],
  ],

  "perlengkapan-bayi": [
    ["Bubu Organic Cotton Baby Onesie (Set 3)", "Bubu Baby", 159000, 10, 260, "Pastel Cream", "Sky Mist"],
    ["Bubu Muslin Swaddle Blanket 120x120", "Bubu Baby", 129000, 0, 240, "Oat", "Sage"],
    ["Kido Multi-Pocket Diaper Backpack", "Kido Care", 349000, 20, 720, "Warm Grey", "Navy"],
    ["Bubu Soft Silicone Bib & Bowl Set", "Bubu Baby", 139000, 15, 310, "Sand", "Dusty Rose"],
    ["Lume Baby Gentle Hair & Body Wash", "Lume Care", 95000, 0, 360, "Chamomile", "Unscented"],
    ["Bubu Anti-Slip Baby Prewalker Shoes", "Bubu Baby", 119000, 10, 180, "Cream", "Caramel"],
    ["Kido Ergonomic Hip-Seat Baby Carrier", "Kido Care", 429000, 20, 850, "Charcoal", "Sand Beige"],
    ["Bubu Bamboo Hooded Baby Towel", "Bubu Baby", 149000, 0, 340, "White Bear", "Sage Bunny"],
    ["Kido Anti-Colic PPSU Feeding Bottle 240ml", "Kido Care", 135000, 10, 210, "Amber Clear", "Pastel Mint"],
    ["Lume Baby Calming Diaper Rash Cream", "Lume Care", 85000, 0, 160, "Zinc Oxide", "Calendula"],
    ["Bubu Knitted Newborn Hat & Mittens Set", "Bubu Baby", 89000, 10, 140, "Ivory", "Soft Blue"],
    ["Kido Foldable Waterproof Playmat", "Kido Care", 389000, 15, 1200, "Minimalist Grid", "Safari Print"],
    ["Bubu Sleepsack Wearable Blanket", "Bubu Baby", 189000, 0, 290, "Oatmeal", "Dusty Pink"],
    ["Kido Insulated Breastmilk Cooler Bag", "Kido Care", 219000, 15, 450, "Black", "Warm Taupe"],
    ["Bubu Soft Silicone Teether Toy Set", "Bubu Baby", 79000, 0, 130, "Earth Tone", "Pastel"],
    ["Kido Portable Changing Pad Mat", "Kido Care", 129000, 10, 280, "Grey", "Olive"],
    ["Bubu Cotton Burp Cloths (Pack of 5)", "Bubu Baby", 109000, 0, 220, "Neutral Mix", "Pastel Mix"],
    ["Lume Baby Organic Moisturizing Lotion", "Lume Care", 99000, 10, 310, "Oat Extract", "Unscented"],
    ["Kido Baby Nail Clipper & Grooming Kit", "Kido Care", 115000, 0, 190, "Sage", "Cream"],
    ["Bubu Plush Stroller Liner Cushion", "Bubu Baby", 179000, 15, 380, "Cloud Grey", "Oat Beige"],
  ],
};

async function main() {
  // 1. Seed 12 Kategori
  const categories = [
    { name: "Pakaian Pria", slug: "pakaian-pria" },
    { name: "Pakaian Wanita", slug: "pakaian-wanita" },
    { name: "Pakaian Anak", slug: "pakaian-anak" },
    { name: "Sepatu Pria", slug: "sepatu-pria" },
    { name: "Sepatu Wanita", slug: "sepatu-wanita" },
    { name: "Tas", slug: "tas" },
    { name: "Aksesoris", slug: "aksesoris" },
    { name: "Jam Tangan", slug: "jam-tangan" },
    { name: "Perhiasan", slug: "perhiasan" },
    { name: "Pakaian Olahraga", slug: "pakaian-olahraga" },
    { name: "Kecantikan & Perawatan", slug: "kecantikan-perawatan" },
    { name: "Perlengkapan Bayi", slug: "perlengkapan-bayi" },
  ];

  const categoryMap = new Map<string, string>();
  for (const category of categories) {
    const saved = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
    categoryMap.set(saved.slug, saved.id);
  }
  console.log(`Seed kategori selesai (${categories.length} kategori)`);

  // 2. Seed Akun (Admin, 3 Seller, Buyer + Alamat)
  const hashedPassword = await bcrypt.hash("password123", 10);

  await prisma.user.upsert({
    where: { email: "admin@rox.com" },
    update: { role: Role.ADMIN },
    create: {
      name: "Admin ROX",
      email: "admin@rox.com",
      password: hashedPassword,
      role: Role.ADMIN,
      emailVerified: new Date(),
    },
  });

  // Seller 1 — Approved
  const seller1User = await prisma.user.upsert({
    where: { email: "seller@rox.com" },
    update: { role: Role.SELLER },
    create: {
      name: "Seller ROX",
      email: "seller@rox.com",
      password: hashedPassword,
      role: Role.SELLER,
      emailVerified: new Date(),
    },
  });

  const sellerRox = await prisma.seller.upsert({
    where: { userId: seller1User.id },
    update: {},
    create: {
      userId: seller1User.id,
      storeName: "ROX Official Store",
      description: "Toko resmi fashion, sepatu, dan aksesoris editorial R.O.X.",
      isApproved: true,
      storeAddress: "Jl. Ahmad Yani KM 5 No. 10",
      storeCity: "Banjarmasin",
      storePostalCode: "70249",
    },
  });

  // Seller 2 — Approved
  const seller2User = await prisma.user.upsert({
    where: { email: "kala@rox.com" },
    update: { role: Role.SELLER },
    create: {
      name: "Nadia Kusuma",
      email: "kala@rox.com",
      password: hashedPassword,
      role: Role.SELLER,
      emailVerified: new Date(),
    },
  });

  const sellerKala = await prisma.seller.upsert({
    where: { userId: seller2User.id },
    update: {},
    create: {
      userId: seller2User.id,
      storeName: "KALA Collective",
      description: "Kurasi busana minimalis, perhiasan, dan perawatan harian.",
      isApproved: true,
      storeAddress: "Jl. Lambung Mangkurat No. 22",
      storeCity: "Banjarmasin",
      storePostalCode: "70111",
    },
  });

  // Seller 3 — Pending (untuk demo persetujuan di /admin/sellers)
  const pendingSellerUser = await prisma.user.upsert({
    where: { email: "seller2@rox.com" },
    update: { role: Role.SELLER },
    create: {
      name: "Raka Pratama",
      email: "seller2@rox.com",
      password: hashedPassword,
      role: Role.SELLER,
      emailVerified: new Date(),
    },
  });

  await prisma.seller.upsert({
    where: { userId: pendingSellerUser.id },
    update: {},
    create: {
      userId: pendingSellerUser.id,
      storeName: "Banua Streetwear",
      description: "Brand streetwear lokal dengan potongan boxy dan bahan heavyweight.",
      isApproved: false,
      storeAddress: "Jl. A. Yani KM 37",
      storeCity: "Banjarbaru",
      storePostalCode: "70711",
    },
  });

  // Buyer + Alamat Default
  const buyerUser = await prisma.user.upsert({
    where: { email: "buyer@rox.com" },
    update: { role: Role.BUYER },
    create: {
      name: "Buyer ROX",
      email: "buyer@rox.com",
      password: hashedPassword,
      role: Role.BUYER,
      emailVerified: new Date(),
    },
  });

  const existingAddress = await prisma.address.findFirst({
    where: { userId: buyerUser.id },
  });
  if (!existingAddress) {
    await prisma.address.create({
      data: {
        userId: buyerUser.id,
        label: "Rumah",
        recipient: "Buyer ROX",
        phone: "081234567890",
        fullAddress: "Jl. Pangeran Antasari No. 45, Kel. Pekapuran Laut",
        city: "Banjarmasin",
        postalCode: "70234",
        isDefault: true,
      },
    });
  }
  console.log("Seed akun selesai (admin, 3 seller, buyer + alamat)");

  // 3. Ambil pool foto asli dari DummyJSON secara paralel
  console.log("Mengambil foto produk dari DummyJSON...");
  const imagePool = await fetchDummyPools();

  // 4. Seed 240 Produk (20 produk per kategori)
  let totalSeeded = 0;

  for (const [categorySlug, items] of Object.entries(CATALOG_BY_CATEGORY)) {
    const categoryId = categoryMap.get(categorySlug);
    if (!categoryId) continue;

    const prefix = CATEGORY_PREFIX[categorySlug] ?? "prd";
    const descNote = CATEGORY_DESC_NOTE[categorySlug] ?? "";

    for (let idx = 0; idx < items.length; idx++) {
      const [name, brand, price, discountPercent, weight, color1, color2] = items[idx];
      const slug = `${prefix}-${toSlug(name)}`;
      const sellerId = idx % 2 === 0 ? sellerRox.id : sellerKala.id;
      const description = `${name} dari ${brand}. ${descNote}`;
      const images = pickImagesForItem(imagePool, categorySlug, idx, name);
      const variants = buildVariants(categorySlug, color1, color2);

      await prisma.product.upsert({
        where: { slug },
        update: {
          categoryId,
          name,
          brand,
          description,
          price,
          discountPercent,
          weight,
          images: {
            deleteMany: {},
            create: images,
          },
        },
        create: {
          sellerId,
          categoryId,
          name,
          slug,
          brand,
          description,
          price,
          discountPercent,
          weight,
          isActive: true,
          images: { create: images },
          variants: { create: variants },
        },
      });

      totalSeeded++;
    }

    console.log(`  - ${categorySlug}: ${items.length} produk selesai`);
  }

  console.log(`Seed katalog selesai: ${totalSeeded} produk (20 produk × 12 kategori)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });