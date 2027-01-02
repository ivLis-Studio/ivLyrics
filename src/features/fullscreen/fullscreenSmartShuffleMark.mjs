/** The icon that marks a song Smart Shuffle added. Its meaning is in the tooltip. */
export function createSmartShuffleMark({ react, spotify, translate, showSmartShuffleMark = () => true }) {
    return () => {
        if (!showSmartShuffleMark()) return null;
        const label = translate("fullscreen.controls.smartShuffleRecommendation");
        return react.createElement("span", {
            key: "smart-shuffle-mark",
            className: "fullscreen-smart-shuffle-mark",
            role: "img",
            "aria-label": label,
            title: label,
        },
            react.createElement("svg", {
                viewBox: "0 0 16 16",
                fill: "currentColor",
                "aria-hidden": "true",
                dangerouslySetInnerHTML: { __html: spotify.SVGIcons?.enhance || "" },
            })
        );
    };
}
