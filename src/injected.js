// Noon Seller Stats - Injected Script
// This script runs in the page context to access page variables if needed

(function() {
  'use strict';

  console.log('Noon Seller Stats injected script loaded');

  // Function to extract data that might not be accessible from content script
  function extractPageData() {
    const data = {
      pageType: detectPageType(),
      productData: extractProductData(),
      sellerData: extractSellerData(),
      apiData: extractAPIData()
    };

    return data;
  }

  function detectPageType() {
    const url = window.location.href;
    const pathname = window.location.pathname;

    if (pathname.includes('/p/') || pathname.includes('/product/')) {
      return 'product';
    } else if (pathname.includes('/s/') || pathname.includes('/search')) {
      return 'search';
    } else if (pathname.includes('/category/') || pathname.includes('/c/')) {
      return 'category';
    } else if (pathname.includes('/store/') || pathname.includes('/seller/')) {
      return 'seller';
    } else {
      return 'other';
    }
  }

  function extractProductData() {
    const products = [];

    // Try to extract from common product containers
    const productSelectors = [
      '[data-qa="product-card"]',
      '.productContainer',
      '.product-item',
      '[class*="Product"]',
      '[class*="product"]'
    ];

    for (const selector of productSelectors) {
      const elements = document.querySelectorAll(selector);

      elements.forEach(element => {
        const product = {
          title: extractText(element, ['h2', 'h3', '[data-qa*="name"]', '.title']),
          price: extractText(element, ['[class*="price"]', '.currency']),
          image: extractAttribute(element, 'img', 'src'),
          url: extractAttribute(element, 'a', 'href'),
          seller: extractSellerFromElement(element)
        };

        if (product.title || product.price) {
          products.push(product);
        }
      });

      if (products.length > 0) break; // Stop if we found products
    }

    return products;
  }

  function extractSellerData() {
    const sellers = [];

    // Look for seller information in various places
    const sellerSelectors = [
      '[data-qa*="seller"]',
      '[data-qa*="brand"]',
      '[class*="seller"]',
      '[class*="brand"]',
      'a[href*="/s/"]',
      'a[href*="/store/"]'
    ];

    for (const selector of sellerSelectors) {
      const elements = document.querySelectorAll(selector);

      elements.forEach(element => {
        const sellerName = element.textContent?.trim();
        if (sellerName && sellerName.length > 1) {
          sellers.push({
            name: cleanSellerName(sellerName),
            url: element.href || null,
            element: element.outerHTML.substring(0, 200) // Truncated for debugging
          });
        }
      });
    }

    // Remove duplicates
    return sellers.filter((seller, index, self) =>
      index === self.findIndex(s => s.name === seller.name)
    );
  }

  function extractAPIData() {
    // Try to extract data from window variables or API responses
    const apiData = {};

    // Check for common e-commerce data structures
    if (window.dataLayer) {
      apiData.dataLayer = window.dataLayer;
    }

    if (window.__NEXT_DATA__) {
      apiData.nextData = window.__NEXT_DATA__;
    }

    if (window.__APOLLO_STATE__) {
      apiData.apolloState = window.__APOLLO_STATE__;
    }

    // Look for product/seller data in global variables
    const globalVars = ['products', 'sellers', 'productData', 'sellerData'];
    globalVars.forEach(varName => {
      if (window[varName]) {
        apiData[varName] = window[varName];
      }
    });

    return apiData;
  }

  function extractText(parent, selectors) {
    for (const selector of selectors) {
      const element = parent.querySelector(selector);
      if (element && element.textContent?.trim()) {
        return element.textContent.trim();
      }
    }
    return null;
  }

  function extractAttribute(parent, selector, attribute) {
    const element = parent.querySelector(selector);
    return element ? element.getAttribute(attribute) : null;
  }

  function extractSellerFromElement(element) {
    const sellerSelectors = [
      '[data-qa*="seller"]',
      '[data-qa*="brand"]',
      '[class*="seller"]',
      '[class*="brand"]',
      'a[href*="/s/"]'
    ];

    for (const selector of sellerSelectors) {
      const sellerElement = element.querySelector(selector);
      if (sellerElement && sellerElement.textContent?.trim()) {
        return cleanSellerName(sellerElement.textContent);
      }
    }

    return null;
  }

  function cleanSellerName(text) {
    if (!text) return null;

    let cleaned = text
      .replace(/^(Sold by|By|Brand:|Store:)\s*/i, '')
      .replace(/\s*(Store|Shop|Official)$/i, '')
      .trim();

    if (cleaned.length < 2) return null;

    return cleaned;
  }

  // Listen for requests from content script
  window.addEventListener('message', function(event) {
    if (event.source !== window || !event.data.type) return;

    if (event.data.type === 'NOON_STATS_REQUEST_PAGE_DATA') {
      const pageData = extractPageData();

      window.postMessage({
        type: 'NOON_STATS_PAGE_DATA_RESPONSE',
        data: pageData
      }, '*');
    }
  });

  // Auto-extract data when DOM changes
  let extractionTimeout;
  function scheduleExtraction() {
    clearTimeout(extractionTimeout);
    extractionTimeout = setTimeout(() => {
      const data = extractPageData();

      // Send data to content script
      window.postMessage({
        type: 'NOON_STATS_AUTO_EXTRACTED_DATA',
        data: data
      }, '*');
    }, 1000);
  }

  // Observe DOM changes
  const observer = new MutationObserver((mutations) => {
    const hasRelevantChanges = mutations.some(mutation => {
      return mutation.addedNodes.length > 0 ||
             mutation.removedNodes.length > 0 ||
             (mutation.type === 'attributes' &&
              ['class', 'data-qa', 'href'].includes(mutation.attributeName));
    });

    if (hasRelevantChanges) {
      scheduleExtraction();
    }
  });

  // Start observing
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'data-qa', 'href']
  });

  // Initial extraction
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleExtraction);
  } else {
    scheduleExtraction();
  }

  console.log('Noon Seller Stats injected script initialized');
})();