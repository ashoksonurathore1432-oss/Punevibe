import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  admins,
  menuCategories,
  menuItems,
  qrCodes,
  restaurantSettings,
  restaurantTables,
} from './schema.ts';

const IMG_HERO = '/src/assets/images/cafe_hero_banner_1798120798060.jpg';
const IMG_PIZZA = '/src/assets/images/artisan_pizza_spread_1798120796933.jpg';
const IMG_BURGER = '/src/assets/images/gourmet_burger_sandwich_1798120799224.jpg';
const IMG_PASTA = '/src/assets/images/creamy_pasta_bowl_1798120799382.jpg';
const IMG_BEVERAGE = '/src/assets/images/cold_coffee_shakes_1798120799092.jpg';
const IMG_DESSERT = '/src/assets/images/chocolate_lava_dessert_1798120800091.jpg';

export async function generateQrDataUrl(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 600,
    margin: 2,
    color: {
      dark: '#141210',
      light: '#FAF7F2',
    },
    errorCorrectionLevel: 'H',
  });
}

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(baseUrl?: string): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed(baseUrl).catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(baseUrl?: string): Promise<void> {
  const origin = (baseUrl || process.env['APP_URL'] || 'http://localhost:3000').replace(/\/+$/, '');

  // 1. Seed initial restaurant settings if empty
  const existingSettings = await db.select({ id: restaurantSettings.id }).from(restaurantSettings).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(restaurantSettings).values({
      restaurantName: 'PUNE VIBES',
      tagline: 'Scan. Order. Enjoy the Vibes.',
      logoUrl: '',
      contactNumber: '+91 98220 45102',
      email: 'hello@punevibes.cafe',
      address: 'Lane 6, Koregaon Park, Pune, Maharashtra 411001',
      gstin: '',
      currency: 'INR',
      gstEnabled: true,
      gstRate: 5,
      gstInclusive: false,
      serviceChargeEnabled: false,
      serviceChargeRate: 5,
      otherChargeLabel: '',
      otherChargeAmount: 0,
      defaultPrepTimeMinutes: 20,
      notificationsEnabled: true,
    });
  }

  // 2. Seed initial owner admin record if empty
  const existingAdmins = await db.select({ id: admins.id }).from(admins).limit(1);
  if (existingAdmins.length === 0) {
    const ownerEmail = (process.env['ADMIN_OWNER_EMAIL'] || 'gor245235@gmail.com')
      .toLowerCase()
      .trim();
    await db
      .insert(admins)
      .values({
        email: ownerEmail,
        displayName: 'Pune Vibes Owner',
        role: 'owner',
        isActive: true,
      })
      .onConflictDoNothing();
  }

  // 3. Seed categories & exact demo menu if categories empty
  const existingCats = await db.select({ id: menuCategories.id }).from(menuCategories).limit(1);
  if (existingCats.length === 0) {
    const categorySeed = [
      {
        slug: 'pizza',
        name: 'Pizza Collection',
        subtitle: 'Hand-stretched sourdough crust baked over high flame.',
        pageNumber: 2,
        heroImageUrl: IMG_PIZZA,
        sortOrder: 1,
        items: [
          {
            name: 'Classic Margherita',
            description: 'San Marzano style tomato sauce, fresh buffalo mozzarella, and fragrant basil leaves.',
            priceInr: 179,
            imageUrl: IMG_PIZZA,
            isVeg: true,
          },
          {
            name: 'Farm Fresh Pizza',
            description: 'Crisp bell peppers, sweet corn, red onions, black olives, and melted mozzarella.',
            priceInr: 229,
            imageUrl: IMG_PIZZA,
            isVeg: true,
          },
          {
            name: 'Cheese Burst Pizza',
            description: 'Double molten cheddar core wrapped in golden crust with herbs and garlic oil.',
            priceInr: 249,
            imageUrl: IMG_PIZZA,
            isVeg: true,
          },
          {
            name: 'Peri Peri Pizza',
            description: 'Smoky roasted veggies tossed in house peri peri glaze with jalapeños and mozzarella.',
            priceInr: 239,
            imageUrl: IMG_PIZZA,
            isVeg: true,
          },
          {
            name: 'Paneer Tikka Pizza',
            description: 'Char-grilled spiced paneer tikka, pickled onions, coriander, and rich makhani tomato base.',
            priceInr: 259,
            imageUrl: IMG_PIZZA,
            isVeg: true,
          },
        ],
      },
      {
        slug: 'burgers-sandwiches',
        name: 'Burgers & Sandwiches',
        subtitle: 'Toasted brioche stacks and golden butter-pressed cafe sandwiches.',
        pageNumber: 3,
        heroImageUrl: IMG_BURGER,
        sortOrder: 2,
        items: [
          {
            name: 'Classic Veg Burger',
            description: 'Crispy herb-potato patty, crisp iceberg lettuce, sliced tomato, and house tangy mayo.',
            priceInr: 99,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Cheese Blast Burger',
            description: 'Crisp patty layered with molten cheddar sauce, pickled gherkins, and caramelised onion.',
            priceInr: 139,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Crispy Paneer Burger',
            description: 'Golden spiced cottage cheese fillet, chipotle emulsion, and crunchy slaw on brioche.',
            priceInr: 159,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Double Cheese Burger',
            description: 'Twin stacked patties, double aged cheddar melt, smoky mustard aioli, and toasted sesame bun.',
            priceInr: 179,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Grilled Cheese Sandwich',
            description: 'Artisanal sourdough toasted crisp with a rich blend of mozzarella, cheddar, and herb butter.',
            priceInr: 129,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Corn Cheese Sandwich',
            description: 'Sweet golden corn, fresh green chilli, black pepper, and creamy cheese melt.',
            priceInr: 149,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Paneer Tikka Sandwich',
            description: 'Smoky tandoori paneer chunks, mint chutney spread, crunchy peppers, and melted cheese.',
            priceInr: 159,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
        ],
      },
      {
        slug: 'pasta',
        name: 'Pasta Collection',
        subtitle: 'Al dente penne finished to order in velvety slow-simmered sauces.',
        pageNumber: 4,
        heroImageUrl: IMG_PASTA,
        sortOrder: 3,
        items: [
          {
            name: 'White Sauce Pasta',
            description: 'Silky roasted-garlic Alfredo cream sauce, sautéed broccoli, olives, and aged parmesan.',
            priceInr: 189,
            imageUrl: IMG_PASTA,
            isVeg: true,
          },
          {
            name: 'Red Sauce Pasta',
            description: 'Zesty Arrabbiata tomato reduction, charred cherry tomatoes, chilli flakes, and sweet basil.',
            priceInr: 179,
            imageUrl: IMG_PASTA,
            isVeg: true,
          },
          {
            name: 'Pink Sauce Pasta',
            description: 'Signature rose blend of velvety cream and tangy spiced tomato sauce with herbs and parmesan.',
            priceInr: 209,
            imageUrl: IMG_PASTA,
            isVeg: true,
          },
        ],
      },
      {
        slug: 'fries-snacks',
        name: 'Fries & Snacks',
        subtitle: 'Crisp shareables crafted to pair with your favourite brew.',
        pageNumber: 5,
        heroImageUrl: IMG_HERO,
        sortOrder: 4,
        items: [
          {
            name: 'Classic French Fries',
            description: 'Double-fried golden shoestring potatoes dusted with flaky sea salt.',
            priceInr: 79,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Peri Peri Fries',
            description: 'Crisp fries generously tossed in fiery African bird’s-eye chilli and citrus seasoning.',
            priceInr: 99,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Loaded Cheese Fries',
            description: 'Warm fries smothered in melted cheddar sauce, sliced jalapeños, and smoked paprika.',
            priceInr: 139,
            imageUrl: IMG_BURGER,
            isVeg: true,
          },
          {
            name: 'Garlic Bread',
            description: 'Oven-toasted baguette slices brushed with roasted garlic herb butter and warm mozzarella.',
            priceInr: 119,
            imageUrl: IMG_PIZZA,
            isVeg: true,
          },
        ],
      },
      {
        slug: 'beverages',
        name: 'Cold Coffee & Beverages',
        subtitle: 'House-pulled Arabica espresso blends and bright citrus refreshers.',
        pageNumber: 6,
        heroImageUrl: IMG_BEVERAGE,
        sortOrder: 5,
        items: [
          {
            name: 'Cold Coffee',
            description: 'Our signature thick espresso cold coffee whipped smooth with rich cocoa dusting.',
            priceInr: 119,
            imageUrl: IMG_BEVERAGE,
            isVeg: true,
          },
          {
            name: 'Fresh Lime Soda',
            description: 'Pressed sweet lime over sparkling soda with fresh mint—choose sweet, salted, or mixed.',
            priceInr: 79,
            imageUrl: IMG_BEVERAGE,
            isVeg: true,
          },
        ],
      },
      {
        slug: 'shakes-desserts',
        name: 'Shakes & Desserts',
        subtitle: 'Thick gourmet milkshakes and warm dark-cocoa cafe indulgences.',
        pageNumber: 7,
        heroImageUrl: IMG_DESSERT,
        sortOrder: 6,
        items: [
          {
            name: 'Chocolate Shake',
            description: 'Velvety Belgian-style dark chocolate blended with creamy gelato and whipped cream.',
            priceInr: 149,
            imageUrl: IMG_BEVERAGE,
            isVeg: true,
          },
          {
            name: 'Oreo Shake',
            description: 'Crushed chocolate sandwich cookies spun thick with vanilla cream and cocoa drizzle.',
            priceInr: 169,
            imageUrl: IMG_BEVERAGE,
            isVeg: true,
          },
          {
            name: 'Vanilla Shake',
            description: 'Smooth Madagascar vanilla bean milkshake finished lightly with sweet cream.',
            priceInr: 139,
            imageUrl: IMG_BEVERAGE,
            isVeg: true,
          },
          {
            name: 'Strawberry Shake',
            description: 'Chilled ripe strawberry compote blended into a rich, blush-pink cream shake.',
            priceInr: 149,
            imageUrl: IMG_BEVERAGE,
            isVeg: true,
          },
          {
            name: 'Chocolate Brownie',
            description: 'Warm fudgy dark chocolate walnut brownie with a crackled crisp top.',
            priceInr: 119,
            imageUrl: IMG_DESSERT,
            isVeg: true,
          },
          {
            name: 'Brownie with Ice Cream',
            description: 'Hot dark cocoa brownie paired with a chilled scoop of vanilla bean ice cream.',
            priceInr: 149,
            imageUrl: IMG_DESSERT,
            isVeg: true,
          },
          {
            name: 'Chocolate Lava Cake',
            description: 'Freshly baked dark chocolate cake with a warm molten fudge center and cocoa dust.',
            priceInr: 129,
            imageUrl: IMG_DESSERT,
            isVeg: true,
          },
        ],
      },
    ];

    for (const cat of categorySeed) {
      const [insertedCat] = await db
        .insert(menuCategories)
        .values({
          slug: cat.slug,
          name: cat.name,
          subtitle: cat.subtitle,
          pageNumber: cat.pageNumber,
          heroImageUrl: cat.heroImageUrl,
          sortOrder: cat.sortOrder,
          isActive: true,
        })
        .onConflictDoNothing()
        .returning();

      const catId =
        insertedCat?.id ??
        (
          await db
            .select({ id: menuCategories.id })
            .from(menuCategories)
            .where(eq(menuCategories.slug, cat.slug))
            .limit(1)
        )[0]?.id;

      if (catId) {
        let sortOrder = 1;
        for (const item of cat.items) {
          await db.insert(menuItems).values({
            categoryId: catId,
            name: item.name,
            description: item.description,
            priceInr: item.priceInr,
            imageUrl: item.imageUrl,
            isVeg: item.isVeg,
            isAvailable: true,
            isEnabled: true,
            sortOrder: sortOrder++,
          });
        }
      }
    }
  }

  // 4. Seed 6 cafe tables and unique QR codes if empty
  const existingTables = await db.select({ id: restaurantTables.id }).from(restaurantTables).limit(1);
  if (existingTables.length === 0) {
    const defaultTables = [
      { tableCode: '01', tableName: 'Table 01', seatingCapacity: 2, zone: 'Window Alcove' },
      { tableCode: '02', tableName: 'Table 02', seatingCapacity: 4, zone: 'Main Lounge' },
      { tableCode: '03', tableName: 'Table 03', seatingCapacity: 4, zone: 'Main Lounge' },
      { tableCode: '04', tableName: 'Table 04', seatingCapacity: 6, zone: 'Espresso Bar' },
      { tableCode: '05', tableName: 'Table 05', seatingCapacity: 2, zone: 'Garden Deck' },
      { tableCode: '06', tableName: 'Table 06', seatingCapacity: 4, zone: 'Garden Deck' },
    ];

    for (const tbl of defaultTables) {
      const [insertedTable] = await db
        .insert(restaurantTables)
        .values({
          tableCode: tbl.tableCode,
          tableName: tbl.tableName,
          seatingCapacity: tbl.seatingCapacity,
          zone: tbl.zone,
          isActive: true,
        })
        .returning();

      if (insertedTable) {
        const qrToken = crypto.randomBytes(12).toString('hex');
        const targetUrl = `${origin}/menu?table=${encodeURIComponent(tbl.tableCode)}&t=${qrToken}`;
        const qrDataUrl = await generateQrDataUrl(targetUrl);
        await db.insert(qrCodes).values({
          tableId: insertedTable.id,
          targetUrl,
          qrToken,
          qrDataUrl,
        });
      }
    }
  }
}
