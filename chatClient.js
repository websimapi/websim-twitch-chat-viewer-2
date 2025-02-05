(function() {
  const connectButton = document.getElementById('connect-btn');
  const channelInput = document.getElementById('channel-input');
  const statusDiv = document.getElementById('status');
  const chatBox = document.getElementById('chat-box');

  // Load bad words data and assign to a global variable.
  window.badWordsData = [];
  fetch('en.json')
    .then(response => response.json())
    .then(data => {
      window.badWordsData = data;
    })
    .catch(error => console.error('Error loading bad words data:', error));

  let client = null;

  // Updated addChatMessage with protection against undefined tags
  function addChatMessage(username, message, tags) {
    tags = tags || {};
    const messageDiv = document.createElement('div');
    messageDiv.className = 'chat-message';
    const timestamp = document.createElement('span');
    timestamp.className = 'timestamp';
    timestamp.textContent = new Date().toLocaleTimeString();
    messageDiv.appendChild(timestamp);
    const usernameSpan = document.createElement('span');
    usernameSpan.className = 'username';
    usernameSpan.textContent = (tags['display-name'] || username || 'Anonymous');
    
    // Auto-add TTS user if not present.
    if (!window.ttsManager.ttsState.users.has(username.toLowerCase())) {
      let autoAddUserEnabled = localStorage.getItem('autoAddUserEnabled');
      autoAddUserEnabled = autoAddUserEnabled === null ? true : autoAddUserEnabled === 'true';
      if (autoAddUserEnabled) {
        const voices = window.speechSynthesis.getVoices();
        if (voices.length) {
          const randomVoice = voices[Math.floor(Math.random() * voices.length)].name;
          window.ttsManager.addTTSUser(username.toLowerCase(), randomVoice);
        }
      } else {
        usernameSpan.classList.add('clickable');
        usernameSpan.title = 'Click to add TTS for this user';
        usernameSpan.addEventListener('click', () => {
          const voices = window.speechSynthesis.getVoices();
          if (voices.length) {
            const randomVoice = voices[Math.floor(Math.random() * voices.length)].name;
            window.ttsManager.addTTSUser(username.toLowerCase(), randomVoice);
          }
        });
      }
    }
    messageDiv.appendChild(usernameSpan);
  
    const lowerMessage = message.trim().toLowerCase();
    const gambleTriggers = JSON.parse(localStorage.getItem('gambleTriggers') || JSON.stringify(["!gamblevoice", "!gv", "bonesd3TC"]));
    const gambleEnabled = localStorage.getItem('gambleEnabled') === 'false' ? false : true;
    if (gambleTriggers.some(trigger => message.toLowerCase().startsWith(trigger.toLowerCase()))) {
      if (!gambleEnabled) {
        const disabledMessage = document.createElement('div');
        disabledMessage.className = 'chat-message system-message';
        disabledMessage.innerHTML = `
          <span class="timestamp">${new Date().toLocaleTimeString()}</span>
          <span class="system-text">Gamble Voice command is currently disabled</span>
        `;
        chatBox.appendChild(disabledMessage);
        chatBox.scrollTop = chatBox.scrollHeight;
        window.ttsManager.queueTTSMessage("Gamble Voice command is currently disabled", "system");
        return;
      }
      if (window.ttsManager.ttsState.users.has(username.toLowerCase())) {
        if (isOnGambleCooldown(username.toLowerCase())) {
          const cooldownMessage = document.createElement('div');
          cooldownMessage.className = 'chat-message system-message';
          const remainingTime = Math.ceil((parseInt(localStorage.getItem('gambleCooldown') || 0) * 1000 - (Date.now() - (window.gambleLastUse && window.gambleLastUse[username.toLowerCase()] || 0))) / 1000);
          cooldownMessage.innerHTML = `
            <span class="timestamp">${new Date().toLocaleTimeString()}</span>
            <span class="system-text">${username} must wait ${remainingTime} seconds before using gamble voice again</span>
          `;
          chatBox.appendChild(cooldownMessage);
          chatBox.scrollTop = chatBox.scrollHeight;
          return;
        }
        const voices = window.speechSynthesis.getVoices();
        const currentVoice = window.ttsManager.ttsState.users.get(username.toLowerCase());
        let newVoice;
        do {
          newVoice = voices[Math.floor(Math.random() * voices.length)].name;
        } while (newVoice === currentVoice && voices.length > 1);
        window.ttsManager.updateUserVoice(username.toLowerCase(), newVoice);
        if (!window.gambleLastUse) window.gambleLastUse = {};
        window.gambleLastUse[username.toLowerCase()] = Date.now();
        
        const systemMessage = document.createElement('div');
        systemMessage.className = 'chat-message system-message';
        systemMessage.innerHTML = `
          <span class="timestamp">${new Date().toLocaleTimeString()}</span>
          <span class="system-text">${username} rolled and got a new voice: ${newVoice}</span>
        `;
        chatBox.appendChild(systemMessage);
        chatBox.scrollTop = chatBox.scrollHeight;
        window.ttsManager.queueTTSMessage(`${username} rolled for a new voice`, 'system');
        const triggerMatched = gambleTriggers.find(trigger => message.toLowerCase().startsWith(trigger.toLowerCase()));
        const additionalText = message.slice(triggerMatched.length).trim();
        if (additionalText) {
          window.ttsManager.queueTTSMessage(additionalText, username);
        }
        return;
      }
    }
  
    const colonSpan = document.createElement('span');
    colonSpan.textContent = ': ';
    messageDiv.appendChild(colonSpan);
  
    const messageContent = document.createElement('span');
    const urlRegex = /(https?:\/\/[^\s]+)/gi;
    const urlMatches = [...message.matchAll(urlRegex)];
    
    if (urlMatches.length > 0) {
      let lastIndex = 0;
      urlMatches.forEach(match => {
        const url = match[0];
        const beforeText = message.substring(lastIndex, match.index);
        if (beforeText) {
          const textNode = document.createTextNode(window.chatUtils.censorBadWords(beforeText, window.badWordsData || [], window.ttsManager.ttsState.filterEnabled));
          messageContent.appendChild(textNode);
        }
        if (window.chatUtils.isMusicServiceUrl(url)) {
          const linkElement = window.chatUtils.createLinkElement(url, '');
          messageContent.appendChild(linkElement);
          window.chatUtils.getMediaInfo(url).then(metadata => {
            if (metadata) {
              linkElement.lastChild.textContent = ` (${metadata})`;
            }
          });
        } else {
          const textNode = document.createTextNode(url);
          messageContent.appendChild(textNode);
        }
        lastIndex = match.index + url.length;
      });
      const afterText = message.substring(lastIndex);
      if (afterText) {
        const textNode = document.createTextNode(window.chatUtils.censorBadWords(afterText, window.badWordsData || [], window.ttsManager.ttsState.filterEnabled));
        messageContent.appendChild(textNode);
      }
    } else {
      messageContent.textContent = window.chatUtils.censorBadWords(message, window.badWordsData || [], window.ttsManager.ttsState.filterEnabled);
    }
    messageDiv.appendChild(messageContent);
    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    while (chatBox.children.length > 500) {
      chatBox.removeChild(chatBox.firstChild);
    }
  }

  function isOnGambleCooldown(username) {
    const gambleCooldown = parseInt(localStorage.getItem('gambleCooldown') || 0);
    if (gambleCooldown === 0) return false;
    const lastUse = window.gambleLastUse && window.gambleLastUse[username];
    if (!lastUse) return false;
    const timeSinceLastUse = Date.now() - lastUse;
    return timeSinceLastUse < (gambleCooldown * 1000);
  }

  function connectToChat() {
    const channel = channelInput.value.toLowerCase().trim();
    if (!channel) {
      alert('Please enter a channel name');
      return;
    }
    client = new window.tmi.Client({
      connection: {
        secure: true,
        reconnect: true
      },
      channels: [channel]
    });
    client.connect().catch(console.error);
    client.on('connected', () => {
      statusDiv.className = 'status connected';
      statusDiv.textContent = `Connected to ${channel}'s chat`;
      connectButton.textContent = 'Disconnect';
    });
    client.on('disconnected', () => {
      statusDiv.className = 'status disconnected';
      statusDiv.textContent = 'Disconnected from chat';
      connectButton.textContent = 'Connect';
    });
    client.on('message', (channel, tags, message, self) => {
      // Ensure tags is defined
      tags = tags || {};
      window.aiChatManager.setChatHistory(message);
      if (window.getCustomCommand) {
        const customCmd = window.getCustomCommand(message.trim().toLowerCase());
        if (customCmd) {
          addChatMessage(tags['display-name'] || 'Anonymous', message, tags);
          if (customCmd.type === "tts") {
            window.ttsManager.queueCustomTTSMessage(customCmd.message, customCmd.voice, tags['display-name'] || 'Anonymous');
          } else if (customCmd.type === "audio") {
            playCustomAudio(customCmd.audioData);
          }
          return;
        }
      }
      addChatMessage(tags['display-name'] || 'Anonymous', message, tags);
      window.ttsManager.queueTTSMessage(message, tags['display-name'] || 'Anonymous');
    });
  }

  function disconnectFromChat() {
    if (client) {
      client.disconnect();
      client = null;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    connectButton.addEventListener('click', () => {
      if (client && client.readyState() === 'OPEN') {
        disconnectFromChat();
      } else {
        connectToChat();
      }
    });
    channelInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        connectButton.click();
      }
    });
  });

  window.chatClient = {
    connectToChat,
    disconnectFromChat,
    addChatMessage
  };

  // Placeholder for custom audio playback (if needed)
  window.playCustomAudio = function(audioData) {
    if (Array.isArray(audioData)) {
      audioData = audioData.join('');
    }
    const audio = new Audio(audioData);
    audio.play().catch(error => console.error('Audio Playback Error:', error));
  };
})();