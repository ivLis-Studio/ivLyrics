import { renderLyricsAttributionSettings } from "./renderLyricsAttributionSettings.mjs";

const SPACING_INPUT_ID = 'ivlyrics-open-lyrics-korean-spacing';

export function createOpenLyricsSettings({ React, title, attribution, lyricsText, readKoreanSpacing, writeKoreanSpacing }) {
    return function OpenLyricsSettings() {
        const [koreanSpacing, setKoreanSpacing] = React.useState(readKoreanSpacing);
        const handleChange = event => {
            const enabled = Boolean(event.target.checked);
            setKoreanSpacing(enabled);
            writeKoreanSpacing(enabled);
        };
        return React.createElement(React.Fragment, null,
            renderLyricsAttributionSettings(React, {
                className: 'open-lyrics-settings',
                title,
                attribution: lyricsText('attribution', attribution, { source: title })
            }),
            React.createElement('div', { className: 'lyrics-addon-settings ai-addon-settings' },
                React.createElement('div', { className: 'ai-addon-setting' },
                    React.createElement('div', {
                        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }
                    },
                        React.createElement('div', { style: { flex: '1 1 auto' } },
                            React.createElement('label', { htmlFor: SPACING_INPUT_ID },
                                lyricsText('openLyricsKoreanSpacing.label', 'Prefer Korean lyrics with spaces')),
                            React.createElement('small', { id: `${SPACING_INPUT_ID}-desc` },
                                lyricsText('openLyricsKoreanSpacing.desc', 'If the spaces between Korean words are missing, wait up to 5 seconds for lyrics from another server. Those lyrics may appear a little later.'))
                        ),
                        React.createElement('input', {
                            id: SPACING_INPUT_ID,
                            type: 'checkbox',
                            checked: koreanSpacing,
                            'aria-describedby': `${SPACING_INPUT_ID}-desc`,
                            onChange: handleChange
                        })
                    )
                )
            )
        );
    };
}
