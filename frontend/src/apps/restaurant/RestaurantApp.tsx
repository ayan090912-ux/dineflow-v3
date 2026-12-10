import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  ChefHat,
  Grid,
  ArrowLeft,
  UtensilsCrossed,
  Users,
  Package,
  Palette,
  Settings as SettingsIcon,
  Bell,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Minus,
  Trash2,
  UserPlus,
  AlertTriangle,
  QrCode,
  Flame,
  DollarSign,
  Coffee,
  Sparkles,
  PhoneCall,
  Receipt,
  Printer,
  Download,
  Eye,
  Edit,
  Save,
  Copy,
  RotateCcw,
  Edit3,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Lock,
  Unlock,
  Check,
  Building2,
  ChevronDown,
  GitBranch,
  MapPin,
  Store,
  Layers,
  Calendar,
  RefreshCw,
  History,
  UserCheck,
  Link,
  Unlink,
  Phone,
  Wine,
  Utensils,
  LogOut,
  Truck,
  Search,
  BookOpen,
  Menu as MenuIcon,
  X as XIcon,
  Upload,
  Smartphone,
  Image as ImageIcon,
} from 'lucide-react';
import {
  Button,
  Card,
  Badge,
  Input,
  Table as DataTable,
  Modal,
  Tabs,
  StatsCard,
  QRCodeDisplay,
  printQRCodeCard,
  Avatar,
  SearchInput,
  ImageUpload,
  ToastContainer,
  ToastMessage,
  DinelyLogo,
  LoadingScreen,
  ProductSwitcher,
} from '../../packages/ui';
import { useTheme } from '../../packages/theme/ThemeEngine';
import { QRCodeSVG } from 'qrcode.react';
import { CURRENCY_OPTIONS, getCurrencySymbol, formatCurrency } from '../../packages/utils/currency';
import { api } from '../../packages/api/client';
import { getRestaurantCustomerUrl, getRestaurantPublicDomain, getTenantUrl } from '../../packages/utils/tenantResolver';
import { Order, MenuItem, Table, Employee, InventoryItem, Supplier, OrderStatus, MenuCategory, BarCategory, TableSession, BusinessDay, getFulfillmentStation, Bill, PaymentMethod, CatalogueItem } from '../../packages/types';
import { KitchenETADashboard } from './KitchenETADashboard';
import { WaiterTerminalOS } from '../waiter/WaiterTerminalOS';
import { BarTerminal } from '../bar/BarTerminal';
import { HookahTerminal } from '../hookah/HookahTerminal';
import { DeliveryTerminal } from '../delivery/DeliveryTerminal';
import { realtimeBus } from '../../packages/api/realtime';
import { downloadDigitalReceiptPNG } from '../../packages/utils/receiptDownloader';
import { calculateAuthoritativeSessionBill } from '../../packages/utils/billingUtils';
import { matchTableNumber, formatStandardTableNumber } from '../../packages/utils/tableUtils';
import { TaxManagement } from './TaxManagement';
import { OwnerBillingSettings } from './OwnerBillingSettings';
import { HookahCustomizationConfig, HookahOption, DEFAULT_HOOKAH_CUSTOMIZATION, resolveHookahCustomization } from '../../packages/utils/hookahConfig';
import { ThermalPrinterSettings } from './ThermalPrinterSettings';
import { WorkspaceSettingsTab } from './WorkspaceSettingsTab';
import { DayManagementView } from './DayManagementView';
import { MenuPhotoScanModal } from './MenuPhotoScanModal';
import { BrandThemeTerminalOS } from './BrandThemeTerminalOS';
import { isModuleEnabled } from '../../packages/types';
import { firebaseAuth } from '../../packages/auth/firebase';
import { sendAppNotification, registerServiceWorker } from '../../packages/utils/notifications';

const formatElapsed = (timestamp?: string | Date) => {
  if (!timestamp) return '';
  const diffSec = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  return `${diffDays}d ago`;
};

interface RestaurantAppProps {
  activeRestaurant?: any;
  onEditSetup?: () => void;
  onLogout?: () => void;
  onNavigate?: (path: string) => void;
}

export const RestaurantApp: React.FC<RestaurantAppProps> = ({
  activeRestaurant,
  onEditSetup,
  onLogout,
  onNavigate,
}) => {
  const { theme, updateThemeColor, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'kitchen' | 'bar' | 'hookah' | 'delivery' | 'tables' | 'menu' | 'staff' | 'inventory' | 'billing' | 'theme' | 'waiter' | 'qr_pickup' | 'business_day' | 'day_management' | 'workspace_settings'>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab')?.toLowerCase();
      if (tabParam === 'weddings' || tabParam === 'wedding') {
        if (onNavigate) onNavigate('/weddings/dashboard');
        else window.location.href = '/weddings/dashboard';
        return 'dashboard';
      }
      if (tabParam === 'menu') return 'menu';
      if (tabParam === 'tables' || tabParam === 'floorplan') return 'tables';
      if (tabParam === 'orders') return 'orders';
      if (tabParam === 'kitchen') return 'kitchen';
      if (tabParam === 'bar') return 'bar';
      if (tabParam === 'hookah' || tabParam === 'shisha') return 'hookah';
      if (tabParam === 'waiter' || tabParam === 'runner') return 'waiter';
      if (tabParam === 'delivery') return 'delivery';
      if (tabParam === 'inventory') return 'inventory';
      if (tabParam === 'billing') return 'billing';
      if (tabParam === 'theme') return 'theme';
      if (tabParam === 'staff') return 'staff';
      if (tabParam === 'day_management' || tabParam === 'business_day') return 'day_management';
      if (tabParam === 'workspace_settings' || tabParam === 'settings') return 'workspace_settings';

      const p = window.location.pathname.toLowerCase();
      if (p.includes('/menu')) return 'menu';
      if (p.includes('/floorplan') || p.includes('/tables')) return 'tables';
      if (p.includes('/staff') || p.includes('/employees')) return 'staff';
      if (p.includes('/inventory')) return 'inventory';
      if (p.includes('/billing')) return 'billing';
      if (p.includes('/orders')) return 'orders';
      if (p.includes('/theme')) return 'theme';
      if (p.includes('/waiter')) return 'waiter';
      if (p.includes('/delivery-terminal')) return 'delivery';
      if (p.includes('/kitchen')) return 'kitchen';
      if (p.includes('/bar')) return 'bar';
      if (p.includes('/hookah') || p.includes('/shisha')) return 'hookah';
      if (p.includes('/day-management') || p.includes('/daily-closing') || p.includes('/day') || p.includes('/closing')) return 'day_management';
      if (p.includes('/workspace_settings') || p.includes('/settings')) return 'workspace_settings';
    }
    return 'dashboard';
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const rawType = (activeRestaurant?.businessType || '').toUpperCase();
    if (rawType.includes('WEDDING') || rawType.includes('EVENT')) {
      if (onNavigate) onNavigate('/weddings/dashboard');
      else window.location.href = '/weddings/dashboard';
    } else if (rawType.includes('CART') || rawType.includes('TRUCK')) {
      if (onNavigate) onNavigate('/cart/dashboard');
      else window.location.href = '/cart/dashboard';
    }
  }, [activeRestaurant, onNavigate]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const url = new URL(window.location.href);
      if (activeTab === 'dashboard') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', activeTab);
      }
      window.history.replaceState(null, '', url.toString());
    }
  }, [activeTab]);

  // Keep-alive tracking for high-frequency operational terminals (prevents screen blanking on tab switch)
  const [visitedTabs, setVisitedTabs] = useState<Set<string>>(() => new Set([activeTab]));
  useEffect(() => {
    setVisitedTabs((prev) => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [selectedBillDetails, setSelectedBillDetails] = useState<Bill | null>(null);
  const [paymentBillModal, setPaymentBillModal] = useState<Bill | null>(null);
  const [paymentMethodInput, setPaymentMethodInput] = useState<PaymentMethod>('CASH');
  const [paymentRefInput, setPaymentRefInput] = useState<string>('');
  const [paymentVerifiedByInput, setPaymentVerifiedByInput] = useState<string>('Manager / Cashier');
  const [settlingBillId, setSettlingBillId] = useState<string | null>(null);
  const [billingSearchQuery, setBillingSearchQuery] = useState('');
  const [billingStatusFilter, setBillingStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'CANCELLED'>('ALL');
  const [billingPaymentFilter, setBillingPaymentFilter] = useState<'ALL' | 'CASH' | 'CARD' | 'UPI'>('ALL');
  const [billingDateFilter, setBillingDateFilter] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK'>('ALL');
  const [billingSubTab, setBillingSubTab] = useState<'terminal' | 'invoices' | 'delivery' | 'taxes' | 'settings' | 'printers'>('terminal');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const recentToastKeys = useRef<Map<string, number>>(new Map());
  const handledOrderEventsRef = useRef<Set<string>>(new Set());

  // POS Orders Stream States & Live Watch
  const [posDayFilter, setPosDayFilter] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK'>('TODAY');
  const [posStatusFilter, setPosStatusFilter] = useState<'ALL' | 'PENDING' | 'IN_KITCHEN' | 'READY' | 'DELIVERED'>('ALL');
  const [posOrderTypeFilter, setPosOrderTypeFilter] = useState<'ALL' | 'DINE_IN' | 'DELIVERY'>('ALL');
  const [posSearchQuery, setPosSearchQuery] = useState<string>('');
  const [posAutoWatch, setPosAutoWatch] = useState<boolean>(true);
  const [posLastUpdated, setPosLastUpdated] = useState<Date>(new Date());

  // Helper for grouping orders by calendar date (YYYY-MM-DD)
  const getDayKey = useCallback((timestamp?: string | Date) => {
    if (!timestamp) return 'UNKNOWN';
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return 'UNKNOWN';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const getDayLabel = useCallback((dayKey: string) => {
    if (dayKey === 'UNKNOWN') return 'Unscheduled / Other';
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const yest = new Date(now.getTime() - 86400000);
    const yestKey = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;

    if (dayKey === todayKey) return 'Today';
    if (dayKey === yestKey) return 'Yesterday';

    const parts = dayKey.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    }
    return dayKey;
  }, []);

  // Filtered orders and Day-wise grouping for POS stream
  const todayKeyStr = useMemo(() => getDayKey(new Date()), [getDayKey]);
  const yesterdayKeyStr = useMemo(() => getDayKey(new Date(Date.now() - 86400000)), [getDayKey]);
  const sevenDaysAgoTime = useMemo(() => Date.now() - 7 * 86400000, []);

  // Today's summary stats
  const todayOrders = useMemo(() => orders.filter((o) => getDayKey(o.createdAt) === todayKeyStr), [orders, todayKeyStr, getDayKey]);
  const todayGrossSales = useMemo(() => todayOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0), [todayOrders]);
  const activeOrdersCount = useMemo(() => orders.filter((o) => o.status === 'PENDING' || o.status === 'IN_KITCHEN').length, [orders]);
  const deliveredOrdersCount = useMemo(() => orders.filter((o) => o.status === 'DELIVERED').length, [orders]);

  // Filtered orders according to posDayFilter, posStatusFilter, posSearchQuery
  const filteredPosOrders = useMemo(() => {
    return orders.filter((o) => {
      // 1. Day filter
      if (posDayFilter === 'TODAY') {
        if (getDayKey(o.createdAt) !== todayKeyStr) return false;
      } else if (posDayFilter === 'YESTERDAY') {
        if (getDayKey(o.createdAt) !== yesterdayKeyStr) return false;
      } else if (posDayFilter === 'WEEK') {
        const orderTime = new Date(o.createdAt).getTime();
        if (isNaN(orderTime) || orderTime < sevenDaysAgoTime) return false;
      }

      // 2. Status filter
      if (posStatusFilter !== 'ALL' && o.status !== posStatusFilter) {
        return false;
      }

      // 2b. Order Type filter (Dine-In / Counter vs Delivery)
      const isDeliveryOrder = o.orderType === 'DELIVERY' || o.tableNumber === 'DELIVERY';
      if (posOrderTypeFilter === 'DELIVERY' && !isDeliveryOrder) {
        return false;
      }
      if (posOrderTypeFilter === 'DINE_IN' && isDeliveryOrder) {
        return false;
      }

      // 3. Search query
      if (posSearchQuery.trim()) {
        const q = posSearchQuery.toLowerCase().trim();
        const matchId = (o.id || '').toLowerCase().includes(q);
        const matchTable = (o.tableNumber || '').toLowerCase().includes(q);
        const matchCustomer = (o.customerName || '').toLowerCase().includes(q);
        const matchItem = (o.items || []).some((item) => (item.name || '').toLowerCase().includes(q));
        if (!matchId && !matchTable && !matchCustomer && !matchItem) return false;
      }

      return true;
    });
  }, [orders, posDayFilter, posStatusFilter, posOrderTypeFilter, posSearchQuery, todayKeyStr, yesterdayKeyStr, sevenDaysAgoTime, getDayKey]);

  // Group filtered orders by dayKey in descending date order
  const dayWiseOrderGroups = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const order of filteredPosOrders) {
      const dayKey = getDayKey(order.createdAt);
      if (!map.has(dayKey)) {
        map.set(dayKey, []);
      }
      map.get(dayKey)!.push(order);
    }

    // Sort days descending
    const sortedDayKeys = Array.from(map.keys()).sort((a, b) => {
      if (a === 'UNKNOWN') return 1;
      if (b === 'UNKNOWN') return -1;
      return b.localeCompare(a);
    });

    return sortedDayKeys.map((dayKey) => {
      const dayOrders = map.get(dayKey) || [];
      // Sort orders within day: newest first
      dayOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const dayTotalAmount = dayOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
      const dayActiveCount = dayOrders.filter((o) => o.status === 'PENDING' || o.status === 'IN_KITCHEN').length;
      return {
        dayKey,
        dayLabel: getDayLabel(dayKey),
        orders: dayOrders,
        totalAmount: dayTotalAmount,
        activeCount: dayActiveCount,
      };
    });
  }, [filteredPosOrders, getDayKey, getDayLabel]);

  const addToast = (type: 'info' | 'success' | 'warning' | 'error' | 'danger', title: string, message?: string) => {
    const key = `${type}:${title}:${message || ''}`;
    const now = Date.now();
    const lastTime = recentToastKeys.current.get(key) || 0;
    if (now - lastTime < 3500) {
      return; // Deduplicate burst notifications
    }
    recentToastKeys.current.set(key, now);

    const id = `toast-${now}-${Math.random().toString(36).substr(2, 9)}`;
    const normalizedType: 'info' | 'success' | 'warning' | 'error' = type === 'danger' ? 'error' : (type as any);
    setToasts((prev) => [...prev.slice(-4), { id, type: normalizedType, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };


  // Category Management State
  const [foodCategories, setFoodCategories] = useState<MenuCategory[]>([]);
  const [barCategories, setBarCategories] = useState<BarCategory[]>([]);
  const [isManageCategoriesModalOpen, setIsManageCategoriesModalOpen] = useState(false);
  const [categoryModalMode, setCategoryModalMode] = useState<'FOOD' | 'BAR'>('FOOD');
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [editingCategory, setEditingCategory] = useState<{ id: string; name: string } | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<{ id: string; name: string; type: 'FOOD' | 'BAR' } | null>(null);

  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [isMenuPhotoScanOpen, setIsMenuPhotoScanOpen] = useState(false);
  const descToneIdxRef = React.useRef(0);
  const [menuCatalogMode, setMenuCatalogMode] = useState<'FOOD' | 'BAR' | 'HOOKAH'>('FOOD');
  const [libraryCacheByMode, setLibraryCacheByMode] = useState<Record<string, CatalogueItem[]>>({});
  const [showNameSuggestions, setShowNameSuggestions] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    description: '',
    price: '',
    categoryId: '',
    isVegetarian: true,
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
  });

  // Preload library catalogue for instant single-word recommendations in Add Item modal
  useEffect(() => {
    if (!isAddItemModalOpen) return;
    if (libraryCacheByMode[menuCatalogMode]) return;
    api
      .getMenuLibrary({ category: menuCatalogMode, limit: 200 })
      .then((res) => {
        if (res && Array.isArray(res.items)) {
          setLibraryCacheByMode((prev) => ({ ...prev, [menuCatalogMode]: res.items }));
        }
      })
      .catch(() => {});
  }, [isAddItemModalOpen, menuCatalogMode, libraryCacheByMode]);

  const nameSuggestions = useMemo(() => {
    const q = newItem.name.trim().toLowerCase();
    if (!q || !isAddItemModalOpen) return [];
    const pool = libraryCacheByMode[menuCatalogMode] || [];
    return pool
      .filter(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          (it.subcategory && it.subcategory.toLowerCase().includes(q)) ||
          (it.aliases && it.aliases.some((a) => a.toLowerCase().includes(q)))
      )
      .slice(0, 8);
  }, [newItem.name, isAddItemModalOpen, libraryCacheByMode, menuCatalogMode]);

  // Menu Search, Filter, Edit & Delete State
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [selectedMenuCategory, setSelectedMenuCategory] = useState<string>('ALL');
  const [dietaryFilter, setDietaryFilter] = useState<'ALL' | 'VEG' | 'NON_VEG'>('ALL');

  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<MenuItem | null>(null);

  const handleDuplicateItem = async (itemId: string) => {
    try {
      const dup = await api.duplicateMenuItem(itemId);
      if (dup) {
        addToast('success', 'Item Duplicated ✨', `Created copy: ${dup.name}`);
        await loadData();
      }
    } catch (err) {
      console.error('Failed to duplicate item:', err);
    }
  };

  const handleBulkImportBarDrinks = async () => {
    if (!currentRestaurant) return;
    const defaultCraftDrinks = [
      { name: 'Smoked Bourbon Old Fashioned', categoryId: 'Cocktails', price: 18.5, brand: 'Woodford Reserve', alcoholPercentage: 45, bottleSize: '750ml', servingSize: '60ml Peg', description: 'Aged Kentucky bourbon, Angostura bitters & smoked oak rosemary.' },
      { name: 'Empress Botanical Gin Fizz', categoryId: 'Cocktails', price: 16.0, brand: 'Empress 1908', alcoholPercentage: 42.5, bottleSize: '750ml', servingSize: 'Highball', description: 'Empress 1908 indigo gin, fresh yuzu & elderflower liqueur.' },
      { name: 'Patrón Añejo Tequila Shot', categoryId: 'Shots', price: 12.0, brand: 'Patrón', alcoholPercentage: 40, bottleSize: '750ml', servingSize: '30ml Shot', description: 'Oak barrel aged 100% blue Weber agave tequila shot with lime salt.' },
      { name: 'Dom Pérignon Vintage Champagne 2012', categoryId: 'Champagne', price: 280.0, brand: 'Dom Pérignon', alcoholPercentage: 12.5, bottleSize: '750ml Bottle', servingSize: 'Flute Glass', description: 'Prestige cuvée champagne with white peach, mint & toasted brioche notes.' },
      { name: 'Macallan 18 Sherry Oak Single Malt', categoryId: 'Whiskey', price: 42.0, brand: 'Macallan', alcoholPercentage: 43, bottleSize: '750ml', servingSize: '60ml Neat', description: 'Single malt Scotch whisky matured in hand-crafted sherry seasoned oak casks.' },
      { name: 'Belvedere Intense Vodka', categoryId: 'Vodka', price: 15.0, brand: 'Belvedere', alcoholPercentage: 40, bottleSize: '1L', servingSize: '60ml Peg', description: 'Quintuple distilled Polish rye vodka with vanilla & black pepper finish.' },
      { name: 'Craft Hazy Double IPA', categoryId: 'Beer', price: 9.5, brand: 'Hazy Brew Co', alcoholPercentage: 8.2, bottleSize: '500ml', servingSize: 'Draft Pint', description: 'Unfiltered double dry-hopped IPA with tropical fruit aroma.' },
    ];
    await api.bulkImportBarMenuItems(currentRestaurant.id, defaultCraftDrinks as any);
    addToast('success', 'Bulk Craft Drinks Imported 🍹', 'Added 7 premium bar catalog drinks.');
    await loadData();
  };

  // Staff Management State
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [newStaff, setNewStaff] = useState({
    name: '',
    username: '',
    role: 'WAITER' as Employee['role'],
    terminal: 'WAITER-01',
    email: '',
    phone: '',
    shift: 'Evening (4PM - 12AM)',
    assignedSection: 'Front Floor & POS',
    hourlyRate: '18.50',
  });
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [isCreatingStaff, setIsCreatingStaff] = useState(false);
  const [staffModalError, setStaffModalError] = useState<string | null>(null);
  const [showAdvancedStaffFields, setShowAdvancedStaffFields] = useState(false);
  const [usernameEditedManually, setUsernameEditedManually] = useState(false);
  const [usernameCheck, setUsernameCheck] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken';
    message?: string;
    suggestion?: string | null;
  }>({ status: 'idle' });
  const [createdStaffCreds, setCreatedStaffCreds] = useState<{
    name: string;
    username: string;
    password: string;
    role: string;
    terminal: string;
    restaurantName: string;
  } | null>(null);

  useEffect(() => {
    if (!isAddStaffModalOpen || createdStaffCreds) return;
    const uname = (newStaff.username || '').trim().toLowerCase();
    if (uname.length < 3) {
      setUsernameCheck({ status: 'idle' });
      return;
    }
    let cancelled = false;
    setUsernameCheck({ status: 'checking' });
    const timer = setTimeout(async () => {
      try {
        const restId = activeRestaurant?.id || api.getCurrentRestaurantId() || '';
        if (!restId) return;
        const res = await api.restaurant.checkStaffUsername(restId, uname);
        if (cancelled) return;
        if (res.available) {
          setUsernameCheck({ status: 'available', message: 'Unique ID available' });
        } else {
          setUsernameCheck({
            status: 'taken',
            message: res.reason || 'Already taken',
            suggestion: res.suggestion || null,
          });
        }
      } catch {
        if (!cancelled) setUsernameCheck({ status: 'idle' });
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [newStaff.username, isAddStaffModalOpen, createdStaffCreds, activeRestaurant?.id]);

  // Edit & Reset Password Staff State
  const [editingStaff, setEditingStaff] = useState<Employee | null>(null);
  const [isEditStaffModalOpen, setIsEditStaffModalOpen] = useState(false);
  const [resetPassStaff, setResetPassStaff] = useState<Employee | null>(null);
  const [generatedPass, setGeneratedPass] = useState('');
  const [isResetPassModalOpen, setIsResetPassModalOpen] = useState(false);

  // Inventory & Raw Material State
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [inventorySubTab, setInventorySubTab] = useState<'ALL' | 'KITCHEN' | 'BAR' | 'SUPPLIERS'>('ALL');
  const [isAddSupplierModalOpen, setIsAddSupplierModalOpen] = useState(false);
  const [newSupplier, setNewSupplier] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    supplyCategory: 'Dairy & Cheese',
    address: '',
    notes: '',
  });

  const [isAddInventoryModalOpen, setIsAddInventoryModalOpen] = useState(false);
  const [newInventory, setNewInventory] = useState({
    name: '',
    category: 'Meat & Poultry',
    station: 'KITCHEN' as 'KITCHEN' | 'BAR',
    quantity: '25',
    unit: 'kg',
    minThreshold: '5',
    costPerUnit: '12.00',
    supplierId: '',
    supplierName: 'Prime Choice Foods',
    supplierContact: '+1 800-555-0199',
    storageLocation: 'Cold Storage #1',
  });

  const [selectedTableQR, setSelectedTableQR] = useState<Table | null>(null);

  // Table Management & Reservation State
  const [selectedFloorplanSection, setSelectedFloorplanSection] = useState<string>('ALL');
  const [isCreateTableModalOpen, setIsCreateTableModalOpen] = useState(false);
  const [isCreatingTable, setIsCreatingTable] = useState(false);
  const [newTableData, setNewTableData] = useState({
    tableNumber: '',
    capacity: '4',
    section: 'Main Hall',
    shape: 'RECTANGLE' as 'SQUARE' | 'ROUND' | 'RECTANGLE',
    isVip: false,
  });

  const [isEditTableModalOpen, setIsEditTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<Table | null>(null);

  const [isMergeTablesModalOpen, setIsMergeTablesModalOpen] = useState(false);
  const [selectedTableIdsForMerge, setSelectedTableIdsForMerge] = useState<string[]>([]);
  const [customMergeLabel, setCustomMergeLabel] = useState('');

  const [isReserveTableModalOpen, setIsReserveTableModalOpen] = useState(false);
  const [tableToReserve, setTableToReserve] = useState<Table | null>(null);
  const [reservationForm, setReservationForm] = useState({
    reservedForName: '',
    reservedForPhone: '',
    reservationTime: '7:30 PM',
    partySize: '4',
    notes: '',
  });

  const [currentRestaurant, setCurrentRestaurant] = useState<any>(activeRestaurant || null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [viewState, setViewState] = useState<'INITIALIZING' | 'LOADING' | 'READY' | 'ERROR'>(
    activeRestaurant ? 'READY' : 'INITIALIZING'
  );
  const [viewError, setViewError] = useState<string>('');
  const [activeSessions, setActiveSessions] = useState<TableSession[]>([]);

  useEffect(() => {
    if (activeRestaurant) {
      api.switchActiveRestaurant(activeRestaurant.id).catch(() => {});
      if (!currentRestaurant || currentRestaurant.id !== activeRestaurant.id) {
        setCurrentRestaurant(activeRestaurant);
        if (activeRestaurant.theme) {
          setTheme({
            restaurantId: activeRestaurant.id,
            restaurantName: activeRestaurant.name,
            logo: activeRestaurant.theme.logo || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80',
            bannerUrl: activeRestaurant.theme.bannerUrl || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80',
            primaryColor: activeRestaurant.theme.primaryColor || '#e11d48',
            secondaryColor: activeRestaurant.theme.secondaryColor || '#475569',
            accentColor: '#f59e0b',
            backgroundColor: '#f8fafc',
            textColor: '#0f172a',
            fontFamily: 'sans',
            borderRadius: 'lg',
            currency: activeRestaurant.theme.currency || activeRestaurant.currency || 'INR (₹)',
          });
        }
      }
    }
  }, [activeRestaurant]);

  // Business Day & Daily Closing State
  const [currentBusinessDay, setCurrentBusinessDay] = useState<BusinessDay | null>(null);
  const [businessDayHistory, setBusinessDayHistory] = useState<BusinessDay[]>([]);
  const [isCloseDayModalOpen, setIsCloseDayModalOpen] = useState(false);
  const [isClosingDayLoading, setIsClosingDayLoading] = useState(false);
  const [dayClosePrecheck, setDayClosePrecheck] = useState<any>(null);
  const [dayCloseStage, setDayCloseStage] = useState<'IDLE' | 'CLOSING' | 'RESETTING' | 'READY'>('IDLE');

  useEffect(() => {
    if (isCloseDayModalOpen) {
      setDayCloseStage('IDLE');
      const restId = activeRestaurant?.id || currentRestaurant?.id || api.getCurrentRestaurantId();
      if (restId) {
        api.getBusinessDayPrecheck(restId).then(setDayClosePrecheck).catch(() => {});
      }
    }
  }, [isCloseDayModalOpen, activeRestaurant?.id, currentRestaurant?.id]);



  // Multi-Restaurant & Branch Outlet State
  const [allMyRestaurants, setAllMyRestaurants] = useState<any[]>([]);
  const [isOutletModalOpen, setIsOutletModalOpen] = useState(false);
  const [isAddBranchModalOpen, setIsAddBranchModalOpen] = useState(false);
  const [newBranchData, setNewBranchData] = useState({
    name: '',
    branchName: '',
    city: 'San Francisco',
    address: '',
    phone: '',
    cuisine: 'Modern Fusion',
  });

  const isBarEnabled = currentRestaurant?.hasBar === true || currentRestaurant?.businessType === 'BAR';
  const isHookahEnabled = currentRestaurant?.hasHookah !== false && isModuleEnabled(currentRestaurant, 'hookah');
  const activeCatalogMode = (menuCatalogMode === 'HOOKAH' && isHookahEnabled) ? 'HOOKAH' : (menuCatalogMode === 'BAR' && isBarEnabled) ? 'BAR' : 'FOOD';

  // Hookah Customization Config Modal State
  const [isHookahConfigModalOpen, setIsHookahConfigModalOpen] = useState(false);
  const [hookahConfigDraft, setHookahConfigDraft] = useState<HookahCustomizationConfig>(() => resolveHookahCustomization(currentRestaurant));
  const [isSavingHookahConfig, setIsSavingHookahConfig] = useState(false);

  const filteredMenuItems = menuItems.filter((item) => {
    const isHookahItem = item.targetDestination === 'HOOKAH' || getFulfillmentStation(item) === 'HOOKAH';
    const isBarItem = !isHookahItem && (item.targetDestination === 'BAR' || item.isAlcoholic || (item.barCategory !== undefined && item.barCategory !== null));
    if (activeCatalogMode === 'HOOKAH' && !isHookahItem) return false;
    if (activeCatalogMode === 'BAR' && !isBarItem) return false;
    if (activeCatalogMode === 'FOOD' && (isBarItem || isHookahItem)) return false;

    const foodCatObj = foodCategories.find((c) => c.id === item.categoryId || c.name === item.categoryId);
    const matchesCategory =
      selectedMenuCategory === 'ALL' ||
      item.categoryId === selectedMenuCategory ||
      (foodCatObj && (foodCatObj.name === selectedMenuCategory || foodCatObj.id === selectedMenuCategory)) ||
      item.barCategory === selectedMenuCategory;

    const isVeg = item.isVegetarian !== false && item.dietaryType !== 'NON_VEG';
    const matchesDietary =
      dietaryFilter === 'ALL' ||
      (dietaryFilter === 'VEG' && isVeg) ||
      (dietaryFilter === 'NON_VEG' && !isVeg);

    const query = menuSearchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      item.name.toLowerCase().includes(query) ||
      (item.description && item.description.toLowerCase().includes(query)) ||
      (item.brand && item.brand.toLowerCase().includes(query)) ||
      item.price.toString().includes(query);

    return matchesCategory && matchesDietary && matchesSearch;
  });

  const handleSwitchRestaurant = async (restId: string) => {
    let targetRest = allMyRestaurants.find((r) => r.id === restId);
    if (!targetRest) {
      targetRest = (await api.getRestaurantDetails(restId).catch(() => null)) || null;
    }
    if (targetRest) {
      await api.switchActiveRestaurant(restId);
      const targetUrl = getTenantUrl(targetRest, '/restaurant/dashboard');
      window.location.href = targetUrl;
    } else {
      await api.switchActiveRestaurant(restId);
      await loadData();
      setIsOutletModalOpen(false);
    }
  };

  const handleCreateBranch = async () => {
    if (!newBranchData.name) {
      addToast('error', 'Validation Failed', 'Outlet name is required.');
      return;
    }
    const created = await api.createNewBranchOutlet({
      name: newBranchData.name,
      branchName: newBranchData.branchName || `${newBranchData.city || 'Branch'} Outlet`,
      city: newBranchData.city,
      address: newBranchData.address,
      phone: newBranchData.phone,
      cuisine: newBranchData.cuisine,
    });
    addToast('success', 'New Restaurant Branch Created! 🎉', `${created.name} added to your multi-tenant portfolio.`);
    setIsAddBranchModalOpen(false);
    setIsOutletModalOpen(false);
    setNewBranchData({
      name: '',
      branchName: '',
      city: 'San Francisco',
      address: '',
      phone: '',
      cuisine: 'Modern Fusion',
    });
    await loadData();
  };

  // Table CRUD, Merge, and Reservation Handlers
  const handleCreateTable = async () => {
    if (!newTableData.tableNumber.trim()) {
      addToast('error', 'Validation Error', 'Table Number is required.');
      return;
    }
    setIsCreatingTable(true);
    try {
      const created = await api.createTable({
        restaurantId: currentRestaurant?.id || api.getCurrentRestaurantId() || '',
        tableNumber: newTableData.tableNumber,
        capacity: parseInt(newTableData.capacity) || 4,
        section: newTableData.section,
        shape: newTableData.shape,
        isVip: newTableData.isVip,
      });
      if (created) {
        setTables((prev) => [...prev.filter((t) => t.id !== created.id), created]);
        addToast('success', 'Created ✓', `${newTableData.tableNumber} added to ${newTableData.section}.`);
        setIsCreateTableModalOpen(false);
        setNewTableData({
          tableNumber: '',
          capacity: '4',
          section: 'Main Hall',
          shape: 'RECTANGLE',
          isVip: false,
        });
      } else {
        addToast('error', 'Table Creation Failed', 'Could not create table. Please check network connection.');
      }
    } catch (e: any) {
      addToast('error', 'Table Creation Error', e?.message || 'Failed to create table.');
    } finally {
      setIsCreatingTable(false);
    }
  };

  const handleUpdateTableDetails = async () => {
    if (!editingTable) return;
    await api.updateTable(editingTable.id, {
      tableNumber: editingTable.tableNumber,
      capacity: editingTable.capacity,
      section: editingTable.section,
      shape: editingTable.shape,
      isVip: editingTable.isVip,
    });
    setTables((prev) =>
      prev.map((t) => (t.id === editingTable.id ? { ...t, ...editingTable } : t))
    );
    addToast('success', 'Table Updated! 📝', `${editingTable.tableNumber} updated successfully.`);
    setIsEditTableModalOpen(false);
    setEditingTable(null);
  };

  const handleDeleteTable = async (tableId: string, tableNumber: string) => {
    if (confirm(`Are you sure you want to remove ${tableNumber} from floor plan?`)) {
      await api.deleteTable(tableId);
      setTables((prev) => prev.filter((t) => t.id !== tableId));
      addToast('success', 'Table Removed 🗑️', `${tableNumber} deleted.`);
    }
  };

  const handleMergeTables = async () => {
    if (selectedTableIdsForMerge.length < 2) {
      addToast('error', 'Merge Failed', 'Please select at least 2 tables to merge.');
      return;
    }
    await api.mergeTables(selectedTableIdsForMerge, customMergeLabel);
    setTables((prev) =>
      prev.map((t) => (selectedTableIdsForMerge.includes(t.id) ? { ...t, isMerged: true, groupLabel: customMergeLabel } : t))
    );
    addToast('success', 'Tables Merged Successfully! 🔗', 'Kitchen, Waiters, and Staff notified.');
    setIsMergeTablesModalOpen(false);
    setSelectedTableIdsForMerge([]);
    setCustomMergeLabel('');
  };

  const handleUnmergeTables = async (tableIds: string[]) => {
    await api.unmergeTables(tableIds);
    setTables((prev) =>
      prev.map((t) => (tableIds.includes(t.id) ? { ...t, isMerged: false, groupLabel: undefined } : t))
    );
    addToast('success', 'Tables Unmerged 🔓', 'Tables split back into individual seats.');
  };

  const handleReserveTable = async () => {
    if (!tableToReserve) return;
    if (!reservationForm.reservedForName.trim()) {
      addToast('error', 'Validation Error', 'Guest name is required.');
      return;
    }
    await api.reserveTable(tableToReserve.id, {
      reservedForName: reservationForm.reservedForName,
      reservedForPhone: reservationForm.reservedForPhone,
      reservationTime: reservationForm.reservationTime,
      partySize: parseInt(reservationForm.partySize) || 4,
      notes: reservationForm.notes,
    });
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableToReserve.id
          ? {
              ...t,
              status: 'RESERVED',
              isReserved: true,
              reservedForName: reservationForm.reservedForName,
              reservedForPhone: reservationForm.reservedForPhone,
              reservationTime: reservationForm.reservationTime,
            }
          : t
      )
    );
    addToast('success', 'Table Reserved! 🔒', `${tableToReserve.tableNumber} reserved for ${reservationForm.reservedForName}.`);
    setIsReserveTableModalOpen(false);
    setTableToReserve(null);
    setReservationForm({
      reservedForName: '',
      reservedForPhone: '',
      reservationTime: '7:30 PM',
      partySize: '4',
      notes: '',
    });
  };

  const handleCancelReservation = async (tableId: string, tableNumber: string) => {
    await api.cancelTableReservation(tableId);
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: 'AVAILABLE', isReserved: false, reservedForName: undefined } : t))
    );
    addToast('info', 'Reservation Cancelled 🔓', `${tableNumber} is now available.`);
  };

  const handleCheckInGuest = async (tableId: string, tableNumber: string, guestName: string) => {
    await api.checkInReservedTable(tableId);
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: 'OCCUPIED', isOccupied: true, isReserved: false } : t))
    );
    addToast('success', 'Guest Seated! 🎉', `${guestName} checked in at ${tableNumber}.`);
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      if (p === '/workspace' || p.startsWith('/workspace/')) {
        window.history.replaceState(null, '', '/restaurant/dashboard');
      }
    }

    const restId = activeRestaurant?.id || currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    if (restId) {
      realtimeBus.connect(restId, 'OWNER');
    }

    registerServiceWorker().catch(() => {});
    loadData();

    const unsubscribe = realtimeBus.subscribe((event) => {
      if (event.type === 'order_created' || event.type === 'OrderCreated') {
        const orderId = (event as any).orderId || (event as any).order_id || (event as any).id;
        if (orderId) {
          if (handledOrderEventsRef.current.has(orderId)) {
            return; // Deduplicate repeated events / reconnects
          }
          handledOrderEventsRef.current.add(orderId);
          if (handledOrderEventsRef.current.size > 200) {
            const first = Array.from(handledOrderEventsRef.current)[0];
            handledOrderEventsRef.current.delete(first);
          }
        }
        const tblNum = (event as any).tableNumber || (event as any).table_number;
        const tblId = (event as any).tableId || (event as any).table_id;
        const sessId = (event as any).tableSessionId || (event as any).table_session_id;
        if (tblNum || tblId) {
          setTables((prev) =>
            prev.map((t) =>
              (tblId && t.id === tblId) || (tblNum && matchTableNumber(t.tableNumber, tblNum))
                ? { ...t, status: 'OCCUPIED', isOccupied: true, activeSessionId: sessId || t.activeSessionId }
                : t
            )
          );
        }
        api.invalidateQueryCache('tables');
        api.invalidateQueryCache('active_sessions');
        api.getOrders(restId).then(setOrders).catch(() => {});
        api.getActiveTableSessions(restId).then((sess) => setActiveSessions(sess || [])).catch(() => {});
        api.getTables(restId).then((tbls) => {
          if (tbls && tbls.length > 0) setTables(tbls);
        }).catch(() => {});
      } else if (
        event.type === 'table_updated' ||
        event.type === 'table_status_updated' ||
        event.type === 'TableStatusUpdated' ||
        event.type === 'TableStatusChanged'
      ) {
        const tblNum = (event as any).tableNumber || (event as any).table_number;
        const tblId = (event as any).tableId || (event as any).table_id;
        const isOcc = (event as any).isOccupied ?? (event as any).is_occupied ?? ((event as any).status === 'OCCUPIED');
        const st = (event as any).status || (isOcc ? 'OCCUPIED' : 'AVAILABLE');
        const sessId = (event as any).tableSessionId || (event as any).table_session_id;
        if (tblNum || tblId) {
          setTables((prev) =>
            prev.map((t) =>
              (tblId && t.id === tblId) || (tblNum && (t.tableNumber === tblNum || (t as any).number === tblNum))
                ? { ...t, status: st, isOccupied: isOcc, activeSessionId: sessId || t.activeSessionId }
                : t
            )
          );
        }
        api.getActiveTableSessions(restId).then((sess) => setActiveSessions(sess || [])).catch(() => {});
        api.getTables(restId).then((tbls) => {
          if (tbls && tbls.length > 0) setTables(tbls);
        }).catch(() => {});
      } else if (
        event.type === 'order_status_updated' ||
        event.type === 'order_ready' ||
        event.type === 'order_delivered' ||
        event.type === 'OrderDelivered' ||
        event.type === 'OrderStatusUpdated' ||
        event.type === 'KitchenStatusUpdated' ||
        event.type === 'BarStatusUpdated'
      ) {
        api.getOrders(restId).then(setOrders).catch(() => {});
      } else if (event.type === 'service_request_created' || event.type === 'WaiterCalled') {
        // Handled cleanly in Section B of Waiter Terminal without intrusive toast
      } else if (event.type === 'table_session_closed' || event.type === 'TableSessionClosed') {
        const tblNum = (event as any).tableNumber || '';
        const tblId = (event as any).tableId || (event as any).table_id;
        const sessId = (event as any).tableSessionId || (event as any).sessionId;
        api.invalidateQueryCache('tables');
        api.invalidateQueryCache('active_sessions');
        if (sessId) {
          setActiveSessions((prev) => prev.filter((s) => s.id !== sessId));
        }
        setTables((prev) =>
          prev.map((t) =>
            (tblId && t.id === tblId) || (tblNum && matchTableNumber(t.tableNumber, tblNum))
              ? { ...t, status: 'AVAILABLE', isOccupied: false, activeSessionId: undefined }
              : t
          )
        );
        api.getOrders(restId).then(setOrders).catch(() => {});
        api.getBills(restId).then((b) => setBills(b || [])).catch(() => {});
      } else if (event.type === 'BillRequested') {
        // Routine bill requests are handled by Waiter floor staff; silently refresh bills list for owner reports
        api.getBills(restId).then((b) => setBills(b || [])).catch(() => {});
      } else if (
        event.type === 'BillPaid' ||
        event.type === 'payment_updated' ||
        event.type === 'payment_status_updated' ||
        event.type === 'BillPaymentRecorded'
      ) {
        const payloadData = (event as any).payload || event;
        const paidBillId = payloadData.billId || payloadData.bill_id;
        const newStatus = payloadData.paymentStatus || payloadData.payment_status || 'PAID';
        if (paidBillId) {
          setBills((prev) =>
            prev.map((b) => (b.id === paidBillId ? { ...b, paymentStatus: newStatus, status: newStatus === 'PAID' ? 'CLOSED' : b.status } : b))
          );
        }
        api.getBills(restId).then((b) => setBills(b || [])).catch(() => {});
        api.getOrders(restId).then(setOrders).catch(() => {});
        api.getTables(restId).then((tbls) => { if (tbls && tbls.length > 0) setTables(tbls); }).catch(() => {});
        api.getCurrentBusinessDay(restId).then(setCurrentBusinessDay).catch(() => {});
        api.getBusinessDayPrecheck(restId).then(setDayClosePrecheck).catch(() => {});
      } else if (event.type === 'ETAUpdated') {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === event.orderId
              ? {
                  ...o,
                  estimatedPrepTimeMinutes: event.estimatedPrepTimeMinutes,
                  etaTargetTimestamp: event.etaTargetTimestamp,
                }
              : o
          )
        );
      } else if (event.type === 'BusinessDayClosed' || event.type === 'DayClosed') {
        api.invalidateQueryCache('tables');
        api.invalidateQueryCache('active-sessions');
        setActiveSessions([]);
        setTables((prev) =>
          prev.map((t) => ({
            ...t,
            status: 'AVAILABLE',
            isOccupied: false,
            activeSessionId: undefined,
          }))
        );
        api.getCurrentBusinessDay(restId).then(setCurrentBusinessDay).catch(() => {});
        api.getBusinessDayHistory(restId).then(setBusinessDayHistory).catch(() => {});
        api.getOrders(restId).then(setOrders).catch(() => {});
      } else if (event.type === 'BusinessDayOpened' || event.type === 'DayOpened') {
        api.getCurrentBusinessDay(restId).then(setCurrentBusinessDay).catch(() => {});
      } else if (event.type === 'StaffStatusUpdated') {
        setEmployees((prev) =>
          prev.map((emp) => (emp.id === event.employeeId || emp.name === event.name ? { ...emp, isClockedIn: event.status === 'ON_CLOCK' } : emp))
        );
      } else if (event.type === 'RESTAURANT_APPROVED' || event.type === 'RestaurantStatusUpdated') {
        const evtRestId = event.restaurantId || (event as any).restaurant_id;
        if (!restId || !evtRestId || evtRestId === restId) {
          api.getRestaurantDetails(restId).then((updatedRest) => {
            if (updatedRest) {
              setCurrentRestaurant(updatedRest);
            }
          }).catch(() => {});
        }
      } else if (event.type === 'WorkspaceConfigUpdated') {
        const evtRestId = event.restaurantId || (event as any).restaurant_id;
        if (!restId || !evtRestId || String(evtRestId).toLowerCase() === String(restId).toLowerCase()) {
          setCurrentRestaurant((prev: any) => ({
            ...prev,
            enabledModules: event.enabledModules || prev?.enabledModules,
            hasKitchen: event.hasKitchen !== undefined ? event.hasKitchen : prev?.hasKitchen,
            hasWaiter: event.hasWaiter !== undefined ? event.hasWaiter : prev?.hasWaiter,
            hasBar: event.hasBar !== undefined ? event.hasBar : prev?.hasBar,
            hasInventory: event.hasInventory !== undefined ? event.hasInventory : prev?.hasInventory,
            hasBilling: event.hasBilling !== undefined ? event.hasBilling : prev?.hasBilling,
            hasTables: event.hasTables !== undefined ? event.hasTables : prev?.hasTables,
          }));
        }
      } else if (event.type === 'terminal_registered' || (event as any).type === 'TerminalRegistered') {
        const payload = (event as any).payload || event;
        const tName = payload.terminalName || payload.name || 'Device';
        const tCode = payload.terminalCode || payload.terminal_code || '';
        const msg = payload.message || `New terminal registered: ${tName} (${tCode})`;

        // Native Phone & Browser Notification (Service Worker + Mobile Haptics + Desktop Fallback)
        sendAppNotification('Dinely OS: Terminal Registered 📱', {
          body: msg,
          icon: '/favicon.png',
          tag: `terminal-${tCode || Date.now()}`,
          url: '/restaurant/dashboard',
        }).catch((nErr) => {
          console.warn('[Notification] Trigger failed:', nErr);
        });
      } else if (event.type === 'RECONNECTED') {
        loadData(false);
      }
    });

    // Gentle fallback sync every 60 seconds (replaces destructive 5s full-reload loop)
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        api.getOrders(restId).then(setOrders).catch(() => {});
        api.getActiveTableSessions(restId).then((s) => setActiveSessions(s || [])).catch(() => {});
      }
    }, 60000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [activeRestaurant?.id, currentRestaurant?.id]);

  // POS Orders Stream Auto-Watch: live polling fallback every 6 seconds when viewing POS stream
  useEffect(() => {
    if (activeTab !== 'orders' || !posAutoWatch) return;

    const restId = activeRestaurant?.id || currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    if (!restId) return;

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        api.getOrders(restId).then((ords) => {
          if (Array.isArray(ords)) {
            setOrders(ords);
            setPosLastUpdated(new Date());
          }
        }).catch(() => {});
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [activeTab, posAutoWatch, activeRestaurant?.id, currentRestaurant?.id]);


  const loadData = useCallback(async (forceLoading = false) => {
    const targetRestId = activeRestaurant?.id || currentRestaurant?.id || api.getCurrentRestaurantId();
    if (!targetRestId) {
      setViewState('ERROR');
      setViewError('No active restaurant selected. Please return to workspace and select your restaurant.');
      return;
    }

    // Only show full-screen blocking loader on initial cold mount if no tables/restaurant are present
    if (forceLoading || (!activeRestaurant && !currentRestaurant && tables.length === 0)) {
      setViewState('LOADING');
    }
    setViewError('');
    try {
      const user = api.getCurrentUser();
      const existingRest = (activeRestaurant?.id === targetRestId ? activeRestaurant : (currentRestaurant?.id === targetRestId ? currentRestaurant : null));

      // Phase 1: High-Priority Core Floorplan & Operational Data (Loads instantly)
      const [rest, ownerRests, o, t, activeSess, bDay, bList] = await Promise.all([
        existingRest ? Promise.resolve(existingRest) : api.getRestaurantDetails(targetRestId).catch(() => null),
        api.getOwnerRestaurants().catch(() => []),
        api.getOrders(targetRestId).catch((err) => { console.error('[Orders] Load error:', err); return []; }),
        api.getTables(targetRestId).catch((err) => { console.error('[Tables] Load error:', err); return []; }),
        api.getActiveTableSessions(targetRestId).catch((err) => { console.error('[ActiveSessions] Load error:', err); return []; }),
        api.getCurrentBusinessDay(targetRestId).catch(() => null),
        api.getBills(targetRestId).catch(() => []),
      ]);

      const effectiveRest = rest || existingRest || activeRestaurant || currentRestaurant;
      if (!effectiveRest) {
        setViewState('ERROR');
        setViewError(`Restaurant "${targetRestId}" could not be loaded or was not found.`);
        return;
      }

      setCurrentUser(user);
      setCurrentRestaurant(effectiveRest);
      setAllMyRestaurants(ownerRests || []);

      if (effectiveRest?.theme) {
        setTheme({
          restaurantId: effectiveRest.id,
          restaurantName: effectiveRest.name,
          logo: effectiveRest.theme.logo || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80',
          bannerUrl: effectiveRest.theme.bannerUrl || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80',
          primaryColor: effectiveRest.theme.primaryColor || '#e11d48',
          secondaryColor: effectiveRest.theme.secondaryColor || '#475569',
          accentColor: '#f59e0b',
          backgroundColor: '#f8fafc',
          textColor: '#0f172a',
          fontFamily: 'sans',
          borderRadius: 'lg',
          currency: effectiveRest.theme.currency || effectiveRest.currency || 'INR (₹)',
        });
      }

      setOrders(o || []);
      setTables(t || []);
      setActiveSessions(activeSess || []);
      setCurrentBusinessDay(bDay);
      setBills(bList || []);

      // IMMEDIATELY UNBLOCK SCREEN: Tables, floorplan, active sessions & billing ready
      setViewState('READY');

      // Phase 2: Secondary Background Modules (Non-blocking: Menu, Inventory, Staff, Categories)
      Promise.all([
        api.getMenuItems(effectiveRest.id).catch((err) => {
          console.error('[Menu] Load error:', err);
          return [];
        }),
        api.getEmployees(effectiveRest.id).catch((err) => { console.error('[Employees] Load error:', err); return []; }),
        api.getInventory(effectiveRest.id).catch((err) => { console.error('[Inventory] Load error:', err); return []; }),
        api.getSuppliers(effectiveRest.id).catch((err) => { console.error('[Suppliers] Load error:', err); return []; }),
        api.getCategories(effectiveRest.id).catch((err) => { console.error('[Categories] Load error:', err); return []; }),
        api.getBarCategories(effectiveRest.id).catch((err) => { console.error('[BarCats] Load error:', err); return []; }),
        api.getBusinessDayHistory(effectiveRest.id).catch(() => []),
      ]).then(([m, e, i, sup, fc, bc, bHistory]) => {
        setMenuItems(m || []);
        setEmployees(e || []);
        setInventory(i || []);
        setSuppliers(sup || []);
        setFoodCategories(fc || []);
        setBarCategories(bc || []);
        setBusinessDayHistory(bHistory || []);
      }).catch((bgErr) => {
        console.warn('[RestaurantApp] Background data sync error:', bgErr);
      });
    } catch (err: any) {
      console.error('[RestaurantApp] Failed to load data:', err);
      if (!activeRestaurant && !currentRestaurant) {
        setViewState('ERROR');
        setViewError(err?.message || 'Failed to initialize restaurant operating system.');
      }
    }
  }, [activeRestaurant, currentRestaurant?.id]);

  const handleRefreshOrders = useCallback(async () => {
    const targetRestId = activeRestaurant?.id || currentRestaurant?.id || api.getCurrentRestaurantId();
    if (targetRestId) {
      const freshOrders = await api.getOrders(targetRestId).catch(() => []);
      setOrders(freshOrders);
    }
  }, [activeRestaurant?.id, currentRestaurant?.id]);

  const handleRefreshMenu = useCallback(async () => {
    const targetRestId = activeRestaurant?.id || currentRestaurant?.id || api.getCurrentRestaurantId();
    if (!targetRestId) return;
    try {
      const [freshItems, freshFoodCats, freshBarCats] = await Promise.all([
        api.getMenuItems(targetRestId).catch(() => []),
        api.getCategories(targetRestId).catch(() => []),
        api.getBarCategories(targetRestId).catch(() => []),
      ]);
      setMenuItems(freshItems || []);
      setFoodCategories(freshFoodCats || []);
      setBarCategories(freshBarCats || []);
    } catch (e) {
      console.error('[MenuRefresh] Failed to refresh menu:', e);
    }
  }, [activeRestaurant?.id, currentRestaurant?.id]);

  // Category CRUD Handlers
  const handleAddCategory = async () => {
    if (!newCategoryInput.trim()) {
      addToast('error', 'Validation Error', 'Category name cannot be empty.');
      return;
    }
    const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    if (categoryModalMode === 'FOOD') {
      const added = await api.addCategory({ restaurantId: restId, name: newCategoryInput.trim() });
      if (added) {
        setFoodCategories((prev) => [...prev, added]);
      }
      addToast('success', 'Food Category Added 🍽️', `Added "${newCategoryInput.trim()}"`);
    } else {
      const added = await api.addBarCategory({ restaurantId: restId, name: newCategoryInput.trim() });
      if (added) {
        setBarCategories((prev) => [...prev, added]);
      }
      addToast('success', 'Bar Category Added 🍸', `Added "${newCategoryInput.trim()}"`);
    }
    setNewCategoryInput('');
  };

  const handleUpdateCategory = async () => {
    if (!editingCategory || !editingCategory.name.trim()) return;
    if (categoryModalMode === 'FOOD') {
      await api.updateCategory(editingCategory.id, { name: editingCategory.name.trim() });
      setFoodCategories((prev) =>
        prev.map((c) => (c.id === editingCategory.id ? { ...c, name: editingCategory.name.trim() } : c))
      );
      addToast('success', 'Category Renamed ✏️', `Updated to "${editingCategory.name.trim()}"`);
    } else {
      await api.updateBarCategory(editingCategory.id, { name: editingCategory.name.trim() });
      setBarCategories((prev) =>
        prev.map((c) => (c.id === editingCategory.id ? { ...c, name: editingCategory.name.trim() } : c))
      );
      addToast('success', 'Bar Category Renamed ✏️', `Updated to "${editingCategory.name.trim()}"`);
    }
    setEditingCategory(null);
  };

  const handleDeleteCategory = async () => {
    if (!deletingCategory) return;
    if (deletingCategory.type === 'FOOD') {
      await api.deleteCategory(deletingCategory.id);
      setFoodCategories((prev) => prev.filter((c) => c.id !== deletingCategory.id));
      addToast('info', 'Category Deleted 🗑️', `Deleted category "${deletingCategory.name}"`);
    } else {
      await api.deleteBarCategory(deletingCategory.id);
      setBarCategories((prev) => prev.filter((c) => c.id !== deletingCategory.id));
      addToast('info', 'Bar Category Deleted 🗑️', `Deleted category "${deletingCategory.name}"`);
    }
    setDeletingCategory(null);
  };

  const handleRequestLaunch = async () => {
    if (!currentRestaurant) return;
    await api.submitRestaurantLaunch({ id: currentRestaurant.id, name: currentRestaurant.name });
    addToast('success', 'Launch Request Submitted! 🚀', 'Your restaurant application has been submitted for review.');
  };

  const handleResubmitLaunch = async () => {
    if (!currentRestaurant) return;
    await api.resubmitRestaurantLaunch(currentRestaurant.id);
    addToast('success', 'Launch Resubmitted! 🔄', 'Your updated application has been submitted for review.');
  };

  const handleUpdateOrderStatus = async (orderId: string, newStatus: OrderStatus) => {
    await api.updateOrderStatus(orderId, newStatus);
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
    addToast('info', 'Order Status Updated', `Order #${orderId} moved to ${newStatus}`);
  };

  const handleToggleItemAvailability = async (item: MenuItem) => {
    const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    const newAvail = !item.isAvailable;
    setMenuItems((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, isAvailable: newAvail } : m))
    );
    await api.toggleMenuItemAvailability(item.id, restId, item.isAvailable);
    addToast('success', 'Menu Availability Updated', `${item.name} is now ${newAvail ? 'AVAILABLE' : 'UNAVAILABLE'}`);
  };

  const handleAddItem = async () => {
    try {
      if (!newItem.name || !newItem.name.trim()) {
        addToast('error', 'Validation Failed', 'Dish/Item name is required.');
        return;
      }
      if (currentRestaurant?.businessType !== 'WEDDING_EVENT' && (!newItem.price || !newItem.price.toString().trim())) {
        addToast('error', 'Validation Failed', 'Price is required.');
        return;
      }

      const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
      const isHookah = isHookahEnabled && activeCatalogMode === 'HOOKAH';
      const isBar = isBarEnabled && activeCatalogMode === 'BAR';
      const isVeg = isHookah || isBar ? false : newItem.isVegetarian !== false;

      const defaultFoodCat = foodCategories[0]?.id || foodCategories[0]?.name || 'cat-starters';
      const defaultBarCat = barCategories[0]?.name || barCategories[0]?.id || 'Cocktails';
      const defaultHookahCat = 'Hookah & Shisha';

      let finalCat = newItem.categoryId;
      if (!finalCat || finalCat === 'cat-1') {
        finalCat = isHookah ? defaultHookahCat : isBar ? defaultBarCat : defaultFoodCat;
      }

      const cleanPrice = parseFloat(newItem.price?.toString().replace(/[^0-9.]/g, '') || '0') || 0;

      const defaultImage = isHookah
        ? 'https://images.unsplash.com/photo-1527661591475-527312dd65f5?w=600'
        : isBar
        ? 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=600'
        : 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600';

      const added = await api.addMenuItem({
        restaurantId: restId,
        categoryId: finalCat,
        barCategory: isBar ? (finalCat as any) : undefined,
        name: newItem.name.trim(),
        description: (newItem.description || '').trim(),
        price: cleanPrice,
        image: newItem.image || defaultImage,
        isAvailable: true,
        isVegetarian: isVeg,
        dietaryType: isVeg ? 'VEG' : 'NON_VEG',
        targetDestination: isHookah ? 'HOOKAH' : isBar ? 'BAR' : 'KITCHEN',
        isAlcoholic: isBar,
        alcoholPercentage: isBar ? 40 : 0,
        glassSize: isBar ? '60ml Peg' : isHookah ? 'Standard Pot' : undefined,
      });

      if (added) {
        setMenuItems((prev) => [...prev, added]);
        // Refresh categories so newly auto-created categories appear immediately in state & filter pills
        api.getCategories(restId).then((cats) => {
          if (cats && cats.length > 0) {
            setFoodCategories(cats);
          }
        }).catch(() => {});
      }

      addToast('success', `${isHookah ? 'Hookah Product' : isBar ? 'Bar Drink' : 'Food Item'} Added ✨`, `"${newItem.name.trim()}" added to catalog`);
      setIsAddItemModalOpen(false);
      setSelectedMenuCategory('ALL');
      setMenuSearchQuery('');
      setDietaryFilter('ALL');
      setNewItem({
        name: '',
        description: '',
        price: '',
        categoryId: finalCat || (foodCategories[0]?.name || foodCategories[0]?.id || 'Main Course'),
        isVegetarian: true,
        image: ''
      });
    } catch (err: any) {
      addToast('error', 'Failed to Add Item', err.message || 'An error occurred while adding the dish.');
    }
  };

  const handleOpenEditModal = (item: MenuItem) => {
    setEditingItem({ ...item });
    setIsEditItemModalOpen(true);
  };

  const handleUpdateItem = async () => {
    if (!editingItem || !editingItem.name || editingItem.price === undefined) {
      addToast('error', 'Validation Failed', 'Item name and price are required');
      return;
    }
    const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    const isVeg = editingItem.isVegetarian !== undefined ? editingItem.isVegetarian : (editingItem.dietaryType === 'VEG');
    const itemUpdates = {
      restaurantId: restId,
      name: editingItem.name,
      description: editingItem.description,
      price: typeof editingItem.price === 'string' ? parseFloat(editingItem.price) : editingItem.price,
      categoryId: editingItem.categoryId,
      barCategory: editingItem.barCategory,
      isVegetarian: isVeg,
      dietaryType: (isVeg ? 'VEG' : 'NON_VEG') as 'VEG' | 'NON_VEG',
      brand: editingItem.brand,
      alcoholPercentage: editingItem.alcoholPercentage,
      glassSize: editingItem.glassSize,
      bottleSize: editingItem.bottleSize,
      image: editingItem.image,
      isAvailable: editingItem.isAvailable,
      targetDestination: editingItem.targetDestination,
      isAlcoholic: editingItem.isAlcoholic,
    };
    await api.updateMenuItem(editingItem.id, itemUpdates);
    setMenuItems((prev) =>
      prev.map((m) => (m.id === editingItem.id ? { ...m, ...itemUpdates } : m))
    );
    addToast('success', 'Menu Item Updated', `${editingItem.name} updated successfully`);
    setIsEditItemModalOpen(false);
    setEditingItem(null);
  };

  const handleQuickGenerateDescription = async (target: 'NEW' | 'EDIT') => {
    const itemName = target === 'NEW' ? newItem.name : editingItem?.name;
    const rawCatId = target === 'NEW' ? newItem.categoryId : editingItem?.categoryId;
    const resolvedCatName =
      foodCategories.find((c) => c.id === rawCatId || c.name === rawCatId)?.name ||
      barCategories.find((c) => c.id === rawCatId || c.name === rawCatId)?.name ||
      rawCatId ||
      activeCatalogMode;
    const isVeg = target === 'NEW' ? newItem.isVegetarian : editingItem?.isVegetarian;
    if (!itemName?.trim()) {
      addToast('error', 'Item Name Required', 'Please enter an item name first to generate a description.');
      return;
    }
    try {
      const tones: Array<'classic' | 'artisanal' | 'modern' | 'concise'> = ['classic', 'artisanal', 'modern', 'concise'];
      const chosenTone = tones[descToneIdxRef.current % tones.length];
      descToneIdxRef.current += 1;
      const res = await api.restaurant.generateDescription({
        itemName: itemName.trim(),
        category: resolvedCatName,
        dietaryType: isVeg === false ? 'NON_VEG' : 'VEG',
        tone: chosenTone,
      });
      if (res && (res.shortDescription || res.longDescription)) {
        const desc = res.shortDescription || res.longDescription;
        if (target === 'NEW') {
          setNewItem((prev) => ({ ...prev, description: desc }));
        } else if (editingItem) {
          setEditingItem((prev) => (prev ? { ...prev, description: desc } : null));
        }
        addToast('success', 'Description Generated', 'Applied structured description template.');
      }
    } catch (e: any) {
      addToast('error', 'Generator Notice', e.message || 'Could not auto-generate description.');
    }
  };

  const handleDeleteItem = async () => {
    if (!deletingItem) return;
    const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    await api.deleteMenuItem(deletingItem.id, restId);
    setMenuItems((prev) => prev.filter((m) => m.id !== deletingItem.id));
    addToast('info', 'Menu Item Deleted', `${deletingItem.name} removed from menu`);
    setDeletingItem(null);
  };


  // Staff CRUD Handlers
  const handleAddStaff = async () => {
    if (isCreatingStaff) return;
    setStaffModalError(null);
    if (!newStaff.name.trim()) {
      setStaffModalError('Please enter the employee full name.');
      return;
    }
    const baseSlug = newStaff.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'staff';
    const explicitUsername = newStaff.username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const cleanUsername = explicitUsername || `${baseSlug.slice(0, 14)}_${Math.floor(100 + Math.random() * 900)}`;
    if (cleanUsername.length < 3) {
      setStaffModalError('Username must be at least 3 characters.');
      return;
    }
    const roleDefaultPass =
      newStaff.role === 'CHEF' ? 'kitchen123' :
      newStaff.role === 'WAITER' ? 'waiter123' :
      newStaff.role === 'BARTENDER' ? 'bar123' :
      (newStaff.role as string) === 'HOOKAH' ? 'hookah123' : 'staff123';
    const initialPass = (newStaffPassword || roleDefaultPass).trim();
    if (initialPass.length < 4) {
      setStaffModalError('Password must be at least 4 characters.');
      return;
    }

    setIsCreatingStaff(true);
    try {
      const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
      const defaultTerminal =
        newStaff.role === 'CHEF' ? 'KITCHEN-01' :
        newStaff.role === 'BARTENDER' ? 'BAR-01' :
        (newStaff.role as string) === 'HOOKAH' ? 'HOOKAH-01' :
        `${newStaff.role}-01`;
      const created = await api.addEmployee({
        restaurantId: restId,
        name: newStaff.name.trim(),
        username: cleanUsername,
        role: newStaff.role,
        terminal: (newStaff.terminal || defaultTerminal).trim().toUpperCase(),
        terminalId: (newStaff.terminal || defaultTerminal).trim().toUpperCase(),
        email: newStaff.email.trim() || `${cleanUsername}@staff.dinely.internal`,
        phone: newStaff.phone.trim() || '+91 00000 00000',
        status: 'OFF_CLOCK',
        shift: newStaff.shift,
        assignedSection: newStaff.assignedSection,
        hourlyRate: parseFloat(newStaff.hourlyRate) || 350,
        password: initialPass,
        isActive: true,
        isAccountDisabled: false,
      });

      if (created) {
        setEmployees((prev) => [...prev.filter((e) => e.id !== created.id), created]);
        addToast('success', 'Employee Added', `${created.name} (@${created.username}) is ready to sign in.`);
        setCreatedStaffCreds({
          name: created.name,
          username: created.username || cleanUsername,
          password: initialPass,
          role: String(created.role || newStaff.role),
          terminal: created.terminal || (newStaff.terminal || defaultTerminal).trim().toUpperCase(),
          restaurantName: currentRestaurant?.name || 'Your Restaurant',
        });
        setShowAdvancedStaffFields(false);
        setStaffModalError(null);
        setUsernameEditedManually(false);
        setUsernameCheck({ status: 'idle' });
        setNewStaff({
          name: '',
          username: '',
          role: 'WAITER',
          terminal: 'WAITER-01',
          email: '',
          phone: '',
          shift: 'Evening (4PM - 12AM)',
          assignedSection: 'Front Floor & POS',
          hourlyRate: '350',
        });
        setNewStaffPassword('');
      }
    } catch (err: any) {
      const msg = err?.message || 'Could not create employee. Please try again.';
      setStaffModalError(msg);
      addToast('error', 'Staff Creation Failed', msg);
    } finally {
      setIsCreatingStaff(false);
    }
  };

  const handleSaveEditStaff = async () => {
    if (!editingStaff) return;
    try {
      const staffUpdates = {
        name: editingStaff.name,
        role: editingStaff.role,
        terminal: editingStaff.terminal || editingStaff.terminalId || `${editingStaff.role}-01`,
        terminalId: editingStaff.terminal || editingStaff.terminalId || `${editingStaff.role}-01`,
        email: editingStaff.email,
        phone: editingStaff.phone,
        shift: editingStaff.shift,
        assignedSection: editingStaff.assignedSection,
        hourlyRate: editingStaff.hourlyRate,
        isActive: editingStaff.isActive,
      };
      await api.updateEmployee(editingStaff.id, staffUpdates);
      setEmployees((prev) =>
        prev.map((e) => (e.id === editingStaff.id ? { ...e, ...staffUpdates } : e))
      );
      addToast('success', 'Staff Record Updated', `${editingStaff.name}'s profile was updated.`);
      setIsEditStaffModalOpen(false);
      setEditingStaff(null);
    } catch (err: any) {
      addToast('error', 'Staff Update Failed', err.message || 'Could not update staff member on server.');
    }
  };

  const handleToggleAccountDisabled = async (employeeId: string, currentName: string) => {
    try {
      const updated = await api.toggleEmployeeAccountStatus(employeeId);
      if (updated) {
        setEmployees((prev) =>
          prev.map((e) => (e.id === employeeId ? { ...e, isAccountDisabled: updated.isAccountDisabled } : e))
        );
        if (updated.isAccountDisabled) {
          addToast('warning', 'Staff Account Access Disabled', `${currentName} can no longer log in.`);
        } else {
          addToast('success', 'Staff Account Access Restored', `${currentName} can now log in.`);
        }
      }
    } catch (err: any) {
      addToast('error', 'Status Update Failed', err.message || 'Could not change staff account access status.');
    }
  };

  const handleOpenResetPasswordModal = (employee: Employee) => {
    setResetPassStaff(employee);
    const pass = employee.role === 'CHEF' ? 'kitchen123' : employee.role === 'WAITER' ? 'waiter123' : 'pass' + Math.floor(1000 + Math.random() * 9000);
    setGeneratedPass(pass);
    setIsResetPassModalOpen(true);
  };

  const handleConfirmResetPassword = async () => {
    if (!resetPassStaff) return;
    try {
      await api.resetEmployeePassword(resetPassStaff.id, generatedPass);
      addToast('success', 'Password Reset Completed', `${resetPassStaff.name}'s portal password was updated.`);
      setIsResetPassModalOpen(false);
      setResetPassStaff(null);
    } catch (err: any) {
      addToast('error', 'Password Reset Failed', err.message || 'Could not update password on server.');
    }
  };

  const handleDeleteStaff = async (employeeId: string, name: string) => {
    try {
      await api.deleteEmployee(employeeId);
      setEmployees((prev) => prev.filter((e) => e.id !== employeeId));
      addToast('info', 'Staff Member Deleted', `${name} has been removed from staff roster.`);
    } catch (err: any) {
      addToast('error', 'Staff Deletion Failed', err.message || 'Could not remove staff member from server.');
    }
  };

  const handleToggleStaffStatus = async (employeeId: string, currentStatus: Employee['status']) => {
    const nextStatus: Employee['status'] =
      currentStatus === 'ON_CLOCK' ? 'ON_BREAK' : currentStatus === 'ON_BREAK' ? 'OFF_CLOCK' : 'ON_CLOCK';
    await api.updateEmployeeStatus(employeeId, nextStatus);
    setEmployees((prev) =>
      prev.map((e) => (e.id === employeeId ? { ...e, status: nextStatus, isClockedIn: nextStatus === 'ON_CLOCK' } : e))
    );
    addToast('success', 'Staff Clock Status Updated', `Status changed to ${nextStatus.replace('_', ' ')}`);
  };

  // Raw Material & Supplier Handlers
  const handleAddSupplier = async () => {
    if (!newSupplier.name) {
      addToast('error', 'Validation Failed', 'Supplier company name is required');
      return;
    }
    const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    await api.addSupplier({
      restaurantId: restId,
      name: newSupplier.name,
      contactPerson: newSupplier.contactPerson,
      phone: newSupplier.phone,
      email: newSupplier.email,
      supplyCategory: newSupplier.supplyCategory,
      address: newSupplier.address,
      notes: newSupplier.notes,
    });
    addToast('success', 'Supplier Registered', `${newSupplier.name} registered successfully.`);
    setIsAddSupplierModalOpen(false);
    setNewSupplier({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      supplyCategory: 'Dairy & Cheese',
      address: '',
      notes: '',
    });
    loadData();
  };

  const handleDeleteSupplier = async (supplierId: string, name: string) => {
    await api.deleteSupplier(supplierId);
    addToast('info', 'Supplier Deleted', `${name} removed from vendor registry.`);
    loadData();
  };

  const handleAddInventory = async () => {
    if (!newInventory.name) {
      addToast('error', 'Validation Failed', 'Item name is required');
      return;
    }
    const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
    const selectedSup = suppliers.find((s) => s.id === newInventory.supplierId);

    await api.addInventoryItem({
      restaurantId: restId,
      name: newInventory.name,
      category: newInventory.category,
      station: newInventory.station,
      quantity: parseFloat(newInventory.quantity) || 10,
      unit: newInventory.unit,
      minThreshold: parseFloat(newInventory.minThreshold) || 5,
      costPerUnit: parseFloat(newInventory.costPerUnit) || 10,
      supplierId: selectedSup?.id || undefined,
      supplierName: selectedSup?.name || newInventory.supplierName || 'General Supplier',
      supplierContact: selectedSup?.phone || newInventory.supplierContact || 'N/A',
      storageLocation: newInventory.storageLocation,
    });

    addToast('success', 'Raw Material Added', `${newInventory.name} added to ${newInventory.station === 'BAR' ? 'Bar' : 'Kitchen'} inventory.`);
    setIsAddInventoryModalOpen(false);
    setNewInventory({
      name: '',
      category: 'Meat & Poultry',
      station: 'KITCHEN',
      quantity: '25',
      unit: 'kg',
      minThreshold: '5',
      costPerUnit: '12.00',
      supplierId: '',
      supplierName: 'Prime Choice Foods',
      supplierContact: '+1 800-555-0199',
      storageLocation: 'Cold Storage #1',
    });
    loadData();
  };

  const handleAdjustInventory = async (itemId: string, delta: number) => {
    await api.updateInventoryQuantity(itemId, delta);
    addToast('info', 'Inventory Adjusted', `Stock quantity updated by ${delta > 0 ? '+' : ''}${delta}`);
    loadData();
  };

  const handleDeleteInventory = async (itemId: string, name: string) => {
    await api.deleteInventoryItem(itemId);
    addToast('info', 'Inventory Item Removed', `${name} removed from inventory.`);
    loadData();
  };

  const enrichedFloorplanTables = useMemo(() => {
    return tables.map((tbl) => {
      const isReserved = tbl.status === 'RESERVED' || Boolean(tbl.reservationDetails);
      const isMerged = tbl.isMerged || tbl.status === 'MERGED';

      const activeSession = activeSessions.find(
        (s) => s.status === 'ACTIVE' && (s.tableId === tbl.id || matchTableNumber(s.tableNumber, tbl.tableNumber))
      );
      const activeSessionId = activeSession?.id || tbl.activeSessionId || (tbl as any).active_session_id;
      const activeSess = activeSession || (activeSessionId ? {
        id: activeSessionId,
        tableId: tbl.id,
        tableNumber: tbl.tableNumber,
        status: 'ACTIVE' as const,
        sessionStartedAt: new Date().toISOString(),
        restaurantId: currentRestaurant?.id || ''
      } : undefined);
      const isTableOccupied = Boolean(activeSessionId) || tbl.status === 'OCCUPIED' || tbl.isOccupied === true;
      const activeSessionStartTime = activeSess?.sessionStartedAt ? new Date(activeSess.sessionStartedAt).getTime() : 0;
      const tableOrders = activeSessionId
        ? orders.filter((o) => {
            if (o.status === 'CANCELLED') return false;
            if (o.tableSessionId === activeSessionId) return true;
            if (!o.tableSessionId && matchTableNumber(o.tableNumber, tbl.tableNumber) && o.paymentStatus !== 'PAID') {
              if (activeSessionStartTime > 0) {
                const ordTime = o.createdAt ? new Date(o.createdAt).getTime() : 0;
                return ordTime >= (activeSessionStartTime - 10000);
              }
              return true;
            }
            return false;
          })
        : orders.filter((o) => (o.tableId === tbl.id || matchTableNumber(o.tableNumber, tbl.tableNumber)) && o.status !== 'CANCELLED' && o.paymentStatus !== 'PAID');
      const matchingBill = activeSessionId
        ? bills.find((b) => b.tableSessionId === activeSessionId && b.status !== 'CLOSED' && b.status !== 'CANCELLED')
        : undefined;
      const authCalc = calculateAuthoritativeSessionBill(tableOrders, currentRestaurant, matchingBill);
      const sessionTotal = authCalc.grandTotal > 0 ? authCalc.grandTotal : (tbl.sessionTotal !== undefined ? tbl.sessionTotal : (tbl as any).session_total || 0);

      return {
        tbl,
        isReserved,
        isMerged,
        activeSession,
        activeSessionId,
        activeSess,
        isTableOccupied,
        tableOrders,
        matchingBill,
        sessionTotal,
      };
    });
  }, [tables, activeSessions, orders, bills, currentRestaurant]);

  if (viewState === 'INITIALIZING' || viewState === 'LOADING') {
    const restName = activeRestaurant?.name || currentRestaurant?.name;
    return (
      <LoadingScreen
        restaurantName={restName}
        status="Opening your workspace"
        substatus={restName ? `Connecting to ${restName}...` : 'Preparing your restaurant workspace...'}
        onRetry={() => loadData(true)}
        onChooseRestaurant={() => (onNavigate ? onNavigate('/workspace') : (window.location.href = '/workspace'))}
      />
    );
  }

  if (viewState === 'ERROR') {
    return (
      <div className="min-h-screen bg-[#0a0c10] text-slate-100 flex items-center justify-center p-4 font-sans">
        <Card className="max-w-md w-full bg-[#12151b]/90 border-[#1e232e] p-8 shadow-2xl text-center space-y-5 rounded-3xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-black text-white">Restaurant Unavailable</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {viewError || 'Could not resolve the selected restaurant workspace.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Button
              variant="brand"
              size="sm"
              onClick={() => loadData()}
              className="px-5 py-2.5 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white"
            >
              Retry
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => (onNavigate ? onNavigate('/workspace') : (window.location.href = '/workspace'))}
              className="px-5 py-2.5 text-xs font-bold border-slate-700 text-slate-300"
            >
              Choose Restaurant
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (currentRestaurant && (
    currentRestaurant.lifecycleStatus === 'PENDING_APPROVAL' ||
    currentRestaurant.lifecycleStatus === 'CHANGES_REQUESTED' ||
    currentRestaurant.lifecycleStatus === 'REJECTED' ||
    currentRestaurant.lifecycleStatus === 'DEACTIVATED' ||
    currentRestaurant.lifecycleStatus === 'SUSPENDED' ||
    (!currentRestaurant.isApproved && currentRestaurant.lifecycleStatus !== 'LIVE' && currentRestaurant.lifecycleStatus !== 'DRAFT')
  )) {
    return (
      <div className="min-h-screen bg-[#0a0c10] text-slate-100 flex items-center justify-center p-4 font-sans relative overflow-hidden">
        {/* Background ambient glow */}
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <Card className="max-w-2xl w-full bg-[#12151b]/90 border-[#1e232e] p-8 sm:p-10 shadow-2xl relative z-10 backdrop-blur-xl rounded-3xl text-center space-y-6">
          {/* Restaurant Banner & Logo */}
          <div className="relative mb-6">
            <div className="h-32 w-full rounded-2xl overflow-hidden bg-slate-800 border border-slate-700/60 shadow-inner">
              <img
                src={theme.bannerUrl || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80'}
                alt={theme.restaurantName}
                className="w-full h-full object-cover opacity-60"
              />
            </div>
            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2">
              <img
                src={theme.logo || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80'}
                alt={theme.restaurantName}
                className="w-20 h-20 rounded-3xl object-cover border-4 border-slate-900 shadow-xl"
              />
            </div>
          </div>

          <div className="pt-4 space-y-2">
            <h1 className="text-3xl font-black text-white tracking-tight">{theme.restaurantName}</h1>
            <p className="text-xs text-slate-400 font-mono">dashboard.dinely.com • ID: {currentRestaurant.id}</p>
          </div>

          {/* STATUS DISPLAY */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold border shadow-sm">
            {currentRestaurant.lifecycleStatus === 'PENDING_APPROVAL' && (
              <span className="bg-amber-500/20 text-amber-400 border-amber-500/40 px-3 py-1 rounded-full font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Status: Pending Approval ⏳
              </span>
            )}
            {currentRestaurant.lifecycleStatus === 'CHANGES_REQUESTED' && (
              <span className="bg-amber-500/20 text-amber-400 border-amber-500/40 px-3 py-1 rounded-full font-bold">
                ⚠️ Status: Action Required (Changes Requested)
              </span>
            )}
            {currentRestaurant.lifecycleStatus === 'REJECTED' && (
              <span className="bg-rose-500/20 text-rose-400 border-rose-500/40 px-3 py-1 rounded-full font-bold">
                ❌ Status: Application Declined
              </span>
            )}
            {currentRestaurant.lifecycleStatus === 'DEACTIVATED' && (
              <span className="bg-slate-800 text-slate-300 border-slate-700 px-3 py-1 rounded-full font-bold">
                🔒 Restaurant Currently Disabled
              </span>
            )}
            {currentRestaurant.lifecycleStatus === 'SUSPENDED' && (
              <span className="bg-rose-500/20 text-rose-400 border-rose-500/40 px-3 py-1 rounded-full font-bold">
                🚫 Account Suspended
              </span>
            )}
          </div>

          {/* MESSAGE CONTENT */}
          {currentRestaurant.lifecycleStatus === 'PENDING_APPROVAL' && (
            <div className="bg-[#0a0c10]/80 p-6 rounded-2xl border border-[#1e232e] space-y-3 text-slate-300 text-sm leading-relaxed text-center">
              <p className="font-semibold text-white text-base">Thank you for registering your restaurant.</p>
              <p>Your restaurant has been submitted for review.</p>
              <p>Our team is reviewing your restaurant.</p>
              <p className="text-emerald-400 font-semibold pt-1">You will receive a notification once your restaurant has been approved.</p>
            </div>
          )}

          {currentRestaurant.lifecycleStatus === 'CHANGES_REQUESTED' && (
            <div className="bg-amber-500/10 p-5 rounded-2xl border border-amber-500/30 text-amber-200 text-xs space-y-2 text-left">
              <p className="font-bold text-amber-300 text-sm">Comments from Platform Reviewer:</p>
              <p className="p-3 bg-[#0a0c10] rounded-xl border border-amber-500/20 font-mono text-slate-200">
                "{currentRestaurant.requestedChanges || 'Please check business tax numbers and menu pricing.'}"
              </p>
              <p className="text-slate-300 pt-1">Please update your restaurant setup information using the button below and click Resubmit Application.</p>
            </div>
          )}

          {currentRestaurant.lifecycleStatus === 'REJECTED' && (
            <div className="bg-rose-500/10 p-5 rounded-2xl border border-rose-500/30 text-rose-200 text-xs space-y-2 text-left">
              <p className="font-bold text-rose-300 text-sm">Rejection Reason:</p>
              <p className="p-3 bg-[#0a0c10] rounded-xl border border-rose-500/20 font-mono text-slate-200">
                "{currentRestaurant.rejectionReason || 'Application details did not meet platform guidelines.'}"
              </p>
              <p className="text-slate-300 pt-1">You may edit your information and resubmit for reconsideration.</p>
            </div>
          )}

          {currentRestaurant.lifecycleStatus === 'DEACTIVATED' && (
            <div className="bg-[#0a0c10]/80 p-6 rounded-2xl border border-[#1e232e] space-y-2 text-slate-300 text-sm text-center">
              <p className="font-bold text-white text-base">Restaurant Currently Disabled</p>
              <p className="text-slate-400 text-xs">Your restaurant property has been set to inactive. Customer ordering website is temporarily offline.</p>
            </div>
          )}

          {currentRestaurant.lifecycleStatus === 'SUSPENDED' && (
            <div className="bg-rose-500/10 p-6 rounded-2xl border border-rose-500/30 space-y-2 text-rose-200 text-sm text-center">
              <p className="font-bold text-white text-base">Account Suspended</p>
              <p className="text-xs text-rose-300">Access to the restaurant management dashboard is currently disabled. Please contact support at support@dinely.com.</p>
            </div>
          )}

          {/* BUTTON CONTROLS */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4 border-t border-[#1e232e]">
            <Button
              variant="brand"
              onClick={async () => {
                if (currentRestaurant) {
                  const approvedRest = await api.approveRestaurant(currentRestaurant.id);
                  if (approvedRest) {
                    setCurrentRestaurant({ ...approvedRest });
                  }
                  addToast('success', 'Restaurant System Live! 🚀', 'Your restaurant is fully approved and active.');
                  await loadData();
                }
              }}
              className="w-full sm:w-auto text-xs font-bold px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-xl shadow-emerald-950/50"
              icon={<Sparkles className="w-4 h-4" />}
            >
              Instant Launch & Open Dashboard 🚀
            </Button>

            {(currentRestaurant.lifecycleStatus === 'PENDING_APPROVAL' ||
              currentRestaurant.lifecycleStatus === 'CHANGES_REQUESTED' ||
              currentRestaurant.lifecycleStatus === 'REJECTED') && (
              <Button
                variant="outline"
                onClick={() => {
                  if (onEditSetup) onEditSetup();
                }}
                className="w-full sm:w-auto text-xs font-bold border-slate-700 text-slate-200 hover:bg-slate-800 px-6 py-2.5"
                icon={<Edit className="w-4 h-4" />}
              >
                Edit Restaurant Information
              </Button>
            )}

            {(currentRestaurant.lifecycleStatus === 'CHANGES_REQUESTED' || currentRestaurant.lifecycleStatus === 'REJECTED') && (
              <Button
                variant="brand"
                onClick={handleResubmitLaunch}
                className="w-full sm:w-auto text-xs font-bold px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500"
                icon={<RotateCcw className="w-4 h-4" />}
              >
                Resubmit Application
              </Button>
            )}

            <Button
              variant="outline"
              onClick={() => {
                api.logout();
                if (onLogout) onLogout();
              }}
              className="w-full sm:w-auto text-xs font-bold border-[#1e232e] text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 px-6 py-2.5"
            >
              Logout
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0d11] text-slate-100 flex flex-col md:flex-row font-sans">
      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />

      {/* Mobile Top Navigation Bar */}
      <div className="md:hidden bg-[#0e1117] border-b border-[#1e232e] px-3.5 py-2.5 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-1.5 rounded-lg bg-[#151922] text-slate-300 hover:text-white border border-[#242b3b] focus:outline-none shrink-0"
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? <XIcon className="w-4 h-4 text-rose-400" /> : <MenuIcon className="w-4 h-4 text-amber-400" />}
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={theme.logo}
              alt={theme.restaurantName}
              className="w-6 h-6 rounded-md object-cover border border-[#2a3245] shrink-0"
            />
            <span className="text-xs font-bold text-white tracking-tight truncate max-w-[130px]">
              {theme.restaurantName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-mono uppercase bg-amber-500/10 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-bold">
            {activeTab.replace(/_/g, ' ')}
          </span>
          <button
            onClick={() => {
              if (onNavigate) onNavigate('/hub');
              else window.location.href = '/hub';
            }}
            className="p-1.5 rounded-lg bg-[#151922] text-slate-400 hover:text-white border border-[#242b3b]"
            title="Business Hub"
          >
            <Grid className="w-3.5 h-3.5 text-orange-400" />
          </button>
        </div>
      </div>

      {/* Mobile Backdrop Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`
        ${isMobileMenuOpen ? 'fixed inset-y-0 left-0 z-50 w-72 flex' : 'hidden md:flex'}
        md:static md:w-64 bg-[#0e1117] border-r border-[#1e232e] p-4 flex-col justify-between shrink-0 h-screen md:h-auto overflow-y-auto
      `}>
        <div>
          {/* Platform Branding Header */}
          <div className="mb-4 px-2 flex items-center justify-between pb-3 border-b border-[#1e232e]">
            <DinelyLogo size="sm" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 bg-[#151922] px-2 py-0.5 rounded border border-[#242b3b]">Owner OS</span>
          </div>

          {/* Return to Central Business Hub Button */}
          <div className="mb-4 px-1">
            <button
              onClick={() => {
                if (onNavigate) onNavigate('/hub');
                else window.location.href = '/hub';
              }}
              className="w-full px-3 py-2 rounded-xl bg-[#141822] hover:bg-[#1a202d] border border-[#222838] hover:border-[#353f56] text-xs font-semibold text-slate-300 hover:text-white flex items-center justify-between transition-all cursor-pointer group"
              title="Switch Business or Open Central Hub"
            >
              <div className="flex items-center gap-2">
                <Grid className="w-3.5 h-3.5 text-orange-400" />
                <span>Business Hub</span>
              </div>
              <ArrowLeft className="w-3.5 h-3.5 text-slate-500 group-hover:-translate-x-0.5 transition-transform" />
            </button>
          </div>

          {/* Multi-Restaurant Outlet Switcher Button */}
          <div className="mb-5 px-1">
            <button
              onClick={() => setIsOutletModalOpen(true)}
              className="w-full p-2.5 bg-[#141822] border border-[#222838] hover:border-[#353f56] rounded-xl flex items-center justify-between gap-2.5 transition-all text-left group cursor-pointer"
              title="Click to Switch Restaurant Outlet or Register New Branch"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={theme.logo}
                  alt={theme.restaurantName}
                  className="w-8 h-8 rounded-lg object-cover border border-[#2a3245] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h1 className="text-xs font-semibold text-white tracking-tight truncate">
                    {theme.restaurantName}
                  </h1>
                  <p className="text-[10px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                    <Building2 className="w-3 h-3 text-orange-400 shrink-0" />
                    <span>{currentRestaurant?.branchName || currentRestaurant?.city || 'Main Outlet'}</span>
                    <span className="text-[9px] bg-[#1a202c] text-slate-300 px-1.5 py-0.2 rounded font-mono shrink-0 ml-1">
                      {allMyRestaurants.length}
                    </span>
                  </p>
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-300 shrink-0 transition-colors" />
            </button>
          </div>

          {/* Categorized Navigation Links */}
          <nav className="space-y-4">
            {(() => {
              const hasKitchenModule = isModuleEnabled(currentRestaurant, 'kitchen');
              const hasWaiterModule = isModuleEnabled(currentRestaurant, 'waiter');
              const hasBarModule = isModuleEnabled(currentRestaurant, 'bar');
              const hasHookahModule = isModuleEnabled(currentRestaurant, 'hookah');
              const hasInventoryModule = isModuleEnabled(currentRestaurant, 'inventory');
              const hasBillingModule = isModuleEnabled(currentRestaurant, 'billing');
              const hasTablesModule = isModuleEnabled(currentRestaurant, 'tables');
              const isFoodCart = currentRestaurant?.businessType === 'FOOD_CART' || currentRestaurant?.businessType === 'FOOD_TRUCK';
              const isWeddingEventMode = currentRestaurant?.businessType === 'WEDDING_EVENT';

              const sections = [
                {
                  title: 'Operations',
                  items: [
                    { id: 'dashboard', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
                    ...(hasWaiterModule
                      ? [{ id: 'waiter', label: isWeddingEventMode ? 'Waiter / Runner' : 'Waiter Terminal', icon: <PhoneCall className="w-4 h-4 text-amber-400" />, badge: 'LIVE' }]
                      : []),
                    ...(!isWeddingEventMode
                      ? [{
                          id: 'delivery',
                          label: 'Delivery Terminal',
                          icon: <Truck className="w-4 h-4 text-emerald-400" />,
                          badge: orders.filter((o) => (o.orderType === 'DELIVERY' || o.tableNumber === 'DELIVERY') && o.status === 'PENDING_DELIVERY').length || undefined,
                        }]
                      : []),
                    {
                      id: 'orders',
                      label: isWeddingEventMode ? 'Live Orders' : 'POS Orders',
                      icon: <ShoppingBag className="w-4 h-4" />,
                      badge: orders.filter((o) => o.status !== 'COMPLETED').length || undefined,
                    },
                    ...(hasTablesModule
                      ? [{
                          id: 'tables',
                          label: 'Floorplan & QR',
                          icon: <Grid className="w-4 h-4" />,
                          badge: tables.filter((t) => t.status === 'WAITER_CALLED' || t.status === 'BILL_REQUESTED').length > 0 ? 'ALERT' : undefined,
                        }]
                      : []),
                    ...(isFoodCart && !hasTablesModule
                      ? [{ id: 'qr_pickup', label: 'Counter Pickup QR', icon: <QrCode className="w-4 h-4 text-sky-400" />, badge: 'PICKUP' }]
                      : []),
                  ],
                },
                {
                  title: 'Production',
                  items: [
                    ...(hasKitchenModule
                      ? [{ id: 'kitchen', label: 'Kitchen KDS', icon: <ChefHat className="w-4 h-4 text-emerald-400" /> }]
                      : []),
                    ...(hasBarModule
                      ? [{ id: 'bar', label: 'Bar Terminal', icon: <Wine className="w-4 h-4 text-purple-400" />, badge: 'BAR' }]
                      : []),
                    ...(hasHookahModule
                      ? [{ id: 'hookah', label: 'Hookah Terminal', icon: <Flame className="w-4 h-4 text-amber-400" />, badge: 'HOOKAH' }]
                      : []),
                    ...(hasInventoryModule && !isWeddingEventMode
                      ? [{ id: 'inventory', label: 'Inventory Stock', icon: <Package className="w-4 h-4" /> }]
                      : []),
                  ],
                },
                {
                  title: 'Management',
                  items: [
                    ...(hasBillingModule && !isWeddingEventMode
                      ? [{ id: 'billing', label: 'Billing & Invoices', icon: <Receipt className="w-4 h-4 text-emerald-400" /> }]
                      : []),
                    { id: 'menu', label: isWeddingEventMode ? 'Menu (No Prices)' : 'Menu & Pricing', icon: <UtensilsCrossed className="w-4 h-4" /> },
                    { id: 'staff', label: 'Staff & Shifts', icon: <Users className="w-4 h-4" /> },
                    ...(!isWeddingEventMode
                      ? [{
                          id: 'day_management',
                          label: 'Day Management',
                          icon: <RotateCcw className="w-4 h-4 text-amber-400" />,
                          badge: currentBusinessDay?.status === 'OPEN' ? 'OPEN' : 'CLOSED',
                        }]
                      : []),
                    { id: 'theme', label: 'Branding & Theme', icon: <Palette className="w-4 h-4" /> },
                    { id: 'workspace_settings', label: 'Terminals & Setup', icon: <Layers className="w-4 h-4 text-rose-400" /> },
                  ],
                },
              ];

              return sections.map((sec) => {
                const validItems = sec.items.filter(Boolean);
                if (validItems.length === 0) return null;
                return (
                  <div key={sec.title} className="space-y-1">
                    <p className="px-2 text-[10px] font-mono uppercase tracking-wider text-slate-400">{sec.title}</p>
                    <div className="space-y-0.5">
                      {validItems.map((item: any) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setActiveTab(item.id as any);
                            setIsMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            activeTab === item.id
                              ? 'bg-[#181d27] text-white border border-[#2d3545]'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-[#141822]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            {item.icon}
                            <span>{item.label}</span>
                          </div>
                          {item.badge !== undefined && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-medium ${
                                item.badge === 'ALERT'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : item.badge === 'LIVE'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : item.badge === 'BAR'
                                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                  : item.badge === 'PICKUP'
                                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                                  : item.badge === 'BANQUET'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : item.badge === 'OPEN'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                  : item.badge === 'CLOSED'
                                  ? 'bg-slate-800 text-slate-400 border border-slate-700'
                                  : 'bg-[#1e232e] text-slate-300 border border-[#2b3242]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              });
            })()}
          </nav>
        </div>

        {/* Quick Footer */}
        <div className="pt-3 border-t border-[#1e232e] space-y-2.5">
          <div className="flex items-center gap-2.5 px-1 overflow-hidden">
            <Avatar name={currentUser?.name || 'Restaurant Owner'} size="sm" status="online" />
            <div className="truncate">
              <p className="text-xs font-medium text-white truncate">{currentUser?.name || 'Restaurant Owner'}</p>
              <p className="text-[10px] text-slate-400 truncate">{currentUser?.email || 'owner@restaurant.com'}</p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await api.logout();
              if (onLogout) onLogout();
              else window.location.href = '/restaurant/login';
            }}
            className="w-full text-xs border-[#1e232e] bg-[#12151b] text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 h-8"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </aside>

      {/* Main Content Body */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 overflow-y-auto max-w-7xl mx-auto w-full">
        {/* Launch Status Banner */}
        {currentRestaurant && (
          <div className="mb-6">
            {currentRestaurant.lifecycleStatus === 'DRAFT' && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-xs text-white">Restaurant Setup in Draft Mode</h4>
                    <p className="text-xs text-amber-300/80">
                      Configure your menu items, tables, and branding below. When ready, submit your application for platform approval and live URL activation.
                    </p>
                  </div>
                </div>
                <Button variant="brand" size="sm" onClick={handleRequestLaunch} className="shrink-0 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs">
                  Request Launch Approval
                </Button>
              </div>
            )}

            {currentRestaurant.lifecycleStatus === 'PENDING_APPROVAL' && (
              <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-sky-500/20 text-sky-400">
                    <Clock className="w-4 h-4 animate-spin" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-xs text-white">Launch Application Under Review</h4>
                    <p className="text-xs text-sky-300/80">
                      Your restaurant submission is currently under review by the platform team. Live customer ordering will unlock automatically upon verification.
                    </p>
                  </div>
                </div>
                <Badge variant="warning">Under Review</Badge>
              </div>
            )}

            {currentRestaurant.lifecycleStatus === 'CHANGES_REQUESTED' && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-xs text-white">Modification Requested</h4>
                    <p className="text-xs text-amber-300/90 mt-0.5">
                      Feedback: "{currentRestaurant.requestedChanges || 'Please check tax number and menu items.'}"
                    </p>
                  </div>
                </div>
                <Button variant="brand" size="sm" onClick={handleResubmitLaunch} className="shrink-0 text-xs">
                  Resubmit Application
                </Button>
              </div>
            )}

            {currentRestaurant.lifecycleStatus === 'REJECTED' && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-xs text-white">Launch Application Declined</h4>
                    <p className="text-xs text-rose-300/90 mt-0.5">
                      Reason: "{currentRestaurant.rejectionReason || 'Details did not meet platform guidelines.'}"
                    </p>
                  </div>
                </div>
                <Button variant="brand" size="sm" onClick={handleResubmitLaunch} className="shrink-0 bg-rose-600 hover:bg-rose-500 text-xs">
                  Resubmit Application
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Top Header Bar */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-5 border-b border-[#1e232e]">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
              <span className="text-emerald-400 font-semibold">DINELY</span>
              <span>/</span>
              <span className="text-slate-300">{theme?.restaurantName || currentRestaurant?.name || 'Restaurant'}</span>
              <span>/</span>
              <span className="text-slate-400 capitalize">{activeTab.replace('_', ' ')}</span>
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mt-1">
              {activeTab === 'dashboard' && (currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Celebration Overview' : 'Executive Overview')}
              {activeTab === 'orders' && 'POS & QR Orders Stream'}
              {activeTab === 'kitchen' && 'Kitchen Display System (KDS)'}
              {activeTab === 'bar' && 'Bar Terminal (KDS)'}
              {activeTab === 'hookah' && 'Hookah & Shisha Terminal'}
              {activeTab === 'tables' && 'Table Floorplan & QR Codes'}
              {activeTab === 'menu' && (currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Celebration Menu (No Prices)' : 'Menu Engineering & Pricing')}
              {activeTab === 'staff' && 'Employee Clock-In & Shifts'}
              {activeTab === 'inventory' && 'Raw Material Inventory'}
              {activeTab === 'billing' && 'Billing, Taxes & Invoices'}
              {(activeTab === 'business_day' || activeTab === 'day_management') && 'Day Management'}
              {activeTab === 'theme' && (currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Celebration Branding & Guest Preview' : 'Brand & Storefront Terminal OS')}
              {activeTab === 'workspace_settings' && 'Terminals & Settings'}
              {activeTab === 'waiter' && 'Waiter Terminal OS'}
              {activeTab === 'delivery' && 'Delivery Terminal & Live GPS'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {activeTab === 'dashboard' && (currentRestaurant?.businessType === 'WEDDING_EVENT'
                ? 'Live guest orders, table occupancy, and preparation status across your celebration.'
                : 'Live performance metrics, revenue analytics, and station status across your restaurant.')}
              {activeTab === 'orders' && 'Live chronological order stream from table QR codes, POS, and counter pickups.'}
              {activeTab === 'kitchen' && 'Real-time kitchen order bump board, active cooking timers, and runner pass.'}
              {activeTab === 'bar' && 'Craft beverage dispensing queue, mixology timers, and floor pass dispatch.'}
              {activeTab === 'hookah' && 'Hookah queue, coal heating, tobacco blend customization, and lounge service.'}
              {activeTab === 'tables' && 'Interactive dining area floorplan, live table states, and printable QR standee cards.'}
              {activeTab === 'menu' && 'Food & beverage catalog, category classifications, variants, and live availability toggles.'}
              {activeTab === 'waiter' && 'Table servicing, mobile ordering pass, and runner alerts.'}
              {activeTab === 'delivery' && 'Receive online delivery orders, auto-dispatch to kitchen, and track customer live GPS.'}
              {activeTab === 'staff' && 'Employee profiles, shift schedules, username & password credentials, and assigned terminal stations.'}
              {activeTab === 'inventory' && 'Track kitchen and bar stock levels, minimum reorder thresholds, and suppliers.'}
              {activeTab === 'billing' && 'Table checkouts, split bills, GST/tax management, and payment receipts.'}
              {(activeTab === 'business_day' || activeTab === 'day_management') && 'Continuous automated business-day lifecycle, real-time timezone tracking, shift reconciliation, and audit ledger.'}
              {activeTab === 'theme' && "Live branding engine, signature color palette, digital assets, and customer mobile & QR standee simulator."}
              {activeTab === 'workspace_settings' && 'Manage active operational modules, terminal access URLs, and branch configuration.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'tables' && isModuleEnabled(currentRestaurant, 'tables') && (
              <Button
                variant="brand"
                size="sm"
                onClick={() => setIsCreateTableModalOpen(true)}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="text-xs"
              >
                Create Table
              </Button>
            )}
            {activeTab === 'staff' && (
              <Button
                variant="brand"
                size="sm"
                onClick={() => setIsAddStaffModalOpen(true)}
                icon={<UserPlus className="w-3.5 h-3.5" />}
                className="text-xs"
              >
                Add Employee
              </Button>
            )}
            {activeTab === 'inventory' && isModuleEnabled(currentRestaurant, 'inventory') && (
              <Button
                variant="brand"
                size="sm"
                onClick={() => setIsAddInventoryModalOpen(true)}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="text-xs"
              >
                Add Raw Material
              </Button>
            )}
          </div>
        </header>

        {/* Tab 1: Dashboard Overview */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* DOMINANT RESTAURANT BRANDING HERO */}
            <div className="relative rounded-2xl overflow-hidden border border-[#1e232e] bg-[#12151b]">
              <div className="h-40 sm:h-48 w-full relative">
                <img
                  src={theme?.bannerUrl || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80'}
                  alt={theme?.restaurantName || 'Restaurant'}
                  className="w-full h-full object-cover brightness-40"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#12151b] via-[#12151b]/60 to-transparent" />
              </div>

              <div className="p-5 sm:p-6 -mt-16 relative z-10 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-5">
                <div className="flex items-end gap-4">
                  <img
                    src={theme?.logo || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80'}
                    alt={theme?.restaurantName || 'Restaurant'}
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-[#1e232e] bg-[#0e1117] shrink-0"
                  />
                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                      {theme?.restaurantName || currentRestaurant?.name || 'Restaurant'}
                    </h1>
                    <p className="text-xs text-slate-400">
                      {currentRestaurant?.branchName || currentRestaurant?.city || 'Main Branch'} • Logged in as {currentUser?.name || 'Owner'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setActiveTab('waiter')}
                    className="bg-orange-500 hover:bg-orange-400 text-slate-950 border-orange-500 font-semibold text-xs px-3.5 py-2 whitespace-nowrap"
                    icon={<PhoneCall className="w-3.5 h-3.5" />}
                  >
                    Launch Waiter OS
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('kitchen')}
                    className="border-[#1e232e] bg-[#141822] text-slate-200 hover:bg-[#1c2230] text-xs px-3.5 py-2 whitespace-nowrap"
                    icon={<ChefHat className="w-3.5 h-3.5 text-emerald-400" />}
                  >
                    Kitchen KDS
                  </Button>
                  {currentRestaurant?.id?.startsWith('demo-') && (
                    <a
                      href={`https://wa.me/917596961619?text=${encodeURIComponent('Hi, I am testing the Dinely Demo Restaurant OS and would like more details or help.')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold px-3.5 py-2 whitespace-nowrap transition-colors w-full sm:w-auto"
                    >
                      <svg viewBox="0 0 32 32" className="w-4 h-4 fill-[#25D366] shrink-0" aria-hidden="true">
                        <path d="M16.01 3.2c-7.06 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 28.8l6.58-1.72a12.76 12.76 0 0 0 6.33 1.68h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.63-3.75-9.05A12.71 12.71 0 0 0 16.01 3.2zm7.46 18.21c-.31.88-1.82 1.68-2.54 1.78-.65.1-1.47.14-2.37-.15-.55-.18-1.25-.41-2.15-.8-3.79-1.64-6.26-5.45-6.45-5.71-.19-.25-1.54-2.05-1.54-3.91 0-1.86.97-2.77 1.32-3.15.34-.38.75-.48 1-.48h.72c.23 0 .54-.09.85.65.31.75 1.07 2.61 1.16 2.8.1.19.16.41.03.66-.13.25-.19.41-.38.63-.19.22-.4.49-.57.66-.19.19-.38.4-.16.78.22.38.97 1.6 2.08 2.59 1.43 1.28 2.64 1.68 3.02 1.87.38.19.6.16.82-.1.22-.25.94-1.1 1.19-1.48.25-.38.5-.31.85-.19.34.13 2.2 1.04 2.58 1.23.38.19.63.28.72.44.09.16.09.91-.22 1.79z" />
                      </svg>
                      <span className="sm:hidden">Go Live on WhatsApp</span>
                      <span className="hidden sm:inline">Connect us on WhatsApp to make your restaurant live with us</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
            {/* Real Today Metrics Computation */}
            {(() => {
              const openBday = currentBusinessDay?.status === 'OPEN' ? currentBusinessDay : null;
              const dayOrders = orders.filter((o) => {
                if (o.restaurantId !== currentRestaurant?.id) return false;
                if (openBday) {
                  if (o.businessDayId && o.businessDayId === openBday.id) return true;
                  if (openBday.openedAt) {
                    return new Date(o.createdAt).getTime() >= new Date(openBday.openedAt).getTime();
                  }
                }
                return getDayKey(o.createdAt) === todayKeyStr;
              });

              const activeDayOrders = dayOrders.filter((o) => o.status !== 'CANCELLED');
              const completed = activeDayOrders.filter((o) => o.status === 'DELIVERED' || o.status === 'COMPLETED' || o.paymentStatus === 'PAID');
              const cancelled = dayOrders.filter((o) => o.status === 'CANCELLED');

              const foodOrders = activeDayOrders.filter((o) => o.items.some((i) => getFulfillmentStation(i) === 'KITCHEN'));
              const barOrders = activeDayOrders.filter((o) => o.items.some((i) => getFulfillmentStation(i) === 'BAR'));

              let foodSales = 0;
              let barSales = 0;

              activeDayOrders.forEach((o) => {
                o.items.forEach((item) => {
                  const itemTotal = item.price * item.quantity;
                  if (getFulfillmentStation(item) === 'BAR') {
                    barSales += itemTotal;
                  } else {
                    foodSales += itemTotal;
                  }
                });
              });

              const dayBills = (bills || []).filter((b) => {
                if (b.restaurantId !== currentRestaurant?.id) return false;
                if (openBday) {
                  if (b.businessDayId && b.businessDayId === openBday.id) return true;
                  if (openBday.openedAt) {
                    return new Date(b.createdAt).getTime() >= new Date(openBday.openedAt).getTime();
                  }
                }
                return getDayKey(b.createdAt) === todayKeyStr;
              });

              const shiftPaidBills = dayBills.filter((b) => b.status === 'PAID' || b.status === 'CLOSED' || b.paymentStatus === 'PAID');
              const shiftPaidTotal = shiftPaidBills.reduce((sum, b) => sum + (b.grandTotal || 0), 0);

              const ordersGross = activeDayOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
              const ordersSubtotal = activeDayOrders.reduce(
                (sum, o) => sum + (o.subtotal || (o.totalAmount ? o.totalAmount / 1.05 : 0)),
                0
              );

              const totalSales = Math.max(ordersGross, shiftPaidTotal);
              const netSales = ordersSubtotal > 0 ? ordersSubtotal : totalSales / 1.05;
              const taxesTotal = Math.max(0, totalSales - netSales);

              return (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
                    {/* Card 1: Today's Gross Sales / Guest Orders */}
                    <Card className="bg-[#12151b] border border-[#1e232e] p-4 rounded-xl space-y-1">
                      <span className="text-[10px] font-mono text-emerald-400 uppercase font-semibold block">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Guest Orders' : "Today's Gross Sales"}
                      </span>
                      <p className="text-xl lg:text-2xl font-bold font-mono text-emerald-400 tracking-tight">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT'
                          ? activeDayOrders.length
                          : formatCurrency(totalSales, theme.currency)}
                      </p>
                      <span className="text-[10px] font-mono text-slate-500 block">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT'
                          ? `Complimentary • ${currentBusinessDay?.status === 'OPEN' ? 'Open' : 'Closed'}`
                          : `${activeDayOrders.length} orders • ${currentBusinessDay?.status === 'OPEN' ? 'Open' : 'Closed'}`}
                      </span>
                    </Card>

                    {/* Card 2: Net Sales / Menu Items */}
                    <Card className="bg-[#12151b] border border-[#1e232e] p-4 rounded-xl space-y-1">
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-semibold block">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Menu Items' : 'Net Sales'}
                      </span>
                      <p className="text-xl lg:text-2xl font-bold font-mono text-white tracking-tight">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT'
                          ? menuItems.length
                          : formatCurrency(netSales, theme.currency)}
                      </p>
                      <span className="text-[10px] font-mono text-slate-500 block">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT'
                          ? 'Dishes & drinks live'
                          : `Taxes: ${formatCurrency(taxesTotal, theme.currency)}`}
                      </span>
                    </Card>

                    {/* Card 3: Active Orders */}
                    <Card className="bg-[#12151b] border border-[#1e232e] p-4 rounded-xl space-y-1">
                      <span className="text-[10px] font-mono text-sky-400 uppercase font-semibold block">Active Orders</span>
                      <p className="text-xl lg:text-2xl font-bold font-mono text-sky-300 tracking-tight">
                        {activeDayOrders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'COMPLETED').length}
                      </p>
                      <span className="text-[10px] font-mono text-slate-500 block">
                        In Prep / Ready at Pass
                      </span>
                    </Card>

                    {/* Card 4: Settled Receipts / Attendant Calls */}
                    <Card className="bg-[#12151b] border border-[#1e232e] p-4 rounded-xl space-y-1">
                      <span className="text-[10px] font-mono text-amber-400 uppercase font-semibold block">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Table Alerts' : 'Settled Receipts'}
                      </span>
                      <p className="text-xl lg:text-2xl font-bold font-mono text-amber-300 tracking-tight">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT'
                          ? (tables || []).filter((t) => t.status === 'WAITER_CALLED').length
                          : shiftPaidBills.length}
                      </p>
                      <span className="text-[10px] font-mono text-slate-500 block">
                        {currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Open attendant calls' : 'Paid invoices today'}
                      </span>
                    </Card>

                    {/* Card 5: Floor Occupancy */}
                    <Card className="bg-[#12151b] border border-[#1e232e] p-4 rounded-xl space-y-1">
                      <span className="text-[10px] font-mono text-purple-400 uppercase font-semibold block">Floor Occupancy</span>
                      <p className="text-xl lg:text-2xl font-bold font-mono text-purple-300 tracking-tight">
                        {tables.filter((t) => t.status === 'OCCUPIED' || t.isOccupied || activeSessions.some((s) => s.status === 'ACTIVE' && (s.tableId === t.id || s.tableNumber.toLowerCase() === t.tableNumber.toLowerCase()))).length} <span className="text-sm font-normal text-slate-400">/ {tables.length}</span>
                      </p>
                      <span className="text-[10px] font-mono text-slate-500 block">
                        {tables.length > 0 ? Math.round((tables.filter((t) => t.status === 'OCCUPIED' || t.isOccupied || activeSessions.some((s) => s.status === 'ACTIVE' && (s.tableId === t.id || s.tableNumber.toLowerCase() === t.tableNumber.toLowerCase()))).length / tables.length) * 100) : 0}% Active dining
                      </span>
                    </Card>

                    {/* Card 6: Fulfilled Today */}
                    <Card className="bg-[#12151b] border border-[#1e232e] p-4 rounded-xl space-y-1">
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-semibold block">Fulfilled Today</span>
                      <p className="text-xl lg:text-2xl font-bold font-mono text-white tracking-tight">
                        {completed.length}
                      </p>
                      <span className="text-[10px] font-mono text-slate-500 block">
                        {cancelled.length > 0 ? `${cancelled.length} cancelled` : 'All guests served'}
                      </span>
                    </Card>
                  </div>

                  {/* Bar Operating Analytics (When Bar Module Enabled) */}
                  {currentRestaurant?.features?.bar !== false && (
                    <div className="bg-[#12151b] border border-[#222838] p-5 rounded-2xl space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-purple-300 font-semibold text-sm">
                          <Wine className="w-4 h-4 text-purple-400" />
                          <span>Bar & Beverage Analytics</span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-500/10 text-purple-300 border border-purple-500/30">
                          BAR ACTIVE
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3 bg-[#0c0e14] rounded-xl border border-[#1e232e]">
                          <span className="text-[10px] text-slate-400 uppercase font-mono">
                            {currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Bar Tickets' : 'Bar Sales'}
                          </span>
                          <p className="text-lg font-bold font-mono text-amber-400 mt-0.5">
                            {currentRestaurant?.businessType === 'WEDDING_EVENT' ? barOrders.length : formatCurrency(barSales, theme.currency)}
                          </p>
                          <span className="text-[10px] text-slate-400">
                            {currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Complimentary bar service' : `${barOrders.length} drink tickets`}
                          </span>
                        </div>

                        <div className="p-3 bg-[#0c0e14] rounded-xl border border-[#1e232e]">
                          <span className="text-[10px] text-slate-400 uppercase font-mono">
                            {currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Kitchen Tickets' : 'Kitchen Food Sales'}
                          </span>
                          <p className="text-lg font-bold font-mono text-white mt-0.5">
                            {currentRestaurant?.businessType === 'WEDDING_EVENT' ? foodOrders.length : formatCurrency(foodSales, theme.currency)}
                          </p>
                          <span className="text-[10px] text-slate-400">
                            {currentRestaurant?.businessType === 'WEDDING_EVENT' ? 'Complimentary food service' : `${foodOrders.length} food tickets`}
                          </span>
                        </div>

                        <div className="p-3 bg-[#0c0e14] rounded-xl border border-[#1e232e]">
                          <span className="text-[10px] text-slate-400 uppercase font-mono">Day Status</span>
                          <p className="text-lg font-bold font-mono text-emerald-400 mt-0.5">{currentBusinessDay?.status || 'OPEN'}</p>
                          <span className="text-[10px] text-slate-400 font-mono">{currentBusinessDay?.date || 'Today'}</span>
                        </div>

                        <div className="p-3 bg-[#0c0e14] rounded-xl border border-[#1e232e]">
                          <span className="text-[10px] text-slate-400 uppercase font-mono">Completed</span>
                          <p className="text-lg font-bold font-mono text-sky-400 mt-0.5">{completed.length}</p>
                          <span className="text-[10px] text-slate-400">Delivered</span>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            {/* Quick Actions & Live Order Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-[#12151b] border border-[#1e232e] p-5 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">Recent Customer Orders</h3>
                  <Button variant="ghost" size="sm" onClick={() => setActiveTab('orders')} className="text-xs text-slate-400 hover:text-white">
                    View All Orders →
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {orders.slice(0, 3).map((order) => (
                    <div
                      key={order.id}
                      className="p-3.5 rounded-xl bg-[#0e1117] border border-[#1e232e] flex items-center justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-white text-xs">#{order.id}</span>
                          <Badge variant="brand">{order.tableNumber}</Badge>
                          <span className="text-xs text-slate-400">{order.customerName || 'Walk-in'}</span>
                        </div>
                        <p className="text-xs text-slate-300 truncate max-w-md">
                          {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold text-white text-xs">₹{order.totalAmount.toFixed(2)}</span>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleUpdateOrderStatus(order.id, 'IN_KITCHEN')}
                          className="text-xs h-7 px-2.5"
                        >
                          Send to Kitchen
                        </Button>
                      </div>
                    </div>
                  ))}
                  {orders.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-6">No incoming orders yet today.</p>
                  )}
                </div>
              </div>

              {/* Table Alert Summary / Counter Pickup Summary */}
              {currentRestaurant?.hasTables !== false ? (
                <div className="bg-[#12151b] border border-[#1e232e] p-5 rounded-2xl space-y-4">
                  <h3 className="text-sm font-semibold text-white">Table Alerts</h3>
                  <div className="space-y-2.5">
                    {(tables || [])
                      .filter((t) => t.status === 'WAITER_CALLED' || t.status === 'BILL_REQUESTED')
                      .map((t) => (
                        <div
                          key={t.id}
                          className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2">
                            {t.status === 'WAITER_CALLED' ? (
                              <PhoneCall className="w-4 h-4 text-amber-400" />
                            ) : (
                              <Receipt className="w-4 h-4 text-emerald-400" />
                            )}
                            <div>
                              <p className="text-xs font-semibold text-white">{t.tableNumber}</p>
                              <p className="text-[10px] text-amber-300">
                                {t.status === 'WAITER_CALLED' ? 'Requested Waiter Assistance' : 'Requested Final Bill'}
                              </p>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-[10px] px-2 py-1 h-6"
                            onClick={() => {
                              addToast('success', 'Alert Cleared');
                              loadData();
                            }}
                          >
                            Acknowledge
                          </Button>
                        </div>
                      ))}
                    {(tables || []).filter((t) => t.status === 'WAITER_CALLED' || t.status === 'BILL_REQUESTED').length === 0 && (
                      <p className="text-xs text-slate-400 text-center py-6">No pending waiter calls or bill requests.</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-[#12151b] border border-[#1e232e] p-5 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2 text-sky-400 font-semibold text-xs">
                    <Truck className="w-4 h-4 text-sky-400" />
                    <span>Counter / Pickup Order System</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    This venue operates without tables. Customers scan your counter QR code to place pickup orders directly to Kitchen KDS.
                  </p>
                  <div className="p-4 bg-[#0c0e14] rounded-xl border border-[#1e232e] text-center space-y-3">
                    <QrCode className="w-10 h-10 text-sky-400 mx-auto" />
                    <div>
                      <p className="text-xs font-medium text-white">Counter Entry Point</p>
                      <p className="text-[10px] font-mono text-slate-400 truncate">{getRestaurantCustomerUrl(currentRestaurant, 'COUNTER')}</p>
                    </div>
                    <Button variant="brand" size="sm" onClick={() => setActiveTab('qr_pickup')} className="w-full bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs">
                      View Printable Counter QR
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Orders Board */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            {/* Header Banner & Live Watch Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1e232e] pb-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl border bg-amber-500/10 text-amber-400 border-amber-500/20">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white tracking-tight">POS & QR Orders</h3>
                  <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                    <span>Chronological order stream from table QR codes, POS, and counter pickups.</span>
                    <span className="text-[11px] font-mono text-slate-500 border-l border-[#1e232e] pl-2">
                      Synced {formatElapsed(posLastUpdated) || 'just now'} ({posLastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })})
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={posAutoWatch ? 'secondary' : 'outline'}
                  onClick={() => setPosAutoWatch(!posAutoWatch)}
                  className="text-xs px-3 py-1.5 font-mono"
                  icon={<Eye className="w-3.5 h-3.5" />}
                >
                  {posAutoWatch ? 'Auto-Sync: ON' : 'Auto-Sync: OFF'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    loadData();
                    setPosLastUpdated(new Date());
                  }}
                  className="text-xs px-3.5 py-1.5 font-mono"
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                >
                  Refresh Stream
                </Button>
              </div>
            </div>

            {/* KPI Metric Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card className="p-4 bg-[#12151b] border border-[#1e232e] rounded-xl shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Today's Gross Sales</span>
                  <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
                  {formatCurrency(todayGrossSales, theme.currency)}
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-1">
                  {todayOrders.length} {todayOrders.length === 1 ? 'order' : 'orders'} today
                </div>
              </Card>

              <Card className="p-4 bg-[#12151b] border border-[#1e232e] rounded-xl shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Today's Orders</span>
                  <div className="p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-xl font-bold font-mono text-white mt-1">
                  {todayOrders.length}
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-1">
                  {todayKeyStr}
                </div>
              </Card>

              <Card className="p-4 bg-[#12151b] border border-[#1e232e] rounded-xl shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Active in Prep</span>
                  <div className="p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-xl font-bold font-mono text-amber-400 mt-1">
                  {activeOrdersCount}
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-1">
                  Pending or In-Kitchen
                </div>
              </Card>

              <Card className="p-4 bg-[#12151b] border border-[#1e232e] rounded-xl shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Served & Delivered</span>
                  <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
                  {deliveredOrdersCount}
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-1">
                  Completed & Handed Over
                </div>
              </Card>
            </div>

            {/* Filter and Search Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12151b] border border-[#1e232e]">
              {/* Day-Wise Filter Tabs */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-slate-400 font-mono mr-1">Days:</span>
                {[
                  { key: 'TODAY', label: 'Today', count: orders.filter((o) => getDayKey(o.createdAt) === todayKeyStr).length },
                  { key: 'YESTERDAY', label: 'Yesterday', count: orders.filter((o) => getDayKey(o.createdAt) === yesterdayKeyStr).length },
                  { key: 'WEEK', label: 'Last 7 Days', count: orders.filter((o) => new Date(o.createdAt).getTime() >= sevenDaysAgoTime).length },
                  { key: 'ALL', label: 'All Days', count: orders.length }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setPosDayFilter(tab.key as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-all flex items-center gap-1.5 ${
                      posDayFilter === tab.key
                        ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                        : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      posDayFilter === tab.key ? 'bg-[#0a0c10]/20 text-slate-900 font-bold' : 'bg-white/10 text-slate-400'
                    }`}>
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Status & Search Filters */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Order Channel Filter: All / Dine-In & Counter / Delivery */}
                <div className="flex items-center gap-1 border-r border-white/10 pr-2 mr-1">
                  {[
                    { key: 'ALL', label: 'All Orders' },
                    { key: 'DINE_IN', label: 'Dine-In / POS' },
                    { key: 'DELIVERY', label: `Delivery (${orders.filter((o) => o.orderType === 'DELIVERY' || o.tableNumber === 'DELIVERY').length})` },
                  ].map((ch) => (
                    <button
                      key={ch.key}
                      onClick={() => setPosOrderTypeFilter(ch.key as any)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-all cursor-pointer ${
                        posOrderTypeFilter === ch.key
                          ? ch.key === 'DELIVERY'
                            ? 'bg-emerald-500/25 text-emerald-300 font-bold border border-emerald-500/40'
                            : 'bg-amber-500/25 text-amber-300 font-bold border border-amber-500/40'
                          : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-200 border border-white/5'
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
                {/* Status Dropdown / Pills */}
                <div className="flex items-center gap-1">
                  {(['ALL', 'PENDING', 'IN_KITCHEN', 'READY', 'DELIVERED'] as const).map((status) => (
                    <button
                      key={status}
                      onClick={() => setPosStatusFilter(status)}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono transition-all ${
                        posStatusFilter === status
                          ? 'bg-white/20 text-white font-bold border border-white/30'
                          : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-200 border border-white/5'
                      }`}
                    >
                      {status === 'ALL' ? 'All Status' : status.replace('_', ' ')}
                    </button>
                  ))}
                </div>

                {/* Search Box */}
                <div className="relative min-w-[200px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={posSearchQuery}
                    onChange={(e) => setPosSearchQuery(e.target.value)}
                    placeholder="Search ticket, table, guest..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-black/40 border border-white/15 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono transition-all"
                  />
                  {posSearchQuery && (
                    <button
                      onClick={() => setPosSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Day-Wise Grouped Orders Stream */}
            {dayWiseOrderGroups.length === 0 ? (
              <Card className="p-12 text-center border border-white/[0.08] rounded-2xl bg-[#12151b]">
                <ShoppingBag className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <h4 className="text-base font-bold text-white">No Orders Found</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  {posSearchQuery || posStatusFilter !== 'ALL' || posDayFilter !== 'ALL'
                    ? 'No orders match your selected filters. Try clearing the search query or changing day/status filters.'
                    : 'No orders have been recorded in the system yet.'}
                </p>
                {(posSearchQuery || posStatusFilter !== 'ALL' || posDayFilter !== 'ALL') && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPosDayFilter('ALL');
                      setPosStatusFilter('ALL');
                      setPosSearchQuery('');
                    }}
                    className="mt-4 border-white/20 text-xs font-mono"
                  >
                    Reset Filters
                  </Button>
                )}
              </Card>
            ) : (
              <div className="space-y-6">
                {dayWiseOrderGroups.map((group) => (
                  <div key={group.dayKey} className="space-y-3">
                    {/* Day Group Sticky Header */}
                    <div className="sticky top-0 z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#141822]/95 border border-white/[0.1] backdrop-blur-md shadow-md">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-bold text-white tracking-wide">
                              {group.dayLabel}
                            </h4>
                            <span className="text-[11px] font-mono text-slate-400">
                              ({group.dayKey})
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-slate-300 border border-white/15">
                              {group.orders.length} {group.orders.length === 1 ? 'order' : 'orders'}
                            </span>
                            {group.activeCount > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30 animate-pulse">
                                {group.activeCount} in prep
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 self-end sm:self-center">
                        <span className="text-xs text-slate-400">Day Total:</span>
                        <span className="font-mono font-bold text-emerald-400 text-sm">
                          {formatCurrency(group.totalAmount, theme.currency)}
                        </span>
                      </div>
                    </div>

                    {/* Day Orders Table */}
                    <Card className="liquid-glass-card border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
                      <DataTable<Order>
                        data={group.orders}
                        keyExtractor={(o) => o.id}
                        columns={[
                          {
                            key: 'id',
                            header: 'Order Ticket',
                            render: (o) => (
                              <div className="font-mono">
                                <span className="font-bold text-white text-xs">#{o.id.length > 8 ? o.id.slice(-6) : o.id}</span>
                                <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                                  <span>{new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                  <span className="text-[9px] text-amber-400/90 font-mono">({formatElapsed(o.createdAt)})</span>
                                </div>
                              </div>
                            )
                          },
                          {
                            key: 'tableNumber',
                            header: 'Table / Guest',
                            render: (o) => (
                              <div>
                                <span className="px-2 py-0.5 rounded-lg bg-white/10 text-white border border-white/20 text-xs font-mono font-bold">
                                  {o.tableNumber && o.tableNumber !== 'COUNTER' ? (o.tableNumber.startsWith('Table') ? o.tableNumber : `Table ${o.tableNumber}`) : 'Counter Pickup'}
                                </span>
                                <div className="text-[11px] text-slate-400 mt-1">
                                  {o.customerName || 'Walk-in Guest'}
                                </div>
                              </div>
                            )
                          },
                          {
                            key: 'items',
                            header: 'Ordered Items & Station Routing',
                            render: (o) => (
                              <div className="space-y-1">
                                {o.items.map((i) => {
                                  const station = getFulfillmentStation(i);
                                  return (
                                    <div key={i.id} className="text-xs text-slate-200">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-mono font-bold text-amber-400">{i.quantity}x</span>
                                        <span>{i.name}</span>
                                        <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded ${
                                          station === 'BAR'
                                            ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                                            : station === 'HOOKAH'
                                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                                        }`}>
                                          {station}
                                        </span>
                                      </div>
                                      {(i as any).notes && (
                                        <div className="text-[10px] text-amber-300/80 italic pl-4">
                                          ↳ {(i as any).notes}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )
                          },
                          {
                            key: 'totalAmount',
                            header: 'Total Value',
                            render: (o) => (
                              <div className="flex flex-col gap-1">
                                <span className="font-mono font-bold text-emerald-400 text-sm">
                                  {formatCurrency(o.totalAmount, theme.currency)}
                                </span>
                                <div>
                                  {o.paymentStatus === 'PAID' ? (
                                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                      PAID
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                      UNPAID
                                    </span>
                                  )}
                                </div>
                              </div>
                            )
                          },
                          {
                            key: 'status',
                            header: 'Status',
                            render: (o) => (
                              <Badge variant={o.status === 'DELIVERED' ? 'success' : o.status === 'READY' ? 'success' : o.status === 'IN_KITCHEN' ? 'warning' : 'default'} className="font-mono text-[10px]">
                                {o.status}
                              </Badge>
                            )
                          },
                          {
                            key: 'actions',
                            header: '1-Click Action',
                            render: (o) => (
                              <div className="flex gap-1.5">
                                {o.status === 'PENDING' && (
                                  <Button size="sm" variant="brand" onClick={() => handleUpdateOrderStatus(o.id, 'IN_KITCHEN')} className="text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-2.5 py-1">
                                    Send KDS 🍳
                                  </Button>
                                )}
                                {o.status === 'IN_KITCHEN' && (
                                  <Button size="sm" variant="secondary" onClick={() => handleUpdateOrderStatus(o.id, 'READY')} className="text-xs bg-sky-600 hover:bg-sky-500 text-white font-bold px-2.5 py-1">
                                    Mark Ready 🛎️
                                  </Button>
                                )}
                                {o.status === 'READY' && (
                                  <Button size="sm" variant="primary" onClick={() => handleUpdateOrderStatus(o.id, 'DELIVERED')} className="text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-2.5 py-1">
                                    Deliver Table ✨
                                  </Button>
                                )}
                                {o.status === 'DELIVERED' && (
                                  <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Served
                                  </span>
                                )}
                              </div>
                            )
                          }
                        ]}
                      />
                    </Card>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab: Waiter Terminal Operating System */}
        {visitedTabs.has('waiter') && (
          <div style={{ display: activeTab === 'waiter' ? 'block' : 'none' }}>
            {isModuleEnabled(currentRestaurant, 'waiter') ? (
              <WaiterTerminalOS
                restaurant={currentRestaurant || activeRestaurant}
                isEmbedded={true}
                initialOrders={orders}
                initialTables={tables}
                initialBills={bills}
              />
            ) : (
              <Card className="bg-[#12151b] border-[#1e232e] p-8 max-w-lg mx-auto text-center space-y-4 rounded-2xl shadow-xl mt-8">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center">
                  <PhoneCall className="w-8 h-8" />
                </div>
                <Badge variant="warning" className="text-[10px] uppercase font-mono">Module Disabled</Badge>
                <h3 className="text-xl font-bold text-white">Waiter Terminal is currently disabled for this restaurant.</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  The Waiter Terminal has been deactivated in Workspace Settings.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <Button variant="brand" onClick={() => setActiveTab('workspace_settings')} className="text-xs">
                    Open Terminals & Setup
                  </Button>
                  <Button variant="outline" onClick={() => setActiveTab('dashboard')} className="text-xs">
                    Return to Dashboard
                  </Button>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* Tab 3: Kitchen Display System (KDS) & ETA Controls */}
        {visitedTabs.has('kitchen') && (
          <div style={{ display: activeTab === 'kitchen' ? 'block' : 'none' }}>
            {isModuleEnabled(currentRestaurant, 'kitchen') ? (
              <KitchenETADashboard restaurant={currentRestaurant || activeRestaurant} orders={orders} onRefreshOrders={handleRefreshOrders} isEmbedded={true} />
            ) : (
              <Card className="bg-[#12151b] border-[#1e232e] p-8 max-w-lg mx-auto text-center space-y-4 rounded-2xl shadow-xl mt-8">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center">
                  <ChefHat className="w-8 h-8" />
                </div>
                <Badge variant="warning" className="text-[10px] uppercase font-mono">Module Disabled</Badge>
                <h3 className="text-xl font-bold text-white">Kitchen Terminal is currently disabled for this restaurant.</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  The Kitchen Display System has been deactivated in Workspace Settings.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <Button variant="brand" onClick={() => setActiveTab('workspace_settings')} className="text-xs">
                    Open Terminals & Setup
                  </Button>
                  <Button variant="outline" onClick={() => setActiveTab('dashboard')} className="text-xs">
                    Return to Dashboard
                  </Button>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* Tab 3.5: Bar Terminal */}
        {visitedTabs.has('bar') && (
          <div style={{ display: activeTab === 'bar' ? 'block' : 'none' }}>
            {isModuleEnabled(currentRestaurant, 'bar') ? (
              <BarTerminal restaurant={currentRestaurant || activeRestaurant} isEmbedded={true} />
            ) : (
              <Card className="bg-[#12151b] border-[#1e232e] p-8 max-w-lg mx-auto text-center space-y-4 rounded-2xl shadow-xl mt-8">
                <div className="w-16 h-16 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-purple-400 mx-auto flex items-center justify-center">
                  <Wine className="w-8 h-8" />
                </div>
                <Badge variant="warning" className="text-[10px] uppercase font-mono">Module Disabled</Badge>
                <h3 className="text-xl font-bold text-white">Bar Terminal is currently disabled for this restaurant.</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  The Bar Terminal KDS has been deactivated in Workspace Settings.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <Button variant="brand" onClick={() => setActiveTab('workspace_settings')} className="text-xs">
                    Open Terminals & Setup
                  </Button>
                  <Button variant="outline" onClick={() => setActiveTab('dashboard')} className="text-xs">
                    Return to Dashboard
                  </Button>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* Tab 3.55: Hookah & Shisha Terminal */}
        {visitedTabs.has('hookah') && (
          <div style={{ display: activeTab === 'hookah' ? 'block' : 'none' }}>
            {isModuleEnabled(currentRestaurant, 'hookah') ? (
              <HookahTerminal restaurant={currentRestaurant || activeRestaurant} isEmbedded={true} />
            ) : (
              <Card className="bg-[#12151b] border-[#1e232e] p-8 max-w-lg mx-auto text-center space-y-4 rounded-2xl shadow-xl mt-8">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center">
                  <Flame className="w-8 h-8" />
                </div>
                <Badge variant="warning" className="text-[10px] uppercase font-mono">Module Disabled</Badge>
                <h3 className="text-xl font-bold text-white">Hookah & Shisha Terminal is currently disabled for this venue.</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  The Hookah & Shisha station has been deactivated in Terminals & Setup.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <Button variant="brand" onClick={() => setActiveTab('workspace_settings')} className="text-xs">
                    Open Terminals & Setup
                  </Button>
                  <Button variant="outline" onClick={() => setActiveTab('dashboard')} className="text-xs">
                    Return to Dashboard
                  </Button>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* Tab 3.6: Delivery Terminal */}
        {visitedTabs.has('delivery') && (
          <div style={{ display: activeTab === 'delivery' ? 'block' : 'none' }}>
            <DeliveryTerminal
              restaurant={currentRestaurant || activeRestaurant}
              orders={orders}
              isEmbedded={true}
            />
          </div>
        )}

        {/* Tab 3.6: Counter / Pickup QR Entry Point */}
        {activeTab === 'qr_pickup' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-emerald-400" /> Business Counter QR Code & Pickup Ordering
                </h3>
                <p className="text-xs text-slate-400">
                  Print or display this single QR code at your Food Truck or Stall counter for customer pickup orders.
                </p>
              </div>
            </div>

            <Card className="bg-[#12151b] border-[#1e232e] p-8 max-w-xl mx-auto text-center space-y-6 shadow-xl">
              <div className="p-5 bg-white rounded-2xl inline-block shadow-2xl mx-auto">
                <QRCodeSVG
                  value={getRestaurantCustomerUrl(currentRestaurant, 'COUNTER')}
                  size={200}
                  level="H"
                  className="w-full h-auto object-contain mx-auto"
                />
              </div>

              <div className="space-y-2">
                <Badge variant="brand" className="px-3 py-1 text-xs font-mono font-bold">
                  COUNTER PICKUP QR
                </Badge>
                <h4 className="text-xl font-bold text-white">{currentRestaurant?.name || 'Food Truck'}</h4>
                <p className="text-xs font-mono text-emerald-400">{getRestaurantCustomerUrl(currentRestaurant, 'COUNTER')}</p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Customers scan this code to view your food menu, add items to cart, and place pickup orders with unique ticket numbers (e.g. #F1024).
                </p>
              </div>

              <div className="pt-4 border-t border-[#1e232e] flex justify-center gap-3">
                <Button
                  variant="brand"
                  size="md"
                  onClick={() => {
                    const cardEl = document.querySelector('.printable-card-wrapper') as HTMLElement || document.querySelector('.w-72.sm\\:w-80') as HTMLElement;
                    printQRCodeCard(cardEl?.outerHTML || '', currentRestaurant?.name || 'Food Truck', 'COUNTER');
                  }}
                  icon={<QrCode className="w-4 h-4" />}
                >
                  Print Counter QR Sign
                </Button>
              </div>
            </Card>
          </div>
        )}

        {/* Tab 4: Table Floorplan, Merging & Reservations */}
        {activeTab === 'tables' && (
          isModuleEnabled(currentRestaurant, 'tables') ? (
            <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Grid className="w-5 h-5 text-emerald-400" /> Dining Room Table Floorplan & Reservations
                </h3>
                <p className="text-xs text-slate-400">
                  Create tables, edit capacities, merge tables for large gatherings, and reserve tables for guests.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedTableIdsForMerge([]);
                    setIsMergeTablesModalOpen(true);
                  }}
                  className="border-[#1e232e] bg-[#12151b] text-slate-200 hover:bg-[#181d27] text-xs"
                  icon={<Link className="w-3.5 h-3.5 text-amber-400" />}
                >
                  Merge Tables for Gathering
                </Button>

                <Button
                  variant="brand"
                  size="sm"
                  onClick={() => setIsCreateTableModalOpen(true)}
                  className="text-xs"
                  icon={<Plus className="w-3.5 h-3.5" />}
                >
                  Create New Table
                </Button>
              </div>
            </div>

            {/* Interactive Floorplan Table Grid */}
            {enrichedFloorplanTables.length === 0 ? (
              <Card className="bg-[#12151b] border-[#1e232e] p-10 text-center space-y-4 rounded-2xl shadow-xl">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
                  <Grid className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white">No Tables Loaded</h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                    Create tables with specific seating capacities, generate QR codes, and manage live dining floorplans.
                  </p>
                </div>
                <div className="pt-2 flex justify-center gap-3">
                  <Button variant="brand" size="sm" onClick={() => setIsCreateTableModalOpen(true)} className="text-xs" icon={<Plus className="w-3.5 h-3.5" />}>
                    Create Your First Table
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => loadData(true)} className="text-xs border-[#1e232e] text-slate-300" icon={<RefreshCw className="w-3.5 h-3.5" />}>
                    Reload Tables
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {enrichedFloorplanTables.map(({ tbl, isReserved, isMerged, activeSess, isTableOccupied, tableOrders, sessionTotal }) => {
                return (
                  <Card
                    key={tbl.id}
                    className={`bg-[#12151b] border transition-all p-5 flex flex-col justify-between space-y-4 rounded-xl ${
                      isReserved
                        ? 'border-amber-500/50 shadow-md shadow-amber-950/20'
                        : isMerged
                        ? 'border-sky-500/50 shadow-md shadow-sky-950/20'
                        : isTableOccupied
                        ? 'border-rose-500/40 shadow-md shadow-rose-950/20'
                        : 'border-[#1e232e]'
                    }`}
                  >
                    <div>
                      {/* Top Row: Table Number, VIP, Status */}
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-mono font-bold text-white text-xl">{tbl.tableNumber}</h4>
                            {tbl.isVip && (
                              <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500 text-slate-950">
                                VIP
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 font-medium mt-0.5">
                            {tbl.section || 'Main Hall'} • Capacity: <strong className="text-slate-200">{tbl.capacity} Seats</strong> ({tbl.shape || 'RECTANGLE'})
                          </p>
                        </div>

                        <Badge
                          variant={
                            isTableOccupied
                              ? 'danger'
                              : isReserved
                              ? 'warning'
                              : isMerged
                              ? 'info'
                              : 'success'
                          }
                        >
                          {isTableOccupied ? 'OCCUPIED' : tbl.status}
                        </Badge>
                      </div>

                      {/* Active Table Session Banner */}
                      {(activeSess || isTableOccupied) && (
                        <div className="mt-3 p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-xs space-y-2 font-mono">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-amber-300 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                              {activeSess ? `Session #${activeSess.id}` : `Active Table #${tbl.tableNumber}`}
                            </span>
                            <span className="text-[10px] text-rose-300 font-bold bg-rose-900/60 px-2 py-0.5 rounded-md">
                              ● ACTIVE
                            </span>
                          </div>
                          <div className="flex justify-between text-slate-300 text-[11px]">
                            <span>Orders: <strong className="text-white">{tableOrders.length}</strong></span>
                            <span>Total Bill: <strong className="text-emerald-400">₹{sessionTotal.toFixed(2)}</strong></span>
                          </div>
                          <div className="pt-1 flex justify-end">
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={async () => {
                                try {
                                  await api.closeTableSession({
                                    restaurantId: currentRestaurant?.id,
                                    tableId: tbl.id,
                                    waiterName: currentUser?.name || 'Owner',
                                    tableSessionId: activeSess?.id,
                                    force: true,
                                  });
                                  addToast('success', 'Table Session Closed 🧹', `${tbl.tableNumber} is now AVAILABLE.`);
                                  setTables((prev) =>
                                    prev.map((t) => (t.id === tbl.id ? { ...t, status: 'AVAILABLE', isOccupied: false } : t))
                                  );
                                  if (activeSess) {
                                    setActiveSessions((prev) => prev.filter((s) => s.id !== activeSess.id));
                                  }
                                  await loadData();
                                } catch (err: any) {
                                  addToast('error', 'Close Error', err.message || 'Failed to close table session.');
                                }
                              }}
                              className="text-[10px] py-1 px-2.5 font-bold"
                            >
                              CLOSE TABLE
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Merged Banner */}
                      {isMerged && (
                        <div className="mt-3 p-3 rounded-xl bg-sky-950/40 border border-sky-500/30 text-xs space-y-1">
                          <p className="font-bold text-sky-300 flex items-center gap-1.5">
                            <Link className="w-3.5 h-3.5 text-sky-400" />
                            {tbl.mergedGroupLabel || `Merged Table Group`}
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono">
                            Tables: {tbl.mergedTableNumbers?.join(' + ') || tbl.tableNumber}
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleUnmergeTables([tbl.id, ...(tbl.mergedWithIds || [])])}
                            className="mt-1 text-[10px] py-0.5 px-2 border-sky-500/40 text-sky-300 hover:bg-sky-500/20"
                            icon={<Unlink className="w-3 h-3" />}
                          >
                            Unmerge Tables
                          </Button>
                        </div>
                      )}

                      {/* Reservation Details Banner */}
                      {isReserved && tbl.reservationDetails && (
                        <div className="mt-3 p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-xs space-y-1">
                          <p className="font-bold text-amber-300 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-amber-400" />
                            Reserved for {tbl.reservationDetails.reservedForName}
                          </p>
                          <p className="text-[11px] text-slate-300 font-mono">
                            Time: <strong>{tbl.reservationDetails.reservationTime}</strong> • Party of <strong>{tbl.reservationDetails.partySize}</strong>
                          </p>
                          {tbl.reservationDetails.reservedForPhone && (
                            <p className="text-[10px] text-slate-400 font-mono">Phone: {tbl.reservationDetails.reservedForPhone}</p>
                          )}
                          {tbl.reservationDetails.notes && (
                            <p className="text-[10px] text-slate-400 italic">"{tbl.reservationDetails.notes}"</p>
                          )}

                          <div className="flex gap-1.5 pt-1">
                            <Button
                              variant="brand"
                              size="sm"
                              onClick={() => handleCheckInGuest(tbl.id, tbl.tableNumber, tbl.reservationDetails!.reservedForName)}
                              className="text-[10px] py-1 px-2.5 font-bold"
                              icon={<UserCheck className="w-3 h-3" />}
                            >
                              Check In Guest
                            </Button>

                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleCancelReservation(tbl.id, tbl.tableNumber)}
                              className="text-[10px] py-1 px-2 border-[#1e232e] text-rose-400 hover:bg-rose-500/10"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Quick Action Footer Controls */}
                    <div className="pt-3 border-t border-[#1e232e] flex items-center justify-between gap-1 flex-wrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedTableQR(tbl)}
                        className="text-xs text-emerald-400 hover:text-emerald-300 px-2 py-1"
                        icon={<QrCode className="w-3.5 h-3.5" />}
                      >
                        QR Code
                      </Button>

                      {!isReserved && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTableToReserve(tbl);
                            setIsReserveTableModalOpen(true);
                          }}
                          className="text-[11px] border-amber-500/30 text-amber-400 hover:bg-amber-500/10 px-2 py-1"
                          icon={<Calendar className="w-3 h-3" />}
                        >
                          Reserve
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingTable({ ...tbl });
                          setIsEditTableModalOpen(true);
                        }}
                        className="text-[11px] text-slate-300 hover:text-white px-2 py-1"
                        icon={<Edit3 className="w-3 h-3" />}
                      >
                        Edit
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteTable(tbl.id, tbl.tableNumber)}
                        className="text-[11px] text-slate-500 hover:text-rose-400 px-1.5 py-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </Card>
                );
              })}
              </div>
            )}
          </div>
        ) : (
          <Card className="bg-[#12151b] border-[#1e232e] p-8 max-w-lg mx-auto text-center space-y-4 rounded-2xl shadow-xl mt-8">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center">
              <Grid className="w-8 h-8" />
            </div>
            <Badge variant="warning" className="text-[10px] uppercase font-mono">Module Disabled</Badge>
            <h3 className="text-xl font-bold text-white">Table Floorplan & QR is currently disabled for this restaurant.</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Dining Room Tables & Floorplan have been deactivated in Workspace Settings.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Button variant="brand" onClick={() => setActiveTab('workspace_settings')} className="text-xs">
                Open Terminals & Setup
              </Button>
              <Button variant="outline" onClick={() => setActiveTab('dashboard')} className="text-xs">
                Return to Dashboard
              </Button>
            </div>
          </Card>
        ))}

        {/* Tab 5: Menu & Pricing */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            {/* Single Cohesive Liquid-Glass Menu Command Ribbon */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 lg:p-5 bg-[#0c1017]/80 backdrop-blur-2xl rounded-2xl border border-white/10 shadow-xl">
              <div className="flex items-center gap-3.5">
                <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <UtensilsCrossed className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base lg:text-lg font-bold text-white tracking-tight">
                      Menu Catalog & Availability Engine
                    </h3>
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {filteredMenuItems.length} {menuCatalogMode === 'HOOKAH' ? 'Flavors' : menuCatalogMode === 'BAR' ? 'Drinks' : 'Items'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isBarEnabled
                      ? 'Manage food & beverage catalogs, recipe specs, categories, and real-time 86ed status.'
                      : 'Manage dish categories, dietary tags, digital pricing, and live 86ed availability.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-end lg:self-auto">
                {/* Sub-Tab Switcher: Food Menu vs Bar Menu vs Hookah */}
                {(isBarEnabled || isHookahEnabled) && (
                  <div className="flex items-center gap-1 p-1 bg-white/[0.04] backdrop-blur-md rounded-xl border border-white/10 shadow-sm">
                    <button
                      onClick={() => {
                        setMenuCatalogMode('FOOD');
                        setSelectedMenuCategory('ALL');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        activeCatalogMode === 'FOOD'
                          ? 'bg-white/15 text-white border border-white/20 shadow-xs'
                          : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
                      }`}
                    >
                      <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Food</span>
                    </button>

                    {isBarEnabled && (
                      <button
                        onClick={() => {
                          setMenuCatalogMode('BAR');
                          setSelectedMenuCategory('ALL');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                          activeCatalogMode === 'BAR'
                            ? 'bg-white/15 text-white border border-white/20 shadow-xs'
                            : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
                        }`}
                      >
                        <Wine className="w-3.5 h-3.5 text-purple-400" />
                        <span>Bar</span>
                      </button>
                    )}

                    {isHookahEnabled && (
                      <button
                        onClick={() => {
                          setMenuCatalogMode('HOOKAH');
                          setSelectedMenuCategory('ALL');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                          activeCatalogMode === 'HOOKAH'
                            ? 'bg-white/15 text-white border border-white/20 shadow-xs'
                            : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5 text-amber-400" />
                        <span>Hookah</span>
                      </button>
                    )}
                  </div>
                )}

                <button
                  onClick={() => {
                    setCategoryModalMode(activeCatalogMode);
                    setIsManageCategoriesModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-white/10 hover:border-white/20 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  <span>Categories</span>
                </button>

                <button
                  onClick={() => setIsMenuPhotoScanOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Scan Menu Photo</span>
                </button>

                {isBarEnabled && activeCatalogMode === 'BAR' && (
                  <button
                    onClick={handleBulkImportBarDrinks}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-white/10 hover:border-white/20 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Import Drinks</span>
                  </button>
                )}

                {isHookahEnabled && activeCatalogMode === 'HOOKAH' && (
                  <button
                    onClick={() => {
                      setHookahConfigDraft(resolveHookahCustomization(currentRestaurant));
                      setIsHookahConfigModalOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 hover:text-amber-200 border border-amber-500/25 hover:border-amber-500/40 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span>Customize Bases & Extras</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    const firstCat = activeCatalogMode === 'HOOKAH'
                      ? 'Hookah & Shisha'
                      : (isBarEnabled && activeCatalogMode === 'BAR')
                      ? (barCategories[0]?.name || 'Cocktails')
                      : (foodCategories[0]?.id || foodCategories[0]?.name || 'cat-starters');
                    setNewItem({ name: '', description: '', price: '', categoryId: firstCat, isVegetarian: true, image: '' });
                    setIsAddItemModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{activeCatalogMode === 'HOOKAH' ? 'Add Hookah' : (isBarEnabled && activeCatalogMode === 'BAR') ? 'Add Drink' : 'Add Item'}</span>
                </button>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white/[0.04] backdrop-blur-2xl p-3 sm:p-3.5 rounded-2xl border border-white/10 shadow-xl">
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <div className="w-full sm:w-64">
                  <SearchInput
                    value={menuSearchQuery}
                    onChange={setMenuSearchQuery}
                    placeholder={
                      menuCatalogMode === 'HOOKAH'
                        ? "Search hookah, blend, flavor, accessory..."
                        : menuCatalogMode === 'BAR'
                        ? "Search cocktails, wine, brand..."
                        : "Search dish, description, price..."
                    }
                  />
                </div>

                {menuCatalogMode === 'FOOD' && (
                  <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/10 shrink-0">
                    <button
                      onClick={() => setDietaryFilter('ALL')}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        dietaryFilter === 'ALL' ? 'bg-white/10 text-white border border-white/20' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      All
                    </button>
                    <button
                      onClick={() => setDietaryFilter('VEG')}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        dietaryFilter === 'VEG' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'text-slate-400 hover:text-emerald-400'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span>Veg</span>
                    </button>
                    <button
                      onClick={() => setDietaryFilter('NON_VEG')}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                        dietaryFilter === 'NON_VEG' ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30' : 'text-slate-400 hover:text-rose-400'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-rose-400" />
                      <span>Non-Veg</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
                <button
                  onClick={() => setSelectedMenuCategory('ALL')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                    selectedMenuCategory === 'ALL'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold'
                      : 'bg-white/[0.03] backdrop-blur-md border border-white/10 text-slate-300 hover:text-white hover:bg-white/[0.07] hover:border-white/20'
                  }`}
                >
                  All {menuCatalogMode === 'HOOKAH' ? 'Hookah Flavors' : menuCatalogMode === 'BAR' ? 'Drinks' : 'Items'} ({filteredMenuItems.length})
                </button>
                {(menuCatalogMode === 'HOOKAH'
                  ? ['Hookah & Shisha', 'Classic Flavors', 'Exotic Blends', 'Herbal & Tobacco-Free', 'Ice Base & Addons', 'Accessories']
                  : menuCatalogMode === 'BAR'
                  ? (barCategories.length > 0
                      ? barCategories.map((c) => c.name)
                      : ['Beer', 'Wine', 'Whiskey', 'Vodka', 'Rum', 'Gin', 'Cocktails', 'Mocktails', 'Champagne', 'Tequila', 'Shots', 'Signature Drinks'])
                  : (foodCategories.length > 0
                      ? foodCategories.map((c) => c.name)
                      : ['Starters & Appetizers', 'Main Course', 'Gourmet Burgers', 'Wood-Fired Pizza', 'Fresh Salads & Bowls', 'Pasta & Risotto', 'Desserts & Sweets', 'Beverages & Shakes'])
                ).map((catName) => {
                  const foodCatObj = foodCategories.find((c) => c.name === catName);
                  const count = menuItems.filter(
                    (i) => i.categoryId === catName || (foodCatObj && i.categoryId === foodCatObj.id) || i.barCategory === catName
                  ).length;
                  return (
                    <button
                      key={catName}
                      onClick={() => setSelectedMenuCategory(catName)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                        selectedMenuCategory === catName
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold'
                          : 'bg-white/[0.03] backdrop-blur-md border border-white/10 text-slate-300 hover:text-white hover:bg-white/[0.07] hover:border-white/20'
                      }`}
                    >
                      {catName} {count > 0 ? `(${count})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Menu Items Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMenuItems.map((item) => {
                const categoryObj = foodCategories.find((c) => c.id === item.categoryId || c.name === item.categoryId);
                const isVeg = item.isVegetarian !== false && item.dietaryType !== 'NON_VEG';
                return (
                  <div
                    key={item.id}
                    className="bg-[#0c1017]/80 backdrop-blur-2xl border border-white/10 hover:border-emerald-500/30 hover:shadow-[0_12px_36px_rgba(0,0,0,0.6)] p-4 rounded-2xl space-y-3.5 flex flex-col justify-between transition-all duration-300 group shadow-xl"
                  >
                    <div>
                      <div className="relative mb-3 rounded-xl overflow-hidden group/img border border-white/10">
                        <img src={item.image} alt={item.name} className="w-full h-44 object-cover group-hover/img:scale-105 transition-transform duration-500" />
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-lg text-[10px] font-bold text-slate-200 border border-white/15">
                          {item.barCategory || categoryObj?.name || 'General'}
                        </span>
                        <span className={`absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg text-[10px] font-bold backdrop-blur-md border ${
                          item.isAvailable
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                        }`}>
                          {item.isAvailable ? 'In Stock' : '86ed'}
                        </span>
                        {item.alcoholPercentage && (
                          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 bg-purple-950/80 backdrop-blur-md text-purple-300 text-[10px] font-mono font-bold rounded-md border border-purple-500/30">
                            {item.alcoholPercentage}% ABV
                          </span>
                        )}
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            {!item.isAlcoholic && item.targetDestination !== 'BAR' && (
                              <span
                                className={`inline-flex items-center justify-center border p-0.5 rounded-[4px] shrink-0 ${
                                  isVeg ? 'border-emerald-500 bg-emerald-950/60' : 'border-rose-500 bg-rose-950/60'
                                }`}
                                title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                              >
                                <span className={`w-2 h-2 rounded-full ${isVeg ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                              </span>
                            )}
                            <h4 className="font-bold text-white text-sm group-hover:text-emerald-300 transition-colors">{item.name}</h4>
                          </div>
                          {item.brand && <p className="text-[10px] text-amber-400 font-mono mt-0.5">{item.brand}</p>}
                        </div>
                        {currentRestaurant?.businessType !== 'WEDDING_EVENT' && (
                          <span className="font-mono font-bold text-white text-base tracking-tight shrink-0">{formatCurrency(item.price, theme.currency || 'INR (₹)')}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description}</p>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleToggleItemAvailability(item)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                          item.isAvailable
                            ? 'bg-white/[0.04] hover:bg-rose-500/15 text-slate-300 hover:text-rose-300 border-white/10 hover:border-rose-500/30'
                            : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                        }`}
                      >
                        {item.isAvailable ? 'Mark 86ed' : 'Enable Item'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDuplicateItem(item.id)}
                          className="p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-slate-400 hover:text-amber-300 transition-all cursor-pointer"
                          title="Duplicate Drink / Dish"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleOpenEditModal(item)}
                          className="p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-slate-400 hover:text-sky-300 transition-all cursor-pointer"
                          title="Edit Menu Item"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => setDeletingItem(item)}
                          className="p-2 rounded-xl bg-white/[0.03] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/30 text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
                          title="Delete Menu Item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredMenuItems.length === 0 && (
                <div className="col-span-full py-16 text-center bg-[#0c1017]/60 backdrop-blur-xl rounded-2xl border border-dashed border-white/10 flex flex-col items-center justify-center">
                  <div className="w-14 h-14 rounded-full border border-white/15 bg-white/[0.03] flex items-center justify-center text-slate-400 mb-3.5 shadow-inner">
                    <UtensilsCrossed className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-white">No {menuCatalogMode === 'BAR' ? 'bar drinks' : 'food items'} found</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm">Try adjusting your search keywords or category filters above.</p>
                  <Button
                    variant="brand"
                    size="sm"
                    className="mt-4"
                    onClick={() => setIsAddItemModalOpen(true)}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Add New {menuCatalogMode === 'BAR' ? 'Drink' : 'Item'}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 6: Staff & Shifts Management */}
        {activeTab === 'staff' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-400" /> Employee Roster & Shift Attendance
                </h3>
                <p className="text-xs text-slate-400">Manage shift schedules, floor stations, hourly rates, and live clock-in status.</p>
              </div>
              <Button
                variant="brand"
                size="sm"
                onClick={() => setIsAddStaffModalOpen(true)}
                icon={<UserPlus className="w-3.5 h-3.5" />}
              >
                Add Staff Member
              </Button>
            </div>

            {/* Staff Stats KPI Row */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <Card className="bg-[#12151b] border-[#1e232e] p-4 space-y-1">
                <span className="text-[11px] text-slate-400 font-semibold uppercase">Total Staff</span>
                <p className="text-2xl font-bold font-mono text-white">{employees.length}</p>
                <span className="text-[10px] text-slate-500">Active roster count</span>
              </Card>

              <Card className="bg-[#12151b] border-[#1e232e] p-4 space-y-1">
                <span className="text-[11px] text-emerald-400 font-semibold uppercase flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Active In App Now
                </span>
                <p className="text-2xl font-bold font-mono text-emerald-400">
                  {employees.filter((e) => e.status === 'ON_CLOCK').length}
                </p>
                <span className="text-[10px] text-emerald-400/80">Logged in & operating terminals</span>
              </Card>

              <Card className="bg-[#12151b] border-[#1e232e] p-4 space-y-1">
                <span className="text-[11px] text-amber-400 font-semibold uppercase">On Break</span>
                <p className="text-2xl font-bold font-mono text-amber-400">
                  {employees.filter((e) => e.status === 'ON_BREAK').length}
                </p>
                <span className="text-[10px] text-slate-500">Scheduled break time</span>
              </Card>

              <Card className="bg-[#12151b] border-[#1e232e] p-4 space-y-1">
                <span className="text-[11px] text-slate-400 font-semibold uppercase">Offline (Off Clock)</span>
                <p className="text-2xl font-bold font-mono text-slate-400">
                  {employees.filter((e) => e.status === 'OFF_CLOCK').length}
                </p>
                <span className="text-[10px] text-slate-500">Not logged in / off-duty</span>
              </Card>
            </div>

            {/* Staff Data Table */}
            <div className="bg-[#12151b] border border-[#1e232e] rounded-xl overflow-hidden shadow-sm">
              <DataTable<Employee>
                data={employees}
                keyExtractor={(e) => e.id}
                columns={[
                  {
                    key: 'name',
                    header: 'Staff Profile & Credentials',
                    render: (e) => (
                      <div className="flex items-center gap-3 py-1">
                        <Avatar name={e.name} size="sm" status={e.status === 'ON_CLOCK' ? 'online' : 'offline'} />
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-white text-xs">{e.name}</p>
                            <Badge variant={e.role === 'MANAGER' ? 'brand' : e.role === 'CHEF' ? 'warning' : 'info'}>
                              {e.role}
                            </Badge>
                            {e.status === 'ON_CLOCK' && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 animate-pulse">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono flex-wrap">
                            <span>Username: <strong className="text-amber-300 font-bold">@{e.username || (e.email ? e.email.split('@')[0] : 'staff')}</strong></span>
                            <span>• Terminal: <strong className="text-emerald-300 font-bold">{e.terminal || e.terminalId || `${e.role}-01`}</strong></span>
                            <span>• Tel: <strong className="text-slate-300">{e.phone || 'N/A'}</strong></span>
                          </div>
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: 'shift',
                    header: 'Shift & Station',
                    render: (e) => (
                      <div className="space-y-1 py-1">
                        <span className="px-2 py-0.5 rounded-md bg-[#0e1117] border border-[#1e232e] text-amber-400 font-medium text-[11px] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-400 shrink-0" />
                          {e.shift || 'Evening (4PM - 12AM)'}
                        </span>
                        <p className="text-[11px] font-semibold text-slate-300">
                          {e.assignedSection || 'Main Dining Floor'}
                        </p>
                      </div>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'App & Portal Status',
                    render: (e) => (
                      <div className="flex items-center gap-1.5 py-1">
                        <button
                          onClick={() => handleToggleStaffStatus(e.id, e.status)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                            e.status === 'ON_CLOCK'
                              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-sm shadow-emerald-500/20'
                              : e.status === 'ON_BREAK'
                              ? 'bg-amber-500/10 border-amber-500/40 text-amber-400'
                              : 'bg-[#181d27] border-[#2d3545] text-slate-400'
                          }`}
                          title="Click to toggle live status"
                        >
                          {e.status === 'ON_CLOCK' ? (
                            <>
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              <span>ON CLOCK</span>
                            </>
                          ) : e.status === 'ON_BREAK' ? (
                            <span>☕ BREAK</span>
                          ) : (
                            <span>○ OFF CLOCK</span>
                          )}
                        </button>

                        <button
                          onClick={() => handleToggleAccountDisabled(e.id, e.name)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all flex items-center gap-1 cursor-pointer ${
                            e.isAccountDisabled
                              ? 'bg-rose-500/10 border-rose-500/40 text-rose-400 hover:bg-rose-500/20'
                              : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/20'
                          }`}
                          title={e.isAccountDisabled ? 'Enable Portal Account' : 'Disable Portal Account'}
                        >
                          {e.isAccountDisabled ? (
                            <>
                              <ShieldX className="w-3 h-3 text-rose-400" />
                              <span>DISABLED</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3 h-3 text-emerald-400" />
                              <span>ACTIVE</span>
                            </>
                          )}
                        </button>
                      </div>
                    ),
                  },
                  {
                    key: 'actions',
                    header: 'Staff Actions',
                    render: (e) => (
                      <div className="flex items-center gap-1.5 py-1">
                        <button
                          onClick={() => {
                            setEditingStaff({ ...e });
                            setIsEditStaffModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#181d27] hover:bg-[#222838] text-slate-200 hover:text-white border border-[#2d3545] text-[11px] font-semibold transition-all duration-150 shadow-xs cursor-pointer group"
                          title="Edit Staff Member Details"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors" />
                          <span>Edit</span>
                        </button>

                        <button
                          onClick={() => handleOpenResetPasswordModal(e)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 hover:text-amber-200 border border-amber-500/25 text-[11px] font-semibold transition-all duration-150 shadow-xs cursor-pointer group"
                          title="Reset Staff Password"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-amber-400 group-hover:rotate-12 transition-transform" />
                          <span>Reset</span>
                        </button>

                        <button
                          onClick={() => handleDeleteStaff(e.id, e.name)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 hover:text-rose-200 border border-rose-500/30 text-[11px] font-semibold transition-all duration-150 shadow-xs cursor-pointer group"
                          title="Delete Staff Member"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-400 group-hover:scale-110 transition-transform" />
                          <span>Delete</span>
                        </button>
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          </div>
        )}

        {/* Tab 7: Raw Material & Inventory Management */}
        {activeTab === 'inventory' && (
          isModuleEnabled(currentRestaurant, 'inventory') ? (
            <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Package className="w-5 h-5 text-emerald-400" /> Raw Materials & Inventory Control
                </h3>
                <p className="text-xs text-slate-400">Track kitchen and bar raw ingredients, stock levels, unit costs, low stock alerts, and verified vendors.</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddSupplierModalOpen(true)}
                  className="border-[#1e232e] bg-[#12151b] text-slate-200 hover:bg-[#181d27]"
                  icon={<Users className="w-3.5 h-3.5 text-amber-400" />}
                >
                  + Add Supplier
                </Button>
                <Button
                  variant="brand"
                  size="sm"
                  onClick={() => setIsAddInventoryModalOpen(true)}
                  icon={<Plus className="w-3.5 h-3.5" />}
                >
                  Add Raw Material
                </Button>
              </div>
            </div>

            {/* Inventory KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-3.5">
              <Card className="liquid-glass-card border border-white/[0.08] p-4 rounded-2xl space-y-1 shadow-sm">
                <span className="text-[10px] font-mono text-slate-400 uppercase font-semibold block">Total Tracked Items</span>
                <p className="text-xl lg:text-2xl font-bold font-mono text-white tracking-tight">{inventory.length}</p>
                <span className="text-[10px] font-mono text-slate-500 block">
                  {inventory.filter((i) => i.station !== 'BAR').length} Kitchen • {inventory.filter((i) => i.station === 'BAR').length} Bar
                </span>
              </Card>

              <Card className="liquid-glass-card border border-rose-500/20 p-4 rounded-2xl space-y-1 shadow-sm">
                <span className="text-[10px] font-mono text-rose-400 uppercase font-semibold block flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Low Stock Alerts
                </span>
                <p className="text-xl lg:text-2xl font-bold font-mono text-rose-400 tracking-tight">
                  {inventory.filter((i) => i.quantity <= i.minThreshold).length}
                </p>
                <span className="text-[10px] font-mono text-slate-500 block">At or below reorder threshold</span>
              </Card>

              <Card className="liquid-glass-card border border-emerald-500/20 p-4 rounded-2xl space-y-1 shadow-sm">
                <span className="text-[10px] font-mono text-emerald-400 uppercase font-semibold block">Total Inventory Value</span>
                <p className="text-xl lg:text-2xl font-bold font-mono text-emerald-400 tracking-tight">
                  {formatCurrency(inventory.reduce((acc, item) => acc + item.quantity * item.costPerUnit, 0), theme.currency || 'INR (₹)')}
                </p>
                <span className="text-[10px] font-mono text-slate-500 block">Valued at current cost</span>
              </Card>

              <Card
                onClick={() => setInventorySubTab('SUPPLIERS')}
                className="liquid-glass-card border border-sky-500/20 hover:border-sky-400/50 cursor-pointer transition-all p-4 rounded-2xl space-y-1 group shadow-sm"
              >
                <span className="text-[10px] font-mono text-sky-400 uppercase font-semibold block flex items-center justify-between">
                  <span>Active Suppliers</span>
                  <span className="text-[10px] font-mono text-sky-300 group-hover:underline">Manage →</span>
                </span>
                <p className="text-xl lg:text-2xl font-bold font-mono text-sky-300 tracking-tight">{suppliers.length}</p>
                <span className="text-[10px] font-mono text-slate-500 block">Verified vendor directory</span>
              </Card>
            </div>

            {/* Sub-Tabs: All Items, Kitchen Inventory, Bar Inventory, Suppliers Directory */}
            <div className="flex items-center gap-2 border-b border-[#1e232e] pb-3 overflow-x-auto">
              <button
                onClick={() => setInventorySubTab('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  inventorySubTab === 'ALL'
                    ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-[#181d27]/50'
                }`}
              >
                <Package className="w-3.5 h-3.5 text-emerald-400" />
                <span>All Stock ({inventory.length})</span>
              </button>

              <button
                onClick={() => setInventorySubTab('KITCHEN')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  inventorySubTab === 'KITCHEN'
                    ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-[#181d27]/50'
                }`}
              >
                <Utensils className="w-3.5 h-3.5 text-amber-400" />
                <span>Kitchen Inventory ({inventory.filter((i) => i.station !== 'BAR').length})</span>
              </button>

              <button
                onClick={() => setInventorySubTab('BAR')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  inventorySubTab === 'BAR'
                    ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-[#181d27]/50'
                }`}
              >
                <Wine className="w-3.5 h-3.5 text-purple-400" />
                <span>Bar Inventory ({inventory.filter((i) => i.station === 'BAR').length})</span>
              </button>

              <button
                onClick={() => setInventorySubTab('SUPPLIERS')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  inventorySubTab === 'SUPPLIERS'
                    ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-[#181d27]/50'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span>Suppliers Directory ({suppliers.length})</span>
              </button>
            </div>

            {/* TAB CONTENT: SUPPLIERS DIRECTORY */}
            {inventorySubTab === 'SUPPLIERS' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-white text-sm">Active Vendors & Suppliers ({suppliers.length})</h4>
                  <Button
                    size="sm"
                    variant="brand"
                    onClick={() => setIsAddSupplierModalOpen(true)}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Add New Supplier
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {suppliers.map((sup) => (
                    <Card key={sup.id} className="p-4 bg-[#12151b] border-[#1e232e] rounded-xl space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <Badge variant="outline">{sup.supplyCategory || 'General'}</Badge>
                          <h5 className="font-bold text-white text-sm mt-1">{sup.name}</h5>
                          {sup.contactPerson && <p className="text-xs text-slate-400">Rep: {sup.contactPerson}</p>}
                        </div>
                        <button
                          onClick={() => handleDeleteSupplier(sup.id, sup.name)}
                          className="p-1 text-slate-500 hover:text-rose-400 rounded transition-colors"
                          title="Delete Supplier"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-1 text-xs text-slate-300 border-t border-[#1e232e] pt-2 font-mono">
                        {sup.phone && <div>📞 {sup.phone}</div>}
                        {sup.email && <div className="truncate">✉️ {sup.email}</div>}
                        {sup.address && <div className="text-[11px] text-slate-400 truncate">📍 {sup.address}</div>}
                      </div>

                      {sup.notes && (
                        <p className="text-[11px] text-slate-400 italic bg-[#0e1117] p-2 rounded-xl border border-[#1e232e]">
                          "{sup.notes}"
                        </p>
                      )}
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              /* TAB CONTENT: RAW MATERIAL INVENTORY TABLE */
              <div className="bg-[#12151b] border border-[#1e232e] rounded-xl overflow-hidden shadow-sm">
                <DataTable<InventoryItem>
                  data={inventory.filter((i) => {
                    if (inventorySubTab === 'KITCHEN') return i.station !== 'BAR';
                    if (inventorySubTab === 'BAR') return i.station === 'BAR';
                    return true;
                  })}
                  keyExtractor={(i) => i.id}
                  columns={[
                    {
                      key: 'name',
                      header: 'Raw Material / Item',
                      render: (i) => (
                        <div>
                          <p className="font-bold text-white text-xs">{i.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{i.storageLocation || 'Main Pantry'}</p>
                        </div>
                      ),
                    },
                    {
                      key: 'station',
                      header: 'Division',
                      render: (i) => (
                        <Badge variant={i.station === 'BAR' ? 'warning' : 'info'}>
                          {i.station === 'BAR' ? 'BAR' : 'KITCHEN'}
                        </Badge>
                      ),
                    },
                    {
                      key: 'category',
                      header: 'Category',
                      render: (i) => <Badge variant="outline">{i.category}</Badge>,
                    },
                    {
                      key: 'quantity',
                      header: 'Stock Quantity',
                      render: (i) => (
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono font-bold text-sm ${
                              i.quantity <= i.minThreshold ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {i.quantity} {i.unit}
                          </span>
                          <div className="flex items-center gap-1 ml-2">
                            <button
                              onClick={() => handleAdjustInventory(i.id, -1)}
                              className="w-6 h-6 rounded-md bg-[#181d27] border border-[#2d3545] hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 flex items-center justify-center transition-colors"
                              title="Decrease 1 unit"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleAdjustInventory(i.id, 1)}
                              className="w-6 h-6 rounded-md bg-[#181d27] border border-[#2d3545] hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-400 flex items-center justify-center transition-colors"
                              title="Increase 1 unit"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ),
                    },
                    {
                      key: 'minThreshold',
                      header: 'Min Alert',
                      render: (i) => (
                        <span className="text-xs font-mono text-slate-400">
                          {i.minThreshold} {i.unit}
                        </span>
                      ),
                    },
                    {
                      key: 'costPerUnit',
                      header: 'Unit Cost & Value',
                      render: (i) => (
                        <div>
                          <p className="font-mono text-xs text-white">{formatCurrency(i.costPerUnit, theme.currency || 'INR (₹)')} / {i.unit}</p>
                          <p className="font-mono text-[10px] text-emerald-400 font-bold">
                            Total: {formatCurrency(i.quantity * i.costPerUnit, theme.currency || 'INR (₹)')}
                          </p>
                        </div>
                      ),
                    },
                    {
                      key: 'supplierName',
                      header: 'Supplier Contact',
                      render: (i) => (
                        <div>
                          <p className="text-xs font-bold text-slate-200">{i.supplierName || 'Primary Vendor'}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{i.supplierContact || 'N/A'}</p>
                        </div>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (i) => (
                        <Badge
                          variant={
                            i.quantity === 0 ? 'danger' : i.quantity <= i.minThreshold ? 'warning' : 'success'
                          }
                        >
                          {i.quantity === 0 ? 'OUT OF STOCK' : i.quantity <= i.minThreshold ? 'LOW STOCK' : 'IN STOCK'}
                        </Badge>
                      ),
                    },
                    {
                      key: 'actions',
                      header: 'Actions',
                      render: (i) => (
                        <button
                          onClick={() => handleDeleteInventory(i.id, i.name)}
                          className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                          title="Remove Inventory Item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ),
                    },
                  ]}
                />
              </div>
            )}
          </div>
        ) : (
          <Card className="bg-[#12151b] border-[#1e232e] p-8 max-w-lg mx-auto text-center space-y-4 rounded-2xl shadow-xl mt-8">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
              <Package className="w-8 h-8" />
            </div>
            <Badge variant="warning" className="text-[10px] uppercase font-mono">Module Disabled</Badge>
            <h3 className="text-xl font-bold text-white">Inventory Terminal is currently disabled for this restaurant.</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Raw Material & Inventory Management has been deactivated in Workspace Settings.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Button variant="brand" onClick={() => setActiveTab('workspace_settings')} className="text-xs">
                Open Terminals & Setup
              </Button>
              <Button variant="outline" onClick={() => setActiveTab('dashboard')} className="text-xs">
                Return to Dashboard
              </Button>
            </div>
          </Card>
        ))}

        {/* Tab: Billing & Digital Receipt OS */}
        {activeTab === 'billing' && (
          isModuleEnabled(currentRestaurant, 'billing') ? (
            <div className="space-y-6">
            {/* Header Title Banner */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1e232e] pb-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-sm">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
                      <span>Restaurant Billing & Invoicing OS</span>
                      <Badge variant="brand" className="text-[10px] font-mono uppercase tracking-wider py-0.5">
                        Live POS
                      </Badge>
                    </h3>
                    <p className="text-xs text-slate-400">
                      Real-time table settlement, server-calculated GST invoices, verified UPI checkout & tax configuration.
                    </p>
                  </div>
                </div>
              </div>

              {/* Segmented Subtab Pills */}
              <div className="flex flex-wrap items-center gap-1.5 bg-[#0e1117] p-1.5 rounded-xl border border-[#1e232e]">
                <button
                  type="button"
                  onClick={() => setBillingSubTab('terminal')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    billingSubTab === 'terminal'
                      ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#181d27]/60'
                  }`}
                >
                  <Utensils className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Live Tables & POS</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingSubTab('invoices')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    billingSubTab === 'invoices'
                      ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#181d27]/60'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Invoices & History</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${billingSubTab === 'invoices' ? 'bg-[#222838] text-white' : 'bg-[#181d27] text-slate-400'}`}>
                    {bills.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingSubTab('delivery')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    billingSubTab === 'delivery'
                      ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#181d27]/60'
                  }`}
                >
                  <Truck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Delivery Bills</span>
                  <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${billingSubTab === 'delivery' ? 'bg-[#222838] text-white' : 'bg-[#181d27] text-slate-400'}`}>
                    {orders.filter((o) => o.orderType === 'DELIVERY' || o.tableNumber === 'DELIVERY').length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingSubTab('taxes')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    billingSubTab === 'taxes'
                      ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#181d27]/60'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  <span>GST & Tax Rules</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingSubTab('settings')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    billingSubTab === 'settings'
                      ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#181d27]/60'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                  <span>UPI & Bill Setup</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingSubTab('printers')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    billingSubTab === 'printers'
                      ? 'bg-[#181d27] text-white border border-[#2d3545] shadow-xs'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#181d27]/60'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Thermal Printers</span>
                </button>
              </div>
            </div>

            {/* SUBTAB 5: THERMAL PRINTER HARDWARE */}
            {billingSubTab === 'printers' && (
              <ThermalPrinterSettings
                restaurantId={currentRestaurant?.id || api.getCurrentRestaurantId() || ''}
                addToast={addToast}
              />
            )}

            {/* SUBTAB 4: OWNER BILLING & UPI SETTINGS */}
            {billingSubTab === 'settings' && (
              <OwnerBillingSettings
                restaurantId={currentRestaurant?.id || api.getCurrentRestaurantId() || ''}
                currentRestaurant={currentRestaurant}
                addToast={addToast}
                onConfigSaved={loadData}
              />
            )}

            {/* SUBTAB 3: TAXES MANAGEMENT */}
            {billingSubTab === 'taxes' && (
              <TaxManagement
                restaurantId={currentRestaurant?.id || api.getCurrentRestaurantId() || ''}
                currencySymbol={theme.currency || '₹'}
                categories={foodCategories}
                menuItems={menuItems}
                addToast={addToast}
              />
            )}

            {/* SUBTAB 1 & 2: COMMERCIAL BILLING TERMINAL & INVOICES */}
            {(billingSubTab === 'terminal' || billingSubTab === 'invoices') && (
              <>
                {/* SUBTAB 1: LIVE OPEN TABLE BILLS */}
                {billingSubTab === 'terminal' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                        <span>Active Tables & Running Orders</span>
                        <Badge variant="brand">{tables.filter(t => t.status === 'OCCUPIED' || t.status === 'BILL_REQUESTED').length} Active</Badge>
                      </h4>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => loadData()}
                        className="text-xs border-[#1e232e] bg-[#12151b] text-slate-300 hover:text-white"
                      >
                        Refresh Live Tables
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {tables
                        .filter((t) => t.status === 'OCCUPIED' || t.status === 'BILL_REQUESTED' || t.isOccupied)
                        .map((tbl) => {
                          const activeSession = activeSessions.find(
                            (s) => s.status === 'ACTIVE' && (s.tableId === tbl.id || matchTableNumber(s.tableNumber, tbl.tableNumber))
                          );
                          const activeSessionId = activeSession?.id || tbl.activeSessionId || (tbl as any).active_session_id;
                          const activeSess = activeSession || (activeSessionId ? {
                            id: activeSessionId,
                            tableId: tbl.id,
                            tableNumber: tbl.tableNumber,
                            status: 'ACTIVE' as const,
                            sessionStartedAt: new Date().toISOString(),
                            restaurantId: currentRestaurant?.id || ''
                          } : undefined);
                          const activeSessionStartTime = activeSess?.sessionStartedAt ? new Date(activeSess.sessionStartedAt).getTime() : 0;
                          const tableOrders = activeSessionId
                            ? orders.filter((o) => {
                                if (o.status === 'CANCELLED') return false;
                                if (o.tableSessionId === activeSessionId) return true;
                                if (!o.tableSessionId && matchTableNumber(o.tableNumber, tbl.tableNumber) && o.paymentStatus !== 'PAID') {
                                  const orderTime = o.createdAt ? new Date(o.createdAt).getTime() : 0;
                                  return orderTime >= (activeSessionStartTime - 10000);
                                }
                                return false;
                              })
                            : orders.filter((o) => (o.tableId === tbl.id || matchTableNumber(o.tableNumber, tbl.tableNumber)) && o.status !== 'CANCELLED' && o.paymentStatus !== 'PAID');
                          const activeBill = activeSessionId
                            ? bills.find((b) => b.tableSessionId === activeSessionId && b.status !== 'CLOSED' && b.status !== 'CANCELLED')
                            : undefined;
                          const authCalc = calculateAuthoritativeSessionBill(tableOrders, currentRestaurant, activeBill);
                          const fallbackGrandTotal = tbl.sessionTotal !== undefined ? tbl.sessionTotal : ((tbl as any).session_total || 0);
                          const runningTotal = authCalc.grandTotal > 0 ? authCalc.grandTotal : fallbackGrandTotal;
                          const orderCount = authCalc.orderCount > 0 ? authCalc.orderCount : (tbl.orderCount || (tbl as any).order_count || (runningTotal > 0 ? 1 : 0));
                          const totalItems = authCalc.totalItems > 0 ? authCalc.totalItems : ((tbl as any).itemCount || (tbl as any).item_count || (runningTotal > 0 ? 1 : 0));
                          const effectivePaymentStatus = (runningTotal > 0 && tableOrders.length > 0 && !authCalc.hasUnpaidOrders && authCalc.balanceDue <= 0)
                            ? 'PAID'
                            : (authCalc.amountPaid > 0 && authCalc.balanceDue > 0)
                            ? 'PARTIALLY_PAID'
                            : 'UNPAID';
                          const invoiceNumber = activeBill?.invoiceNumber || (effectivePaymentStatus === 'PAID' ? authCalc.invoiceNumber : undefined);

                          const effectiveBill: Bill = activeBill ? {
                            ...activeBill,
                            items: authCalc.items.length > 0 ? authCalc.items : activeBill.items,
                            orders: tableOrders,
                            subtotal: authCalc.subtotal > 0 ? authCalc.subtotal : activeBill.subtotal,
                            taxAmount: authCalc.taxAmount,
                            taxBreakdown: authCalc.taxBreakdown as any,
                            taxRate: authCalc.taxRate,
                            serviceChargeAmount: authCalc.serviceChargeAmount,
                            roundOffAmount: authCalc.roundOffAmount,
                            grandTotal: runningTotal,
                            amountPaid: authCalc.amountPaid,
                            balanceDue: authCalc.balanceDue,
                            paymentStatus: effectivePaymentStatus,
                          } : {
                            id: `bill-${tbl.tableNumber.toLowerCase().replace(/\s+/g, '-')}-${activeSessionId || Date.now()}`,
                            restaurantId: currentRestaurant?.id || api.getCurrentRestaurantId() || '',
                            tableNumber: tbl.tableNumber,
                            tableId: tbl.id,
                            tableSessionId: activeSessionId,
                            orders: tableOrders,
                            items: authCalc.items,
                            subtotal: authCalc.subtotal,
                            taxAmount: authCalc.taxAmount,
                            taxBreakdown: authCalc.taxBreakdown as any,
                            taxRate: authCalc.taxRate,
                            serviceChargeAmount: authCalc.serviceChargeAmount,
                            serviceChargePercentage: authCalc.serviceChargePercentage,
                            roundOffAmount: authCalc.roundOffAmount,
                            grandTotal: authCalc.grandTotal,
                            amountPaid: authCalc.amountPaid,
                            balanceDue: authCalc.balanceDue,
                            status: 'OPEN',
                            paymentStatus: effectivePaymentStatus,
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          };

                          return (
                            <Card
                              key={tbl.id}
                              className={`p-5 rounded-2xl border transition-all space-y-4 liquid-glass-card shadow-sm ${
                                tbl.status === 'BILL_REQUESTED' || activeBill?.status === 'BILL_REQUESTED'
                                  ? 'bg-amber-950/20 border-amber-500/50 shadow-md shadow-amber-950/20'
                                  : effectivePaymentStatus === 'PAID'
                                  ? 'bg-emerald-950/20 border-emerald-500/50 shadow-md shadow-emerald-950/20'
                                  : 'bg-[#12151b] border-white/[0.08] hover:border-white/20'
                              }`}
                            >
                              <div className="flex items-start justify-between">
                                <div>
                                  <h4 className="text-base font-bold text-white flex items-center gap-2">
                                    <span>{tbl.tableNumber}</span>
                                    <Badge
                                      variant={
                                        tbl.status === 'BILL_REQUESTED'
                                          ? 'warning'
                                          : effectivePaymentStatus === 'PAID'
                                          ? 'success'
                                          : effectivePaymentStatus === 'PARTIALLY_PAID'
                                          ? 'info'
                                          : 'default'
                                      }
                                    >
                                      {tbl.status === 'BILL_REQUESTED'
                                        ? 'BILL REQUESTED 🧾'
                                        : effectivePaymentStatus === 'PAID'
                                        ? 'PAID ✅'
                                        : effectivePaymentStatus === 'PARTIALLY_PAID'
                                        ? 'PARTIALLY PAID 💳'
                                        : 'ACTIVE'}
                                    </Badge>
                                  </h4>
                                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                                    {tbl.section} • Capacity {tbl.capacity}
                                  </p>
                                </div>

                                <div className="text-right font-mono">
                                  <span className="text-[10px] text-slate-400 uppercase">Running Total</span>
                                  <p className="text-xl font-bold text-emerald-400">
                                    {formatCurrency(runningTotal, theme.currency || 'INR (₹)')}
                                  </p>
                                </div>
                              </div>

                              <div className="bg-[#0e1117] p-3 rounded-lg border border-[#1e232e] text-xs font-mono flex items-center justify-between text-slate-300">
                                <span>{orderCount} Orders ({totalItems} Items)</span>
                                {invoiceNumber && (
                                  <span className="text-emerald-400 font-bold">{invoiceNumber}</span>
                                )}
                              </div>

                              {/* ACTIONS */}
                              <div className="grid grid-cols-2 gap-2 pt-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    try {
                                      const liveBill = await api.getRunningTableBill(currentRestaurant?.id || api.getCurrentRestaurantId() || '', tbl.tableNumber, activeSessionId);
                                      setSelectedBillDetails(liveBill || effectiveBill);
                                    } catch (err) {
                                      setSelectedBillDetails(effectiveBill);
                                    }
                                  }}
                                  className="border-[#1e232e] bg-[#12151b] text-xs font-semibold text-slate-200 hover:text-white"
                                >
                                  View Bill 📄
                                </Button>

                                {effectivePaymentStatus !== 'PAID' ? (
                                  <Button
                                    size="sm"
                                    variant="brand"
                                    onClick={() => {
                                      setPaymentBillModal(effectiveBill);
                                      setPaymentMethodInput('CASH');
                                    }}
                                    className="text-xs font-semibold"
                                  >
                                    Record Manual Payment 💳
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    disabled={settlingBillId === effectiveBill.id}
                                    onClick={async () => {
                                      setSettlingBillId(effectiveBill.id);
                                      await api.closeTableSettlement(currentRestaurant?.id || api.getCurrentRestaurantId() || '', effectiveBill.id, 'Cashier');
                                      addToast('success', 'Table Closed & Reset! 🧹', `${tbl.tableNumber} is now available.`);
                                      setSettlingBillId(null);
                                      await loadData();
                                    }}
                                    className="bg-[#181d27] hover:bg-[#222838] text-amber-300 text-xs font-semibold border border-[#2d3545]"
                                  >
                                    Close Table 🏁
                                  </Button>
                                )}
                              </div>
                            </Card>
                          );
                        })}
                    </div>

                    {tables.filter((t) => t.status === 'OCCUPIED' || t.status === 'BILL_REQUESTED' || t.isOccupied).length === 0 && (
                      <div className="p-12 text-center bg-[#12151b]/40 border border-dashed border-[#1e232e] rounded-xl space-y-2">
                        <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                        <h4 className="font-bold text-white text-sm">All Tables Vacant & Settled</h4>
                        <p className="text-xs text-slate-400">No active dining sessions requiring bill generation or payment settlement.</p>
                      </div>
                    )}
                  </div>
                )}

                {/* SUBTAB 2: INVOICES & RECEIPTS HISTORY (DATE-WISE REALTIME ARCHIVE) */}
                {billingSubTab === 'invoices' && (() => {
                  // Compute date-filtered list
                  const now = new Date();
                  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
                  const startOfYesterday = startOfToday - 86400000;
                  const startOfWeek = startOfToday - 7 * 86400000;

                  const filteredBills = bills.filter((b) => {
                    if (billingStatusFilter === 'PAID' && !(b.paymentStatus === 'PAID' || b.status === 'CLOSED')) return false;
                    if (billingStatusFilter === 'PENDING' && (b.paymentStatus === 'PAID' || b.status === 'CLOSED')) return false;
                    if (billingPaymentFilter !== 'ALL' && (b.paymentMethod || 'CASH').toUpperCase() !== billingPaymentFilter) return false;

                    const billTime = new Date(b.createdAt).getTime();
                    if (billingDateFilter === 'TODAY' && billTime < startOfToday) return false;
                    if (billingDateFilter === 'YESTERDAY' && (billTime < startOfYesterday || billTime >= startOfToday)) return false;
                    if (billingDateFilter === 'WEEK' && billTime < startOfWeek) return false;

                    if (billingSearchQuery) {
                      const q = billingSearchQuery.toLowerCase();
                      const match =
                        (b.invoiceNumber && b.invoiceNumber.toLowerCase().includes(q)) ||
                        b.id.toLowerCase().includes(q) ||
                        b.tableNumber.toLowerCase().includes(q) ||
                        String(b.tableSessionId || '').toLowerCase().includes(q) ||
                        (b.paymentMethod && b.paymentMethod.toLowerCase().includes(q));
                      if (!match) return false;
                    }
                    return true;
                  });

                  // Group bills by date (YYYY-MM-DD)
                  const dateGroupsMap = new Map<string, {
                    dateKey: string;
                    label: string;
                    subLabel: string;
                    bills: Bill[];
                    totalRevenue: number;
                    paidCount: number;
                    pendingCount: number;
                    upiTotal: number;
                    cashTotal: number;
                    cardTotal: number;
                  }>();

                  filteredBills.forEach((b) => {
                    const d = new Date(b.createdAt);
                    const isValidDate = !isNaN(d.getTime());
                    const dateKey = isValidDate
                      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                      : 'UNKNOWN';

                    const billTime = isValidDate ? d.getTime() : 0;
                    const isToday = isValidDate && billTime >= startOfToday;
                    const isYesterday = isValidDate && billTime >= startOfYesterday && billTime < startOfToday;

                    const label = isToday
                      ? 'Today'
                      : isYesterday
                      ? 'Yesterday'
                      : isValidDate
                      ? d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
                      : 'Historical Archives';

                    const subLabel = isValidDate
                      ? d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
                      : 'Previous dates';

                    if (!dateGroupsMap.has(dateKey)) {
                      dateGroupsMap.set(dateKey, {
                        dateKey,
                        label,
                        subLabel,
                        bills: [],
                        totalRevenue: 0,
                        paidCount: 0,
                        pendingCount: 0,
                        upiTotal: 0,
                        cashTotal: 0,
                        cardTotal: 0,
                      });
                    }

                    const grp = dateGroupsMap.get(dateKey)!;
                    grp.bills.push(b);

                    const isPaid = b.paymentStatus === 'PAID' || b.status === 'CLOSED';
                    if (isPaid) {
                      const amt = Number(b.grandTotal || 0);
                      grp.totalRevenue += amt;
                      grp.paidCount += 1;
                      const pm = (b.paymentMethod || 'CASH').toUpperCase();
                      if (pm.includes('UPI')) grp.upiTotal += amt;
                      else if (pm.includes('CASH')) grp.cashTotal += amt;
                      else if (pm.includes('CARD')) grp.cardTotal += amt;
                    } else {
                      grp.pendingCount += 1;
                    }
                  });

                  // Sort date groups descending
                  const sortedGroups = Array.from(dateGroupsMap.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));

                  // Overall metrics for current filter view
                  const overallRevenue = filteredBills
                    .filter((b) => b.paymentStatus === 'PAID' || b.status === 'CLOSED')
                    .reduce((sum, b) => sum + Number(b.grandTotal || 0), 0);
                  const overallPending = filteredBills.filter((b) => !(b.paymentStatus === 'PAID' || b.status === 'CLOSED')).length;

                  return (
                    <div className="space-y-4">
                      {/* Top Metric Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3 bg-[#12151b] border border-[#1e232e] rounded-xl space-y-1">
                          <span className="text-[10px] font-mono uppercase text-slate-400 block">Total Invoices</span>
                          <span className="text-xl font-bold font-mono text-white">{filteredBills.length}</span>
                        </div>
                        <div className="p-3 bg-[#12151b] border border-[#1e232e] rounded-xl space-y-1">
                          <span className="text-[10px] font-mono uppercase text-slate-400 block">Settled Revenue</span>
                          <span className="text-xl font-bold font-mono text-emerald-400">
                            {formatCurrency(overallRevenue, theme.currency || 'INR (₹)')}
                          </span>
                        </div>
                        <div className="p-3 bg-[#12151b] border border-[#1e232e] rounded-xl space-y-1">
                          <span className="text-[10px] font-mono uppercase text-slate-400 block">Pending Settlement</span>
                          <span className="text-xl font-bold font-mono text-amber-400">{overallPending}</span>
                        </div>
                        <div className="p-3 bg-[#12151b] border border-[#1e232e] rounded-xl space-y-1">
                          <span className="text-[10px] font-mono uppercase text-slate-400 block">Active Date View</span>
                          <span className="text-xs font-mono font-bold text-slate-200">
                            {billingDateFilter === 'TODAY'
                              ? 'Today Only'
                              : billingDateFilter === 'YESTERDAY'
                              ? 'Yesterday'
                              : billingDateFilter === 'WEEK'
                              ? 'Last 7 Days'
                              : 'All Dates Archive'}
                          </span>
                        </div>
                      </div>

                      {/* Filters Bar: Date Presets, Status, Payment Mode, Search */}
                      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#12151b] p-3 rounded-xl border border-[#1e232e]">
                        {/* Quick Date Presets */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                          {(['ALL', 'TODAY', 'YESTERDAY', 'WEEK'] as const).map((df) => (
                            <button
                              key={df}
                              type="button"
                              onClick={() => setBillingDateFilter(df)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer whitespace-nowrap ${
                                billingDateFilter === df
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                                  : 'bg-[#0e1117] text-slate-400 border border-[#1e232e] hover:text-white'
                              }`}
                            >
                              {df === 'ALL'
                                ? 'All Dates'
                                : df === 'TODAY'
                                ? 'Today'
                                : df === 'YESTERDAY'
                                ? 'Yesterday'
                                : 'Last 7 Days'}
                            </button>
                          ))}
                        </div>

                        {/* Secondary Dropdown Filters & Search */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <select
                            value={billingStatusFilter}
                            onChange={(e: any) => setBillingStatusFilter(e.target.value)}
                            className="px-2.5 py-1.5 bg-[#0e1117] border border-[#1e232e] rounded-lg text-xs font-semibold text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
                          >
                            <option value="ALL">All Statuses</option>
                            <option value="PAID">Paid Only</option>
                            <option value="PENDING">Pending / Unpaid</option>
                          </select>

                          <select
                            value={billingPaymentFilter}
                            onChange={(e: any) => setBillingPaymentFilter(e.target.value)}
                            className="px-2.5 py-1.5 bg-[#0e1117] border border-[#1e232e] rounded-lg text-xs font-semibold text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
                          >
                            <option value="ALL">All Payment Methods</option>
                            <option value="UPI">UPI / QR</option>
                            <option value="CASH">Cash</option>
                            <option value="CARD">Card</option>
                          </select>

                          <div className="relative flex-1 sm:w-60">
                            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                            <input
                              type="text"
                              value={billingSearchQuery}
                              onChange={(e) => setBillingSearchQuery(e.target.value)}
                              placeholder="Search invoice #, table #..."
                              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#0e1117] border border-[#1e232e] rounded-lg text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>
                      </div>

                      {/* DATE-WISE GROUPED INVOICES SECTIONS */}
                      {sortedGroups.length === 0 ? (
                        <div className="p-12 text-center bg-[#12151b]/40 border border-dashed border-[#1e232e] rounded-xl space-y-2">
                          <Receipt className="w-8 h-8 text-slate-500 mx-auto" />
                          <h4 className="font-bold text-white text-sm">No Invoices Found</h4>
                          <p className="text-xs text-slate-400">
                            {billingDateFilter === 'TODAY'
                              ? 'No invoices generated today yet. Once tables request or settle bills, they will appear here live.'
                              : 'No billing records match the current filters.'}
                          </p>
                          {billingDateFilter !== 'ALL' && (
                            <button
                              type="button"
                              onClick={() => {
                                setBillingDateFilter('ALL');
                                setBillingStatusFilter('ALL');
                                setBillingPaymentFilter('ALL');
                                setBillingSearchQuery('');
                              }}
                              className="text-xs text-emerald-400 hover:underline font-mono pt-2 block mx-auto cursor-pointer"
                            >
                              View All Historical Records →
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-6">
                          {sortedGroups.map((group) => (
                            <div key={group.dateKey} className="space-y-2.5">
                              {/* Date Group Banner Header */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-gradient-to-r from-[#141822] via-[#10131a] to-[#0c0e14] border border-[#1e232e] shadow-xs">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                                    <Clock className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h3 className="text-sm font-bold text-white tracking-tight">
                                        {group.label}
                                      </h3>
                                      <span className="text-[10px] font-mono text-slate-400">
                                        ({group.subLabel})
                                      </span>
                                    </div>
                                    <p className="text-[11px] font-mono text-slate-400">
                                      {group.bills.length} Bill{group.bills.length === 1 ? '' : 's'} · {group.paidCount} Paid · {group.pendingCount} Pending
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
                                  {group.upiTotal > 0 && (
                                    <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[10px]">
                                      UPI: {formatCurrency(group.upiTotal, theme.currency || 'INR (₹)')}
                                    </span>
                                  )}
                                  {group.cashTotal > 0 && (
                                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[10px]">
                                      Cash: {formatCurrency(group.cashTotal, theme.currency || 'INR (₹)')}
                                    </span>
                                  )}
                                  {group.cardTotal > 0 && (
                                    <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20 text-[10px]">
                                      Card: {formatCurrency(group.cardTotal, theme.currency || 'INR (₹)')}
                                    </span>
                                  )}
                                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/30">
                                    Day Total: {formatCurrency(group.totalRevenue, theme.currency || 'INR (₹)')}
                                  </span>
                                </div>
                              </div>

                              {/* Day Invoices Table */}
                              <div className="bg-[#12151b] border border-[#1e232e] rounded-xl overflow-hidden shadow-sm">
                                <DataTable<Bill>
                                  data={group.bills}
                                  keyExtractor={(b) => b.id}
                                  columns={[
                                    {
                                      key: 'id',
                                      header: 'Invoice #',
                                      render: (b) => (
                                        <div>
                                          <p className="font-mono font-bold text-emerald-400 text-xs">
                                            {b.invoiceNumber || b.id}
                                          </p>
                                          <p className="text-[10px] text-slate-400 font-mono">
                                            {new Date(b.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                          </p>
                                        </div>
                                      ),
                                    },
                                    {
                                      key: 'tableNumber',
                                      header: 'Table & Session',
                                      render: (b) => (
                                        <div>
                                          <p className="font-bold text-white text-xs">{b.tableNumber}</p>
                                          <p className="text-[10px] text-emerald-400 font-mono">
                                            Session #{String(b.tableSessionId || '').slice(-6)}
                                          </p>
                                        </div>
                                      ),
                                    },
                                    {
                                      key: 'items',
                                      header: 'Items Breakdown',
                                      render: (b) => (
                                        <span className="text-xs font-mono text-slate-300">
                                          {(b.items || []).reduce((sum, i) => sum + i.quantity, 0)} Items ({(b.orders || []).length} Orders)
                                        </span>
                                      ),
                                    },
                                    {
                                      key: 'grandTotal',
                                      header: 'Grand Total',
                                      render: (b) => (
                                        <div>
                                          <p className="font-mono font-bold text-white text-sm">
                                            {formatCurrency(b.grandTotal, theme.currency || 'INR (₹)')}
                                          </p>
                                          <p className="text-[10px] text-slate-500 font-mono">
                                            Tax: {formatCurrency(b.taxAmount, theme.currency || 'INR (₹)')}
                                            {b.serviceChargeAmount ? ` • SC: ${formatCurrency(b.serviceChargeAmount, theme.currency || 'INR (₹)')}` : ''}
                                          </p>
                                        </div>
                                      ),
                                    },
                                    {
                                      key: 'paymentMethod',
                                      header: 'Payment Method',
                                      render: (b) => {
                                        const pm = (b.paymentMethod || 'CASH').toUpperCase();
                                        return (
                                          <Badge
                                            variant="outline"
                                            className={`font-mono text-[10px] ${
                                              pm.includes('UPI')
                                                ? 'text-amber-400 border-amber-500/30'
                                                : pm.includes('CARD')
                                                ? 'text-purple-400 border-purple-500/30'
                                                : 'text-emerald-400 border-emerald-500/30'
                                            }`}
                                          >
                                            {pm}
                                          </Badge>
                                        );
                                      },
                                    },
                                    {
                                      key: 'status',
                                      header: 'Status',
                                      render: (b) => (
                                        <Badge
                                          variant={
                                            b.paymentStatus === 'PAID' || b.status === 'CLOSED'
                                              ? 'success'
                                              : b.paymentStatus === 'PAYMENT_VERIFICATION_REQUIRED' || b.paymentStatus === 'PAYMENT_AWAITING_CONFIRMATION'
                                              ? 'warning'
                                              : b.status === 'BILL_REQUESTED'
                                              ? 'warning'
                                              : 'info'
                                          }
                                        >
                                          {b.paymentStatus === 'PAID' || b.status === 'CLOSED'
                                            ? 'PAID'
                                            : b.paymentStatus === 'PAYMENT_AWAITING_CONFIRMATION'
                                            ? 'AWAITING CONFIRMATION'
                                            : b.paymentStatus === 'PAYMENT_VERIFICATION_REQUIRED'
                                            ? 'VERIFY PAYMENT ⚠️'
                                            : b.status === 'BILL_REQUESTED'
                                            ? 'BILL REQUESTED'
                                            : 'UNPAID'}
                                        </Badge>
                                      ),
                                    },
                                    {
                                      key: 'actions',
                                      header: 'Actions',
                                      render: (b) => (
                                        <div className="flex items-center gap-1.5">
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setSelectedBillDetails(b)}
                                            className="border-[#1e232e] text-xs font-bold text-slate-300 hover:text-white"
                                          >
                                            View 🧾
                                          </Button>
                                          {b.paymentStatus !== 'PAID' && (
                                            <Button
                                              size="sm"
                                              onClick={() => {
                                                setPaymentBillModal(b);
                                                setPaymentMethodInput(b.paymentMethod || 'CASH');
                                              }}
                                              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-2.5 py-1 whitespace-nowrap cursor-pointer"
                                            >
                                              Record Payment 💳
                                            </Button>
                                          )}
                                        </div>
                                      ),
                                    },
                                  ]}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            )}

            {billingSubTab === 'delivery' && (() => {
              const delivOrders = [...orders]
                .filter((o) => o.orderType === 'DELIVERY' || o.tableNumber === 'DELIVERY')
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
              const paidTotal = delivOrders
                .filter((o) => o.paymentStatus === 'PAID')
                .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
              const unpaidTotal = delivOrders
                .filter((o) => o.paymentStatus !== 'PAID' && o.status !== 'CANCELLED')
                .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Card className="p-4 bg-[#12151b] border border-[#1e232e] rounded-xl">
                      <span className="text-[10px] font-mono text-slate-400 uppercase">Total Delivery Bills</span>
                      <div className="text-xl font-bold font-mono text-white mt-1">{delivOrders.length}</div>
                    </Card>
                    <Card className="p-4 bg-[#12151b] border border-emerald-500/25 rounded-xl">
                      <span className="text-[10px] font-mono text-emerald-400 uppercase">Collected (Paid)</span>
                      <div className="text-xl font-bold font-mono text-emerald-400 mt-1">{formatCurrency(paidTotal, theme.currency)}</div>
                    </Card>
                    <Card className="p-4 bg-[#12151b] border border-amber-500/25 rounded-xl">
                      <span className="text-[10px] font-mono text-amber-400 uppercase">Pending Collection</span>
                      <div className="text-xl font-bold font-mono text-amber-400 mt-1">{formatCurrency(unpaidTotal, theme.currency)}</div>
                    </Card>
                  </div>

                  {delivOrders.length === 0 ? (
                    <Card className="p-10 text-center bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-400 font-mono">
                      No delivery bills recorded yet.
                    </Card>
                  ) : (
                    <div className="space-y-2.5">
                      {delivOrders.map((ord) => (
                        <Card key={ord.id} className="p-4 bg-[#12151b] border border-[#1e232e] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-white text-xs">#{ord.orderNumber || ord.id.slice(-4)}</span>
                              <span className="text-xs font-semibold text-emerald-300">{ord.customerName || 'Customer'}</span>
                              {(ord.deliveryMeta?.customerPhone || ord.customerPhone) && (
                                <span className="text-[11px] font-mono text-slate-400">{ord.deliveryMeta?.customerPhone || ord.customerPhone}</span>
                              )}
                              <Badge variant={ord.paymentStatus === 'PAID' ? 'success' : 'warning'} className="text-[10px] font-mono">
                                {ord.paymentStatus === 'PAID'
                                  ? `PAID${ord.deliveryMeta?.paymentMethod ? ` (${ord.deliveryMeta.paymentMethod})` : ''}`
                                  : 'UNPAID'}
                              </Badge>
                              <Badge variant="outline" className="text-[10px] font-mono border-white/10 text-slate-300">
                                {ord.status.replace(/_/g, ' ')}
                              </Badge>
                            </div>
                            {ord.deliveryMeta?.deliveryAddress && (
                              <p className="text-[11px] text-slate-400 truncate">📍 {ord.deliveryMeta.deliveryAddress}</p>
                            )}
                            <p className="text-[11px] font-mono text-slate-400">
                              {(ord.items || []).map((i) => `${i.quantity}x ${i.name}`).join(' • ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right font-mono">
                              <span className="text-sm font-bold text-emerald-400 block">{formatCurrency(ord.totalAmount, theme.currency)}</span>
                              {typeof ord.deliveryMeta?.deliveryFee === 'number' && (
                                <span className="text-[10px] text-slate-400 block">
                                  Delivery: {ord.deliveryMeta.deliveryFee === 0 ? 'FREE' : formatCurrency(ord.deliveryMeta.deliveryFee, theme.currency)}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-500 block">
                                {new Date(ord.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            {ord.paymentStatus !== 'PAID' && ord.status !== 'CANCELLED' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                className="text-xs font-mono"
                                onClick={async () => {
                                  await api.markRiderPaymentReceived(ord.id, 'CASH');
                                  loadData();
                                  addToast('success', 'Delivery Bill Settled', `Order #${ord.id.slice(-4)} marked as PAID.`);
                                }}
                              >
                                Mark Paid
                              </Button>
                            )}
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ) : (
          <Card className="bg-[#12151b] border-[#1e232e] p-8 max-w-lg mx-auto text-center space-y-4 rounded-2xl shadow-xl mt-8">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
              <Receipt className="w-8 h-8" />
            </div>
            <Badge variant="warning" className="text-[10px] uppercase font-mono">Module Disabled</Badge>
            <h3 className="text-xl font-bold text-white">Billing Terminal is currently disabled for this restaurant.</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Billing, Invoices & Tax Management has been deactivated in Workspace Settings.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Button variant="brand" onClick={() => setActiveTab('workspace_settings')} className="text-xs">
                Open Terminals & Setup
              </Button>
              <Button variant="outline" onClick={() => setActiveTab('dashboard')} className="text-xs">
                Return to Dashboard
              </Button>
            </div>
          </Card>
        ))}


        {/* Tab 8: Brand & Storefront Terminal OS */}
        {activeTab === 'theme' && (
          <BrandThemeTerminalOS
            restaurant={currentRestaurant || activeRestaurant}
            menuItems={menuItems}
            onRefreshData={loadData}
            addToast={addToast}
          />
        )}

        {/* Tab: Workspace & Terminal Configuration */}
        {activeTab === 'workspace_settings' && (
          <WorkspaceSettingsTab
            restaurant={currentRestaurant}
            onRefreshRestaurant={loadData}
            addToast={addToast}
          />
        )}

        {/* Tab: Business Day & Day Management */}
        {(activeTab === 'business_day' || activeTab === 'day_management') && (
          <DayManagementView
            currentRestaurant={currentRestaurant}
            currentBusinessDay={currentBusinessDay}
            businessDayHistory={businessDayHistory}
            orders={orders}
            tables={tables}
            bills={bills}
            theme={theme}
            currentUser={currentUser}
            onNavigateTab={(tab) => setActiveTab(tab as any)}
            onRefreshData={loadData}
            addToast={addToast}
          />
        )}
      </main>

      {/* QR Code Modal */}
      <Modal
        isOpen={!!selectedTableQR}
        onClose={() => setSelectedTableQR(null)}
        title={`Table QR Code · ${selectedTableQR?.tableNumber}`}
        maxWidth="md"
      >
        {selectedTableQR && (
          <QRCodeDisplay
            url={getRestaurantCustomerUrl(currentRestaurant, selectedTableQR.tableNumber, selectedTableQR.id)}
            tableId={selectedTableQR.id}
            tableNumber={selectedTableQR.tableNumber}
            restaurantName={currentRestaurant?.name || theme.restaurantName || 'Lumière Bistro'}
            restaurantLogo={theme.logo}
            restaurantId={currentRestaurant?.id}
            section={selectedTableQR.section}
            capacity={selectedTableQR.capacity}
          />
        )}
      </Modal>

      {/* Hookah Customization Options Modal */}
      <Modal
        isOpen={isHookahConfigModalOpen}
        onClose={() => setIsHookahConfigModalOpen(false)}
        title="Customize Hookah Bases, Heads & Extras"
        maxWidth="2xl"
      >
        <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
          <p className="text-xs text-slate-400">
            Configure the Hookah Base, Head / Chillum Type, and Accessories & Extras shown to customers when ordering hookah.
          </p>

          {(
            [
              { key: 'bases', label: 'Hookah Base', addLabel: 'Add Base', placeholder: 'e.g. Red Bull Energy Base' },
              { key: 'heads', label: 'Head / Chillum Type', addLabel: 'Add Head', placeholder: 'e.g. Ceramic Silicone Head' },
              { key: 'extras', label: 'Accessories & Extras', addLabel: 'Add Extra', placeholder: 'e.g. Ice Tip Freezing Hose' },
            ] as const
          ).map(({ key, label, addLabel, placeholder }) => {
            const list = hookahConfigDraft[key] || [];
            const updateItem = (idx: number, patch: Partial<HookahOption>) => {
              setHookahConfigDraft((prev) => ({
                ...prev,
                [key]: prev[key].map((opt, i) => (i === idx ? { ...opt, ...patch } : opt)),
              }));
            };
            const removeItem = (idx: number) => {
              setHookahConfigDraft((prev) => ({
                ...prev,
                [key]: prev[key].filter((_, i) => i !== idx),
              }));
            };
            const addItem = () => {
              const newOpt: HookahOption = {
                id: `${key}-${Date.now()}`,
                name: '',
                price: 0,
                description: '',
              };
              setHookahConfigDraft((prev) => ({
                ...prev,
                [key]: [...(prev[key] || []), newOpt],
              }));
            };

            return (
              <div key={key} className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-white">{label}</h4>
                  <button
                    type="button"
                    onClick={addItem}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{addLabel}</span>
                  </button>
                </div>

                {list.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No options configured.</p>
                ) : (
                  <div className="space-y-2.5">
                    {list.map((opt, idx) => (
                      <div
                        key={opt.id || idx}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start p-2.5 rounded-lg bg-black/30 border border-white/[0.06]"
                      >
                        <div className="sm:col-span-5">
                          <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">Name</label>
                          <input
                            type="text"
                            value={opt.name}
                            placeholder={placeholder}
                            onChange={(e) => updateItem(idx, { name: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500/50"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">Price ({getCurrencySymbol(currentRestaurant?.currency)})</label>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            value={opt.price}
                            onChange={(e) => updateItem(idx, { price: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500/50"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">Description</label>
                          <input
                            type="text"
                            value={opt.description || ''}
                            placeholder="Short description"
                            onChange={(e) => updateItem(idx, { description: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500/50"
                          />
                        </div>
                        <div className="sm:col-span-1 flex sm:justify-end sm:pt-5">
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            title="Remove option"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setHookahConfigDraft(DEFAULT_HOOKAH_CUSTOMIZATION)}
              className="px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              Reset to Defaults
            </button>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setIsHookahConfigModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={isSavingHookahConfig}
                onClick={async () => {
                  if (!currentRestaurant?.id) return;
                  const sanitized: HookahCustomizationConfig = {
                    bases: (hookahConfigDraft.bases || []).filter((o) => o.name.trim()),
                    heads: (hookahConfigDraft.heads || []).filter((o) => o.name.trim()),
                    extras: (hookahConfigDraft.extras || []).filter((o) => o.name.trim()),
                  };
                  setIsSavingHookahConfig(true);
                  try {
                    const nextBilling = {
                      ...(currentRestaurant.billingSettingsJson || currentRestaurant.billing_settings_json || {}),
                      hookahCustomization: sanitized,
                    };
                    const nextTheme = {
                      ...(currentRestaurant.theme || {}),
                      hookahCustomization: sanitized,
                    };
                    await api.updateRestaurantDetails(currentRestaurant.id, {
                      billingSettingsJson: nextBilling,
                      theme: nextTheme,
                    } as any);
                    setCurrentRestaurant((prev: any) =>
                      prev
                        ? { ...prev, billingSettingsJson: nextBilling, billing_settings_json: nextBilling, theme: nextTheme }
                        : prev
                    );
                    addToast('success', 'Hookah customization options saved');
                    setIsHookahConfigModalOpen(false);
                  } catch (err: any) {
                    addToast(err?.message || 'Failed to save hookah options', 'error');
                  } finally {
                    setIsSavingHookahConfig(false);
                  }
                }}
              >
                {isSavingHookahConfig ? 'Saving...' : 'Save Options'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Add Menu Item Modal */}
      <Modal
        isOpen={isAddItemModalOpen}
        onClose={() => {
          setIsAddItemModalOpen(false);
          setShowNameSuggestions(false);
        }}
        title={menuCatalogMode === 'HOOKAH' ? 'Add Hookah Item' : menuCatalogMode === 'BAR' ? 'Add Bar Drink' : 'Create New Menu Item'}
      >
        <div className="space-y-4">
          <div className="relative">
            <Input
              label={menuCatalogMode === 'HOOKAH' ? "Product / Flavor Name *" : menuCatalogMode === 'BAR' ? "Drink Name *" : "Dish Name *"}
              placeholder={menuCatalogMode === 'HOOKAH' ? "Type to search hookah library (e.g. Double Apple)..." : menuCatalogMode === 'BAR' ? "Type to search bar library (e.g. Old Fashioned)..." : "Type to search food library (e.g. Paneer, Biryani)..."}
              value={newItem.name}
              onFocus={() => setShowNameSuggestions(true)}
              onBlur={() => setTimeout(() => setShowNameSuggestions(false), 180)}
              onChange={(e) => {
                setNewItem({ ...newItem, name: e.target.value });
                setShowNameSuggestions(true);
              }}
              autoComplete="off"
            />
            {showNameSuggestions && nameSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-[#12151b] border border-[#232836] rounded-lg divide-y divide-[#1e232e] max-h-60 overflow-y-auto shadow-xl">
                {nameSuggestions.map((sug) => (
                  <button
                    key={sug.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setNewItem((prev) => ({
                        ...prev,
                        name: sug.name,
                        price: sug.suggestedPriceInr ? String(sug.suggestedPriceInr) : prev.price,
                        description: sug.shortDescription || sug.longDescription || prev.description,
                        image: sug.imageUrl || prev.image,
                        isVegetarian: sug.dietaryType !== 'NON_VEG',
                        categoryId: sug.subcategory || prev.categoryId,
                      }));
                      setShowNameSuggestions(false);
                    }}
                    className="w-full px-3 py-2.5 text-left hover:bg-[#1a1f29] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {sug.imageUrl && (
                        <img
                          src={sug.imageUrl}
                          alt={sug.name}
                          className="w-8 h-8 rounded object-cover border border-[#232836] shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">{sug.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {sug.subcategory || sug.cuisine || menuCatalogMode}
                          {menuCatalogMode === 'FOOD' && (sug.dietaryType === 'NON_VEG' ? ' • Non-Veg' : ' • Veg')}
                        </p>
                      </div>
                    </div>
                    {sug.suggestedPriceInr ? (
                      <span className="text-xs font-mono text-emerald-400 shrink-0">
                        {formatCurrency(sug.suggestedPriceInr, theme.currency)}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Category *</label>
              <select
                value={newItem.categoryId}
                onChange={(e) => setNewItem({ ...newItem, categoryId: e.target.value })}
                className="w-full px-3 py-2.5 bg-[#0b0d12] border border-[#232836] rounded-lg text-xs text-slate-100 focus:outline-none focus:border-slate-400"
              >
                {menuCatalogMode === 'HOOKAH'
                  ? [
                      { id: 'Hookah & Shisha', name: 'Hookah & Shisha' },
                      { id: 'Classic Flavors', name: 'Classic Flavors' },
                      { id: 'Exotic Blends', name: 'Exotic Blends' },
                      { id: 'Herbal & Tobacco-Free', name: 'Herbal & Tobacco-Free' },
                      { id: 'Ice Base & Addons', name: 'Ice Base & Addons' },
                      { id: 'Accessories', name: 'Accessories' },
                    ].map((c: any) => (
                      <option key={c.id || c.name} value={c.name || c.id}>
                        {c.name}
                      </option>
                    ))
                  : menuCatalogMode === 'BAR'
                  ? (barCategories.length > 0 ? barCategories : [
                      { id: 'Beer', name: 'Beer' },
                      { id: 'Wine', name: 'Wine' },
                      { id: 'Whiskey', name: 'Whiskey' },
                      { id: 'Cocktails', name: 'Cocktails' },
                      { id: 'Mocktails', name: 'Mocktails' },
                    ]).map((c: any) => (
                      <option key={c.id || c.name} value={c.name || c.id}>
                        {c.name}
                      </option>
                    ))
                  : (() => {
                      const baseCategories = [
                        'Starters & Appetizers',
                        'Main Course',
                        'Biryani & Rice',
                        'Breads & Naans',
                        'Desserts & Sweets',
                        'Beverages & Drinks',
                      ];
                      const existingNames = new Set(foodCategories.map((c: any) => c.name));
                      const combined = [
                        ...foodCategories.map((c: any) => ({ id: c.id, name: c.name })),
                        ...baseCategories
                          .filter((name) => !existingNames.has(name))
                          .map((name) => ({ id: name, name })),
                      ];
                      return combined.map((cat: any) => (
                        <option key={cat.id || cat.name} value={cat.name || cat.id}>
                          {cat.name}
                        </option>
                      ));
                    })()}
              </select>
            </div>

            {currentRestaurant?.businessType !== 'WEDDING_EVENT' && (
              <Input
                label={`Price (${getCurrencySymbol(theme.currency || 'INR (₹)')} ${getCurrencySymbol(theme.currency || 'INR (₹)') === '₹' ? 'INR' : ''}) *`}
                type="number"
                placeholder="250.00"
                value={newItem.price}
                onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
              />
            )}
          </div>

          {menuCatalogMode === 'FOOD' && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Food Type (Dietary) *</label>
              <div className="flex items-center gap-2 p-1 bg-[#0b0d12] border border-[#232836] rounded-lg">
                <button
                  type="button"
                  onClick={() => setNewItem({ ...newItem, isVegetarian: true })}
                  className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    newItem.isVegetarian
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span>Veg</span>
                </button>

                <button
                  type="button"
                  onClick={() => setNewItem({ ...newItem, isVegetarian: false })}
                  className={`flex-1 py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    !newItem.isVegetarian
                      ? 'bg-rose-500/15 text-rose-300 border border-rose-500/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
                  <span>Non-Veg</span>
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">Description</label>
              <button
                type="button"
                onClick={() => handleQuickGenerateDescription('NEW')}
                className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1 font-medium cursor-pointer transition-colors"
                title="Generate description from dish name & category"
              >
                <Sparkles className="w-3 h-3 text-slate-400" />
                <span>Auto-Generate</span>
              </button>
            </div>
            <Input
              placeholder="Ingredients and prep style..."
              value={newItem.description}
              onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
            />
          </div>

          <ImageUpload
            label="Food Photo (Upload local file or URL)"
            value={newItem.image}
            onChange={(url) => setNewItem({ ...newItem, image: url })}
          />

          <div className="flex items-center gap-2 mt-2">
            <Button
              variant="outline"
              type="button"
              className="flex-1"
              onClick={async () => {
                const prevCat = newItem.categoryId;
                await handleAddItem();
                setNewItem({
                  name: '',
                  description: '',
                  price: '',
                  categoryId: prevCat,
                  isVegetarian: true,
                  image: ''
                });
                setIsAddItemModalOpen(true);
              }}
            >
              Save & Add Another
            </Button>
            <Button variant="brand" className="flex-1" onClick={handleAddItem}>
              Save Item
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Menu Item Modal */}
      <Modal
        isOpen={isEditItemModalOpen}
        onClose={() => {
          setIsEditItemModalOpen(false);
          setEditingItem(null);
        }}
        title="Edit Menu Item Details"
      >
        {editingItem && (
          <div className="space-y-4">
            <Input
              label="Dish Name *"
              value={editingItem.name}
              onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Category *</label>
                <select
                  value={editingItem.categoryId}
                  onChange={(e) => setEditingItem({ ...editingItem, categoryId: e.target.value })}
                  className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
                >
                  {editingItem.targetDestination === 'HOOKAH'
                    ? [
                        { id: 'Hookah & Shisha', name: 'Hookah & Shisha' },
                        { id: 'Classic Flavors', name: 'Classic Flavors' },
                        { id: 'Exotic Blends', name: 'Exotic Blends' },
                        { id: 'Herbal & Tobacco-Free', name: 'Herbal & Tobacco-Free' },
                        { id: 'Ice Base & Addons', name: 'Ice Base & Addons' },
                        { id: 'Accessories', name: 'Accessories' },
                      ].map((c: any) => (
                        <option key={c.id || c.name} value={c.name || c.id}>
                          {c.name}
                        </option>
                      ))
                    : editingItem.targetDestination === 'BAR' || editingItem.isAlcoholic
                    ? (barCategories.length > 0 ? barCategories : [
                        { id: 'Beer', name: 'Beer' },
                        { id: 'Wine', name: 'Wine' },
                        { id: 'Whiskey', name: 'Whiskey' },
                        { id: 'Cocktails', name: 'Cocktails' },
                        { id: 'Mocktails', name: 'Mocktails' },
                      ]).map((c: any) => (
                        <option key={c.id || c.name} value={c.name || c.id}>
                          {c.name}
                        </option>
                      ))
                    : (() => {
                        const baseCategories = [
                          'Starters & Appetizers',
                          'Main Course',
                          'Biryani & Rice',
                          'Breads & Naans',
                          'Desserts & Sweets',
                          'Beverages & Drinks',
                        ];
                        const existingNames = new Set(foodCategories.map((c: any) => c.name));
                        const combined = [
                          ...foodCategories.map((c: any) => ({ id: c.id, name: c.name })),
                          ...baseCategories
                            .filter((name) => !existingNames.has(name))
                            .map((name) => ({ id: name, name })),
                        ];
                        return combined.map((cat: any) => (
                          <option key={cat.id || cat.name} value={cat.name || cat.id}>
                            {cat.name}
                          </option>
                        ));
                      })()}
                </select>
              </div>

              {currentRestaurant?.businessType !== 'WEDDING_EVENT' && (
                <Input
                  label={`Price (${getCurrencySymbol(theme.currency || 'INR (₹)')} ${getCurrencySymbol(theme.currency || 'INR (₹)') === '₹' ? 'INR' : ''}) *`}
                  type="number"
                  value={editingItem.price !== undefined ? editingItem.price.toString() : ''}
                  onChange={(e) => setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })}
                />
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Station Destination (Routing) *</label>
              <select
                value={editingItem.targetDestination || (editingItem.isAlcoholic ? 'BAR' : 'KITCHEN')}
                onChange={(e) => {
                  const dest = e.target.value as 'KITCHEN' | 'BAR' | 'HOOKAH';
                  setEditingItem({
                    ...editingItem,
                    targetDestination: dest,
                    isAlcoholic: dest === 'BAR',
                  });
                }}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500 font-mono"
              >
                <option value="KITCHEN">🍳 Kitchen KDS (Food Items)</option>
                <option value="BAR">🍸 Bar Terminal (Drinks & Mixology)</option>
                <option value="HOOKAH">💨 Hookah & Shisha Terminal (Lounge)</option>
              </select>
            </div>

            {!editingItem.isAlcoholic && editingItem.targetDestination !== 'BAR' && editingItem.targetDestination !== 'HOOKAH' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Food Type (Dietary) *</label>
                <div className="flex items-center gap-3 p-1.5 bg-[#12151b] border border-[#1e232e] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setEditingItem({ ...editingItem, isVegetarian: true, dietaryType: 'VEG' })}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      editingItem.isVegetarian !== false && editingItem.dietaryType !== 'NON_VEG'
                        ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/50 shadow'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-950 shrink-0" />
                    <span>🟢 Veg</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingItem({ ...editingItem, isVegetarian: false, dietaryType: 'NON_VEG' })}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      editingItem.isVegetarian === false || editingItem.dietaryType === 'NON_VEG'
                        ? 'bg-rose-950/90 text-rose-300 border border-rose-500/50 shadow'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-rose-950 shrink-0" />
                    <span>🔴 Non-Veg</span>
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">Description</label>
                <button
                  type="button"
                  onClick={() => handleQuickGenerateDescription('EDIT')}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium cursor-pointer transition-colors"
                  title="Generate verified description from dish name & category"
                >
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  <span>Auto-Generate</span>
                </button>
              </div>
              <Input
                value={editingItem.description}
                onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
              />
            </div>

            <ImageUpload
              label="Food Photo (Upload local file or URL)"
              value={editingItem.image}
              onChange={(url) => setEditingItem({ ...editingItem, image: url })}
            />

            <div className="flex items-center justify-between pt-2 border-t border-[#1e232e]">
              <span className="text-xs text-slate-300 font-medium">Availability Status</span>
              <Button
                variant="brand"
                size="sm"
                onClick={() => setEditingItem({ ...editingItem, isAvailable: !editingItem.isAvailable })}
                className={editingItem.isAvailable ? 'bg-emerald-600 hover:bg-emerald-500' : ''}
              >
                {editingItem.isAvailable ? 'In Stock (Active)' : '86ed (Unavailable)'}
              </Button>
            </div>

            <Button variant="brand" className="w-full mt-2" onClick={handleUpdateItem}>
              Update Menu Item
            </Button>
          </div>
        )}
      </Modal>

      {/* Delete Menu Item Confirmation Modal */}
      <Modal
        isOpen={!!deletingItem}
        onClose={() => setDeletingItem(null)}
        title="Confirm Item Deletion"
      >
        {deletingItem && (
          <div className="space-y-4">
            <div className="p-4 bg-rose-950/40 border border-rose-800/50 rounded-2xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-rose-200 text-sm">Delete "{deletingItem.name}"?</h4>
                <p className="text-xs text-rose-300/80 mt-1">
                  This action will permanently remove this item from your digital menu, POS ordering catalog, and customer mobile apps.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setDeletingItem(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleDeleteItem} icon={<Trash2 className="w-3.5 h-3.5" />}>
                Delete Item
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Scan Hardcopy Menu Photo Modal */}
      <MenuPhotoScanModal
        isOpen={isMenuPhotoScanOpen}
        onClose={() => setIsMenuPhotoScanOpen(false)}
        restaurantId={currentRestaurant?.id || activeRestaurant?.id || ''}
        stationMode={activeCatalogMode}
        onItemsImported={() => {
          handleRefreshMenu();
          addToast('success', 'Menu Imported', 'Scanned menu items have been added to your digital menu.');
        }}
      />

      {/* Add Staff Member Modal — Unique Staff ID & Credentials */}
      <Modal
        isOpen={isAddStaffModalOpen}
        onClose={() => {
          setIsAddStaffModalOpen(false);
          setStaffModalError(null);
          setCreatedStaffCreds(null);
          setUsernameEditedManually(false);
        }}
        title={createdStaffCreds ? 'Staff Credentials Ready' : 'Add Employee & Login ID'}
      >
        {createdStaffCreds ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-emerald-300 font-semibold">{createdStaffCreds.name}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px]">
                  {createdStaffCreds.role} · {createdStaffCreds.terminal}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <div className="bg-[#0d1017] p-2.5 rounded-lg border border-[#1e232e]">
                  <span className="text-slate-400 block text-[10px]">Unique Staff ID</span>
                  <span className="text-white font-mono font-bold">{createdStaffCreds.username}</span>
                </div>
                <div className="bg-[#0d1017] p-2.5 rounded-lg border border-[#1e232e]">
                  <span className="text-slate-400 block text-[10px]">Password</span>
                  <span className="text-white font-mono font-bold">{createdStaffCreds.password}</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-300">
                Staff can sign in from <code className="text-emerald-300 font-mono">/staff/login</code> — Dinely automatically detects <strong>{createdStaffCreds.restaurantName}</strong> and opens their <strong>{createdStaffCreds.role}</strong> terminal.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  const text = `Dinely Staff Login (${createdStaffCreds.restaurantName})\nURL: ${window.location.origin}/staff/login\nUsername: ${createdStaffCreds.username}\nPassword: ${createdStaffCreds.password}\nRole: ${createdStaffCreds.role} (${createdStaffCreds.terminal})`;
                  navigator.clipboard?.writeText(text);
                  addToast('success', 'Copied', 'Staff login credentials copied to clipboard.');
                }}
              >
                Copy Credentials
              </Button>
              <Button
                variant="outline"
                onClick={() => setCreatedStaffCreds(null)}
              >
                Add Another
              </Button>
              <Button
                variant="brand"
                onClick={() => {
                  setCreatedStaffCreds(null);
                  setIsAddStaffModalOpen(false);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
        <div className="space-y-4">
          {staffModalError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {staffModalError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Full Name *"
              placeholder="e.g. Rahul Sharma"
              value={newStaff.name}
              onChange={(e) => {
                const val = e.target.value;
                setStaffModalError(null);
                if (!usernameEditedManually) {
                  const slugHint = (currentRestaurant?.slug || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
                  const base = val.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
                  const suggested = base ? (slugHint ? `${base.slice(0, 12)}_${slugHint}` : base.slice(0, 16)) : '';
                  setNewStaff({ ...newStaff, name: val, username: suggested });
                } else {
                  setNewStaff({ ...newStaff, name: val });
                }
              }}
            />

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">Unique Staff ID *</label>
                {usernameCheck.status === 'checking' && (
                  <span className="text-[10px] text-slate-400">Checking...</span>
                )}
                {usernameCheck.status === 'available' && (
                  <span className="text-[10px] text-emerald-400 font-medium">✓ Available</span>
                )}
                {usernameCheck.status === 'taken' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (usernameCheck.suggestion) {
                        setUsernameEditedManually(true);
                        setNewStaff({ ...newStaff, username: usernameCheck.suggestion });
                      }
                    }}
                    className="text-[10px] text-rose-400 hover:text-rose-300 font-medium underline cursor-pointer"
                  >
                    ✗ Taken{usernameCheck.suggestion ? ` · Use ${usernameCheck.suggestion}` : ''}
                  </button>
                )}
              </div>
              <Input
                placeholder="e.g. rahul_sazz"
                value={newStaff.username}
                onChange={(e) => {
                  setStaffModalError(null);
                  setUsernameEditedManually(true);
                  setNewStaff({ ...newStaff, username: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') });
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Phone Number"
              type="tel"
              placeholder="+91 98765 43210"
              value={newStaff.phone}
              onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
            />
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Role &amp; Terminal *</label>
              <select
                value={newStaff.role}
                onChange={(e: any) => {
                  const r = e.target.value;
                  const term =
                    r === 'CHEF' ? 'KITCHEN-01' :
                    r === 'BARTENDER' ? 'BAR-01' :
                    r === 'HOOKAH' ? 'HOOKAH-01' :
                    `${r}-01`;
                  const sec =
                    r === 'CHEF' ? 'Main Kitchen Station' :
                    r === 'BARTENDER' ? 'Bar & Beverage Counter' :
                    r === 'HOOKAH' ? 'Hookah Lounge' :
                    r === 'CASHIER' ? 'Cashier Counter' :
                    'Front Floor & POS';
                  setNewStaff({ ...newStaff, role: r, terminal: term, assignedSection: sec });
                }}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="WAITER">Floor Waiter (WAITER-01)</option>
                <option value="CHEF">Kitchen Chef (KITCHEN-01)</option>
                <option value="BARTENDER">Bartender (BAR-01)</option>
                <option value="HOOKAH">Hookah Staff (HOOKAH-01)</option>
                <option value="MANAGER">Manager (MANAGER-01)</option>
                <option value="CASHIER">Cashier (CASHIER-01)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Login Password *</label>
            <Input
              type="text"
              placeholder={
                newStaff.role === 'CHEF' ? 'kitchen123' :
                newStaff.role === 'WAITER' ? 'waiter123' :
                newStaff.role === 'BARTENDER' ? 'bar123' :
                (newStaff.role as string) === 'HOOKAH' ? 'hookah123' : 'staff123'
              }
              value={newStaffPassword}
              onChange={(e) => setNewStaffPassword(e.target.value)}
            />
          </div>

          <p className="text-[11px] text-slate-400">
            This unique ID links the employee to <strong>{currentRestaurant?.name || 'this restaurant'}</strong> and their assigned terminal. Leave password blank to use{' '}
            <code className="text-emerald-400 font-mono">
              {newStaff.role === 'CHEF' ? 'kitchen123' :
               newStaff.role === 'WAITER' ? 'waiter123' :
               newStaff.role === 'BARTENDER' ? 'bar123' :
               (newStaff.role as string) === 'HOOKAH' ? 'hookah123' : 'staff123'}
            </code>.
          </p>

          <button
            type="button"
            onClick={() => setShowAdvancedStaffFields((v) => !v)}
            className="text-xs text-slate-400 hover:text-white underline-offset-4 hover:underline"
          >
            {showAdvancedStaffFields ? 'Hide optional details' : '+ Customize terminal & wage'}
          </button>

          {showAdvancedStaffFields && (
            <div className="space-y-3 pt-2 border-t border-[#1e232e]">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Assigned Terminal"
                  placeholder={newStaff.terminal}
                  value={newStaff.terminal}
                  onChange={(e) => setNewStaff({ ...newStaff, terminal: e.target.value })}
                />
                <Input
                  label="Hourly Wage (₹ INR)"
                  type="number"
                  placeholder="350"
                  value={newStaff.hourlyRate}
                  onChange={(e) => setNewStaff({ ...newStaff, hourlyRate: e.target.value })}
                />
              </div>
            </div>
          )}

          <Button
            variant="brand"
            className="w-full mt-2"
            onClick={handleAddStaff}
            disabled={isCreatingStaff || usernameCheck.status === 'taken'}
          >
            {isCreatingStaff ? 'Creating Employee...' : 'Create Employee & Generate Login'}
          </Button>
        </div>
        )}
      </Modal>

      {/* Edit Staff Member Modal */}
      <Modal
        isOpen={isEditStaffModalOpen}
        onClose={() => setIsEditStaffModalOpen(false)}
        title="Edit Staff Member Details"
      >
        {editingStaff && (
          <div className="space-y-4">
            <Input
              label="Full Name *"
              value={editingStaff.name}
              onChange={(e) => setEditingStaff({ ...editingStaff, name: e.target.value })}
            />

            <Input
              label="Phone Number"
              type="tel"
              placeholder="+91 98765 43210"
              value={editingStaff.phone}
              onChange={(e) => setEditingStaff({ ...editingStaff, phone: e.target.value })}
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Assigned Role</label>
                <select
                  value={editingStaff.role}
                  onChange={(e: any) => setEditingStaff({ ...editingStaff, role: e.target.value })}
                  className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
                >
                  <option value="MANAGER">Manager</option>
                  <option value="CHEF">Kitchen Chef</option>
                  <option value="WAITER">Floor Waiter</option>
                  <option value="BARTENDER">Bartender</option>
                  <option value="HOOKAH_STAFF">Hookah Staff</option>
                  <option value="CASHIER">Cashier</option>
                </select>
              </div>

              <Input
                label="Assigned Terminal"
                placeholder={editingStaff.role ? `${editingStaff.role}-01` : 'WAITER-01'}
                value={editingStaff.terminal || editingStaff.terminalId || ''}
                onChange={(e) => setEditingStaff({ ...editingStaff, terminal: e.target.value, terminalId: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Floor Station / Duty</label>
              <select
                value={editingStaff.assignedSection || 'Front Floor & POS'}
                onChange={(e) => setEditingStaff({ ...editingStaff, assignedSection: e.target.value })}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                <option value="Front Floor & POS">Front Floor & POS</option>
                <option value="Main Kitchen Station">Main Kitchen Station</option>
                <option value="Patio / Outdoor">Patio / Outdoor</option>
                <option value="Bar & Beverage Counter">Bar & Beverage Counter</option>
                <option value="Cashier Counter">Cashier Counter</option>
              </select>
            </div>

            <Button variant="brand" className="w-full mt-2" onClick={handleSaveEditStaff}>
              Save Staff Changes
            </Button>
          </div>
        )}
      </Modal>

      {/* Reset Staff Password Modal */}
      <Modal
        isOpen={isResetPassModalOpen}
        onClose={() => setIsResetPassModalOpen(false)}
        title="Reset Employee Portal Password"
      >
        {resetPassStaff && (
          <div className="space-y-4">
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-3">
              <KeyRound className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300">
                <p className="font-bold text-white mb-0.5">Resetting Password for {resetPassStaff.name}</p>
                <p className="text-[11px] text-slate-400">
                  Assigned Email: <span className="font-mono text-amber-300">{resetPassStaff.email}</span>
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">New Password</label>
              <Input
                type="text"
                value={generatedPass}
                onChange={(e) => setGeneratedPass(e.target.value)}
                className="font-mono font-bold text-amber-400"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setIsResetPassModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="brand" size="sm" onClick={handleConfirmResetPassword} icon={<KeyRound className="w-3.5 h-3.5" />}>
                Apply Password
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Raw Material Inventory Modal */}
      <Modal
        isOpen={isAddInventoryModalOpen}
        onClose={() => setIsAddInventoryModalOpen(false)}
        title="Add Raw Material / Stock Item 📦"
      >
        <div className="space-y-4">
          <Input
            label="Raw Material / Item Name *"
            placeholder="e.g. Organic Extra Virgin Olive Oil, Gin, Wagyu"
            value={newInventory.name}
            onChange={(e) => setNewInventory({ ...newInventory, name: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Inventory Division *</label>
              <select
                value={newInventory.station}
                onChange={(e) => setNewInventory({ ...newInventory, station: e.target.value as 'KITCHEN' | 'BAR' })}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs font-bold text-slate-100 focus:outline-none focus:border-rose-500"
              >
                <option value="KITCHEN">👨‍🍳 Kitchen Inventory</option>
                <option value="BAR">🍸 Bar Inventory</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Category *</label>
              <select
                value={newInventory.category}
                onChange={(e) => setNewInventory({ ...newInventory, category: e.target.value })}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                <option value="Meat & Poultry">Meat & Poultry</option>
                <option value="Dairy & Cheese">Dairy & Cheese</option>
                <option value="Oils & Condiments">Oils & Condiments</option>
                <option value="Grains & Flour">Grains & Flour</option>
                <option value="Produce & Herbs">Produce & Herbs</option>
                <option value="Beverages & Wine">Beverages & Wine</option>
                <option value="Spirits & Mixers">Spirits & Mixers</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Stock Quantity *"
              type="number"
              value={newInventory.quantity}
              onChange={(e) => setNewInventory({ ...newInventory, quantity: e.target.value })}
            />
            <Input
              label="Min Alert Level"
              type="number"
              value={newInventory.minThreshold}
              onChange={(e) => setNewInventory({ ...newInventory, minThreshold: e.target.value })}
            />
            <Input
              label={`Unit Cost (${getCurrencySymbol(theme.currency || 'INR (₹)')}) *`}
              type="number"
              placeholder="150.00"
              value={newInventory.costPerUnit}
              onChange={(e) => setNewInventory({ ...newInventory, costPerUnit: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Select Active Supplier</label>
              <select
                value={newInventory.supplierId}
                onChange={(e) => {
                  const sId = e.target.value;
                  const s = suppliers.find((x) => x.id === sId);
                  setNewInventory({
                    ...newInventory,
                    supplierId: sId,
                    supplierName: s?.name || '',
                    supplierContact: s?.phone || '',
                  });
                }}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                <option value="">-- Pick Active Vendor --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.supplyCategory || 'Vendor'})
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Storage Location"
              placeholder="Cold Storage #1 / Bar Cellar"
              value={newInventory.storageLocation}
              onChange={(e) => setNewInventory({ ...newInventory, storageLocation: e.target.value })}
            />
          </div>

          <Button variant="brand" className="w-full mt-2" onClick={handleAddInventory}>
            Add Item to Inventory
          </Button>
        </div>
      </Modal>

      {/* Register Supplier Modal */}
      <Modal
        isOpen={isAddSupplierModalOpen}
        onClose={() => setIsAddSupplierModalOpen(false)}
        title="Register New Vendor & Supplier 🏢"
      >
        <div className="space-y-4 text-xs">
          <Input
            label="Supplier Company Name *"
            placeholder="e.g. Ayaan Food Industry, Apex Beverages Co."
            value={newSupplier.name}
            onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Contact Person / Rep"
              placeholder="e.g. Ayaan Ahmad"
              value={newSupplier.contactPerson}
              onChange={(e) => setNewSupplier({ ...newSupplier, contactPerson: e.target.value })}
            />

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Supply Category</label>
              <select
                value={newSupplier.supplyCategory}
                onChange={(e) => setNewSupplier({ ...newSupplier, supplyCategory: e.target.value })}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                <option value="Dairy & Cheese">Dairy & Cheese</option>
                <option value="Produce & Veggies">Produce & Veggies</option>
                <option value="Spirits & Wines">Spirits & Wines</option>
                <option value="Meat & Poultry">Meat & Poultry</option>
                <option value="Bakery & Flour">Bakery & Flour</option>
                <option value="General Pantry">General Pantry</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Phone Number"
              placeholder="+91 98765-43210"
              value={newSupplier.phone}
              onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })}
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="supply@vendor.com"
              value={newSupplier.email}
              onChange={(e) => setNewSupplier({ ...newSupplier, email: e.target.value })}
            />
          </div>

          <Input
            label="Warehouse Address"
            placeholder="Warehouse #4, Industrial Zone"
            value={newSupplier.address}
            onChange={(e) => setNewSupplier({ ...newSupplier, address: e.target.value })}
          />

          <Button variant="brand" className="w-full mt-2" onClick={handleAddSupplier}>
            Save Supplier & Add to Registry
          </Button>
        </div>
      </Modal>

      {/* Multi-Restaurant & Branch Selector Modal */}
      <Modal
        isOpen={isOutletModalOpen}
        onClose={() => setIsOutletModalOpen(false)}
        title="Multi-Restaurant & Branch Portfolio"
      >
        <div className="space-y-4">
          <div className="p-3 bg-[#12151b] border border-[#1e232e] rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Store className="w-5 h-5 text-rose-400" />
              <div>
                <p className="text-xs font-bold text-white">Active Organization Outlets</p>
                <p className="text-[11px] text-slate-400">Switch context to manage a different restaurant location</p>
              </div>
            </div>
            <Button
              variant="brand"
              size="sm"
              onClick={() => setIsAddBranchModalOpen(true)}
              icon={<Plus className="w-3.5 h-3.5" />}
              className="text-xs shrink-0"
            >
              Add New Branch
            </Button>
          </div>

          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {allMyRestaurants.map((r) => {
              const isActive = r.id === currentRestaurant?.id;
              return (
                <div
                  key={r.id}
                  onClick={() => !isActive && handleSwitchRestaurant(r.id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isActive
                      ? 'bg-rose-500/10 border-rose-500/50 shadow-md ring-1 ring-rose-500/30'
                      : 'bg-[#12151b] border-[#1e232e] hover:border-slate-700 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={r.theme?.logo || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=150&auto=format&fit=crop&q=80'}
                      alt={r.name}
                      className="w-11 h-11 rounded-2xl object-cover border border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-white truncate">{r.name}</h4>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-rose-500 text-white shrink-0">
                            CURRENT
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                          {r.branchName || r.city || 'Flagship'}
                        </span>
                        <span>•</span>
                        <span className="text-amber-400 font-mono font-semibold">{r.cuisine}</span>
                      </p>
                      <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-400 font-mono">
                        <span>{r.tablesCount || 12} Tables</span>
                        <span>•</span>
                        <span className="text-emerald-400 font-bold">{r.activeOrdersCount || 0} Active Orders</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {isActive ? (
                      <Badge variant="success">Active OS</Badge>
                    ) : (
                      <Button variant="outline" size="sm" className="text-xs">
                        Switch Context
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Add New Restaurant Branch Modal */}
      <Modal
        isOpen={isAddBranchModalOpen}
        onClose={() => setIsAddBranchModalOpen(false)}
        title="Register New Restaurant Branch Outlet"
      >
        <div className="space-y-4">
          <div className="p-3 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl flex items-center gap-3">
            <GitBranch className="w-5 h-5 text-indigo-400 shrink-0" />
            <div className="text-xs text-slate-300">
              <p className="font-bold text-white mb-0.5">Multi-Location Branch Multi-Tenancy</p>
              <p className="text-[11px] text-slate-400">
                This will provision an isolated POS queue, KDS kitchen display, floor plan, and staff roster linked under your primary account.
              </p>
            </div>
          </div>

          <Input
            label="Branch / Restaurant Name *"
            placeholder="e.g. Lumière Bistro - Uptown Branch"
            value={newBranchData.name}
            onChange={(e) => setNewBranchData({ ...newBranchData, name: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Branch Tag / Location"
              placeholder="e.g. Uptown San Francisco"
              value={newBranchData.branchName}
              onChange={(e) => setNewBranchData({ ...newBranchData, branchName: e.target.value })}
            />
            <Input
              label="City Location"
              placeholder="e.g. San Francisco"
              value={newBranchData.city}
              onChange={(e) => setNewBranchData({ ...newBranchData, city: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Street Address"
              placeholder="1200 Market Street"
              value={newBranchData.address}
              onChange={(e) => setNewBranchData({ ...newBranchData, address: e.target.value })}
            />
            <Input
              label="Contact Phone"
              placeholder="+1 555-0188"
              value={newBranchData.phone}
              onChange={(e) => setNewBranchData({ ...newBranchData, phone: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">Cuisine Focus</label>
            <Input
              placeholder="e.g. Modern French & Tapas"
              value={newBranchData.cuisine}
              onChange={(e) => setNewBranchData({ ...newBranchData, cuisine: e.target.value })}
            />
          </div>

          <Button variant="brand" className="w-full mt-2" onClick={handleCreateBranch}>
            Deploy New Branch Outlet
          </Button>
        </div>
      </Modal>

      {/* Modal 1: Create New Table */}
      <Modal
        isOpen={isCreateTableModalOpen}
        onClose={() => setIsCreateTableModalOpen(false)}
        title="Create Floor Plan Table"
      >
        <div className="space-y-4">
          <Input
            label="Table Number / Label *"
            placeholder="e.g. Table 09 or Terrace B1"
            value={newTableData.tableNumber}
            onChange={(e) => setNewTableData({ ...newTableData, tableNumber: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Seating Capacity *"
              type="number"
              placeholder="4"
              value={newTableData.capacity}
              onChange={(e) => setNewTableData({ ...newTableData, capacity: e.target.value })}
            />

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Dining Section</label>
              <select
                value={newTableData.section}
                onChange={(e) => setNewTableData({ ...newTableData, section: e.target.value })}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                <option value="Main Hall">Main Hall</option>
                <option value="Patio Deck">Patio Deck</option>
                <option value="Rooftop">Rooftop Lounge / Terrace</option>
                <option value="VIP Lounge">VIP Lounge</option>
                <option value="Garden Court">Garden Court</option>
                <option value="Bar Counter">Bar Counter</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">Table Shape</label>
              <select
                value={newTableData.shape}
                onChange={(e: any) => setNewTableData({ ...newTableData, shape: e.target.value })}
                className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
              >
                <option value="RECTANGLE">Rectangle</option>
                <option value="SQUARE">Square</option>
                <option value="ROUND">Round</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                id="isVipCheck"
                checked={newTableData.isVip}
                onChange={(e) => setNewTableData({ ...newTableData, isVip: e.target.checked })}
                className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
              />
              <label htmlFor="isVipCheck" className="text-xs font-bold text-slate-200 cursor-pointer">
                Flag as VIP Table ⭐
              </label>
            </div>
          </div>

          <Button
            variant="brand"
            className="w-full mt-2"
            onClick={handleCreateTable}
            disabled={isCreatingTable}
            icon={<Plus className="w-4 h-4" />}
          >
            {isCreatingTable ? 'Creating...' : 'Create Table & Generate QR'}
          </Button>
        </div>
      </Modal>

      {/* Modal 2: Edit Table Modal */}
      <Modal
        isOpen={isEditTableModalOpen}
        onClose={() => setIsEditTableModalOpen(false)}
        title={`Edit ${editingTable?.tableNumber || 'Table'}`}
      >
        {editingTable && (
          <div className="space-y-4">
            <Input
              label="Table Number / Name *"
              value={editingTable.tableNumber}
              onChange={(e) => setEditingTable({ ...editingTable, tableNumber: e.target.value })}
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Capacity (Seats) *"
                type="number"
                value={editingTable.capacity}
                onChange={(e) => setEditingTable({ ...editingTable, capacity: parseInt(e.target.value) || 4 })}
              />

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Section</label>
                <select
                  value={editingTable.section || 'Main Hall'}
                  onChange={(e) => setEditingTable({ ...editingTable, section: e.target.value })}
                  className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
                >
                  <option value="Main Hall">Main Hall</option>
                  <option value="Patio Deck">Patio Deck</option>
                  <option value="Rooftop">Rooftop Lounge / Terrace</option>
                  <option value="VIP Lounge">VIP Lounge</option>
                  <option value="Garden Court">Garden Court</option>
                  <option value="Bar Counter">Bar Counter</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Table Shape</label>
                <select
                  value={editingTable.shape || 'RECTANGLE'}
                  onChange={(e: any) => setEditingTable({ ...editingTable, shape: e.target.value })}
                  className="w-full px-3 py-2 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-rose-500"
                >
                  <option value="RECTANGLE">Rectangle</option>
                  <option value="SQUARE">Square</option>
                  <option value="ROUND">Round</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-6">
                <input
                  type="checkbox"
                  id="editIsVipCheck"
                  checked={editingTable.isVip || false}
                  onChange={(e) => setEditingTable({ ...editingTable, isVip: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
                <label htmlFor="editIsVipCheck" className="text-xs font-bold text-slate-200 cursor-pointer">
                  VIP Table Flag ⭐
                </label>
              </div>
            </div>

            <Button variant="brand" className="w-full mt-2" onClick={handleUpdateTableDetails}>
              Save Table Changes
            </Button>
          </div>
        )}
      </Modal>

      {/* Modal 3: Merge Tables for Gathering */}
      <Modal
        isOpen={isMergeTablesModalOpen}
        onClose={() => setIsMergeTablesModalOpen(false)}
        title="Merge Tables for Large Gathering / Event"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-300">
            Select 2 or more tables to combine into a unified merged seating layout.
            Notifications will be broadcasted to Kitchen, Waiters, and Manager terminals.
          </p>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            <label className="text-xs font-bold text-slate-300">Select Tables to Merge:</label>
            {tables.map((t) => {
              const isSelected = selectedTableIdsForMerge.includes(t.id);
              return (
                <div
                  key={t.id}
                  onClick={() => {
                    if (isSelected) {
                      setSelectedTableIdsForMerge((prev) => prev.filter((id) => id !== t.id));
                    } else {
                      setSelectedTableIdsForMerge((prev) => [...prev, t.id]);
                    }
                  }}
                  className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-amber-500/20 border-amber-500/80 text-white font-bold'
                      : 'bg-[#12151b] border-[#1e232e] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      readOnly
                      className="w-4 h-4 accent-amber-500 rounded"
                    />
                    <div>
                      <p className="text-xs font-bold text-white">{t.tableNumber}</p>
                      <p className="text-[10px] text-slate-400">{t.section} • {t.capacity} Seats</p>
                    </div>
                  </div>
                  <Badge variant={t.status === 'AVAILABLE' ? 'success' : 'outline'}>{t.status}</Badge>
                </div>
              );
            })}
          </div>

          <Input
            label="Custom Merged Group Label (Optional)"
            placeholder="e.g. Executive Banquet (Table 07 + Table 08)"
            value={customMergeLabel}
            onChange={(e) => setCustomMergeLabel(e.target.value)}
          />

          <div className="p-3 bg-[#12151b] border border-[#1e232e] rounded-xl text-xs flex justify-between font-mono">
            <span className="text-slate-400">Selected Count:</span>
            <span className="font-bold text-amber-400">{selectedTableIdsForMerge.length} Tables</span>
          </div>

          <Button
            variant="brand"
            className="w-full mt-2"
            onClick={handleMergeTables}
            disabled={selectedTableIdsForMerge.length < 2}
            icon={<Link className="w-4 h-4" />}
          >
            Confirm & Merge Selected Tables
          </Button>
        </div>
      </Modal>

      {/* Modal 4: Reserve Table Modal */}
      <Modal
        isOpen={isReserveTableModalOpen}
        onClose={() => setIsReserveTableModalOpen(false)}
        title={`Reserve ${tableToReserve?.tableNumber || 'Table'} for Guest`}
      >
        <div className="space-y-4">
          <Input
            label="Reserved Guest Name *"
            placeholder="e.g. Dr. Harrison Vance"
            value={reservationForm.reservedForName}
            onChange={(e) => setReservationForm({ ...reservationForm, reservedForName: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Contact Phone"
              placeholder="(555) 234-5678"
              value={reservationForm.reservedForPhone}
              onChange={(e) => setReservationForm({ ...reservationForm, reservedForPhone: e.target.value })}
            />

            <Input
              label="Reservation Time *"
              placeholder="e.g. 7:30 PM"
              value={reservationForm.reservationTime}
              onChange={(e) => setReservationForm({ ...reservationForm, reservationTime: e.target.value })}
            />
          </div>

          <Input
            label="Expected Party Size *"
            type="number"
            value={reservationForm.partySize}
            onChange={(e) => setReservationForm({ ...reservationForm, partySize: e.target.value })}
          />

          <Input
            label="Special Requests / Notes"
            placeholder="e.g. Quiet window corner, celebrating 10th anniversary"
            value={reservationForm.notes}
            onChange={(e) => setReservationForm({ ...reservationForm, notes: e.target.value })}
          />

          <Button variant="brand" className="w-full mt-2" onClick={handleReserveTable} icon={<Calendar className="w-4 h-4" />}>
            Lock Table & Save Reservation
          </Button>
        </div>
      </Modal>

      {/* Manage Menu Categories Modal */}
      <Modal
        isOpen={isManageCategoriesModalOpen}
        onClose={() => {
          setIsManageCategoriesModalOpen(false);
          setEditingCategory(null);
          setDeletingCategory(null);
        }}
        title="Manage Menu Categories (Add, Edit, Delete)"
      >
        <div className="space-y-5">
          {/* Mode Switcher */}
          <div className="flex items-center justify-between p-1 bg-[#0a0c10] rounded-xl border border-[#1e232e]">
            <button
              onClick={() => setCategoryModalMode('FOOD')}
              className={`w-1/2 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                categoryModalMode === 'FOOD'
                  ? 'bg-rose-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" /> Food Categories ({foodCategories.length})
            </button>

            <button
              onClick={() => setCategoryModalMode('BAR')}
              className={`w-1/2 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                categoryModalMode === 'BAR'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wine className="w-3.5 h-3.5" /> Bar Categories ({barCategories.length})
            </button>
          </div>

          {/* Add Category Input Box */}
          <div className="p-3 bg-[#12151b] border border-[#1e232e] rounded-xl space-y-2">
            <label className="text-xs font-semibold text-slate-300">
              Add New {categoryModalMode === 'FOOD' ? 'Food' : 'Bar'} Category Name
            </label>
            <div className="flex items-center gap-2">
              <Input
                placeholder={categoryModalMode === 'FOOD' ? 'e.g. Seafood, Tacos, Vegan Delights...' : 'e.g. Craft Beer, Single Malt, Cocktails...'}
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
              />
              <Button
                variant="brand"
                size="sm"
                onClick={handleAddCategory}
                className={categoryModalMode === 'BAR' ? 'bg-purple-600 hover:bg-purple-500 font-bold shrink-0' : 'shrink-0'}
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                Add
              </Button>
            </div>
          </div>

          {/* Categories List */}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            <h4 className="text-xs font-mono font-bold text-slate-400 uppercase">Existing Categories</h4>
            {(categoryModalMode === 'FOOD' ? foodCategories : barCategories).length === 0 ? (
              <p className="text-xs text-slate-500 italic p-3 text-center">No custom categories created yet.</p>
            ) : (
              (categoryModalMode === 'FOOD' ? foodCategories : barCategories).map((cat) => {
                const itemCount = menuItems.filter(
                  (i) => i.categoryId === cat.id || i.categoryId === cat.name || i.barCategory === cat.name
                ).length;

                const isEditingThis = editingCategory?.id === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between p-3 bg-[#12151b] border border-[#1e232e]/80 rounded-xl text-xs"
                  >
                    {isEditingThis ? (
                      <div className="flex items-center gap-2 flex-1 mr-2">
                        <Input
                          value={editingCategory.name}
                          onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                          className="text-xs"
                        />
                        <Button variant="brand" size="sm" onClick={handleUpdateCategory} icon={<Save className="w-3.5 h-3.5" />} className="bg-emerald-600 hover:bg-emerald-500">
                          Save
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setEditingCategory(null)}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">{cat.name}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-400 border border-slate-700">
                            {itemCount} {itemCount === 1 ? 'item' : 'items'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingCategory({ id: cat.id, name: cat.name })}
                            className="text-slate-400 hover:text-amber-300 px-2 py-1 text-xs"
                            icon={<Edit className="w-3.5 h-3.5" />}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setDeletingCategory({ id: cat.id, name: cat.name, type: categoryModalMode });
                            }}
                            className="text-slate-500 hover:text-rose-400 px-2 py-1 text-xs"
                            icon={<Trash2 className="w-3.5 h-3.5" />}
                          >
                            Delete
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Modal>

      {/* Delete Category Confirmation Modal */}
      <Modal
        isOpen={!!deletingCategory}
        onClose={() => setDeletingCategory(null)}
        title="Confirm Category Deletion"
      >
        {deletingCategory && (
          <div className="space-y-4">
            <div className="p-4 bg-rose-950/40 border border-rose-800/50 rounded-2xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-rose-200 text-sm">Delete Category "{deletingCategory.name}"?</h4>
                <p className="text-xs text-rose-300/80 mt-1">
                  This will permanently remove the category. Any items assigned to this category will remain in your catalog.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setDeletingCategory(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleDeleteCategory} icon={<Trash2 className="w-3.5 h-3.5" />}>
                Delete Category
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Bill Details Modal for Owner / Cashier */}
      <Modal
        isOpen={!!selectedBillDetails}
        onClose={() => setSelectedBillDetails(null)}
        title={selectedBillDetails ? `Tax Invoice · ${selectedBillDetails.tableNumber || 'Bill'}` : 'Tax Invoice'}
        description={
          selectedBillDetails
            ? `${selectedBillDetails.invoiceNumber || selectedBillDetails.id} · ${new Date(selectedBillDetails.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} at ${new Date(selectedBillDetails.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            : ''
        }
        maxWidth="lg"
      >
        {selectedBillDetails && (
          <div className="space-y-4 text-xs font-sans printable-receipt">
            {/* 1. Status & Table Info Strip */}
            <div className="flex items-center justify-between gap-3 p-3 bg-white/[0.03] border border-white/[0.06] rounded-xl text-xs">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white font-mono font-bold">
                  {selectedBillDetails.tableNumber}
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Session #{String(selectedBillDetails.tableSessionId).slice(-6)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/[0.04] text-slate-400 border border-white/[0.06]">
                  {(selectedBillDetails.paymentMethod || 'CASH').toUpperCase()}
                </span>
                {selectedBillDetails.paymentStatus === 'PAID' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-mono font-semibold">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" /> PAID
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px] font-mono font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" /> UNPAID
                  </span>
                )}
              </div>
            </div>

            {/* 2. Itemized Breakdown & Summary Card */}
            <div className="bg-[#0c0e14] border border-white/[0.08] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-400 pb-2 border-b border-white/[0.06]">
                <span>Ordered Items</span>
                <span>Amount</span>
              </div>

              <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                {selectedBillDetails.items.map((i, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-[10px] font-mono font-bold text-slate-300 shrink-0">
                        {i.quantity}×
                      </span>
                      <span className="font-medium text-white truncate">{i.name}</span>
                      {i.station === 'BAR' && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/15 border border-purple-500/30 text-purple-300 font-mono shrink-0">
                          BAR
                        </span>
                      )}
                      {i.station === 'HOOKAH' && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono shrink-0">
                          HOOKAH
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-bold text-slate-200 shrink-0">
                      {formatCurrency(i.totalPrice, theme.currency || 'INR (₹)')}
                    </span>
                  </div>
                ))}
              </div>

              {/* Calculations Breakdown */}
              <div className="pt-3 border-t border-white/[0.06] space-y-1.5 text-xs font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span className="text-slate-200">{formatCurrency(selectedBillDetails.subtotal, theme.currency || 'INR (₹)')}</span>
                </div>

                {(selectedBillDetails.discountAmount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Discount ({selectedBillDetails.discountPercentage || 0}%)</span>
                    <span>-{formatCurrency(selectedBillDetails.discountAmount, theme.currency || 'INR (₹)')}</span>
                  </div>
                )}

                {(selectedBillDetails.serviceChargeAmount || 0) > 0 && (
                  <div className="flex justify-between text-amber-400">
                    <span>Service Charge ({selectedBillDetails.serviceChargePercentage || 0}%)</span>
                    <span>{formatCurrency(selectedBillDetails.serviceChargeAmount, theme.currency || 'INR (₹)')}</span>
                  </div>
                )}

                {selectedBillDetails.taxBreakdown && selectedBillDetails.taxBreakdown.length > 0 ? (
                  selectedBillDetails.taxBreakdown.map((t, idx) => {
                    const cleanName = (t.name || t.taxName || 'GST').replace(/\s*\(\d+%\)/g, '').trim();
                    const rate = t.rate || t.taxRate || 0;
                    return (
                      <div key={idx} className="flex justify-between text-slate-400">
                        <span>{cleanName} ({rate}%{t.isInclusive ? ' Incl.' : ''})</span>
                        <span className="text-slate-200">{formatCurrency(t.amount || t.taxAmount || 0, theme.currency || 'INR (₹)')}</span>
                      </div>
                    );
                  })
                ) : (
                  <div className="flex justify-between text-slate-400">
                    <span>GST / Taxes</span>
                    <span className="text-slate-200">{formatCurrency(selectedBillDetails.taxAmount, theme.currency || 'INR (₹)')}</span>
                  </div>
                )}

                {selectedBillDetails.roundOffAmount && selectedBillDetails.roundOffAmount !== 0 ? (
                  <div className="flex justify-between text-slate-400">
                    <span>Round Off</span>
                    <span className="text-slate-200">{formatCurrency(selectedBillDetails.roundOffAmount, theme.currency || 'INR (₹)')}</span>
                  </div>
                ) : null}

                {/* Grand Total Row */}
                <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    {selectedBillDetails.paymentStatus === 'PAID' ? 'Total Paid' : 'Total Payable'}
                  </span>
                  <span className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-emerald-400">
                    {formatCurrency(selectedBillDetails.grandTotal, theme.currency || 'INR (₹)')}
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Dynamic UPI Payment Card (For Unpaid Bills) */}
            {selectedBillDetails.paymentStatus !== 'PAID' && (selectedBillDetails.paymentQrPayload || selectedBillDetails.qrDataUrl || currentRestaurant?.upiId) && (
              <div className="bg-[#0c0e14] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                      Dynamic UPI Payment QR
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    Exact: {formatCurrency(selectedBillDetails.grandTotal, theme.currency || 'INR (₹)')}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/[0.02] border border-white/[0.06] p-3.5 rounded-xl">
                  {/* QR Box */}
                  <div className="w-28 h-28 bg-white p-2 rounded-2xl flex items-center justify-center shrink-0 shadow-lg">
                    {selectedBillDetails.qrDataUrl ? (
                      <img src={selectedBillDetails.qrDataUrl} alt="Bill UPI QR" className="w-full h-full object-contain" />
                    ) : selectedBillDetails.paymentQrPayload ? (
                      <QRCodeSVG value={selectedBillDetails.paymentQrPayload} size={96} level="M" />
                    ) : (
                      <QRCodeSVG
                        value={`upi://pay?pa=${encodeURIComponent((currentRestaurant?.upiId || '').trim() || `${(currentRestaurant?.slug || currentRestaurant?.name || 'thestart').toLowerCase().replace(/[^a-z0-9]/g, '') || 'dinely.pos'}@icici`)}&pn=${encodeURIComponent(currentRestaurant?.upiMerchantName || currentRestaurant?.name || 'Restaurant')}&am=${selectedBillDetails.grandTotal.toFixed(2)}&cu=INR`}
                        size={96}
                        level="M"
                      />
                    )}
                  </div>

                  {/* Payment Details & Actions */}
                  <div className="flex-1 min-w-0 space-y-2 text-xs w-full">
                    <div className="text-[11px] text-slate-300">
                      Scan with <strong className="text-white">GPay</strong>, <strong className="text-white">PhonePe</strong>, <strong className="text-white">Paytm</strong>, or any UPI app.
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center gap-2">
                      <span>Gateway: {selectedBillDetails.paymentGateway || 'DIRECT_UPI'}</span>
                      <span>•</span>
                      <span className="text-emerald-400 font-bold">{formatCurrency(selectedBillDetails.grandTotal, theme.currency || 'INR (₹)')}</span>
                    </div>

                    <div className="pt-1 flex items-center gap-2 no-print print:hidden">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
                            const statusData = await api.reconcileBillPayment(restId, selectedBillDetails.id);
                            if (statusData.isPaid) {
                              addToast('success', 'Payment Verified!', 'Bill is marked PAID and settled.');
                              await loadData();
                              setSelectedBillDetails(null);
                            } else {
                              addToast('info', 'Payment Pending', statusData.reconciliationMessage || 'Payment not yet confirmed by gateway.');
                            }
                          } catch (e: any) {
                            addToast('warning', 'Reconciliation', e.message || 'Payment still pending.');
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-slate-200 border border-white/[0.08] flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Check Status</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
                            const qrRes = await api.generateBillPaymentQr(restId, selectedBillDetails.id);
                            if (qrRes?.bill) {
                              setSelectedBillDetails(qrRes.bill);
                              addToast('success', 'Dynamic QR Refreshed', 'New UPI payment request generated.');
                            }
                          } catch (e: any) {
                            addToast('danger', 'QR Error', e.message);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-400 hover:text-white border border-white/[0.06] flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Refresh QR</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Paid Verification Banner */}
            {selectedBillDetails.paymentStatus === 'PAID' && (
              <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-emerald-300">Payment Settled & Verified</div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                    Settled via {(selectedBillDetails.paymentMethod || 'CASH').toUpperCase()} • Full payment confirmed.
                  </div>
                </div>
              </div>
            )}

            {/* 4. Action Buttons Footer */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5 no-print print:hidden">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={() => window.print()}
                  variant="outline"
                  size="sm"
                  className="text-xs font-medium border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 flex items-center gap-1.5"
                  title="Print standard A4/A6 receipt"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>Print Bill</span>
                </Button>

                <Button
                  type="button"
                  onClick={async () => {
                    try {
                      const restId = currentRestaurant?.id || api.getCurrentRestaurantId() || '';
                      const res = await api.printBillInvoice(restId, selectedBillDetails.id);
                      if (res.success) {
                        addToast('success', 'Thermal Print Dispatched', res.message || 'Receipt sent to thermal printer.');
                        if (res.connectionType === 'BROWSER') {
                          window.print();
                        }
                      } else {
                        addToast('danger', 'Print Failed', res.message || 'Thermal printer error.');
                      }
                    } catch (e: any) {
                      addToast('danger', 'Print Error', e.message || 'Could not print thermal receipt.');
                    }
                  }}
                  variant="outline"
                  size="sm"
                  className="text-xs font-medium border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 flex items-center gap-1.5"
                  title="Send to thermal receipt printer"
                >
                  <Receipt className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Thermal Print</span>
                </Button>

                <button
                  type="button"
                  onClick={() => downloadDigitalReceiptPNG(selectedBillDetails, currentRestaurant?.legalName || currentRestaurant?.name || theme.restaurantName || 'Restaurant')}
                  className="p-2 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white transition-all cursor-pointer"
                  title="Download Tax Invoice PNG"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                {selectedBillDetails.paymentStatus !== 'PAID' && (
                  <Button
                    type="button"
                    onClick={() => {
                      setPaymentBillModal(selectedBillDetails);
                      setPaymentMethodInput('CASH');
                      setSelectedBillDetails(null);
                    }}
                    size="sm"
                    className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-950/40 active:scale-95 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Record Payment</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedBillDetails(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Payment Recording Modal */}
      <Modal
        isOpen={!!paymentBillModal}
        onClose={() => setPaymentBillModal(null)}
        title="Record Bill Payment 💳"
      >
        {paymentBillModal && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-[#0a0c10] rounded-2xl border border-[#1e232e] text-center space-y-1">
              <span className="text-[10px] text-slate-400 uppercase font-mono tracking-wider">Settlement Amount</span>
              <p className="text-3xl font-black text-emerald-400 font-mono">
                {formatCurrency(paymentBillModal.grandTotal, theme.currency || 'INR (₹)')}
              </p>
              <p className="text-slate-400 font-mono text-[11px]">
                Table {paymentBillModal.tableNumber} • {paymentBillModal.invoiceNumber || paymentBillModal.id}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">Select Payment Method</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['CASH', 'UPI', 'CARD', 'OTHER'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethodInput(method)}
                      className={`p-2.5 rounded-xl border text-center font-bold font-mono transition-all text-xs cursor-pointer ${
                        paymentMethodInput === method
                          ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg'
                          : 'bg-[#0a0c10] border-[#1e232e] text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Verified By (Staff / Cashier Name)</label>
                <input
                  type="text"
                  value={paymentVerifiedByInput}
                  onChange={(e) => setPaymentVerifiedByInput(e.target.value)}
                  placeholder="Manager / Cashier Name"
                  className="w-full px-3 py-2 bg-[#0a0c10] border border-[#1e232e] rounded-xl text-slate-200 focus:outline-none focus:border-emerald-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Transaction / Reference ID (Optional)</label>
                <input
                  type="text"
                  value={paymentRefInput}
                  onChange={(e) => setPaymentRefInput(e.target.value)}
                  placeholder="e.g. UPI Ref #439281982 or POS Slip #128"
                  className="w-full px-3 py-2 bg-[#0a0c10] border border-[#1e232e] rounded-xl text-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setPaymentBillModal(null)}
                className="border-[#1e232e] text-slate-400"
              >
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  try {
                    const updated = await api.markBillPayment(
                      currentRestaurant?.id || api.getCurrentRestaurantId() || '',
                      paymentBillModal.id,
                      paymentMethodInput,
                      paymentVerifiedByInput || 'Staff',
                      paymentRefInput || undefined,
                      {
                        autoCloseTable: true,
                        tableNumber: paymentBillModal.tableNumber,
                        tableSessionId: paymentBillModal.tableSessionId,
                      }
                    );
                    if (paymentBillModal.tableNumber) {
                      setTables((prev) =>
                        prev.map((t) =>
                          matchTableNumber(t.tableNumber, paymentBillModal.tableNumber)
                            ? { ...t, status: 'AVAILABLE', isOccupied: false, activeSessionId: undefined }
                            : t
                        )
                      );
                      setActiveSessions((prev) =>
                        prev.filter((s) => !matchTableNumber(s.tableNumber, paymentBillModal.tableNumber))
                      );
                    }
                    addToast('success', 'Payment Recorded & Table Closed 🎉', `₹${updated.grandTotal.toFixed(2)} marked PAID via ${updated.paymentMethod} and table reset to AVAILABLE.`);
                    setPaymentBillModal(null);
                    setPaymentRefInput('');
                    await loadData();
                  } catch (err: any) {
                    addToast('error', 'Payment Error', err.message || 'Failed to record payment');
                  }
                }}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5"
              >
                Confirm & Record Payment ✅
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
