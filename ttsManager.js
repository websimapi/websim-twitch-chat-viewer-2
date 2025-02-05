(function() {
  const tts = window.speechSynthesis;
  const ttsState = {
    enabled: localStorage.getItem('ttsEnabled') === 'false' ? false : true,
    filterEnabled: localStorage.getItem('ttsFilterEnabled') === 'false' ? false : true,
    users: new Map(JSON.parse(localStorage.getItem('ttsUsers') || '[]')),
    queue: [],
    speaking: false,
    currentUtterance: null
  };

  let mutedUsers = new Set(JSON.parse(localStorage.getItem('mutedUsers') || '[]'));

  function updateQueueDisplay() {
    const queueDisplay = document.getElementById('tts-queue-display');
    const currentDisplay = document.getElementById('tts-current-display');
    
    if (ttsState.currentUtterance) {
      currentDisplay.innerHTML = `
        <div class="current-item">
          <span class="current-icon">🔊</span>
          <span class="current-text">${ttsState.currentUtterance.displayText}</span>
          <span class="current-username">${ttsState.currentUtterance.username}</span>
        </div>
      `;
    } else {
      currentDisplay.innerHTML = '<div class="empty-current">Nothing read yet</div>';
    }
    if (ttsState.queue.length === 0) {
      queueDisplay.innerHTML = '<div class="empty-queue">Queue is empty</div>';
      return;
    }
    queueDisplay.innerHTML = ttsState.queue.map((utterance, index) => `
      <div class="queue-item">
        <span class="queue-number">${index + 1}.</span>
        <span class="queue-username">${utterance.username}</span>
        <span class="queue-text">${utterance.displayText}</span>
      </div>
    `).join('');
  }

  function resetTTS() {
    if (tts.speaking) {
      tts.cancel();
    }
    ttsState.speaking = false;
    processTTSQueue();
  }

  function processTTSQueue() {
    if (!ttsState.enabled || ttsState.speaking || ttsState.queue.length === 0) {
      updateQueueDisplay();
      return;
    }
    ttsState.speaking = true;
    const utterance = ttsState.queue.shift();
    ttsState.currentUtterance = utterance;
    updateQueueDisplay();
    
    utterance.onstart = () => { updateQueueDisplay(); };

    utterance.onend = () => {
      ttsState.speaking = false;
      processTTSQueue();
    };

    utterance.onerror = () => {
      console.error('TTS Error during playback');
      resetTTS();
    };

    try {
      tts.speak(utterance);
    } catch (error) {
      console.error('TTS Speak Error:', error);
      resetTTS();
    }
  }

  function clearTTSQueue() {
    ttsState.queue = [];
    if (tts.speaking) {
      tts.cancel();
    }
    ttsState.speaking = false;
    updateQueueDisplay();
  }

  function queueTTSMessage(text, username) {
    username = username.toLowerCase();
    if (mutedUsers.has(username)) return;
    if (!ttsState.enabled || !ttsState.users.has(username)) {
      return;
    }
    const chunks = window.chatUtils.splitMessageIntoChunks(
      text,
      window.badWordsData || [],
      ttsState.filterEnabled
    );
    const voiceName = ttsState.users.get(username);
    const voices = tts.getVoices();
    const voice = voices.find(v => v.name === voiceName);
    chunks.forEach(([ttsText, displayText]) => {
      const utterance = new SpeechSynthesisUtterance(ttsText);
      if (voice) {
        utterance.voice = voice;
      }
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;
      utterance.username = username;
      utterance.displayText = displayText;
      utterance.onerror = (event) => {
        console.error('TTS Error:', event);
        resetTTS();
      };
      ttsState.queue.push(utterance);
      updateQueueDisplay();
    });
    processTTSQueue();
  }

  function queueCustomTTSMessage(text, voiceName, username) {
    const chunks = window.chatUtils.splitMessageIntoChunks(
      text,
      window.badWordsData || [],
      ttsState.filterEnabled
    );
    const voices = tts.getVoices();
    const voice = voices.find(v => v.name === voiceName);
    chunks.forEach(([ttsText, displayText]) => {
      const utterance = new SpeechSynthesisUtterance(ttsText);
      if (voice) {
        utterance.voice = voice;
      }
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;
      utterance.username = username;
      utterance.displayText = displayText;
      utterance.onerror = (event) => {
        console.error('TTS Error:', event);
        resetTTS();
      };
      ttsState.queue.push(utterance);
      updateQueueDisplay();
    });
    processTTSQueue();
  }

  function addTTSUser(username, voiceName) {
    if (!ttsState.users.has(username)) {
      ttsState.users.set(username, voiceName);
      saveTTSState();
      updateTTSUsersList();
    }
  }

  function removeTTSUser(username) {
    ttsState.users.delete(username);
    saveTTSState();
    updateTTSUsersList();
  }

  function updateUserVoice(username, voiceName) {
    if (ttsState.users.has(username)) {
      ttsState.users.set(username, voiceName);
      const voices = tts.getVoices();
      const newVoice = voices.find(v => v.name === voiceName);
      if (newVoice) {
        ttsState.queue.forEach(utterance => {
          if (utterance.username === username) {
            utterance.voice = newVoice;
          }
        });
      }
      saveTTSState();
      updateTTSUsersList();
    }
  }

  function updateTTSUsersList() {
    const voices = tts.getVoices();
    const ttsUsersList = document.getElementById('tts-users');
    if (!voices.length) {
      setTimeout(updateTTSUsersList, 100);
      return;
    }
    ttsUsersList.innerHTML = '';
    ttsState.users.forEach((voiceName, username) => {
      const div = document.createElement('div');
      div.className = 'tts-user';
      const voiceSelectHTML = `
        <select onchange="window.ttsManager.updateUserVoice('${username}', this.value)">
          ${voices.map(voice => 
            `<option value="${voice.name}" ${voice.name === voiceName ? 'selected' : ''}>
              ${voice.name} (${voice.lang})
            </option>`
          ).join('')}
        </select>
      `;
      const isMuted = mutedUsers.has(username);
      const muteButton = `<button onclick="window.ttsManager.toggleMuteUser('${username}')" class="control-btn ${isMuted ? 'toggle-btn off' : 'toggle-btn'}">${isMuted ? 'Unmute' : 'Mute'}</button>`;
      div.innerHTML = `
        <span>${username}</span>
        ${voiceSelectHTML}
        ${muteButton}
        <button onclick="window.ttsManager.removeTTSUser('${username}')">×</button>
      `;
      ttsUsersList.appendChild(div);
    });
  }

  function toggleMuteUser(username) {
    username = username.toLowerCase();
    if (mutedUsers.has(username)) {
      mutedUsers.delete(username);
    } else {
      mutedUsers.add(username);
    }
    localStorage.setItem('mutedUsers', JSON.stringify(Array.from(mutedUsers)));
    updateTTSUsersList();
  }

  function loadTTSState() {
    ttsState.users = new Map(JSON.parse(localStorage.getItem('ttsUsers') || '[]'));
    const ttsToggleButton = document.getElementById('tts-toggle');
    const ttsFilterToggleButton = document.getElementById('tts-filter-toggle');
    const autoAddUserToggle = document.getElementById('auto-add-user-toggle');
    
    ttsToggleButton.textContent = ttsState.enabled ? 'TTS Enabled' : 'TTS Disabled';
    ttsToggleButton.classList.toggle('off', !ttsState.enabled);
    ttsFilterToggleButton.textContent = ttsState.filterEnabled ? 'Filter Enabled' : 'Filter Disabled';
    ttsFilterToggleButton.classList.toggle('off', !ttsState.filterEnabled);
    
    updateTTSUsersList();
    let autoAddUserEnabled = localStorage.getItem('autoAddUserEnabled');
    autoAddUserEnabled = autoAddUserEnabled === null ? true : autoAddUserEnabled === 'true';
    autoAddUserToggle.textContent = autoAddUserEnabled ? 'Auto Add User: On' : 'Auto Add User: Off';
  }

  function saveTTSState() {
    localStorage.setItem('ttsEnabled', ttsState.enabled);
    localStorage.setItem('ttsFilterEnabled', ttsState.filterEnabled);
    localStorage.setItem('ttsUsers', JSON.stringify(Array.from(ttsState.users.entries())));
  }

  window.ttsManager = {
    ttsState,
    updateQueueDisplay,
    resetTTS,
    processTTSQueue,
    clearTTSQueue,
    queueTTSMessage,
    queueCustomTTSMessage,
    addTTSUser,
    removeTTSUser,
    updateUserVoice,
    updateTTSUsersList,
    toggleMuteUser,
    loadTTSState,
    saveTTSState
  };

  document.addEventListener('DOMContentLoaded', () => {
    const ttsToggleButton = document.getElementById('tts-toggle');
    const ttsClearQueueButton = document.getElementById('tts-clear-queue');
    const ttsAddForm = document.getElementById('tts-add-form');
    const ttsUsernameInput = document.getElementById('tts-username');
    const ttsVoiceSelect = document.getElementById('tts-voice-select');
    const ttsFilterToggleButton = document.getElementById('tts-filter-toggle');
    const autoAddUserToggle = document.getElementById('auto-add-user-toggle');

    ttsToggleButton.addEventListener('click', () => {
      ttsState.enabled = !ttsState.enabled;
      ttsToggleButton.textContent = ttsState.enabled ? 'TTS Enabled' : 'TTS Disabled';
      ttsToggleButton.classList.toggle('off', !ttsState.enabled);
      if (!ttsState.enabled) {
        clearTTSQueue();
      }
      saveTTSState();
    });

    ttsClearQueueButton.addEventListener('click', clearTTSQueue);

    ttsAddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const username = ttsUsernameInput.value.toLowerCase().trim();
      const voiceName = ttsVoiceSelect.value;
      if (username) {
        addTTSUser(username, voiceName);
        ttsUsernameInput.value = '';
      }
    });

    ttsFilterToggleButton.addEventListener('click', () => {
      ttsState.filterEnabled = !ttsState.filterEnabled;
      ttsFilterToggleButton.textContent = ttsState.filterEnabled ? 'Filter Enabled' : 'Filter Disabled';
      ttsFilterToggleButton.classList.toggle('off', !ttsState.filterEnabled);
      saveTTSState();
    });

    autoAddUserToggle.addEventListener('click', () => {
      let autoAddUserEnabled = localStorage.getItem('autoAddUserEnabled');
      autoAddUserEnabled = autoAddUserEnabled === null ? true : autoAddUserEnabled === 'true';
      autoAddUserEnabled = !autoAddUserEnabled;
      localStorage.setItem('autoAddUserEnabled', autoAddUserEnabled);
      autoAddUserToggle.textContent = autoAddUserEnabled ? 'Auto Add User: On' : 'Auto Add User: Off';
    });

    loadTTSState();
  });
})();