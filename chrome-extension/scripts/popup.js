// Popup script for extension interface
document.addEventListener('DOMContentLoaded', () => {
  // Load extension ID
  chrome.storage.local.get('extensionId', (result) => {
    if (result.extensionId) {
      document.getElementById('extensionId').textContent = result.extensionId.substring(0, 12) + '...';
    }
  });
  
  // Update tab count
  chrome.tabs.query({}, (tabs) => {
    document.getElementById('tabCount').textContent = tabs.length;
  });
  
  // Test connection button
  document.getElementById('testConnection').addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'test_connection' }, (response) => {
      if (response && response.connected) {
        showNotification('Connection successful!', 'success');
      } else {
        showNotification('Connection failed!', 'error');
      }
    });
  });
  
  // Refresh data button
  document.getElementById('refreshData').addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'refresh_data' }, () => {
      showNotification('Data refreshed!', 'success');
      chrome.tabs.query({}, (tabs) => {
        document.getElementById('tabCount').textContent = tabs.length;
      });
    });
  });
  
  // Clear data button
  document.getElementById('clearData').addEventListener('click', () => {
    if (confirm('Are you sure you want to clear local data?')) {
      chrome.storage.local.clear(() => {
        showNotification('Local data cleared!', 'success');
        setTimeout(() => {
          window.close();
        }, 1000);
      });
    }
  });
  
  // Show notification
  function showNotification(message, type) {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      padding: 10px 20px;
      border-radius: 6px;
      color: white;
      font-weight: 500;
      z-index: 1000;
      animation: slideDown 0.3s ease;
    `;
    
    if (type === 'success') {
      notification.style.background = '#4CAF50';
    } else {
      notification.style.background = '#f44336';
    }
    
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);
  }
  
  // Add animation
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideDown {
      from {
        opacity: 0;
        transform: translateX(-50%) translateY(-20px);
      }
      to {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    }
  `;
  document.head.appendChild(style);
});