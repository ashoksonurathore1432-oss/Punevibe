import type { MenuCategoryDTO } from './types.ts';

const IMG_HERO = './src/assets/images/cafe_hero_banner_1798120798060.jpg';
const IMG_PIZZA = './src/assets/images/artisan_pizza_spread_1798120796933.jpg';
const IMG_BURGER = './src/assets/images/gourmet_burger_sandwich_1798120799224.jpg';
const IMG_PASTA = './src/assets/images/creamy_pasta_bowl_1798120799382.jpg';
const IMG_BEVERAGE = './src/assets/images/cold_coffee_shakes_1798120799092.jpg';
const IMG_DESSERT = './src/assets/images/chocolate_lava_dessert_1798120800091.jpg';

const nowIso = new Date().toISOString();

function makeItem(
  id: number,
  categoryId: number,
  name: string,
  description: string,
  priceInr: number,
  imageUrl: string,
  sortOrder: number,
) {
  return {
    id,
    categoryId,
    name,
    description,
    priceInr,
    imageUrl,
    isVeg: true,
    isAvailable: true,
    isEnabled: true,
    sortOrder,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Built-in fallback menu used when the live API is unreachable (for example,
 * offline mode or static GitHub Pages hosting) so visitors never see an empty
 * menu error screen.
 */
export const DEFAULT_MENU_CATEGORIES: MenuCategoryDTO[] = [
  {
    id: 1,
    slug: 'pizza',
    name: 'Pizza Collection',
    subtitle: 'Hand-stretched sourdough crust baked over high flame.',
    pageNumber: 2,
    heroImageUrl: IMG_PIZZA,
    sortOrder: 1,
    isActive: true,
    items: [
      makeItem(1, 1, 'Classic Margherita', 'San Marzano style tomato sauce, fresh buffalo mozzarella, and fragrant basil leaves.', 179, IMG_PIZZA, 1),
      makeItem(2, 1, 'Farm Fresh Pizza', 'Crisp bell peppers, sweet corn, red onions, black olives, and melted mozzarella.', 229, IMG_PIZZA, 2),
      makeItem(3, 1, 'Cheese Burst Pizza', 'Double molten cheddar core wrapped in golden crust with herbs and garlic oil.', 249, IMG_PIZZA, 3),
      makeItem(4, 1, 'Peri Peri Pizza', 'Smoky roasted veggies tossed in house peri peri glaze with jalapeños and mozzarella.', 239, IMG_PIZZA, 4),
      makeItem(5, 1, 'Paneer Tikka Pizza', 'Char-grilled spiced paneer tikka, pickled onions, coriander, and rich makhani tomato base.', 259, IMG_PIZZA, 5),
    ],
  },
  {
    id: 2,
    slug: 'burgers-sandwiches',
    name: 'Burgers & Sandwiches',
    subtitle: 'Toasted brioche stacks and golden butter-pressed cafe sandwiches.',
    pageNumber: 3,
    heroImageUrl: IMG_BURGER,
    sortOrder: 2,
    isActive: true,
    items: [
      makeItem(6, 2, 'Classic Veg Burger', 'Crispy herb-potato patty, crisp iceberg lettuce, sliced tomato, and house tangy mayo.', 99, IMG_BURGER, 1),
      makeItem(7, 2, 'Cheese Blast Burger', 'Crisp patty layered with molten cheddar sauce, pickled gherkins, and caramelised onion.', 139, IMG_BURGER, 2),
      makeItem(8, 2, 'Crispy Paneer Burger', 'Golden spiced cottage cheese fillet, chipotle emulsion, and crunchy slaw on brioche.', 159, IMG_BURGER, 3),
      makeItem(9, 2, 'Double Cheese Burger', 'Twin stacked patties, double aged cheddar melt, smoky mustard aioli, and toasted sesame bun.', 179, IMG_BURGER, 4),
      makeItem(10, 2, 'Grilled Cheese Sandwich', 'Artisanal sourdough toasted crisp with a rich blend of mozzarella, cheddar, and herb butter.', 129, IMG_BURGER, 5),
      makeItem(11, 2, 'Corn Cheese Sandwich', 'Sweet golden corn, fresh green chilli, black pepper, and creamy cheese melt.', 149, IMG_BURGER, 6),
      makeItem(12, 2, 'Paneer Tikka Sandwich', 'Smoky tandoori paneer chunks, mint chutney spread, crunchy peppers, and melted cheese.', 159, IMG_BURGER, 7),
    ],
  },
  {
    id: 3,
    slug: 'pasta',
    name: 'Pasta Collection',
    subtitle: 'Al dente penne finished to order in velvety slow-simmered sauces.',
    pageNumber: 4,
    heroImageUrl: IMG_PASTA,
    sortOrder: 3,
    isActive: true,
    items: [
      makeItem(13, 3, 'White Sauce Pasta', 'Silky roasted-garlic Alfredo cream sauce, sautéed broccoli, olives, and aged parmesan.', 189, IMG_PASTA, 1),
      makeItem(14, 3, 'Red Sauce Pasta', 'Zesty Arrabbiata tomato reduction, charred cherry tomatoes, chilli flakes, and sweet basil.', 179, IMG_PASTA, 2),
      makeItem(15, 3, 'Pink Sauce Pasta', 'Signature rose blend of velvety cream and tangy spiced tomato sauce with herbs and parmesan.', 209, IMG_PASTA, 3),
    ],
  },
  {
    id: 4,
    slug: 'fries-snacks',
    name: 'Fries & Snacks',
    subtitle: 'Crisp shareables crafted to pair with your favourite brew.',
    pageNumber: 5,
    heroImageUrl: IMG_HERO,
    sortOrder: 4,
    isActive: true,
    items: [
      makeItem(16, 4, 'Classic French Fries', 'Double-fried golden shoestring potatoes dusted with flaky sea salt.', 79, IMG_BURGER, 1),
      makeItem(17, 4, 'Peri Peri Fries', 'Crisp fries generously tossed in fiery African bird’s-eye chilli and citrus seasoning.', 99, IMG_BURGER, 2),
      makeItem(18, 4, 'Loaded Cheese Fries', 'Warm fries smothered in melted cheddar sauce, sliced jalapeños, and smoked paprika.', 139, IMG_BURGER, 3),
      makeItem(19, 4, 'Garlic Bread', 'Oven-toasted baguette slices brushed with roasted garlic herb butter and warm mozzarella.', 119, IMG_PIZZA, 4),
    ],
  },
  {
    id: 5,
    slug: 'beverages',
    name: 'Cold Coffee & Beverages',
    subtitle: 'House-pulled Arabica espresso blends and bright citrus refreshers.',
    pageNumber: 6,
    heroImageUrl: IMG_BEVERAGE,
    sortOrder: 5,
    isActive: true,
    items: [
      makeItem(20, 5, 'Cold Coffee', 'Our signature thick espresso cold coffee whipped smooth with rich cocoa dusting.', 119, IMG_BEVERAGE, 1),
      makeItem(21, 5, 'Fresh Lime Soda', 'Pressed sweet lime over sparkling soda with fresh mint—choose sweet, salted, or mixed.', 79, IMG_BEVERAGE, 2),
    ],
  },
  {
    id: 6,
    slug: 'shakes-desserts',
    name: 'Shakes & Desserts',
    subtitle: 'Thick gourmet milkshakes and warm dark-cocoa cafe indulgences.',
    pageNumber: 7,
    heroImageUrl: IMG_DESSERT,
    sortOrder: 6,
    isActive: true,
    items: [
      makeItem(22, 6, 'Chocolate Shake', 'Velvety Belgian-style dark chocolate blended with creamy gelato and whipped cream.', 149, IMG_BEVERAGE, 1),
      makeItem(23, 6, 'Oreo Shake', 'Crushed chocolate sandwich cookies spun thick with vanilla cream and cocoa drizzle.', 169, IMG_BEVERAGE, 2),
      makeItem(24, 6, 'Vanilla Shake', 'Smooth Madagascar vanilla bean milkshake finished lightly with sweet cream.', 139, IMG_BEVERAGE, 3),
      makeItem(25, 6, 'Strawberry Shake', 'Chilled ripe strawberry compote blended into a rich, blush-pink cream shake.', 149, IMG_BEVERAGE, 4),
      makeItem(26, 6, 'Chocolate Brownie', 'Warm fudgy dark chocolate walnut brownie with a crackled crisp top.', 119, IMG_DESSERT, 5),
      makeItem(27, 6, 'Brownie with Ice Cream', 'Hot dark cocoa brownie paired with a chilled scoop of vanilla bean ice cream.', 149, IMG_DESSERT, 6),
      makeItem(28, 6, 'Chocolate Lava Cake', 'Freshly baked dark chocolate cake with a warm molten fudge center and cocoa dust.', 129, IMG_DESSERT, 7),
    ],
  },
];
