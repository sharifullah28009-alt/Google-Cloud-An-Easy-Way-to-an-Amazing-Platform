// Noon Seller Stats - Background Service Worker
console.log('Noon Seller Stats background service worker loaded');

class NoonSellerStatsBackground {
  constructor() {
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.setupContextMenus();
    this.setupAlarms();
  }

  setupEventListeners() {
    // Handle extension installation
    chrome.runtime.onInstalled.addListener((details) => {
      console.log('Extension installed:', details);
      this.handleInstallation(details);
    });

    // Handle messages from content scripts and popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      this.handleMessage(request, sender, sendResponse);
      return true; // Keep message channel open for async responses
    });

    // Handle tab updates to detect Noon.com pages
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      this.handleTabUpdate(tabId, changeInfo, tab);
    });

    // Handle storage changes
    chrome.storage.onChanged.addListener((changes, areaName) => {
      this.handleStorageChange(changes, areaName);
    });
  }

  setupContextMenus() {
    chrome.contextMenus.removeAll(() => {
      // Add context menu for collecting seller stats
      chrome.contextMenus.create({
        id: 'collect-seller-stats',
        title: 'Collect Seller Stats',
        contexts: ['page'],
        documentUrlPatterns: ['*://www.noon.com/*', '*://noon.com/*']
      });

      // Add context menu for clearing data
      chrome.contextMenus.create({
        id: 'clear-seller-data',
        title: 'Clear Seller Data',
        contexts: ['page'],
        documentUrlPatterns: ['*://www.noon.com/*', '*://noon.com/*']
      });
    });

    // Handle context menu clicks
    chrome.contextMenus.onClicked.addListener((info, tab) => {
      this.handleContextMenuClick(info, tab);
    });
  }

  setupAlarms() {
    // Set up periodic data cleanup
    chrome.alarms.create('cleanup-old-data', {
      delayInMinutes: 60, // Start after 1 hour
      periodInMinutes: 24 * 60 // Repeat every 24 hours
    });

    chrome.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === 'cleanup-old-data') {
        this.cleanupOldData();
      }
    });
  }

  handleInstallation(details) {
    if (details.reason === 'install') {
      // First time installation
      this.showWelcomeNotification();
      this.initializeStorage();
    } else if (details.reason === 'update') {
      // Extension updated
      this.handleUpdate(details);
    }
  }

  showWelcomeNotification() {
    chrome.notifications.create('welcome', {
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'Noon Seller Stats Installed!',
      message: 'Visit Noon.com and click the extension icon to start tracking seller statistics.'
    });
  }

  async initializeStorage() {
    const defaultData = {
      noonSellerStats: [],
      settings: {
        autoCollect: false,
        notificationEnabled: true,
        maxStorageAge: 30 // days
      },
      lastCollectionTime: null
    };

    // Only set defaults if they don't exist
    const existing = await chrome.storage.local.get(Object.keys(defaultData));
    const toSet = {};

    for (const [key, value] of Object.entries(defaultData)) {
      if (!(key in existing)) {
        toSet[key] = value;
      }
    }

    if (Object.keys(toSet).length > 0) {
      await chrome.storage.local.set(toSet);
    }
  }

  handleUpdate(details) {
    console.log(`Extension updated from ${details.previousVersion} to ${chrome.runtime.getManifest().version}`);
    // Handle any migration if needed
  }

  async handleMessage(request, sender, sendResponse) {
    try {
      switch (request.action) {
        case 'collectStats':
          await this.collectStatsFromTab(sender.tab.id);
          sendResponse({ success: true });
          break;

        case 'getStoredStats':
          const stats = await this.getStoredStats();
          sendResponse({ success: true, data: stats });
          break;

        case 'clearAllData':
          await this.clearAllData();
          sendResponse({ success: true });
          break;

        case 'exportData':
          const exportData = await this.exportData(request.format);
          sendResponse({ success: true, data: exportData });
          break;

        case 'updateSettings':
          await this.updateSettings(request.settings);
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  handleTabUpdate(tabId, changeInfo, tab) {
    // Check if page is fully loaded and is a Noon page
    if (changeInfo.status === 'complete' &&
        tab.url &&
        (tab.url.includes('noon.com'))) {

      console.log('Noon page loaded:', tab.url);

      // Update badge to show extension is active
      this.updateBadge(tabId, 'active');

      // Auto-collect if enabled
      this.checkAutoCollect(tabId);
    }
  }

  async checkAutoCollect(tabId) {
    try {
      const result = await chrome.storage.local.get('settings');
      if (result.settings && result.settings.autoCollect) {
        // Delay to ensure page is fully loaded
        setTimeout(() => {
          this.collectStatsFromTab(tabId);
        }, 3000);
      }
    } catch (error) {
      console.error('Error checking auto-collect setting:', error);
    }
  }

  async collectStatsFromTab(tabId) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, { action: 'getSellerStats' });

      if (response && response.success) {
        await this.processCollectedStats(response.data);
        this.showCollectionNotification(response.data.length);
      }
    } catch (error) {
      console.error('Error collecting stats from tab:', error);
    }
  }

  async processCollectedStats(newStats) {
    if (!Array.isArray(newStats) || newStats.length === 0) {
      return;
    }

    // Get existing stats
    const result = await chrome.storage.local.get('noonSellerStats');
    const existingStats = result.noonSellerStats || [];

    // Merge new stats with existing ones
    const mergedStats = this.mergeSellerStats(existingStats, newStats);

    // Save merged stats
    await chrome.storage.local.set({
      noonSellerStats: mergedStats,
      lastCollectionTime: new Date().toISOString()
    });

    console.log(`Processed ${newStats.length} new seller stats, total: ${mergedStats.length}`);
  }

  mergeSellerStats(existing, newStats) {
    const merged = new Map();

    // Add existing stats
    existing.forEach(stat => {
      merged.set(stat.name, stat);
    });

    // Merge new stats
    newStats.forEach(newStat => {
      if (merged.has(newStat.name)) {
        const existing = merged.get(newStat.name);

        // Merge products, avoiding duplicates
        const allProducts = [...existing.products, ...newStat.products];
        const uniqueProducts = this.deduplicateProducts(allProducts);

        merged.set(newStat.name, {
          ...existing,
          productCount: uniqueProducts.length,
          products: uniqueProducts,
          totalValue: this.calculateTotalValue(uniqueProducts),
          lastUpdated: new Date().toISOString()
        });
      } else {
        merged.set(newStat.name, {
          ...newStat,
          lastUpdated: new Date().toISOString()
        });
      }
    });

    return Array.from(merged.values());
  }

  deduplicateProducts(products) {
    const seen = new Set();
    return products.filter(product => {
      const key = `${product.title}-${product.url}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  calculateTotalValue(products) {
    return products.reduce((total, product) => {
      if (product.price) {
        const priceMatch = product.price.match(/[\d,]+\.?\d*/);
        if (priceMatch) {
          const numericPrice = parseFloat(priceMatch[0].replace(/,/g, ''));
          if (!isNaN(numericPrice)) {
            return total + numericPrice;
          }
        }
      }
      return total;
    }, 0);
  }

  async showCollectionNotification(count) {
    try {
      const result = await chrome.storage.local.get('settings');
      if (result.settings && result.settings.notificationEnabled && count > 0) {
        chrome.notifications.create(`collection-${Date.now()}`, {
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: 'Seller Stats Collected',
          message: `Found ${count} sellers on this page`
        });
      }
    } catch (error) {
      console.error('Error showing notification:', error);
    }
  }

  updateBadge(tabId, status) {
    if (status === 'active') {
      chrome.action.setBadgeText({ text: '●', tabId });
      chrome.action.setBadgeBackgroundColor({ color: '#4CAF50', tabId });
    } else {
      chrome.action.setBadgeText({ text: '', tabId });
    }
  }

  handleContextMenuClick(info, tab) {
    switch (info.menuItemId) {
      case 'collect-seller-stats':
        this.collectStatsFromTab(tab.id);
        break;
      case 'clear-seller-data':
        this.clearAllData();
        break;
    }
  }

  async getStoredStats() {
    const result = await chrome.storage.local.get('noonSellerStats');
    return result.noonSellerStats || [];
  }

  async clearAllData() {
    await chrome.storage.local.remove(['noonSellerStats', 'lastCollectionTime']);
    console.log('All seller data cleared');
  }

  async exportData(format = 'json') {
    const stats = await this.getStoredStats();

    if (format === 'json') {
      return JSON.stringify(stats, null, 2);
    } else if (format === 'csv') {
      return this.convertToCSV(stats);
    }

    throw new Error('Unsupported export format');
  }

  convertToCSV(stats) {
    if (stats.length === 0) return '';

    const headers = ['Seller Name', 'Product Count', 'Total Value', 'Last Updated'];
    const rows = stats.map(stat => [
      stat.name,
      stat.productCount,
      stat.totalValue || 0,
      stat.lastUpdated || ''
    ]);

    return [headers, ...rows]
      .map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }

  async updateSettings(newSettings) {
    const result = await chrome.storage.local.get('settings');
    const currentSettings = result.settings || {};

    const updatedSettings = { ...currentSettings, ...newSettings };
    await chrome.storage.local.set({ settings: updatedSettings });

    console.log('Settings updated:', updatedSettings);
  }

  handleStorageChange(changes, areaName) {
    if (areaName === 'local' && changes.noonSellerStats) {
      const newValue = changes.noonSellerStats.newValue || [];
      console.log(`Storage updated: ${newValue.length} seller stats stored`);
    }
  }

  async cleanupOldData() {
    try {
      const result = await chrome.storage.local.get(['settings', 'noonSellerStats']);
      const settings = result.settings || {};
      const maxAge = settings.maxStorageAge || 30; // days

      if (!result.noonSellerStats) return;

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - maxAge);

      const filteredStats = result.noonSellerStats.filter(stat => {
        if (!stat.lastUpdated) return true; // Keep stats without timestamps
        return new Date(stat.lastUpdated) > cutoffDate;
      });

      if (filteredStats.length < result.noonSellerStats.length) {
        await chrome.storage.local.set({ noonSellerStats: filteredStats });
        console.log(`Cleaned up ${result.noonSellerStats.length - filteredStats.length} old seller stats`);
      }
    } catch (error) {
      console.error('Error during data cleanup:', error);
    }
  }
}

// Initialize background service worker
const noonStatsBackground = new NoonSellerStatsBackground();