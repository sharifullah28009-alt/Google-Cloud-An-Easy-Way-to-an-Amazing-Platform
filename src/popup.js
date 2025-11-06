// Noon Seller Stats - Popup Script
console.log('Noon Seller Stats popup loaded');

class NoonSellerStatsPopup {
  constructor() {
    this.sellerData = [];
    this.filteredData = [];
    this.currentSort = 'products-desc';
    this.init();
  }

  init() {
    this.bindEvents();
    this.loadStoredData();
    this.updateLastActiveTab();
  }

  bindEvents() {
    // Main action buttons
    document.getElementById('collect-btn').addEventListener('click', () => this.collectData());
    document.getElementById('clear-btn').addEventListener('click', () => this.clearData());
    document.getElementById('refresh-btn').addEventListener('click', () => this.collectData());

    // Search functionality
    document.getElementById('search-input').addEventListener('input', (e) => this.searchSellers(e.target.value));
    document.getElementById('search-btn').addEventListener('click', () => {
      const searchTerm = document.getElementById('search-input').value;
      this.searchSellers(searchTerm);
    });

    // Sort functionality
    document.getElementById('sort-select').addEventListener('change', (e) => this.sortSellers(e.target.value));

    // Export functionality
    document.getElementById('export-json').addEventListener('click', () => this.exportData('json'));
    document.getElementById('export-csv').addEventListener('click', () => this.exportData('csv'));

    // Help modal
    document.getElementById('help-link').addEventListener('click', (e) => {
      e.preventDefault();
      this.showHelpModal();
    });
    document.getElementById('close-modal').addEventListener('click', () => this.hideHelpModal());

    // Close modal when clicking outside
    document.getElementById('help-modal').addEventListener('click', (e) => {
      if (e.target.id === 'help-modal') {
        this.hideHelpModal();
      }
    });
  }

  async updateLastActiveTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && (tab.url.includes('noon.com'))) {
        this.updateStatus(`Active on: ${new URL(tab.url).pathname}`);
      } else {
        this.updateStatus('Visit Noon.com to collect data');
      }
    } catch (error) {
      console.error('Error getting active tab:', error);
      this.updateStatus('Ready');
    }
  }

  async loadStoredData() {
    try {
      const result = await chrome.storage.local.get(['noonSellerStats', 'lastCollectionTime']);
      if (result.noonSellerStats && Array.isArray(result.noonSellerStats)) {
        this.sellerData = result.noonSellerStats;
        this.applyFiltersAndSort();
        this.updateSummaryStats();

        if (result.lastCollectionTime) {
          const lastUpdated = new Date(result.lastCollectionTime);
          document.getElementById('last-updated').textContent = this.formatDate(lastUpdated);
        }
      } else {
        this.showEmptyState();
      }
    } catch (error) {
      console.error('Error loading stored data:', error);
      this.showError('Failed to load stored data');
    }
  }

  async collectData() {
    this.showLoading();
    this.updateStatus('Collecting data...');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab || !tab.url.includes('noon.com')) {
        throw new Error('Please navigate to Noon.com first');
      }

      const response = await chrome.tabs.sendMessage(tab.id, { action: 'getSellerStats' });

      if (response.success) {
        this.sellerData = response.data || [];
        this.applyFiltersAndSort();
        this.updateSummaryStats();
        this.updateStatus(`Found ${this.sellerData.length} sellers`);

        // Update last collection time
        document.getElementById('last-updated').textContent = this.formatDate(new Date());
      } else {
        throw new Error(response.error || 'Failed to collect data');
      }
    } catch (error) {
      console.error('Error collecting data:', error);
      this.showError(error.message);
      this.updateStatus('Collection failed');
    } finally {
      this.hideLoading();
    }
  }

  async clearData() {
    if (confirm('Are you sure you want to clear all collected data?')) {
      try {
        await chrome.storage.local.remove(['noonSellerStats', 'lastCollectionTime']);
        this.sellerData = [];
        this.filteredData = [];
        this.showEmptyState();
        this.updateSummaryStats();
        this.updateStatus('Data cleared');
        document.getElementById('last-updated').textContent = 'Never';
      } catch (error) {
        console.error('Error clearing data:', error);
        this.showError('Failed to clear data');
      }
    }
  }

  searchSellers(searchTerm) {
    if (!searchTerm.trim()) {
      this.filteredData = [...this.sellerData];
    } else {
      const term = searchTerm.toLowerCase();
      this.filteredData = this.sellerData.filter(seller =>
        seller.name.toLowerCase().includes(term) ||
        seller.products.some(product =>
          product.title.toLowerCase().includes(term)
        )
      );
    }
    this.applySortAndRender();
  }

  sortSellers(sortType) {
    this.currentSort = sortType;
    this.applySortAndRender();
  }

  applyFiltersAndSort() {
    this.filteredData = [...this.sellerData];
    this.applySortAndRender();
  }

  applySortAndRender() {
    // Sort the filtered data
    this.filteredData.sort((a, b) => {
      switch (this.currentSort) {
        case 'products-desc':
          return b.productCount - a.productCount;
        case 'products-asc':
          return a.productCount - b.productCount;
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'name-desc':
          return b.name.localeCompare(a.name);
        case 'value-desc':
          return (b.totalValue || 0) - (a.totalValue || 0);
        case 'value-asc':
          return (a.totalValue || 0) - (b.totalValue || 0);
        default:
          return b.productCount - a.productCount;
      }
    });

    this.renderSellers();
  }

  renderSellers() {
    const container = document.getElementById('sellers-container');
    const emptyState = document.getElementById('empty-state');

    if (this.filteredData.length === 0) {
      if (this.sellerData.length === 0) {
        this.showEmptyState();
      } else {
        container.innerHTML = '<div class="no-results"><p>No sellers match your search.</p></div>';
      }
      return;
    }

    emptyState.style.display = 'none';

    const sellersHtml = this.filteredData.map(seller => {
      const formattedValue = seller.totalValue ?
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'AED' }).format(seller.totalValue) :
        'N/A';

      return `
        <div class="seller-card">
          <div class="seller-header">
            <h3 class="seller-name">${this.escapeHtml(seller.name)}</h3>
            <div class="seller-stats">
              <span class="product-count">${seller.productCount} products</span>
              ${seller.totalValue ? `<span class="total-value">${formattedValue}</span>` : ''}
            </div>
          </div>
          <div class="seller-details" style="display: none;">
            <h4>Products:</h4>
            <div class="products-list">
              ${seller.products.slice(0, 5).map(product => `
                <div class="product-item">
                  <div class="product-title">${this.escapeHtml(product.title || 'Untitled Product')}</div>
                  ${product.price ? `<div class="product-price">${this.escapeHtml(product.price)}</div>` : ''}
                  ${product.url ? `<a href="${this.escapeHtml(product.url)}" target="_blank" class="product-link">View</a>` : ''}
                </div>
              `).join('')}
              ${seller.products.length > 5 ? `<div class="more-products">... and ${seller.products.length - 5} more</div>` : ''}
            </div>
          </div>
          <button class="toggle-details" onclick="this.parentElement.querySelector('.seller-details').style.display = this.parentElement.querySelector('.seller-details').style.display === 'none' ? 'block' : 'none'; this.textContent = this.textContent === 'Show Details' ? 'Hide Details' : 'Show Details';">Show Details</button>
        </div>
      `;
    }).join('');

    container.innerHTML = sellersHtml;
  }

  showEmptyState() {
    document.getElementById('empty-state').style.display = 'block';
    document.getElementById('sellers-container').innerHTML = '<div class="empty-state" id="empty-state"><p>No seller data found.</p><p class="hint">Visit a Noon product page or search results and click "Collect Data" to get started.</p></div>';
  }

  updateSummaryStats() {
    const totalSellers = this.sellerData.length;
    const totalProducts = this.sellerData.reduce((sum, seller) => sum + seller.productCount, 0);

    document.getElementById('total-sellers').textContent = totalSellers;
    document.getElementById('total-products').textContent = totalProducts;
  }

  showLoading() {
    document.getElementById('loading').classList.remove('hidden');
    document.getElementById('collect-btn').disabled = true;
  }

  hideLoading() {
    document.getElementById('loading').classList.add('hidden');
    document.getElementById('collect-btn').disabled = false;
  }

  showError(message) {
    const errorDiv = document.getElementById('error-message');
    errorDiv.textContent = message;
    errorDiv.classList.remove('hidden');
    setTimeout(() => {
      errorDiv.classList.add('hidden');
    }, 5000);
  }

  updateStatus(message) {
    document.getElementById('status').textContent = message;
  }

  formatDate(date) {
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  showHelpModal() {
    document.getElementById('help-modal').classList.remove('hidden');
  }

  hideHelpModal() {
    document.getElementById('help-modal').classList.add('hidden');
  }

  exportData(format) {
    if (this.sellerData.length === 0) {
      this.showError('No data to export');
      return;
    }

    let data, filename, mimeType;

    if (format === 'json') {
      data = JSON.stringify(this.sellerData, null, 2);
      filename = `noon-seller-stats-${new Date().toISOString().split('T')[0]}.json`;
      mimeType = 'application/json';
    } else if (format === 'csv') {
      const headers = ['Seller Name', 'Product Count', 'Total Value', 'Sample Products'];
      const rows = this.sellerData.map(seller => [
        seller.name,
        seller.productCount,
        seller.totalValue || 0,
        seller.products.slice(0, 3).map(p => p.title).join('; ')
      ]);

      data = [headers, ...rows].map(row =>
        row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')
      ).join('\n');

      filename = `noon-seller-stats-${new Date().toISOString().split('T')[0]}.csv`;
      mimeType = 'text/csv';
    }

    // Create and trigger download
    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    this.updateStatus(`Exported ${filename}`);
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new NoonSellerStatsPopup();
});