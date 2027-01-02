// Japanese language file for ivLyrics
export default {
  "meta": {
    "language": "日本語",
    "code": "ja",
    "author": "ivLyrics"
  },
  "tabs": {
    "general": "一般",
    "appearance": "外観",
    "performance": "パフォーマンス",
    "behavior": "動作",
    "advanced": "詳細",
    "fullscreen": "フルスクリーン",
    "nowplaying": "パネル歌詞",
    "debug": "デバッグ",
    "about": "情報",
    "assistant": "AIアシスタント",
    "lyricsProviders": "歌詞プロバイダー",
    "aiProviders": "AIプロバイダー",
    "searchResults": "検索結果"
  },
  "search": {
    "placeholder": "設定を検索...",
    "noResults": "検索結果がありません",
    "noResultsDesc": "別のキーワードで検索してみてください",
    "resultCount": "{count}件の結果",
    "clear": "クリア",
    "inSection": "{section} 内"
  },
  "settingsUi": {
    "aiAutosave": "設定は自動保存されます。現在の曲に適用するには再生成してください。",
    "groups": {
      "core": "基本",
      "display": "画面構成",
      "text": "テキストレイヤー",
      "playback": "再生と同期",
      "surfaces": "表示画面",
      "providers": "プロバイダー",
      "fullscreen": "フルスクリーン",
      "panel": "パネル歌詞",
      "system": "システム"
    },
    "nav": {
      "badges": {
        "workspace": "基本",
        "typography": "文字",
        "performance": "FPS",
        "behavior": "動作",
        "surface": "表示",
        "providers": "ソース",
        "system": "管理",
        "assistant": "AI"
      },
      "generalDesc": "言語、デスクトップオーバーレイ、基本動作をまとめます。",
      "appearanceDesc": "背景、タイポグラフィ、モーション、画面構成を調整します。",
      "performanceDesc": "フレームレート、モーション、負荷の高い視覚効果を調整します。",
      "lyricsDesc": "同期、翻訳、カラオケ、歌詞処理を設定します。",
      "fullscreenDesc": "フルスクリーン再生時のレイアウトと表示内容を管理します。",
      "nowplayingDesc": "パネル歌詞の配置、サイズ、背景表現を設定します。",
      "lyricsProvidersDesc": "歌詞ソースの優先順位、トークン、プロバイダー設定を管理します。",
      "aiProvidersDesc": "AI翻訳および処理プロバイダーを設定します。",
      "advancedDesc": "検出、キャッシュ、補助アプリ連携などの詳細機能です。",
      "debugDesc": "診断、復旧、トラブルシューティングツールを提供します。",
      "aboutDesc": "バージョン情報、更新確認、クレジット、パッチノートを表示します。",
      "assistantDesc": "やりたいことを言葉で伝えるだけで、ぴったりの設定を見つけて説明し、そのまま変更します。"
    },
    "background": {
      "none": "ミニマル",
      "noneDesc": "追加の背景効果を使わず、歌詞表示をすっきり保ちます。",
      "layout": "レイアウトとモーション",
      "finetune": "背景の詳細設定"
    },
    "theme": {
      "light": "ライトモードに切り替え",
      "dark": "ダークモードに切り替え",
      "lightShort": "ライト",
      "darkShort": "ダーク",
      "auto": "システムテーマを使用",
      "autoShort": "自動",
      "selector": "設定テーマ"
    },
    "close": "設定を閉じる",
    "changed": {
      "title": "変更した設定",
      "button": "変更済み",
      "desc": "初期値から変更した設定だけを表示します。",
      "emptyTitle": "変更した設定はありません",
      "emptyDesc": "すべての設定が初期値です",
      "count": "{count}件",
      "resetConfirm": "{count}件の設定を初期値に戻しますか?"
    },
    "assistant": {
      "intro": "変更したいことや、機能の使い方を聞いてください。合う設定はすぐに適用してここに表示し、使い方は手順を追って説明します。",
      "providerNote": "「設定アシスタント」がオンになっているAIプロバイダーを使用します。入力したメッセージとivLyricsの設定一覧がそのプロバイダーに送信されます。",
      "placeholder": "設定について何でも聞いてください（例：「フルスクリーンでコントローラーを自動で隠して」）",
      "send": "送信",
      "stop": "停止",
      "newChat": "新しいチャット",
      "thinking": "設定を確認しています…",
      "examplesTitle": "こんなふうに聞いてみましょう",
      "examples": {
        "autoHide": "フルスクリーンでコントローラーを自動で隠して",
        "fontSize": "歌詞の文字を大きくして",
        "translation": "歌詞を英語に翻訳して",
        "performance": "歌詞画面が重いので軽くして",
        "syncCreator": "曲に歌詞の同期を登録するには？",
        "videoSubmit": "背景動画を自分で登録できる？"
      },
      "noProviderTitle": "使えるAIプロバイダーがありません",
      "noProviderDesc": "ChatGPT、Gemini、ClaudeなどのAIプロバイダーにAPIキーを入力して有効にし、「設定アシスタント」をオンにしてください。",
      "openProviders": "AIプロバイダーを開く",
      "error": "AIリクエストに失敗しました：{message}",
      "invalidResponse": "AIの応答を読み取れませんでした。もう一度お試しください。",
      "stopped": "停止しました。",
      "changedCount": "{count}件の設定を変更しました",
      "undo": "元に戻す",
      "undone": "変更を元に戻しました",
      "adjusted": "許容範囲に合わせて調整しました：{settings}",
      "skipped": "変更できなかった設定：{settings}",
      "openInSettings": "設定で開く",
      "you": "あなた",
      "name": "アシスタント",
      "askAi": "AIアシスタントに聞く"
    },
    "controls": {
      "colorPickerAriaLabel": "{name} カラーピッカー",
      "colorHexAriaLabel": "{name} HEX 値",
      "scrubHint": "左右にドラッグして調整 · Shiftで大きく · {fineKey}で細かく"
    },
    "footer": {
      "counts": "設定 {settings}件 · メニュー {menus}個"
    },
    "fullscreenViews": {
      "basic": "基本",
      "normal": "通常モード",
      "tv": "TVモード"
    },
    "performance": {
      "loadSummary": "GPU負荷の高い効果 {on}/{total}件オン · {fps} FPS"
    },
    "preview": {
      "annotationSample": "「此処(ここ)」は「ここ」の古風な漢字表記で、歌詞に趣を添えたいときによく使われます。",
      "sampleNote": "サンプルデータで表示しており、再生中の曲とは関係ありません。"
    },
    "providers": {
      "firstTried": "最初に試行"
    },
    "sections": {
      "aiConnections": {
        "title": "接続",
        "subtitle": "APIキーやモデルなど、プロバイダーごとに必要な接続情報を管理します。"
      },
      "aiRequest": {
        "title": "リクエスト"
      },
      "aiTasks": {
        "title": "機能ごとのプロバイダー"
      },
      "vinylTypography": "LPモードの文字設定",
      "lyricLayers": {
        "title": "歌詞レイヤー",
        "subtitle": "原文・発音・翻訳・ふりがなのフォントを一画面で見比べながら調整します。"
      },
      "lyricsLookup": {
        "title": "検索順序",
        "subtitle": "歌詞を探すときに、どの条件を優先するかを決めます。"
      }
    }
  },
  "sections": {
    "language": "言語",
    "visualEffects": "視覚効果",
    "visualEffectsSubtitle": "歌詞画面の視覚要素をカスタマイズします",
    "syncMode": "同期モード",
    "syncModeSubtitle": "歌詞の同期方式を設定します",
    "typography": "テキストスタイル",
    "typographySubtitle": "歌詞テキストのスタイルを調整します",
    "textShadow": "テキストの影",
    "textShadowSubtitle": "歌詞テキストに影の効果を追加します",
    "updateCheck": "アップデート確認",
    "backgroundOpacity": "背景の不透明度",
    "contentWidth": "コンテンツの幅",
    "japaneseConversion": "日本語表記変換",
    "displayContent": "表示コンテンツ",
    "autoTranslation": "自動翻訳",
    "lyrics": "歌詞",
    "playBar": "プレイバーボタン",
    "autoScroll": "自動スクロール",
    "animation": "アニメーション",
    "karaoke": "カラオケ",
    "syncedLyricsContent": "同期歌詞コンテンツ",
    "unsyncedLyricsContent": "非同期歌詞コンテンツ",
    "customPreview": "プレビューのカスタム",
    "trackSyncInfo": "トラック同期情報",
    "customDatabase": "カスタムデータベース",
    "debug": "デバッグ",
    "github": "GitHub",
    "maintainers": "メンテナ",
    "contributors": "コントリビューター",
    "fadWarningTitle": "⚠️ Full Screen 拡張機能を使用中",
    "fadWarningDesc": "Full Screen 拡張機能の使用中はサポートされていません。",
    "fadWarningTip": "配置方法は Full Screen 自体の設定で変更してください。",
    "desktopOverlay": "デスクトップオーバーレイ",
    "desktopOverlaySubtitle": "歌詞をデスクトップにオーバーレイ表示します",
    "motion": "モーション"
  },
  "overlay": {
    "enabled": {
      "label": "デスクトップオーバーレイを使用",
      "desc": "歌詞をオーバーレイアプリに送信します"
    },
    "trimMetadata": {
      "label": "曲名・アーティスト名を短縮",
      "desc": "全画面表示と同様に、オーバーレイに送る曲名・アーティスト名から丸括弧・角括弧内と「 - 」以降の文字を削除します。現在の曲と次の曲に適用されます。"
    },
    "port": {
      "label": "接続ポート",
      "desc": "オーバーレイアプリと接続するポート番号 (1024-65535)"
    },
    "portSaved": "ポートが保存されました",
    "portInvalid": "無効なポート番号です (1024-65535)",
    "status": {
      "connected": "✓ 接続済み",
      "disconnected": "未接続",
      "checking": "確認中..."
    },
    "openApp": "アプリを開く",
    "download": "アプリをダウンロード",
    "downloadDesc": "オーバーレイアプリがインストールされていない場合はダウンロードしてください"
  },
  "settings": {
    "language": {
      "label": "言語",
      "desc": "拡張機能の言語を選択します"
    },
    "translationTargetLanguage": {
      "label": "翻訳先の言語",
      "desc": "自動翻訳に使用する言語を選択します",
      "options": {
        "auto": "自動"
      }
    },
    "culturalAnnotations": {
      "label": "文化的背景の解説",
      "desc": "翻訳だけでは伝わりにくい文化的背景がある歌詞の行にのみ、AIによる解説を表示します。翻訳先の言語を使用します。通常の歌詞ページ、通常の全画面表示、LPモードに表示され、パネル歌詞には表示されません。",
      "fontFamily": { "label": "解説のフォント", "desc": "文化的背景の解説に使うフォントを選択します。" },
      "fontSize": { "label": "解説の文字サイズ", "desc": "解説テキストの大きさを調整します。" },
      "fontWeight": { "label": "解説の文字の太さ", "desc": "解説テキストの太さを調整します。" },
      "opacity": { "label": "解説の不透明度", "desc": "解説テキストの不透明度を調整します。" }
    },
    "alignment": {
      "label": "配置",
      "desc": "歌詞テキストの表示位置を選択してください",
      "options": {
        "left": "左揃え",
        "center": "中央揃え",
        "right": "右揃え"
      }
    },
    "sideMargin": {
      "label": "歌詞の左右余白",
      "desc": "歌詞エリアの両側に余白を入れて歌詞を内側に寄せます。左揃えと組み合わせると、Spotifyの全画面表示のように歌詞が画面中央付近に表示されます。0%でオフです。"
    },
    "lyricsBackdropBlur": {
      "label": "歌詞の背後のぼかし",
      "desc": "歌詞がある領域の背後だけにガウスぼかしをかけ、動画のような複雑な背景でも歌詞を読みやすくします。ぼかす位置は歌詞の配置に合わせて変わります。0pxでオフです。"
    },
    "noise": {
      "label": "ノイズオーバーレイ",
      "desc": "背景にフィルムグレイン効果を追加します"
    },
    "albumBgBlur": {
      "label": "アルバム背景のぼかし",
      "desc": "アルバム背景のぼかし強度を調整します"
    },
    "reduceMotion": {
      "label": "モーションを減らす",
      "desc": "インターフェースアニメーションを控えめにします。"
    },
    "blurGradientBackground": {
      "label": "ブラーグラデーション背景",
      "desc": "アルバムアートの色を抽出してブラーグラデーション背景を適用します"
    },
    "colorful": {
      "label": "カラフル背景",
      "desc": "アルバムの色に基づいた動的な背景を有効にします"
    },
    "gradientBackground": {
      "label": "アルバムカバー背景",
      "desc": "現在再生中のアルバムカバーを背景として使用します（フルスクリーンモードでは正しく動作しない場合があります）"
    },
    "solidBackground": {
      "label": "単色背景",
      "desc": "ユーザー指定の単色を背景として使用します"
    },
    "solidBackgroundColor": {
      "label": "単色背景の色",
      "desc": "単色背景に使用する色を選択してください"
    },
    "videoFallback": {
      "label": "動画がない場合の背景",
      "desc": "動画が見つからない場合や再生できない場合に表示する背景を選びます。"
    },
    "videoBackground": {
      "label": "動画背景",
      "desc": "YouTube動画を背景として使用します（ベータ版）"
    },
    "videoHelper": {
      "label": "ヘルパープログラムを使用",
      "desc": "YouTube動画をローカルでダウンロードして再生します。ログインなしで動画を視聴できます。",
      "info": "💡 YouTube動画が読み込まれませんか？\n\nGoogleは一部のユーザーがログインなしでYouTube動画を再生することを制限しています。\nヘルパープログラムを使用すると、正常に読み込むことができます。",
      "download": "ヘルパーをダウンロード",
      "checkConnection": "接続を確認",
      "connected": "ヘルパープログラムに接続されました",
      "disconnected": "ヘルパープログラムに接続できません",
      "status": {
        "connected": "接続済み",
        "disconnected": "未接続",
        "checking": "確認中..."
      }
    },
    "lyricsHelper": {
      "label": "歌詞ヘルパーを使用",
      "desc": "トラックおよび歌詞情報をヘルパーに送信します。外部プログラムからAPIでアクセスして使用できます。",
      "sectionTitle": "ヘルパー連携",
      "sectionSubtitle": "外部ヘルパーアプリへの歌詞送信",
      "info": "ヘルパーアプリを通じて外部プログラムで同期された歌詞を表示できます",
      "download": "ヘルパーをダウンロード",
      "connected": "ヘルパー接続済み",
      "disconnected": "ヘルパー未接続",
      "status": {
        "checking": "確認中...",
        "connected": "接続済み",
        "disconnected": "未接続"
      }
    },
    "videoBlur": {
      "label": "動画のぼかし",
      "desc": "動画背景に適用するぼかしの強度を調整します (0-40px)"
    },
    "videoCover": {
      "label": "動画の画面フィット",
      "desc": "動画を画面いっぱいに拡大します（上下または左右が切り取られる場合があります）"
    },
    "videoScale": {
      "label": "動画の倍率",
      "desc": "動画背景のズーム倍率を調整します (50-200%)"
    },
    "backgroundBrightness": {
      "label": "背景の明るさ",
      "desc": "背景の明るさレベルを調整します (0-100%)"
    },
    "solidBackgroundWarning": "単色背景を使用する場合、背景の明るさ調整は適用されません。",
    "updateCheck": {
      "label": "アップデート確認",
      "desc": "新しいアップデートがあるか自動的に確認します",
      "info": "アップデートの確認は最大24時間ごとに行われます。"
    },
    "backgroundOpacity": {
      "label": "カバー背景の不透明度",
      "desc": "カバーの不透明度を設定します"
    },
    "contentWidth": {
      "label": "コンテンツの幅",
      "desc": "フルスクリーンモードおよび通常モードでのコンテンツの幅を設定します"
    },
    "japaneseConversion": {
      "label": "日本語表記変換",
      "desc": "日本語歌詞の表記変換形式を設定します",
      "info": "この設定は同期および非同期歌詞にのみ適用されます。カラオケ歌詞では機能しません。",
      "options": {
        "disabled": "無効",
        "romaji": "ローマ字 (Romaji)",
        "furigana": "ふりがな (Furigana)",
        "hiragana": "ひらがな (Hiragana)",
        "katakana": "カタカナ (Katakana)"
      }
    },
    "displayContent": {
      "label": "表示コンテンツ",
      "desc": "歌詞と一緒に他のコンテンツを表示します",
      "options": {
        "disabled": "無効",
        "romanization": "発音（読み方）",
        "translation": "翻訳"
      }
    },
    "autoTranslation": {
      "label": "自動翻訳",
      "desc": "歌詞の翻訳がない場合、自動的に提供します",
      "options": {
        "disabled": "無効 (デフォルト)",
        "google": "Google 翻訳",
        "microsoft": "Microsoft 翻訳"
      }
    },
    "lyricsMode": {
      "label": "歌詞モード",
      "options": {
        "karaoke": "カラオケ",
        "synced": "同期",
        "unsynced": "非同期",
        "genius": "Genius"
      }
    },
    "playBarButton": {
      "label": "プレイバーボタン",
      "desc": "プレイバーに歌詞ボタンを表示します",
      "options": {
        "disabled": "無効",
        "normal": "通常",
        "fullscreen": "フルスクリーン"
      }
    },
    "autoScroll": {
      "label": "自動スクロール",
      "desc": "自動スクロールを有効にします。手動スクロール後、5秒後に自動スクロールに戻ります。"
    },
    "animation": {
      "label": "アニメーション",
      "desc": "カラオケのハイライト行以外のアニメーションを表示します"
    },
    "karaoke": {
      "label": "カラオケのリードカウントダウン",
      "desc": "リードカウントダウンを数字で表示します。無効にするとドットで表示されます。"
    },
    "blurInactive": {
      "label": "非アクティブ行のぼかし",
      "desc": "同期歌詞で非アクティブな行をぼかします",
      "info": "このオプションを有効にすると、パフォーマンスの問題が発生する可能性があります。"
    },
    "fade": {
      "label": "ブラー＆グラデーション",
      "desc": "歌詞の上部と下部にブラーとグラデーションを表示します",
      "info": "このオプションを有効にすると、パフォーマンスの問題が発生する可能性があります。"
    },
    "syncedAsFallback": {
      "label": "同期歌詞で代替",
      "desc": "カラオケ歌詞がない場合、同期歌詞で代替します"
    },
    "unsyncedAsFallback": {
      "label": "非同期歌詞で代替",
      "desc": "同期歌詞がない場合、非同期歌詞で代替します"
    },
    "preferUnsynced": {
      "label": "同期歌詞より非同期歌詞を優先",
      "desc": "同期歌詞と非同期歌詞の両方がある場合、非同期歌詞を優先的に使用します。",
      "info": "* 一部の非同期歌詞には、同期歌詞にはない歌詞が含まれている場合があります。"
    },
    "customPreview": {
      "label": "プレビューのカスタム",
      "desc": "歌詞画面のプレビュー画像をカスタマイズします。画像は300x150pxで表示されます。",
      "placeholder": "画像のURLを入力してください"
    },
    "trackSyncInfo": {
      "label": "トラック同期情報",
      "desc": "トラックに関連付けられた同期情報を管理します"
    },
    "customDatabase": {
      "label": "カスタムデータベース",
      "desc": "カスタムデータベースのURLを設定します",
      "placeholder": "カスタムデータベースのURLを入力してください"
    },
    "debugVerbose": {
      "label": "デバッグ詳細情報",
      "desc": "コンソールにより詳細な情報を出力します"
    },
    "cache": {
      "deleteAll": "キャッシュされたすべての歌詞を削除",
      "noCache": "キャッシュされた歌詞なし"
    },
    "colors": {
      "customColor": "カスタム",
      "showMore": "もっと見る ▼",
      "showLess": "折りたたむ ▲",
      "black": "ブラック",
      "charcoal": "チャコール",
      "darkSlate": "ダークスレート",
      "gray": "グレー",
      "darkNavy": "ダークネイビー",
      "navy": "ネイビー",
      "royalBlue": "ロイヤルブルー",
      "sky": "スカイ",
      "indigo": "インディゴ",
      "purple": "パープル",
      "fuchsia": "フクシア",
      "pink": "ピンク",
      "wine": "ワイン",
      "red": "レッド",
      "orange": "オレンジ",
      "amber": "アンバー",
      "gold": "ゴールド",
      "lime": "ライム",
      "green": "グリーン",
      "emerald": "エメラルド",
      "teal": "ティール",
      "cyan": "シアン",
      "brown": "ブラウン",
      "chocolate": "チョコレート"
    },
    "solidBackgroundInUse": "ℹ️ 単色背景を使用中",
    "fontPlaceholder": "フォント名を入力 (例: Arial, Meiryo)",
    "fontSelector": {
      "mode": "フォント入力方法",
      "preset": "フォント一覧",
      "custom": "直接入力"
    },
    "hotkey": {
      "recording": "キーの組み合わせを押してください",
      "unassigned": "未設定",
      "hint": "クリックしてから希望のキーの組み合わせを押してください",
      "change": "変更",
      "clear": "ショートカットをクリア",
      "saved": "保存済み"
    },
    "syncLockTooltip": "右クリックでこの文字までのタイミングをロック",
    "syncLockSet": "選択した文字までのタイミングをロックしました。",
    "syncLockCleared": "同期ロックを解除しました。",
    "syncLockRequiresTiming": "一部をロックする前に、この行を一度同期してください。",
    "syncLockNoEditableChars": "再同期する部分が残るように、もっと前の文字を右クリックしてください。",
    "shortcuts": {
      "primary": "メイン",
      "secondary": "サブ"
    },
    "syncCreatorSettings": {
      "title": "Sync Creator設定",
      "subtitle": "Sync Creatorのキーボード動作と録音ショートカットを設定します。",
      "autoBoundaryChars": {
        "label": "空白と記号を自動処理",
        "desc": "キーボードで同期を付けるとき、近くの空白や句読点を自動的に含めます。これらの文字を手動でタイミング調整する場合はオフにしてください。"
      },
      "fillCurve": {
        "label": "カラオケ塗りつぶし補正カーブ",
        "desc": "中央の3点をドラッグして、カラオケ再生中の単語と文字の塗りつぶし進行を調整します。既定の対角線は現在のタイミングを維持します。",
        "reset": "リセット"
      }
    },
    "aiProviders": {
      "title": "AIプロバイダー",
      "description": "AIプロバイダーを選択し、優先順位を設定します。上にあるプロバイダーから先に試行され、失敗した場合は次のプロバイダーが自動的に使用されます。",
      "translationStyle": {
        "title": "翻訳スタイル",
        "description": "AI翻訳が原文の表現にどの程度沿うかを選択します。どのスタイルでも行構造と意味は維持されます。",
        "natural": { "label": "自然（デフォルト）", "description": "意味と雰囲気を保ちながら、自然で慣用的に翻訳します。" },
        "literal": { "label": "直訳", "description": "原文の語句と語順にできるだけ近い形で翻訳します。" },
        "adaptive": { "label": "意訳", "description": "前後の行を文脈として使い、最も滑らかにつながる表現にします。" }
      },
      "retryCount": {
        "label": "プロバイダーごとの再試行回数",
        "description": "リクエスト失敗後に同じプロバイダーで追加試行する回数です。0にすると、1回失敗した時点で次のプロバイダーへ切り替えます。"
      },
      "providerSelection": "AIプロバイダーの選択",
      "providerSelectionDesc": "翻訳、発音、TMI生成に使用するAIプロバイダーを選択します",
      "metadataProvider": "メタデータ翻訳",
      "lyricsProvider": "歌詞の翻訳/発音",
      "tmiProvider": "TMI生成",
      "selectProvider": "プロバイダーを選択...",
      "addonSettings": "アドオン設定",
      "addonSettingsDesc": "各AIアドオンの設定を構成します",
      "noAddons": "登録されているAIアドオンがありません。アドオンファイルを確認してください。",
      "noProviders": "登録されているAIプロバイダーがありません。",
      "moveUp": "上に移動",
      "moveDown": "下に移動",
      "supports": {
        "translate": "翻訳",
        "pronunciation": "発音",
        "metadata": "メタデータ",
        "tmi": "TMI",
        "researchWebSearch": "リサーチのウェブ検索",
        "lyricsStudy": "学習",
        "characterPronunciation": "文字発音",
        "culturalAnnotations": "文化的背景",
        "wordSupplements": "単語詳細",
        "motionDirection": "モーション演出",
        "settingsAssistant": "設定アシスタント"
      },
      "noEnabledProviders": "有効なAIプロバイダーがありません。設定で少なくとも1つのプロバイダーを有効にしてください。",
      "noPronunciationProviders": "発音を生成できるAIプロバイダーが有効になっていません。AIプロバイダー設定で、プロバイダーの「発音」をオンにしてください。",
      "pronunciationLab": {
        "errors": {
          "unsupportedSource": "Pronunciation Lab はこの言語の歌詞を読み取れません。",
          "unsupportedTarget": "Pronunciation Lab はこの言語で発音を表記できません。",
          "loadFailed": "Pronunciation Lab のデータをダウンロードできませんでした。接続を確認してもう一度お試しください。"
        }
      },
      "localModel": {
        "quality": "翻訳品質",
        "tierLight": "ローカル ライト",
        "tierMedium": "ローカル ミディアム",
        "tierHigh": "ローカル ハイ",
        "tierHint": "品質が高いほど翻訳が正確になりますが、ストレージとメモリの使用量が増えます。",
        "tierDownloaded": "ダウンロード済み",
        "device": "プロセッサー",
        "deviceAuto": "自動（WebGPU優先）",
        "deviceCpu": "CPUのみ（低速）",
        "idleUnload": "未使用時にメモリを解放",
        "idleAfter": "{minutes}分後",
        "idleAfterHours": "{hours}時間後",
        "idleNever": "解放しない",
        "statusNotDownloaded": "まだダウンロードされていません。モデルを一度ダウンロードすると、このデバイスで翻訳できます。",
        "statusDownloading": "ダウンロード中 {percent}% · {loaded} / {total} MB",
        "statusDownloaded": "ダウンロード済み · 翻訳時にメモリへ読み込みます",
        "statusLoading": "メモリに読み込み中…",
        "statusReady": "準備完了 · {device}",
        "gpuUnavailable": "このデバイスでは WebGPU を利用できません。",
        "gpuNoOffload": "WebGPU はモデルのレイヤーを GPU に読み込めませんでした。",
        "gpuLoadFailed": "WebGPU でモデルを読み込めませんでした。",
        "gpuCompilerMissing": "WebGPU が Windows の GPU シェーダーコンパイラーを読み込めませんでした。ivLyrics のインストールコマンドをもう一度実行し、Spotify を再起動してください。",
        "gpuRuntimeFailed": "翻訳中に WebGPU が停止しました。",
        "gpuPartial": "モデルの全 {total} レイヤーのうち {layers} レイヤーを GPU で処理します。",
        "statusError": "エラー: {error}",
        "download": "モデルをダウンロード ({size})",
        "cancel": "キャンセル",
        "unload": "メモリを解放",
        "remove": "モデルを削除",
        "confirmRemove": "もう一度クリックすると削除します",
        "test": "翻訳をテスト",
        "testTotalTime": "合計: {seconds}秒",
        "testSpeed": "出力 {speed} トークン/秒 · {tokens} トークン · デコード {seconds}秒",
        "testSpeedUnavailable": "このテストの出力速度は測定できません。",
        "testSpeedScope": "デコード時間のみを測定し、ダウンロード、読み込み、プロンプト処理は含みません。速度はデバイス、プリセット、テキストによって変わります。",
        "testSmallerHint": "遅く感じる場合は、より小さいプリセットの {tier} をお試しください。速度と品質は変わる場合があります。",
        "privacy": "歌詞はこのデバイス上で翻訳され、外部に送信されることはありません。実行エンジン (jsDelivr) とモデル (Hugging Face) のダウンロードは最初の一度だけです。",
        "notReady": "ローカルモデルの準備がまだできていません。設定 > AIプロバイダー > Local AI で先にモデルをダウンロードしてください。",
        "unsupportedLanguage": "ローカルモデルは{language}への翻訳に対応していません。",
        "downloadBusy": "モデルのダウンロードが完了してから、もう一度お試しください。",
        "errorNetwork": "ダウンロードサーバーに接続できません。インターネット接続を確認して、もう一度お試しください。",
        "errorHttpBusy": "ダウンロードサーバーが混み合っています（HTTP {status}）。数分待ってから、もう一度お試しください。",
        "errorHttpBlocked": "ダウンロードサーバーがリクエストを拒否しました（HTTP {status}）。しばらくしてからもう一度試すか、使用中のVPNやプロキシをオフにしてください。",
        "errorHttp": "ダウンロードサーバーでエラーが発生しました（HTTP {status}）。しばらくしてからもう一度お試しください。",
        "errorStorage": "モデルを保存する空き容量が足りません。ディスクの空き容量を増やすか、より軽い品質を選んでから、もう一度お試しください。",
        "errorEngine": "翻訳エンジンを読み込めませんでした。インターネット接続を確認して、もう一度お試しください。",
        "errorLoad": "モデルを読み込めませんでした。モデルを削除して、もう一度ダウンロードしてください。",
        "errorMemory": "モデルを実行するためのメモリが足りません。ほかのアプリを閉じるか、より軽い品質を選んでから、もう一度お試しください。",
        "errorWebGpu": "グラフィックスプロセッサー（WebGPU）が応答しなくなりました。もう一度試すか、プロセッサーを「CPUのみ」に変更してください。",
        "errorTimeout": "このデバイスでは翻訳に時間がかかりすぎたため中止しました。より軽い品質なら速く翻訳できます。",
        "errorUnknown": "ローカルモデルで問題が発生しました。もう一度お試しください。",
        "errorSuperseded": "新しい曲の翻訳にローカルモデルを使うため、この翻訳を中止しました。"
      },
      "allProvidersFailed": "すべてのAIプロバイダーの要求に失败しました。",
      "enabledCapabilities": "有効な機能",
      "capabilityBlockedByProvider": "プロバイダーのマスタースイッチによってブロックされています",
      "capabilitiesDesc": "このプロバイダーが処理する機能を選択してください",
      "openaiConnections": "追加のOpenAI互換プロバイダー",
      "openaiConnectionsDesc": "基本の接続が失敗すると、以下の有効なプロバイダーを順番に試します。",
      "addOpenaiConnection": "カスタムプロバイダーを追加",
      "connectionName": "プロバイダー名",
      "removeConnection": "プロバイダーを削除",
      "testThisConnection": "このプロバイダーの接続をテスト",
      "connectionSuccess": "接続に成功しました。",
      "saveConnection": "保存",
      "sonarModelsFallback": "Sonarにはモデル一覧APIがないため、内蔵の対応モデル一覧を表示します。",
      "pollinationsAllModels": "すべてのモデルへのアクセスを要求します。接続後に使用するモデルを選択してください。",
      "model": "モデル",
      "modelId": "モデル ID",
      "baseUrl": "基本URL",
      "baseUrlDesc": "OpenAI互換APIのカスタムURLを使用します。",
      "apiKey": "APIキー",
      "apiKeyDesc": "単一キー、改行リスト、または JSON 配列をサポートします。このデバイスにのみ保存されます。",
      "refreshModels": "更新",
      "selectModel": "モデル一覧から選択",
      "loadingModels": "モデルを読み込み中…",
      "modelsUnavailable": "モデル一覧を読み込めませんでした。モデルIDを直接入力できます。",
      "testingConnection": "接続をテスト…",
      "testConnection": "接続をテスト",
      "getApiKey": "キーを取得",
      "noModels": "利用可能なモデルがありません",
      "pollinationsAccount": "Pollinations アカウント",
      "pollinationsConnect": "Pollinations にログイン",
      "pollinationsReconnect": "再接続",
      "pollinationsWaiting": "ログイン待機中",
      "pollinationsOpenLogin": "ログインページを開く",
      "pollinationsDisconnect": "接続を解除",
      "pollinationsDisconnected": "Pollinations アカウント · 無効",
      "pollinationsRequesting": "Pollinations にログイン…",
      "pollinationsConnected": "Pollinations アカウント · 有効",
      "pollinationsKeyConfigured": "Pollinations アカウント · 設定済み",
      "pollinationsKeyStatus": "Pollinations アカウント · 有効: %s",
      "pollinationsDescription": "手動 API キーとアカウントのログイントークンに対応しています。トークンがある場合は優先して使用します。",
      "pollinationsInvalid": "APIキーが無効です。再接続するか、新しいキーを入力してください。",
      "pollinationsExpires": "%d日後に期限切れ",
      "enterApiKeyFirst": "先にAPIキーを入力してください",
      "apiKeyRequired": "APIキーが必要です。AIプロバイダー設定で追加してください。",
      "modelRequired": "モデルが選択されていません。AIプロバイダー設定で選択してください。",
      "accountRequired": "先にAIプロバイダー設定でPollinationsアカウントを接続してください。",
      "endpointRequired": "この機能が有効なエンドポイントがありません。AIプロバイダー設定で1つ以上のエンドポイントで有効にしてください。",
      "emptyResponse": "応答が空でした",
      "apiKeyRotationDesc": "キーを1つ入力するか、順番に使う複数のキーをJSON配列で入力してください。",
      "advancedParams": "詳細なAPIパラメーター",
      "advancedParamsDesc": "チェックを外したパラメーターはAPIリクエストに含まれません。",
      "maxTokens": "最大トークン数",
      "maxOutputTokens": "最大出力トークン数",
      "temperature": "温度",
      "thinking": "思考モード",
      "thinkingBudget": "思考予算",
      "thinkingStreamingHint": "思考モードをオフにすると、応答がリアルタイムでストリーミングされます。",
      "customModel": "カスタムモデル",
      "getFreeApiKey": "無料キーを取得",
      "groqDesc": "Groqは超高速な推論を無料で提供しています。",
      "perplexityAgentModels": "APIキーでPerplexity Agent APIのモデル一覧を自動で読み込みます。音楽リサーチではウェブ検索も使用します。",
      "geminiBaseUrlDesc": "Gemini互換APIを使う場合はこのURLを変更してください。",
      "modelsAvailable": "利用可能なモデル: {count}",
      "requestBodyMerge": "リクエスト本文にマージするJSON",
      "requestBodyMergeDesc": "既定のリクエスト本文にマージされます。max_completion_tokens と temperature は既定で設定されます。値を null にするとそのキーは削除されます。",
      "requestBodyMergeNotObject": "配列や単一の値ではなく、JSONオブジェクトを入力してください。",
      "invalidJson": "JSONの形式が正しくありません",
      "pollinationsLoginTimeout": "ログインがタイムアウトしました。もう一度お試しください。"
    },
    "lyricsProviders": {
      "title": "歌詞プロバイダー",
      "description": "歌詞を取得するプロバイダーを選択し、優先順位を設定します。上にあるプロバイダーから先に試行されます。",
      "preferSyncDataProvider": {
        "label": "同期データのあるプロバイダーを優先",
        "desc": "現在の曲に同期データがある場合、通常の優先順位より先に対応する歌詞プロバイダーを試します。"
      },
      "preferLyricsTypeOverProviderOrder": {
        "label": "文字 → 単語 → 行 → 通常歌詞を優先",
        "desc": "すべてのプロバイダーで文字同期歌詞を先に探し、続いて単語同期、行同期、通常歌詞の順に取得します。同じ種類では設定したプロバイダー順を維持します。"
      },
      "openLyricsSkipUnspacedKorean": {
        "label": "分かち書きのない韓国語歌詞をスキップ",
        "desc": "一部のサーバーは単語間の空白が抜けた韓国語歌詞を返します。Open Lyricsはその歌詞をスキップし、ほかのサーバーを最大5秒待ってから次の歌詞プロバイダーに進みます。曲の歌詞プロバイダーにOpen Lyricsを指定すると、歌詞が表示されないことがあります。"
      },
      "lrclibCustomApi": {
        "label": "カスタムAPIエンドポイント",
        "placeholder": "https://your-lrclib-server.example/api",
        "desc": "再生中の歌詞読み込みを速めるための任意設定です。このLRCLIB互換サーバーでID・メタデータによる取得と自動検索を先に完了します。適切な歌詞がない場合や接続できない場合は、公式LRCLIBで同じ取得と検索を行います。どちらでも歌詞を取得できない場合にのみ、ほかのプロバイダーを試します。",
        "officialOnly": "「カラオケ同期作成」での手動の歌詞検索、同期の生成・送信には、常にLRCLIBの公式APIとデータを使用します。",
        "invalid": "ユーザー名、パスワード、クエリパラメーター、フラグメントを含まない、HTTPまたはHTTPSのAPIベースURLを入力してください。"
      },
      "lrclibLocal": {
        "label": "ローカルLRCLIBデータベース",
        "desc": "LRCLIB公式のSQLiteダンプファイル（.sqlite3または.sqlite3.gz）を選択してください。APIサーバーを使わずに、このデバイス上で歌詞を読み込みます。gzipファイルは一度だけ展開されるため、十分なディスクの空き容量が必要です。元のファイルは変更されません。",
        "officialOnly": "歌詞の読み込みにのみ使用します。カラオケ同期作成、歌詞検索、同期データの送信には、引き続きLRCLIB公式APIを使用します。",
        "priority": "最初にローカルファイル、次に設定済みのカスタムAPI、最後にLRCLIB公式APIを試します。",
        "choose": "データベースファイルを選択",
        "remove": "データベースの接続を解除",
        "cancel": "インポートをキャンセル",
        "empty": "データベースが選択されていません",
        "ready": "{name} · {size}",
        "opening": "データベースを開いています…",
        "importing": "データベースを準備しています… {percent}% · {size} 展開済み",
        "permission": "アクセスを許可するには、ファイルを再度選択してください。",
        "invalidFile": "有効なSQLiteデータベースまたはgzipファイルではありません。ダウンロードが完了しているか確認してください。",
        "invalidDatabase": "このファイルには、対応するLRCLIBデータベースが含まれていません。",
        "noSpace": "データベースを展開するための空き容量が不足しています。ディスクの空き容量を確保するか、展開済みの.sqlite3ファイルを選択してください。",
        "unsupported": "このバージョンのSpotifyはローカルデータベースに対応していません。",
        "unavailable": "ローカルデータベースを開けませんでした。ファイルを再度選択してください。",
        "removed": "データベースの接続を解除しました。元のファイルは削除されていません。",
        "canceled": "データベースのインポートをキャンセルしました。",
        "error": "ローカルデータベースを使用できません。"
      },
      "noProviders": "登録されている歌詞プロバイダーがありません。",
      "allowedTypes": "許可する歌詞タイプ",
      "moveUp": "上に移動",
      "moveDown": "下に移動",
      "types": {
        "character": "文字同期歌詞",
        "word": "単語同期歌詞",
        "karaoke": "カラオケ歌詞",
        "synced": "同期歌詞",
        "unsynced": "非同期歌詞"
      },
      "supports": {
        "character": "文字同期",
        "word": "単語同期",
        "karaoke": "カラオケ",
        "synced": "同期",
        "unsynced": "非同期",
        "ivLyricsSync": "ivLyrics Sync"
      },
      "spotifyInfo": {
        "title": "Spotify Premium の機能",
        "desc": "Spotifyから歌詞を直接取得します。",
        "premium": "Spotify Premium が必要",
        "providers": "複数の歌詞プロバイダーに対応",
        "quality": "高い精度と同期品質"
      },
      "attribution": "歌詞の提供元: {source}"
    }
  },
  "buttons": {
    "save": "保存",
    "cancel": "キャンセル",
    "reset": "リセット",
    "import": "読み込み",
    "export": "書き出し",
    "open": "開く",
    "close": "閉じる",
    "apply": "適用",
    "confirm": "確認",
    "delete": "削除",
    "edit": "編集",
    "add": "追加",
    "remove": "削除",
    "clear": "クリア",
    "refresh": "更新",
    "settings": "設定",
    "fullscreen": "フルスクリーン",
    "exitFullscreen": "フルスクリーン終了"
  },
  "menu": {
    "translation": "変換",
    "settings": "設定",
    "syncAdjust": "同期調整",
    "syncAdjustTitle": "歌詞の同期調整",
    "copyLyrics": "歌詞をコピー",
    "searchLyrics": "歌詞を検索",
    "editLyrics": "歌詞を編集",
    "shareImage": "歌詞画像を共有",
    "translationOptions": "変換オプション",
    "translationOptionsSubtitle": "歌詞の発音と翻訳表示を設定します",
    "detectedLanguage": "検出された言語",
    "detectedLanguageInfo": "現在再生中の曲の言語です。言語に応じて変換オプションが適用されます。",
    "unknownLanguage": "不明",
    "autoDetect": "自動検出",
    "overrideLanguage": "言語を手動設定",
    "overrideLanguageInfo": "この曲の言語を手動で設定します。自動検出の代わりに選択した言語で翻訳されます。",
    "pronunciation": "発音",
    "pronunciationInfo": "選択した表記方式で原文歌詞の発音を表示します",
    "pronunciationNotation": "発音の表記方式",
    "pronunciationNotationInfo": "生成する発音の表記方式を選択します。現在の歌詞に反映するには発音を再生成してください。",
    "pronunciationNotationTranslation": "現在の翻訳言語（デフォルト）",
    "pronunciationNotationLatin": "ラテン文字（ローマ字）",
    "pronunciationNotationIpa": "国際音声記号（IPA）",
    "translationLabel": "翻訳",
    "translationInfo": "原文歌詞を日本語に翻訳して表示します",
    "translationTargetLang": "翻訳先言語",
    "translationTargetLangInfo": "歌詞はこの言語に翻訳されます",
    "apiSettings": "AIプロバイダー設定",
    "apiSettingsSubtitle": "AIプロバイダーを設定します",
    "apiKeySettings": "AIプロバイダー設定",
    "apiKeySettingsInfo": "ここをクリックしてAIプロバイダーを設定します",
    "openSettings": "設定を開く",
    "translationSettings": "変換設定",
    "regenerateTranslation": "翻訳を再生成",
    "lyricsProviderSelect": "歌詞プロバイダーを選択",
    "lyricsProviderSelectSubtitle": "この曲だけで使用する歌詞プロバイダーを選択します。",
    "lyricsProviderAuto": "自動選択",
    "lyricsProviderCurrent": "現在のプロバイダー",
    "lyricsProviderUnavailable": "使用不可",
    "searchLyricsAgain": "歌詞をもう一度探す",
    "trackBackground": "個別背景",
    "trackBackgroundTitle": "個別背景",
    "trackBackgroundSubtitle": "この曲だけで使用する背景の種類を選択します。ぼかし、明るさ、動画倍率などの詳細オプションは既定の背景設定に従います。",
    "trackBackgroundCurrent": "現在適用中の背景",
    "trackBackgroundSelect": "この曲の背景",
    "trackBackgroundSelectInfo": "既定設定を使用すると、設定 > 外観 > 視覚効果の背景がそのまま使用されます。",
    "trackBackgroundUseGlobal": "既定設定を使用",
    "localLyricsTools": "ローカル歌詞",
    "localLyricsToolsSubtitle": "ローカルトラックはivLyricsサーバーから分離されます。LRCファイルを取り込むか、LRCLIBで検索してこのデバイスに保存します。",
    "importLocalKaraokeSync": "カラオケ同期JSONを読み込む",
    "importLocalKaraokeSyncHint": "同期エディターでローカル曲用に書き出したファイルを選択してください。",
    "importLocalKaraokeSyncNeedsLyrics": "一致するローカル歌詞を先に保存してください。",
    "localLyricsCurrent": "現在のローカル歌詞",
    "importLrcFile": "LRCファイルを取り込む",
    "import": "取り込み",
    "searchLrclibLocal": "LRCLIBで検索",
    "localLyricsProvider": "ローカル",
    "localLyricsLrclibSearch": "LRCLIB歌詞を検索",
    "localLyricsLrclibSearchSubtitle": "ローカルトラックではivLyricsサーバーを使用しません。選択した歌詞はこのデバイスにのみ保存されます。",
    "localLyricsSearchEmpty": "検索語を入力してください。",
    "localLyricsLrclibUnavailable": "LRCLIBプロバイダーを使用できません。",
    "localLyricsSearchResultCount": "{count}件の結果",
    "localLyricsSearchNoResults": "結果が見つかりません。",
    "localLyricsSearchFailed": "歌詞の検索に失敗しました。",
    "localLyricsApplyFailed": "歌詞を適用できませんでした。",
    "localLyricsSearchPlaceholder": "曲名またはアーティストで検索",
    "localLyricsSearching": "検索中",
    "search": "検索",
    "apply": "適用",
    "unknownTitle": "不明なタイトル",
    "unknownArtist": "不明なアーティスト",
    "localLyricsNoCandidateLyrics": "この結果には適用できる歌詞がありません",
    "localLyricsDelete": "ローカル歌詞を削除",
    "localLyricsDeleteConfirm": "この曲に保存されたローカル歌詞を削除しますか？元に戻すことはできません。",
    "regenerateTranslationOptions": "再生成する項目を選択",
    "regenerateTranslationOptionsSubtitle": "再生成する項目を選択してください。",
    "regeneratePronunciationOnly": "発音のみ",
    "regenerateTranslationOnly": "翻訳のみ",
    "regenerateBoth": "発音と翻訳",
    "regenerateWordDetails": "単語詳細",
    "regenerateAction": "再生成",
    "fullscreen": "フルスクリーン",
    "exitFullscreen": "フルスクリーンを終了",
    "fullscreenInPage": "ページ内全画面",
    "fullscreenScreen": "モニター全画面",
    "fullscreenInPageHint": "Spotifyを覆わずに歌詞ページ内で全画面レイアウトを開きます",
    "fullscreenScreenHint": "Spotifyをモニター全体に切り替えて全画面を開きます",
    "localLyricsApplying": "適用中…",
    "currentTrack": "現在の曲",
    "more": "その他",
    "pronunciationFirst": "発音優先",
    "pronunciationFirstTitle": "発音優先モード",
    "pronunciationFirstDesc": "原文と発音の位置を入れ替えて、外国語の歌詞を読みながら歌いやすくします"
  },
  "messages": {
    "noLyrics": "利用可能な歌詞がありません",
    "loading": "読み込み中...",
    "error": "エラーが発生しました",
    "saved": "保存しました",
    "copied": "コピーしました",
    "deleted": "削除しました",
    "updated": "アップデートしました",
    "applied": "適用しました",
    "noTrackInfo": "トラック情報がありません",
    "syncedLyricsCopied": "同期歌詞がクリップボードにコピーされました。",
    "unsyncedLyricsCopied": "非同期歌詞がクリップボードにコピーされました。"
  },
  "update": {
    "newVersion": "新しいアップデートバージョン",
    "available": "が利用可能です！",
    "notes": "アップデートノート",
    "update": "アップデート",
    "dismiss": "後で",
    "alreadyLatest": "すでに最新バージョンです",
    "checkFailed": "アップデートの確認に失敗しました",
    "versionChange": "バージョン",
    "copyCommand": "コマンドをコピー",
    "releaseNotes": "リリースノート",
    "expand": "詳細",
    "collapse": "簡易表示",
    "copied": "コピー済み"
  },
  "fullscreen": {
    "title": "フルスクリーン",
    "background": "背景",
    "backgroundOptions": {
      "albumArt": "アルバムアート",
      "animatedCanvas": "アニメーションキャンバス",
      "artistArt": "アーティスト画像",
      "staticColor": "単色"
    },
    "showExtraControls": {
      "label": "追加コントロールを表示",
      "desc": "フルスクリーンモードで追加のコントロールを表示します"
    },
    "contextDisplay": {
      "label": "コンテキスト表示",
      "desc": "フルスクリーンモードで現在再生中のコンテキストを表示します"
    },
    "upcomingLyrics": {
      "label": "次の歌詞を表示",
      "desc": "フルスクリーンモードで次の歌詞を事前に表示します"
    },
    "volumeDisplay": {
      "label": "音量表示",
      "desc": "フルスクリーンモードで音量コントロールを表示します"
    },
    "controls": {
      "like": "いいね",
      "unlike": "いいね解除",
      "shuffle": "シャッフル",
      "smartShuffle": "スマートシャッフル",
      "smartShuffleRecommendation": "スマートシャッフルのおすすめ",
      "previous": "前の曲",
      "next": "次の曲",
      "nextTrackLabel": "次の曲",
      "play": "再生",
      "pause": "一時停止",
      "repeatOff": "リピートオフ",
      "repeatAll": "全曲リピート",
      "repeatOne": "1曲リピート",
      "mute": "ミュート",
      "unmute": "ミュート解除",
      "share": "共有リンクをコピー",
      "shareCopied": "🔗 共有リンクがコピーされました",
      "addToPlaylist": "プレイリストに追加",
      "playlistLoading": "プレイリストを読み込み中...",
      "playlistEmpty": "編集可能なプレイリストが見つかりません。",
      "playlistLoadFailed": "プレイリストを読み込めませんでした。",
      "playlistNoTrack": "Spotifyの曲のみプレイリストに追加できます。",
      "playlistAdded": "{playlist}に追加しました。",
      "playlistAlreadyContains": "{playlist}にはこの曲がすでにあります。",
      "playlistChecking": "確認中...",
      "playlistAlreadyInList": "追加済み",
      "playlistRemove": "削除",
      "playlistRemoved": "{playlist}から削除しました。",
      "playlistAddFailed": "プレイリストに追加できませんでした。",
      "playlistRemoveFailed": "プレイリストから削除できませんでした。",
      "playlistTracks": "曲"
    },
    "queue": {
      "title": "再生リスト",
      "recentlyPlayed": "最近再生した項目",
      "nowPlaying": "再生中",
      "upNext": "次に再生",
      "empty": "キューが空です",
      "noRecent": "最近の再生履歴がありません",
      "recommended": "おすすめ曲"
    },
    "contextType": {
      "playlist": "プレイリスト",
      "album": "アルバム",
      "artist": "アーティスト",
      "collection": "お気に入りの曲",
      "station": "ラジオ"
    },
    "menuToggle": "ivLyrics メニュー",
    "menuToggleShort": "メニュー"
  },
  "about": {
    "version": "バージョン",
    "sourceCode": "ソースコード",
    "reportIssue": "問題を報告",
    "changelog": "変更ログ",
    "license": "ライセンス",
    "credits": "クレジット"
  },
  "translationMenu": {
    "none": "なし",
    "disabled": "無効",
    "romaji": "ローマ字",
    "hiragana": "ひらがな",
    "katakana": "カタカナ",
    "furigana": "ふりがな",
    "romanization": "発音",
    "translation": "翻訳",
    "google": "Google 翻訳",
    "microsoft": "Microsoft 翻訳",
    "geminiRomaji": "発音",
    "geminiKo": "翻訳",
    "romajiGemini": "ローマ字 (Gemini)",
    "koGemini": "日本語 (Gemini)",
    "simplifiedChinese": "簡体字中国語",
    "traditionalChineseHK": "繁体字中国語 (香港)",
    "traditionalChineseTW": "繁体字中国語 (台湾)",
    "pinyin": "ピンイン"
  },
  "firstLanguagePrompt": {
    "title": "{language}の歌詞",
    "description": "この言語の曲で表示する内容を選んでください。",
    "original": "原文のみ",
    "originalDescription": "発音ガイドや翻訳を表示せず、原文の歌詞のみを表示します。",
    "pronunciation": "発音",
    "pronunciationDescription": "原文の歌詞と発音ガイドを表示します。",
    "translation": "翻訳",
    "translationDescription": "原文の歌詞と翻訳を表示します。",
    "both": "発音 + 翻訳",
    "bothDescription": "発音ガイドと翻訳の両方を表示します。",
    "notNow": "原文のみ",
    "apply": "適用",
    "aiProviderHint": "現在は Bing と Google 翻訳のみが有効です。より自然で豊かな翻訳を楽しむには、AIプロバイダー設定でAIプロバイダーを追加してください。",
    "pronunciationAiProviderHint": "発音を実際に生成するには、AIプロバイダー設定でAIプロバイダーを追加する必要があります。"
  },
  "lyricsCacheEditor": {
    "protectEdits": "手動編集を保護",
    "protectEditsHint": "同じ歌詞ソースと同じ言語で再生成すると、AIプロバイダーを変更しても編集した行が保持されます。",
    "title": "保存された発音 / 翻訳歌詞を編集",
    "unknownTrack": "不明な曲",
    "lineCount": "編集可能な行数",
    "close": "閉じる",
    "loading": "保存された歌詞を読み込み中...",
    "original": "原文",
    "reference": "参照",
    "cached": "キャッシュあり",
    "empty": "空",
    "byUnit": "単位別",
    "joined": "結合後",
    "editAsLine": "行で編集",
    "editAsLineHint": "単位ごとの発音を消して、この行を1行として編集します",
    "cachedByUnit": "キャッシュあり · 単位別 {count}行",
    "pronunciationPlaceholder": "歌詞1行ごとに1行入力",
    "translationPlaceholder": "歌詞1行ごとに1行入力",
    "shiftDown": "この行以降を1行下へずらす",
    "cancel": "キャンセル",
    "saving": "保存中...",
    "save": "キャッシュを保存",
    "loadFailed": "保存された歌詞を読み込めませんでした。",
    "lineOverflow": "編集した行数は元の歌詞の行数を超えられません。",
    "trackMissing": "再生中の曲が見つかりませんでした。",
    "saved": "保存された発音と翻訳歌詞を更新しました。",
    "saveFailed": "保存された歌詞を保存できませんでした。",
    "button": "保存された発音 / 翻訳歌詞を編集"
  },
  "notifications": {
    "culturalAnnotationsFailed": "文化的背景の解説を読み込めませんでした。",
    "languageChanged": "言語が変更されました。再読み込み後に適用されます。",
    "settingsSaved": "設定が保存されました",
    "settingsReset": "設定が初期化されました",
    "exportSuccess": "書き出しに成功しました",
    "importSuccess": "読み込みに成功しました",
    "importFailed": "設定の読み込みに失敗しました",
    "syncDataCleared": "同期データが削除されました",
    "syncDataClearFailed": "同期データの削除に失敗しました",
    "lyricsCopied": "歌詞がクリップボードにコピーされました",
    "lyricsCopyFailed": "歌詞のクリップボードへのコピーに失敗しました",
    "translationCopied": "翻訳がクリップボードにコピーされました",
    "translationCopyFailed": "翻訳のクリップボードへのコピーに失敗しました",
    "secondTranslationCopied": "2番目の翻訳がクリップボードにコピーされました",
    "secondTranslationCopyFailed": "2番目の翻訳のクリップボードへのコピーに失敗しました",
    "installCommandCopied": "インストールコマンドがコピーされました",
    "copyFailed": "コピーに失敗しました",
    "memoryCacheCleared": "メモリキャッシュが初期化されました",
    "localCacheCleared": "ローカルキャッシュがすべて削除されました",
    "localCacheTrackCleared": "現在の曲のローカルキャッシュが削除されました",
    "localLyricsDeleted": "ローカル歌詞を削除しました",
    "localKaraokeSyncImported": "このローカル曲にカラオケ同期を保存しました。",
    "localKaraokeSyncLyricsChanged": "保存した歌詞が変更されました。ローカル歌詞を開き直して再度読み込んでください。",
    "localKaraokeSync": {
      "invalidFile": "有効なivLyricsカラオケ同期JSONファイルを選択してください。",
      "missingLyrics": "一致するローカル歌詞を先に保存してください。",
      "missingVerification": "歌詞の検証情報または元の曲の長さがありません。ローカル曲用に書き出し直してください。",
      "lyricsMismatch": "歌詞または改行が同期ファイルと一致していません。",
      "missingDuration": "曲の長さを確認できません。曲を再生してから、もう一度お試しください。",
      "durationMismatch": "曲の長さが2秒以上異なります。同じバージョンの音源を使ってください。",
      "incomplete": "一部の歌詞やボーカルのタイミングが記録されていません。",
      "timingOutsideTrack": "曲の長さを超えるタイミングが含まれています。"
    },
    "noLocalLyricsToDelete": "この曲に保存されたローカル歌詞はありません",
    "exportSuccessDesc": "設定ファイルを保存しました。",
    "exportFailed": "設定の書き出しに失敗しました",
    "importSuccessDesc": "まもなくページが再読み込みされます...",
    "dbExportSuccess": "DBエクスポートに成功しました",
    "dbExportSuccessDesc": "DBファイルを保存しました。",
    "dbExportFailed": "DBエクスポート失敗",
    "dbImportSuccess": "DBインポートに成功しました",
    "dbImportSuccessDesc": "まもなくページが更新されます...",
    "dbImportFailed": "DBインポート失敗",
    "resetSuccess": "初期化が完了しました",
    "resetSuccessDesc": "まもなくページが再読み込みされます...",
    "resetFailed": "初期化に失敗しました",
    "updateCheckFailed": "アップデート確認に失敗しました",
    "checkNetworkConnection": "ネットワーク接続を確認してください",
    "updateAvailable": "アップデートが利用可能です",
    "latestVersion": "最新バージョンです",
    "noLyricsLoaded": "歌詞が読み込まれていません。",
    "translationRegenerateGeminiOnly": "翻訳の再生成はGemini翻訳でのみ使用できます。",
    "regeneratingTranslation": "翻訳を再生成しています...",
    "translationRegenerated": "翻訳が再生成されました",
    "culturalAnnotationsRegenerated": "文化的背景の解説を再生成しました。",
    "translationRegenerateFailed": "翻訳の再生成に失敗しました",
    "culturalAnnotationsRegenerateFailed": "文化的背景の解説を再生成できませんでした。",
    "regeneratingWordDetails": "単語詳細を再生成中...",
    "wordDetailsRegenerated": "単語詳細を再生成しました。",
    "wordDetailsRegenerateFailed": "単語詳細の再生成に失敗",
    "lyricsProviderSaved": "この曲の歌詞プロバイダー設定を保存しました。",
    "lyricsProviderSaveFailed": "歌詞プロバイダー設定を保存できませんでした。",
    "translationCacheRemoved": "翻訳キャッシュを削除して再読み込みしました！",
    "translationCacheReset": "翻訳キャッシュ {count} 項目が初期化されました",
    "tooManyTranslationRequests": "翻訳リクエストが多すぎます。1分後に再試行してください。",
    "requestingPronunciation": "発音をリクエストしています。30秒ほどかかります",
    "requestingTranslation": "翻訳をリクエストしています。30秒ほどかかります",
    "shareImageCopied": "画像がクリップボードにコピーされました",
    "shareImageDownloaded": "画像がダウンロードされました",
    "shareImageShared": "共有されました",
    "shareImageFailed": "画像の生成に失敗しました",
    "shareImageNoLyrics": "共有する歌詞を選択してください",
    "noTrackPlaying": "再生中のトラックがありません",
    "overlayConnected": "オーバーレイ接続済み",
    "romajiTranslationFailed": "ローマ字/発音変換に失敗しました",
    "koreanTranslationFailed": "日本語翻訳に失敗しました",
    "pinyinLibraryUnavailable": "ピンインライブラリを使用できません。原文を表示します。jsDelivrまたはunpkgを許可してください。",
    "conversionSkippedSimplified": "変換スキップ: すでに簡体字です",
    "conversionCompleted": "変換が完了しました",
    "conversionFailed": "変換失敗",
    "fileTooLarge": "ファイルが大きすぎます: 最大サイズは1MBです",
    "noValidLyricsInFile": "ファイルから有効な歌詞が見つかりません",
    "lyricsLoadedFromFile": "ファイルから {types} 歌詞を正常に読み込みました",
    "lyricsLoadedFromLrclib": "LRCLIBから歌詞を読み込みました。",
    "lyricsLoadFailed": "歌詞読み込み失敗: 無効なファイル形式",
    "fileReadFailed": "ファイル読み取り失敗: ファイルが破損している可能性があります"
  },
  "misc": {
    "and": "および",
    "or": "または",
    "enabled": "有効",
    "disabled": "無効",
    "default": "デフォルト",
    "custom": "カスタム",
    "none": "なし",
    "auto": "自動",
    "manual": "手動",
    "on": "オン",
    "off": "オフ",
    "yes": "はい",
    "no": "いいえ",
    "items": "個",
    "seconds": "秒",
    "minutes": "分",
    "lyricsProvider": "歌詞提供者",
    "syncContributor": "同期作成者",
    "seekToTime": "{time} に移動"
  },
  "creatorProfile": {
    "title": "同期制作者",
    "anonymous": "匿名",
    "openProfile": "プロフィールページ",
    "loading": "制作者プロフィールを読み込み中...",
    "loadFailed": "制作者プロフィールを読み込めませんでした。",
    "back": "戻る",
    "contributions": "追加した同期歌詞",
    "tracks": "同期歌詞数",
    "points": "貢献ポイント",
    "pointsShort": "pt",
    "typeLine": "行",
    "typeWord": "単語",
    "typeCharacter": "文字",
    "typeMixed": "混合",
    "typeUnknown": "旧形式同期",
    "likes": "いいね",
    "like": "いいね",
    "liked": "いいね済み",
    "likeActionFailed": "制作者へのいいねを更新できませんでした。",
    "likeLoginRequired": "制作者にいいねするにはDiscordログインが必要です。",
    "addGreeting": "挨拶を追加",
    "editGreeting": "挨拶を編集",
    "saveGreeting": "保存",
    "cancelGreeting": "キャンセル",
    "greetingPlaceholder": "プロフィールに表示する挨拶を書いてください。",
    "greetingLoginRequired": "制作者プロフィールを編集するにはDiscordログインが必要です。",
    "greetingSaveFailed": "挨拶を保存できませんでした。",
    "greetingTranslateFailed": "挨拶を翻訳できませんでした。",
    "greetingSaveSuccess": "挨拶を保存しました。",
    "ownProfile": "あなたのプロフィールです。",
    "loadMore": "もっと見る",
    "loadingMore": "さらに読み込み中...",
    "noContributions": "まだ追加した同期歌詞はありません。",
    "unknownTrack": "不明な楽曲",
    "updated": "更新",
    "topArtists": "登録数の多いアーティスト",
    "artistGroups": "アーティスト数",
    "noArtistStats": "アーティスト統計はまだありません。",
    "clearArtistFilter": "アーティストの絞り込みを解除",
    "filteredArtist": "絞り込み中のアーティスト",
    "supporter": "サポーター",
    "monthlySupporter": "月額サポーター",
    "nicknameStyle": "ニックネームのスタイル",
    "nicknameStyleDesc": "この色は歌詞下部の同期制作者クレジットに表示される名前に使用されます。",
    "solid": "単色",
    "gradient": "グラデーション",
    "solidColor": "単色",
    "gradientStart": "開始色",
    "gradientEnd": "終了色",
    "gradientAngle": "グラデーションの角度",
    "decorationPreview": "プレビュー",
    "saveDecoration": "色を保存",
    "resetDecoration": "デフォルトに戻す",
    "refreshSupportRole": "サポーターロールを更新",
    "supportRoleNotFound": "サポーターロールが見つかりません。Discordでロールが付与された後に更新してください。",
    "monthlyOnlyGradient": "グラデーションは月額サポーター限定です。",
    "decorationSaved": "ニックネームの色を保存しました。",
    "decorationReset": "ニックネームの色をリセットしました。",
    "decorationSaveFailed": "ニックネームの色を保存できませんでした。",
    "supportRoleRefreshFailed": "サポーターロールを更新できませんでした。"
  },
  "settingsAdvanced": {
    "patchNotes": {
      "empty": "パッチノートはありません。"
    },
    "donate": {
      "title": "開発者にコーヒーを一杯奢る",
      "button": "寄付",
      "fairyTitle": "Fairy で ivLyrics を支援する（韓国国内のみ）"
    },
    "multiVocalColors": {
      "title": "複数ボーカルの色",
      "subtitle": "男性、女性、デュエットの話者色をカスタマイズします。",
      "description": "複数ボーカルの各話者に使用する歌詞色を選択します。",
      "maleGroup": "男性",
      "femaleGroup": "女性",
      "duetGroup": "デュエット",
      "useCreatorColors": {
        "label": "同期作成者のカスタム色を使用",
        "desc": "同期作成者がデータに設定したボーカル色を使用します。オフにすると、CUSTOM話者には同期作成者が選んだフォールバック色が使われます。"
      },
      "reset": "色をリセット",
      "resetDone": "複数ボーカルの色をリセットしました。",
      "invalidColor": "有効なHEXカラーを入力してください。"
    },
    "performance": {
      "rendering": {
        "title": "レンダリングフレームレート",
        "subtitle": "歌詞の更新頻度を制限して GPU と CPU の負荷を下げます。"
      },
      "frameRate": {
        "label": "歌詞フレームレート",
        "desc": "同期歌詞とカラオケ歌詞を1秒あたり何回更新するかを調整します。低い値は負荷を下げ、高い値はより滑らかに表示します。",
        "unit": " FPS"
      },
      "textEffects": {
        "label": "テキスト効果",
        "desc": "震え、呼吸、グロー、グリッチなどのカラオケテキスト効果アニメーションを再生します。"
      },
      "visualCost": {
        "title": "視覚効果の負荷",
        "subtitle": "GPU 負荷を増やす可能性がある効果を素早く調整します。"
      },
      "backgroundWork": {
        "title": "バックグラウンド処理",
        "subtitle": "CPU、ネットワーク、ディスクの活動を増やす可能性があるプリロードを調整します。"
      }
    },
    "syncMode": {
      "title": "同期モード",
      "subtitle": "コンパクト同期モードの表示オプション",
      "linesBefore": {
        "label": "表示行数（前）",
        "desc": "現在再生中の歌詞の前に表示する行数"
      },
      "linesAfter": {
        "label": "表示行数（後）",
        "desc": "現在再生中の歌詞の後に表示する行数"
      },
      "anchorPosition": {
        "label": "現在の歌詞の位置",
        "desc": "再生中の歌詞を歌詞エリアの上端から何%の位置に置くかを決めます。50%が中央です。"
      },
      "fadeoutBlur": {
        "label": "フェードアウトブラー効果",
        "desc": "非アクティブな歌詞にブラー効果を適用します"
      },
      "highlightMode": {
        "label": "ハイライトモード",
        "desc": "現在歌っている歌詞のみ明るく強調し、その他は薄く表示します"
      },
      "highlightIntensity": {
        "label": "ハイライト強度",
        "desc": "非アクティブな歌詞の透明度を調整します（低いほど薄い）"
      }
    },
    "instrumentalTrack": {
      "title": "インストゥルメンタル曲",
      "visual": {
        "label": "楽曲の表示",
        "desc": "曲全体がインストゥルメンタルと確認されたときに、歌詞エリアに表示する内容を選びます。",
        "options": {
          "wave": "波形アニメーション",
          "label": "インストゥルメンタルのラベル",
          "hidden": "非表示"
        }
      }
    },
    "instrumentalBreak": {
      "title": "演奏区間マーカー",
      "subtitle": "長い空白や音符だけの歌詞区間をアイコンに置き換えます",
      "keepPreviousLyrics": {
        "label": "間奏中も前の歌詞を表示",
        "desc": "間奏中も、設定した行数の前の歌詞を表示します。前の表示行数が0の場合は表示しません。"
      },
      "autoDetect": {
        "label": "間奏の空白を自動検出",
        "desc": "カラオケ歌詞の行が終わったあと、次の行まで長い空白がある場合に間奏マーカーを自動表示します。"
      },
      "icon": {
        "label": "アイコンデザイン",
        "desc": "0.5秒を超える空白/音符だけの歌詞区間に表示するアニメーションを選択します",
        "options": {
          "equalizer": "01 イコライザー",
          "dotWave": "02 ドットウェーブ",
          "ripples": "03 波紋",
          "orbit": "04 オービット",
          "diamonds": "05 ダイヤモンド",
          "scan": "06 スキャン",
          "arcs": "07 アーク",
          "signal": "08 シグナル",
          "pulseDot": "09 パルスドット",
          "stack": "10 スタック",
          "spark": "11 スパーク",
          "splitBars": "12 分割バー",
          "metronome": "13 メトロノーム",
          "vinyl": "14 レコード",
          "beat": "15 ビート",
          "reels": "16 リール",
          "triangle": "17 三角形",
          "morph": "18 モーフ",
          "strings": "19 ストリングス",
          "piano": "20 ピアノ",
          "bloom": "21 ブルーム",
          "speaker": "22 スピーカー",
          "crossfade": "23 クロスフェード"
        }
      },
      "showLabel": {
        "label": "テキストラベルを表示",
        "desc": "歌詞位置に応じて前奏、間奏、後奏をアイコンの横に表示します"
      },
      "labelStyle": {
        "fontFamily": {
          "label": "テキストラベルのフォント",
          "desc": "前奏、間奏、後奏ラベルのフォントを選択します"
        },
        "fontSize": {
          "label": "テキストラベルのサイズ",
          "desc": "テキストラベルのフォントサイズ"
        },
        "fontWeight": {
          "label": "テキストラベルの太さ",
          "desc": "テキストラベルのフォントの太さ"
        },
        "opacity": {
          "label": "テキストラベルの不透明度",
          "desc": "テキストラベルの不透明度"
        }
      },
      "speed": {
        "label": "アニメーション速度",
        "desc": "アイコンアニメーションの速度を調整します"
      },
      "labels": {
        "prelude": "前奏",
        "break": "間奏",
        "postlude": "後奏"
      }
    },
    "livePreview": {
      "title": "リアルタイムプレビュー",
      "subtitle": "設定したスタイルをすぐに確認できます",
      "sampleText": "ここに歌詞が表示されます",
      "sampleTextMixed": "ここに Lyric あります",
      "sampleTextPhonetic": "ココニ リリック アリマス"
    },
    "originalStyle": {
      "title": "原文スタイル",
      "subtitle": "歌詞原文のフォント設定",
      "fontFamily": "フォントファミリー",
      "fontFamilyDesc": "原文歌詞に適用するフォントを選択してください。カンマ(,)で区切って複数のフォントを入力すると順に適用されます。",
      "fontSize": {
        "label": "フォントサイズ",
        "desc": "原文歌詞のフォントサイズ (ピクセル)"
      },
      "fontWeight": {
        "label": "フォントの太さ",
        "desc": "原文歌詞のフォントの太さ"
      },
      "opacity": {
        "label": "不透明度",
        "desc": "原文歌詞の不透明度 (0-100%)"
      },
      "letterSpacing": {
        "label": "文字間隔",
        "desc": "原文歌詞の文字間の間隔 (ピクセル)"
      }
    },
    "pronunciationStyle": {
      "title": "発音スタイル",
      "subtitle": "ローマ字発音表記 (Romaji, Romaja, Pinyin) のフォント設定",
      "fontFamily": "フォントファミリー",
      "fontFamilyDesc": "ローマ字発音表記に適用するフォントを選択してください。カンマ(,)で区切って複数のフォントを入力すると順に適用されます。",
      "fontSize": {
        "label": "フォントサイズ",
        "desc": "ローマ字発音表記のフォントサイズ (ピクセル)"
      },
      "fontWeight": {
        "label": "フォントの太さ",
        "desc": "ローマ字発音表記のフォントの太さ"
      },
      "opacity": {
        "label": "不透明度",
        "desc": "ローマ字発音表記の不透明度 (0-100%)"
      },
      "gap": {
        "label": "原文との間隔",
        "desc": "原文と発音表記の間の余白"
      },
      "letterSpacing": {
        "label": "文字間隔",
        "desc": "発音表記の文字間の間隔 (ピクセル)"
      },
      "hyphenReplace": {
        "label": "ハイフン(-)処理",
        "desc": "発音のハイフン(-)をどのように表示するか選択します (例: Tah-shee-kah → Tah shee kah または Tahsheekah)",
        "options": {
          "keep": "維持 (Tah-shee-kah)",
          "space": "空白で置換 (Tah shee kah)",
          "remove": "削除 (Tahsheekah)"
        }
      }
    },
    "translationStyle": {
      "title": "翻訳文スタイル",
      "subtitle": "翻訳された歌詞のフォント設定",
      "fontFamily": "フォントファミリー",
      "fontFamilyDesc": "翻訳された歌詞に適用するフォントを選択してください。カンマ(,)で区切って複数のフォントを入力すると順に適用されます。",
      "fontSize": {
        "label": "フォントサイズ",
        "desc": "翻訳歌詞のフォントサイズ (ピクセル)"
      },
      "fontWeight": {
        "label": "フォントの太さ",
        "desc": "翻訳歌詞のフォントの太さ"
      },
      "opacity": {
        "label": "不透明度",
        "desc": "翻訳歌詞の不透明度 (0-100%)"
      },
      "gap": {
        "label": "発音との間隔",
        "desc": "発音表記と翻訳文の間の余白 (ピクセル)"
      },
      "letterSpacing": {
        "label": "文字間隔",
        "desc": "翻訳歌詞の文字間の間隔 (ピクセル)"
      }
    },
    "furiganaStyle": {
      "title": "ふりがなスタイル",
      "subtitle": "日本語の漢字の上に表示される読み（ふりがな）の設定",
      "fontSize": {
        "label": "フォントサイズ",
        "desc": "ふりがなのフォントサイズ (ピクセル)"
      },
      "fontWeight": {
        "label": "フォントの太さ",
        "desc": "ふりがなのフォントの太さ"
      },
      "opacity": {
        "label": "不透明度",
        "desc": "ふりがなの不透明度 (0-100%)"
      },
      "spacing": {
        "label": "間隔",
        "desc": "ふりがなと漢字の間の余白 (ピクセル)"
      }
    },
    "textOutline": {
      "width": {
        "label": "文字の縁取り太さ",
        "desc": "文字の外側に表示する縁取りの太さ (px)"
      },
      "color": {
        "label": "文字の縁取り色",
        "desc": "文字の縁取り色 (HEXコード)"
      }
    },
    "textShadow": {
      "title": "テキストの影",
      "subtitle": "可読性を高める影の効果",
      "enabled": {
        "label": "影の効果",
        "desc": "歌詞テキストに影の効果を適用します"
      },
      "color": {
        "label": "影の色",
        "desc": "影の色 (HEXコード)"
      },
      "opacity": {
        "label": "影の不透明度",
        "desc": "影の不透明度 (0-100%)"
      },
      "blur": {
        "label": "ぼかし強度",
        "desc": "影のぼけ具合"
      }
    },
    "playback": {
      "title": "再生動作",
      "subtitle": "再生関連の機能設定",
      "replaceButton": {
        "label": "歌詞ボタンの置き換え",
        "info": "Spotifyのデフォルト歌詞ボタンをivLyricsに置き換えます"
      },
      "replaceFullscreenButton": {
        "label": "フルスクリーンボタンの置き換え",
        "info": "Spotifyのデフォルト全画面ボタンをivLyricsのフルスクリーンに置き換えます"
      },
      "trackSyncShortcuts": {
        "decrease": {
          "label": "再生中の曲の歌詞を100 ms遅らせる",
          "info": "再生中の曲の歌詞を100 ms遅らせる. 歌詞ページまたはフルスクリーンで操作できます。初期設定: Shift+, (<)."
        },
        "increase": {
          "label": "再生中の曲の歌詞を100 ms早める",
          "info": "再生中の曲の歌詞を100 ms早める. 歌詞ページまたはフルスクリーンで操作できます。初期設定: Shift+. (>)."
        },
        "conflict": "すでに使用されているショートカットです。別のキーを選んでください。"
      },
      "quickSyncControls": {
        "label": "曲ごとのクイック同期コントロールを表示",
        "info": "歌詞ページとフルスクリーンモードの左下に、曲ごとの同期オフセット調整を表示します。非表示にしても、右側メニューの「歌詞の同期調整」から利用できます。"
      },
      "seekFadeCompensation": {
        "label": "歌詞行のクリック時に少し早く再生",
        "info": "Spotifyはシーク後に音声をフェードインするため、最初の音節が聞こえにくくなることがあります。有効にすると、歌詞行をクリックしたときに行の開始0.3秒前にシークします。"
      },
      "fullscreenShortcut": {
        "label": "フルスクリーンショートカット",
        "desc": "歌詞フルスクリーンモードのためのキーボードショートカット"
      }
    },
    "nowPlayingPanel": {
      "title": "NowPlaying パネル歌詞",
      "subtitle": "右側の「再生中」パネルの歌詞表示設定",
      "enabled": {
        "label": "パネル歌詞を有効化",
        "desc": "再生中パネルに現在の歌詞を表示します"
      },
      "fontScale": {
        "label": "全体フォントサイズ倍率",
        "desc": "パネル歌詞の全体サイズ比率 (50%-200%)"
      },
      "fontFamily": {
        "label": "基本フォント",
        "desc": "パネル歌詞に使用する基本フォント (個別フォント未設定時に適用)"
      },
      "originalFont": {
        "label": "原文フォント",
        "desc": "原文歌詞に使用するフォント (空欄の場合は基本フォントを使用、カンマで複数指定可能)"
      },
      "phoneticFont": {
        "label": "発音フォント",
        "desc": "発音（ローマ字など）に使用するフォント (空欄の場合は基本フォントを使用、カンマで複数指定可能)"
      },
      "translationFont": {
        "label": "翻訳フォント",
        "desc": "翻訳歌詞に使用するフォント (空欄の場合は基本フォントを使用、カンマで複数指定可能)"
      },
      "originalSize": {
        "label": "原文フォントサイズ",
        "desc": "原文歌詞の基本フォントサイズ (px)"
      },
      "phoneticSize": {
        "label": "発音フォントサイズ",
        "desc": "発音（ローマ字など）の基本フォントサイズ (px)"
      },
      "translationSize": {
        "label": "翻訳フォントサイズ",
        "desc": "翻訳歌詞の基本フォントサイズ (px)"
      },
      "preview": "プレビュー",
      "background": {
        "title": "背景",
        "subtitle": "パネル背景スタイル設定",
        "type": {
          "label": "背景タイプ",
          "desc": "背景スタイルを選択します",
          "album": "アルバムカラー",
          "gradient": "カスタムグラデーション",
          "custom": "単色",
          "transparent": "透明"
        },
        "color": {
          "label": "背景色",
          "desc": "カスタム背景色"
        },
        "gradient1": {
          "label": "グラデーション色 1",
          "desc": "1つ目のグラデーション色"
        },
        "gradient2": {
          "label": "グラデーション色 2",
          "desc": "2つ目のグラデーション色"
        },
        "opacity": {
          "label": "背景の不透明度",
          "desc": "背景の不透明度 (0%=透明, 100%=不透明)"
        }
      },
      "border": {
        "title": "枠線",
        "subtitle": "パネル枠線スタイル設定",
        "enabled": {
          "label": "枠線を有効化",
          "desc": "パネルの周囲に枠線を表示します"
        },
        "color": {
          "label": "枠線の色",
          "desc": "枠線の色"
        },
        "opacity": {
          "label": "枠線の不透明度",
          "desc": "枠線の不透明度 (0%=透明, 100%=不透明)"
        }
      }
    },
    "karaokeMode": {
      "title": "カラオケモード",
      "subtitle": "カラオケスタイルの歌詞表示",
      "enabled": {
        "label": "カラオケモードを使用",
        "desc": "カラオケ歌詞をサポートする曲でカラオケタブを使用します。無効にすると同期タブに固定されます"
      },
      "bounce": {
        "label": "文字バウンス効果",
        "desc": "カラオケモードで現在歌っている文字に弾むようなアニメーションを適用します"
      },
      "lineTransition": {
        "label": "行切り替えアニメーション",
        "desc": "アクティブな歌詞行が変わるときの行移動を復元します。GPU 使用量が増える場合があります。"
      },
      "spotifyFakeKaraoke": {
        "label": "バーチャルカラオケ",
        "desc": "歌詞が行単位の同期タイミングしか提供しない場合、Spotify の audio analysis をもとにカラオケタイミングを合成します。信頼度が高いときは韓国語、日本語、中国語の行をより細かく分割します。"
      },
      "pseudoKaraokeRenderAdvance": {
        "label": "バーチャルカラオケのレンダリング先行値",
        "desc": "バーチャルカラオケにのみ、レンダリング時のタイミングオフセットを適用します。正の値ほどハイライトが早く進みます。"
      },
      "motionStyle": {
        "label": "カラオケモーションスタイル",
        "desc": "クラシックは控えめなバウンスを維持します。エクスプレッシブはスプリング物理を使い、歌っている単語が大きく浮き上がって光り、まだ歌われていない単語は少し小さく待機し、長く伸ばす音は一文字ずつアニメーションします。",
        "options": {
          "classic": "クラシック",
          "expressive": "エクスプレッシブ"
        }
      },
      "syncedPronunciation": {
        "label": "同期発音を使う",
        "desc": "カラオケ歌詞の発音を、歌う単語・文字のタイミングに合わせて取得します。オンにすると発音優先モードと発音のカラオケ塗りを使えます。オフにすると発音は行ごとのテキストとして、より速く取得されます。"
      },
      "pronunciationFill": {
        "label": "発音をカラオケのように塗る",
        "desc": "発音優先モードがオフでも、原文の下の発音が歌うタイミングに合わせてカラオケのように塗られます。AIが発音を単語・文字のタイミングに合わせて分割します。バウンスやグローなどの他の効果は適用されません。"
      }
    },
    "prefetch": {
      "title": "次の曲の先読み",
      "subtitle": "次の曲の要素を事前に読み込み、切り替え時の遅延を減らします",
      "enabled": {
        "label": "翻訳/発音の先読み",
        "desc": "次の曲の翻訳と発音変換を事前にリクエストします"
      },
      "videoEnabled": {
        "label": "動画背景の先読み",
        "desc": "次の曲の動画背景情報を事前に取得します"
      },
      "wordDetailsEnabled": {
        "label": "単語の詳細を事前読み込み",
        "desc": "単語単位カラオケ用に、単語ごとの読みと訳を事前に取得します"
      }
    },
    "communitySync": {
      "title": "コミュニティ同期",
      "subtitle": "他のユーザーと歌詞の同期オフセットを共有します",
      "enabled": {
        "label": "コミュニティ同期を使用",
        "desc": "コミュニティで共有された同期オフセットを使用します"
      },
      "autoApply": {
        "label": "自動適用",
        "desc": "信頼度が十分であれば、コミュニティオフセットを自動的に適用します"
      },
      "autoSubmit": {
        "label": "自動送信",
        "desc": "同期オフセットを変更すると自動的にコミュニティに共有します"
      },
      "minConfidence": {
        "label": "最小信頼度",
        "desc": "自動適用に必要な最小信頼度 (0.0 ~ 1.0)。信頼度は提出数とオフセット値の一貫性に基づいて計算されます。高い値は、より多くのユーザーが同様のオフセットを提出したことを意味します"
      }
    },
    "cacheManagement": {
      "title": "キャッシュ管理",
      "subtitle": "保存されたデータの管理",
      "memoryCache": {
        "label": "メモリキャッシュの初期化",
        "desc": "読み込まれた歌詞は高速な再読み込みのためにメモリに一時保存されます。Spotifyを再起動せずにメモリキャッシュを空にします",
        "button": "キャッシュを空にする"
      },
      "localCache": {
        "label": "ローカルキャッシュ管理 (IndexedDB)",
        "desc": "歌詞、翻訳、発音などがローカルに保存され、繰り返し聴く際のAPI呼び出しを減らします",
        "clearAll": "すべて削除",
        "clearCurrent": "現在の曲を削除",
        "stats": "歌詞: {lyrics}件, 翻訳: {translations}件, メタデータ: {metadata}件"
      },
      "openDb": {
        "label": "OpenDB インデックスキャッシュ",
        "desc": "sync-data がある歌詞プロバイダーを検索するための base + delta インデックスです。",
        "versionSummary": "ベース {baseDate} + 差分 {deltaCount}件",
        "coverageSummary": "ISRC {isrcCount}件 · プロバイダー {providerCount}件",
        "notDownloaded": "インデックスはまだダウンロードされていません。",
        "lastChecked": "最終確認",
        "justNow": "たった今",
        "stale": "オフライン · 既存のキャッシュを使用中",
        "update": "base + delta を再取得",
        "updating": "更新中…",
        "unavailable": "OpenDB キャッシュサービスを利用できません。",
        "updateSuccess": "OpenDB の base と delta ファイルを再ダウンロードしました。",
        "updateFailed": "OpenDB を更新できませんでした。既存のキャッシュは保持されています。",
        "updateFailedNoCache": "OpenDB を更新できず、利用可能な既存キャッシュもありません。"
      }
    },
    "languageDetection": {
      "title": "言語検出",
      "subtitle": "テキスト変換のための言語検出設定",
      "furigana": {
        "label": "日本語の漢字にふりがなを表示",
        "desc": "日本語歌詞の漢字の上にひらがなの読みを表示します"
      },
      "japaneseThreshold": {
        "label": "日本語検出のしきい値",
        "desc": "歌詞のかな文字の割合で日本語を検出します。値が高いほど厳格に検出します (パーセンテージ)"
      },
      "chineseThreshold": {
        "label": "中国語検出のしきい値",
        "desc": "繁体字と簡体字の割合で中国語の種類を検出します。値が高いほど厳格に検出します (パーセンテージ)"
      }
    },
    "apiKeys": {
      "subtitle": "外部サービス連携のためのAPIキー"
    },
    "exportImport": {
      "title": "設定の書き出し/読み込み",
      "subtitle": "別のデバイスに設定を移行します",
      "export": {
        "label": "設定の書き出し",
        "button": "書き出し",
        "processing": "書き出し中..."
      },
      "import": {
        "label": "設定の読み込み",
        "button": "読み込み",
        "processing": "読み込み中...",
        "confirm": "{count} 件の設定をインポートし、現在の設定を置き換えます。続行しますか？"
      }
    },
    "cloudSync": {
      "title": "クラウド設定同期",
      "subtitle": "月額サポーターは複数のPC間で設定を同期できます。",
      "platform": "PC設定",
      "checking": "クラウド設定を確認中…",
      "loginRequired": "クラウド同期を使用するにはDiscordでログインしてください。",
      "monthlyRequired": "クラウド同期は月額サポーター限定です。",
      "empty": "クラウドに保存されたPC設定はまだありません。",
      "remoteFound": "クラウドのリビジョン {revision} を利用できます。",
      "notSaved": "未保存",
      "updatedAt": "{date} に更新",
      "upload": "現在の設定をアップロード",
      "uploading": "アップロード中…",
      "uploaded": "PC設定をリビジョン {revision} としてアップロードしました。",
      "download": "クラウド設定を適用",
      "downloading": "適用中…",
      "downloaded": "クラウドのPC設定を適用しました。ivLyricsを再読み込みします…",
      "refresh": "更新",
      "delete": "クラウドデータを削除",
      "deleting": "削除中…",
      "deleted": "クラウドのPC設定を削除しました。",
      "confirmDownload": "クラウドのPC設定を適用してivLyricsを再読み込みしますか？",
      "confirmDelete": "クラウドのPC設定を完全に削除しますか？",
      "conflict": "別の端末でクラウド設定が変更されました。更新してから再度アップロードしてください。",
      "failed": "クラウド同期に失敗しました: {error}",
      "excluded": "APIキー、アカウントトークン、キャッシュ、プリセット、曲別オフセット、ローカル歌詞はこの端末にのみ保持されます。",
    },
    "settingsPresets": {
      "title": "設定プリセット",
      "subtitle": "現在の設定の組み合わせを保存し、まとめて適用します。",
      "nameLabel": "プリセット名",
      "namePlaceholder": "例: フォーカスモード",
      "saveCurrent": "現在の設定を保存",
      "savedPresets": "保存済みプリセット",
      "empty": "保存済みのプリセットはまだありません。",
      "apply": "適用",
      "delete": "削除",
      "saved": "プリセット「{name}」を保存しました。",
      "saveFailed": "プリセットの保存に失敗しました。",
      "applied": "プリセット「{name}」を適用しました。",
      "applyFailed": "プリセットの適用に失敗しました。",
      "deleted": "プリセット「{name}」を削除しました。",
      "deleteFailed": "プリセットの削除に失敗しました。",
      "nameRequired": "プリセット名を入力してください。",
      "confirmApply": "プリセット「{name}」を適用してページを再読み込みしますか？",
      "confirmDelete": "プリセット「{name}」を削除しますか？",
      "confirmOverwrite": "「{name}」というプリセットは既に存在します。上書きしますか？",
      "settingsCount": "{count}個の設定",
      "updatedAt": "{date}に更新",
      "excludedSecrets": "現在の外観と動作の設定を保存します。APIキーは除外されます。"
    },
    "dbExportImport": {
      "title": "DB エクスポート/インポート",
      "subtitle": "翻訳、歌詞キャッシュなどすべてのデータを移行",
      "export": {
        "label": "DB エクスポート",
        "button": "エクスポート",
        "processing": "エクスポート中..."
      },
      "import": {
        "label": "DB インポート",
        "button": "インポート",
        "processing": "インポート中...",
        "confirm": "既存のDBデータがすべて上書きされます。続行しますか？"
      }
    },
    "resetSettings": {
      "title": "設定の初期化",
      "subtitle": "すべての設定をデフォルトに戻します",
      "reset": {
        "label": "すべての設定を初期化",
        "desc": "すべての設定をデフォルト値に戻します。この操作は取り消せません",
        "button": "初期化",
        "confirm": "本当にすべての設定を初期化しますか？\n\nこの操作は取り消せません。すべての設定がデフォルト値にリセットされます。\n\n続行するには「確認」をクリックしてください。",
        "processing": "初期化中..."
      }
    },
    "fullscreenMode": {
      "title": "フルスクリーン基本設定",
      "subtitle": "フルスクリーンモードの基本動作を設定します",
      "shortcut": {
        "desc": "フルスクリーンショートカット",
        "info": "フルスクリーンモードを切り替えるキーボードショートカットを設定します"
      },
      "toggleTvModeKey": {
        "desc": "TVモード切替ショートカット",
        "info": "フルスクリーンモードでのみ動作します。TVモードと通常モードを切り替えます"
      },
      "tvMode": {
        "desc": "TVモードを使用",
        "info": "左下にアルバムアートと曲情報を表示し、歌詞は画面全体を使用します"
      },
      "tvModeAlbumSize": {
        "desc": "アルバムサイズ",
        "info": "TVモードでのアルバムアートのサイズを設定します (ピクセル)"
      },
      "splitView": {
        "desc": "分割レイアウト",
        "info": "フルスクリーンで左側にアルバムアート、右側に歌詞を表示します"
      },
      "invertPosition": {
        "desc": "アルバム/歌詞位置の反転",
        "info": "アルバムと歌詞の位置を入れ替えます (左右 ↔ 右左、縦モードでは上下 ↔ 下上)"
      },
      "showAlbumArt": {
        "desc": "アルバムアートを表示",
        "info": "フルスクリーン左側パネルにアルバムアートを表示します"
      },
      "showTrackInfo": {
        "desc": "トラック情報を表示",
        "info": "フルスクリーンで曲のタイトルとアーティストを表示します"
      },
      "trimTitle": {
        "desc": "短いタイトルを表示",
        "info": "曲のタイトルから (Remaster), [feat. xxx] などの付加情報を削除して簡潔に表示します"
      },
      "translateMetadata": {
        "desc": "タイトル/アーティスト翻訳",
        "info": "外国語の曲のタイトルとアーティスト名を翻訳して表示します"
      },
      "translateMetadataMode": {
        "desc": "翻訳表示方式",
        "info": "タイトルとアーティストをどのように表示するか選択します",
        "options": {
          "all": "すべて表示 (原文 + 翻訳 + 発音)",
          "translated": "翻訳のみ表示 (なければ原文)",
          "romanized": "発音のみ表示 (なければ原文)",
          "originalTranslated": "原文 + 翻訳",
          "originalRomanized": "原文 + 発音"
        }
      },
      "infoGap": {
        "desc": "アルバムアートの間隔",
        "info": "アルバムアートとコントロール/情報の間の間隔を調整します (ピクセル)"
      },
      "centerWhenNoLyrics": {
        "desc": "歌詞がない時アルバムを中央配置",
        "info": "歌詞がないか読み込み中の場合、アルバムアートを画面中央に配置します"
      },
      "twoColumnLayout": {
        "desc": "2列レイアウトを使用"
      },
      "browserFullscreen": {
        "desc": "Spotifyフルスクリーンを使用",
        "info": "フルスクリーンモードに入る際、Spotifyを全画面にしてモニターいっぱいに表示します"
      },
      "pageUiOnly": {
        "desc": "歌詞ページ内でのみ全画面UIを使用",
        "info": "Spotify全体を覆わず、歌詞ページ内に全画面レイアウトを表示します。"
      },
      "separateButtons": {
        "desc": "全画面ボタンを分けて表示",
        "info": "ツールバーに全画面ボタンをもう1つ追加します。既存のボタンは現在の設定どおりに開き、追加のボタンはもう一方の方式（歌詞ページ内またはモニター全体）で開きます。"
      },
      "hideOverlay": {
        "desc": "ivLyricsフルスクリーンでオーバーレイを非表示",
        "info": "ivLyricsフルスクリーン中はオーバーレイアプリへ一時停止状態を送り、デスクトップオーバーレイの歌詞をフェードアウトさせます"
      }
    },
    "normalMode": {
      "title": "通常モードレイアウト",
      "subtitle": "通常のフルスクリーンモードのレイアウトを設定します (TVモードではない時)",
      "showAlbumName": {
        "desc": "アルバム名を表示",
        "info": "曲のタイトルとアーティストの下にアルバム名を表示します"
      }
    },
    "tvMode": {
      "title": "TVモード設定",
      "subtitle": "TVモードでの表示オプションを設定します",
      "showAlbumName": {
        "desc": "アルバム名を表示",
        "info": "TVモードでアーティストの下にアルバム名を表示します"
      },
      "showControls": {
        "desc": "コントロールボタンを表示",
        "info": "TVモードで再生/一時停止、前の曲/次の曲などのコントロールボタンを表示します"
      },
      "showProgress": {
        "desc": "再生プログレスバーを表示",
        "info": "TVモードで曲の再生位置と時間を表示するプログレスバーを表示します"
      }
    },
    "metadataDisplay": {
      "title": "タイトル/アーティスト表示",
      "subtitle": "曲のタイトルとアーティストの表示方式を設定します"
    },
    "fullscreenStyle": {
      "title": "フルスクリーンスタイル",
      "subtitle": "フルスクリーンモードの視覚要素設定",
      "albumSize": {
        "desc": "アルバムアートサイズ",
        "info": "フルスクリーンでのアルバムアートの最大サイズを設定します (100-500px)"
      },
      "albumRadius": {
        "desc": "アルバムアートの丸み",
        "info": "アルバムアートの角の丸みを設定します (0-50px)"
      },
      "titleFontSize": {
        "desc": "タイトルの文字サイズ",
        "info": "フルスクリーンでの曲のタイトルの文字サイズを設定します (24-72px)"
      },
      "artistFontSize": {
        "desc": "アーティストの文字サイズ",
        "info": "フルスクリーンでのアーティスト名の文字サイズを設定します (14-36px)"
      },
      "lyricsRightMargin": {
        "desc": "歌詞の右余白",
        "info": "フルスクリーンでの歌詞領域の右余白を設定します。中央揃え時に歌詞が右に偏って見えるのを防ぎます (0-300px)"
      }
    },
    "fullscreenUI": {
      "title": "フルスクリーンUI要素",
      "subtitle": "フルスクリーンに表示される追加UI要素を設定します",
      "showClock": {
        "desc": "時計を表示",
        "info": "画面右上に現在の時刻を表示します"
      },
      "clockSize": {
        "desc": "時計のサイズ",
        "info": "時計テキストのサイズを設定します (24-72px)"
      },
      "showContext": {
        "desc": "再生コンテキストを表示",
        "info": "現在再生中のプレイリスト/アルバム情報を左下に表示します"
      },
      "showContextImage": {
        "desc": "コンテキスト画像を表示",
        "info": "プレイリスト/アルバムのサムネイル画像を一緒に表示します"
      },
      "showNextTrack": {
        "desc": "次の曲をプレビュー",
        "info": "曲が終わる前に次の曲の情報を右上に表示します（音楽番組スタイル）"
      },
      "nextTrackTime": {
        "desc": "次の曲の表示時間",
        "info": "曲終了の何秒前から次の曲を表示するか設定します (5-30秒)",
        "unit": "秒"
      },
      "showControls": {
        "desc": "プレイヤーコントロールを表示",
        "info": "再生/一時停止、前の曲/次の曲、シャッフル、リピート、いいねボタンを表示します"
      },
      "showVolume": {
        "desc": "音量コントロールを表示",
        "info": "プレイヤーコントロールに音量調節スライダーを表示します"
      },
      "showProgressBar": {
        "desc": "再生プログレスバーを表示",
        "info": "曲の現在の再生位置と全体時間を表示するプログレスバーを表示します"
      },
      "showLyricsProgress": {
        "desc": "歌詞進行率を表示",
        "info": "現在の歌詞行番号と全体の歌詞行数を表示します"
      },
      "showQueue": {
        "desc": "待機リストパネルを表示",
        "info": "画面右側にマウスを持っていくと再生待機リストを表示します"
      },
      "showSmartShuffleBadge": {
        "desc": "スマートシャッフルのアイコンを表示",
        "info": "スマートシャッフルが追加した曲を、再生中の曲、次の曲、待機リストに表示します"
      }
    },
    "controllerStyle": {
      "title": "曲のコントロール",
      "subtitle": "表示する曲のコントロールを選択し、外観をカスタマイズします。",
      "buttonSize": {
        "desc": "コントロールボタンサイズ",
        "info": "再生、前の曲/次の曲などのボタンのサイズを設定します (28-48px)"
      },
      "background": {
        "desc": "コントローラー背景",
        "info": "コントローラーに半透明の背景を追加します"
      }
    },
    "autoHide": {
      "title": "自動非表示",
      "subtitle": "マウス非アクティブ時のUI自動非表示設定",
      "enabled": {
        "info": "マウスを動かさないとコントローラーと情報が自動的に隠れます",
        "desc": "UI自動非表示"
      },
      "delay": {
        "desc": "自動非表示の遅延",
        "info": "マウス非アクティブ後、UIが隠れるまでの時間 (1-10秒)"
      }
    },
    "tmiStyle": {
      "title": "TMIスタイル",
      "subtitle": "アルバムアートクリック時に表示されるTMIモーダルのスタイル設定",
      "fontSize": {
        "desc": "TMIフォントサイズ",
        "info": "TMIモーダルの全体フォントサイズを調整します (80-150%)"
      }
    },
    "aboutTab": {
      "account": {
        "loginRequired": "Discordへのログインが必要です。",
        "checking": "アカウント情報を確認しています...",
        "title": "アカウント連携",
        "subtitle": "Discordアカウントと連携",
        "description": "DiscordベースのivLyrics貢献アカウント",
        "info": "クリエイタープロフィールを管理するにはDiscordでログインしてください。過去の匿名投稿は、所有権を確認しない限り自動では引き継がれません。",
        "loginButton": "Discordでログイン",
        "loading": "アカウント情報を読み込み中...",
        "linked": "連携済み",
        "linkedAt": "連携日時",
        "lastSync": "最終ログイン",
        "manageAccount": "アカウントを変更",
        "refresh": "更新",
        "loggingIn": "ブラウザを開いています...",
        "startHint": "ブラウザでDiscord認証を完了してください。",
        "failed": "Discordログインに失敗しました。",
        "loadFailed": "アカウント情報を読み込めませんでした。",
        "discordLoginSuccess": "Discordアカウントの連携が完了しました。",
        "logout": "ログアウト",
        "logoutFailed": "Discordからログアウトできませんでした。",
        "logoutSuccess": "Discordアカウントからログアウトし、新しいuser_hashを作成しました。",
        "nickname": {
          "label": "ニックネーム",
          "enter": "ニックネームを入力してください。",
          "changed": "ニックネームを変更しました。",
          "failed": "変更に失敗しました",
          "error": "エラーが発生しました",
          "placeholder": "ニックネーム入力",
          "none": "ニックネームなし",
          "saving": "保存中...",
          "save": "保存",
          "change": "変更"
        },
        "creatorPrivacy": {
          "title": "プロフィールを非公開",
          "description": "非公開にしてもコントリビューター一覧には表示されますが、名前、プロフィール画像、プロフィールリンクは非表示になります。",
          "public": "公開",
          "private": "非公開",
          "loading": "プライバシー設定を読み込み中...",
          "loadFailed": "作成者プロフィールの公開設定を読み込めませんでした。",
          "saveFailed": "作成者プロフィールの公開設定を更新できませんでした。",
          "savedPublic": "作成者プロフィールを公開にしました。",
          "savedPrivate": "作成者プロフィールを非公開にしました。",
          "loginRequired": "作成者プロフィールの公開設定を管理するにはDiscordへのログインが必要です。"
        },
        "backup": {
          "title": "設定のバックアップと復元",
          "enterName": "バックアップ名を入力してください。",
          "success": "設定をバックアップしました。",
          "fail": "バックアップ失敗",
          "error": "バックアップ中にエラーが発生しました",
          "restoreSuccess": "設定を復元しました。適用するにはアプリを再起動してください。",
          "invalidFormat": "設定ファイルの形式が正しくありません。",
          "databaseInUse": "{name}は別のウィンドウで使用中です。他のSpotifyウィンドウを閉じて、もう一度お試しください。",
          "importInterrupted": "前回の設定インポートが中断されました。Spotifyを再起動してから、もう一度お試しください。",
          "downloadFail": "設定のダウンロードに失敗しました",
          "downloadError": "ダウンロード中にエラーが発生しました",
          "deleteConfirm": "このバックアップを削除してもよろしいですか？",
          "deleted": "バックアップを削除しました。",
          "deleteFail": "削除失敗",
          "deleteError": "削除中にエラーが発生しました",
          "placeholder": "バックアップ名 (例: PC設定)",
          "backupBtn": "バックアップ",
          "restoreBtn": "復元",
          "deleteBtn": "削除",
          "noBackups": "バックアップがありません。"
        }
      },
      "appInfo": {
        "title": "アプリ情報"
      },
      "developer": "開発:",
      "originalProject": "オリジナルプロジェクト:",
      "thanks": "オープンソースプロジェクトに貢献してくださったすべての方々に感謝します。",
      "clientInfo": {
        "title": "クライアント情報",
        "subtitle": "このクライアントの固有識別子",
        "description": "アカウント連携のために自動生成された固有識別子です。この値は修正できず、クライアントごとに固有に割り当てられます。この値が外部に漏れないよう注意してください。",
        "copied": "クライアントIDがコピーされました",
        "copyFailed": "コピー失敗",
        "copy": "コピー"
      },
      "update": {
        "title": "アップデート",
        "subtitle": "最新バージョンの確認",
        "checkUpdate": {
          "desc": "最新バージョン確認",
          "button": "アップデートを確認",
          "checking": "確認中..."
        },
        "protocol": {
          "desc": "ワンクリック更新",
          "info": "ivLyrics の更新ページを開きます。ページ側でアップデーターの自動起動を試し、必要に応じて手動更新リンクを表示します。",
          "unsupportedInfo": "このプラットフォームではワンクリック更新を利用できません。ボタンを押すとインストールコマンドをコピーします。",
          "button": "更新",
          "opening": "ivLyrics の更新ページを開いています。",
          "failed": "更新ページを開けませんでした。",
          "unsupportedCopied": "ここではワンクリック更新を利用できないため、インストールコマンドをコピーしました。"
        },
        "copied": "コピー済み",
        "installCopied": "インストールコマンドがコピーされました",
        "copyFailed": "コピーに失敗しました"
      },
      "patchNotes": {
        "title": "パッチノート",
        "subtitle": "最新のアップデート履歴",
        "loading": "パッチノートを読み込み中..."
      },
      "subtitle": "ivLyricsについて",
      "appDescription": "多彩な機能を含む歌詞Extension",
      "versionPrefix": "バージョン",
      "viewOnGithub": "GitHubで見る",
      "patchNotesLoadFailed": "パッチノートを読み込めません",
      "checkGithubReleases": "GitHubのリリースページを確認してください",
      "visitGithub": "GitHubリポジトリへ",
      "joinDiscord": "Discordサーバーに参加"
    },
    "debugTab": {
      "apiLogs": {
        "title": "API リクエストログ（{count}）",
        "empty": "API リクエストはまだありません。曲を再生すると、ここに表示されます。",
        "summary": "合計：{total}件 · キャッシュ：{cached}件",
        "unknownTime": "時刻情報なし",
        "request": "リクエスト：",
        "response": "レスポンス：",
        "error": "エラー：",
        "status": {
          "success": "成功",
          "error": "エラー",
          "pending": "待機中",
          "cached": "キャッシュ済み"
        }
      },
      "title": "デバッグ情報",
      "subtitle": "バグ報告時に開発者に提供する情報です",
      "currentTrack": "現在のトラック情報",
      "trackInfo": "トラック情報",
      "lyricsInfo": "歌詞情報",
      "settingsInfo": "設定情報",
      "noLyrics": "歌詞情報なし",
      "loading": "情報を読み込み中...",
      "refresh": "更新",
      "copyToClipboard": "クリップボードにコピー",
      "copied": "コピーしました！",
      "copyFailed": "コピーに失敗しました",
      "sendToDiscord": "Discordで報告する",
      "rawJson": "JSONデータ"
    },
    "api": {
      "title": "API設定",
      "getApiKey": {
        "desc": "APIキーを取得",
        "info": "Google AI Studioで無料でGemini APIキーを取得できます",
        "button": "APIキー取得ページを開く"
      },
      "geminiKey": {
        "desc": "Gemini APIキー",
        "info": "Google Gemini AIを活用した歌詞翻訳機能を使用するにはAPIキーが必要です"
      }
    },
    "update": {
      "title": "アップデート",
      "subtitle": "最新バージョンの確認",
      "checkUpdate": {
        "desc": "最新バージョン確認",
        "button": "アップデートを確認",
        "checking": "確認中..."
      },
      "copied": "コピー済み",
      "installCopied": "インストールコマンドがコピーされました",
      "copyFailed": "コピーに失敗しました",
      "currentVersionInfo": "現在のバージョン: v{version}. GitHubで新しいアップデートがあるか確認します",
      "checkFailedWithError": "アップデート確認失敗: {error}"
    }
  },
  "syncAdjust": {
    "info": "スライダーを右に移動すると、歌詞が早く流れます。",
    "reset": "初期化",
    "communityTitle": "コミュニティ同期",
    "communityOffset": "オフセット",
    "submissions": "提出数",
    "confidenceHigh": "高い信頼度",
    "confidenceMedium": "中程度の信頼度",
    "confidenceLow": "低い信頼度",
    "applyCommunity": "適用",
    "submitMine": "自分のオフセットを提出",
    "submitting": "提出中...",
    "submitSuccess": "コミュニティに提出されました",
    "submitFailed": "提出に失敗しました",
    "noData": "コミュニティデータがありません",
    "loading": "読み込み中...",
    "feedbackGood": "オフセットは正確です",
    "feedbackBad": "オフセットは正確ではありません",
    "cannotFeedbackOwnSubmission": "自分が提出したオフセットには評価できません",
    "feedbackPositiveSuccess": "肯定的なフィードバックありがとうございます！",
    "feedbackNegativeSuccess": "フィードバックありがとうございます。改善します！",
    "feedbackFailed": "フィードバックの提出に失敗しました",
    "autoSubmitEnabled": "⚡ 自動提出が有効になっています",
    "trackTitle": "現在の曲の同期",
    "trackInfo": "現在再生中の曲にのみ適用されます。",
    "globalTitle": "グローバル同期",
    "globalInfo": "このデバイス上のすべての曲にのみ適用されます。コミュニティには送信されません。",
    "communityUnavailableLocal": "Spotify trackId がないローカルトラックでは、コミュニティオフセットを送信できません。",
    "noVideo": "再生中の動画がありません",
    "quickLyricsLabel": "歌詞オフセット",
    "quickVideoLabel": "動画オフセット",
    "videoTitle": "現在の動画",
    "videoInfo": "自動マッチング後の現在の動画の最初の歌詞タイミングを微調整します。"
  },
  "playbarButton": {
    "label": "歌詞プラス"
  },
  "generationStatus": {
    "wordSync": "単語同期",
    "externalWordSync": "外部の歌詞サーバーで単語単位の同期データを生成しています。",
    "wordSyncFailed": "単語同期に失敗",
    "externalWordSyncFailed": "単語単位の同期データを生成または適用できませんでした。現在の歌詞を維持します。",
    "complete": "完了！",
    "culturalAnnotations": "文化的背景の解説",
    "culturalAnnotationsLoading": "文化的背景を分析中...",
    "wordSupplements": "単語詳細",
    "wordSupplementsLoading": "単語の読みと意味を読み込み中...",
    "pronunciationSync": "発音の同期",
    "pronunciationSyncLoading": "AIが発音を歌詞のタイミングに合わせています...",
    "pronunciationSyncFailed": "発音の同期に失敗",
    "pronunciationSyncFailedDesc": "AIで発音のタイミングを作成できなかったため、おおよそのタイミングで表示します。",
    "motionDirection": "モーション演出",
    "motionDirectionFailed": "モーション演出に失敗"
  },
  "videoSync": {
    "title": "動画のタイミング",
    "share": "共有",
    "shareInfo": "このタイミングを動画の開始位置としてみんなと共有します",
    "shared": "動画のタイミングを共有しました。ありがとうございます！",
    "shareFailed": "動画のタイミングを共有できませんでした。",
    "cannotShare": "このタイミングは共有できません。同期歌詞と、動画内にある開始位置が必要です。"
  },
  "videoBackground": {
    "loading": "動画情報を読み込み中...",
    "notFound": "動画が見つかりません。",
    "error": "エラーが発生しました。",
    "localTrackNeedsVideo": "ローカルトラックでは、動画ボタンから YouTube URL を手動で指定してください。",
    "noMatch": "この曲に合う動画が見つかりませんでした。動画ボタンから選んでください。",
    "timingGuess": "この動画のタイミングは推定です。動画ボタンから歌い出しの位置を設定してください。",
    "loadingMessage": "動画背景を読み込み中... 30秒ほどかかります。",
    "downloadingVideo": "動画をダウンロード中...",
    "downloading": "ダウンロード中: {percent}%",
    "processing": "動画を処理中...",
    "checking": "動画を確認中...",
    "preparing": "動画のダウンロードを準備しています...",
    "downloadComplete": "動画ダウンロード完了！",
    "helperNotConnected": "ヘルパープログラムに接続できません。プログラムが実行中か確認してください。",
    "helperError": "ヘルパープログラムでエラーが発生しました。",
    "isrcMissing": "この曲のISRCを確認できないため、動画背景を読み込めません。",
    "tryingCookiesFile": "cookies.txtファイルで試行中...",
    "tryingBrowserCookies": "{browser}のCookieで試行中...",
    "checkingWithCookiesFile": "cookies.txtで動画を確認中...",
    "checkingWithBrowserCookies": "{browser}のCookieで動画を確認中...",
    "checkingAvailability": "動画の可用性を確認中...",
    "ageRestrictedNoCookies": "年齢制限のある動画です。cookies.txtファイルやサポートされているブラウザがありません。設定でcookies.txtファイルを設定してください。",
    "ageRestrictedFailed": "年齢制限のある動画です。設定で有効なcookies.txtファイルを設定してください。",
    "videoAlreadyDownloaded": "動画はすでにダウンロードされています",
    "videoAvailable": "動画利用可能",
    "videoNotDownloaded": "動画がダウンロードされていません"
  },
  "translator": {
    "missingApiKey": "Gemini APIキーが設定されていません。設定でAPIキーを入力してください。",
    "invalidApiKeyFormat": "不正なAPIキー形式です。Gemini APIキーは 'AIza' で始まる必要があります。",
    "invalidRequestFormat": "リクエスト形式が正しくありません。APIキーを確認してください。",
    "invalidApiKey": "無効なAPIキーです。設定でGemini APIキーを確認してください。",
    "accessForbidden": "APIへのアクセスが禁止されました。APIキーの権限を確認してください。",
    "rateLimitExceeded": "リクエスト制限を超過しました。しばらくしてから再試行してください。",
    "serviceUnavailable": "翻訳サービスが一時的に利用できません。後で再試行してください。",
    "requestFailed": "APIリクエストが失敗しました",
    "apiKeyError": "Gemini APIキー関連のエラーが発生しました。設定でAPIキーを確認してください。",
    "translationFailed": "翻訳に失敗しました",
    "requestTimeout": "翻訳リクエストがタイムアウトしました。再試行してください。",
    "failedPrefix": "翻訳失敗",
    "noProviderConfigured": "AIプロバイダーが設定されていません。設定でAIプロバイダーを選択してください。",
    "noResult": "結果が返されませんでした。もう一度お試しください。",
    "unreadableResult": "結果を歌詞に対応付けできませんでした。もう一度お試しください。",
    "cacheClearFailed": "保存済みの結果を消去できませんでした。"
  },
  "utils": {
    "allUrlsFailed": "すべてのURLからバージョン情報を取得できませんでした",
    "invalidVersionFormat": "無効なバージョン形式",
    "unknownError": "不明なエラー",
    "requestTimeout": "リクエストタイムアウト",
    "networkError": "ネットワーク接続失敗",
    "securityRestriction": "ブラウザのセキュリティポリシーによる制限",
    "serverError": "サーバー応答エラー",
    "terminalMac": "Terminal (ターミナル)"
  },
  "modes": {
    "character": "文字単位",
    "word": "単語単位",
    "rightClickToLock": "右クリックで固定",
    "rightClickToUnlock": "右クリックで固定解除",
    "karaoke": "カラオケ",
    "synced": "同期",
    "unsynced": "通常歌詞",
    "lockSelected": "選択したモードに固定",
    "lockSelectedDesc": "このモードが使える曲では、常にこのモードで表示します。",
    "locked": "固定中",
    "unlocked": "固定解除",
    "unavailableNoKaraoke": "この曲にはカラオケ同期がありません",
    "unavailableKaraokeOff": "カラオケモードの使用がオフになっています",
    "unavailableNoSynced": "この曲には同期歌詞がありません"
  },
  "communityVideo": {
    "loginRequired": "コミュニティ動画を登録するにはDiscordへのログインが必要です。",
    "title": "コミュニティ動画推薦",
    "loading": "動画リストを読み込み中...",
    "loadError": "動画リストを読み込めませんでした",
    "randomSelectionLabel": "コミュニティ動画をランダム選択",
    "randomSelectionDesc": "この曲を再生するたびに、条件を満たすコミュニティ動画から1つをランダムに選びます。低評価が高評価を上回る動画は除外されます。",
    "randomSelectionWarning": "ランダム選択では多様性が増す一方、最適な動画が選ばれない可能性も高くなります。",
    "hideDislikedLabel": "低評価した動画を非表示",
    "hideDislikedDesc": "これらの動画を一覧とランダム選択から除外します。非表示: {count} 件。",
    "allDislikedHidden": "利用可能な動画はすべて低評価したため非表示になっています。",
    "noVideos": "登録されたコミュニティ動画がありません",
    "localTrackDesc": "これはローカルトラックです。YouTube URL はこのデバイスにのみ保存され、サーバーには送信されません。",
    "localOnlyApplied": "ローカル動画を適用しました。",
    "autoDetected": "自動登録",
    "startTime": "開始",
    "submittedBy": "登録者",
    "addVideo": "動画を追加",
    "addVideoNoEmoji": "動画を追加",
    "youtubeUrl": "YouTube URL",
    "startTimeSeconds": "開始時間 (秒)",
    "submit": "登録する",
    "submitting": "登録中...",
    "submitted": "動画が正常に登録されました！",
    "updated": "動画情報が更新されました！",
    "updatedAndApplied": "動画のタイミングを更新して適用しました！",
    "submitError": "動画の登録に失敗しました",
    "isrcMissing": "この曲のISRCを確認できないため、コミュニティ動画を登録できません。",
    "invalidUrl": "無効なYouTube URLです",
    "videoNotFound": "存在しないYouTube動画です",
    "videoPrivate": "非公開または削除された動画です",
    "validationError": "動画を確認できません。再試行してください",
    "selectVideo": "動画を選択",
    "preview": "プレビュー",
    "apply": "適用",
    "applyShort": "適用",
    "applied": "動画が適用されました",
    "videoTitle": "動画タイトル",
    "openOnYouTube": "YouTube で開く",
    "edit": "編集",
    "updateAction": "更新",
    "updateAndApplyAction": "更新して適用",
    "loadingTitle": "タイトルを取得中...",
    "startTimeLabel": "最初の歌詞の開始時間 (秒)",
    "startTimeHint": "YouTube動画で最初の歌詞が始まる時間を入力してください",
    "skipSegmentsLabel": "スキップする区間",
    "skipSegmentsHint": "同期再生中にスキップする会話、ストーリーなどの非音楽区間をすべて追加してください。時間の単位は秒です。",
    "skipSegmentStart": "開始",
    "skipSegmentEnd": "終了",
    "addSkipSegment": "追加",
    "removeSkipSegment": "スキップ区間を削除",
    "skipSegmentCount": "{count}/{max}区間",
    "skipSegmentInvalid": "有効な開始時間と終了時間を入力してください。終了時間は開始時間より0.1秒以上後にする必要があります。",
    "skipSegmentLimit": "スキップ区間は最大{count}個まで追加できます。",
    "delete": "削除",
    "deleteConfirm": "この動画を削除しますか？",
    "deleted": "動画が削除されました",
    "deleteError": "動画の削除に失敗しました",
    "downloading": "動画をダウンロード中..."
  },
  "close": "閉じる",
  "cancel": "キャンセル",
  "shareImage": {
    "title": "歌詞画像を共有",
    "subtitle": "お気に入りの歌詞を画像にして共有しましょう",
    "selectLyrics": "歌詞を選択",
    "selectLyricsHint": "画像に含める歌詞の行をクリックしてください (最大10行)",
    "template": "プリセット",
    "templates": {
      "cover": "カバーブラー",
      "gradient": "グラデーション",
      "minimal": "ミニマル",
      "glass": "グラス",
      "word": "単語学習"
    },
    "advancedSettings": "詳細設定",
    "sections": {
      "background": "背景",
      "cover": "アルバムカバー",
      "lyrics": "歌詞",
      "layout": "レイアウト",
      "other": "その他"
    },
    "copyrightWarning": "⚠️ 著作権に関する注意\n\nこの歌詞画像には著作権のあるコンテンツが含まれる場合があります。\n\n• 個人的な用途でのみ使用してください\n• 商業目的で使用しないでください\n• SNS共有時は原作者を尊重してください\n\n続行しますか？",
    "copyrightTitle": "著作権に関する注意",
    "copyrightDesc": "この歌詞画像には著作権のあるコンテンツが含まれる場合があります。",
    "copyrightPoint1": "個人的な用途でのみ使用してください",
    "copyrightPoint2": "商業目的で使用しないでください",
    "copyrightPoint3": "SNS共有時は原作者を尊重してください",
    "copyrightConfirm": "同意して続行",
    "settings": {
      "backgroundType": "背景スタイル",
      "gradient": "グラデーション",
      "solid": "単色",
      "backgroundBlur": "背景ブラー",
      "backgroundOpacity": "背景の暗さ",
      "showCover": "アルバムカバー",
      "showTrackInfo": "曲情報",
      "coverPosition": "カバー位置",
      "posLeft": "左",
      "posCenter": "中央",
      "coverSize": "カバーサイズ",
      "coverRadius": "カバーの丸み",
      "coverBlur": "カバーブラー",
      "showPronunciation": "発音",
      "showTranslation": "翻訳",
      "lyricsAlign": "歌詞の配置",
      "alignLeft": "左揃え",
      "alignCenter": "中央揃え",
      "fontSize": "フォントサイズ",
      "blockGap": "行間隔",
      "aspectRatio": "画像比率",
      "imageWidth": "画像幅",
      "padding": "余白",
      "showWatermark": "透かしを表示",
      "trackTitleSize": "曲名のサイズ",
      "trackTitleColor": "曲名の色",
      "trackTitleWeight": "曲名の太さ",
      "trackArtistSize": "アーティスト名のサイズ",
      "trackArtistColor": "アーティスト名の色",
      "trackArtistWeight": "アーティスト名の太さ",
      "lyricsDetail": "書き出し形式",
      "lineLevel": "行単位",
      "wordLevel": "単語単位",
      "origColor": "原文の色",
      "origWeight": "原文の太さ",
      "pronSize": "行の発音のサイズ",
      "pronColor": "行の発音の色",
      "pronWeight": "行の発音の太さ",
      "wordReadingSize": "単語の読みのサイズ",
      "transSize": "行の翻訳のサイズ",
      "transColor": "行の翻訳の色",
      "transWeight": "行の翻訳の太さ",
      "wordGlossSize": "単語の意味のサイズ",
      "fontSource": "フォントの選択",
      "fontDefault": "デフォルト",
      "fontSettings": "アプリの設定",
      "fontCustom": "カスタム",
      "customFontFamily": "カスタムフォント",
      "groupOriginal": "原文の歌詞",
      "groupWordReading": "単語の発音",
      "groupWordGloss": "単語の翻訳",
      "groupLinePron": "行の発音",
      "groupLineTrans": "行の翻訳",
      "wordReadingColor": "単語の読みの色",
      "wordReadingWeight": "単語の読みの太さ",
      "wordGlossColor": "単語の意味の色",
      "wordGlossWeight": "単語の意味の太さ",
      "alignRight": "右揃え",
      "exportScale": "書き出し倍率",
      "ratioAuto": "自動"
    },
    "preview": "プレビュー",
    "actions": {
      "copy": "クリップボードにコピー",
      "download": "ダウンロード",
      "share": "共有"
    },
    "copied": "✓ クリップボードにコピー済み",
    "downloaded": "✓ ダウンロード済み",
    "shared": "✓ 共有済み",
    "maxLinesReached": "最大10行まで選択できます",
    "noSelection": "歌詞を選択してください"
  },
  "setupWizard": {
    "welcome": {
      "title": "ivLyricsへようこそ！",
      "subtitle": "Spotifyで美しい歌詞をお楽しみください",
      "features": {
        "lyrics": "リアルタイム同期歌詞",
        "translation": "AI翻訳サポート",
        "customization": "多彩なカスタマイズ"
      },
      "start": "始める"
    },
    "language": {
      "title": "言語選択",
      "subtitle": "使用する言語を選択してください"
    },
    "apiKey": {
      "title": "Gemini APIキー設定",
      "subtitle": "AI翻訳機能を使用するにはAPIキーが必要です",
      "guide": {
        "title": "APIキー取得方法",
        "step1": "Google AI Studioにアクセス",
        "step2": "Get API Keyをクリック",
        "step3": "新しいAPIキーを作成",
        "step4": "生成されたキーをコピー"
      },
      "getKey": "APIキーを取得",
      "skip": "後で設定する",
      "placeholder": "APIキーを入力してください...",
      "multipleKeysHint": "設定で複数のAPIキーを登録できます"
    },
    "theme": {
      "title": "基本設定",
      "subtitle": "歌詞の表示方式を選択してください",
      "alignment": "配置",
      "background": "背景効果",
      "backgrounds": {
        "colorful": "カラフル",
        "gradient": "アルバムカバー",
        "blurGradient": "ブラーグラデーション",
        "solid": "単色",
        "video": "動画"
      }
    },
    "translationTip": {
      "title": "翻訳設定の案内",
      "subtitle": "翻訳機能は言語ごとに個別に設定されます",
      "pronunciation": "発音",
      "translation": "翻訳",
      "description": "K-POP曲で翻訳を有効にしても、J-POPには適用されません。下部の変換ボタンを押して、各言語ごとに「発音」と「翻訳」オプションを別途設定してください。"
    },
    "overlayTip": {
      "title": "デスクトップオーバーレイ",
      "subtitle": "歌詞をデスクトップのどこでも確認",
      "description": "オーバーレイアプリをインストールすると、他のアプリを使用しながら歌詞を見ることができます。設定からいつでも有効にできます。",
      "requiresApp": "この機能を使用するには別途オーバーレイアプリのインストールが必要です。",
      "enabled": "オーバーレイを有効化",
      "downloadApp": "オーバーレイアプリをダウンロード"
    },
    "nowPlayingTip": {
      "title": "NowPlaying パネル歌詞",
      "subtitle": "右側パネルで現在の歌詞を確認",
      "description": "Spotifyの「再生中」パネルに現在の歌詞を表示します。フルスクリーンモードなしでも歌詞を確認できます。",
      "enabled": "パネル歌詞を表示",
      "linesCount": "表示する行数"
    },
    "pseudoKaraokeTip": {
      "title": "バーチャルカラオケ",
      "subtitle": "ほぼすべての曲でカラオケ風ハイライトを有効化",
      "description": "行単位の同期歌詞に対して Spotify の audio analysis を使い、カラオケタイミングを合成します。これによりほぼすべての曲でカラオケモードが動作しますが、タイミングは近似値のため正確ではない場合があります。",
      "enabled": "バーチャルカラオケを有効化"
    },
    "complete": {
      "title": "準備完了！",
      "subtitle": "これでivLyricsを使用する準備が整いました",
      "startNow": "すぐに始める",
      "openSettings": "設定をもっと見る"
    },
    "navigation": {
      "next": "次へ",
      "back": "戻る",
      "skip": "スキップ"
    },
    "videoTest": {  
      "title": "動画背景テスト",
      "subtitle": "以下のYouTube動画が正常に再生されるか確認してください",
      "question": "動画を再生するにはログインが必要だと表示されますか？",
      "yes": "はい",
      "no": "いいえ",
      "helperRequired": "その場合、ヘルパープログラムをインストールする必要があります。",
      "helperDesc": "ヘルパープログラムはYouTubeログインなしで動画を再生できるようにします。",
      "installHelper": "ヘルパープログラムをインストール",
      "skip": "スキップ"
    },
    "videoHelperTest": {  
      "title": "ヘルパープログラムテスト",
      "subtitle": "ヘルパープログラムが正しく動作するか確認します",
      "enableHelper": "ヘルパープログラム有効化",
      "testVideo": "テスト動画再生",
      "testing": "テスト中...",
      "success": "ヘルパープログラムが正常に動作しています！",
      "failed": "ヘルパープログラムに接続できません。プログラムが実行中か確認してください。",
      "downloading": "動画ダウンロード中: {percent}%",
      "skip": "スキップ"
    },
    "quick": {
      "title": "歌詞を自分好みに",
      "subtitle": "言語と表示を選べば準備完了です。あとからいつでも変更できます。",
      "language": "言語",
      "appearance": "表示",
      "playback": "再生",
      "languageHint": "初めて聴く言語の曲を再生するときに、発音と翻訳を選べます。"
    }
  },
  "vinyl": {
    "cd": {
      "mode": "CDモード",
      "subtitle": "丸いアルバムカバー、透明な中央リング、ビジュアライザーを調整します。",
      "visualizerTitle": "ビジュアライザー",
      "visualizerDesc": "CDの周りに表示するビジュアライザーの形と色を選びます。",
      "discSizeLabel": "ディスクのサイズ",
      "discSizeDesc": "CDと周りのビジュアライザーのサイズを調整します。",
      "rotationLabel": "CDを回転",
      "rotationDesc": "再生中にディスクをゆっくり回転させます。動きを抑える設定も適用されます。",
      "rotationSpeedLabel": "回転速度",
      "rotationSpeedDesc": "音楽の再生速度を変えずにディスクの回転速度を調整します。",
      "enabledLabel": "ビジュアライザーを表示",
      "enabledDesc": "リアルタイムの音声やマイク録音ではなく、Spotifyの楽曲分析に合わせて動きます。分析を利用できない場合は静止します。",
      "styleLabel": "形",
      "styleDesc": "バー、LEDブロック、スパイク、線、ウェーブ、点、グロー、ビートに合わせたパルスやパーティクルから選びます。",
      "styles": {
        "line": "線",
        "bars": "バー",
        "dots": "点",
        "wave": "ウェーブ",
        "blocks": "ブロック",
        "spikes": "スパイク",
        "aura": "グロー",
        "pulse": "パルス",
        "particles": "パーティクル"
      },
      "mirrorLabel": "左右対称",
      "mirrorDesc": "スペクトルを上から下へ広げ、左右を対称にします。パルスには適用されません。",
      "colorModeLabel": "配色",
      "colorModeDesc": "アルバムの色、白、好きな色、レインボーから選びます。",
      "albumGradientLabel": "アルバムカラーのグラデーション",
      "albumGradientDesc": "アルバムカバーから抽出した色をビジュアライザーの周囲で滑らかに混ぜ合わせます。オフにするとアルバムの代表色1色で表示します。",
      "colorModes": {
        "album": "アルバムの色",
        "white": "白",
        "custom": "カスタム",
        "rainbow": "レインボー"
      },
      "colorLabel": "カスタムカラー",
      "colorDesc": "配色でカスタムを選んだ場合のみ使用します。",
      "sensitivityLabel": "感度",
      "sensitivityDesc": "ビジュアライザーの反応の強さを調整します。音楽の音量は変わりません。",
      "densityLabel": "密度",
      "densityDesc": "CDの周りに並べるバーや点、パーティクルなどの数を調整します。パルスには適用されません。",
      "thicknessLabel": "太さ",
      "thicknessDesc": "線、バー、点、パーティクルなどの太さを調整します。",
      "loading": "音声分析を読み込み中…",
      "unavailable": "音声分析を利用できません"
    },
    "mode": "LP モード",
    "openHint": "ジャケットをクリックして開く",
    "closeHint": "ジャケットをクリックして戻る",
    "recordHint": "レコードをクリックして再生または一時停止",
    "tonearmHint": "トーンアームをドラッグして再生位置を変更",
    "tmiHint": "ジャケットを右クリックまたは長押しして TMI を開く",
    "click": "クリック",
    "tmiGesture": "右クリック · 長押し",
    "presentation": {
      "switcherLabel": "全画面表示",
      "settingsTitle": "フォーカス歌詞のレイアウト",
      "settingsDescription": "アルバムからフォーカス歌詞を開いたときに使用する表示を選択します。",
      "standardLabel": "標準",
      "vinylLabel": "フルレコード",
      "vinylDescription": "レコードプレーヤー全体と画面下部の大きなアクティブ歌詞を表示します。",
      "compactLabel": "CDモード",
      "compactDescription": "アルバムカバーを中央に穴のある丸いCDとして表示し、周りにビジュアライザーを配置します。",
      "videoLabel": "ビデオステージ",
      "videoDescription": "同期されたYouTube動画と画面下部の大きなアクティブ歌詞を表示します。",
      "motionLabel": "モーション",
      "motionDescription": "AIが演出するキネティックタイポグラフィ。複数の行が同じ画面に配置され、歌われた瞬間に単語が現れ、カメラが映像とともに飛び回り回転します。単語・文字単位の同期がある曲で再生されます。",
      "motionUnavailable": "モーション歌詞は単語・文字単位の同期がある曲で再生されます。この曲はビデオステージの歌詞で表示します。",
      "motionReducedMotion": "動きを減らす設定がオンのため、モーション歌詞の代わりにビデオステージの歌詞を表示します。",
      "motionDirecting": "AIがモーション演出を作成中…",
      "motionDirectFailed": "AI演出を作成できなかったため、標準の演出で表示します。",
      "motionDirectionAi": "AI演出",
      "motionDirectionBuiltIn": "標準演出",
      "motionRedirect": "演出し直す"
    },
    "settings": {
      "subtitle": "LP モードのサイズ、アニメーション、下部歌詞のフォントを調整します。",
      "albumClickOpensModeLabel": "ジャケットのクリックでモードを開く",
      "albumClickOpensModeDesc": "アルバムジャケットをクリックすると、選択したLP・CD・ビデオモードが開きます。オフにしても、メニューからモードを選択できます。",
      "albumSizeLabel": "アルバムジャケットのサイズ",
      "albumSizeDesc": "LP モードのアルバムジャケットのサイズを調整します。",
      "recordSizeLabel": "レコードのサイズ",
      "recordSizeDesc": "LP モードのレコードのサイズを調整します。",
      "backgroundBlurLabel": "フル LP の背景ぼかし",
      "backgroundBlurDesc": "フル LP モードでのみ背景に追加のぼかしを適用します。",
      "animationsLabel": "LP アニメーション",
      "animationsDesc": "再生・一時停止、回転、登場、曲変更のアニメーションを使用します。",
      "centerRotationLabel": "LP中央を回転",
      "trackChangeAnimationLabel": "曲変更アニメーション",
      "trackChangeAnimationDesc": "曲が変わるときにジャケットとレコードを入れ替えるアニメーションを使います。オフにしても、LPアニメーションがオンならレコードは回転し続けます。",
      "rotationSpeedLabel": "レコードの回転速度",
      "rotationSpeedDesc": "25–200%で調整できます。100%では6秒で1回転します。音楽の再生速度には影響しません。",
      "centerRotationDesc": "再生中に中央ラベルをレコードと一緒に回転させます。",
      "lyricsLabel": "LP歌詞を表示",
      "lyricsDesc": "LPモードでレコードの下に現在の歌詞を表示します。",
      "motionBackgroundLabel": "モーションの背景",
      "motionBackgroundDesc": "モーション歌詞の後ろに映す背景を選びます。曲の映像か、ほかの画面で使うトラック背景(アルバムアートや色)です。映像がない曲や YouTube を再生できない場合はトラック背景を使ってください。",
      "motionBackgroundVideo": "映像",
      "motionBackgroundTrack": "トラック背景",
      "motionIntensityLabel": "モーションの強さ",
      "motionIntensityDesc": "モーション歌詞でカメラが揺れたり動いたりする強さを選びます。「控えめ」では単語が叩きつけるように現れる演出も抑えます。",
      "motionIntensityCalm": "控えめ",
      "motionIntensityNormal": "標準",
      "motionIntensityWild": "ダイナミック",
      "motionRotationLabel": "画面の回転",
      "motionRotationDesc": "モーション歌詞が画面と映像を回転させる量を選びます。「穏やか」は90度回転・反転・一回転をなくし、「オフ」は常に水平を保ちます。",
      "motionRotationFull": "フル",
      "motionRotationGentle": "穏やか",
      "motionRotationOff": "オフ",
      "motionSafeLabel": "光過敏性セーフモード",
      "motionSafeDesc": "モーション歌詞からフラッシュ、グリッチ、点滅する演出を取り除きます。",
      "tonearmTitle": "トーンアーム",
      "tonearmSubtitle": "トーンアームの形状、仕上げ、サイズを調整します。",
      "tonearmStyleLabel": "トーンアームの形状",
      "tonearmStyleDesc": "LP モードで使用するトーンアームのデザインを選びます。",
      "tonearmStyleS": "S 字型（クラシック）",
      "tonearmStyleStraight": "ストレート",
      "tonearmStyleJ": "J 字型",
      "tonearmStyleLinear": "リニアトラッキング",
      "tonearmFinishLabel": "トーンアームの仕上げ",
      "tonearmFinishDesc": "トーンアームの色と仕上げを選びます。",
      "tonearmFinishWhite": "ホワイト",
      "tonearmFinishSilver": "シルバー",
      "tonearmFinishBlack": "ブラック",
      "tonearmSizeLabel": "トーンアームのサイズ",
      "tonearmSizeDesc": "LP モードのトーンアームのサイズを調整します。",
      "typographySubtitle": "LP の下に表示する原文・発音・翻訳のフォントを個別に調整します。",
      "videoStageTypographyTitle": "ビデオステージの歌詞",
      "videoStageTypographySubtitle": "ビデオステージに表示する歌詞のフォントと文字背景を個別に設定します。",
      "videoStageBackgroundColorLabel": "歌詞背景の色",
      "videoStageBackgroundColorDesc": "ビデオステージの歌詞文字の後ろに表示する色を選択します。",
      "videoStageBackgroundOpacityLabel": "歌詞背景の不透明度",
      "videoStageBackgroundOpacityDesc": "ビデオステージの歌詞背景の不透明度を調整します。"
    }
  },
  "tmi": {
    "getApiKeyDesc": "Gemini APIキーを取得",
    "getApiKeyInfo": "TMIを読み込む際に使用されます。Google AI Studioで無料で取得できます。",
    "viewInfo": "クリックしてこの曲に関する様々な情報を確認",
    "requireKey": "設定でAIプロバイダーの設定が必要です",
    "settingTitle": "Gemini APIキー",
    "settingDesc": "曲のTMI/情報を読み込むために必要です。",
    "title": "TMI",
    "didYouKnow": "ご存知でしたか？",
    "close": "閉じる",
    "cancel": "キャンセル",
    "loading": "興味深い事実を探しています...",
    "noData": "この曲に関するTMIはまだありません。",
    "clickForTMI": "TMIを見に行く",
    "clickToClose": "✕ またはアルバムアートをクリックして閉じる",
    "regenerate": "TMIを再生成します。",
    "errorFetch": "TMIを読み込み中にエラーが発生しました。",
    "errorQuota": "API割り当てを超過しました。",
    "errorQuotaHint": "しばらくしてから再試行するか、設定で別のAPIキーを入力してください。",
    "disclaimer": "該当コンテンツはインターネット上の情報をAIで加工して表示しており、正確でない情報が含まれる場合があります。",
    "verified": "検証済み",
    "unverified": "未検証",
    "verifiedCount": "検証済み",
    "sources": "出典",
    "verifiedSources": "検証済みの出典",
    "relatedSources": "関連する出典",
    "otherSources": "その他の出典",
    "confidenceVeryHigh": "非常に高い信頼度",
    "confidenceHigh": "高い信頼度",
    "confidenceMedium": "中程度の信頼度",
    "confidenceLow": "低い信頼度",
    "confidenceNone": "出典なし"
  },
  "research": {
    "title": "リサーチ",
    "eyebrow": "音楽エディトリアル・リサーチ",
    "thesis": "中心論旨",
    "contents": "内容",
    "editorialNote": "編集者コメント",
    "fact": "事実",
    "requireProvider": "設定でリサーチをサポートする AI プロバイダーを有効にする",
    "regenerate": "再リサーチ",
    "close": "閉じる",
    "cancel": "キャンセル",
    "loadingTitle": "行間を読む",
    "loading": "歌詞、サウンド、アーティスト、文化的背景の研究",
    "generating": "生成中…",
    "aiGeneratedNotice": "この情報はAIが生成するため、誤った内容が含まれる場合があります。",
    "webSearchFallbackTitle": "ウェブ検索に失敗しました",
    "webSearchFallbackWarning": "ウェブ検索を利用できなかったため、検索なしでリサーチを続行しています。結果に不正確な情報が増える可能性があります。",
    "fontControls": "文字サイズ",
    "fontDecrease": "文字を小さくする",
    "fontIncrease": "文字を大きくする",
    "errorTitle": "研究を完了できませんでした",
    "errorFetch": "研究文書の作成中にエラーが発生しました",
    "errorQuota": "API クォータを超過しました",
    "errorQuotaHint": "後でもう一度試すか、設定で別の AI プロバイダーを選択してください",
    "sourcesEmpty": "ソースリンクが返されませんでした",
    "disclaimer": "AI によって生成された調査には不正確な情報が含まれる可能性があります。事実に基づく主張に頼る前に、リンクされた情報源を確認してください",
    "styleTitle": "リサーチの文字設定",
    "styleSubtitle": "全画面の研究文書で使用されるテキストのサイズとアウトラインを調整します。",
    "fontSizeDesc": "リサーチの文字サイズ",
    "fontSizeInfo": "研究文書全体のテキストサイズを調整する",
    "gestureHint": "アルバムアートワークを右クリックするか長押ししてリサーチを開きます",
    "gesture": "右クリック・長押し",
    "tokenConsentTitle": "リサーチを使用する前に",
    "tokenConsentBody": "リサーチを初めて生成する際、楽曲の分析と関連情報の収集に大量のトークンを使用する場合があります。",
    "tokenConsentNote": "トークン使用量と料金の発生有無は、選択したAIプロバイダーとモデルによって異なります。",
    "tokenConsentAgree": "同意してリサーチを開始",
    "providerDescription": "翻訳、発音、調査、学習モードの AI プロバイダーを選択",
    "sections": {
      "overview": "概要",
      "information": "基本情報",
      "listeningGuide": "聴きどころ",
      "trivia": "豆知識",
      "title": "タイトル分析",
      "lyrics": "歌詞分析",
      "chorus": "サビ分析",
      "ending": "終句分析",
      "music": "音楽分析",
      "artist": "アーティストのコンテキスト",
      "comparison": "比較分析",
      "culture": "文化的背景",
      "visual": "ビジュアルワールド",
      "critique": "最終評論",
      "sources": "出典",
      "quality": "研究ノート"
    },
    "status": {
      "verified": "確認済み",
      "interpretation": "解釈",
      "uncertain": "不確実",
      "disputed": "論争中"
    },
    "quality": {
      "verified": "確認された事実",
      "interpretations": "解釈",
      "uncertain": "不明な項目",
      "conflicts": "矛盾する情報",
      "missing": "不足している情報",
      "empty": "追加の研究ノートはありません"
    },
    "labels": {
      "original": "原文",
      "timeline": "タイムライン",
      "sourceFootnote": "出典",
      "reading": "読み方・発音",
      "meaning": "意味",
      "lyricConnection": "歌詞とのつながり",
      "endingConnection": "終句とのつながり",
      "speaker": "語り手",
      "listener": "歌詞で呼びかけられる相手",
      "relationship": "関係性",
      "emotionalArc": "感情の推移",
      "literal": "文字通りの意味",
      "symbolic": "象徴的な意味",
      "contextual": "文脈上の意味",
      "nuance": "ニュアンス",
      "role": "曲の中での役割",
      "repeatedPhrases": "繰り返されるフレーズ",
      "change": "曲の中での変化",
      "finalLyric": "最後の歌詞",
      "titleConnection": "タイトルとのつながり",
      "openingConnection": "冒頭の歌詞とのつながり",
      "reinterpretation": "再解釈",
      "genre": "ジャンル",
      "tempo": "テンポ",
      "rhythm": "リズム",
      "instrumentation": "楽器編成と音色",
      "vocal": "ボーカル",
      "harmony": "ハーモニー",
      "arrangement": "編曲",
      "structure": "構造",
      "lyricMusic": "歌詞と音楽",
      "history": "歴史的背景",
      "genreContext": "ジャンルのコンテキスト",
      "popCulture": "大衆文化",
      "aesthetic": "視覚的な美学",
      "mv": "ミュージックビデオ",
      "artwork": "アートワーク",
      "visualInterpretation": "視覚的解釈",
      "core": "中心的解釈",
      "literary": "文学的解釈",
      "musical": "音楽的解釈",
      "career": "キャリア上の位置づけ",
      "background": "背景",
      "ageAtRelease": "楽曲発表時の年齢",
      "careerStage": "キャリア段階",
      "significance": "作品上の意義",
      "similarities": "類似点",
      "differences": "違い",
      "whyItMatters": "比較が重要な理由",
      "listenHere": "ここから聴く",
      "listenFor": "注目ポイント",
      "surprise": "この曲の意外な一面",
      "creationStory": "楽曲ができるまで",
      "creatorVoices": "アーティストの言葉",
      "creativeConnections": "クリエイティブなつながり",
      "afterlife": "リリース後の広がり",
      "mythCheck": "噂と事実",
      "sample": "サンプル",
      "cover": "カバー",
      "notableWork": "主な作品"
    }
  },
  "learningMode": {
    "button": "学習",
    "eyebrow": "AI学習",
    "title": "AI学習モード",
    "close": "閉じる",
    "darkMode": "ダークモード",
    "lightMode": "ライトモード",
    "tabExplain": "レッスン",
    "tabQuiz": "クイズ",
    "tabWords": "単語帳",
    "tabHistory": "学習履歴",
    "studyHistoryTitle": "生成済みの曲",
    "studyHistoryCount": "{count}曲",
    "studyHistoryEmpty": "まだ生成した学習曲はありません。",
    "studyHistoryCurrent": "現在の学習",
    "historyMissingTrack": "この曲へ移動できません。",
    "historyPlayFailed": "曲へ移動できませんでした。",
    "unknownSong": "タイトルなし",
    "difficulty": "難易度",
    "difficultyHint": "生成前に説明の深さを選んでください。",
    "difficultyEasy": "やさしい",
    "difficultyNormal": "普通",
    "difficultyHard": "難しい",
    "difficultyNative": "ネイティブ級",
    "quizRegenerate": "新しい問題を作成",
    "quizRegenerated": "新しいクイズを作成しました。",
    "quizRegenerateFailed": "クイズを作り直せませんでした。",
    "loadingQuizOnly": "クイズだけ作り直しています... ({current}/{total})",
    "quizType": "表現練習",
    "quizTypeMeaning": "意味",
    "quizTypeBlank": "穴埋め",
    "quizTypeUsage": "場面で使う",
    "quizTypeRewrite": "言い換え",
    "quizTypeGrammar": "文法",
    "quizStep": "問題 {current}/{total}",
    "quizCorrect": "正解",
    "quizWrong": "解説",
    "skipQuiz": "スキップ",
    "nextQuiz": "次の問題",
    "quizDone": "完了",
    "quizResult": "結果",
    "quizResultPerfect": "完璧です。間違えた問題はありません。",
    "quizResultGood": "よくできました。間違えた問題だけもう一度確認しましょう。",
    "quizResultNeedsReview": "まず復習ノートを見てから、もう一度挑戦しましょう。",
    "quizAccuracy": "正答率",
    "quizCorrectCount": "正解",
    "quizWrongCount": "不正解",
    "quizReviewTitle": "復習ノート",
    "quizReviewHint": "歌詞、自分の答え、正解をもう一度確認しましょう。",
    "quizYourAnswer": "自分の答え",
    "quizCorrectAnswer": "正解",
    "quizReviewQuestion": "問題を見る",
    "quizNoWrong": "間違えた問題はありません。",
    "quizGoWordbook": "単語帳を見る",
    "quizRetryWrong": "間違いだけ解く",
    "quizRetry": "もう一度解く",
    "wordbookTitle": "保存した表現",
    "wordCount": "{count}",
    "wordSearch": "表現、意味、歌詞を検索",
    "wordStatAll": "すべて {count}",
    "wordStatCurrent": "この曲 {count}",
    "wordStatReading": "読み {count}",
    "wordStatSource": "歌詞 {count}",
    "wordStatSynced": "同期 {count}",
    "wordScopeAll": "すべて",
    "wordScopeCurrent": "この曲",
    "wordScopeSynced": "同期あり",
    "noWordResults": "一致する保存済み単語はありません。",
    "speak": "発音を再生",
    "speakLyric": "歌詞を再生",
    "playLyric": "歌詞を再生",
    "lyricPlaybackUnavailable": "再生できる同期歌詞の時間がありません。",
    "lyricPlaybackFailed": "歌詞の位置から再生できませんでした。",
    "wrongReview": "もう一度復習",
    "noLyrics": "学習できる歌詞がありません。",
    "empty": "この曲の学習データはまだありません。",
    "generate": "生成",
    "regenerate": "再生成",
    "loading": "歌詞を分析中...",
    "loadingProgress": "歌詞を小さな単位で分析中... ({current}/{total})",
    "loadingSummary": "曲の概要を作成中...",
    "loadingLines": "歌詞カードを作成中... ({current}/{total})",
    "loadingExpressions": "重要表現を検索中... ({current}/{total})",
    "loadingQuiz": "クイズ問題を作成中... ({current}/{total})",
    "loadFailed": "学習データを読み込めませんでした。",
    "generateFailed": "学習モードの生成に失敗しました。",
    "generated": "学習モードを生成しました。",
    "noProvider": "設定で学習に対応したAIプロバイダーを有効にしてください。",
    "summary": "曲の要約",
    "currentLine": "現在の歌詞",
    "sourceLine": "歌詞",
    "reading": "読み",
    "pronunciation": "発音",
    "lessonProgress": "進捗",
    "readyState": "学習準備完了",
    "grammarPatterns": "文法ポイント",
    "grammarPatternsHint": "歌詞から再利用しやすいパターンだけを表示します。",
    "keyExpressions": "表現の広げ方",
    "expressionExpansionHint": "歌詞の単語を別の場面でも使えるようにする拡張ノートです。",
    "alternatives": "言い換え",
    "forms": "活用形",
    "relatedWords": "関連語",
    "saveWord": "保存",
    "savedWord": "保存済み",
    "removedWord": "削除済み",
    "wordSaved": "単語帳に保存しました。",
    "wordSaveFailed": "単語を保存できませんでした。",
    "removeWord": "削除",
    "noWords": "保存した単語はありません。",
    "noQuiz": "生成されたクイズはありません。",
    "score": "{score}/{total} 正解",
    "omitted": "{count}個の歌詞セグメントは分析範囲外です。",
    "linePending": "この歌詞カードはまだ作成中です。",
    "lineOutOfRange": "現在の歌詞は分析範囲外です。"
  },
  "notice": {
    "confirm": "確認",
    "next": "次へ",
    "dismissAll": "すべて閉じる"
  },
  "syncCreator": {
    "health": {
      "title": "同期チェック",
      "clean": "問題は見つかりませんでした。",
      "jump": "{line}行目へ移動",
      "more": "ほか{count}件",
      "notSynced": "未同期",
      "notSyncedRange": "{from}–{to}行目が未同期",
      "outOfOrder": "{line}行目より{ms}早く始まっています",
      "overlap": "{line}行目と{ms}重なっています",
      "partNotSynced": "ボーカルパートが未同期",
      "short": "40ms未満の音節が{count}個(“{text}” {ms})",
      "long": "“{text}”の後に{sec}の空白",
      "openEnd": "最後の音節が次の行まで{sec}続きます — 終了位置を設定してください"
    },
    "timing": {
      "title": "行のタイミング",
      "gapBefore": "← 間隔",
      "duration": "行",
      "durationOpen": "行 ≥",
      "gapAfter": "間隔 →",
      "noTiming": "まだ同期されていません。",
      "noTimingYet": "まだ同期されていません — 開始予定位置付近の音声:",
      "partNotSynced": "このボーカルパートにはまだタイミングがありません。",
      "partActive": "ボーカルパート{part}(編集中)",
      "partSelect": "ボーカルパート{part}を編集",
      "prevEnd": "{line}行目の終わり",
      "nextStart": "{line}行目の始まり",
      "legendShort": "< 40ms",
      "legendLong": "> 2.5s",
      "legendOpen": "終了位置なし",
      "legendNeighbours": "前後の行",
      "legendSelect": "Ctrl/Cmd/Shift + クリック: 複数選択してまとめて移動",
      "openEndShort": "終了位置なし",
      "dragStart": "ドラッグしてこの音節の開始を移動 (Shift = 微調整)",
      "dragEnd": "ドラッグして最後の音節の終了位置を設定",
      "audioLoading": "音声解析を読み込み中…",
      "audioUnavailable": "この曲の音声解析はありません",
      "audioLaneHint": "Spotify音声解析によるミックス全体の音量です。目盛り = 音の立ち上がり、点 = ビート。",
      "rulerHint": "クリックまたはドラッグで再生位置を移動。スクロールで表示範囲を移動。Ctrl/Cmd + スクロールでズーム。"
    },
    "loop": {
      "hint": "現在の行をループします(1秒の助走付き)。バーのハンドルをドラッグして調整できます。記録中は一時停止します。",
      "toggle": "行をループ",
      "pausedRecording": "記録中は一時停止",
      "reset": "行に合わせて戻す",
      "startHandle": "ループ開始",
      "endHandle": "ループ終了",
      "moveHint": "ドラッグで表示範囲を移動、端をドラッグでサイズ変更"
    },
    "exportForLocalTrack": "ローカル曲用に書き出す",
    "localTrackExportErrors": {
      "invalidFile": "有効なivLyricsカラオケ同期JSONファイルを選択してください。",
      "missingDuration": "曲の長さを確認できません。曲を再生してから、もう一度お試しください。",
      "incomplete": "一部の歌詞やボーカルのタイミングが記録されていません。",
      "timingOutsideTrack": "曲の長さを超えるタイミングが含まれています。"
    },
    "loginRequired": "カラオケ同期を作成するにはDiscordへのログインが必要です。",
    "title": "カラオケ同期作成",
    "syncGranularityLabel": "同期単位",
    "syncGranularityLine": "行",
    "syncGranularityWord": "単語",
    "syncGranularityCharacter": "文字",
    "syncGranularityHint": "タイミングを記録する単位を選択します",
    "lineSyncHint": "行が始まる瞬間に歌詞を押してください。",
    "wordSyncHint": "各単語に合わせて押すかドラッグしてください。",
    "buttonTooltip": "カラオケ同期作成",
    "clickHereHint": "ここをクリックして歌詞の同期を合わせてください！",
    "loading": "読み込み中...",
    "loadLyrics": "歌詞を読み込む",
    "reload": "再読み込み",
    "loadingLyrics": "歌詞を読み込み中...",
    "selectProvider": "左サイドバーから歌詞プロバイダーを選択してください",
    "noLyrics": "歌詞が見つかりません",
    "loadError": "歌詞読み込み中にエラーが発生しました",
    "currentLine": "現在の歌詞",
    "nextLine": "次の歌詞",
    "progress": "進行",
    "linesCompleted": "完了行数",
    "chars": "文字",
    "reset": "初期化",
    "resetConfirm": "作業中の同期データはすべて削除されます。\n最初からやり直しますか？",
    "firstLine": "最初の行へ",
    "prevLine": "前の行",
    "nextLineBtn": "次の行",
    "recordMode": "記録モード",
    "stopRecord": "記録停止",
    "previewMode": "プレビューモード",
    "stopPreview": "プレビュー停止",
    "idleMode": "待機中",
    "submit": "提出",
    "submitting": "提出中...",
    "noSyncData": "登録された同期データがありません",
    "trackIdRequired": "Spotify trackId がないローカルトラックでは、カラオケ同期を送信できません。",
    "incompleteConfirm": "一部の行がまだ同期されていません。それでも提出しますか？",
    "submitSuccess": "同期データが提出されました！管理者の承認後に適用されます。",
    "submitError": "同期データの提出に失敗しました",
    "submitNetworkError": "ivLyrics サーバーに接続できませんでした。編集内容はエディターに残っています。接続を確認して再送信してください。",
    "isrcMissing": "この曲のISRCを確認できないため、同期データを送信できません。",
    "workConflict": "別の作業状態と競合しました。現在の下書きは保持されます。他のエディターを閉じて、この曲を開き直してください。",
    "accountChanged": "ログイン中のアカウントが変わりました。同期エディターを開き直して、もう一度お試しください。",
    "workSaveFailed": "同期作業を保存できませんでした。もう一度送信してください。",
    "revertMismatch": "公開済みの同期が現在の歌詞と一致しません。",
    "editorUnavailable": "同期エディターを利用できません。Spotifyを再起動して、もう一度お試しください。",
    "invalidFile": "このファイルには有効な同期データが含まれていません。",
    "invalidSyncData": "無効な同期データ",
    "codecUnavailable": "同期データのコンポーネントを利用できません。ivLyricsを更新してください。",
    "characterPronunciationMismatch": "生成された発音が現在の歌詞と一致しません。もう一度お試しください。",
    "submitTimeoutError": "サーバーの応答がタイムアウトしました。編集内容はエディターに残っています。しばらくしてから再送信してください。",
    "submitServerError": "ivLyrics サーバーで HTTP {status} エラーが発生しました。編集内容はエディターに残っています。しばらくしてから再送信してください。",
    "dragHint": "ドラッグして文字ごとのタイミングを記録してください。左にドラッグするとキャンセルされます。",
    "globalOffset": "全体オフセット",
    "lineOffset": "行オフセット",
    "lastCharEnd": {
      "title": "最後の文字の終わり",
      "auto": "自動",
      "markNow": "今ここで終了",
      "clear": "クリア",
      "invalid": "終了時間は最後の文字より後、60秒以内にしてください。",
      "hint": "最後の文字を伸ばして歌う区間を指定します。曲を再生しながら、音が終わった瞬間に「今ここで終了」を押してください。"
    },
    "lineOffsetUnavailable": "同期後に調整可能",
    "selectionOffsetRequiresTiming": "選択した文字には先にタイミングが必要です - 一部をオフセットする前に行を同期してください。",
    "synced": "登録済み",
    "notSynced": "未登録",
    "deleteLine": "この行を削除",
    "loadedExistingSyncData": "既存の同期データを読み込みました",
    "historyTitle": "作業履歴",
    "historyResize": "作業履歴の高さを調整",
    "historyResizeHint": "上下にドラッグして作業履歴パネルの高さを調整します。",
    "sourceRailResize": "歌詞ソースパネルの幅を調整",
    "inspectorRailResize": "詳細パネルの幅を調整",
    "timingPanelResize": "行タイミングパネルの高さを調整",
    "timingPanelResizeHint": "上下にドラッグして高さを調整します。ダブルクリックで元に戻します。",
    "historyEmpty": "自動保存または手動保存で、作業状態がここに記録されます。",
    "historySourceLoaded": "歌詞ソースを読み込み",
    "historyLineCompleted": "{line}行目を完了",
    "historyPartCompleted": "{line}行目 · {part}を完了",
    "historyCurrentWork": "現在の作業",
    "historyManualCheckpoint": "手動チェックポイント",
    "historyAddCheckpoint": "現在の状態を保存",
    "historyCheckpointSaved": "チェックポイントを保存しました。",
    "historyPrevious": "前の状態",
    "historyNext": "次の状態",
    "historyChecking": "復元データを確認中",
    "historyRestoring": "復元中",
    "historySaving": "保存中",
    "historyAutosaveToggle": "自動保存",
    "historyAutosaveDescription": "現在の作業の変更を3秒以内に自動保存します。",
    "historyAutosavePending": "次の自動保存を待機中",
    "historyAutosaveDisabled": "自動保存オフ",
    "historySaved": "自動保存済み",
    "historyIdle": "保存待ち",
    "historySaveError": "保存に失敗",
    "closeUnsavedConfirm": "現在の作業は保存されていません。\n保存せずにエディターを閉じますか？",
    "exitConfirm": "エディターを閉じますか？",
    "historyNoSource": "歌詞ソースなし",
    "historyRecovered": "この曲の前回の作業を復元しました。",
    "historyRestored": "選択した作業状態を復元しました。",
    "historyRestoreError": "作業状態を復元できませんでした。",
    "historyStopRecording": "記録を停止してから作業履歴を復元してください。",
    "providerMismatch": "既存の同期データは別の歌詞プロバイダーのものです。現在のアカウントのプロバイダーで新しく作成してください。",
    "characterPronunciationGenerate": "AI文字発音",
    "characterPronunciationGenerating": "AI発音を生成中...",
    "characterPronunciationProgressPreparing": "発音生成を準備中...",
    "characterPronunciationProgress": "{current}/{total} 区間 - {percent}% - 残り {remaining}",
    "characterPronunciationProgressRetry": "応答が途中で切れました。この区間をさらに小さく分割しています...",
    "characterPronunciationHide": "発音を隠す",
    "characterPronunciationShow": "発音を表示",
    "characterPronunciationDesc": "AIで文字位置に合わせた発音を生成し、現在の行の下に表示します。",
    "characterPronunciationTarget": "発音の表記方法",
    "characterPronunciationTargetDesc": "生成する発音に使用する文字体系を選択します。",
    "characterPronunciationTargetLatin": "ラテン文字（ローマ字）",
    "characterPronunciationTargetTranslation": "現在の翻訳言語",
    "characterPronunciationRegenerate": "発音を再生成",
    "characterPronunciationRegenerateDesc": "保存済みの結果を無視し、選択した表記方法で発音を再生成します。",
    "characterPronunciationPrimary": "発音を大きく",
    "characterPronunciationPrimaryDesc": "生成した発音を大きく、元の歌詞を小さく表示します。",
    "characterPronunciationJapaneseOnly": "文字ごとの発音は日本語歌詞でのみ生成できます。",
    "characterPronunciationNoProvider": "文字ごとの発音に対応したAIプロバイダーがありません。",
    "characterPronunciationGenerated": "AI文字発音を生成しました。",
    "characterPronunciationEmpty": "生成された文字発音が空です。",
    "characterPronunciationError": "文字発音の生成に失敗しました",
    "characterPronunciationProgressRetryFormat": "AIの整列が正しくないため、より小さい区間で再試行しています...",
    "characterPronunciationProgressError": "AI発音生成に失敗しました。別のプロバイダーを試しています...",
    "characterPronunciationTokenWarningTitle": "AI文字発音のトークン使用量",
    "characterPronunciationTokenWarningBody": "この機能はカラオケの文字単位同期に合わせて各文字の発音を生成するため、通常の発音生成より多くのAIトークンを使用します。",
    "characterPronunciationTokenWarningUsage": "想定使用量: 通常の行単位の発音生成より約3〜6倍多くのトークンを使用する場合があります。実際の使用量は歌詞の長さ、言語、プロバイダーの再試行回数によって変わります。",
    "characterPronunciationTokenWarningConfirm": "同意して生成",
    "characterPronunciationTokenWarningCancel": "キャンセル",
    "parentheticalLayoutTitle": "括弧ボーカルの表示方法を選択",
    "parentheticalLayoutBody": "この行には括弧内のボーカルパートが複数あります。どのように表示して同期するか選択してください。",
    "parentheticalLayoutOriginal": "元の行",
    "parentheticalLayoutSeparateLabel": "それぞれ分ける",
    "parentheticalLayoutSeparateDesc": "括弧ごとに別々のボーカル行として同期します。",
    "parentheticalLayoutGroupedLabel": "同じ行にまとめる",
    "parentheticalLayoutGroupedDesc": "隣り合う括弧ボーカルを1つのボーカル行として同期します。",
    "back": "閉じる",
    "lrclibSearchResults": "LRCLIB検索結果",
    "showLrclibSearchResults": "検索結果を表示",
    "hideLrclibSearchResults": "検索結果を隠す",
    "lrclibNoCandidates": "LRCLIB候補が見つかりません",
    "lrclibSelectCandidate": "候補を選択してください",
    "lrclibApplyCandidate": "この歌詞を読み込む",
    "lrclibLoaded": "読み込み済み",
    "lrclibBadgeExact": "完全一致",
    "lrclibBadgeSynced": "同期",
    "lrclibBadgePlain": "通常",
    "lrclibBadgePrimary": "通常検索",
    "lrclibBadgeEnglish": "英語検索",
    "lrclibMetricArtist": "アーティスト",
    "lrclibMetricTitle": "タイトル",
    "lrclibMetricDiff": "差",
    "lrclibIdLabel": "LRCLIB ID",
    "lrclibIdPlaceholder": "例: 5206921",
    "lrclibIdLoad": "IDで読み込み",
    "lrclibIdLoading": "読み込み中...",
    "lrclibIdInvalid": "有効なLRCLIB IDを入力してください",
    "lrclibSubmitMismatch": "現在の歌詞をLRCLIBで確認できませんでした。編集内容はエディターに残っています。JSONとして書き出すか、後でもう一度送信してください。",
    "lrclibSubmitUseMatch": "LRCLIB #{id}（{title} · {artist} · {album} · {duration}秒）の歌詞が行ごとに完全に一致します。このIDで現在の編集内容を送信しますか？",
    "lrclibIdLoadSuccess": "LRCLIB IDから歌詞を読み込みました",
    "lrclibIdLoadError": "LRCLIB IDから歌詞を読み込めませんでした",
    "lrclibIdCopied": "LRCLIB IDをコピーしました",
    "lrclibSearchQueryLabel": "LRCLIB検索",
    "lrclibSearchQueryPlaceholder": "曲名またはアーティスト",
    "lrclibSearchButton": "検索",
    "lrclibSearchLoading": "検索中...",
    "lrclibSearchQueryRequired": "LRCLIBの検索語を入力してください",
    "lrclibSearchError": "LRCLIBの検索に失敗しました",
    "shortcuts": {
      "charForward": "1文字",
      "charBack": "1文字取消",
      "wordForward": "1単語",
      "wordBack": "1単語取消",
      "drag": "押し続けてドラッグ",
      "rightClick": "右クリック",
      "lockToCharacter": "この文字までロック",
      "finish": "行完了",
      "cancel": "キャンセル",
      "playPause": "再生/一時停止",
      "seekBack": "-3秒",
      "seekForward": "+3秒",
      "syllable": "音節"
    },
    "copyLyrics": "歌詞をコピー",
    "virtualKaraoke": "バーチャルカラオケデータ",
    "lyricsCopied": "歌詞をクリップボードにコピーしました",
    "copyError": "コピー失敗",
    "export": "エクスポート",
    "exportSuccess": "シンクデータをエクスポートしました",
    "import": "インポート",
    "importSuccess": "シンクデータをインポートしました",
    "importError": "インポート失敗",
    "importLyricsMismatch": "このファイルは現在の歌詞ともLRCLIB {id}の歌詞とも一致しません。",
    "importDifferentTrack": "別のトラックのシンクデータです。それでもインポートしますか？",
    "kindVocal": "効果なし",
    "kindEffect": "震え",
    "kindAdlib": "呼吸",
    "kindPulse": "パルス",
    "kindWave": "ウェーブ",
    "kindSparkle": "きらめき",
    "kindEcho": "エコー",
    "kindWhisper": "ささやき",
    "kindBounce": "バウンス",
    "kindSway": "スウェイ",
    "kindGlow": "グロー",
    "kindGlitch": "グリッチ",
    "kindFlicker": "点滅",
    "kindFloat": "浮遊",
    "kindBlur": "ブラー",
    "kindPop": "ポップ",
    "rangeStyleTitle": "部分エフェクト・色",
    "rangeStyleHint": "プレビューまたはアイドル状態で、歌詞行を右ドラッグして文字を選択します。",
    "rangeStyleSelectLabel": "スタイルを適用する文字範囲",
    "rangeStyleSelected": "選択",
    "rangeStyleSelectPrompt": "先に歌詞行を右ドラッグして文字を選択してください。",
    "rangeStyleCount": "範囲",
    "rangeStyleEmpty": "設定済みの範囲なし",
    "rangeEffectApply": "効果を適用",
    "rangeColorLabel": "部分色",
    "rangeColorApply": "色を適用",
    "rangeStyleClear": "スタイルを消去",
    "rangeStyleApplied": "選択した文字に効果を適用しました。",
    "rangeColorApplied": "選択した文字に色を適用しました。",
    "rangeStyleCleared": "選択範囲のスタイルを消去しました。",
    "select": "選択",
    "speakerLabel": "スピーカー",
    "speakerCustomColor": "カスタム話者色",
    "speakerCustomColorDesc": "この色は同期データに保存され、作成者の色を許可したユーザーに表示されます。",
    "speakerCustomFallback": "フォールバック色グループ",
    "speakerCustomFallbackDesc": "ユーザーが作成者のカスタム色を無効にした場合に使用されます。",
    "speakerCustomColorInvalid": "有効なHEXカラーを入力してください。",
    "typeLabel": "テキスト効果",
    "unselectedType": "テキスト効果未選択",
    "allLine": "行全体",
    "bulkVocalLabel": "全ボーカル",
    "bulkVocalPlaceholder": "話者を設定...",
    "bulkVocalApplied": "曲全体のボーカル話者を適用しました。",
    "enableMultiVocalMode": "複数ボーカルモードを有効化",
    "mergeWithNextLine": "次の行を結合",
    "mergedWithNextLine": "次の行を別ボーカルパートとして結合しました。",
    "manualSplit": "手動分割",
    "useAutoSplit": "自動分割を使用",
    "splitHere": "ここで分割",
    "multiVocalMetaRequired": "現在のボーカルのSPEAKERとテキスト効果を先に選択してください。",
    "selectVocalPartFirst": "シンクするボーカルパートを先に選択してください。",
    "lineMissingSync": "{line}行目のシンクがまだありません。",
    "lineAllPartsMissingSync": "{line}行目のすべてのボーカルパートをシンクしてください。",
    "linePartMetaRequired": "{line}行目のすべてのボーカルパートにSPEAKERとテキスト効果を選択してください。",
    "lineMetaRequired": "{line}行目のSPEAKERとテキスト効果を選択してください。",
    "multiVocalBannerParts": "複数ボーカルモード: 各ボーカルパートを個別にシンクしてください。",
    "multiVocalBannerLine": "複数ボーカルモード: この行のSPEAKERとテキスト効果を選択してください。",
    "multiVocalDetectedTitle": "複数のボーカルを検出しました",
    "multiVocalDetectedBody": "括弧や区切り記号を含む行があるため、複数のボーカルパートに分けてシンクできます。この曲をどの方法で作業するか選択してください。",
    "multiVocalDecisionNormal": "通常モードで続行",
    "multiVocalDecisionMulti": "複数ボーカルモードで続行",
    "revert": "公開済みの同期に戻す",
    "revertDesc": "未送信の変更を破棄し、公開済みの同期を読み込みます。",
    "revertConfirm": "未送信の変更を破棄し、公開済みの同期に戻しますか？",
    "reverting": "同期を復元中...",
    "reverted": "公開済みの同期に戻しました。",
    "noPublishedSync": "公開済みの同期がありません。",
    "publishedLoadError": "この曲に公開済みの同期があるか確認できませんでした。しばらくしてから歌詞を再読み込みしてください。",
    "unsubmittedChanges": "未送信の変更があります。",
    "previewUnavailable": "プレビューを利用できません。",
    "lrclibBadgeInstrumental": "インスト",
    "preview": "プレビュー",
    "previewVocalCount": "ボーカルパート {count}",
    "shortcutsTitle": "カラオケ同期作成のショートカット",
    "markLineHint": "クリックで現在の行をマーク／解除、右クリックですべてのマークを消去します。"
  },
  "marketplace": {
    "title": "アドオンマーケットプレイス",
    "search": "アドオンを検索...",
    "filterAll": "すべて",
    "filterLyrics": "歌詞",
    "filterAI": "AI",
    "filterStyle": "スタイル",
    "install": "インストール",
    "uninstall": "アンインストール",
    "update": "アップデート",
    "installed": "インストール済み",
    "installing": "インストール中...",
    "uninstalling": "アンインストール中...",
    "updateAvailable": "アップデート可能",
    "by": "{author}",
    "updated": "{date} 更新",
    "version": "v{version}",
    "noAddons": "利用可能なアドオンがありません",
    "loadError": "アドオンリストの読み込みに失敗しました",
    "installSuccess": "{name} をインストールしました",
    "installError": "アドオンのインストールに失敗しました",
    "uninstallSuccess": "{name} をアンインストールしました",
    "uninstallConfirm": "{name} をアンインストールしますか？",
    "backToLyrics": "戻る",
    "retry": "再試行",
    "addonDetail": "アドオン詳細",
    "addonCount": "アドオン {count}個",
    "developerAddons": "この開発者のアドオン",
    "developer": "開発者",
    "moreByDeveloper": "この開発者の他のアドオン",
    "popular": "人気",
    "disclaimerNotice": "以下のアドオンは、GitHubでivlyrics-addonトピックに登録されたリポジトリから自動的に表示されます。これらはivLyrics及び開発者ivLis STUDIOとは無関係のサードパーティ製アドオンです。お問い合わせは各アドオンの開発者にお願いします。",
    "disclaimerTitle": "サードパーティ製アドオン",
    "disclaimerInstall": "このアドオンはivLis STUDIOが開発・検証したものではないサードパーティ製です。自己責任でインストールしてください。問題が発生した場合は、アドオンの開発者にお問い合わせください。",
    "dontShowAgain": "今後表示しない",
    "browseTab": "マーケットプレイス",
    "installedTab": "インストール済み",
    "addFromUrl": "URLから追加",
    "searchInstalled": "インストール済みアドオンを検索...",
    "installedNotice": "インストール済みアドオンは、GitHub上の配布元がなくなってもここに保存されます。直接URLから追加したアドオンや読み込みに失敗したアドオンはいつでも削除できます。",
    "loading": "読み込み中...",
    "uninstallError": "アドオンをアンインストールできませんでした",
    "directUrlTitle": "JavaScript URLからインストール",
    "directWarningTitle": "未検証のコードがivLyrics内で実行されます",
    "directWarningBody": "このJavaScriptはSpotifyのセッションデータやivLyricsの設定へのアクセス、画面の変更、ネットワーク経由でのデータ送信が可能です。コードを確認し、配布元を信頼できる場合のみ続行してください。",
    "directUrlLabel": "HTTPSの.js URL",
    "directUrlPlaceholder": "https://example.com/addon.js",
    "directSnapshotNotice": "ivLyricsはダウンロードしたコピーを保存し、アンインストールするまで起動時に実行します。配布元の変更が自動でインストールされることはありません。",
    "directConsent": "リスクを理解し、この配布元を信頼します。",
    "directInstallSuccess": "{name}をURLからインストールしました",
    "directErrorUrl": "パスが.jsで終わる有効なHTTPS URLを入力してください。",
    "directErrorDownload": "このURLからJavaScriptをダウンロードできませんでした。アドレス、アクセス権、2MBのサイズ制限を確認してください。",
    "directErrorMetadata": "このファイルはivLyrics対応の歌詞またはAIアドオンではないか、メタデータが不足しています。",
    "directErrorDuplicate": "このURLまたはアドオンIDはすでにインストールされています。",
    "directErrorGeneric": "このURLからアドオンをインストールできませんでした。",
    "sourceDirect": "直接URL",
    "sourceUnavailable": "掲載終了",
    "loadFailed": "読み込み失敗",
    "blocked": "ブロック済み",
    "blockedDescription": "このアドオンはivLyricsのブロックリストに登録されているため、インストールも実行もできません。",
    "blockedNotification": "ブロックリストに登録されたアドオン「{name}」を停止しました。Spotifyを再起動すると完全に終了します。",
    "viewSource": "配布元を表示",
    "installedEmpty": "マーケットプレイスまたは直接URLからインストールしたアドオンはまだありません。"
  }
};
