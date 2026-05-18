## 🔐 Two-Factor Authentication Implementation Guide

### 📋 Overview
Complete 2FA system for EmbroideryBill with Email OTP, SMS OTP, and Authenticator App support.

---

## 🚀 Quick Start

### Step 1: Add Scripts to HTML
```html
<!-- Add to your index.html before closing body tag -->
<script src="2fa-auth.js"></script>
<script src="2fa-ui.js"></script>
<script src="2fa-integration.js"></script>

<script>
  // Initialize 2FA
  document.addEventListener('DOMContentLoaded', () => {
    twoFAIntegration.init();
  });
</script>
```

### Step 2: Integrate with Login
```javascript
// In your login handler
async function handleLogin(email, password) {
  try {
    const response = await authenticateUser(email, password);
    
    if (response.success) {
      const userId = response.userId;
      localStorage.setItem('currentUserId', userId);
      
      // Dispatch event for 2FA to handle
      document.dispatchEvent(new CustomEvent('login-success', {
        detail: { userId }
      }));
    }
  } catch (error) {
    console.error('Login failed:', error);
  }
}
```

### Step 3: Add Security Panel to Settings
```html
<!-- In your settings page -->
<div id="security-settings"></div>

<script>
  document.addEventListener('DOMContentLoaded', () => {
    twoFAIntegration.addSecurityPanel('security-settings');
  });
</script>
```

---

## 📚 API Reference

### twoFAAuth Module

#### Generate OTP
```javascript
const otp = twoFAAuth.generateOTP();
// Returns: "123456"
```

#### Enable 2FA
```javascript
const result = twoFAAuth.enable2FA(userId, method, email, phone);
// method: 'email' | 'sms' | 'totp'
// Returns: { success: true, backupCodes: [...], totpSecret: "...", qrCode: "..." }
```

#### Send OTP
```javascript
const result = twoFAAuth.sendOTP(userId, method);
// In production, calls backend API
// Returns: { success: true, message: "...", expiresIn: 300 }
```

#### Verify OTP
```javascript
const result = twoFAAuth.verifyOTP(userId, otp);
// Returns: { valid: true } or { valid: false, error: "...", attemptsRemaining: 2 }
```

#### Verify Backup Code
```javascript
const result = twoFAAuth.verifyBackupCode(userId, code);
// Returns: { valid: true, codesRemaining: 9 } or { valid: false, error: "..." }
```

#### Get 2FA Status
```javascript
const status = twoFAAuth.get2FAStatus(userId);
// Returns: {
//   enabled: true,
//   method: 'email',
//   email: 'us****@gmail.com',
//   backupCodesRemaining: 9,
//   createdAt: "2026-05-18T..."
// }
```

#### Check if 2FA Enabled
```javascript
const enabled = twoFAAuth.is2FAEnabled(userId);
// Returns: true | false
```

#### Disable 2FA
```javascript
const result = twoFAAuth.disable2FA(userId);
// Returns: { success: true }
```

#### Change 2FA Method
```javascript
const result = twoFAAuth.change2FAMethod(userId, newMethod, email, phone);
// Returns: { success: true, totpSecret: "...", qrCode: "..." }
```

#### Regenerate Backup Codes
```javascript
const result = twoFAAuth.regenerateBackupCodes(userId);
// Returns: { success: true, backupCodes: [...] }
```

---

### twoFAUI Module

#### Create Setup Modal
```javascript
const html = twoFAUI.create2FASetupModal();
// Returns: HTML string for method selection modal
```

#### Create OTP Verification Panel
```javascript
const html = twoFAUI.createOTPVerificationPanel('email');
// Returns: HTML string for OTP input form
```

#### Create Settings Panel
```javascript
twoFAUI.currentUserId = userId;
const html = twoFAUI.create2FASettingsPanel();
// Returns: HTML string for security settings
```

#### Open Setup Modal
```javascript
twoFAUI.openSetupModal();
// Shows method selection modal
```

---

### twoFAIntegration Module

#### Initialize
```javascript
twoFAIntegration.init();
// Sets up event listeners and session monitoring
```

#### Initiate 2FA Login
```javascript
twoFAIntegration.initiate2FALogin(userId, () => {
  // Callback after successful 2FA verification
  console.log('2FA verified');
});
```

#### Check if 2FA Enabled
```javascript
const enabled = twoFAIntegration.has2FAEnabled(userId);
```

#### Add Security Panel to Page
```javascript
twoFAIntegration.addSecurityPanel('security-container-id');
```

#### Logout
```javascript
twoFAIntegration.logout('Optional message');
```

---

## 🔌 Backend Integration

### Required NPM Packages
```bash
npm install nodemailer twilio speakeasy qrcode express-rate-limit
```

### Environment Variables (.env)
```
# Email (Gmail)
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password

# SMS (Twilio)
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
TWILIO_PHONE_NUMBER=+1234567890

# Database (Supabase)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key

# Session
SESSION_SECRET=your-secret-key
SESSION_TIMEOUT=30

# OTP
OTP_LENGTH=6
OTP_EXPIRY_MINUTES=5
OTP_MAX_ATTEMPTS=3
```

### Database Schema (Supabase)

#### user_2fa Table
```sql
CREATE TABLE user_2fa (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  enabled BOOLEAN DEFAULT false,
  method VARCHAR(50), -- 'email' | 'sms' | 'totp'
  email VARCHAR(255),
  phone VARCHAR(20),
  totp_secret TEXT,
  backup_codes TEXT[], -- JSON array
  used_backup_codes TEXT[],
  failed_attempts INT DEFAULT 0,
  last_used TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  FOREIGN KEY (user_id) REFERENCES auth.users(id)
);

CREATE TABLE 2fa_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL,
  event_type VARCHAR(50), -- 'enable' | 'disable' | 'verify_success' | 'verify_failed'
  details JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  
  FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
```

### API Endpoints Example

#### Send OTP
```
POST /api/2fa/send-otp
Body: { userId, method: 'email' | 'sms' }
Response: { success: true, expiresIn: 300 }
```

#### Verify OTP
```
POST /api/2fa/verify-otp
Body: { userId, otp }
Response: { valid: true } | { valid: false, attemptsRemaining: 2 }
```

#### Enable 2FA
```
POST /api/2fa/enable
Body: { userId, method, email?, phone?, totpSecret?, backupCodes }
Response: { success: true }
```

#### Get Status
```
GET /api/2fa/status/:userId
Response: { enabled, method, backupCodesRemaining }
```

---

## 🛡️ Security Features

### ✅ Implemented
- OTP rate limiting (5 per hour)
- Failed attempt tracking (max 3 per OTP)
- 5-minute OTP expiry
- Backup codes (10 per user)
- Session timeout (30 minutes)
- Backup code one-time use
- Secure localStorage (use backend in production)
- Event logging

### ⚠️ Best Practices

1. **Never log OTPs or secrets**
2. **Always use HTTPS**
3. **Hash backup codes before storing**
4. **Encrypt TOTP secrets in database**
5. **Implement rate limiting on backend**
6. **Monitor suspicious patterns**
7. **Use secure session management**
8. **Audit all 2FA events**

---

## 🧪 Testing

### Test Email OTP
```javascript
// In browser console
const userId = 'test-user-123';
twoFAAuth.enable2FA(userId, 'email', 'test@example.com');
const result = twoFAAuth.sendOTP(userId, 'email');
// Check console for OTP (demo mode)
```

### Test SMS OTP
```javascript
const userId = 'test-user-123';
twoFAAuth.enable2FA(userId, 'sms', null, '+1234567890');
const result = twoFAAuth.sendOTP(userId, 'sms');
// Check console for OTP
```

### Test TOTP
```javascript
const userId = 'test-user-123';
const result = twoFAAuth.enable2FA(userId, 'totp');
// Use result.qrCode to set up authenticator
// Use result.totpSecret for manual entry
```

### Test Backup Codes
```javascript
const userId = 'test-user-123';
twoFAAuth.enable2FA(userId, 'email', 'test@example.com');
const result = twoFAAuth.verifyBackupCode(userId, result.backupCodes[0]);
// Result: { valid: true, codesRemaining: 9 }
```

---

## 📱 Mobile Considerations

- ✅ Responsive UI design
- ✅ Touch-friendly buttons
- ✅ Large input fields
- ✅ QR code scanning support
- ✅ Backup code display optimization
- ⚠️ Consider SMS for users without apps

---

## 🔗 File Structure

```
embroidery2/
├── index.html (main app)
├── login.html
├── settings.html
├── 2fa-auth.js (core module)
├── 2fa-ui.js (UI components)
├── 2fa-integration.js (login integration)
├── 2FA_BACKEND_EXAMPLE.js (backend code)
└── 2FA_IMPLEMENTATION_GUIDE.md (this file)
```

---

## 🐛 Troubleshooting

### OTP Not Sent
- Check backend API is running
- Verify email/SMS credentials
- Check rate limiting isn't blocking requests

### TOTP Not Working
- Ensure device clock is synced
- Check secret is correctly encoded in Base32
- Try authenticator app time sync

### Session Timeout Too Quick
- Increase `sessionTimeout` config
- Check `checkInterval` is appropriate

### Backup Codes Not Working
- Verify code hasn't been used before
- Check code format is correct
- Ensure user 2FA is enabled

---

## 📞 Support

For issues or questions:
1. Check browser console for errors
2. Review backend logs
3. Test with demo mode first
4. Verify all dependencies installed

---

## 📄 License

MIT - Free to use and modify

---

**Last Updated**: 2026-05-18
**Version**: 1.0.0