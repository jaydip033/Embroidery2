/**
 * 2FA Integration Module
 * Handles login integration and session management
 */

const twoFAIntegration = (() => {
  const CONFIG = {
    sessionCheckInterval: 5 * 60 * 1000, // Check every 5 minutes
    inactivityTimeout: 30 * 60 * 1000    // Timeout after 30 minutes
  };

  let sessionCheckIntervalId = null;
  let lastActivityTime = Date.now();

  /**
   * Initialize 2FA system
   */
  function init() {
    // Listen for login success event
    document.addEventListener('login-success', handleLoginSuccess);
    
    // Start session monitoring
    startSessionMonitoring();
    
    // Listen for user activity
    document.addEventListener('mousemove', updateActivityTime);
    document.addEventListener('keypress', updateActivityTime);
    document.addEventListener('click', updateActivityTime);
  }

  /**
   * Handle successful login
   */
  function handleLoginSuccess(event) {
    const { userId } = event.detail;
    
    if (has2FAEnabled(userId)) {
      initiate2FALogin(userId, () => {
        console.log('✓ 2FA verified');
      });
    }
  }

  /**
   * Initiate 2FA login flow
   */
  function initiate2FALogin(userId, onSuccess) {
    // Open 2FA verification modal
    const method = twoFAAuth.get2FAStatus(userId).method;
    
    // Send OTP
    const sendResult = twoFAAuth.sendOTP(userId, method);
    
    if (sendResult.success) {
      // Show verification modal
      const verificationPanel = twoFAUI.createOTPVerificationPanel(method);
      const modalDiv = document.createElement('div');
      modalDiv.innerHTML = verificationPanel;
      document.body.appendChild(modalDiv.firstElementChild);
      
      // Store callback
      window._2FAVerificationCallback = onSuccess;
      window._2FAVerificationUserId = userId;
    }
  }

  /**
   * Check if 2FA is enabled
   */
  function has2FAEnabled(userId) {
    return twoFAAuth.is2FAEnabled(userId);
  }

  /**
   * Add security panel to page
   */
  function addSecurityPanel(containerId) {
    const container = document.getElementById(containerId);
    if (!container) {
      console.error(`Container with ID "${containerId}" not found`);
      return;
    }

    const userId = localStorage.getItem('currentUserId');
    if (!userId) {
      container.innerHTML = '<p style="color: var(--danger);">User not logged in</p>';
      return;
    }

    twoFAUI.currentUserId = userId;
    container.innerHTML = twoFAUI.create2FASettingsPanel();
  }

  /**
   * Start session monitoring
   */
  function startSessionMonitoring() {
    sessionCheckIntervalId = setInterval(() => {
      const userId = localStorage.getItem('currentUserId');
      
      if (userId && has2FAEnabled(userId)) {
        // Check if session is still valid
        if (!twoFAAuth.is2FASessionValid(userId)) {
          // Session expired, require re-verification
          console.warn('⚠️ 2FA session expired');
          
          // Require 2FA again
          initiate2FALogin(userId, () => {
            console.log('✓ Re-verified');
          });
        }
      }
    }, CONFIG.sessionCheckInterval);
  }

  /**
   * Update last activity time
   */
  function updateActivityTime() {
    lastActivityTime = Date.now();
  }

  /**
   * Check inactivity timeout
   */
  function checkInactivityTimeout(userId) {
    const inactiveTime = Date.now() - lastActivityTime;
    
    if (inactiveTime > CONFIG.inactivityTimeout) {
      logout('Session expired due to inactivity');
      return false;
    }
    
    return true;
  }

  /**
   * Logout user
   */
  function logout(message = null) {
    const userId = localStorage.getItem('currentUserId');
    
    // Clear session
    if (userId) {
      localStorage.removeItem(`embroidery2fa_${userId}_session`);
    }
    
    localStorage.removeItem('currentUserId');
    
    if (sessionCheckIntervalId) {
      clearInterval(sessionCheckIntervalId);
    }
    
    // Redirect to login
    window.location.href = '/login.html';
    
    if (message) {
      alert(message);
    }
  }

  /**
   * Verify 2FA before sensitive operation
   */
  function verifyBefore2FASensitiveOp(operationName, onVerified) {
    const userId = localStorage.getItem('currentUserId');
    
    if (!userId) {
      alert('Please log in first');
      return;
    }

    if (!has2FAEnabled(userId)) {
      // 2FA not enabled, proceed
      onVerified();
      return;
    }

    // Check session validity
    if (!twoFAAuth.is2FASessionValid(userId)) {
      // Require re-verification
      initiate2FALogin(userId, onVerified);
    } else {
      // Session still valid
      onVerified();
    }
  }

  /**
   * Display 2FA status in UI
   */
  function display2FAStatus() {
    const userId = localStorage.getItem('currentUserId');
    
    if (!userId) return;

    const status = twoFAAuth.get2FAStatus(userId);
    
    if (status.enabled) {
      const statusElement = document.createElement('div');
      statusElement.className = 'badge badge-green';
      statusElement.textContent = `✓ 2FA Active (${status.method.toUpperCase()})`;
      statusElement.style.position = 'fixed';
      statusElement.style.bottom = '1.5rem';
      statusElement.style.left = '1.5rem';
      statusElement.style.zIndex = '998';
      
      document.body.appendChild(statusElement);
    }
  }

  /**
   * Handle logout with 2FA cleanup
   */
  function handleLogout() {
    const userId = localStorage.getItem('currentUserId');
    
    if (userId && has2FAEnabled(userId)) {
      // Log the logout event (in production, send to backend)
      console.log('2FA user logged out:', userId);
    }
    
    logout();
  }

  // Event listeners for verification modal
  window.addEventListener('2fa-verify-click', () => {
    const userId = window._2FAVerificationUserId;
    const otp = document.getElementById('2fa-otp-input')?.value;

    if (!otp || otp.length !== 6) {
      twoFAUI.showError('Please enter a 6-digit code');
      return;
    }

    const result = twoFAAuth.verifyOTP(userId, otp);
    
    if (result.valid) {
      // Clear the modal
      const modal = document.getElementById('2fa-verify-overlay');
      if (modal) modal.remove();
      
      // Call success callback
      if (window._2FAVerificationCallback) {
        window._2FAVerificationCallback();
      }
    } else {
      twoFAUI.showError(result.error || 'Invalid code');
    }
  });

  // Public API
  return {
    init,
    handleLoginSuccess,
    initiate2FALogin,
    has2FAEnabled,
    addSecurityPanel,
    startSessionMonitoring,
    updateActivityTime,
    checkInactivityTimeout,
    logout,
    verifyBefore2FASensitiveOp,
    display2FAStatus,
    handleLogout,
    CONFIG
  };
})();

// Make available globally
window.twoFAIntegration = twoFAIntegration;

// Initialize on page load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    twoFAIntegration.init();
  });
} else {
  twoFAIntegration.init();
}