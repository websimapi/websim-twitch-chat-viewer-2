(function() {
  // Modal management for Gamble Settings and Custom Commands modals
  document.addEventListener('DOMContentLoaded', () => {
    // Gamble Settings Modal
    const gambleSettingsBtn = document.getElementById('gamble-settings-btn');
    const gambleSettingsModal = document.getElementById('gamble-settings-modal');
    const closeGambleSettingsBtn = document.getElementById('close-gamble-settings-btn');
    if (gambleSettingsBtn && gambleSettingsModal) {
      gambleSettingsBtn.addEventListener('click', () => {
        gambleSettingsModal.style.display = 'block';
      });
    }
    if (closeGambleSettingsBtn && gambleSettingsModal) {
      closeGambleSettingsBtn.addEventListener('click', () => {
        gambleSettingsModal.style.display = 'none';
      });
    }
    // Allow closing the modal when clicking outside the modal content
    window.addEventListener('click', (e) => {
      if (e.target === gambleSettingsModal) {
        gambleSettingsModal.style.display = 'none';
      }
    });

    // Custom Commands Modal
    const customCommandsBtn = document.getElementById('custom-commands-btn');
    const customCommandsModal = document.getElementById('custom-commands-modal');
    const closeCustomCommandsBtn = document.getElementById('close-custom-commands');
    if (customCommandsBtn && customCommandsModal) {
      customCommandsBtn.addEventListener('click', () => {
        customCommandsModal.style.display = 'block';
      });
    }
    if (closeCustomCommandsBtn && customCommandsModal) {
      closeCustomCommandsBtn.addEventListener('click', () => {
        customCommandsModal.style.display = 'none';
      });
    }
    // Allow closing the custom commands modal when clicking outside the modal content
    window.addEventListener('click', (e) => {
      if (e.target === customCommandsModal) {
        customCommandsModal.style.display = 'none';
      }
    });
  });
})();