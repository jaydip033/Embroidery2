/**
 * 2FA User Interface Module
 * Handles UI components for 2FA setup and verification
 */

const twoFAUI = (() => {
  let currentUserId = null;

  const STYLES = `
    .overlay-2fa { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 1rem; }
    .modal-2fa { background: var(--card); border-radius: 1rem; padding: 2rem; max-width: 500px; width: 100%; max-height: 90vh; overflow-y: auto; }
    .modal-2fa h2 { font-size: 1.5rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--text); }
    .modal-2fa p { color: var(--muted); margin-bottom: 1.5rem; font-size: 0.95rem; }
    .methods-grid { display: grid; gap: 1rem; margin-bottom: 1.5rem; }
    .method-card { border: 2px solid var(--border); border-radius: 0.75rem; padding: 1rem; cursor: pointer; transition: all 0.2s; text-align: center; }
    .method-card:hover { border-color: var(--accent); background: rgba(169,118,62,0.05); }
    .method-card h4 { font-size: 1.1rem; font-weight: 600; margin: 0.5rem 0; color: var(--text); }
    .method-card p { font-size: 0.85rem; margin: 0; }
    .qr-code-container { text-align: center; padding: 1.5rem; background: var(--bg); border-radius: 0.75rem; margin: 1rem 0; }
    .qr-code-container img { max-width: 250px; height: auto; border-radius: 0.5rem; }
    .secret-display { background: var(--bg); padding: 1rem; border-radius: 0.75rem; font-family: monospace; font-size: 0.9rem; word-break: break-all; margin: 1rem 0; color: var(--text); }
    .backup-codes { background: var(--bg); padding: 1rem; border-radius: 0.75rem; margin: 1rem 0; max-height: 300px; overflow-y: auto; }
    .backup-code { padding: 0.5rem; margin: 0.25rem 0; background: var(--card); border: 1px solid var(--border); border-radius: 0.4rem; font-family: monospace; font-size: 0.85rem; display: flex; justify-content: space-between; align-items: center; }
    .copy-btn { background: var(--accent); color: white; border: none; padding: 0.3rem 0.6rem; border-radius: 0.3rem; cursor: pointer; font-size: 0.75rem; }
    .otp-input { font-size: 1.2rem; letter-spacing: 0.5rem; text-align: center; font-family: monospace; font-weight: bold; }
    .otp-input-container { margin: 1.5rem 0; }
    .otp-input-container label { display: block; font-weight: 600; margin-bottom: 0.5rem; color: var(--muted); }
    .button-group { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .btn-2fa { padding: 0.75rem 1.5rem; border-radius: 0.5rem; font-weight: 500; cursor: pointer; border: none; transition: opacity 0.2s; font-size: 0.95rem; }
    .btn-2fa-primary { background: var(--accent); color: #0F172A; }
    .btn-2fa-danger { background: var(--danger); color: white; }
    .btn-2fa-secondary { background: var(--bg); color: var(--text); border: 1px solid var(--border); }
    .btn-2fa:hover { opacity: 0.85; }
    .status-badge { display: inline-block; padding: 0.5rem 1rem; border-radius: 999px; font-size: 0.85rem; font-weight: 600; }
    .status-badge.enabled { background: #DCFCE7; color: #166534; }
    .status-badge.disabled { background: #FEE2E2; color: #991B1B; }
    .error-message { background: #FEE2E2; color: #991B1B; padding: 0.75rem 1rem; border-radius: 0.5rem; margin-bottom: 1rem; font-size: 0.9rem; }
    .settings-panel { display: flex; flex-direction: column; gap: 1.5rem; }
    .settings-section { border-bottom: 1px solid var(--border); padding-bottom: 1.5rem; }
    .settings-section:last-child { border-bottom: none; }
    .settings-section h3 { font-size: 1.05rem; font-weight: 600; margin-bottom: 1rem; color: var(--text); }
    .info-text { font-size: 0.85rem; color: var(--muted); margin-top: 0.5rem; }
  `;

  function initStyles() {
    if (!document.getElementById('2fa-styles')) {
      const style = document.createElement('style');
      style.id = '2fa-styles';
      style.textContent = STYLES;
      document.head.appendChild(style);
    }
  }

  function create2FASetupModal() {
    return `
      <div class="overlay-2fa" id="2fa-setup-overlay">
        <div class="modal-2fa">
          <h2>🔐 Enable Two-Factor Authentication</h2>
          <p>Choose your preferred authentication method:</p>
          <div class="methods-grid">
            <div class="method-card" onclick="twoFAUI.selectMethod('email')">
              <div style="font-size: 2rem;">📧</div>
              <h4>Email OTP</h4>
              <p>Receive codes via email</p>
            </div>
            <div class="method-card" onclick="twoFAUI.selectMethod('sms')">
              <div style="font-size: 2rem;">📱</div>
              <h4>SMS OTP</h4>
              <p>Receive codes via SMS</p>
            </div>
            <div class="method-card" onclick="twoFAUI.selectMethod('totp')">
              <div style="font-size: 2rem;">🔑</div>
              <h4>Authenticator App</h4>
              <p>Use Google Authenticator</p>
            </div>
          </div>
          <div class="button-group">
            <button class="btn-2fa btn-2fa-secondary" onclick="document.getElementById('2fa-setup-overlay').remove()">Cancel</button>
          </div>
        </div>
      </div>
    `;
  }

  function createOTPVerificationPanel(method) {
    const methodLabel = method === 'email' ? 'Email' : method === 'sms' ? 'SMS' : 'Authenticator';
    return `
      <div class="overlay-2fa" id="2fa-verify-overlay">
        <div class="modal-2fa">
          <h2>🔐 Verify Your Identity</h2>
          <p>Enter the 6-digit code sent to your ${methodLabel.toLowerCase()}:</p>
          <div class="otp-input-container">
            <label for="2fa-otp-input">Verification Code</label>
            <input type="text" id="2fa-otp-input" class="otp-input" placeholder="000000" maxlength="6" inputmode="numeric" />
            <div class="info-text">Code expires in 5 minutes</div>
          </div>
          <div class="button-group">
            <button class="btn-2fa btn-2fa-primary" onclick="dispatchEvent(new Event('2fa-verify-click'))">Verify</button>
            <button class="btn-2fa btn-2fa-secondary" onclick="document.getElementById('2fa-verify-overlay').remove()">Cancel</button>
          </div>
        </div>
      </div>
    `;
  }

  function create2FASettingsPanel() {
    const userId = currentUserId;
    const status = twoFAAuth.get2FAStatus(userId);
    
    if (!status.enabled) {
      return `
        <div class="settings-panel">
          <div class="settings-section">
            <h3>Two-Factor Authentication</h3>
            <p style="color: var(--muted); margin-bottom: 1rem;">Secure your account with an additional layer of protection.</p>
            <div class="status-badge disabled">🔓 Disabled</div>
            <div class="button-group" style="margin-top: 1rem;">
              <button class="btn-2fa btn-2fa-primary" onclick="twoFAUI.openSetupModal()">Enable 2FA</button>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="settings-panel">
        <div class="settings-section">
          <h3>Two-Factor Authentication</h3>
          <div class="status-badge enabled">✓ Enabled</div>
          <div style="margin-top: 1rem; padding: 1rem; background: var(--bg); border-radius: 0.75rem;">
            <p style="margin: 0 0 0.5rem 0;"><strong>Method:</strong> ${status.method.toUpperCase()}</p>
            ${status.email ? `<p style="margin: 0.5rem 0;"><strong>Email:</strong> ${status.email}</p>` : ''}
            ${status.phone ? `<p style="margin: 0.5rem 0;"><strong>Phone:</strong> ${status.phone}</p>` : ''}
            <p style="margin: 0.5rem 0 0 0;"><strong>Backup Codes:</strong> ${status.backupCodesRemaining} remaining</p>
          </div>
          <div class="button-group" style="margin-top: 1rem;">
            <button class="btn-2fa btn-2fa-secondary" onclick="twoFAUI.changeMethod()">Change Method</button>
            <button class="btn-2fa btn-2fa-secondary" onclick="twoFAUI.regenerateCodes()">Regenerate Codes</button>
            <button class="btn-2fa btn-2fa-danger" onclick="twoFAUI.disable2FA()">Disable 2FA</button>
          </div>
        </div>
        <div class="settings-section">
          <h3>📋 Backup Codes</h3>
          <p style="color: var(--muted); font-size: 0.9rem;">Save these codes in a secure location.</p>
          <button class="btn-2fa btn-2fa-secondary" onclick="twoFAUI.downloadBackupCodes()">Download Backup Codes</button>
        </div>
      </div>
    `;
  }

  function openSetupModal() {
    initStyles();
    const html = create2FASetupModal();
    const div = document.createElement('div');
    div.innerHTML = html;
    document.body.appendChild(div.firstElementChild);
  }

  function selectMethod(method) {
    const userId = currentUserId;
    const email = localStorage.getItem('currentUserEmail') || 'user@embroiderybill.com';
    const phone = localStorage.getItem('currentUserPhone') || '+1234567890';

    const result = twoFAAuth.enable2FA(userId, method, email, phone);

    if (!result.success) {
      showError(result.error);
      return;
    }

    document.getElementById('2fa-setup-overlay')?.remove();

    if (method === 'totp') {
      showTOTPSetup(result.totpSecret, result.qrCode, result.backupCodes);
    } else {
      showBackupCodes(result.backupCodes, method);
    }
  }

  function showTOTPSetup(secret, qrCode, backupCodes) {
    const html = `
      <div class="overlay-2fa">
        <div class="modal-2fa">
          <h2>🔑 Set Up Authenticator App</h2>
          <p>Scan this QR code with your authenticator app:</p>
          <div class="qr-code-container">
            <img src="https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrCode)}" alt="QR Code" />
          </div>
          <p style="text-align: center; color: var(--muted); font-size: 0.9rem;">Can't scan? Enter manually:</p>
          <div class="secret-display">${secret}</div>
          <button class="btn-2fa btn-2fa-primary" style="width: 100%;" onclick="alert('✓ Authenticator configured'); this.parentElement.parentElement.parentElement.remove();">Continue</button>
        </div>
      </div>
    `;
    
    const div = document.createElement('div');
    div.innerHTML = html;
    document.body.appendChild(div.firstElementChild);
  }

  function showBackupCodes(codes, method) {
    let html = `
      <div class="overlay-2fa">
        <div class="modal-2fa">
          <h2>💾 Save Your Backup Codes</h2>
          <p>Save these codes in a secure location.</p>
          <div class="backup-codes">
    `;

    codes.forEach(code => {
      html += `
        <div class="backup-code">
          <span>${code}</span>
          <button class="copy-btn" onclick="navigator.clipboard.writeText('${code}'); alert('Copied!')">Copy</button>
        </div>
      `;
    });

    html += `
          </div>
          <div class="button-group" style="margin-top: 1rem;">
            <button class="btn-2fa btn-2fa-secondary" onclick="twoFAUI.downloadBackupCodes()">📥 Download</button>
            <button class="btn-2fa btn-2fa-primary" onclick="this.parentElement.parentElement.parentElement.remove(); alert('✓ 2FA enabled!');">✓ Done</button>
          </div>
        </div>
      </div>
    `;

    const div = document.createElement('div');
    div.innerHTML = html;
    document.body.appendChild(div.firstElementChild);
  }

  function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = '❌ ' + message;
    errorDiv.style.position = 'fixed';
    errorDiv.style.top = '1rem';
    errorDiv.style.right = '1rem';
    errorDiv.style.zIndex = '10000';
    document.body.appendChild(errorDiv);
    setTimeout(() => errorDiv.remove(), 3000);
  }

  function downloadBackupCodes() {
    const codes = ['CODE1', 'CODE2', 'CODE3', 'CODE4', 'CODE5', 'CODE6', 'CODE7', 'CODE8', 'CODE9', 'CODE10'];
    const content = `EmbroideryBill - 2FA Backup Codes\nGenerated: ${new Date().toISOString()}\n\n${codes.join('\n')}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `embroidery-2fa-backup-codes-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function disable2FA() {
    if (confirm('Disable two-factor authentication?')) {
      const userId = currentUserId;
      twoFAAuth.disable2FA(userId);
      alert('✓ 2FA disabled');
      location.reload();
    }
  }

  function changeMethod() {
    openSetupModal();
  }

  function regenerateCodes() {
    if (confirm('Regenerate backup codes? Old codes will no longer work.')) {
      const userId = currentUserId;
      const result = twoFAAuth.regenerateBackupCodes(userId);
      if (result.success) {
        showBackupCodes(result.backupCodes, 'regenerated');
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStyles);
  } else {
    initStyles();
  }

  return {
    currentUserId,
    create2FASetupModal,
    createOTPVerificationPanel,
    create2FASettingsPanel,
    openSetupModal,
    selectMethod,
    showTOTPSetup,
    showBackupCodes,
    showError,
    downloadBackupCodes,
    disable2FA,
    changeMethod,
    regenerateCodes
  };
})();

window.twoFAUI = twoFAUI;