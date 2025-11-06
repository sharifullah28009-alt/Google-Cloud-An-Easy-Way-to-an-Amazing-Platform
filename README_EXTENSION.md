# Noon Seller Stats Chrome Extension

A Chrome extension that helps you track and analyze seller statistics on Noon.com. Discover how many products each seller has, their total value, and export the data for further analysis.

## Features

- **Automatic Seller Detection**: Scans Noon.com pages to identify sellers and their products
- **Product Counting**: Tracks how many products each seller has available
- **Value Calculation**: Estimates total value of products per seller
- **Search & Filter**: Find specific sellers quickly
- **Sort Options**: Sort by product count, seller name, or total value
- **Data Export**: Export collected data as JSON or CSV files
- **Real-time Updates**: Automatically updates when you browse different pages
- **Clean Interface**: User-friendly popup with detailed statistics

## Installation

### From Chrome Web Store (Recommended)
*Coming soon - extension will be published to Chrome Web Store*

### Manual Installation (Developer Mode)
1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. The extension icon should appear in your browser toolbar

## How to Use

### Getting Started
1. Navigate to [Noon.com](https://www.noon.com)
2. Browse products or use the search feature
3. Click the extension icon in your toolbar
4. Click "Collect Data" to scan the current page
5. View seller statistics in the popup

### Features Overview

#### Data Collection
- **Manual Collection**: Click "Collect Data" to scan the current page
- **Auto-Collection**: Enable in settings to automatically collect data as you browse
- **Page Types Supported**: Product pages, search results, category pages, and seller pages

#### Viewing Statistics
- **Seller List**: View all discovered sellers with product counts
- **Product Details**: Expand seller cards to see individual products
- **Total Value**: See estimated value based on product prices
- **Last Updated**: Track when data was last collected

#### Search and Sort
- **Search**: Use the search box to find specific sellers
- **Sort Options**:
  - Most/Least Products
  - Seller Name (A-Z or Z-A)
  - Highest/Lowest Total Value

#### Data Export
- **JSON Export**: Complete data with product details
- **CSV Export**: Simplified format for spreadsheet analysis

### Tips for Best Results

1. **Browse Multiple Pages**: Visit different categories to get comprehensive seller data
2. **Regular Updates**: Click "Refresh" or "Collect Data" to update statistics
3. **Clear Old Data**: Use "Clear Data" to start fresh analyses
4. **Check Product Pages**: Individual product pages often have more detailed seller information

## Technical Details

### Architecture
- **Manifest V3**: Built with the latest Chrome extension standards
- **Content Script**: Analyzes page content to extract seller information
- **Background Service Worker**: Manages data storage and processing
- **Popup Interface**: Provides user interaction and data visualization

### Data Storage
- Uses Chrome's local storage API
- Data is stored locally on your device
- No data is sent to external servers
- Automatic cleanup of old data (configurable)

### Permissions
- `activeTab`: Access to currently active Noon.com tabs
- `storage`: Local data storage
- `scripting`: Inject content scripts for data extraction
- `host_permissions`: Access to Noon.com domains

## Privacy

This extension:
- ✅ Only accesses Noon.com pages
- ✅ Stores all data locally on your device
- ✅ Does not send data to external servers
- ✅ Does not track your browsing outside of Noon.com
- ✅ Open source code for transparency

## Troubleshooting

### No Data Collected
- Make sure you're on a Noon.com page
- Try refreshing the page and collecting again
- Check that the page has fully loaded
- Verify you're on a product listing or product detail page

### Extension Not Working
- Refresh the Noon.com page
- Restart Chrome
- Disable and re-enable the extension
- Check Chrome's extension error console

### Missing Seller Information
- Some sellers might not be detected due to page structure changes
- Try different pages (search results vs. category pages)
- Individual product pages often have more seller details

## Contributing

This is an open-source project. Contributions are welcome!

### Development Setup
```bash
# Clone the repository
git clone <repository-url>

# Load the extension in Chrome
# 1. Go to chrome://extensions/
# 2. Enable Developer mode
# 3. Click "Load unpacked"
# 4. Select the project folder
```

### File Structure
```
├── manifest.json          # Extension configuration
├── src/
│   ├── popup.html         # Popup interface
│   ├── popup.js           # Popup logic
│   ├── popup.css          # Popup styling
│   ├── content.js         # Content script (data extraction)
│   ├── content.css        # Content script styles
│   ├── background.js      # Background service worker
│   └── injected.js        # Page context script
└── icons/                 # Extension icons
```

### Adding Features
- Content script modifications: Edit `src/content.js`
- UI improvements: Edit `src/popup.html`, `src/popup.css`, `src/popup.js`
- Background processing: Edit `src/background.js`

## License

This project is licensed under the Apache License 2.0 - see the LICENSE file for details.

## Support

If you encounter issues or have suggestions:
1. Check the troubleshooting section above
2. Create an issue on GitHub
3. Provide details about your Chrome version and the specific problem

## Changelog

### Version 1.0.0
- Initial release
- Basic seller detection and counting
- Popup interface with search and sort
- Data export functionality
- Local storage management

---

**Disclaimer**: This extension is not affiliated with Noon.com. It's an independent tool created to help users analyze publicly available seller information on the platform.