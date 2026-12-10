import { api } from '../../packages/api/client';
import { realtimeBus } from '../../packages/api/realtime';
import type {
  Restaurant,
  MenuCategory,
  MenuItem,
  Table,
  Order,
  Employee,
  InventoryItem,
  BusinessDay,
  CustomerRequest,
  User,
} from '../../packages/types';

export type DemoPresetType = 'RESTAURANT' | 'FOOD_CART' | 'BAR';

let originalFetch: typeof window.fetch | null = null;

function buildSeedData(preset: DemoPresetType) {
  const restId = `demo-${preset.toLowerCase()}-01`;
  const now = new Date().toISOString();

  const venueName =
    preset === 'FOOD_CART'
      ? 'Mumbai Street Rolls (Demo)'
      : preset === 'BAR'
        ? 'THE START Lounge (Demo)'
        : 'THE START Bistro (Demo)';

  const enabledModules =
    preset === 'FOOD_CART'
      ? ['kitchen', 'billing', 'tables', 'inventory']
      : ['kitchen', 'bar', 'waiter', 'billing', 'tables', 'hookah', 'inventory'];

  const restaurant: Restaurant = {
    id: restId,
    orgId: 'demo-org-01',
    name: venueName,
    slug: 'demo',
    publicSlug: 'demo',
    cuisine: preset === 'FOOD_CART' ? 'Street Food & Rolls' : 'Multi-Cuisine & Lounge',
    businessType: preset === 'FOOD_CART' ? 'FOOD_CART' : preset === 'BAR' ? 'BAR' : 'RESTAURANT',
    hasBar: preset !== 'FOOD_CART',
    hasTables: true,
    hasKitchen: true,
    hasWaiter: preset !== 'FOOD_CART',
    hasInventory: true,
    hasBilling: true,
    enabledModules,
    ...({ hasHookah: preset !== 'FOOD_CART' } as any),
    address: 'Demo Avenue, Bandra West',
    city: 'Mumbai',
    country: 'India',
    phone: '+91 98765 00000',
    email: 'demo@dinely.food',
    taxPercentage: 5,
    invoicePrefix: 'INV-',
    invoiceStartingNumber: 1001,
    currency: 'INR (₹)',
    timezone: 'Asia/Kolkata',
    isApproved: true,
    status: 'OPEN',
    lifecycleStatus: 'LIVE',
    rating: 4.9,
    activeOrdersCount: 3,
    tablesCount: preset === 'FOOD_CART' ? 6 : 10,
    totalTablesCount: preset === 'FOOD_CART' ? 6 : 10,
    theme: {
      restaurantId: restId,
      restaurantName: venueName,
      logo: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80',
      primaryColor: '#f59e0b',
      secondaryColor: '#1e293b',
      accentColor: '#f59e0b',
      backgroundColor: '#0b0d11',
      textColor: '#f8fafc',
      fontFamily: 'sans',
      borderRadius: 'lg',
    } as any,
  };

  const categories: MenuCategory[] =
    preset === 'FOOD_CART'
      ? [
        { id: 'cat-1', restaurantId: restId, name: 'Kathi Rolls & Wraps', sortOrder: 1, isActive: true } as any,
        { id: 'cat-2', restaurantId: restId, name: 'Street Chaat & Snacks', sortOrder: 2, isActive: true } as any,
        { id: 'cat-5', restaurantId: restId, name: 'Chai, Lassi & Coolers', sortOrder: 3, isActive: true } as any,
      ]
      : [
        { id: 'cat-1', restaurantId: restId, name: 'Indian Starters & Tandoor', sortOrder: 1, isActive: true } as any,
        { id: 'cat-2', restaurantId: restId, name: 'Indian Main Course', sortOrder: 2, isActive: true } as any,
        { id: 'cat-3', restaurantId: restId, name: 'Biryani, Rice & Breads', sortOrder: 3, isActive: true } as any,
        { id: 'cat-4', restaurantId: restId, name: 'Bistro & Bar Bites', sortOrder: 4, isActive: true } as any,
        { id: 'cat-5', restaurantId: restId, name: 'Mocktails & Beverages', sortOrder: 5, isActive: true } as any,
        { id: 'cat-6', restaurantId: restId, name: 'Craft Cocktails & Bar', sortOrder: 6, isActive: true } as any,
        { id: 'cat-7', restaurantId: restId, name: 'Desserts', sortOrder: 7, isActive: true } as any,
        { id: 'cat-8', restaurantId: restId, name: 'Hookah & Shisha Lounge', sortOrder: 8, isActive: true } as any,
      ];

  const menuItems: MenuItem[] =
    preset === 'FOOD_CART'
      ? [
        {
          id: 'item-fc-1',
          restaurantId: restId,
          categoryId: 'cat-1',
          name: 'Paneer Tikka Kathi Roll',
          description: 'Char-grilled smoky paneer, mint chutney & pickled onions wrapped in flaky paratha.',
          price: 180,
          image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 7,
        } as any,
        {
          id: 'item-fc-2',
          restaurantId: restId,
          categoryId: 'cat-1',
          name: 'Double Egg Chicken Tikka Roll',
          description: 'Spiced tandoori chicken & egg-griddled laccha paratha with kasundi.',
          price: 220,
          image: 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=300&auto=format&fit=crop&q=80',
          isVeg: false,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 8,
        } as any,
        {
          id: 'item-fc-3',
          restaurantId: restId,
          categoryId: 'cat-2',
          name: 'Mumbai Masala Vada Pav (2 pcs)',
          description: 'Crispy batata vada in soft pav with dry garlic thecha & fried green chilli.',
          price: 90,
          image: 'https://images.unsplash.com/photo-1606491956689-2ea866880c84?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 5,
        } as any,
        {
          id: 'item-fc-4',
          restaurantId: restId,
          categoryId: 'cat-2',
          name: 'Pani Puri Shots (8 pcs)',
          description: 'Crisp puris stuffed with spiced ragda, mint-coriander & sweet tamarind water.',
          price: 110,
          image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 4,
        } as any,
        {
          id: 'item-fc-5',
          restaurantId: restId,
          categoryId: 'cat-5',
          name: 'Cutting Masala Chai',
          description: 'Strong Assam tea brewed with crushed ginger, cardamom & whole milk.',
          price: 50,
          image: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          prepTimeMinutes: 3,
        } as any,
        {
          id: 'item-fc-6',
          restaurantId: restId,
          categoryId: 'cat-5',
          name: 'Alphonso Mango Lassi',
          description: 'Thick chilled yogurt blended with Ratnagiri mango & saffron.',
          price: 140,
          image: 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          prepTimeMinutes: 3,
        } as any,
        {
          id: 'item-fc-7',
          restaurantId: restId,
          categoryId: 'cat-5',
          name: 'Kala Khatta Nimbu Cooler',
          description: 'Tangy jamun-kokum street cooler with crushed ice & black salt.',
          price: 110,
          image: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          prepTimeMinutes: 3,
        } as any,
      ]
      : [
        // Indian Starters & Tandoor
        {
          id: 'item-1',
          restaurantId: restId,
          categoryId: 'cat-1',
          name: 'Paneer Tikka Angara',
          description: 'Char-grilled cottage cheese cubes marinated in smoked Kashmiri chilli & hung curd.',
          price: 340,
          image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 12,
        } as any,
        {
          id: 'item-2',
          restaurantId: restId,
          categoryId: 'cat-1',
          name: 'Murgh Malai Kebab',
          description: 'Tender chicken morsels marinated in cream, cardamom, cheese & green chilli.',
          price: 420,
          image: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=300&auto=format&fit=crop&q=80',
          isVeg: false,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 14,
        } as any,
        {
          id: 'item-3',
          restaurantId: restId,
          categoryId: 'cat-1',
          name: 'Crispy Amritsari Chaat',
          description: 'Spiced potato tikki topped with pomegranate, chilled curd, tamarind & mint chutney.',
          price: 240,
          image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 8,
        } as any,
        // Indian Main Course
        {
          id: 'item-4',
          restaurantId: restId,
          categoryId: 'cat-2',
          name: 'Old Delhi Butter Chicken',
          description: 'Tandoori chicken tikka simmered in velvety makhani tomato & kasuri methi gravy.',
          price: 490,
          image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=300&auto=format&fit=crop&q=80',
          isVeg: false,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 16,
        } as any,
        {
          id: 'item-5',
          restaurantId: restId,
          categoryId: 'cat-2',
          name: '24-Hour Dal Makhani',
          description: 'Slow-simmered black urad lentils finished with white butter & fresh cream.',
          price: 380,
          image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 12,
        } as any,
        {
          id: 'item-6',
          restaurantId: restId,
          categoryId: 'cat-2',
          name: 'Kadai Paneer',
          description: 'Cottage cheese tossed with roasted coriander seeds, bell peppers & onion masala.',
          price: 410,
          image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 14,
        } as any,
        {
          id: 'item-7',
          restaurantId: restId,
          categoryId: 'cat-2',
          name: 'Rajasthani Laal Maas',
          description: 'Slow-braised lamb curry in fiery Mathania red chilli & roasted garlic gravy.',
          price: 560,
          image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=300&auto=format&fit=crop&q=80',
          isVeg: false,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 18,
        } as any,
        // Biryani, Rice & Breads
        {
          id: 'item-8',
          restaurantId: restId,
          categoryId: 'cat-3',
          name: 'Hyderabadi Dum Chicken Biryani',
          description: 'Saffron-infused aged basmati rice slow-cooked on dum with spiced chicken & mint raita.',
          price: 460,
          image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=300&auto=format&fit=crop&q=80',
          isVeg: false,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 16,
        } as any,
        {
          id: 'item-9',
          restaurantId: restId,
          categoryId: 'cat-3',
          name: 'Subz Zafrani Dum Biryani',
          description: 'Fragrant basmati rice layered with seasonal vegetables, saffron & rose water.',
          price: 390,
          image: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 14,
        } as any,
        {
          id: 'item-10',
          restaurantId: restId,
          categoryId: 'cat-3',
          name: 'Garlic Butter Naan',
          description: 'Clay-oven baked flatbread brushed with roasted garlic & cultured butter.',
          price: 110,
          image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 6,
        } as any,
        // Bistro & Bar Bites
        {
          id: 'item-11',
          restaurantId: restId,
          categoryId: 'cat-4',
          name: 'Crispy Truffle Fries',
          description: 'Hand-cut fries tossed in white truffle oil & aged parmesan.',
          price: 280,
          image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 10,
        } as any,
        {
          id: 'item-12',
          restaurantId: restId,
          categoryId: 'cat-4',
          name: 'Classic Smash Burger',
          description: 'Double seared patty, aged cheddar & brioche bun.',
          price: 380,
          image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&auto=format&fit=crop&q=80',
          isVeg: false,
          isAvailable: true,
          station: 'KITCHEN',
          prepTimeMinutes: 14,
        } as any,
        // Non-Alcoholic Beverages (Food Menu)
        {
          id: 'item-13',
          restaurantId: restId,
          categoryId: 'cat-5',
          name: 'Masala Chaas (Spiced Buttermilk)',
          description: 'Churned yogurt with roasted cumin, fresh mint & curry leaf tempering.',
          price: 140,
          image: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          targetDestination: 'KITCHEN',
          isAlcoholic: false,
          prepTimeMinutes: 4,
        } as any,
        {
          id: 'item-14',
          restaurantId: restId,
          categoryId: 'cat-5',
          name: 'Alphonso Mango Lassi',
          description: 'Ratnagiri Alphonso mango pulp blended with creamy dahi & green cardamom.',
          price: 190,
          image: 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          targetDestination: 'KITCHEN',
          isAlcoholic: false,
          prepTimeMinutes: 4,
        } as any,
        {
          id: 'item-15',
          restaurantId: restId,
          categoryId: 'cat-5',
          name: 'Fresh Lime Soda (Sweet & Salted)',
          description: 'Chilled sparkling citrus refresher with roasted cumin & black salt.',
          price: 150,
          image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          targetDestination: 'KITCHEN',
          isAlcoholic: false,
          prepTimeMinutes: 3,
        } as any,
        {
          id: 'item-17',
          restaurantId: restId,
          categoryId: 'cat-5',
          name: 'Masala Chai / Filter Kaapi',
          description: 'Authentic spiced Indian milk tea or frothy South Indian filter coffee.',
          price: 130,
          image: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          targetDestination: 'KITCHEN',
          isAlcoholic: false,
          prepTimeMinutes: 4,
        } as any,
        // Craft Cocktails & Bar (Alcoholic Only)
        {
          id: 'item-16',
          restaurantId: restId,
          categoryId: 'cat-6',
          name: 'Glenfiddich 12Y Single Malt (60ml)',
          description: 'Speyside single malt scotch with fresh pear and subtle oak notes.',
          price: 890,
          image: 'https://images.unsplash.com/photo-1527281400683-1aae777175f8?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          targetDestination: 'BAR',
          barCategory: 'Whiskey',
          isAlcoholic: true,
          prepTimeMinutes: 3,
        } as any,
        {
          id: 'item-17b',
          restaurantId: restId,
          categoryId: 'cat-6',
          name: 'Classic Barrel-Aged Negroni',
          description: 'London dry gin, Campari & sweet vermouth stirred over crystal ice.',
          price: 560,
          image: 'https://images.unsplash.com/photo-1551751299-1b51cab2694c?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          targetDestination: 'BAR',
          barCategory: 'Cocktails',
          isAlcoholic: true,
          prepTimeMinutes: 4,
        } as any,
        {
          id: 'item-18',
          restaurantId: restId,
          categoryId: 'cat-6',
          name: 'Smoked Old Fashioned',
          description: 'Small-batch bourbon, demerara, aromatic bitters & charred orange peel.',
          price: 540,
          image: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          targetDestination: 'BAR',
          barCategory: 'Whiskey',
          isAlcoholic: true,
          prepTimeMinutes: 5,
        } as any,
        {
          id: 'item-19',
          restaurantId: restId,
          categoryId: 'cat-6',
          name: 'Curry Leaf Gin & Tonic',
          description: 'Craft botanical gin infused with crispy curry leaf, lime zest & tonic water.',
          price: 520,
          image: 'https://images.unsplash.com/photo-1551538827-9c037cb4f32a?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          targetDestination: 'BAR',
          barCategory: 'Gin',
          isAlcoholic: true,
          prepTimeMinutes: 4,
        } as any,
        {
          id: 'item-20',
          restaurantId: restId,
          categoryId: 'cat-6',
          name: 'Tamarind Margarita',
          description: 'Silver tequila shaken with tangy tamarind reduction & chilli-salt rim.',
          price: 510,
          image: 'https://images.unsplash.com/photo-1536935338788-846bb9981813?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          targetDestination: 'BAR',
          barCategory: 'Cocktails',
          isAlcoholic: true,
          prepTimeMinutes: 5,
        } as any,
        {
          id: 'item-21',
          restaurantId: restId,
          categoryId: 'cat-6',
          name: 'Belgian Witbier Draught (Pint)',
          description: 'Crisp wheat beer on tap with hints of Nagpur orange peel & coriander.',
          price: 390,
          image: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'BAR',
          targetDestination: 'BAR',
          barCategory: 'Beer',
          isAlcoholic: true,
          prepTimeMinutes: 3,
        } as any,
        // Desserts
        {
          id: 'item-22',
          restaurantId: restId,
          categoryId: 'cat-7',
          name: 'Warm Gulab Jamun with Rabri',
          description: 'Soft khoya dumplings in saffron-cardamom syrup served over chilled pistachio rabri.',
          price: 210,
          image: 'https://images.unsplash.com/photo-1666190092159-3171cf0fbb12?w=300&auto=format&fit=crop&q=80',
          isVeg: true,
          isAvailable: true,
          station: 'KITCHEN',
          targetDestination: 'KITCHEN',
          prepTimeMinutes: 6,
        } as any,
        // Hookah & Shisha Lounge
        {
          id: 'item-23',
          restaurantId: restId,
          categoryId: 'cat-8',
          name: 'Double Apple Classic Hookah',
          description: 'Traditional sweet red & green apple blend with aniseed notes and coconut coals.',
          price: 850,
          image: '/images/hookah-demo.webp',
          imageUrl: '/images/hookah-demo.webp',
          isVeg: true,
          isAvailable: true,
          station: 'HOOKAH',
          targetDestination: 'HOOKAH',
          prepTimeMinutes: 10,
        } as any,
        {
          id: 'item-24',
          restaurantId: restId,
          categoryId: 'cat-8',
          name: 'Brain Freezer Mint & Paan',
          description: 'Icy menthol, Calcutta paan & sweet cardamom cloud session in a chilled base.',
          price: 950,
          image: '/images/hookah-demo.webp',
          imageUrl: '/images/hookah-demo.webp',
          isVeg: true,
          isAvailable: true,
          station: 'HOOKAH',
          targetDestination: 'HOOKAH',
          prepTimeMinutes: 10,
        } as any,
        {
          id: 'item-25',
          restaurantId: restId,
          categoryId: 'cat-8',
          name: 'Blueberry Mint Fusion',
          description: 'Rich wild blueberry layered with crisp peppermint finish.',
          price: 900,
          image: '/images/hookah-demo.webp',
          imageUrl: '/images/hookah-demo.webp',
          isVeg: true,
          isAvailable: true,
          station: 'HOOKAH',
          targetDestination: 'HOOKAH',
          prepTimeMinutes: 10,
        } as any,
        {
          id: 'item-26',
          restaurantId: restId,
          categoryId: 'cat-8',
          name: 'Commissioner Grape & Mint',
          description: 'Dark Concord grape paired with fresh garden mint in a ceramic chillum.',
          price: 980,
          image: '/images/hookah-demo.webp',
          imageUrl: '/images/hookah-demo.webp',
          isVeg: true,
          isAvailable: true,
          station: 'HOOKAH',
          targetDestination: 'HOOKAH',
          prepTimeMinutes: 10,
        } as any,
      ];

  const tableLabels =
    preset === 'FOOD_CART'
      ? ['Counter 01', 'Pickup 02', 'Pickup 03', 'Kiosk 04', 'Express 05', 'Takeaway 06']
      : ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];

  const tables: Table[] = tableLabels.map((num, idx) => ({
    id: `tbl-${idx + 1}`,
    restaurantId: restId,
    tableNumber: num,
    name: preset === 'FOOD_CART' ? num : `Table ${num}`,
    capacity: idx >= 7 ? 6 : idx % 3 === 0 ? 2 : 4,
    status: 'AVAILABLE',
    isOccupied: false,
    qrToken: `demo-qr-${num}`,
    qrCodeUrl: `${window.location.origin}/demo?preset=${preset}&view=customer&restaurant=${encodeURIComponent(restId)}&table=${encodeURIComponent(num)}`,
  })) as any;

  const orders: Order[] = [];

  const employees: Employee[] = [
    { id: 'emp-1', restaurantId: restId, name: 'Ayan Amity', username: 'owner_demo', role: 'OWNER', isActive: true, email: 'demo@dinely.food' } as any,
    { id: 'emp-2', restaurantId: restId, name: 'Chef Kabir', username: 'kitchen_demo', role: 'KITCHEN', isActive: true } as any,
    { id: 'emp-3', restaurantId: restId, name: 'Riya Sharma', username: 'waiter_demo', role: 'WAITER', isActive: true } as any,
    { id: 'emp-4', restaurantId: restId, name: 'Vikram Rao', username: 'bar_demo', role: 'BAR', isActive: true } as any,
  ];

  const inventory: InventoryItem[] = [
    { id: 'inv-1', restaurantId: restId, name: 'Fresh Malai Paneer', category: 'Dairy', currentStock: 18, unit: 'kg', minStockLevel: 5 } as any,
    { id: 'inv-2', restaurantId: restId, name: 'Aged Basmati Rice', category: 'Pantry', currentStock: 42, unit: 'kg', minStockLevel: 10 } as any,
    { id: 'inv-3', restaurantId: restId, name: 'Alphonso Mango Pulp', category: 'Bar & Beverages', currentStock: 14, unit: 'liters', minStockLevel: 4 } as any,
    { id: 'inv-4', restaurantId: restId, name: 'Craft Botanical Gin', category: 'Bar & Spirits', currentStock: 9, unit: 'bottles', minStockLevel: 3 } as any,
    { id: 'inv-5', restaurantId: restId, name: 'Belgian Witbier Keg', category: 'Bar & Draught', currentStock: 4, unit: 'kegs', minStockLevel: 2 } as any,
  ];

  const businessDay: BusinessDay = {
    id: 'day-demo-1',
    restaurantId: restId,
    status: 'OPEN',
    openedAt: now,
    openedBy: 'Ayan Amity',
  } as any;

  const customerRequests: CustomerRequest[] = [
    {
      id: 'creq-1',
      restaurantId: restId,
      tableId: 'tbl-1',
      tableNumber: tableLabels[0] || '01',
      type: 'WATER',
      status: 'PENDING',
      createdAt: now,
    } as any,
  ];

  const ownerUser: User = {
    id: 'demo-owner-1',
    name: 'Ayan Amity (Demo)',
    email: 'demo@dinely.food',
    role: 'OWNER',
    restaurantId: restId,
    scope: 'OWNER',
  } as any;

  return {
    restaurant,
    categories,
    menuItems,
    tables,
    orders,
    employees,
    inventory,
    businessDay,
    customerRequests,
    ownerUser,
  };
}

function jsonResp(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const STORAGE_PREFIX = 'dinely_demo_state_v4_';

function saveDemoState(preset: DemoPresetType) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${preset}`,
      JSON.stringify({
        categories: api.categories,
        menuItems: api.menuItems,
        tables: api.tables,
        orders: api.orders,
        employees: api.employees,
        inventory: api.inventory,
        customerRequests: api.customerRequests,
        bills: api.bills,
        restaurant: api.restaurants[0],
      })
    );
  } catch {
    // Ignore quota errors
  }
}

export function syncDemoStateFromStorage(preset: DemoPresetType): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${preset}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.categories)) api.categories = parsed.categories;
    if (Array.isArray(parsed.menuItems)) api.menuItems = parsed.menuItems;
    if (Array.isArray(parsed.tables)) api.tables = parsed.tables;
    if (Array.isArray(parsed.orders)) {
      const seenIds = new Set<string>();
      api.orders = parsed.orders.filter((o: any) => {
        if (!o || !o.id) return false;
        if (seenIds.has(o.id)) return false;
        seenIds.add(o.id);
        return true;
      });
    }
    if (Array.isArray(parsed.employees)) api.employees = parsed.employees;
    if (Array.isArray(parsed.inventory)) api.inventory = parsed.inventory;
    if (Array.isArray(parsed.customerRequests)) api.customerRequests = parsed.customerRequests;
    if (Array.isArray(parsed.bills)) api.bills = parsed.bills;
    if (parsed.restaurant && typeof parsed.restaurant === 'object') {
      api.restaurants = [parsed.restaurant];
    }
    return true;
  } catch {
    return false;
  }
}

export function resetDemoEnvironment(preset: DemoPresetType): Restaurant {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(`${STORAGE_PREFIX}${preset}`);
  }
  return installDemoEnvironment(preset, true);
}

export function installDemoEnvironment(preset: DemoPresetType, forceReset = false): Restaurant {
  const seed = buildSeedData(preset);

  api.restaurants = [seed.restaurant];
  api.categories = [...seed.categories];
  api.menuItems = [...seed.menuItems];
  api.tables = [...seed.tables];
  api.orders = [...seed.orders];
  api.employees = [...seed.employees];
  api.inventory = [...seed.inventory];
  api.businessDays = [seed.businessDay];
  api.customerRequests = [...seed.customerRequests];
  api.bills = [];
  api.notifications = [];
  if (typeof (api as any).invalidateQueryCache === 'function') {
    (api as any).invalidateQueryCache();
  }
  if (!forceReset) {
    syncDemoStateFromStorage(preset);
    if (api.restaurants[0]) {
      Object.assign(seed.restaurant, api.restaurants[0]);
      api.restaurants[0] = seed.restaurant;
    }
  }
  if (typeof window !== 'undefined' && preset !== 'FOOD_CART') {
    const urlTable = new URLSearchParams(window.location.search).get('table');
    if (urlTable) {
      const cleanNum = urlTable.replace(/^Table\s+/i, '').trim();
      const exists = api.tables.some(
        (t: any) =>
          String(t.tableNumber).toLowerCase() === cleanNum.toLowerCase() ||
          String(t.name).toLowerCase() === urlTable.toLowerCase()
      );
      if (!exists && cleanNum) {
        api.tables.push({
          id: `tbl-qr-${cleanNum.replace(/\s+/g, '_')}`,
          restaurantId: seed.restaurant.id,
          tableNumber: cleanNum,
          name: `Table ${cleanNum}`,
          capacity: 4,
          status: 'AVAILABLE',
          qrToken: `demo-qr-${cleanNum}`,
        } as any);
      }
    }
  }
  saveDemoState(preset);
  api.currentUsersByScope.OWNER = seed.ownerUser;
  api.currentUsersByScope.STAFF = seed.ownerUser;
  api.currentUsersByScope.KITCHEN = seed.ownerUser;
  api.currentUsersByScope.WAITER = seed.ownerUser;
  api.currentUsersByScope.BAR = seed.ownerUser;

  if (typeof window !== 'undefined') {
    if (sessionStorage.getItem('dinely_demo_prev_owner_token') === null) {
      sessionStorage.setItem('dinely_demo_prev_owner_token', sessionStorage.getItem('dinely_owner_token') || '');
    }
    if (sessionStorage.getItem('dinely_demo_prev_staff_token') === null) {
      sessionStorage.setItem('dinely_demo_prev_staff_token', sessionStorage.getItem('dinely_staff_token') || '');
    }
    sessionStorage.setItem('dinely_owner_token', 'demo-owner-token');
    sessionStorage.setItem('dinely_staff_token', 'demo-staff-token');
  }

  if (!originalFetch) {
    originalFetch = window.fetch.bind(window);
  }

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    if (!urlStr.includes('/api/v1')) {
      return originalFetch!(input, init);
    }

    const method = (init?.method || 'GET').toUpperCase();
    let body: any = {};
    if (init?.body && typeof init.body === 'string') {
      try { body = JSON.parse(init.body); } catch { }
    }

    const u = new URL(urlStr, window.location.origin);
    const p = u.pathname;
    syncDemoStateFromStorage(preset);
    if (api.restaurants[0]) {
      Object.assign(seed.restaurant, api.restaurants[0]);
      api.restaurants[0] = seed.restaurant;
    }

    if (p.includes('/auth/me')) return jsonResp(seed.ownerUser);
    if (p.includes('/restaurants/public/resolve')) return jsonResp(seed.restaurant);
    if (p.match(/\/restaurants\/[^/]+\/overview/) || p.includes('/analytics')) {
      return jsonResp({
        grossSales: api.orders.filter((o) => o.paymentStatus === 'PAID').reduce((s, o: any) => s + (o.totalAmount ?? o.total ?? 0), 0),
        netSales: api.orders.filter((o) => o.paymentStatus === 'PAID').reduce((s, o) => s + (o.subtotal || 0), 0),
        activeOrdersCount: api.orders.filter((o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED').length,
        settledReceiptsCount: api.orders.filter((o) => o.paymentStatus === 'PAID').length,
        occupiedTablesCount: api.tables.filter((t) => t.status === 'OCCUPIED').length,
        totalTablesCount: api.tables.length,
      });
    }
    if (p.match(/\/restaurants\/[^/]+$/) || p.endsWith('/restaurants')) {
      if ((method === 'PATCH' || method === 'PUT') && body && typeof body === 'object') {
        const currentBilling = (seed.restaurant as any).billingSettingsJson;
        const mergedBilling =
          body.billingSettingsJson || body.billing_settings_json
            ? {
                ...(currentBilling || {}),
                ...(body.billingSettingsJson || body.billing_settings_json || {}),
              }
            : currentBilling;
        Object.assign(seed.restaurant, body, mergedBilling ? { billingSettingsJson: mergedBilling, billing_settings_json: mergedBilling } : {});
        if (api.restaurants[0]) {
          api.restaurants[0] = seed.restaurant;
        }
        saveDemoState(preset);
        return jsonResp(seed.restaurant);
      }
      return jsonResp(p.endsWith('/restaurants') ? api.restaurants : seed.restaurant);
    }

    // Menu Categories & Items
    if (p.includes('/categories')) {
      if (method === 'POST') {
        const created = { id: `cat-${Date.now()}`, restaurantId: seed.restaurant.id, isActive: true, sortOrder: api.categories.length + 1, ...body };
        api.categories.push(created);
        saveDemoState(preset);
        return jsonResp(created, 201);
      }
      return jsonResp(api.categories);
    }
    if (p.includes('/menu')) {
      if (method === 'POST') {
        const created = { id: `item-${Date.now()}`, restaurantId: seed.restaurant.id, isAvailable: true, isVeg: true, station: 'KITCHEN', ...body };
        api.menuItems.unshift(created);
        saveDemoState(preset);
        return jsonResp(created, 201);
      }
      if (method === 'PATCH' || method === 'PUT') {
        const id = p.split('/').pop();
        api.menuItems = api.menuItems.map((m) => (m.id === id ? { ...m, ...body } : m));
        saveDemoState(preset);
        return jsonResp(api.menuItems.find((m) => m.id === id) || {});
      }
      if (method === 'DELETE') {
        const id = p.split('/').pop();
        api.menuItems = api.menuItems.filter((m) => m.id !== id);
        saveDemoState(preset);
        return jsonResp({ ok: true });
      }
      return jsonResp({ categories: api.categories, items: api.menuItems });
    }

    // Close Table Session (MUST come before /active-sessions and /session!)
    if (p.includes('/close-session')) {
      const parts = p.split('/').filter(Boolean);
      const tblIdx = parts.indexOf('tables');
      const tblId = tblIdx >= 0 && parts[tblIdx + 1] ? decodeURIComponent(parts[tblIdx + 1]) : '';
      const tblNumParam = u.searchParams.get('table_number') || '';
      const matchedTable = api.tables.find(
        (t: any) =>
          (tblId && (t.id === tblId || String(t.tableNumber) === tblId)) ||
          (tblNumParam && String(t.tableNumber).toLowerCase() === tblNumParam.replace(/^Table\s+/i, '').trim().toLowerCase())
      );
      const effectiveTableId = matchedTable?.id || tblId;
      const effectiveTableNum = matchedTable?.tableNumber || tblNumParam.replace(/^Table\s+/i, '').trim();
      const sessionId = matchedTable?.activeSessionId || (effectiveTableId ? `sess-demo-${effectiveTableId}` : '');

      api.tables = api.tables.map((t: any) =>
        t.id === effectiveTableId || (effectiveTableNum && String(t.tableNumber) === String(effectiveTableNum))
          ? { ...t, status: 'AVAILABLE', isOccupied: false, activeSessionId: undefined }
          : t
      );
      api.orders = api.orders.map((o: any) => {
        const matchesTable =
          (effectiveTableId && o.tableId === effectiveTableId) ||
          (sessionId && o.tableSessionId === sessionId) ||
          (effectiveTableNum && String(o.tableNumber).replace(/^Table\s+/i, '').trim() === String(effectiveTableNum));
        if (matchesTable && o.status !== 'CANCELLED') {
          return { ...o, status: 'COMPLETED', paymentStatus: 'PAID', updatedAt: new Date().toISOString() };
        }
        return o;
      });
      api.bills = api.bills.map((b: any) => {
        const matchesBill =
          (sessionId && b.tableSessionId === sessionId) ||
          (effectiveTableId && b.tableId === effectiveTableId) ||
          (effectiveTableNum && String(b.tableNumber).replace(/^Table\s+/i, '').trim() === String(effectiveTableNum));
        if (matchesBill) {
          return { ...b, status: 'CLOSED', paymentStatus: 'PAID', closedAt: new Date().toISOString() };
        }
        return b;
      });
      saveDemoState(preset);
      realtimeBus.emit('TableSessionClosed', {
        restaurantId: seed.restaurant.id,
        tableId: effectiveTableId,
        tableNumber: effectiveTableNum,
        tableSessionId: sessionId,
      });
      realtimeBus.emit('TableStatusUpdated', {
        restaurantId: seed.restaurant.id,
        tableId: effectiveTableId,
        tableNumber: effectiveTableNum,
        status: 'AVAILABLE',
      });
      return jsonResp({ status: 'closed', tableId: effectiveTableId, tableSessionId: sessionId });
    }

    // Active Table Sessions & Per-Table Session (MUST come before /tables!)
    if (p.includes('/active-sessions')) {
      const sessions = api.tables
        .filter((t: any) => t.status === 'OCCUPIED' || t.isOccupied)
        .map((t: any) => {
          const sid = t.activeSessionId || `sess-demo-${t.id}`;
          const tblOrders = api.orders.filter(
            (o: any) =>
              o.status !== 'CANCELLED' &&
              o.status !== 'COMPLETED' &&
              (o.tableSessionId === sid || o.tableId === t.id || String(o.tableNumber).replace(/^Table\s+/i, '').trim() === String(t.tableNumber))
          );
          const totalAmount = tblOrders.reduce((s: number, o: any) => s + Number(o.totalAmount || o.total || 0), 0);
          return {
            id: sid,
            restaurant_id: seed.restaurant.id,
            table_id: t.id,
            table_number: t.tableNumber || t.name,
            status: 'ACTIVE',
            total_amount: Math.round(totalAmount * 100) / 100,
            session_started_at: new Date().toISOString(),
          };
        });
      return jsonResp(sessions);
    }
    if (p.includes('/session')) {
      const parts = p.split('/');
      const tblIdx = parts.indexOf('tables');
      const tblId = tblIdx >= 0 && parts[tblIdx + 1] ? decodeURIComponent(parts[tblIdx + 1]) : 'tbl-1';
      const tblNum = u.searchParams.get('table_number') || '01';
      const matched = api.tables.find((t: any) => t.id === tblId || String(t.tableNumber) === tblId);
      return jsonResp({
        id: matched?.activeSessionId || `sess-demo-${matched?.id || tblId}`,
        restaurant_id: seed.restaurant.id,
        table_id: matched?.id || tblId,
        table_number: matched?.tableNumber || tblNum,
        status: matched?.status === 'OCCUPIED' ? 'ACTIVE' : 'AVAILABLE',
        session_started_at: new Date().toISOString(),
      });
    }

    // Tables
    if (p.includes('/tables')) {
      if (method === 'POST') {
        const num = body.tableNumber || body.table_number || body.name || String(api.tables.length + 1).padStart(2, '0');
        const created: any = {
          id: `tbl-${Date.now()}`,
          restaurantId: seed.restaurant.id,
          tableNumber: num,
          name: `Table ${num}`,
          capacity: body.capacity || 4,
          status: 'AVAILABLE',
          qrToken: `demo-qr-${num}`,
          qrCodeUrl: `${window.location.origin}/demo?preset=${preset}&view=customer&restaurant=${encodeURIComponent(seed.restaurant.id)}&table=${encodeURIComponent(num)}`,
        };
        api.tables.push(created);
        saveDemoState(preset);
        return jsonResp(created, 201);
      }
      if (method === 'PATCH' || method === 'PUT') {
        const id = p.split('/').pop();
        api.tables = api.tables.map((t: any) => (t.id === id ? { ...t, ...body } : t));
        saveDemoState(preset);
        return jsonResp(api.tables.find((t: any) => t.id === id) || {});
      }
      if (method === 'DELETE') {
        const id = p.split('/').pop();
        api.tables = api.tables.filter((t) => t.id !== id);
        saveDemoState(preset);
        return jsonResp({ ok: true });
      }
      return jsonResp(api.tables);
    }

    // Orders
    if (p.includes('/orders')) {
      const parts = p.split('/').filter(Boolean);
      const lastSeg = parts[parts.length - 1];
      const prevSeg = parts[parts.length - 2];

      const updateOrderById = (orderId: string, patchFn: (o: any) => any) => {
        let updatedOrder: any = null;
        api.orders = api.orders.map((o) => {
          if (o.id === orderId) {
            updatedOrder = { ...o, ...patchFn(o), updatedAt: new Date().toISOString() };
            return updatedOrder;
          }
          return o;
        });
        saveDemoState(preset);
        return updatedOrder || {};
      };

      if (method === 'POST' && ['request-waiter', 'collect', 'deliver', 'dispatch-kitchen', 'reject-delivery'].includes(lastSeg)) {
        const orderId = decodeURIComponent(prevSeg);
        const updated = updateOrderById(orderId, (o) => {
          if (lastSeg === 'request-waiter') {
            return { waiterRequested: true };
          }
          if (lastSeg === 'collect') {
            const st = (body?.station || '').toUpperCase();
            if (st === 'BAR') return { barStatus: 'COLLECTED', status: o.status === 'READY' ? 'COLLECTED' : o.status };
            if (st === 'HOOKAH') return { hookahStatus: 'COLLECTED', status: o.status === 'READY' ? 'COLLECTED' : o.status };
            if (st === 'KITCHEN') return { kitchenStatus: 'COLLECTED', status: o.status === 'READY' ? 'COLLECTED' : o.status };
            return { status: 'COLLECTED', collectedAt: new Date().toISOString() };
          }
          if (lastSeg === 'deliver') {
            return { status: 'DELIVERED', deliveryStatus: 'DELIVERED', deliveredAt: new Date().toISOString() };
          }
          if (lastSeg === 'dispatch-kitchen') {
            return { status: 'PREPARING', kitchenStatus: 'PREPARING', deliveryStatus: 'PREPARING' };
          }
          if (lastSeg === 'reject-delivery') {
            return { status: 'CANCELLED', deliveryStatus: 'REJECTED' };
          }
          return {};
        });
        realtimeBus.emit('order_status_updated', {
          restaurantId: seed.restaurant.id,
          orderId,
          status: updated.status,
          data: updated,
        });
        return jsonResp(updated);
      }

      if (method === 'POST' && (lastSeg === 'orders' || p.endsWith('/orders') || p.endsWith('/orders/'))) {
        const rawItems = Array.isArray(body.items) ? body.items : [];
        const hasKitchen = rawItems.some((i: any) => !i.targetDestination || i.targetDestination === 'KITCHEN');
        const hasBar = rawItems.some((i: any) => i.targetDestination === 'BAR' || i.station === 'BAR' || i.isAlcoholic);
        const hasHookah = rawItems.some((i: any) => i.targetDestination === 'HOOKAH' || i.station === 'HOOKAH');
        const cleanTblNum = body.tableNumber ? String(body.tableNumber).replace(/^Table\s+/i, '').trim() : '';
        const matchedTbl =
          cleanTblNum && cleanTblNum !== 'DELIVERY'
            ? api.tables.find((t: any) => String(t.tableNumber) === cleanTblNum || t.id === body.tableId)
            : null;
        const resolvedTableId = matchedTbl?.id || body.tableId || '';
        const resolvedSessionId =
          body.tableSessionId ||
          matchedTbl?.activeSessionId ||
          (resolvedTableId ? `sess-demo-${resolvedTableId}` : '');
        const subtotalNum = Number(
          body.subtotal ??
            rawItems.reduce((s: number, i: any) => s + Number(i.price || 0) * Number(i.quantity || 1), 0)
        );
        const taxNum = Number(body.taxAmount ?? body.tax ?? Math.round(subtotalNum * 0.05 * 100) / 100);
        const totalNum = Number(body.totalAmount ?? body.total ?? Math.round((subtotalNum + taxNum) * 100) / 100);

        const created: any = {
          id: `ord-${Date.now()}`,
          orderNumber: `ORD-${1042 + api.orders.length}`,
          restaurantId: seed.restaurant.id,
          tableId: resolvedTableId,
          tableSessionId: resolvedSessionId,
          status: body.status || 'PENDING',
          kitchenStatus: body.kitchenStatus || (hasKitchen ? (body.status || 'PENDING') : undefined),
          barStatus: body.barStatus || (hasBar ? (body.status || 'PENDING') : undefined),
          hookahStatus: body.hookahStatus || (hasHookah ? (body.status || 'PENDING') : undefined),
          subtotal: subtotalNum,
          taxAmount: taxNum,
          totalAmount: totalNum,
          total: totalNum,
          paymentStatus: 'UNPAID',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          ...body,
          ...(resolvedTableId ? { tableId: resolvedTableId } : {}),
          ...(resolvedSessionId ? { tableSessionId: resolvedSessionId } : {}),
        };
        api.orders.unshift(created);
        if (matchedTbl) {
          api.tables = api.tables.map((t: any) =>
            t.id === matchedTbl.id
              ? { ...t, status: 'OCCUPIED', isOccupied: true, activeSessionId: resolvedSessionId }
              : t
          );
        }
        saveDemoState(preset);
        realtimeBus.emit('order_created', {
          restaurantId: seed.restaurant.id,
          orderId: created.id,
          tableId: resolvedTableId,
          tableNumber: created.tableNumber,
          tableSessionId: resolvedSessionId,
          data: created,
        });
        return jsonResp(created, 201);
      }

      if (method === 'PATCH' || method === 'PUT') {
        const isSubAction = ['status', 'eta', 'delivery-location'].includes(lastSeg);
        const id = decodeURIComponent(isSubAction ? prevSeg : lastSeg);
        const updated = updateOrderById(id, (o) => {
          const patch: any = { ...body };
          if (lastSeg === 'eta') {
            const mins = Number(body.estimatedPrepTimeMinutes || body.minutes || 15);
            patch.estimatedPrepTimeMinutes = mins;
            patch.etaTargetTimestamp = body.etaTargetTimestamp || new Date(Date.now() + mins * 60000).toISOString();
            patch.status = 'PREPARING';
            patch.kitchenStatus = 'PREPARING';
          }
          const station = (body.station || '').toUpperCase();
          if (station === 'BAR' && body.status) patch.barStatus = body.status;
          if (station === 'HOOKAH' && body.status) patch.hookahStatus = body.status;
          if (station === 'KITCHEN' && body.status) patch.kitchenStatus = body.status;
          return patch;
        });
        if (lastSeg === 'eta') {
          realtimeBus.emit('ETAUpdated', {
            restaurantId: seed.restaurant.id,
            orderId: id,
            estimatedPrepTimeMinutes: updated.estimatedPrepTimeMinutes,
            etaTargetTimestamp: updated.etaTargetTimestamp,
          });
        }
        realtimeBus.emit('order_status_updated', { restaurantId: seed.restaurant.id, orderId: id, status: updated.status, data: updated });
        if (updated.status === 'READY' || updated.barStatus === 'READY' || updated.hookahStatus === 'READY' || updated.kitchenStatus === 'READY') {
          realtimeBus.emit('order_ready', { restaurantId: seed.restaurant.id, orderId: id, tableNumber: updated.tableNumber, data: updated });
        }
        return jsonResp(updated);
      }
      return jsonResp(api.orders);
    }

    // Employees / Staff
    if (p.includes('/employees') || p.includes('/staff')) {
      if (method === 'POST') {
        const created: any = { id: `emp-${Date.now()}`, restaurantId: seed.restaurant.id, isActive: true, ...body };
        api.employees.push(created);
        saveDemoState(preset);
        return jsonResp(created, 201);
      }
      if (method === 'DELETE') {
        const id = p.split('/').pop();
        api.employees = api.employees.filter((e) => e.id !== id);
        saveDemoState(preset);
        return jsonResp({ ok: true });
      }
      return jsonResp(api.employees);
    }

    // Inventory
    if (p.includes('/inventory')) {
      return jsonResp(api.inventory);
    }

    // Business Day
    if (p.includes('/business-days') || p.includes('/day')) {
      if (p.includes('/current') || method === 'GET') {
        return jsonResp(api.businessDays[0]);
      }
      return jsonResp(api.businessDays[0]);
    }

    // Customer Requests / Notifications / Billing
    if (p.includes('/customer-requests') || p.includes('/requests')) {
      if (method === 'POST') {
        const created: any = { id: `creq-${Date.now()}`, restaurantId: seed.restaurant.id, status: 'PENDING', createdAt: new Date().toISOString(), ...body };
        api.customerRequests.unshift(created);
        saveDemoState(preset);
        realtimeBus.emit('service_request_created', { restaurantId: seed.restaurant.id, tableNumber: created.tableNumber, requestType: created.type, data: created });
        return jsonResp(created, 201);
      }
      if (method === 'PATCH' || method === 'PUT') {
        const id = p.split('/').pop();
        api.customerRequests = api.customerRequests.map((r: any) => (r.id === id ? { ...r, ...body } : r));
        saveDemoState(preset);
        const updated = api.customerRequests.find((r: any) => r.id === id) || {};
        realtimeBus.emit('service_request_updated', { restaurantId: seed.restaurant.id, data: updated });
        return jsonResp(updated);
      }
      return jsonResp(api.customerRequests);
    }
    if (p.includes('/notifications')) return jsonResp(api.notifications);
    if (p.includes('/taxes')) {
      if (p.includes('/calculate') && method === 'POST') {
        const sub = Number(body.subtotal || 0);
        const taxAmt = Math.round(sub * 0.05 * 100) / 100;
        return jsonResp({
          subtotal: sub,
          taxAmount: taxAmt,
          totalAmount: Math.round((sub + taxAmt) * 100) / 100,
          breakdown: [{ name: 'GST', rate: 5, amount: taxAmt }],
        });
      }
      return jsonResp([{ id: 'tax-gst-5', restaurantId: seed.restaurant.id, name: 'GST (5%)', rate: 5, taxType: 'GST', isActive: true }]);
    }
    if (p.includes('/bills') || p.includes('/billing')) {
      if (p.includes('/billing/config')) {
        if (method === 'PUT' || method === 'PATCH') {
          const nextBilling = { ...((seed.restaurant as any).billingSettingsJson || {}), ...body };
          (seed.restaurant as any).billingSettingsJson = nextBilling;
          (seed.restaurant as any).billing_settings_json = nextBilling;
          saveDemoState(preset);
          return jsonResp({ config: nextBilling });
        }
        return jsonResp((seed.restaurant as any).billingSettingsJson || {});
      }
      if (p.includes('/billing/calculate') && method === 'POST') {
        const tblNum = String(body.tableNumber || '').replace(/^Table\s+/i, '').trim();
        const tblOrders = api.orders.filter(
          (o: any) =>
            o.status !== 'CANCELLED' &&
            o.paymentStatus !== 'PAID' &&
            ((body.tableSessionId && o.tableSessionId === body.tableSessionId) ||
              (tblNum && String(o.tableNumber).replace(/^Table\s+/i, '').trim() === tblNum))
        );
        const subtotal = Math.round(tblOrders.reduce((s: number, o: any) => s + Number(o.subtotal || o.total || 0), 0) * 100) / 100;
        const discPct = Number(body.discountPercentage || 0);
        const discountAmount = Math.round((Number(body.discountAmount || 0) + (subtotal * discPct) / 100) * 100) / 100;
        const discounted = Math.max(0, subtotal - discountAmount);
        const svcPct = Number(body.serviceChargePercentage || 0);
        const serviceChargeAmount = Math.round(((discounted * svcPct) / 100) * 100) / 100;
        const taxAmount = Math.round(discounted * 0.05 * 100) / 100;
        const totalAmount = Math.round((discounted + serviceChargeAmount + taxAmount) * 100) / 100;
        return jsonResp({ subtotal, discountAmount, serviceChargeAmount, taxAmount, totalAmount, breakdown: [{ name: 'GST', rate: 5, amount: taxAmount }] });
      }
      if (p.includes('/billing/generate-invoice') && method === 'POST') {
        const tblNum = String(body.tableNumber || '').replace(/^Table\s+/i, '').trim();
        const matchedTbl = api.tables.find((t: any) => String(t.tableNumber) === tblNum || t.id === body.tableId);
        const sessId = body.tableSessionId || matchedTbl?.activeSessionId || (matchedTbl ? `sess-demo-${matchedTbl.id}` : '');
        const tblOrders = api.orders.filter(
          (o: any) =>
            o.status !== 'CANCELLED' &&
            ((sessId && o.tableSessionId === sessId) ||
              (tblNum && String(o.tableNumber).replace(/^Table\s+/i, '').trim() === tblNum))
        );
        const items = tblOrders.flatMap((o: any) => o.items || []);
        const subtotal = Math.round(tblOrders.reduce((s: number, o: any) => s + Number(o.subtotal || o.total || 0), 0) * 100) / 100;
        const taxAmount = Math.round(subtotal * 0.05 * 100) / 100;
        const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;
        const existingIdx = api.bills.findIndex((b: any) => b.tableSessionId === sessId && b.status !== 'CLOSED');
        const billObj: any = {
          id: existingIdx >= 0 ? api.bills[existingIdx].id : `bill-${Date.now()}`,
          invoiceNumber: existingIdx >= 0 ? api.bills[existingIdx].invoiceNumber : `INV-${1001 + api.bills.length}`,
          restaurantId: seed.restaurant.id,
          tableId: matchedTbl?.id || body.tableId || '',
          tableNumber: tblNum || matchedTbl?.tableNumber || '01',
          tableSessionId: sessId,
          items,
          subtotal,
          taxAmount,
          totalAmount,
          paidAmount: 0,
          outstandingAmount: totalAmount,
          status: 'OPEN',
          paymentStatus: 'UNPAID',
          createdAt: new Date().toISOString(),
        };
        if (existingIdx >= 0) api.bills[existingIdx] = billObj;
        else api.bills.unshift(billObj);
        saveDemoState(preset);
        realtimeBus.emit('BillRequested', { restaurantId: seed.restaurant.id, billId: billObj.id, tableNumber: billObj.tableNumber, data: billObj });
        return jsonResp({ bill: billObj });
      }
      if (p.includes('/mark-payment') && method === 'POST') {
        const parts = p.split('/').filter(Boolean);
        const billId = decodeURIComponent(parts[parts.length - 2] || '');
        let updatedBill: any = null;
        api.bills = api.bills.map((b: any) => {
          if (b.id === billId) {
            updatedBill = {
              ...b,
              paymentStatus: 'PAID',
              paymentMethod: body.paymentMethod || 'CASH',
              paidAmount: b.totalAmount || b.total || 0,
              outstandingAmount: 0,
              status: body.autoCloseTable ? 'CLOSED' : 'PAID',
              paidAt: new Date().toISOString(),
            };
            return updatedBill;
          }
          return b;
        });
        if (updatedBill) {
          api.orders = api.orders.map((o: any) =>
            o.tableSessionId === updatedBill.tableSessionId || (updatedBill.tableNumber && String(o.tableNumber).replace(/^Table\s+/i, '').trim() === String(updatedBill.tableNumber))
              ? { ...o, paymentStatus: 'PAID', ...(body.autoCloseTable ? { status: 'COMPLETED' } : {}) }
              : o
          );
          if (body.autoCloseTable) {
            api.tables = api.tables.map((t: any) =>
              t.id === updatedBill.tableId || String(t.tableNumber) === String(updatedBill.tableNumber)
                ? { ...t, status: 'AVAILABLE', isOccupied: false, activeSessionId: undefined }
                : t
            );
            realtimeBus.emit('TableSessionClosed', { restaurantId: seed.restaurant.id, tableId: updatedBill.tableId, tableNumber: updatedBill.tableNumber, tableSessionId: updatedBill.tableSessionId });
          }
          saveDemoState(preset);
          realtimeBus.emit('BillPaid', { restaurantId: seed.restaurant.id, billId: updatedBill.id, data: updatedBill });
        }
        return jsonResp({ bill: updatedBill || {} });
      }
      if (p.includes('/close-table') && method === 'POST') {
        const parts = p.split('/').filter(Boolean);
        const billId = decodeURIComponent(parts[parts.length - 2] || '');
        const b = api.bills.find((bill: any) => bill.id === billId);
        if (b) {
          b.status = 'CLOSED';
          b.paymentStatus = 'PAID';
          api.tables = api.tables.map((t: any) =>
            t.id === b.tableId || String(t.tableNumber) === String(b.tableNumber)
              ? { ...t, status: 'AVAILABLE', isOccupied: false, activeSessionId: undefined }
              : t
          );
          api.orders = api.orders.map((o: any) =>
            o.tableSessionId === b.tableSessionId || String(o.tableNumber).replace(/^Table\s+/i, '').trim() === String(b.tableNumber)
              ? { ...o, status: 'COMPLETED', paymentStatus: 'PAID' }
              : o
          );
          saveDemoState(preset);
          realtimeBus.emit('TableSessionClosed', { restaurantId: seed.restaurant.id, tableId: b.tableId, tableNumber: b.tableNumber, tableSessionId: b.tableSessionId });
          realtimeBus.emit('TableStatusUpdated', { restaurantId: seed.restaurant.id, tableId: b.tableId, tableNumber: b.tableNumber, status: 'AVAILABLE' });
        }
        return jsonResp({ status: 'closed', bill: b || {} });
      }
      if (p.includes('/report-customer-payment') && method === 'POST') {
        const parts = p.split('/').filter(Boolean);
        const billId = decodeURIComponent(parts[parts.length - 2] || '');
        api.bills = api.bills.map((b: any) => (b.id === billId ? { ...b, paymentStatus: 'PAYMENT_AWAITING_CONFIRMATION' } : b));
        saveDemoState(preset);
        realtimeBus.emit('BillRequested', { restaurantId: seed.restaurant.id, billId });
        return jsonResp({ status: 'success', paymentStatus: 'PAYMENT_AWAITING_CONFIRMATION' });
      }
      return jsonResp(api.bills);
    }
    if (p.includes('/bar')) return jsonResp({ categories: [], items: api.menuItems.filter((m) => (m as any).station === 'BAR') });

    return jsonResp({});
  };

  return seed.restaurant;
}

export function restoreDemoEnvironment() {
  if (originalFetch) {
    window.fetch = originalFetch;
    originalFetch = null;
  }
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem('dinely_demo_token');
    const prevOwner = sessionStorage.getItem('dinely_demo_prev_owner_token');
    if (prevOwner !== null) {
      if (prevOwner) sessionStorage.setItem('dinely_owner_token', prevOwner);
      else sessionStorage.removeItem('dinely_owner_token');
      sessionStorage.removeItem('dinely_demo_prev_owner_token');
    }
    const prevStaff = sessionStorage.getItem('dinely_demo_prev_staff_token');
    if (prevStaff !== null) {
      if (prevStaff) sessionStorage.setItem('dinely_staff_token', prevStaff);
      else sessionStorage.removeItem('dinely_staff_token');
      sessionStorage.removeItem('dinely_demo_prev_staff_token');
    }
  }
  const isDemoUser = (u: any) =>
    Boolean(u && (String(u.id || '').startsWith('demo-owner-') || (typeof u.email === 'string' && u.email.endsWith('@dinely.food') && u.email.startsWith('demo'))));
  if (isDemoUser(api.currentUsersByScope.OWNER)) {
    delete api.currentUsersByScope.OWNER;
    api.restoreSession('OWNER');
  }
  if (isDemoUser(api.currentUsersByScope.STAFF)) {
    delete api.currentUsersByScope.STAFF;
    api.restoreSession('STAFF');
  }
  api.restaurants = api.restaurants.filter((r) => !String(r.id || '').startsWith('demo-'));
}
