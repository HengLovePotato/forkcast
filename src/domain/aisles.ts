/** Store sections in the order people usually walk them. */
export const AISLES = [
  'produce',
  'bakery',
  'meat_seafood',
  'dairy_eggs',
  'pantry',
  'spices',
  'frozen',
  'drinks',
  'household',
  'other',
] as const;

export type Aisle = (typeof AISLES)[number];

export const AISLE_LABELS: Record<Aisle, string> = {
  produce: 'Fruit & veg',
  bakery: 'Bakery',
  meat_seafood: 'Meat & seafood',
  dairy_eggs: 'Dairy & eggs',
  pantry: 'Pantry & dry goods',
  spices: 'Herbs & spices',
  frozen: 'Frozen',
  drinks: 'Drinks',
  household: 'Household',
  other: 'Other',
};

const OVERRIDES: Array<[RegExp, Aisle]> = [
  [
    /\b(bell peppers?|sweet potato(es)?|spring onions?|bean sprouts?|green beans?|eggplants?)\b/,
    'produce',
  ],
  [
    /\b(stock|broth|sauce|paste|coconut milk|peanut butter|chickpeas?|kidney beans?|black beans?)\b/,
    'pantry',
  ],
  [/\b(ice cream|frozen)\b/, 'frozen'],
];

const KEYWORDS: Array<[Aisle, string[]]> = [
  [
    'spices',
    [
      'salt',
      'pepper',
      'cumin',
      'paprika',
      'turmeric',
      'cinnamon',
      'chilli flakes',
      'chili flakes',
      'oregano',
      'thyme',
      'curry powder',
      'garam masala',
      'coriander seed',
      'nutmeg',
      'bay leaf',
      'star anise',
      'five spice',
      'vanilla',
    ],
  ],
  [
    'meat_seafood',
    [
      'chicken',
      'beef',
      'pork',
      'lamb',
      'mince',
      'bacon',
      'sausage',
      'salmon',
      'tuna',
      'prawn',
      'shrimp',
      'fish',
      'squid',
      'anchov',
      'ikan bilis',
      'turkey',
    ],
  ],
  [
    'dairy_eggs',
    [
      'milk',
      'egg',
      'butter',
      'cheese',
      'yogurt',
      'yoghurt',
      'cream',
      'feta',
      'parmesan',
      'mozzarella',
      'hummus',
      'tofu',
    ],
  ],
  ['bakery', ['bread', 'tortilla', 'wrap', 'pita', 'bun', 'bagel', 'baguette', 'naan']],
  ['frozen', ['peas', 'edamame']],
  ['drinks', ['juice', 'coffee', 'tea', 'soda', 'wine', 'beer', 'water']],
  [
    'household',
    [
      'foil',
      'paper towel',
      'kitchen paper',
      'kitchen roll',
      'cling film',
      'bin bag',
      'detergent',
      'soap',
      'baking paper',
    ],
  ],
  [
    'pantry',
    [
      'rice',
      'pasta',
      'spaghetti',
      'noodle',
      'flour',
      'sugar',
      'oil',
      'vinegar',
      'soy sauce',
      'oats',
      'lentil',
      'bean',
      'chickpea',
      'stock',
      'broth',
      'tomato paste',
      'passata',
      'canned',
      'coconut milk',
      'honey',
      'peanut butter',
      'sauce',
      'tahini',
      'quinoa',
      'baking powder',
      'cornflour',
      'seed',
      'peanut',
      'almond',
      'cashew',
      'walnut',
      'raisin',
    ],
  ],
  [
    'produce',
    [
      'onion',
      'garlic',
      'ginger',
      'tomato',
      'potato',
      'carrot',
      'lettuce',
      'spinach',
      'cucumber',
      'pepper',
      'capsicum',
      'chilli',
      'chili',
      'lemon',
      'lime',
      'banana',
      'apple',
      'berr',
      'avocado',
      'mushroom',
      'broccoli',
      'cabbage',
      'herb',
      'basil',
      'coriander',
      'cilantro',
      'parsley',
      'mint',
      'scallion',
      'spring onion',
      'lemongrass',
      'zucchini',
      'courgette',
      'eggplant',
      'aubergine',
      'kale',
      'celery',
      'leek',
      'sweet potato',
      'corn',
      'bok choy',
      'bean sprout',
      'olive',
      'pandan',
      'leaves',
    ],
  ],
];

/**
 * Guess the store aisle for a new ingredient from its name. Overrides catch names
 * that would otherwise hit a misleading keyword ("eggplant" is not dairy, "fish sauce"
 * is not seafood); after that, earlier keyword groups win, so "black pepper" lands in
 * spices while "red bell pepper" is produce. Users can always change the aisle later.
 */
export function guessAisle(name: string): Aisle {
  const n = name.toLowerCase();
  for (const [pattern, aisle] of OVERRIDES) {
    if (pattern.test(n)) return aisle;
  }
  for (const [aisle, words] of KEYWORDS) {
    if (words.some((w) => n.includes(w))) return aisle;
  }
  return 'other';
}

export function aisleRank(aisle: Aisle): number {
  return AISLES.indexOf(aisle);
}
