"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Play, Pause, RotateCcw, ArrowRight, Loader2, Music, Youtube, Upload, Download, Volume2 } from "lucide-react"

declare global {
  interface Window {
    YT: typeof YT
    onYouTubeIframeAPIReady: () => void
  }
}

type SourceType = "youtube" | "local"

interface DeckState {
  type: SourceType
  name: string
  ready: boolean
  playing: boolean
  // YouTube specific
  videoId?: string
  player?: YT.Player
  // Local audio specific
  audioElement?: HTMLAudioElement
  duration?: number
  currentTime?: number
}

// Neomorphic UI Components
function NeoButton({
  children,
  onClick,
  disabled,
  pressed,
  className = "",
  size = "default",
}: {
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  pressed?: boolean
  className?: string
  size?: "default" | "large" | "icon" | "small"
}) {
  const sizeClasses = {
    small: "px-4 py-2 text-xs",
    default: "px-6 py-4 text-base",
    large: "px-8 py-5 text-lg",
    icon: "p-5",
  }

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        relative rounded-2xl font-semibold tracking-wide uppercase
        transition-all duration-200 ease-out
        ${pressed ? "neo-button-pressed" : "neo-button"}
        ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer active:scale-[0.98]"}
        ${sizeClasses[size]}
        ${className}
      `}
    >
      <span className="relative z-10 flex items-center justify-center gap-3">
        {children}
      </span>
    </button>
  )
}

function NeoInput({
  value,
  onChange,
  placeholder,
  className = "",
}: {
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  placeholder?: string
  className?: string
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={`
        neo-input rounded-xl px-5 py-4 w-full
        text-foreground placeholder:text-muted-foreground
        border-none outline-none focus:ring-2 focus:ring-foreground/20
        font-mono text-sm tracking-wider
        ${className}
      `}
    />
  )
}

function NeoSlider({
  value,
  onChange,
  disabled,
}: {
  value: number
  onChange: (value: number) => void
  disabled?: boolean
}) {
  const trackRef = useRef<HTMLDivElement>(null)

  const handleInteraction = useCallback(
    (clientX: number) => {
      if (disabled || !trackRef.current) return
      const rect = trackRef.current.getBoundingClientRect()
      const percentage = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100))
      onChange(percentage)
    },
    [disabled, onChange]
  )

  const handleMouseDown = (e: React.MouseEvent) => {
    handleInteraction(e.clientX)
    const handleMouseMove = (e: MouseEvent) => handleInteraction(e.clientX)
    const handleMouseUp = () => {
      document.removeEventListener("mousemove", handleMouseMove)
      document.removeEventListener("mouseup", handleMouseUp)
    }
    document.addEventListener("mousemove", handleMouseMove)
    document.addEventListener("mouseup", handleMouseUp)
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    handleInteraction(e.touches[0].clientX)
    const handleTouchMove = (e: TouchEvent) => handleInteraction(e.touches[0].clientX)
    const handleTouchEnd = () => {
      document.removeEventListener("touchmove", handleTouchMove)
      document.removeEventListener("touchend", handleTouchEnd)
    }
    document.addEventListener("touchmove", handleTouchMove)
    document.addEventListener("touchend", handleTouchEnd)
  }

  return (
    <div
      ref={trackRef}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      className={`
        relative h-6 rounded-full neo-slider-track cursor-pointer
        ${disabled ? "opacity-40 cursor-not-allowed" : ""}
      `}
    >
      <div
        className="absolute top-1/2 left-2 h-1 rounded-full bg-foreground/30 -translate-y-1/2"
        style={{ width: `calc(${value}% - 16px)` }}
      />
      <div
        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full neo-slider-thumb transition-transform hover:scale-110"
        style={{ left: `${value}%` }}
      />
    </div>
  )
}

function VolumeMeter({ level, label }: { level: number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <span className="text-xs font-mono uppercase tracking-widest text-muted-foreground">{label}</span>
      <div className="flex gap-1">
        {[...Array(8)].map((_, i) => {
          const threshold = (i + 1) * 12.5
          const isActive = level >= threshold
          return (
            <div
              key={i}
              className={`w-2 h-8 rounded-sm transition-all duration-150 ${
                isActive ? "bg-foreground" : "bg-foreground/10"
              }`}
            />
          )
        })}
      </div>
      <span className="text-lg font-mono font-bold">{Math.round(level)}%</span>
    </div>
  )
}

function SourceToggle({ selected, onChange }: { selected: SourceType; onChange: (type: SourceType) => void }) {
  return (
    <div className="neo-inset rounded-xl p-1 flex gap-1">
      <button
        onClick={() => onChange("youtube")}
        className={`flex-1 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
          selected === "youtube" ? "neo-button text-foreground" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Youtube className="w-4 h-4" />
        YouTube
      </button>
      <button
        onClick={() => onChange("local")}
        className={`flex-1 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
          selected === "local" ? "neo-button text-foreground" : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Music className="w-4 h-4" />
        Local
      </button>
    </div>
  )
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, "0")}`
}

export default function CrossfaderApp() {
  // PWA install state
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)

  // Audio context for local file crossfading
  const audioContextRef = useRef<AudioContext | null>(null)
  const gainNodeARef = useRef<GainNode | null>(null)
  const gainNodeBRef = useRef<GainNode | null>(null)
  const sourceARef = useRef<MediaElementAudioSourceNode | null>(null)
  const sourceBRef = useRef<MediaElementAudioSourceNode | null>(null)

  // YouTube API state
  const [ytApiReady, setYtApiReady] = useState(false)

  // Deck states
  const [sourceTypeA, setSourceTypeA] = useState<SourceType>("youtube")
  const [sourceTypeB, setSourceTypeB] = useState<SourceType>("youtube")
  
  const [deckA, setDeckA] = useState<DeckState>({
    type: "youtube",
    name: "Never Gonna Give You Up",
    ready: false,
    playing: false,
    videoId: "dQw4w9WgXcQ",
  })
  
  const [deckB, setDeckB] = useState<DeckState>({
    type: "youtube",
    name: "Me at the zoo",
    ready: false,
    playing: false,
    videoId: "jNQXAC9IVRw",
  })

  // Input states
  const [inputA, setInputA] = useState("dQw4w9WgXcQ")
  const [inputB, setInputB] = useState("jNQXAC9IVRw")
  const [errorA, setErrorA] = useState<string | null>(null)
  const [errorB, setErrorB] = useState<string | null>(null)
  const [loadingA, setLoadingA] = useState(false)
  const [loadingB, setLoadingB] = useState(false)

  // Crossfade state
  const [crossfadeValue, setCrossfadeValue] = useState(0)
  const [crossfadeDuration, setCrossfadeDuration] = useState(5)
  const [isAutoCrossfading, setIsAutoCrossfading] = useState(false)
  const crossfadeIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // File input refs
  const fileInputARef = useRef<HTMLInputElement>(null)
  const fileInputBRef = useRef<HTMLInputElement>(null)

  // Initialize Audio Context for local files
  const initAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
      gainNodeARef.current = audioContextRef.current.createGain()
      gainNodeBRef.current = audioContextRef.current.createGain()
      gainNodeARef.current.connect(audioContextRef.current.destination)
      gainNodeBRef.current.connect(audioContextRef.current.destination)
      gainNodeARef.current.gain.value = 1
      gainNodeBRef.current.gain.value = 0
    }
    if (audioContextRef.current.state === "suspended") {
      audioContextRef.current.resume()
    }
    return audioContextRef.current
  }, [])

  // PWA: Service Worker & Install Prompt
  useEffect(() => {
    // Register service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(console.error)
    }

    // Check if already installed
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true)
    }

    // Capture install prompt
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener("beforeinstallprompt", handleBeforeInstall)

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall)
    }
  }, [])

  // YouTube API initialization
  useEffect(() => {
    if (window.YT && window.YT.Player) {
      setYtApiReady(true)
      return
    }

    window.onYouTubeIframeAPIReady = () => setYtApiReady(true)

    const script = document.createElement("script")
    script.src = "https://www.youtube.com/iframe_api"
    script.async = true
    document.body.appendChild(script)

    return () => {
      if (crossfadeIntervalRef.current) clearInterval(crossfadeIntervalRef.current)
    }
  }, [])

  // Initialize YouTube players
  useEffect(() => {
    if (!ytApiReady) return

    if (sourceTypeA === "youtube" && !deckA.player) {
      const playerA = new window.YT.Player("player-a", {
        videoId: deckA.videoId,
        playerVars: { controls: 1, modestbranding: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: () => {
            setDeckA((prev) => ({ ...prev, player: playerA, ready: true }))
            playerA.setVolume(100)
          },
          onStateChange: (event: YT.OnStateChangeEvent) => {
            setDeckA((prev) => ({
              ...prev,
              playing: event.data === window.YT.PlayerState.PLAYING,
            }))
          },
        },
      })
    }

    if (sourceTypeB === "youtube" && !deckB.player) {
      const playerB = new window.YT.Player("player-b", {
        videoId: deckB.videoId,
        playerVars: { controls: 1, modestbranding: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: () => {
            setDeckB((prev) => ({ ...prev, player: playerB, ready: true }))
            playerB.setVolume(0)
          },
          onStateChange: (event: YT.OnStateChangeEvent) => {
            setDeckB((prev) => ({
              ...prev,
              playing: event.data === window.YT.PlayerState.PLAYING,
            }))
          },
        },
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ytApiReady, sourceTypeA, sourceTypeB])

  // Extract YouTube video ID
  const extractYouTubeVideoId = (input: string): { valid: boolean; videoId: string | null; error?: string } => {
    if (!input?.trim()) {
      return { valid: false, videoId: null, error: "Please enter a YouTube URL or video ID" }
    }
    const trimmed = input.trim()
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      return { valid: true, videoId: trimmed }
    }
    const patterns = [
      /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([a-zA-Z0-9_-]{11})/,
    ]
    for (const pattern of patterns) {
      const match = trimmed.match(pattern)
      if (match?.[1]) return { valid: true, videoId: match[1] }
    }
    if (trimmed.includes("://") || trimmed.includes(".")) {
      return { valid: false, videoId: null, error: "Only YouTube URLs are supported" }
    }
    return { valid: false, videoId: null, error: "Invalid YouTube URL or video ID" }
  }

  // Load YouTube video
  const loadYouTubeVideo = (deck: "a" | "b") => {
    const input = deck === "a" ? inputA : inputB
    const setError = deck === "a" ? setErrorA : setErrorB
    const setLoading = deck === "a" ? setLoadingA : setLoadingB
    const player = deck === "a" ? deckA.player : deckB.player

    setError(null)
    const result = extractYouTubeVideoId(input)

    if (!result.valid || !result.videoId) {
      setError(result.error || "Invalid input")
      return
    }

    if (player?.loadVideoById) {
      setLoading(true)
      player.loadVideoById(result.videoId)
      if (deck === "a") {
        setDeckA((prev) => ({ ...prev, videoId: result.videoId!, name: `Video ${result.videoId}` }))
      } else {
        setDeckB((prev) => ({ ...prev, videoId: result.videoId!, name: `Video ${result.videoId}` }))
      }
      setTimeout(() => setLoading(false), 1500)
    }
  }

  // Load local audio file
  const loadLocalFile = (deck: "a" | "b", file: File) => {
    const ctx = initAudioContext()
    const gainNode = deck === "a" ? gainNodeARef.current : gainNodeBRef.current
    const sourceRef = deck === "a" ? sourceARef : sourceBRef
    const setDeck = deck === "a" ? setDeckA : setDeckB

    // Clean up existing
    const existingAudio = deck === "a" ? deckA.audioElement : deckB.audioElement
    if (existingAudio) {
      existingAudio.pause()
      existingAudio.src = ""
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect()
      sourceRef.current = null
    }

    const audio = new Audio()
    audio.crossOrigin = "anonymous"
    audio.src = URL.createObjectURL(file)

    audio.addEventListener("loadedmetadata", () => {
      setDeck((prev) => ({ ...prev, duration: audio.duration, ready: true }))
    })

    audio.addEventListener("timeupdate", () => {
      setDeck((prev) => ({ ...prev, currentTime: audio.currentTime }))
    })

    audio.addEventListener("play", () => {
      setDeck((prev) => ({ ...prev, playing: true }))
    })

    audio.addEventListener("pause", () => {
      setDeck((prev) => ({ ...prev, playing: false }))
    })

    audio.addEventListener("ended", () => {
      setDeck((prev) => ({ ...prev, playing: false }))
    })

    audio.addEventListener("canplay", () => {
      if (!sourceRef.current && gainNode) {
        const source = ctx.createMediaElementSource(audio)
        source.connect(gainNode)
        sourceRef.current = source
      }
    }, { once: true })

    const name = file.name.replace(/\.[^/.]+$/, "")
    setDeck((prev) => ({
      ...prev,
      type: "local",
      name,
      audioElement: audio,
      ready: false,
    }))
  }

  // Handle file selection
  const handleFileSelect = (deck: "a" | "b", e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith("audio/")) {
      loadLocalFile(deck, file)
    }
  }

  // Toggle play/pause
  const togglePlay = (deck: "a" | "b") => {
    const deckState = deck === "a" ? deckA : deckB

    if (deckState.type === "youtube" && deckState.player) {
      if (deckState.playing) {
        deckState.player.pauseVideo()
      } else {
        deckState.player.playVideo()
      }
    } else if (deckState.type === "local" && deckState.audioElement) {
      if (audioContextRef.current?.state === "suspended") {
        audioContextRef.current.resume()
      }
      if (deckState.playing) {
        deckState.audioElement.pause()
      } else {
        deckState.audioElement.play().catch(console.error)
      }
    }
  }

  // Update volumes based on crossfade
  const updateVolumes = useCallback(
    (value: number) => {
      const volumeA = 100 - value
      const volumeB = value

      // YouTube volumes
      if (deckA.type === "youtube" && deckA.player && deckA.ready) {
        deckA.player.setVolume(volumeA)
      }
      if (deckB.type === "youtube" && deckB.player && deckB.ready) {
        deckB.player.setVolume(volumeB)
      }

      // Local audio volumes (using Web Audio API for smooth crossfade)
      if (deckA.type === "local" && gainNodeARef.current && audioContextRef.current) {
        const time = audioContextRef.current.currentTime
        gainNodeARef.current.gain.setValueAtTime(Math.cos((value / 100) * 0.5 * Math.PI), time)
      }
      if (deckB.type === "local" && gainNodeBRef.current && audioContextRef.current) {
        const time = audioContextRef.current.currentTime
        gainNodeBRef.current.gain.setValueAtTime(Math.cos(((100 - value) / 100) * 0.5 * Math.PI), time)
      }
    },
    [deckA.type, deckA.player, deckA.ready, deckB.type, deckB.player, deckB.ready]
  )

  const handleCrossfadeChange = (value: number) => {
    setCrossfadeValue(value)
    updateVolumes(value)
  }

  const startAutoCrossfade = () => {
    if (isAutoCrossfading) {
      if (crossfadeIntervalRef.current) clearInterval(crossfadeIntervalRef.current)
      setIsAutoCrossfading(false)
      return
    }

    // Start both playing
    if (!deckA.playing) togglePlay("a")
    if (!deckB.playing) togglePlay("b")

    setIsAutoCrossfading(true)
    const steps = crossfadeDuration * 20
    const increment = 100 / steps
    let currentValue = crossfadeValue

    crossfadeIntervalRef.current = setInterval(() => {
      currentValue += increment
      if (currentValue >= 100) {
        currentValue = 100
        if (crossfadeIntervalRef.current) clearInterval(crossfadeIntervalRef.current)
        setIsAutoCrossfading(false)
      }
      setCrossfadeValue(currentValue)
      updateVolumes(currentValue)
    }, 50)
  }

  const resetCrossfade = () => {
    if (crossfadeIntervalRef.current) clearInterval(crossfadeIntervalRef.current)
    setIsAutoCrossfading(false)
    setCrossfadeValue(0)
    updateVolumes(0)
  }

  const playBoth = () => {
    if (!deckA.playing) togglePlay("a")
    if (!deckB.playing) togglePlay("b")
  }

  const pauseBoth = () => {
    if (deckA.playing) togglePlay("a")
    if (deckB.playing) togglePlay("b")
  }

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      switch (e.key.toLowerCase()) {
        case " ":
          e.preventDefault()
          deckA.playing || deckB.playing ? pauseBoth() : playBoth()
          break
        case "f":
          e.preventDefault()
          startAutoCrossfade()
          break
        case "r":
          e.preventDefault()
          resetCrossfade()
          break
        case "arrowleft":
          e.preventDefault()
          handleCrossfadeChange(Math.max(0, crossfadeValue - 5))
          break
        case "arrowright":
          e.preventDefault()
          handleCrossfadeChange(Math.min(100, crossfadeValue + 5))
          break
        case "1":
          e.preventDefault()
          togglePlay("a")
          break
        case "2":
          e.preventDefault()
          togglePlay("b")
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckA.playing, deckB.playing, crossfadeValue, isAutoCrossfading])

  // Install PWA
  const handleInstall = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    const result = await installPrompt.userChoice
    if (result.outcome === "accepted") {
      setIsInstalled(true)
    }
    setInstallPrompt(null)
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 lg:p-12">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="text-center mb-8 md:mb-12">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tighter text-foreground mb-3">
            CROSSFADER
          </h1>
          <p className="text-muted-foreground font-mono text-sm uppercase tracking-[0.3em] mb-4">
            YouTube + Local Audio Mixer
          </p>
          
          {/* Install Button */}
          {installPrompt && !isInstalled && (
            <NeoButton onClick={handleInstall} size="small" className="text-foreground mt-2">
              <Download className="w-4 h-4" />
              <span>Install App</span>
            </NeoButton>
          )}
          {isInstalled && (
            <p className="text-xs font-mono text-green-400 mt-2">Installed as App</p>
          )}
        </header>

        {/* Main Content */}
        <div className="grid gap-8 lg:gap-10">
          {/* Decks Row */}
          <div className="grid gap-8 md:grid-cols-2">
            {/* Deck A */}
            <div className="neo-raised rounded-3xl p-6 md:p-8 textured-surface">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl neo-inset flex items-center justify-center">
                    <span className="text-xl font-bold text-foreground">A</span>
                  </div>
                  <div>
                    <h2 className="text-lg font-bold uppercase tracking-wider">Deck A</h2>
                    <p className="text-xs font-mono text-muted-foreground truncate max-w-[150px]" title={deckA.name}>
                      {deckA.name || "No track loaded"}
                    </p>
                  </div>
                </div>
                <div className="neo-inset rounded-lg px-4 py-2">
                  <span className="font-mono text-sm">{Math.round(100 - crossfadeValue)}%</span>
                </div>
              </div>

              {/* Source Toggle */}
              <div className="mb-4">
                <SourceToggle selected={sourceTypeA} onChange={(type) => setSourceTypeA(type)} />
              </div>

              {sourceTypeA === "youtube" ? (
                <>
                  <div className="neo-inset rounded-2xl aspect-video w-full overflow-hidden mb-4" id="player-a" />
                  <div className="flex flex-col gap-2 mb-4">
                    <div className="flex gap-3">
                      <NeoInput
                        value={inputA}
                        onChange={(e) => { setInputA(e.target.value); setErrorA(null) }}
                        placeholder="YouTube URL or Video ID"
                      />
                      <NeoButton
                        onClick={() => loadYouTubeVideo("a")}
                        disabled={!deckA.ready || loadingA}
                        className="text-foreground min-w-[80px]"
                      >
                        {loadingA ? <Loader2 className="w-4 h-4 animate-spin" /> : "Load"}
                      </NeoButton>
                    </div>
                    {errorA && <p className="text-red-400 text-xs font-mono px-2">{errorA}</p>}
                  </div>
                </>
              ) : (
                <>
                  <div className="neo-inset rounded-2xl aspect-video w-full overflow-hidden mb-4 flex flex-col items-center justify-center gap-4">
                    <Volume2 className="w-16 h-16 text-muted-foreground" />
                    <p className="text-sm font-mono text-muted-foreground">
                      {deckA.audioElement ? deckA.name : "No file loaded"}
                    </p>
                    {deckA.audioElement && (
                      <p className="text-xs font-mono text-foreground">
                        {formatTime(deckA.currentTime || 0)} / {formatTime(deckA.duration || 0)}
                      </p>
                    )}
                  </div>
                  <input
                    ref={fileInputARef}
                    type="file"
                    accept="audio/*"
                    onChange={(e) => handleFileSelect("a", e)}
                    className="hidden"
                  />
                  <NeoButton
                    onClick={() => fileInputARef.current?.click()}
                    className="text-foreground w-full mb-4"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Choose MP3 File</span>
                  </NeoButton>
                </>
              )}

              <NeoButton
                onClick={() => togglePlay("a")}
                disabled={!deckA.ready}
                pressed={deckA.playing}
                size="large"
                className="w-full text-foreground"
              >
                {deckA.playing ? (
                  <>
                    <Pause className="w-6 h-6" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-6 h-6" />
                    <span>Play</span>
                  </>
                )}
              </NeoButton>
            </div>

            {/* Deck B */}
            <div className="neo-raised rounded-3xl p-6 md:p-8 textured-surface">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl neo-inset flex items-center justify-center">
                    <span className="text-xl font-bold text-foreground">B</span>
                  </div>
                  <div>
                    <h2 className="text-lg font-bold uppercase tracking-wider">Deck B</h2>
                    <p className="text-xs font-mono text-muted-foreground truncate max-w-[150px]" title={deckB.name}>
                      {deckB.name || "No track loaded"}
                    </p>
                  </div>
                </div>
                <div className="neo-inset rounded-lg px-4 py-2">
                  <span className="font-mono text-sm">{Math.round(crossfadeValue)}%</span>
                </div>
              </div>

              {/* Source Toggle */}
              <div className="mb-4">
                <SourceToggle selected={sourceTypeB} onChange={(type) => setSourceTypeB(type)} />
              </div>

              {sourceTypeB === "youtube" ? (
                <>
                  <div className="neo-inset rounded-2xl aspect-video w-full overflow-hidden mb-4" id="player-b" />
                  <div className="flex flex-col gap-2 mb-4">
                    <div className="flex gap-3">
                      <NeoInput
                        value={inputB}
                        onChange={(e) => { setInputB(e.target.value); setErrorB(null) }}
                        placeholder="YouTube URL or Video ID"
                      />
                      <NeoButton
                        onClick={() => loadYouTubeVideo("b")}
                        disabled={!deckB.ready || loadingB}
                        className="text-foreground min-w-[80px]"
                      >
                        {loadingB ? <Loader2 className="w-4 h-4 animate-spin" /> : "Load"}
                      </NeoButton>
                    </div>
                    {errorB && <p className="text-red-400 text-xs font-mono px-2">{errorB}</p>}
                  </div>
                </>
              ) : (
                <>
                  <div className="neo-inset rounded-2xl aspect-video w-full overflow-hidden mb-4 flex flex-col items-center justify-center gap-4">
                    <Volume2 className="w-16 h-16 text-muted-foreground" />
                    <p className="text-sm font-mono text-muted-foreground">
                      {deckB.audioElement ? deckB.name : "No file loaded"}
                    </p>
                    {deckB.audioElement && (
                      <p className="text-xs font-mono text-foreground">
                        {formatTime(deckB.currentTime || 0)} / {formatTime(deckB.duration || 0)}
                      </p>
                    )}
                  </div>
                  <input
                    ref={fileInputBRef}
                    type="file"
                    accept="audio/*"
                    onChange={(e) => handleFileSelect("b", e)}
                    className="hidden"
                  />
                  <NeoButton
                    onClick={() => fileInputBRef.current?.click()}
                    className="text-foreground w-full mb-4"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Choose MP3 File</span>
                  </NeoButton>
                </>
              )}

              <NeoButton
                onClick={() => togglePlay("b")}
                disabled={!deckB.ready}
                pressed={deckB.playing}
                size="large"
                className="w-full text-foreground"
              >
                {deckB.playing ? (
                  <>
                    <Pause className="w-6 h-6" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-6 h-6" />
                    <span>Play</span>
                  </>
                )}
              </NeoButton>
            </div>
          </div>

          {/* Crossfader Section */}
          <div className="neo-raised rounded-3xl p-6 md:p-10 textured-surface">
            <div className="flex items-center justify-center gap-8 md:gap-16 mb-8">
              <VolumeMeter level={100 - crossfadeValue} label="Deck A" />
              
              <div className="flex-1 max-w-md">
                <h3 className="text-center font-bold uppercase tracking-widest text-sm mb-6 text-muted-foreground">
                  Crossfade
                </h3>
                <NeoSlider
                  value={crossfadeValue}
                  onChange={handleCrossfadeChange}
                  disabled={isAutoCrossfading}
                />
                <div className="flex justify-between mt-3 text-xs font-mono text-muted-foreground">
                  <span>A</span>
                  <span>B</span>
                </div>
              </div>

              <VolumeMeter level={crossfadeValue} label="Deck B" />
            </div>

            {/* Duration Control */}
            <div className="flex items-center justify-center gap-4 mb-8">
              <span className="text-sm font-mono text-muted-foreground uppercase">Duration:</span>
              <div className="neo-inset rounded-xl px-4 py-2 flex items-center gap-3">
                <button
                  onClick={() => setCrossfadeDuration(Math.max(1, crossfadeDuration - 1))}
                  className="text-foreground hover:opacity-70"
                >
                  -
                </button>
                <span className="font-mono text-lg font-bold w-12 text-center">{crossfadeDuration}s</span>
                <button
                  onClick={() => setCrossfadeDuration(Math.min(30, crossfadeDuration + 1))}
                  className="text-foreground hover:opacity-70"
                >
                  +
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap justify-center gap-4">
              <NeoButton
                onClick={deckA.playing || deckB.playing ? pauseBoth : playBoth}
                disabled={!deckA.ready && !deckB.ready}
                pressed={deckA.playing && deckB.playing}
                size="large"
                className="text-foreground"
              >
                {deckA.playing || deckB.playing ? (
                  <>
                    <Pause className="w-5 h-5" />
                    <span>Pause All</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5" />
                    <span>Play All</span>
                  </>
                )}
              </NeoButton>

              <NeoButton
                onClick={resetCrossfade}
                disabled={!deckA.ready && !deckB.ready}
                size="large"
                className="text-foreground"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Reset</span>
              </NeoButton>

              <NeoButton
                onClick={startAutoCrossfade}
                disabled={!deckA.ready && !deckB.ready}
                pressed={isAutoCrossfading}
                size="large"
                className="text-foreground min-w-[180px]"
              >
                {isAutoCrossfading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-5 h-5" />
                    <span>Auto Fade</span>
                  </>
                )}
              </NeoButton>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-10 text-muted-foreground">
          <div className="neo-inset rounded-2xl p-6">
            <p className="text-center font-mono text-xs uppercase tracking-[0.2em] mb-4">
              Road Trip Mode - Keyboard Shortcuts
            </p>
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs font-mono">
              <span><kbd className="neo-kbd">Space</kbd> Play/Pause All</span>
              <span><kbd className="neo-kbd">1</kbd> Toggle Deck A</span>
              <span><kbd className="neo-kbd">2</kbd> Toggle Deck B</span>
              <span><kbd className="neo-kbd">F</kbd> Auto Fade</span>
              <span><kbd className="neo-kbd">R</kbd> Reset</span>
              <span><kbd className="neo-kbd">←→</kbd> Manual Fade</span>
            </div>
          </div>
          <p className="text-center font-mono text-xs uppercase tracking-[0.2em] mt-4 opacity-60">
            Load YouTube videos online or MP3 files from your device
          </p>
        </footer>
      </div>
    </div>
  )
}

// Type for PWA install prompt
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}
