import { createFullscreenProgressBar } from "./fullscreenProgressBar.mjs";
import { SHUFFLE_OFF, SMART_SHUFFLE, createFullscreenShuffle } from "./fullscreenShuffle.mjs";
import { createFullscreenTrackLibrary } from "./fullscreenTrackLibrary.mjs";
import { createVolumeWheelSteps } from "./volumeWheelSteps.mjs";

// Spotify's own icon. The one Spicetify carries overlaps itself and is cut off at the right.
const SMART_SHUFFLE_ICON = "<path d='M4.502 0a.637.637 0 0 1 .634.58 4.84 4.84 0 0 0 .81 2.184c.515.739 1.297 1.356 2.487 1.486a.637.637 0 0 1 0 1.267c-1.19.13-1.972.747-2.487 1.487a4.8 4.8 0 0 0-.81 2.185.637.637 0 0 1-1.268 0 4.8 4.8 0 0 0-.81-2.185C2.543 6.265 1.76 5.648.57 5.518a.637.637 0 0 1 0-1.268c1.19-.13 1.972-.747 2.487-1.486a4.84 4.84 0 0 0 .81-2.185A.637.637 0 0 1 4.502 0m4.765 11.878c.056.065.126.15.198.236l.33.397.013.015A3 3 0 0 0 12.1 13.59h1.009l-.444.443a.75.75 0 0 0 1.061 1.06l2.254-2.253-2.254-2.254a.75.75 0 0 0-1.06 1.06l.443.444H12.1a1.5 1.5 0 0 1-1.146-.533l-.004-.005-.333-.4-.288-.343-.031-.035-.02-.021-.037-.037-.974 1.16Z'/><path d='M12.69 4.196a.75.75 0 0 1 1.06 0l2.254 2.254-2.254 2.254a.75.75 0 0 1-1.06-1.06l.443-.444h-1.008a1.5 1.5 0 0 0-1.15.536l-4.63 5.517c-.344.411-.982 1.021-1.822 1.021v-1.5c.122 0 .371-.124.674-.485l4.63-5.517A3 3 0 0 1 12.125 5.7h1.008l-.443-.443a.75.75 0 0 1 0-1.061'/>";

export function createFullscreenPlaybackControls({ react, spotify, translate, getPlaybackPosition, getPlaylistPicker, getDocument, timers = globalThis }) {
    const { useState, useEffect, useMemo, useRef } = react;
    const readTrackUri = () => spotify.Player?.data?.item?.uri || "";
    const readLibrary = () => spotify.Platform?.LibraryAPI;
    const pendingLibraryWrites = new Map();
    // Unmuting returns here: the last volume that was left set, without the steps on the way to zero.
    let audibleVolume = 0.5;

    const ProgressBar = createFullscreenProgressBar({
        react, getPlayer: () => spotify.Player, getPlaybackPosition, getDocument, timers,
    });

    // Player Controls Component (개선된 UI/UX)
    const PlayerControls = ({ show, showVolume = true, buttonSize = 36, showBackground = false,
        showProgress = false, progressOnly = false }) => {
        const [isPlaying, setIsPlaying] = useState(false);
        const [shuffleMode, setShuffleMode] = useState(SHUFFLE_OFF);
        const [repeatMode, setRepeatMode] = useState(0);
        const [volume, setVolume] = useState(() => spotify.Player.getVolume?.() ?? 1);
        const [isMuted, setIsMuted] = useState(false);
        const [isVolumeHovered, setIsVolumeHovered] = useState(false);
        const [isVolumeChanging, setIsVolumeChanging] = useState(false);
        const [libraryTrack, setLibraryTrack] = useState(() => ({ uri: readTrackUri(), liked: null }));
        const trackLibraryRef = useRef(null);
        const shuffleRef = useRef(null);
        const volumeChangeTimeoutRef = useRef(null);
        const volumeWrapperRef = useRef(null);
        const volumeRef = useRef(volume);
        volumeRef.current = volume;

        const applyVolumeChange = (newVolume) => {
            volumeRef.current = newVolume;
            setVolume(newVolume);
            spotify.Player.setVolume(newVolume);
            setIsMuted(newVolume === 0);

            setIsVolumeChanging(true);
            if (volumeChangeTimeoutRef.current !== null) timers.clearTimeout(volumeChangeTimeoutRef.current);
            volumeChangeTimeoutRef.current = timers.setTimeout(() => {
                volumeChangeTimeoutRef.current = null;
                setIsVolumeChanging(false);
            }, 1000);
        };

        // 재생 상태를 spotify.Player.data.isPaused에서 직접 가져옴
        useEffect(() => {
            if (!show || progressOnly) return;
            const player = spotify.Player;
            const trackLibrary = createFullscreenTrackLibrary({
                readTrackUri, readLibrary, publish: setLibraryTrack, pendingWrites: pendingLibraryWrites,
                reportError: error => console.error("Toggle like error:", error),
            });
            trackLibraryRef.current = trackLibrary;
            const shuffle = createFullscreenShuffle({
                spotify, timers, publish: setShuffleMode,
                reportError: error => console.error("Shuffle change error:", error),
            });
            shuffleRef.current = shuffle;

            const updatePlayState = () => {
                // spotify.Player.data.isPaused가 가장 신뢰할 수 있는 소스
                const isPaused = spotify.Player.data?.isPaused ?? true;
                setIsPlaying(!isPaused);
            };
            const updateRepeat = () => setRepeatMode(spotify.Player.getRepeat?.() || 0);

            const updateTrack = () => trackLibrary.syncTrack({ refresh: true });

            // 볼륨 변경 감지 (Spotify 단축키로 변경 시에도 반영)
            let lastVolume = -1;
            const updateVolume = () => {
                const currentVolume = spotify.Player.getVolume?.() ?? 1;
                if (currentVolume > 0 && volumeChangeTimeoutRef.current === null) audibleVolume = currentVolume;
                if (currentVolume !== lastVolume) {
                    lastVolume = currentVolume;
                    setVolume(currentVolume);
                    setIsMuted(currentVolume === 0);
                }
            };

            // 초기 상태 설정
            updatePlayState();
            shuffle.sync();
            updateRepeat();
            trackLibrary.syncTrack();
            updateVolume();
            setIsVolumeChanging(false);

            // Shuffle and repeat also change outside this component (Spotify's own
            // bar, another device, the temporary Research playback guard).
            const controlStateCheckInterval = 500;
            const controlStateIntervalId = timers.setInterval(() => {
                updateVolume();
                shuffle.sync();
                updateRepeat();
                trackLibrary.syncTrack();
            }, controlStateCheckInterval);

            player.addEventListener("onplaypause", updatePlayState);
            player.addEventListener("songchange", updateTrack);

            return () => {
                timers.clearInterval(controlStateIntervalId);
                if (volumeChangeTimeoutRef.current !== null) {
                    timers.clearTimeout(volumeChangeTimeoutRef.current);
                    volumeChangeTimeoutRef.current = null;
                }
                trackLibrary.dispose();
                trackLibraryRef.current = null;
                shuffle.dispose();
                shuffleRef.current = null;
                player.removeEventListener("onplaypause", updatePlayState);
                player.removeEventListener("songchange", updateTrack);
            };
        }, [show, progressOnly]);

        useEffect(() => {
            const wrapper = volumeWrapperRef.current;
            if (!wrapper?.addEventListener) return;
            const wheelStep = createVolumeWheelSteps();
            const changeVolumeWithWheel = (event) => {
                event.preventDefault();
                const step = wheelStep(event);
                if (step) applyVolumeChange(Math.min(1, Math.max(0, volumeRef.current + step * 0.05)));
            };
            // React's own wheel listener is passive: the column behind would scroll along.
            wrapper.addEventListener("wheel", changeVolumeWithWheel, { passive: false });
            return () => wrapper.removeEventListener("wheel", changeVolumeWithWheel);
        }, [show, showVolume, progressOnly]);

        const playlistTrackUri = readTrackUri();
        const isLiked = libraryTrack.uri === playlistTrackUri && libraryTrack.liked === true;

        const cycleRepeat = () => {
            const nextMode = (repeatMode + 1) % 3;
            spotify.Player.setRepeat(nextMode);
            setRepeatMode(nextMode);
        };

        const buttonStyle = useMemo(() => ({
            width: `${buttonSize}px`,
            height: `${buttonSize}px`
        }), [buttonSize]);
        const mainButtonStyle = useMemo(() => ({
            width: `${buttonSize + 12}px`,
            height: `${buttonSize + 12}px`
        }), [buttonSize]);
        const smallButtonStyle = useMemo(() => ({
            width: `${buttonSize - 4}px`,
            height: `${buttonSize - 4}px`
        }), [buttonSize]);

        if (!show) return null;

        const handleVolumeChange = (e) => {
            const newVolume = parseFloat(e.target.value);
            applyVolumeChange(newVolume);
        };

        const toggleMute = () => {
            if (isMuted || volume === 0) {
                spotify.Player.setVolume(audibleVolume);
                setVolume(audibleVolume);
                setIsMuted(false);
            } else {
                audibleVolume = volume;
                spotify.Player.setVolume(0);
                setVolume(0);
                setIsMuted(true);
            }
        };

        const renderMainControlRow = () =>
            react.createElement("div", { className: "fullscreen-control-row fullscreen-control-main-row" },
                // Like button (left side)
                react.createElement("button", {
                    className: `fullscreen-control-btn fullscreen-like-btn ${isLiked ? 'liked' : ''}`,
                    style: smallButtonStyle,
                    onClick: () => trackLibraryRef.current?.toggle(playlistTrackUri),
                    title: isLiked ? translate("fullscreen.controls.unlike") : translate("fullscreen.controls.like")
                },
                    react.createElement("svg", {
                        viewBox: "0 0 16 16",
                        fill: isLiked ? "currentColor" : "none",
                        stroke: "currentColor",
                        strokeWidth: isLiked ? "0" : "1.5",
                        dangerouslySetInnerHTML: { __html: spotify.SVGIcons.heart }
                    })
                ),
                // Shuffle
                react.createElement("button", {
                    className: `fullscreen-control-btn ${shuffleMode !== SHUFFLE_OFF ? 'active' : ''}`,
                    style: smallButtonStyle,
                    onClick: () => shuffleRef.current?.cycle(),
                    title: translate(shuffleMode === SMART_SHUFFLE ? "fullscreen.controls.smartShuffle" : "fullscreen.controls.shuffle")
                },
                    react.createElement("svg", {
                        viewBox: "0 0 16 16",
                        fill: "currentColor",
                        dangerouslySetInnerHTML: {
                            __html: shuffleMode === SMART_SHUFFLE ? SMART_SHUFFLE_ICON : spotify.SVGIcons.shuffle
                        }
                    })
                ),
                // Previous
                react.createElement("button", {
                    className: "fullscreen-control-btn",
                    style: buttonStyle,
                    onClick: () => spotify.Player.back(),
                    title: translate("fullscreen.controls.previous")
                },
                    react.createElement("svg", {
                        viewBox: "0 0 16 16",
                        fill: "currentColor",
                        dangerouslySetInnerHTML: { __html: spotify.SVGIcons["skip-back"] }
                    })
                ),
                // Play/Pause (main button)
                react.createElement("button", {
                    className: "fullscreen-control-btn fullscreen-control-play",
                    style: mainButtonStyle,
                    onClick: () => spotify.Player.togglePlay(),
                    title: isPlaying ? translate("fullscreen.controls.pause") : translate("fullscreen.controls.play")
                },
                    react.createElement("svg", {
                        viewBox: "0 0 16 16",
                        fill: "currentColor",
                        dangerouslySetInnerHTML: { __html: isPlaying ? spotify.SVGIcons.pause : spotify.SVGIcons.play }
                    })
                ),
                // Next
                react.createElement("button", {
                    className: "fullscreen-control-btn",
                    style: buttonStyle,
                    onClick: () => spotify.Player.next(),
                    title: translate("fullscreen.controls.next")
                },
                    react.createElement("svg", {
                        viewBox: "0 0 16 16",
                        fill: "currentColor",
                        dangerouslySetInnerHTML: { __html: spotify.SVGIcons["skip-forward"] }
                    })
                ),
                // Repeat
                react.createElement("button", {
                    className: `fullscreen-control-btn ${repeatMode > 0 ? 'active' : ''}`,
                    style: smallButtonStyle,
                    onClick: cycleRepeat,
                    title: repeatMode === 0 ? translate("fullscreen.controls.repeatOff") : repeatMode === 1 ? translate("fullscreen.controls.repeatAll") : translate("fullscreen.controls.repeatOne")
                },
                    react.createElement("svg", {
                        viewBox: "0 0 16 16",
                        fill: "currentColor",
                        dangerouslySetInnerHTML: { __html: repeatMode === 2 ? (spotify.SVGIcons["repeat-once"] || spotify.SVGIcons.repeat) : spotify.SVGIcons.repeat }
                    })
                ),
                // Add to playlist (same menu as the Sync Creator profile rows)
                react.createElement(getPlaylistPicker().PlaylistPickerButton, {
                    trackUri: playlistTrackUri,
                    buttonClassName: "fullscreen-control-btn",
                    buttonStyle: smallButtonStyle,
                    iconSize: buttonSize - 4
                })
            )
        ;

        const renderVolumeRow = () =>
            react.createElement("div", { className: "fullscreen-control-row fullscreen-control-volume-row" },
                react.createElement("div", {
                    className: "fullscreen-volume-wrapper",
                    onMouseEnter: () => setIsVolumeHovered(true),
                    onMouseLeave: () => setIsVolumeHovered(false),
                    ref: volumeWrapperRef
                },
                    react.createElement("button", {
                        className: "fullscreen-control-btn",
                        style: smallButtonStyle,
                        onClick: toggleMute,
                        title: isMuted ? translate("fullscreen.controls.unmute") : translate("fullscreen.controls.mute")
                    },
                        react.createElement("svg", {
                            viewBox: "0 0 16 16",
                            fill: "currentColor",
                            dangerouslySetInnerHTML: {
                                __html: (isMuted || volume === 0)
                                    ? spotify.SVGIcons["volume-off"]
                                    : volume < 0.5
                                        ? spotify.SVGIcons["volume-one-wave"]
                                        : spotify.SVGIcons["volume-two-wave"]
                            }
                        })
                    ),
                    react.createElement("input", {
                        type: "range",
                        className: "fullscreen-volume-slider",
                        min: 0,
                        max: 1,
                        step: 0.01,
                        value: volume,
                        onChange: handleVolumeChange
                    }),
                    (isVolumeChanging || isVolumeHovered) && react.createElement("span", {
                        className: "fullscreen-volume-percent",
                        style: {
                            marginLeft: "8px",
                            minWidth: "35px",
                            textAlign: "left",
                            fontSize: "12px",
                            opacity: 0.8
                        }
                    }, `${Math.round(volume * 100)}%`)
                )
            )
        ;

        return react.createElement("div", {
            className: `fullscreen-player-controls ${showBackground ? 'with-background' : ''}`
        },
            // Timeline row, grouped inside the surface that owns the background
            showProgress && react.createElement(ProgressBar, { show: true }),
            // Main control row: like, shuffle, prev, play, next, repeat, add-to-playlist
            !progressOnly && renderMainControlRow(),
            // Volume row
            showVolume && !progressOnly && renderVolumeRow()
        );
    };

    return { ProgressBar, PlayerControls };
}
