/**
 * 2FA Authentication Core Module
 * Handles OTP generation, TOTP, backup codes, and session management
 */

const twoFAAuth = (() => {
  // Configuration
  const CONFIG = {
    otpLength: 6,
    otpExpiryMinutes: 5,
    maxAttempts: 3,
    backupCodeCount: 10,
    sessionExpiryMinutes: 30
  };

  // Storage keys
  const STORAGE_PREFIX = 'embroidery2fa_';

  /**
   * Generate a random 6-digit OTP
   */
  function generateOTP() {
    return Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
  }

  /**
   * Generate backup codes
   */
  function generateBackupCodes(count = CONFIG.backupCodeCount) {
    const codes = [];
    for (let i = 0; i < count; i++) {
      const code = Math.random().toString(36).substring(2, 10).toUpperCase();
      codes.push(code);
    }
    return codes;
  }

  /**
   * Generate TOTP secret
   */
  function generateTOTPSecret() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let secret = '';
    for (let i = 0; i < 32; i++) {
      secret += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return secret;
  }

  /**
   * Generate QR code for TOTP
   */
  function generateQRCode(secret, email) {
    const otpauthUrl = `otpauth://totp/EmbroideryBill:${email}?secret=${secret}&issuer=EmbroideryBill`;
    
    // In production, use a QR code library like qrcode.js
    // For now, return the URL for manual entry
    return otpauthUrl;
  }

  /**
   * Enable 2FA for user
   */
  function enable2FA(userId, method = 'email', email = null, phone = null) {
    try {
      // Generate backup codes
      const backupCodes = generateBackupCodes();

      // Prepare 2FA data
      const twoFAData = {
        enabled: true,
        method: method,
        email: email,
        phone: phone,
        backupCodes: backupCodes,
        usedBackupCodes: [],
        createdAt: new Date().toISOString(),
        failedAttempts: 0
      };

      if (method === 'totp') {
        const totpSecret = generateTOTPSecret();
        const qrCode = generateQRCode(totpSecret, email || 'user@embroiderybill.com');
        twoFAData.totpSecret = totpSecret;
        twoFAData.qrCode = qrCode;
      }

      // Store in localStorage (in production, use secure backend)
      localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(twoFAData));

      return {
        success: true,
        backupCodes: backupCodes,
        totpSecret: twoFAData.totpSecret,
        qrCode: twoFAData.qrCode
      };
    } catch (error) {
      console.error('Error enabling 2FA:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Disable 2FA for user
   */
  function disable2FA(userId) {
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
      localStorage.removeItem(`${STORAGE_PREFIX}${userId}_session`);
      return { success: true };
    } catch (error) {
      console.error('Error disabling 2FA:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send OTP to user
   */
  function sendOTP(userId, method) {
    try {
      const twoFAData = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}${userId}`));
      
      if (!twoFAData || !twoFAData.enabled) {
        return { success: false, error: 'Two-factor authentication not enabled' };
      }

      const otp = generateOTP();
      const expiryTime = Date.now() + CONFIG.otpExpiryMinutes * 60 * 1000;

      // Store OTP with expiry
      localStorage.setItem(`${STORAGE_PREFIX}${userId}_otp`, JSON.stringify({
        code: otp,
        expiryTime: expiryTime,
        method: method,
        attempts: 0
      }));

      // In production, send via email/SMS through backend
      if (method === 'email') {
        console.log(`📧 Email OTP to ${twoFAData.email}: ${otp}`);
        // Send via backend: POST /api/send-2fa-otp
      } else if (method === 'sms') {
        console.log(`📱 SMS OTP to ${twoFAData.phone}: ${otp}`);
        // Send via backend: POST /api/send-2fa-sms
      }

      return {
        success: true,
        message: `Code sent to ${method === 'email' ? twoFAData.email : twoFAData.phone}`,
        expiresIn: CONFIG.otpExpiryMinutes * 60
      };
    } catch (error) {
      console.error('Error sending OTP:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Verify OTP
   */
  function verifyOTP(userId, otp) {
    try {
      const otpData = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}${userId}_otp`));

      if (!otpData) {
        return { valid: false, error: 'No OTP requested', attemptsRemaining: CONFIG.maxAttempts };
      }

      // Check expiry
      if (Date.now() > otpData.expiryTime) {
        localStorage.removeItem(`${STORAGE_PREFIX}${userId}_otp`);
        return { valid: false, error: 'Code expired', attemptsRemaining: CONFIG.maxAttempts };
      }

      // Check attempts
      if (otpData.attempts >= CONFIG.maxAttempts) {
        localStorage.removeItem(`${STORAGE_PREFIX}${userId}_otp`);
        return { valid: false, error: 'Too many attempts', attemptsRemaining: 0 };
      }

      // Verify code
      if (otp === otpData.code) {
        // Clear OTP and create session
        localStorage.removeItem(`${STORAGE_PREFIX}${userId}_otp`);
        create2FASession(userId);

        return { valid: true };
      } else {
        // Increment attempts
        otpData.attempts += 1;
        localStorage.setItem(`${STORAGE_PREFIX}${userId}_otp`, JSON.stringify(otpData));

        return {
          valid: false,
          error: 'Invalid code',
          attemptsRemaining: CONFIG.maxAttempts - otpData.attempts
        };
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      return { valid: false, error: error.message, attemptsRemaining: CONFIG.maxAttempts };
    }
  }

  /**
   * Verify backup code
   */
  function verifyBackupCode(userId, code) {
    try {
      const twoFAData = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}${userId}`));

      if (!twoFAData || !twoFAData.enabled) {
        return { valid: false, error: '2FA not enabled' };
      }

      // Check if code exists and hasn't been used
      if (!twoFAData.backupCodes.includes(code)) {
        return { valid: false, error: 'Invalid backup code' };
      }

      if (twoFAData.usedBackupCodes.includes(code)) {
        return { valid: false, error: 'Backup code already used' };
      }

      // Mark code as used
      twoFAData.usedBackupCodes.push(code);
      const index = twoFAData.backupCodes.indexOf(code);
      twoFAData.backupCodes.splice(index, 1);

      localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(twoFAData));
      create2FASession(userId);

      return {
        valid: true,
        codesRemaining: twoFAData.backupCodes.length
      };
    } catch (error) {
      console.error('Error verifying backup code:', error);
      return { valid: false, error: error.message };
    }
  }

  /**
   * Create 2FA session
   */
  function create2FASession(userId) {
    const sessionData = {
      verified: true,
      verifiedAt: Date.now(),
      expiresAt: Date.now() + CONFIG.sessionExpiryMinutes * 60 * 1000
    };

    localStorage.setItem(`${STORAGE_PREFIX}${userId}_session`, JSON.stringify(sessionData));
  }

  /**
   * Check if 2FA session is valid
   */
  function is2FASessionValid(userId) {
    try {
      const sessionData = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}${userId}_session`));

      if (!sessionData || !sessionData.verified) {
        return false;
      }

      if (Date.now() > sessionData.expiresAt) {
        localStorage.removeItem(`${STORAGE_PREFIX}${userId}_session`);
        return false;
      }

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get 2FA status
   */
  function get2FAStatus(userId) {
    try {
      const twoFAData = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}${userId}`));

      if (!twoFAData) {
        return {
          enabled: false,
          method: null,
          backupCodesRemaining: 0,
          createdAt: null
        };
      }

      return {
        enabled: twoFAData.enabled,
        method: twoFAData.method,
        email: twoFAData.email,
        phone: twoFAData.phone,
        backupCodesRemaining: twoFAData.backupCodes.length,
        createdAt: twoFAData.createdAt
      };
    } catch (error) {
      return {
        enabled: false,
        method: null,
        backupCodesRemaining: 0
      };
    }
  }

  /**
   * Check if 2FA is enabled
   */
  function is2FAEnabled(userId) {
    const status = get2FAStatus(userId);
    return status.enabled;
  }

  /**
   * Change 2FA method
   */
  function change2FAMethod(userId, newMethod, email = null, phone = null) {
    try {
      const twoFAData = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}${userId}`));

      if (!twoFAData) {
        return { success: false, error: '2FA not enabled' };
      }

      // Keep existing backup codes
      const backupCodes = twoFAData.backupCodes;

      // Update method
      twoFAData.method = newMethod;
      twoFAData.email = email;
      twoFAData.phone = phone;

      if (newMethod === 'totp') {
        const totpSecret = generateTOTPSecret();
        const qrCode = generateQRCode(totpSecret, email || 'user@embroiderybill.com');
        twoFAData.totpSecret = totpSecret;
        twoFAData.qrCode = qrCode;
      }

      localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(twoFAData));

      return {
        success: true,
        totpSecret: twoFAData.totpSecret,
        qrCode: twoFAData.qrCode
      };
    } catch (error) {
      console.error('Error changing 2FA method:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Regenerate backup codes
   */
  function regenerateBackupCodes(userId) {
    try {
      const twoFAData = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}${userId}`));

      if (!twoFAData) {
        return { success: false, error: '2FA not enabled' };
      }

      const newCodes = generateBackupCodes();
      twoFAData.backupCodes = newCodes;
      twoFAData.usedBackupCodes = [];

      localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(twoFAData));

      return {
        success: true,
        backupCodes: newCodes
      };
    } catch (error) {
      console.error('Error regenerating backup codes:', error);
      return { success: false, error: error.message };
    }
  }

  // Public API
  return {
    CONFIG,
    generateOTP,
    generateBackupCodes,
    generateTOTPSecret,
    generateQRCode,
    enable2FA,
    disable2FA,
    sendOTP,
    verifyOTP,
    verifyBackupCode,
    create2FASession,
    is2FASessionValid,
    get2FAStatus,
    is2FAEnabled,
    change2FAMethod,
    regenerateBackupCodes
  };
})();

// Make available globally
window.twoFAAuth = twoFAAuth;