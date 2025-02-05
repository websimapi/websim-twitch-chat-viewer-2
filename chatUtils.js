(function() {
  window.chatUtils = {
    // Mock: returns null for media info; you can implement real logic later.
    getMediaInfo: async function(url) {
      return null;
    },
    isMusicServiceUrl: function(url) {
      return url.match(/youtube\.com|youtu\.be|spotify\.com|soundcloud\.com/i);
    },
    createLinkElement: function(url, metadata) {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.textContent = url;
      link.style.color = '#6441A4';
      link.style.textDecoration = 'none';
      
      const container = document.createElement('span');
      container.appendChild(link);
      
      if (metadata) {
        const metadataSpan = document.createElement('span');
        metadataSpan.textContent = ` (${metadata})`;
        metadataSpan.style.color = '#666';
        container.appendChild(metadataSpan);
      }
      return container;
    },
    containsBadWords: function(text, badWordsData) {
      const lowerText = text.toLowerCase();
      return badWordsData.some(category =>
        category.dictionary.some(entry => {
          const matches = entry.match.split('|');
          return matches.some(match => lowerText.includes(match.toLowerCase()));
        })
      );
    },
    censorBadWords: function(text, badWordsData, filterEnabled) {
      let censoredText = text;
      if (filterEnabled) {
        badWordsData.forEach(category => {
          category.dictionary.forEach(entry => {
            const matches = entry.match.split('|');
            matches.forEach(match => {
              const regex = new RegExp(`\\b${match}\\b`, 'gi');
              censoredText = censoredText.replace(regex, '*'.repeat(match.length));
            });
          });
        });
      }
      return censoredText;
    },
    splitMessageIntoChunks: function(text, badWordsData, filterEnabled, maxLength = 180) {
      // If URL exists, remove it and process only the non-url text.
      if (/https?:\/\/[^\s]+/.test(text)) {
        const parts = text.split(/https?:\/\/[^\s]+/);
        const nonUrlText = parts.join(' ').trim();
        return nonUrlText ? window.chatUtils.splitMessageIntoChunks(nonUrlText, badWordsData, filterEnabled, maxLength) : [];
      }
      const punctuationSplit = text.split(/([.!?]+\s+)/g);
      const chunks = [];
      let currentChunk = '';
      punctuationSplit.forEach(segment => {
        if ((currentChunk + segment).length <= maxLength) {
          currentChunk += segment;
        } else {
          if (currentChunk) {
            chunks.push([currentChunk.trim(), window.chatUtils.censorBadWords(currentChunk.trim(), badWordsData, filterEnabled)]);
          }
          if (segment.length > maxLength) {
            const words = segment.split(/\s+/);
            currentChunk = '';
            words.forEach(word => {
              if ((currentChunk + ' ' + word).length <= maxLength) {
                currentChunk += (currentChunk ? ' ' : '') + word;
              } else {
                if (currentChunk) {
                  chunks.push([currentChunk.trim(), window.chatUtils.censorBadWords(currentChunk.trim(), badWordsData, filterEnabled)]);
                }
                currentChunk = word;
              }
            });
          } else {
            currentChunk = segment;
          }
        }
      });
      if (currentChunk) {
        chunks.push([currentChunk.trim(), window.chatUtils.censorBadWords(currentChunk.trim(), badWordsData, filterEnabled)]);
      }
      return chunks.filter(chunk => chunk[0].length > 0);
    }
  };
})();