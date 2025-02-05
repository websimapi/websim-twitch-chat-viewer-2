(function() {
  window.playCustomAudio = function(audioData) {
    let audioSrc;
    if (Array.isArray(audioData)) {
      audioSrc = audioData.join('');
    } else {
      audioSrc = audioData;
    }
    try {
      const audio = new Audio(audioSrc);
      audio.play().catch(err => {
        console.error("Error playing custom audio:", err);
      });
    } catch (error) {
      console.error("Error initializing custom audio:", error);
    }
  };
})();