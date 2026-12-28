
import { NavLink, useLocation } from "react-router-dom";
import { useRef, useState } from "react";

import spaceSound from "../assets/space-sound.mp3";
import { knowledgeCategories } from "../data/knowledgeCategories";

// ============================================
// SPACE MUSIC LIBRARY
// ============================================

const spaceSounds = [
  {
    name: "Curiosity of the Space",
    emoji: "🔭",
    url: "https://res.cloudinary.com/hxmlwdvg/video/upload/v1792946963/curiosity_of_the_space.mp3",
  },
  {
    name: "Deep Massive Space",
    emoji: "🌠",
    url: "https://res.cloudinary.com/hxmlwdvg/video/upload/v1792946950/deep_massive_space.webm",
  },
  {
    name: "Feel the Space",
    emoji: "✨",
    url: "https://res.cloudinary.com/hxmlwdvg/video/upload/v1792946945/feel_the_space.mp3",
  },
  {
    name: "Relaxing with Deep Space",
    emoji: "🌙",
    url: "https://res.cloudinary.com/hxmlwdvg/video/upload/v1792946950/relexing_with_deep_space.webm",
  },
];

// ============================================
// SIDEBAR COMPONENT
// ============================================

export default function Sidebar() {
  const audioRef = useRef(null);

  const { pathname } = useLocation();

  // Music states
  const [volume, setVolume] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedSound, setSelectedSound] = useState(0);
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);

  // ==========================================
  // SPACE KNOWLEDGE ACTIVE STATE
  // ==========================================

  const knowledgeActive =
    pathname === "/knowledge" ||
    knowledgeCategories.some(({ path }) => {
      return (
        pathname === path ||
        pathname.startsWith(`${path}/`)
      );
    });

  // ==========================================
  // PLAY SELECTED SPACE SOUND
  // ==========================================

  const playSelectedSound = async (
    index,
    requestedVolume = volume
  ) => {
    const audio = audioRef.current;
    const sound = spaceSounds[index];

    if (!audio || !sound) return;

    // Use selected volume.
    // If volume is zero, start at 80%.
    const newVolume =
      requestedVolume > 0 ? requestedVolume : 80;

    try {
      // Change audio source when another song is selected.
      if (audio.dataset.soundUrl !== sound.url) {
        audio.src = sound.url;
        audio.dataset.soundUrl = sound.url;
        audio.load();
      }

      audio.loop = true;
      audio.volume = newVolume / 100;

      await audio.play();

      setSelectedSound(index);
      setVolume(newVolume);
      setIsPlaying(true);
    } catch (error) {
      console.error("Could not play space sound:", error);
      setIsPlaying(false);
    }
  };

  // ==========================================
  // PLAY / PAUSE MUSIC
  // ==========================================

  const toggleSound = async () => {
    const audio = audioRef.current;

    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      await playSelectedSound(selectedSound);
    }
  };

  // ==========================================
  // VOLUME CONTROL
  // ==========================================

  const handleVolumeChange = async (event) => {
    const newVolume = Number(event.target.value);

    setVolume(newVolume);

    const audio = audioRef.current;

    if (!audio) return;

    audio.volume = newVolume / 100;

    if (newVolume === 0) {
      audio.pause();
      setIsPlaying(false);
    } else if (!isPlaying) {
      await playSelectedSound(selectedSound, newVolume);
    }
  };

  // ==========================================
  // SIDEBAR NAVIGATION ITEM STYLE
  // ==========================================

  const navLinkClass = ({ isActive }) =>
    `flex items-center px-3 py-3 rounded-lg cursor-pointer transition-colors duration-200 ${
      isActive
        ? "bg-[#6142BF] text-white"
        : "text-gray-300 hover:bg-[#1D2949]"
    }`;

  // ==========================================
  // COMPONENT UI
  // ==========================================

  return (
    <aside className="w-1/5 shrink-0 bg-[#0E1A2B] min-h-[calc(100vh-4rem)] py-4 px-4 flex flex-col">

      {/* ====================================
          MAIN NAVIGATION
      ==================================== */}

      <nav>
        <ul className="space-y-1">

          {/* EXPLORE */}

          <li>
            <NavLink
              to="/explore"
              className={navLinkClass}
            >
              <span className="mr-3 text-lg">🔭</span>
              <span className="text-lg">Explore</span>
            </NavLink>
          </li>

          {/* SOLAR SYSTEM */}

          <li>
            <NavLink
              to="/solar-system"
              className={navLinkClass}
            >
              <span className="mr-3 text-lg">☀️</span>
              <span className="text-lg">Solar System</span>
            </NavLink>
          </li>

          {/* SPACE KNOWLEDGE */}

          <li>
            <NavLink
              to="/knowledge"
              className={() =>
                `flex items-center px-3 py-3 rounded-lg cursor-pointer transition-colors duration-200 ${
                  knowledgeActive
                    ? "bg-[#6142BF] text-white"
                    : "text-gray-300 hover:bg-[#1D2949]"
                }`
              }
            >
              <span className="mr-3 text-lg">📚</span>
              <span className="text-lg">
                Space Knowledge
              </span>
            </NavLink>
          </li>

          {/* QUIZ */}

          <li>
            <NavLink
              to="/quiz"
              className={navLinkClass}
            >
              <span className="mr-3 text-lg">🧠</span>
              <span className="text-lg">Quiz</span>
            </NavLink>
          </li>

          {/* FACTS */}

          <li>
            <NavLink
              to="/Facts"
              className={navLinkClass}
            >
              <span className="mr-3 text-lg">☝️</span>
              <span className="text-lg">Facts</span>
            </NavLink>
          </li>

          {/* GALLERY */}

          <li>
            <NavLink
              to="/Galary"
              className={navLinkClass}
            >
              <span className="mr-3 text-lg">🌌</span>
              <span className="text-lg">
                Galaxy & Wallpaper
              </span>
            </NavLink>
          </li>

        </ul>
      </nav>

      {/* ====================================
          SPACE MUSIC PLAYER
      ==================================== */}

      <div className="mt-auto pb-2">

        {/* AUDIO ELEMENT */}

        <audio
          ref={audioRef}
          src={spaceSound}
          loop
          preload="none"
          onError={() => setIsPlaying(false)}
        />

        <div className="mt-4 px-3 pb-3 space-y-3">

          {/* MUSIC LIBRARY DROPDOWN */}

          <div className="relative">

            <button
              type="button"
              onClick={() =>
                setSoundMenuOpen((open) => !open)
              }
              aria-expanded={soundMenuOpen}
              aria-label="Select space music"
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#293952] bg-[#111d30] px-2 py-2 text-sm text-gray-200 transition hover:border-[#6142BF]"
            >

              <span className="truncate">
                🎵{" "}
                {soundMenuOpen
                  ? "Sound Songs"
                  : spaceSounds[selectedSound].name}
              </span>

              <span className="shrink-0">
                {soundMenuOpen ? "▴" : "▾"}
              </span>

            </button>

            {/* DROPDOWN OPTIONS */}

            {soundMenuOpen && (
              <div className="absolute bottom-full left-0 z-50 mb-2 max-h-48 w-full overflow-y-auto rounded-lg border border-[#293952] bg-[#0E1A2B] p-1 shadow-xl">

                {spaceSounds.map((sound, index) => (

                  <button
                    key={sound.name}
                    type="button"
                    onClick={() => {
                      playSelectedSound(index);
                      setSoundMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm transition ${
                      selectedSound === index
                        ? "bg-[#6142BF] text-white"
                        : "text-gray-300 hover:bg-[#1D2949]"
                    }`}
                  >

                    <span>{sound.emoji}</span>

                    <span className="min-w-0 flex-1 truncate">
                      {sound.name}
                    </span>

                    {selectedSound === index && (
                      <span>✓</span>
                    )}

                  </button>

                ))}

              </div>
            )}

          </div>

          {/* PLAY / PAUSE AND VOLUME SLIDER */}

          <div className="flex items-center gap-3">

            <button
              type="button"
              onClick={toggleSound}
              aria-label={
                isPlaying ? "Pause sound" : "Play sound"
              }
              className="text-xl text-white transition hover:text-[#6142BF]"
            >
              {isPlaying && volume > 0 ? "🔊" : "🔇"}
            </button>

            <input
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={handleVolumeChange}
              aria-label="Volume"
              className="flex-1 cursor-pointer accent-[#6142BF]"
            />

          </div>

          {/* VOLUME VALUE */}

          <div className="flex justify-between -mt-2 pb-2">

            <span className="text-sm text-gray-300">
              Volume
            </span>

            <span className="text-sm text-gray-300">
              {volume}%
            </span>

          </div>

        </div>

      </div>

    </aside>
  );
}
