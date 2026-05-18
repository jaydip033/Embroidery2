/**
 * Backend API Routes Example
 * This is an example of how to implement the backend for 2FA
 * 
 * For Node.js/Express:
 */

// ============================================
// NODEMAILER - Send OTP via Email
// ============================================

const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

app.post('/api/send-2fa-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: '🔐 EmbroideryBill - Your 2FA Code',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #1E293B;">🔐 Two-Factor Authentication</h2>
          
          <p>Your verification code is:</p>
          
          <div style="
            background: #F7F2E8;
            padding: 20px;
            border-radius: 8px;
            text-align: center;
            margin: 20px 0;
          ">
            <h1 style="color: #A9763E; letter-spacing: 0.2em; margin: 0;">
              ${otp}
            </h1>
          </div>

          <p style="color: #6B7280; font-size: 14px;">
            This code will expire in 5 minutes.
          </p>

          <p style="color: #6B7280; font-size: 12px;">
            If you didn't request this code, please ignore this email.
          </p>

          <hr style="border: none; border-top: 1px solid #D9C9B4; margin: 20px 0;" />

          <p style="color: #6B7280; font-size: 12px; text-align: center;">
            EmbroideryBill - Professional Billing System
          </p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json({ success: true, message: 'OTP sent successfully' });
  } catch (error) {
    console.error('Error sending OTP:', error);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// ============================================
// TWILIO - Send OTP via SMS
// ============================================

const twilio = require('twilio');

const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

app.post('/api/send-2fa-sms', async (req, res) => {
  try {
    const { phone, otp } = req.body;

    const message = await twilioClient.messages.create({
      body: `🔐 EmbroideryBill: Your verification code is ${otp}. This code expires in 5 minutes.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone
    });

    res.json({ success: true, messageSid: message.sid });
  } catch (error) {
    console.error('Error sending SMS:', error);
    res.status(500).json({ error: 'Failed to send SMS' });
  }
});

// ============================================
// SUPABASE - Store 2FA Settings
// ============================================

const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

app.post('/api/user/2fa/enable', async (req, res) => {
  try {
    const { userId, method, totpSecret, backupCodes } = req.body;

    const { data, error } = await supabase
      .from('user_2fa')
      .upsert({
        user_id: userId,
        enabled: true,
        method: method,
        totp_secret: totpSecret,
        backup_codes: backupCodes,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

    if (error) throw error;

    res.json({ success: true, data });
  } catch (error) {
    console.error('Error enabling 2FA:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/user/2fa/disable', async (req, res) => {
  try {
    const { userId } = req.body;

    const { data, error } = await supabase
      .from('user_2fa')
      .update({ enabled: false })
      .eq('user_id', userId);

    if (error) throw error;

    res.json({ success: true });
  } catch (error) {
    console.error('Error disabling 2FA:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/user/2fa/status/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const { data, error } = await supabase
      .from('user_2fa')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') throw error;

    res.json({
      enabled: !!data,
      method: data?.method,
      backupCodesRemaining: data?.backup_codes ? data.backup_codes.length : 0
    });
  } catch (error) {
    console.error('Error getting 2FA status:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// VERIFY 2FA - Backend Validation
// ============================================

const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

// Verify TOTP
app.post('/api/verify-2fa-totp', async (req, res) => {
  try {
    const { userId, token } = req.body;

    const { data: user2fa, error } = await supabase
      .from('user_2fa')
      .select('totp_secret')
      .eq('user_id', userId)
      .single();

    if (error) throw error;

    const verified = speakeasy.totp.verify({
      secret: user2fa.totp_secret,
      encoding: 'base32',
      token: token,
      window: 2 // Allow 30 seconds before/after
    });

    if (verified) {
      // Update last used
      await supabase
        .from('user_2fa')
        .update({ last_used: new Date().toISOString() })
        .eq('user_id', userId);

      res.json({ valid: true });
    } else {
      res.status(401).json({ valid: false, message: 'Invalid TOTP' });
    }
  } catch (error) {
    console.error('Error verifying TOTP:', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// ENVIRONMENT VARIABLES (.env)
// ============================================

/*
# Email Configuration
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password

# Twilio Configuration
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_PHONE_NUMBER=+1234567890

# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key

# Session Configuration
SESSION_SECRET=your-secret-key
SESSION_TIMEOUT=30

# OTP Configuration
OTP_LENGTH=6
OTP_EXPIRY_MINUTES=5
OTP_MAX_ATTEMPTS=3
*/

// ============================================
// NPM DEPENDENCIES
// ============================================

/*
npm install nodemailer twilio speakeasy qrcode @supabase/supabase-js

// package.json updates:
{
  "dependencies": {
    "nodemailer": "^6.9.0",
    "twilio": "^4.0.0",
    "speakeasy": "^2.0.0",
    "qrcode": "^1.5.3",
    "@supabase/supabase-js": "^2.105.4"
  }
}
*/

// ============================================
// SECURITY BEST PRACTICES
// ============================================

/*
1. RATE LIMITING - Prevent brute force attacks
   - Limit OTP requests to 5 per hour per user
   - Limit verification attempts to 3 per OTP

2. ENCRYPTION - Encrypt sensitive data
   - Encrypt TOTP secrets before storing
   - Encrypt backup codes
   - Use HTTPS only

3. SESSION MANAGEMENT
   - Invalidate 2FA session after 5 minutes
   - Require 2FA on sensitive operations
   - Log all 2FA events

4. DATA PROTECTION
   - Don't log OTPs or TOTP codes
   - Mask phone/email in responses
   - Use database encryption

5. BACKUP CODES
   - Hash backup codes before storing
   - Limit to 10 codes per user
   - Log when used

6. MONITORING
   - Alert on multiple failed attempts
   - Track suspicious login patterns
   - Monitor for 2FA bypass attempts
*/

// ============================================
// RATE LIMITING MIDDLEWARE
// ============================================

const rateLimit = require('express-rate-limit');

const otpLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 3, // 3 requests per minute
  message: 'Too many OTP requests. Please try again later.'
});

app.post('/api/send-2fa-otp', otpLimiter, async (req, res) => {
  // ... rest of code
});

app.post('/api/send-2fa-sms', otpLimiter, async (req, res) => {
  // ... rest of code
});

// ============================================
// LOGGING
// ============================================

function log2FAEvent(userId, eventType, details) {
  console.log({
    timestamp: new Date().toISOString(),
    userId,
    eventType, // 'enable', 'disable', 'verify_success', 'verify_failed', etc.
    details,
    ipAddress: req.ip,
    userAgent: req.get('user-agent')
  });

  // Store in database for audit trail
  supabase
    .from('2fa_logs')
    .insert({
      user_id: userId,
      event_type: eventType,
      details: details,
      timestamp: new Date().toISOString()
    })
    .catch(err => console.error('Failed to log 2FA event:', err));
}

module.exports = {
  sendOTPEmail: (email, otp) => { /* ... */ },
  sendOTPSMS: (phone, otp) => { /* ... */ },
  verify2FA: (userId, otp) => { /* ... */ }
};