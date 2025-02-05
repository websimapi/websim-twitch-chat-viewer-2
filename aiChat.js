(function() {
  let aiChatHistory = "";
  let aiChatEnabled = localStorage.getItem('aiChatEnabled') === 'false' ? false : true;
  let aiChatInterval = parseInt(localStorage.getItem('aiChatInterval')) || 180;
  let aiChatAutoRun = localStorage.getItem('aiChatAutoRun') === 'false' ? false : true;
  let aiChatConfigs = [];
  const AI_CHAT_CONFIGS_KEY = 'aiChatConfigs';

  function loadAIChatConfigs() {
    const stored = localStorage.getItem(AI_CHAT_CONFIGS_KEY);
    if (stored) {
      try {
        aiChatConfigs = JSON.parse(stored);
      } catch (e) {
        console.error('Error parsing aiChatConfigs', e);
        aiChatConfigs = [];
      }
    }
    if (!aiChatConfigs.length) {
      // Create a default AI Chat agent if none is defined.
      const voices = window.speechSynthesis.getVoices();
      const defaultVoice = voices.length ? voices[0].name : '';
      aiChatConfigs = [{
        id: Date.now(),
        name: 'Default AI',
        context: '',
        voice: defaultVoice
      }];
      saveAIChatConfigs();
    }
  }

  function saveAIChatConfigs() {
    localStorage.setItem(AI_CHAT_CONFIGS_KEY, JSON.stringify(aiChatConfigs));
    populateManualAISelector();
    populateAIChatConfigsUI();
  }

  function populateAIChatConfigsUI() {
    const listDiv = document.getElementById('ai-chat-configs-list');
    if (!listDiv) return;
    listDiv.innerHTML = '';
    if (!aiChatConfigs.length) {
      listDiv.innerHTML = '<p style="font-size:1em; color:#666;">No AI agents defined.</p>';
      return;
    }
    aiChatConfigs.forEach((ai, index) => {
      const container = document.createElement('div');
      container.style.display = 'flex';
      container.style.flexDirection = 'column';
      container.style.border = '1px solid #ccc';
      container.style.borderRadius = '4px';
      container.style.padding = '8px';
      container.style.marginBottom = '8px';
      
      // Header with agent name and remove button.
      const headerDiv = document.createElement('div');
      headerDiv.style.display = 'flex';
      headerDiv.style.justifyContent = 'space-between';
      headerDiv.style.alignItems = 'center';
      const title = document.createElement('strong');
      title.textContent = ai.name || 'Unnamed AI';
      headerDiv.appendChild(title);
      const removeBtn = document.createElement('button');
      removeBtn.textContent = 'Remove';
      removeBtn.style.background = '#dc3545';
      removeBtn.style.color = '#fff';
      removeBtn.style.border = 'none';
      removeBtn.style.borderRadius = '4px';
      removeBtn.style.cursor = 'pointer';
      removeBtn.addEventListener('click', () => {
        aiChatConfigs.splice(index, 1);
        saveAIChatConfigs();
      });
      headerDiv.appendChild(removeBtn);
      container.appendChild(headerDiv);
      
      // Agent Name Input
      const nameLabel = document.createElement('label');
      nameLabel.textContent = 'Agent Name:';
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.placeholder = 'Enter agent name';
      nameInput.value = ai.name;
      nameInput.style.marginTop = '4px';
      nameInput.addEventListener('input', (e) => {
        ai.name = e.target.value;
        saveAIChatConfigs();
      });
      nameLabel.appendChild(nameInput);
      container.appendChild(nameLabel);

      // Context Instructions Textarea
      const contextLabel = document.createElement('label');
      contextLabel.textContent = 'Agent Context (instructions for the AI):';
      const contextTextarea = document.createElement('textarea');
      contextTextarea.style.width = '100%';
      contextTextarea.style.minHeight = '50px';
      contextTextarea.placeholder = 'Enter context details for this AI (e.g., tone, style, specific instructions)';
      contextTextarea.value = ai.context;
      contextTextarea.addEventListener('input', (e) => {
        ai.context = e.target.value;
        saveAIChatConfigs();
      });
      contextLabel.appendChild(contextTextarea);
      container.appendChild(contextLabel);

      // TTS Voice selection for the AI agent
      const voiceLabel = document.createElement('label');
      voiceLabel.textContent = 'TTS Voice:';
      const voiceSelect = document.createElement('select');
      voiceSelect.addEventListener('change', (e) => {
        ai.voice = e.target.value;
        saveAIChatConfigs();
      });
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) {
        const option = document.createElement('option');
        option.textContent = 'Loading voices...';
        voiceSelect.appendChild(option);
      } else {
        voices.forEach(voice => {
          const option = document.createElement('option');
          option.value = voice.name;
          option.textContent = `${voice.name} (${voice.lang})`;
          if (voice.name === ai.voice) {
            option.selected = true;
          }
          voiceSelect.appendChild(option);
        });
      }
      voiceLabel.appendChild(voiceSelect);
      container.appendChild(voiceLabel);
      
      listDiv.appendChild(container);
    });
  }

  function populateManualAISelector() {
    const aiChatManualSelector = document.getElementById('ai-chat-manual-selector');
    if (!aiChatManualSelector) return;
    aiChatManualSelector.innerHTML = '';
    aiChatConfigs.forEach(ai => {
      const option = document.createElement('option');
      option.value = ai.id;
      option.textContent = ai.name;
      aiChatManualSelector.appendChild(option);
    });
  }

  let aiChatTimer = null;
  function setAIChatTimer() {
    if (aiChatTimer) {
      clearInterval(aiChatTimer);
      aiChatTimer = null;
    }
    if (aiChatEnabled && aiChatAutoRun) {
      aiChatTimer = setInterval(() => processAIChat(), aiChatInterval * 1000);
    }
  }

  async function processAIChat(manualSelectedId) {
    if (!aiChatEnabled) return;
    if (!aiChatHistory.trim()) return;
    // Feed up to 1000 characters of recent chat messages as context.
    const contextText = aiChatHistory.slice(-1000);

    let aiAgent;
    if (manualSelectedId) {
      aiAgent = aiChatConfigs.find(ai => ai.id === manualSelectedId);
    } else {
      aiAgent = aiChatConfigs[Math.floor(Math.random() * aiChatConfigs.length)];
    }
    if (!aiAgent) return;

    // Construct the prompt including the AI agent context and recent messages.
    const promptText = `Agent Instructions: ${aiAgent.context || 'None'}\nRecent chat messages (max 1000 chars):\n${contextText}\nRespond with a JSON object in the format {"TTS":"<your response>"} to provide your commentary.`;
    try {
      const response = await fetch('/api/ai_completion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ prompt: promptText })
      });
      const data = await response.json();
      if (data && data.TTS) {
        window.ttsManager.queueCustomTTSMessage(data.TTS, aiAgent.voice, aiAgent.name);
      }
    } catch (error) {
      console.error('Error processing AI Chat:', error);
    }
    aiChatHistory = "";
  }

  window.aiChatManager = {
    loadAIChatConfigs,
    saveAIChatConfigs,
    populateAIChatConfigsUI,
    populateManualAISelector,
    setAIChatTimer,
    processAIChat,
    setChatHistory: function(msg) { aiChatHistory += msg + "\n"; }
  };

  document.addEventListener('DOMContentLoaded', () => {
    const aiChatSettingsBtn = document.getElementById('ai-chat-settings-btn');
    const closeAIChatSettingsBtn = document.getElementById('close-ai-chat-settings');
    const aiChatEnabledCheckbox = document.getElementById('ai-chat-enabled');
    const aiChatIntervalInput = document.getElementById('ai-chat-interval');
    const aiChatAutoRunCheckbox = document.getElementById('ai-chat-auto-run');
    const aiChatManualTriggerBtn = document.getElementById('ai-chat-manual-trigger');
    const addAIChatBtn = document.getElementById('add-ai-chat-btn');

    if (aiChatSettingsBtn) {
      aiChatSettingsBtn.addEventListener('click', () => {
        const modal = document.getElementById('ai-chat-settings-modal');
        modal.style.display = 'block';
        loadAIChatConfigs();
        populateAIChatConfigsUI();
        populateManualAISelector();

        aiChatEnabledCheckbox.checked = aiChatEnabled;
        aiChatIntervalInput.value = aiChatInterval;
        aiChatAutoRunCheckbox.checked = aiChatAutoRun;
      });
    }

    if (closeAIChatSettingsBtn) {
      closeAIChatSettingsBtn.addEventListener('click', () => {
        const modal = document.getElementById('ai-chat-settings-modal');
        modal.style.display = 'none';
      });
    }

    aiChatEnabledCheckbox.addEventListener('change', () => {
      aiChatEnabled = aiChatEnabledCheckbox.checked;
      localStorage.setItem('aiChatEnabled', aiChatEnabled);
      setAIChatTimer();
    });

    aiChatIntervalInput.addEventListener('change', () => {
      aiChatInterval = parseInt(aiChatIntervalInput.value) || 180;
      localStorage.setItem('aiChatInterval', aiChatInterval);
      setAIChatTimer();
    });

    aiChatAutoRunCheckbox.addEventListener('change', () => {
      aiChatAutoRun = aiChatAutoRunCheckbox.checked;
      localStorage.setItem('aiChatAutoRun', aiChatAutoRun);
      setAIChatTimer();
    });

    aiChatManualTriggerBtn.addEventListener('click', () => {
      const selectedId = parseInt(document.getElementById('ai-chat-manual-selector').value);
      processAIChat(selectedId);
    });

    if (addAIChatBtn) {
      addAIChatBtn.addEventListener('click', () => {
        const voices = window.speechSynthesis.getVoices();
        const defaultVoice = voices.length ? voices[0].name : '';
        const newAI = {
          id: Date.now(),
          name: 'New AI Agent',
          context: '',
          voice: defaultVoice
        };
        aiChatConfigs.push(newAI);
        saveAIChatConfigs();
      });
    }

    setAIChatTimer();
  });
})();