import type {
  Order,
  OrderItem,
  OrderStatus,
  Restaurant,
  MenuCategory,
  MenuItem,
  Table,
  Employee,
  InventoryItem,
  Supplier,
  AuditLog,
  User,
  AuthTokens,
  CustomerRequest,
  WaiterNotification,
  PlatformNotification,
  BarCategory,
  BarMenuItem,
  TableSession,
  BusinessDay,
  FulfillmentTicket,
  Bill,
  BusinessType,
  RestaurantLifecycleStatus,
  ThemeConfig,
  PaymentMethod,
  BillingConfig,
  Tax,
  AdminStats,
  AdminOrder,
  Organization,
  AdminApplication,
  AdminRestaurant,
  RestaurantTerminal,
  WeddingEvent,
  EventTable,
  PublicWeddingEventResponse,
  EventAssistanceRequest,
  EventAssistanceRequestItem,
  EventAssistanceStatus,
  EventAssistanceSummary,
  RestaurantPrinter,
  PrintJobResponse,
} from '../types';

import {
  delay,
  getProductionOrigin,
  PortalScope,
  SESSION_KEYS,
  TOKEN_KEYS,
  DATABASE_STORAGE_KEY,
  getPortalScopeFromPath,
  getApiBaseUrl,
  normalizeOrder,
  GLOBAL_MULTI_TENANT_RESTAURANTS,
  GLOBAL_MULTI_TENANT_CATEGORIES,
  GLOBAL_MULTI_TENANT_MENU_ITEMS,
  GLOBAL_MULTI_TENANT_TABLES,
} from './core/helpers';

import { realtimeBus } from './realtime';
import { BaseApiClient } from './core/baseClient';
import { AuthClient } from './domains/authClient';
import { AdminClient } from './domains/adminClient';
import { OrderClient } from './domains/orderClient';
import { BillingClient } from './domains/billingClient';
import { CustomerClient } from './domains/customerClient';
import { WeddingClient } from './domains/weddingClient';
import { RestaurantClient } from './domains/restaurantClient';

// Re-export core helpers, types, and bus for backwards compatibility
export {
  delay,
  getProductionOrigin,
  SESSION_KEYS,
  TOKEN_KEYS,
  DATABASE_STORAGE_KEY,
  getPortalScopeFromPath,
  getApiBaseUrl,
  normalizeOrder,
  GLOBAL_MULTI_TENANT_RESTAURANTS,
  GLOBAL_MULTI_TENANT_CATEGORIES,
  GLOBAL_MULTI_TENANT_MENU_ITEMS,
  GLOBAL_MULTI_TENANT_TABLES,
  realtimeBus,
  BaseApiClient,
  AuthClient,
  AdminClient,
  OrderClient,
  BillingClient,
  CustomerClient,
  RestaurantClient,
  WeddingClient,
};

export type { PortalScope };

/**
 * Unified API Client for Dinely Frontend.
 *
 * Implements the Composition Facade pattern:
 * - Domain operations are modularized under specialized domain clients (`auth`, `admin`, `restaurant`, `orderClient`, `billing`, `customer`).
 * - Exposes top-level backward-compatible delegates so existing UI components continue functioning seamlessly.
 */
export class DinelyApiClient extends BaseApiClient {
  public readonly auth: AuthClient;
  public readonly admin: AdminClient;
  public readonly restaurant: RestaurantClient;
  public readonly orderClient: OrderClient;
  public readonly billing: BillingClient;
  public readonly customer: CustomerClient;
  public readonly weddings: WeddingClient;

  constructor() {
    super();
    this.auth = new AuthClient(this);
    this.admin = new AdminClient(this);
    this.restaurant = new RestaurantClient(this);
    this.orderClient = new OrderClient(this);
    this.billing = new BillingClient(this);
    this.customer = new CustomerClient(this);
    this.weddings = new WeddingClient(this);
  }

  // ==========================================
  // AUTH DOMAIN DELEGATES
  // ==========================================
  async checkUserExists(email: string): Promise<boolean> {
    return this.auth.checkUserExists(email);
  }

  async registerOwner(data: { name: string; email: string; phone?: string; password?: string }): Promise<{ user: User; tokens: AuthTokens }> {
    return this.auth.registerOwner(data);
  }

  async loginOwner(email: string, password?: string): Promise<{ user: User; tokens: AuthTokens; restaurant?: Restaurant | null }> {
    return this.auth.loginOwner(email, password);
  }

  async authenticateWithGoogle(googleData: {
    googleUid: string;
    email: string;
    name: string;
    photoURL?: string;
    idToken?: string;
  }) {
    return this.auth.authenticateWithGoogle(googleData);
  }

  async loginPlatformAdmin(email: string, password?: string): Promise<{ user: User; tokens: AuthTokens }> {
    return this.auth.loginPlatformAdmin(email, password);
  }

  async loginStaffTerminal(role: 'KITCHEN' | 'WAITER' | 'BAR' | 'INVENTORY', identifier: string, password?: string) {
    return this.auth.loginStaffTerminal(role, identifier, password);
  }

  async loginKitchen(identifier: string, password?: string) {
    return this.auth.loginKitchen(identifier, password);
  }

  async loginWaiter(identifier: string, password?: string, restaurantId?: string) {
    return this.auth.loginWaiter(identifier, password);
  }

  async loginBar(identifier: string, password?: string) {
    return this.auth.loginBar(identifier, password);
  }

  async loginInventory(identifier: string, password?: string) {
    return this.auth.loginInventory(identifier, password);
  }

  async loginKitchenTerminal(accessPin: string, restaurantId?: string): Promise<any> {
    return this.auth.loginKitchenTerminal(accessPin, restaurantId);
  }

  async loginBarTerminal(accessPin: string, restaurantId?: string): Promise<any> {
    return this.auth.loginBarTerminal(accessPin, restaurantId);
  }

  async loginCartTerminal(accessPin: string, restaurantId?: string): Promise<any> {
    return this.auth.loginCartTerminal(accessPin, restaurantId);
  }

  async loginInventoryTerminal(accessPin: string, restaurantId?: string): Promise<any> {
    return this.auth.loginInventoryTerminal(accessPin, restaurantId);
  }

  async loginStaff(username: string, password?: string) {
    return this.auth.loginStaff(username, password);
  }

  async logout(scope?: PortalScope): Promise<void> {
    return this.auth.logout(scope);
  }

  async verifyOwnerEmail(email: string, code?: string) {
    return this.auth.verifyOwnerEmail(email, code);
  }

  // ==========================================
  // PLATFORM ADMIN DOMAIN DELEGATES
  // ==========================================
  async purgePlatformDemoData(): Promise<any> {
    return this.admin.purgePlatformDemoData();
  }

  async getPlatformStats(): Promise<AdminStats> {
    return this.admin.getPlatformStats();
  }

  async getPlatformOrders(): Promise<AdminOrder[]> {
    return this.admin.getPlatformOrders();
  }

  async getOrganizations(): Promise<Organization[]> {
    return this.admin.getOrganizations();
  }

  async getPlatformApplications(statusFilter?: string): Promise<AdminApplication[]> {
    return this.admin.getPlatformApplications(statusFilter);
  }

  async getPendingRestaurants(): Promise<AdminRestaurant[]> {
    return this.admin.getPendingRestaurants();
  }

  async getAllRestaurants(): Promise<AdminRestaurant[]> {
    return this.admin.getAllRestaurants();
  }

  async getPlatformRestaurants(): Promise<AdminRestaurant[]> {
    return this.admin.getPlatformRestaurants();
  }

  async approveRestaurant(restaurantId: string) {
    return this.admin.approveRestaurant(restaurantId);
  }

  async rejectRestaurant(restaurantId: string, reason?: string) {
    return this.admin.rejectRestaurant(restaurantId, reason);
  }

  async requestChangesRestaurant(restaurantId: string, reason: string) {
    return this.admin.requestChangesRestaurant(restaurantId, reason);
  }

  async dismissRestaurant(restaurantId: string, reason?: string) {
    return this.admin.dismissRestaurant(restaurantId, reason);
  }

  async suspendRestaurant(restaurantId: string, reason?: string) {
    return this.admin.suspendRestaurant(restaurantId, reason);
  }

  async activateRestaurant(restaurantId: string) {
    return this.admin.activateRestaurant(restaurantId);
  }

  async reactivateRestaurant(restaurantId: string) {
    return this.admin.reactivateRestaurant(restaurantId);
  }

  async deactivateRestaurant(restaurantId: string, reason = 'Deactivated by Admin') {
    return this.admin.deactivateRestaurant(restaurantId, reason);
  }

  async deleteRestaurant(restaurantId: string, reason = 'Permanently soft-deleted by Platform Admin') {
    return this.admin.deleteRestaurant(restaurantId, reason);
  }

  async sendReminder(restaurantId: string, reminderType: string, customMessage?: string) {
    return this.admin.sendReminder(restaurantId, reminderType, customMessage);
  }

  async markNotificationRead(notifId: string) {
    return this.admin.markNotificationRead(notifId);
  }

  async getPlatformNotifications(role: 'PLATFORM_ADMIN' | 'RESTAURANT_OWNER', restaurantId?: string) {
    return this.admin.getPlatformNotifications(role, restaurantId);
  }

  async getAuditLogs() {
    return this.admin.getAuditLogs();
  }

  // ==========================================
  // RESTAURANT DOMAIN DELEGATES
  // ==========================================
  async getRestaurants(): Promise<Restaurant[]> {
    return this.restaurant.getRestaurants();
  }

  async getOwnerRestaurants(ownerEmail?: string, ownerUid?: string): Promise<Restaurant[]> {
    return this.restaurant.getOwnerRestaurants(ownerEmail, ownerUid);
  }

  async getOwnedRestaurants(ownerEmail?: string, ownerUid?: string): Promise<Restaurant[]> {
    return this.restaurant.getOwnedRestaurants(ownerEmail, ownerUid);
  }

  async getHubBusinesses(ownerEmail?: string, ownerUid?: string): Promise<any[]> {
    return this.restaurant.getHubBusinesses(ownerEmail, ownerUid);
  }

  async suspendOwnerRestaurant(restaurantId: string, reason?: string) {
    return this.restaurant.suspendOwnerRestaurant(restaurantId, reason);
  }

  async reactivateOwnerRestaurant(restaurantId: string) {
    return this.restaurant.reactivateOwnerRestaurant(restaurantId);
  }

  async deleteOwnerRestaurant(restaurantId: string, reason?: string) {
    return this.restaurant.deleteOwnerRestaurant(restaurantId, reason);
  }

  async createRestaurantForOwner(restData: {
    name: string;
    cuisine?: string;
    ownerEmail?: string;
    branchName?: string;
    city?: string;
    address?: string;
    phone?: string;
    businessType?: BusinessType;
    [key: string]: any;
  }): Promise<Restaurant> {
    return this.restaurant.createRestaurantForOwner(restData as any);
  }

  purgeDemoDataForRestaurant(restaurantId: string) {
    return this.restaurant.purgeDemoDataForRestaurant(restaurantId);
  }

  async submitRestaurantLaunch(setupData: any) {
    return this.restaurant.submitRestaurantLaunch(setupData);
  }

  async resubmitRestaurantLaunch(restaurantId: string) {
    return this.restaurant.resubmitRestaurantLaunch(restaurantId);
  }

  async createNewBranchOutlet(data: { name: string; branchName: string; city: string; address: string; phone: string; cuisine: string }) {
    return this.restaurant.createNewBranchOutlet(data);
  }

  async switchActiveRestaurant(restaurantId: string): Promise<Restaurant | null> {
    return this.restaurant.switchActiveRestaurant(restaurantId);
  }

  async getWorkspaceModules(restaurantId?: string) {
    return this.restaurant.getWorkspaceModules(restaurantId);
  }

  async updateWorkspaceModules(
    restaurantId: string,
    enabledModules: string[],
    moduleFlags?: any
  ) {
    return this.restaurant.updateWorkspaceModules(restaurantId, enabledModules, moduleFlags);
  }

  async syncRestaurantToBackend(rest: Restaurant) {
    return this.restaurant.syncRestaurantToBackend(rest);
  }

  async getRestaurantDetails(restaurantId?: string) {
    return this.restaurant.getRestaurantDetails(restaurantId);
  }

  async resolveRestaurantBySlug(slug: string): Promise<Restaurant | null> {
    return this.restaurant.resolveRestaurantBySlug(slug);
  }

  async resolveRestaurantFromHostname(hostname?: string): Promise<Restaurant | null> {
    return this.restaurant.resolveRestaurantFromHostname(hostname);
  }

  async updateRestaurantDetails(restaurantId: string, updates: Partial<Restaurant>) {
    return this.restaurant.updateRestaurantDetails(restaurantId, updates);
  }

  async updateRestaurantTheme(restaurantId: string, theme: ThemeConfig) {
    return this.restaurant.updateRestaurantTheme(restaurantId, theme);
  }

  async getTables(restaurantId?: string): Promise<Table[]> {
    return this.restaurant.getTables(restaurantId);
  }

  async createTable(tableData: Partial<Table>): Promise<Table> {
    return this.restaurant.createTable(tableData);
  }

  async updateTable(tableId: string, updates: Partial<Table>): Promise<Table | null> {
    return this.restaurant.updateTable(tableId, updates);
  }

  async deleteTable(tableId: string, restaurantId?: string): Promise<boolean> {
    return this.restaurant.deleteTable(tableId, restaurantId);
  }

  async mergeTables(tableIds: string[], customLabel?: string) {
    return this.restaurant.mergeTables(tableIds, customLabel);
  }

  async unmergeTables(tableIds: string[]) {
    return this.restaurant.unmergeTables(tableIds);
  }

  async reserveTable(tableId: string, details: { reservedForName: string; reservedForPhone?: string; reservationTime: string; partySize: number; notes?: string }) {
    return this.restaurant.reserveTable(tableId, details);
  }

  async cancelTableReservation(tableId: string) {
    return this.restaurant.cancelTableReservation(tableId);
  }

  async checkInReservedTable(tableId: string) {
    return this.restaurant.checkInReservedTable(tableId);
  }

  async updateTableStatus(tableId: string, status: any, updatedBy?: any) {
    return this.restaurant.updateTableStatus(tableId, status, updatedBy);
  }

  async getActiveTableSessions(restaurantId?: string): Promise<TableSession[]> {
    return this.restaurant.getActiveTableSessions(restaurantId);
  }

  async getOrCreateTableSession(restaurantId?: string, tableId?: string, tableNumber?: string): Promise<TableSession | null> {
    return this.restaurant.getOrCreateTableSession(restaurantId, tableId, tableNumber);
  }

  async closeTableSession(
    arg1: string | { restaurantId?: string; tableId?: string; tableNumber?: string; waiterName?: string; tableSessionId?: string; force?: boolean; scope?: any },
    arg2?: string,
    arg3?: string,
    arg4?: string
  ) {
    return this.restaurant.closeTableSession(arg1, arg2, arg3, arg4);
  }

  // ==========================================
  // TERMINAL DOMAIN DELEGATES
  // ==========================================
  async getTerminals(restaurantId?: string): Promise<RestaurantTerminal[]> {
    return this.restaurant.getTerminals(restaurantId);
  }

  async addTerminal(terminalData: {
    name: string;
    terminalCode?: string;
    terminalType?: string;
    deviceInfo?: string;
    pairingCode?: string;
    status?: string;
    restaurantId?: string;
  }): Promise<RestaurantTerminal> {
    return this.restaurant.addTerminal(terminalData);
  }

  async updateTerminal(
    terminalId: string,
    updates: Partial<RestaurantTerminal>,
    restaurantId?: string
  ): Promise<RestaurantTerminal> {
    return this.restaurant.updateTerminal(terminalId, updates, restaurantId);
  }

  async deleteTerminal(terminalId: string, restaurantId?: string): Promise<void> {
    return this.restaurant.deleteTerminal(terminalId, restaurantId);
  }

  // ==========================================
  // WEDDINGS & EVENTS DOMAIN DELEGATES
  // ==========================================
  async getEvents(restaurantId?: string): Promise<WeddingEvent[]> {
    return this.restaurant.getEvents(restaurantId);
  }

  async getEvent(eventId: string, restaurantId?: string): Promise<WeddingEvent> {
    return this.restaurant.getEvent(eventId, restaurantId);
  }

  async createEvent(
    eventData: Partial<WeddingEvent> & { title: string; eventDate: string; tableCount?: number },
    restaurantId?: string
  ): Promise<WeddingEvent> {
    return this.restaurant.createEvent(eventData, restaurantId);
  }

  async updateEvent(
    eventId: string,
    updates: Partial<WeddingEvent>,
    restaurantId?: string
  ): Promise<WeddingEvent> {
    return this.restaurant.updateEvent(eventId, updates, restaurantId);
  }

  async deleteEvent(eventId: string, restaurantId?: string): Promise<{ success: boolean }> {
    return this.restaurant.deleteEvent(eventId, restaurantId);
  }

  async toggleEventOrdering(eventId: string, restaurantId?: string): Promise<{ isOrderingOpen: boolean }> {
    return this.restaurant.toggleEventOrdering(eventId, restaurantId);
  }

  async extendEventServicePeriod(
    eventId: string,
    extensionData: { extensionMinutes?: number; newEndDatetimeUtc?: string; newEndDate?: string; newEndTime?: string; reason?: string },
    restaurantId?: string
  ): Promise<WeddingEvent> {
    return this.restaurant.extendEventServicePeriod(eventId, extensionData, restaurantId);
  }

  async getEventTables(eventId: string, restaurantId?: string): Promise<EventTable[]> {
    return this.restaurant.getEventTables(eventId, restaurantId);
  }

  async addEventTable(
    eventId: string,
    tableData: { tableNumber: string; tableLabel?: string; capacity?: number },
    restaurantId?: string
  ): Promise<EventTable> {
    return this.restaurant.addEventTable(eventId, tableData, restaurantId);
  }

  async createEventTable(
    eventId: string,
    tableData: { tableNumber: string; tableLabel?: string; capacity?: number },
    restaurantId?: string
  ): Promise<EventTable> {
    return this.restaurant.addEventTable(eventId, tableData, restaurantId);
  }

  async updateEventTable(
    eventId: string,
    tableId: string,
    updates: { tableNumber?: string; tableLabel?: string; capacity?: number; isActive?: boolean },
    restaurantId?: string
  ): Promise<EventTable> {
    return this.restaurant.updateEventTable(eventId, tableId, updates, restaurantId);
  }

  async deleteEventTable(
    eventId: string,
    tableId: string,
    restaurantId?: string
  ): Promise<{ success: boolean }> {
    return this.restaurant.deleteEventTable(eventId, tableId, restaurantId);
  }

  async getEventOrders(eventId: string, restaurantId?: string): Promise<Order[]> {
    return this.restaurant.getEventOrders(eventId, restaurantId);
  }

  async getEventReadiness(eventId: string, restaurantId?: string): Promise<any> {
    return this.restaurant.getEventReadiness(eventId, restaurantId);
  }

  async getPublicEvent(eventId: string, table?: string): Promise<PublicWeddingEventResponse> {
    return this.restaurant.getPublicEvent(eventId, table);
  }

  async requestTableAssistance(
    eventId: string,
    payload: {
      tableNumber: string;
      tableId?: string;
      items: EventAssistanceRequestItem[];
      guestName?: string;
      guestNote?: string;
      idempotencyKey?: string;
    }
  ): Promise<EventAssistanceRequest> {
    return this.restaurant.requestTableAssistance(eventId, payload);
  }

  async getAssistanceRequestStatus(eventId: string, requestId: string): Promise<EventAssistanceRequest> {
    return this.restaurant.getAssistanceRequestStatus(eventId, requestId);
  }

  async getTableAssistanceRequests(eventId: string, table: string): Promise<EventAssistanceRequest[]> {
    return this.restaurant.getTableAssistanceRequests(eventId, table);
  }

  async getEventAssistanceRequests(
    restaurantId: string,
    eventId: string,
    statusFilter?: string
  ): Promise<{ summary: EventAssistanceSummary; requests: EventAssistanceRequest[] }> {
    return this.restaurant.getEventAssistanceRequests(restaurantId, eventId, statusFilter);
  }

  async updateEventAssistanceStatus(
    restaurantId: string,
    eventId: string,
    requestId: string,
    payload: {
      status: EventAssistanceStatus;
      staffName?: string;
      assignedStaffName?: string;
    }
  ): Promise<EventAssistanceRequest> {
    return this.restaurant.updateEventAssistanceStatus(restaurantId, eventId, requestId, payload);
  }

  async getWeddingEvents(restaurantId?: string): Promise<WeddingEvent[]> {
    return this.getEvents(restaurantId);
  }

  async getWeddingTables(restaurantId: string, eventId: string): Promise<EventTable[]> {
    return this.getEventTables(eventId, restaurantId);
  }

  async updateWeddingEvent(
    eventId: string,
    updates: Partial<WeddingEvent>,
    restaurantId?: string
  ): Promise<WeddingEvent> {
    return this.updateEvent(eventId, updates, restaurantId);
  }

  async seedSampleMenu(restaurantId?: string): Promise<MenuItem[]> {
    return this.restaurant.seedSampleMenu(restaurantId);
  }

  async getCategories(restaurantId?: string): Promise<MenuCategory[]> {
    return this.restaurant.getCategories(restaurantId);
  }

  async createCategory(catData: Partial<MenuCategory>): Promise<MenuCategory> {
    return this.restaurant.createCategory(catData);
  }

  async addCategory(data: { restaurantId?: string; name: string; icon?: string }) {
    return this.restaurant.addCategory(data);
  }

  async updateCategory(id: string, updates: Partial<MenuCategory>) {
    return this.restaurant.updateCategory(id, updates);
  }

  async deleteCategory(id: string) {
    return this.restaurant.deleteCategory(id);
  }

  async toggleCategoryStatus(id: string) {
    return this.restaurant.toggleCategoryStatus(id);
  }

  async getMenuItems(restaurantId?: string): Promise<MenuItem[]> {
    return this.restaurant.getMenuItems(restaurantId);
  }

  async addMenuItem(itemData: Partial<MenuItem>) {
    return this.restaurant.addMenuItem(itemData);
  }

  async createMenuItem(itemData: Partial<MenuItem>): Promise<MenuItem> {
    return this.restaurant.createMenuItem(itemData);
  }

  async updateMenuItem(itemId: string, updates: Partial<MenuItem>) {
    return this.restaurant.updateMenuItem(itemId, updates);
  }

  async deleteMenuItem(itemId: string, restaurantId?: string) {
    return this.restaurant.deleteMenuItem(itemId, restaurantId);
  }

  async duplicateMenuItem(itemId: string) {
    return this.restaurant.duplicateMenuItem(itemId);
  }

  async uploadImage(restaurantId: string, file: File | Blob, category: 'menu' | 'branding' | 'cover' = 'menu') {
    return this.restaurant.uploadImage(restaurantId, file, category);
  }

  async toggleMenuItemAvailability(itemId: string, restaurantId?: string, currentStatus?: boolean) {
    return this.restaurant.toggleMenuItemAvailability(itemId, restaurantId, currentStatus);
  }

  // Global Menu Library
  async getMenuLibrary(params?: any) {
    return this.restaurant.getMenuLibrary(params);
  }

  async getMenuLibraryItem(itemId: string) {
    return this.restaurant.getMenuLibraryItem(itemId);
  }

  async generateDescription(payload: any) {
    return this.restaurant.generateDescription(payload);
  }

  async getDescriptionTemplates() {
    return this.restaurant.getDescriptionTemplates();
  }

  async addLibraryItemsToMenu(restaurantId: string, items: any[]) {
    return this.restaurant.addLibraryItemsToMenu(restaurantId, items);
  }

  async getBarCategories(restaurantId?: string) {
    return this.restaurant.getBarCategories(restaurantId);
  }

  async addBarCategory(data: { restaurantId?: string; name: string; isEnabled?: boolean }) {
    return this.restaurant.addBarCategory(data);
  }

  async updateBarCategory(id: string, updates: Partial<BarCategory>) {
    return this.restaurant.updateBarCategory(id, updates);
  }

  async deleteBarCategory(id: string) {
    return this.restaurant.deleteBarCategory(id);
  }

  async toggleBarCategoryStatus(id: string) {
    return this.restaurant.toggleBarCategoryStatus(id);
  }

  async getBarMenuItems(restaurantId?: string) {
    return this.restaurant.getBarMenuItems(restaurantId);
  }

  async addBarMenuItem(itemData: Partial<BarMenuItem>) {
    return this.restaurant.addBarMenuItem(itemData);
  }

  async updateBarMenuItem(itemId: string, updates: Partial<BarMenuItem>) {
    return this.restaurant.updateBarMenuItem(itemId, updates);
  }

  async duplicateBarMenuItem(itemId: string) {
    return this.restaurant.duplicateBarMenuItem(itemId);
  }

  async toggleBarMenuItemAvailability(itemId: string) {
    return this.restaurant.toggleBarMenuItemAvailability(itemId);
  }

  async deleteBarMenuItem(itemId: string) {
    return this.restaurant.deleteBarMenuItem(itemId);
  }

  async bulkImportBarMenuItems(restaurantId: string, items: Partial<BarMenuItem>[]) {
    return this.restaurant.bulkImportBarMenuItems(restaurantId, items);
  }

  async getEmployees(restaurantId?: string): Promise<Employee[]> {
    return this.restaurant.getEmployees(restaurantId);
  }

  async addEmployee(empData: Partial<Employee>): Promise<Employee> {
    return this.restaurant.addEmployee(empData);
  }

  async updateEmployee(empId: string, updates: Partial<Employee>) {
    return this.restaurant.updateEmployee(empId, updates);
  }

  async toggleEmployeeAccountStatus(empId: string) {
    return this.restaurant.toggleEmployeeAccountStatus(empId);
  }

  async resetEmployeePassword(empId: string, customPass?: string) {
    return this.restaurant.resetEmployeePassword(empId, customPass);
  }

  async deleteEmployee(empId: string) {
    return this.restaurant.deleteEmployee(empId);
  }

  async updateEmployeeStatus(empId: string, status: any) {
    return this.restaurant.updateEmployeeStatus(empId, status);
  }

  async getSuppliers(restaurantId?: string): Promise<Supplier[]> {
    return this.restaurant.getSuppliers(restaurantId);
  }

  async addSupplier(supData: Partial<Supplier>): Promise<Supplier> {
    return this.restaurant.addSupplier(supData);
  }

  async deleteSupplier(supplierId: string): Promise<void> {
    return this.restaurant.deleteSupplier(supplierId);
  }

  async getInventory(restaurantId?: string): Promise<InventoryItem[]> {
    return this.restaurant.getInventory(restaurantId);
  }

  async addInventoryItem(invData: Partial<InventoryItem>): Promise<InventoryItem> {
    return this.restaurant.addInventoryItem(invData);
  }

  async updateInventoryQuantity(itemId: string, delta: number) {
    return this.restaurant.updateInventoryQuantity(itemId, delta);
  }

  async deleteInventoryItem(itemId: string) {
    return this.restaurant.deleteInventoryItem(itemId);
  }

  async getCurrentBusinessDay(restaurantId?: string): Promise<BusinessDay | null> {
    return this.restaurant.getCurrentBusinessDay(restaurantId);
  }

  async getBusinessDayPrecheck(restaurantId?: string) {
    return this.restaurant.getBusinessDayPrecheck(restaurantId);
  }

  async openBusinessDay(restaurantId?: string, openedBy?: string, businessDate?: string) {
    return this.restaurant.openBusinessDay(restaurantId, openedBy, businessDate);
  }

  async closeBusinessDay(
    restaurantId?: string,
    closedBy?: string,
    options?: any
  ) {
    return this.restaurant.closeBusinessDay(restaurantId, closedBy, options);
  }

  async syncAndAdvanceBusinessDay(restaurantId?: string) {
    return this.restaurant.syncAndAdvanceBusinessDay(restaurantId);
  }

  async getBusinessDayHistory(restaurantId?: string): Promise<BusinessDay[]> {
    return this.restaurant.getBusinessDayHistory(restaurantId);
  }

  async getBusinessDayOrders(restaurantId?: string, dayId?: string): Promise<Order[]> {
    return this.restaurant.getBusinessDayOrders(restaurantId, dayId);
  }

  async getBusinessDayDetail(restaurantId?: string, dayId?: string): Promise<BusinessDay | null> {
    return this.restaurant.getBusinessDayDetail(restaurantId, dayId);
  }

  async createOrganization(orgData: any) {
    return this.restaurant.createOrganization(orgData);
  }

  // ==========================================
  // ORDERS DOMAIN DELEGATES
  // ==========================================
  async getOrders(
    restaurantId?: string,
    options?: { station?: 'KITCHEN' | 'BAR' | 'HOOKAH' | string; activeOnly?: boolean; businessDayId?: string; eventId?: string; excludeEvents?: boolean }
  ): Promise<Order[]> {
    return this.orderClient.getOrders(restaurantId, options);
  }

  async getCustomerOrders(restaurantId?: string, tableId?: string, tableSessionId?: string): Promise<Order[]> {
    return this.orderClient.getCustomerOrders(restaurantId, tableId, tableSessionId);
  }

  async getOrderById(orderId: string): Promise<Order | null> {
    return this.orderClient.getOrderById(orderId);
  }

  async getFulfillmentTickets(restaurantId?: string, station?: 'KITCHEN' | 'BAR') {
    return this.orderClient.getFulfillmentTickets(restaurantId, station);
  }

  async updateFulfillmentTicketStatus(
    ticketId: string,
    status: any,
    station?: any
  ) {
    return this.orderClient.updateFulfillmentTicketStatus(ticketId, status, station);
  }

  async createOrder(orderData: Partial<Order>): Promise<Order> {
    return this.orderClient.createOrder(orderData);
  }

  async lookupOrderPickupCode(restaurantId: string, code: string): Promise<Order> {
    return this.orderClient.lookupOrderPickupCode(restaurantId, code);
  }

  async redeemOrderPickupCode(restaurantId: string, code: string, redeemedBy?: string, force?: boolean): Promise<Order> {
    return this.orderClient.redeemOrderPickupCode(restaurantId, code, redeemedBy, force);
  }

  async createCustomerOrder(orderData: any) {
    return this.orderClient.createCustomerOrder(orderData);
  }

  async acceptOrder(orderId: string, prepTime: number) {
    return this.orderClient.acceptOrder(orderId, prepTime);
  }

  async updateOrderETA(orderId: string, deltaOrMins: number, reason?: string, note?: string) {
    return this.orderClient.updateOrderETA(orderId, deltaOrMins, reason, note);
  }

  async toggleOrderTimer(orderId: string) {
    return this.orderClient.toggleOrderTimer(orderId);
  }

  async markOrderReady(orderId: string) {
    return this.orderClient.markOrderReady(orderId);
  }

  async requestWaiter(orderId: string, station: string = 'KITCHEN', notes?: string) {
    return this.orderClient.requestWaiter(orderId, station, notes);
  }

  async collectOrder(orderId: string, station?: string, waiterName?: string) {
    return this.orderClient.collectOrder(orderId, station, waiterName);
  }

  async deliverOrder(orderId: string, station?: string, waiterName?: string) {
    return this.orderClient.deliverOrder(orderId, station, waiterName);
  }

  async updateOrderStatus(orderId: string, status: any) {
    return this.orderClient.updateOrderStatus(orderId, status);
  }

  async dispatchDeliveryOrderToKitchen(orderId: string) {
    return this.orderClient.dispatchDeliveryOrderToKitchen(orderId);
  }

  async rejectDeliveryOrder(orderId: string, reason?: string) {
    return this.orderClient.rejectDeliveryOrder(orderId, reason);
  }

  async getDeliverySettings(restaurantId: string) {
    return this.orderClient.getDeliverySettings(restaurantId);
  }

  async updateDeliverySettings(restaurantId: string, settings: any) {
    return this.orderClient.updateDeliverySettings(restaurantId, settings);
  }

  async updateDeliveryLocation(
    orderId: string,
    loc: { latitude: number; longitude: number; accuracy?: number; address?: string; liveLocationEnabled?: boolean }
  ) {
    return this.orderClient.updateDeliveryLocation(orderId, loc);
  }

  async markRiderPaymentReceived(orderId: string, paymentMethod: 'CASH' | 'UPI' = 'UPI') {
    return this.orderClient.markRiderPaymentReceived(orderId, paymentMethod);
  }

  async updateKitchenStatus(
    orderId: string,
    status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COMPLETED',
    scope?: any,
    options?: { estimatedPrepTimeMinutes?: number; etaTargetTimestamp?: string }
  ) {
    return this.orderClient.updateKitchenStatus(orderId, status, scope, options);
  }

  async updateBarStatus(
    orderId: string,
    status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COMPLETED',
    scope?: any,
    options?: { estimatedPrepTimeMinutes?: number; etaTargetTimestamp?: string }
  ) {
    return this.orderClient.updateBarStatus(orderId, status, scope, options);
  }

  async updateHookahStatus(
    orderId: string,
    status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'COMPLETED',
    scope?: any,
    options?: { estimatedPrepTimeMinutes?: number; etaTargetTimestamp?: string }
  ) {
    return this.orderClient.updateHookahStatus(orderId, status, scope, options);
  }

  async getKitchenAnalytics(restaurantId?: string) {
    return this.orderClient.getKitchenAnalytics(restaurantId);
  }

  async getSmartETARecommendation(itemNames?: any) {
    return this.orderClient.getSmartETARecommendation(itemNames);
  }

  async getBarAnalytics(restaurantId?: string) {
    return this.orderClient.getBarAnalytics(restaurantId);
  }

  // ==========================================
  // BILLING DOMAIN DELEGATES
  // ==========================================
  async getRunningTableBill(restaurantId?: string, tableNumber?: string, targetSessionId?: string): Promise<Bill | null> {
    return this.billing.getRunningTableBill(restaurantId, tableNumber, targetSessionId);
  }

  async requestTableBill(restaurantId?: string, tableNumber?: string, targetSessionId?: string, paymentMethod: PaymentMethod = 'UPI'): Promise<Bill | null> {
    return this.billing.requestTableBill(restaurantId, tableNumber, targetSessionId, paymentMethod);
  }

  async recordBillPayment(billId: string, paymentMethod: PaymentMethod = 'CASH'): Promise<Bill | null> {
    return this.billing.recordBillPayment(billId, paymentMethod);
  }

  async closeTableSessionAndGenerateBill(
    sessionId: string,
    waiterName?: string,
    paymentMethod?: PaymentMethod
  ): Promise<{ session: TableSession | null; bill: Bill | null }> {
    return this.billing.closeTableSessionAndGenerateBill(sessionId, waiterName, paymentMethod);
  }

  async getBillingConfig(restaurantId?: string): Promise<BillingConfig> {
    return this.billing.getBillingConfig(restaurantId);
  }

  async updateBillingConfig(restaurantId: string, config: Partial<BillingConfig>): Promise<BillingConfig> {
    return this.billing.updateBillingConfig(restaurantId, config);
  }

  async uploadUpiQrImage(restaurantId: string, qrDataUrl: string, merchantName?: string, upiId?: string) {
    return this.billing.uploadUpiQrImage(restaurantId, qrDataUrl, merchantName, upiId);
  }

  async calculateTableBill(
    restaurantId: string,
    payload: { tableNumber: string; sessionId?: string; tipAmount?: number; discountAmount?: number; taxRate?: number }
  ) {
    return this.billing.calculateTableBill(restaurantId, payload);
  }

  async generateTableInvoice(
    restaurantId: string,
    payload: {
      tableNumber: string;
      tableId?: string;
      tableSessionId?: string;
      sessionId?: string;
      tipAmount?: number;
      discountAmount?: number;
      discountPercentage?: number;
      serviceChargePercentage?: number;
      taxRate?: number;
      paymentMethod?: string;
      waiterName?: string;
      customerName?: string;
      customerPhone?: string;
      orderType?: string;
      [key: string]: any;
    }
  ) {
    return this.billing.generateTableInvoice(restaurantId, payload);
  }

  async markBillPayment(
    restaurantId: string,
    billId: string,
    paymentMethod: PaymentMethod = 'CASH',
    verifiedBy: string = 'Staff',
    paymentReference?: string,
    options?: { autoCloseTable?: boolean; tableNumber?: string; tableSessionId?: string }
  ): Promise<Bill> {
    return this.billing.markBillPayment(restaurantId, billId, paymentMethod, verifiedBy, paymentReference, options);
  }

  async getWaiterSnapshot(restaurantId?: string) {
    return this.restaurant.getWaiterSnapshot(restaurantId);
  }

  async reportCustomerPayment(restaurantId: string, billId: string, details?: any): Promise<any> {
    return this.billing.reportCustomerPayment(restaurantId, billId, details);
  }

  async closeTableSettlement(restaurantId: string, billId: string, closedBy: string = 'Staff') {
    return this.billing.closeTableSettlement(restaurantId, billId, closedBy);
  }

  async getBills(restaurantId?: string, statusFilter?: string, paymentStatus?: string, tableNumber?: string): Promise<Bill[]> {
    return this.billing.getBills(restaurantId, statusFilter, paymentStatus, tableNumber);
  }

  async getBillingStats(restaurantId?: string) {
    return this.billing.getBillingStats(restaurantId);
  }

  async getTaxes(restaurantId?: string): Promise<Tax[]> {
    return this.billing.getTaxes(restaurantId);
  }

  async createTax(restaurantId: string, taxData: Partial<Tax>): Promise<Tax> {
    return this.billing.createTax(restaurantId, taxData);
  }

  async updateTax(restaurantId: string, taxId: string, updates: Partial<Tax>): Promise<Tax> {
    return this.billing.updateTax(restaurantId, taxId, updates);
  }

  async activateTax(restaurantId: string, taxId: string): Promise<Tax> {
    return this.billing.activateTax(restaurantId, taxId);
  }

  async deactivateTax(restaurantId: string, taxId: string): Promise<Tax> {
    return this.billing.deactivateTax(restaurantId, taxId);
  }

  async calculateTaxes(restaurantId: string, items: any[], orderType: string = 'DINE_IN') {
    return this.billing.calculateTaxes(restaurantId, items, orderType);
  }

  // ==========================================
  // PRINTER & PAYMENT DOMAIN DELEGATES
  // ==========================================
  async getPrinters(restaurantId?: string): Promise<RestaurantPrinter[]> {
    return this.billing.getPrinters(restaurantId);
  }

  async createPrinter(restaurantId: string, printerData: Partial<RestaurantPrinter>): Promise<RestaurantPrinter> {
    return this.billing.createPrinter(restaurantId, printerData);
  }

  async updatePrinter(restaurantId: string, printerId: string, updates: Partial<RestaurantPrinter>): Promise<RestaurantPrinter> {
    return this.billing.updatePrinter(restaurantId, printerId, updates);
  }

  async deletePrinter(restaurantId: string, printerId: string): Promise<boolean> {
    return this.billing.deletePrinter(restaurantId, printerId);
  }

  async testPrint(restaurantId: string, printerId: string): Promise<PrintJobResponse> {
    return this.billing.testPrint(restaurantId, printerId);
  }

  async printBillInvoice(restaurantId: string, billId: string, printerId?: string, copies?: number): Promise<PrintJobResponse> {
    return this.billing.printBillInvoice(restaurantId, billId, printerId, copies);
  }

  async generateBillPaymentQr(restaurantId: string, billId: string, gateway?: string) {
    return this.billing.generateBillPaymentQr(restaurantId, billId, gateway);
  }

  async getBillPaymentStatus(restaurantId: string, billId: string) {
    return this.billing.getBillPaymentStatus(restaurantId, billId);
  }

  async reconcileBillPayment(restaurantId: string, billId: string) {
    return this.billing.reconcileBillPayment(restaurantId, billId);
  }

  // ==========================================
  // CUSTOMER DOMAIN DELEGATES
  // ==========================================
  async getWaiterNotifications(restaurantId?: string): Promise<WaiterNotification[]> {
    return this.customer.getWaiterNotifications(restaurantId);
  }

  async createCustomerRequest(data: {
    restaurantId?: string;
    tableId?: string;
    tableNumber: string;
    type?: 'CALL_WAITER' | 'REQUEST_BILL' | 'SERVICE' | string;
    requestType?: string;
    customTitle?: string;
    message?: string;
    customerNotes?: string;
    notes?: string;
    priority?: string;
    tableSessionId?: string;
    [key: string]: any;
  }) {
    return this.customer.createCustomerRequest(data);
  }

  async getCustomerRequests(restaurantId?: string, statusFilter?: string, activeOnly?: boolean): Promise<CustomerRequest[]> {
    return this.customer.getCustomerRequests(restaurantId, statusFilter, activeOnly);
  }

  async updateCustomerRequest(requestId: string, statusVal: string, waiterName?: string): Promise<CustomerRequest> {
    return this.customer.updateCustomerRequest(requestId, statusVal, waiterName);
  }

  async requestBill(tableNumber: string, restaurantId?: string, tableId?: string, tableSessionId?: string) {
    return this.customer.requestBill(tableNumber, restaurantId, tableId, tableSessionId);
  }

  async callWaiter(tableNumber: string, reason: string, restaurantId?: string) {
    return this.customer.callWaiter(tableNumber, reason, restaurantId);
  }

  async acceptCustomerRequest(reqId: string, waiterName?: string) {
    return this.customer.acceptCustomerRequest(reqId, waiterName);
  }

  async rejectCustomerRequest(reqId: string, waiterName?: string) {
    return this.customer.rejectCustomerRequest(reqId, waiterName);
  }

  async updateCustomerRequestStatus(reqId: string, status: any, waiterName?: string) {
    return this.customer.updateCustomerRequestStatus(reqId, status, waiterName);
  }

  async transferCustomerRequest(reqId: string, newWaiterId: string) {
    return this.customer.transferCustomerRequest(reqId, newWaiterId);
  }

  async sendWaiterBroadcast(message: string, senderId?: string) {
    return this.customer.sendWaiterBroadcast(message, senderId);
  }

  async markAllNotificationsRead() {
    return this.customer.markAllNotificationsRead();
  }

  // ==========================================
  // WEDDINGS & EVENTS DOMAIN DELEGATES
  // ==========================================
  async submitWeddingRequest(data: any) {
    return this.weddings.submitWeddingRequest(data);
  }

  async getWeddingRequestStatus(requestId: string, email?: string) {
    return this.weddings.getWeddingRequestStatus(requestId, email);
  }

  async getWeddingApplicantStatus(email?: string, restaurantId?: string) {
    return this.weddings.getWeddingApplicantStatus(email, restaurantId);
  }

  async getAdminWeddingRequests(status?: string, search?: string) {
    return this.weddings.getAdminWeddingRequests(status, search);
  }

  async getAdminWeddingRequestDetail(requestId: string) {
    return this.weddings.getAdminWeddingRequestDetail(requestId);
  }

  async approveAdminWeddingRequest(requestId: string, cateringRestaurantId: string, reviewNotes?: string) {
    return this.weddings.approveAdminWeddingRequest(requestId, cateringRestaurantId, reviewNotes);
  }

  async rejectAdminWeddingRequest(requestId: string, reason: string) {
    return this.weddings.rejectAdminWeddingRequest(requestId, reason);
  }

  async updateAdminWeddingRequestNotes(requestId: string, notes: string) {
    return this.weddings.updateAdminWeddingRequestNotes(requestId, notes);
  }

  async getMyWeddingWorkspaces(email?: string) {
    return this.weddings.getMyWeddingWorkspaces(email);
  }

  async getWeddingWorkspaceDetail(workspaceId: string, email?: string) {
    return this.weddings.getWeddingWorkspaceDetail(workspaceId, email);
  }

  async updateWeddingWorkspaceEvent(workspaceId: string, updates: any, email?: string) {
    return this.weddings.updateWeddingWorkspaceEvent(workspaceId, updates, email);
  }

  async updateWorkspaceEvent(workspaceId: string, updates: any, email?: string) {
    return this.weddings.updateWeddingWorkspaceEvent(workspaceId, updates, email);
  }

  async toggleWeddingOrdering(workspaceId: string, enabled?: boolean, email?: string) {
    return this.weddings.toggleWeddingOrdering(workspaceId, enabled, email);
  }

  async toggleWorkspaceOrdering(workspaceId: string, email?: string) {
    return this.weddings.toggleWeddingOrdering(workspaceId, undefined, email);
  }

  async createWeddingWorkspaceTable(
    workspaceId: string,
    data: { tableNumber: string; label?: string; capacity?: number },
    email?: string
  ) {
    return this.weddings.createWeddingWorkspaceTable(workspaceId, data, email);
  }

  async addWorkspaceTable(
    workspaceId: string,
    tableNumber: string,
    tableLabel?: string,
    capacity?: number,
    email?: string
  ) {
    return this.weddings.createWeddingWorkspaceTable(
      workspaceId,
      { tableNumber, label: tableLabel, capacity },
      email
    );
  }

  async batchCreateWeddingWorkspaceTables(
    workspaceId: string,
    data: { count: number; capacity?: number; startNumber?: number; prefix?: string },
    email?: string
  ) {
    return this.weddings.batchCreateWeddingWorkspaceTables(workspaceId, data, email);
  }

  async deleteWeddingWorkspaceTable(workspaceId: string, tableId: string, email?: string) {
    return this.weddings.deleteWeddingWorkspaceTable(workspaceId, tableId, email);
  }

  async deleteWorkspaceTable(workspaceId: string, tableId: string, email?: string) {
    return this.weddings.deleteWeddingWorkspaceTable(workspaceId, tableId, email);
  }

  async getWeddingWorkspaceOrders(workspaceId: string, email?: string) {
    return this.weddings.getWeddingWorkspaceOrders(workspaceId, email);
  }

  async getWorkspaceOrders(workspaceId: string, email?: string) {
    return this.weddings.getWeddingWorkspaceOrders(workspaceId, email);
  }

  async getWeddingWorkspaceReports(workspaceId: string, email?: string) {
    return this.weddings.getWeddingWorkspaceReports(workspaceId, email);
  }

  async getWorkspaceReports(workspaceId: string, email?: string) {
    return this.weddings.getWeddingWorkspaceReports(workspaceId, email);
  }
}

// Single singleton facade instance consumed across the entire application
export const api = new DinelyApiClient();
export const dinelyClient = api;

// Standalone domain clients if callers prefer domain-specific dependency injection
export const authApi = api.auth;
export const adminApi = api.admin;
export const restaurantApi = api.restaurant;
export const orderApi = api.orderClient;
export const billingApi = api.billing;
export const customerApi = api.customer;
export const weddingApi = api.weddings;
