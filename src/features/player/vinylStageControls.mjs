export function createVinylStageControls({ react, i18n: I18n, spicetify: Spicetify }) {

    const PRESENTATION_OPTIONS = Object.freeze([
        {
            id: "standard",
            labelKey: "vinyl.presentation.standardLabel",
            fallback: "Standard",
            icon: "standard"
        },
        {
            id: "compact-vinyl",
            labelKey: "vinyl.presentation.compactLabel",
            fallback: "CD",
            icon: "compact"
        },
        {
            id: "vinyl",
            labelKey: "vinyl.presentation.vinylLabel",
            fallback: "Full vinyl",
            icon: "vinyl"
        },
        {
            id: "video",
            labelKey: "vinyl.presentation.videoLabel",
            fallback: "Video stage",
            icon: "video"
        },
        {
            id: "motion",
            labelKey: "vinyl.presentation.motionLabel",
            fallback: "Motion",
            icon: "motion"
        }
    ]);

    // The motion's intensity, mildest first (Settings › Fullscreen › LP mode, fullscreen-motion-intensity).
    const MOTION_INTENSITIES = Object.freeze([
        { id: "calm", labelKey: "vinyl.settings.motionIntensityCalm", fallback: "Calm" },
        { id: "normal", labelKey: "vinyl.settings.motionIntensityNormal", fallback: "Normal" },
        { id: "wild", labelKey: "vinyl.settings.motionIntensityWild", fallback: "Wild" }
    ]);
    const MOTION_INTENSITY_BARS = Object.freeze({
        "intensity-calm": [2, 4, 5, 4, 2],
        "intensity-normal": [4, 8, 11, 8, 4],
        "intensity-wild": [7, 13, 16, 13, 7]
    });

    const PresentationIcon = ({ name }) => {
        const renderFramedPresentationIcon = (pathD) => react.createElement("svg", {
            viewBox: "0 0 24 24",
            "aria-hidden": "true"
        },
            react.createElement("rect", {
                x: 3,
                y: 5,
                width: 18,
                height: 14,
                rx: 3
            }),
            react.createElement("path", { d: pathD })
        );
        if (name === "standard") {
            return renderFramedPresentationIcon("M10 5v14");
        }
        if (name === "vinyl") {
            return react.createElement("svg", {
                viewBox: "0 0 24 24",
                "aria-hidden": "true"
            },
                react.createElement("rect", {
                    x: 3,
                    y: 5,
                    width: 9,
                    height: 14,
                    rx: 2
                }),
                react.createElement("circle", { cx: 15, cy: 12, r: 6 }),
                react.createElement("circle", { cx: 15, cy: 12, r: 1.5 })
            );
        }
        if (name === "compact") {
            return react.createElement("svg", {
                viewBox: "0 0 24 24",
                "aria-hidden": "true"
            },
                react.createElement("circle", { cx: 12, cy: 12, r: 8 }),
                react.createElement("circle", { cx: 12, cy: 12, r: 2 })
            );
        }
        if (name === "motion") {
            return renderFramedPresentationIcon("M7 15.5 10 9l2.5 4.5L17 8.5M14.5 8.5H17v2.5");
        }
        if (name === "ai") {
            // Sparkles: who directs the motion (the AI, or the built-in direction).
            return react.createElement("svg", {
                viewBox: "0 0 24 24",
                "aria-hidden": "true"
            },
                react.createElement("path", { d: "M11 4.5 12.6 9 17 10.6 12.6 12.2 11 16.7 9.4 12.2 5 10.6 9.4 9z" }),
                react.createElement("path", { d: "M17.5 14.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" })
            );
        }
        if (MOTION_INTENSITY_BARS[name]) {
            // Five bars, taller the more the motion moves (calm, normal, wild).
            return react.createElement("svg", {
                viewBox: "0 0 24 24",
                "aria-hidden": "true"
            },
                react.createElement("path", {
                    d: MOTION_INTENSITY_BARS[name].map((height, index) => `M${5 + index * 3.5} ${12 - height / 2}V${12 + height / 2}`).join(""),
                    strokeLinecap: "round"
                })
            );
        }
        if (name === "redirect") {
            // Arrows going round: shoot the edit again.
            return react.createElement("svg", {
                viewBox: "0 0 24 24",
                "aria-hidden": "true"
            },
                react.createElement("path", { d: "M19 12a7 7 0 0 1-12.2 4.7M5 12a7 7 0 0 1 12.2-4.7" }),
                react.createElement("path", { d: "M17.5 3.8v3.6h-3.6M6.5 20.2v-3.6h3.6" })
            );
        }
        return renderFramedPresentationIcon("m10 9 5 3-5 3z");
    };

    const PresentationSwitcher = react.memo(({
        activeMode,
        visible = true,
        onChange,
        useAiDirection = true,
        onToggleMotionDirection = null,
        onRedirect = null,
        motionIntensity = "normal",
        onMotionIntensityChange = null,
        forceVisible = false
    }) => {
        const hasMotionControls = activeMode === "motion" && typeof onRedirect === "function";
        const groupLabel = I18n.t("vinyl.presentation.switcherLabel")
            || "Fullscreen presentation";
        const redirectLabel = I18n.t("vinyl.presentation.motionRedirect") || "Direct again";
        const aiLabel = I18n.t("vinyl.presentation.motionDirectionAi") || "AI direction";
        const localLabel = I18n.t("vinyl.presentation.motionDirectionBuiltIn") || "Built-in direction";
        const intensityIndex = MOTION_INTENSITIES.findIndex((option) => option.id === motionIntensity);
        const intensity = MOTION_INTENSITIES[intensityIndex === -1 ? 1 : intensityIndex];
        const intensityValue = I18n.t(intensity.labelKey) || intensity.fallback;
        const intensityLabel = `${I18n.t("vinyl.settings.motionIntensityLabel") || "Motion intensity"}: ${intensityValue}`;

        return react.createElement("div", {
            className: `fullscreen-presentation-dock${hasMotionControls ? " has-motion-controls" : ""}${forceVisible ? " is-touch-pointer" : ""}${visible ? "" : " is-hidden"}`
        },
            react.createElement("div", {
                className: "fullscreen-presentation-hotspot",
                "aria-hidden": "true"
            }),
            react.createElement("div", {
                className: "fullscreen-presentation-switcher",
                role: "group",
                "aria-label": groupLabel
            },
                PRESENTATION_OPTIONS.map((option) => {
                    const label = I18n.t(option.labelKey) || option.fallback;
                    const active = activeMode === option.id;
                    return react.createElement("button", {
                        key: option.id,
                        type: "button",
                        className: `fullscreen-presentation-option${active ? " active" : ""}`,
                        "aria-pressed": active,
                        "aria-label": label,
                        title: label,
                        onClick: (event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            onChange?.(option.id);
                        }
                    },
                        react.createElement(PresentationIcon, { name: option.icon }),
                        react.createElement("span", null, label)
                    );
                }),
                // Motion lyrics: a new edit of the song (a new AI take, or another built-in one).
                hasMotionControls
                    ? react.createElement(react.Fragment, null,
                        react.createElement("span", { className: "fullscreen-presentation-divider", "aria-hidden": "true" }),
                        onToggleMotionDirection && react.createElement("button", {
                            type: "button",
                            role: "switch",
                            className: "fullscreen-presentation-option fullscreen-motion-direction",
                            "aria-label": aiLabel,
                            "aria-checked": useAiDirection,
                            title: useAiDirection ? localLabel : aiLabel,
                            onClick: (event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                onToggleMotionDirection();
                            }
                        },
                            react.createElement(PresentationIcon, { name: "ai" }),
                            react.createElement("span", null, useAiDirection ? aiLabel : localLabel)
                        ),
                        // Each press steps to the next intensity (calm, normal, wild), as the setting does.
                        onMotionIntensityChange && react.createElement("button", {
                            type: "button",
                            className: "fullscreen-presentation-option fullscreen-motion-intensity",
                            "data-intensity": intensity.id,
                            "aria-label": intensityLabel,
                            title: intensityLabel,
                            onClick: (event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                onMotionIntensityChange(MOTION_INTENSITIES[(MOTION_INTENSITIES.indexOf(intensity) + 1) % MOTION_INTENSITIES.length].id);
                            }
                        },
                            react.createElement(PresentationIcon, { name: "intensity-" + intensity.id }),
                            react.createElement("span", null, intensityValue)
                        ),
                        react.createElement("button", {
                            type: "button",
                            className: "fullscreen-presentation-option fullscreen-presentation-redirect",
                            "aria-label": redirectLabel,
                            title: redirectLabel,
                            onClick: (event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                onRedirect();
                            }
                        },
                            react.createElement(PresentationIcon, { name: "redirect" }),
                            react.createElement("span", null, redirectLabel)
                        ))
                    : null
            )
        );
    });

    return { PresentationSwitcher };
}
