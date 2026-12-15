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
        forceVisible = false
    }) => {
        const hasMotionControls = activeMode === "motion" && typeof onRedirect === "function";
        const groupLabel = I18n.t("vinyl.presentation.switcherLabel")
            || "Fullscreen presentation";
        const redirectLabel = I18n.t("vinyl.presentation.motionRedirect") || "Direct again";
        const aiLabel = I18n.t("vinyl.presentation.motionDirectionAi") || "AI direction";
        const localLabel = I18n.t("vinyl.presentation.motionDirectionBuiltIn") || "Built-in direction";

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
                        }, react.createElement("span", null, useAiDirection ? aiLabel : localLabel)),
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
