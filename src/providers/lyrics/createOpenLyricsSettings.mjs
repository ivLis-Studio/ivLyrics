import { renderLyricsAttributionSettings } from "./renderLyricsAttributionSettings.mjs";

const INPUT_ID = 'ivlyrics-open-lyrics-skip-unspaced-korean';

export function createOpenLyricsSettings({ React, title, attribution, lyricsText, readSkipUnspaced, writeSkipUnspaced }) {
    return function OpenLyricsSettings() {
        const [skipUnspaced, setSkipUnspaced] = React.useState(readSkipUnspaced);
        const handleChange = event => {
            const enabled = Boolean(event.target.checked);
            setSkipUnspaced(enabled);
            writeSkipUnspaced(enabled);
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
                            React.createElement('label', { htmlFor: INPUT_ID },
                                lyricsText('openLyricsSkipUnspacedKorean.label', 'Skip Korean lyrics without spaces')),
                            React.createElement('small', { id: `${INPUT_ID}-desc` },
                                lyricsText('openLyricsSkipUnspacedKorean.desc', 'Some servers send Korean lyrics with the spaces between words missing. Skip them, wait up to 5 seconds for other servers, then try the next lyrics provider. If none has other lyrics, no lyrics are shown.'))
                        ),
                        React.createElement('input', {
                            id: INPUT_ID,
                            type: 'checkbox',
                            checked: skipUnspaced,
                            'aria-describedby': `${INPUT_ID}-desc`,
                            onChange: handleChange
                        })
                    )
                )
            )
        );
    };
}
