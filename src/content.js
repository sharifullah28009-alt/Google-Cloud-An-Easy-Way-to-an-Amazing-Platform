// Noon Seller Stats - Content Script
console.log('Noon Seller Stats extension loaded');

class NoonSellerStatsCollector {
  constructor() {
    this.sellerStats = new Map();
    this.isCollecting = false;
    this.init();
  }

  init() {
    // Listen for messages from popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'getSellerStats') {
        this.collectSellerStats().then(stats => {
          sendResponse({ success: true, data: stats });
        }).catch(error => {
          sendResponse({ success: false, error: error.message });
        });
        return true; // Keep message channel open for async response
      } else if (request.action === 'startCollection') {
        this.startContinuousCollection();
        sendResponse({ success: true });
      } else if (request.action === 'stopCollection') {
        this.stopContinuousCollection();
        sendResponse({ success: true });
      }
    });

    // Auto-collect on page load
    this.collectSellerStatsOnLoad();
  }

  async collectSellerStatsOnLoad() {
    // Wait for page to fully load
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => this.collectSellerStats(), 2000);
      });
    } else {
      setTimeout(() => this.collectSellerStats(), 2000);
    }
  }

  async collectSellerStats() {
    console.log('Starting seller stats collection...');
    this.sellerStats.clear();

    try {
      // Check if we're on a search results page or category page
      if (this.isSearchOrCategoryPage()) {
        await this.collectFromProductGrid();
      }

      // Check if we're on a product detail page
      if (this.isProductDetailPage()) {
        await this.collectFromProductDetail();
      }

      // Store data
      await this.saveStatsToStorage();

      console.log('Seller stats collection completed:', this.sellerStats);
      return Array.from(this.sellerStats.entries()).map(([seller, data]) => ({
        seller,
        ...data
      }));
    } catch (error) {
      console.error('Error collecting seller stats:', error);
      throw error;
    }
  }

  isSearchOrCategoryPage() {
    // Check for product grid containers
    return document.querySelector('[data-qa="product-card"]') !== null ||
           document.querySelector('.productContainer') !== null ||
           document.querySelector('[class*="product"]') !== null;
  }

  isProductDetailPage() {
    // Check for product detail indicators
    return document.querySelector('[data-qa="pdp-product-name"]') !== null ||
           document.querySelector('.pdp-') !== null ||
           window.location.pathname.includes('/p/');
  }

  async collectFromProductGrid() {
    console.log('Collecting from product grid...');

    // Multiple selectors to find product cards
    const productSelectors = [
      '[data-qa="product-card"]',
      '.productContainer',
      '[class*="ProductCard"]',
      '[class*="product-card"]',
      '.sc-'  // Styled components often use sc- prefix
    ];

    let productCards = [];
    for (const selector of productSelectors) {
      productCards = document.querySelectorAll(selector);
      if (productCards.length > 0) break;
    }

    console.log(`Found ${productCards.length} product cards`);

    for (const card of productCards) {
      try {
        const sellerInfo = this.extractSellerFromCard(card);
        if (sellerInfo) {
          this.addSellerStat(sellerInfo.name, sellerInfo);
        }
      } catch (error) {
        console.error('Error processing product card:', error);
      }
    }
  }

  extractSellerFromCard(card) {
    // Try multiple approaches to find seller information
    const sellerSelectors = [
      '[data-qa*="seller"]',
      '[class*="seller"]',
      '[class*="brand"]',
      '[class*="vendor"]',
      'a[href*="/s/"]', // Seller/store links
      'span:contains("Sold by")',
      'div:contains("by ")'
    ];

    for (const selector of sellerSelectors) {
      const element = card.querySelector(selector);
      if (element && element.textContent.trim()) {
        const sellerName = this.cleanSellerName(element.textContent);
        if (sellerName) {
          return {
            name: sellerName,
            productTitle: this.getProductTitle(card),
            price: this.getProductPrice(card),
            url: this.getProductUrl(card)
          };
        }
      }
    }

    // Fallback: look for any link that might be a seller
    const links = card.querySelectorAll('a');
    for (const link of links) {
      if (link.href && (link.href.includes('/s/') || link.href.includes('/store/'))) {
        const sellerName = this.cleanSellerName(link.textContent);
        if (sellerName) {
          return {
            name: sellerName,
            productTitle: this.getProductTitle(card),
            price: this.getProductPrice(card),
            url: this.getProductUrl(card)
          };
        }
      }
    }

    // Extract from product title or brand if available
    const titleElement = card.querySelector('h2, h3, .title, [class*="title"], [data-qa*="name"]');
    if (titleElement) {
      const title = titleElement.textContent.trim();
      // Many products show brand at the beginning
      const brandMatch = title.match(/^([A-Za-z0-9\s&-]+)/);
      if (brandMatch) {
        return {
          name: brandMatch[1].trim(),
          productTitle: title,
          price: this.getProductPrice(card),
          url: this.getProductUrl(card)
        };
      }
    }

    return null;
  }

  async collectFromProductDetail() {
    console.log('Collecting from product detail page...');

    const sellerSelectors = [
      '[data-qa*="seller"]',
      '[class*="seller"]',
      'a[href*="/s/"]',
      '.brand',
      '[data-qa="brand"]'
    ];

    for (const selector of sellerSelectors) {
      const element = document.querySelector(selector);
      if (element && element.textContent.trim()) {
        const sellerName = this.cleanSellerName(element.textContent);
        if (sellerName) {
          const productTitle = document.querySelector('h1, [data-qa*="product-name"]')?.textContent?.trim() || '';
          const price = document.querySelector('[class*="price"], [data-qa*="price"]')?.textContent?.trim() || '';

          this.addSellerStat(sellerName, {
            name: sellerName,
            productTitle,
            price,
            url: window.location.href
          });
          break;
        }
      }
    }
  }

  getProductTitle(card) {
    const titleSelectors = [
      'h2', 'h3', '.title', '[class*="title"]', '[data-qa*="name"]', '[data-qa*="title"]'
    ];

    for (const selector of titleSelectors) {
      const element = card.querySelector(selector);
      if (element && element.textContent.trim()) {
        return element.textContent.trim();
      }
    }
    return '';
  }

  getProductPrice(card) {
    const priceSelectors = [
      '[class*="price"]', '[data-qa*="price"]', '.currency', '[class*="currency"]'
    ];

    for (const selector of priceSelectors) {
      const element = card.querySelector(selector);
      if (element && element.textContent.trim()) {
        return element.textContent.trim();
      }
    }
    return '';
  }

  getProductUrl(card) {
    const link = card.querySelector('a[href]');
    if (link && link.href) {
      return link.href.startsWith('http') ? link.href : `https://www.noon.com${link.href}`;
    }
    return '';
  }

  cleanSellerName(text) {
    if (!text) return '';

    // Remove common prefixes/suffixes
    let cleaned = text.replace(/^(Sold by|By|Brand:|Store:)\s*/i, '');
    cleaned = cleaned.replace(/\s*(Store|Shop|Official)$/i, '');
    cleaned = cleaned.trim();

    // Filter out very short or generic names
    if (cleaned.length < 2 || /^(the|and|or|by|of)$/i.test(cleaned)) {
      return '';
    }

    return cleaned;
  }

  addSellerStat(sellerName, productInfo) {
    if (!this.sellerStats.has(sellerName)) {
      this.sellerStats.set(sellerName, {
        name: sellerName,
        productCount: 0,
        products: [],
        totalValue: 0
      });
    }

    const sellerData = this.sellerStats.get(sellerName);
    sellerData.productCount++;
    sellerData.products.push({
      title: productInfo.productTitle,
      price: productInfo.price,
      url: productInfo.url
    });

    // Try to extract numeric value from price
    if (productInfo.price) {
      const priceMatch = productInfo.price.match(/[\d,]+\.?\d*/);
      if (priceMatch) {
        const numericPrice = parseFloat(priceMatch[0].replace(/,/g, ''));
        if (!isNaN(numericPrice)) {
          sellerData.totalValue += numericPrice;
        }
      }
    }
  }

  async saveStatsToStorage() {
    const statsArray = Array.from(this.sellerStats.entries()).map(([seller, data]) => ({
      seller,
      ...data,
      lastUpdated: new Date().toISOString(),
      pageUrl: window.location.href
    }));

    return new Promise((resolve) => {
      chrome.storage.local.set({
        'noonSellerStats': statsArray,
        'lastCollectionTime': new Date().toISOString()
      }, resolve);
    });
  }

  startContinuousCollection() {
    if (this.isCollecting) return;

    this.isCollecting = true;
    console.log('Started continuous collection');

    // Collect every 10 seconds
    this.collectionInterval = setInterval(() => {
      this.collectSellerStats();
    }, 10000);
  }

  stopContinuousCollection() {
    if (!this.isCollecting) return;

    this.isCollecting = false;
    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
    }
    console.log('Stopped continuous collection');
  }
}

// Initialize the collector
const noonCollector = new NoonSellerStatsCollector();

// Add a visual indicator that the extension is active
const indicator = document.createElement('div');
indicator.id = 'noon-seller-stats-indicator';
indicator.innerHTML = '📊 Noon Seller Stats Active';
indicator.style.cssText = `
  position: fixed;
  top: 10px;
  right: 10px;
  background: #4CAF50;
  color: white;
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 12px;
  z-index: 10000;
  font-family: Arial, sans-serif;
`;
document.body.appendChild(indicator);

// Remove indicator after 3 seconds
setTimeout(() => {
  if (indicator && indicator.parentNode) {
    indicator.parentNode.removeChild(indicator);
  }
}, 3000);