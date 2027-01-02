// Traditional Chinese language file for ivLyrics
export default {
  "meta": {
    "language": "繁體中文",
    "code": "zh-TW",
    "author": "ivLyrics"
  },
  "tabs": {
    "general": "一般",
    "appearance": "外觀",
    "performance": "效能",
    "behavior": "動作",
    "advanced": "進階",
    "fullscreen": "全螢幕",
    "nowplaying": "面板歌詞",
    "debug": "除錯",
    "about": "關於",
    "assistant": "AI 助理",
    "lyricsProviders": "歌詞提供者",
    "aiProviders": "AI 提供者",
    "searchResults": "搜尋結果"
  },
  "search": {
    "placeholder": "搜尋設定...",
    "noResults": "找不到搜尋結果",
    "noResultsDesc": "請嘗試輸入其他關鍵字",
    "resultCount": "{count} 個結果",
    "clear": "清除",
    "inSection": "在 {section} 中"
  },
  "settingsUi": {
    "aiAutosave": "設定會自動儲存。重新產生以套用至目前歌曲。",
    "groups": {
      "core": "工作區",
      "display": "顯示",
      "text": "文字層",
      "playback": "播放與同步",
      "surfaces": "顯示介面",
      "providers": "提供者",
      "fullscreen": "全螢幕",
      "panel": "面板歌詞",
      "system": "系統"
    },
    "nav": {
      "badges": {
        "workspace": "核心",
        "typography": "文字",
        "performance": "FPS",
        "behavior": "流程",
        "surface": "視圖",
        "providers": "來源",
        "system": "系統",
        "assistant": "AI"
      },
      "generalDesc": "語言、桌面浮窗與核心預設設定。",
      "appearanceDesc": "背景、字體、動效與畫面配置。",
      "performanceDesc": "調整幀率、動效與高負載視覺效果。",
      "lyricsDesc": "同步、翻譯、卡拉 OK 與歌詞處理。",
      "fullscreenDesc": "全螢幕播放版面與顯示內容設定。",
      "nowplayingDesc": "面板歌詞的版面、大小與背景效果。",
      "lyricsProvidersDesc": "歌詞來源優先順序、權杖與提供者控制。",
      "aiProvidersDesc": "AI 翻譯與處理提供者設定。",
      "advancedDesc": "偵測、快取、輔助程式與進階控制。",
      "debugDesc": "診斷、復原工具與疑難排解。",
      "aboutDesc": "版本資訊、更新檢查、致謝與更新日誌。",
      "assistantDesc": "用自己的話說出需求，它會找到合適的設定、加以說明並直接幫你修改。"
    },
    "background": {
      "none": "極簡",
      "noneDesc": "不加入額外背景效果，讓歌詞畫面保持乾淨。",
      "layout": "版面與動效",
      "finetune": "背景細節"
    },
    "theme": {
      "light": "切換到淺色模式",
      "dark": "切換到深色模式",
      "lightShort": "淺色",
      "darkShort": "深色",
      "auto": "跟隨系統主題",
      "autoShort": "自動",
      "selector": "設定主題"
    },
    "close": "關閉設定",
    "changed": {
      "title": "已變更的設定",
      "button": "已變更",
      "desc": "僅顯示與預設值不同的設定。",
      "emptyTitle": "沒有已變更的設定",
      "emptyDesc": "所有設定皆為預設值",
      "count": "{count} 項",
      "resetConfirm": "要將 {count} 項設定還原為預設值嗎？"
    },
    "assistant": {
      "intro": "告訴我你想改什麼，或問我某個功能怎麼用。我會套用對應的設定並顯示在這裡，或一步步告訴你怎麼做。",
      "providerNote": "會使用已開啟「設定助理」的 AI 提供者。你輸入的訊息和 ivLyrics 設定清單會傳送給該提供者。",
      "placeholder": "關於設定的問題儘管問，例如「全螢幕時自動隱藏控制器」",
      "send": "傳送",
      "stop": "停止",
      "newChat": "新對話",
      "thinking": "正在查看設定…",
      "examplesTitle": "試著這樣問",
      "examples": {
        "autoHide": "全螢幕時自動隱藏控制器",
        "fontSize": "把歌詞字體調大一點",
        "translation": "把歌詞翻譯成英文",
        "performance": "歌詞頁面有點卡，幫我調輕一些",
        "syncCreator": "要怎麼為歌曲新增同步歌詞？",
        "videoSubmit": "我可以自己新增背景影片嗎？"
      },
      "noProviderTitle": "沒有可用的 AI 提供者",
      "noProviderDesc": "在 ChatGPT、Gemini 或 Claude 等 AI 提供者中輸入 API 金鑰並啟用，然後開啟「設定助理」。",
      "openProviders": "開啟 AI 提供者",
      "error": "AI 請求失敗：{message}",
      "invalidResponse": "無法讀取 AI 的回覆，請再試一次。",
      "stopped": "已停止。",
      "changedCount": "已變更 {count} 項設定",
      "undo": "復原",
      "undone": "已復原變更",
      "adjusted": "已調整至允許範圍：{settings}",
      "skipped": "無法變更：{settings}",
      "openInSettings": "在設定中開啟",
      "you": "你",
      "name": "助理",
      "askAi": "詢問 AI 助理"
    },
    "controls": {
      "colorPickerAriaLabel": "{name} 色彩選擇器",
      "colorHexAriaLabel": "{name} HEX 色彩值",
      "scrubHint": "左右拖曳調整 · 按住 Shift 加快 · 按住 {fineKey} 微調"
    },
    "footer": {
      "counts": "{settings} 項設定 · {menus} 個選單"
    },
    "fullscreenViews": {
      "basic": "基本",
      "normal": "一般模式",
      "tv": "TV 模式"
    },
    "performance": {
      "loadSummary": "已開啟 {on}/{total} 項高 GPU 負載效果 · {fps} FPS"
    },
    "preview": {
      "annotationSample": "「此処」（koko）是日語中「這裡」的古雅漢字寫法，常用於歌詞以增添文學氣息。",
      "sampleNote": "以範例資料顯示，與目前播放的歌曲無關。"
    },
    "providers": {
      "firstTried": "優先嘗試"
    },
    "sections": {
      "aiConnections": {
        "title": "連線",
        "subtitle": "管理每個提供者所需的連線資訊，例如 API 金鑰與模型。"
      },
      "aiRequest": {
        "title": "請求"
      },
      "aiTasks": {
        "title": "依功能分配提供者"
      },
      "vinylTypography": "黑膠排版",
      "lyricLayers": {
        "title": "歌詞圖層",
        "subtitle": "在同一畫面中比較並調整原文、發音、翻譯與注音假名的字型。"
      },
      "lyricsLookup": {
        "title": "查找順序",
        "subtitle": "設定尋找歌詞時優先依據的條件。"
      }
    }
  },
  "sections": {
    "language": "語言",
    "visualEffects": "視覺效果",
    "visualEffectsSubtitle": "自訂歌詞畫面的視覺元素",
    "syncMode": "同步模式",
    "syncModeSubtitle": "設定歌詞同步的方式",
    "typography": "文字樣式",
    "typographySubtitle": "調整歌詞文字的樣式",
    "textShadow": "文字陰影",
    "textShadowSubtitle": "為歌詞文字添加陰影效果",
    "updateCheck": "檢查更新",
    "backgroundOpacity": "背景不透明度",
    "contentWidth": "內容寬度",
    "japaneseConversion": "日文標音轉換",
    "displayContent": "顯示內容",
    "autoTranslation": "自動翻譯",
    "lyrics": "歌詞",
    "playBar": "播放列按鈕",
    "autoScroll": "自動捲動",
    "animation": "動畫",
    "karaoke": "卡拉OK",
    "syncedLyricsContent": "同步歌詞內容",
    "unsyncedLyricsContent": "非同步歌詞內容",
    "customPreview": "自訂預覽",
    "trackSyncInfo": "曲目同步資訊",
    "customDatabase": "自訂資料庫",
    "debug": "除錯",
    "github": "GitHub",
    "maintainers": "維護者",
    "contributors": "貢獻者",
    "fadWarningTitle": "⚠️ 偵測到 Full Screen 擴充功能",
    "fadWarningDesc": "與 Full Screen 擴充功能同時使用時不支援此功能。",
    "fadWarningTip": "請在 Full Screen 本身的設定中變更排列方式。",
    "desktopOverlay": "桌面覆蓋",
    "desktopOverlaySubtitle": "將歌詞以覆蓋層顯示於桌面上",
    "motion": "動效"
  },
  "overlay": {
    "enabled": {
      "label": "啟用桌面覆蓋",
      "desc": "將歌詞傳送至桌面覆蓋應用程式"
    },
    "trimMetadata": {
      "label": "縮短歌名和藝人名",
      "desc": "與全螢幕模式一樣，移除傳送至覆蓋視窗的歌名和藝人名中圓括號、方括號內及「 - 」之後的文字。適用於目前歌曲和下一首歌曲。"
    },
    "port": {
      "label": "連接埠 (Port)",
      "desc": "與覆蓋應用程式連接的連接埠號碼 (1024-65535)"
    },
    "portSaved": "連接埠已儲存",
    "portInvalid": "無效的連接埠號碼 (1024-65535)",
    "status": {
      "connected": "✓ 已連線",
      "disconnected": "未連線",
      "checking": "檢查中..."
    },
    "openApp": "開啟應用程式",
    "download": "下載應用程式",
    "downloadDesc": "如果尚未安裝覆蓋應用程式，請點此下載"
  },
  "settings": {
    "language": {
      "label": "語言",
      "desc": "選擇擴充功能的顯示語言"
    },
    "translationTargetLanguage": {
      "label": "翻譯目標語言",
      "desc": "選擇自動翻譯使用的目標語言",
      "options": {
        "auto": "自動"
      }
    },
    "culturalAnnotations": {
      "label": "文化背景說明",
      "desc": "僅在翻譯難以傳達文化背景的歌詞行下方顯示 AI 產生的說明。使用翻譯目標語言。顯示於一般歌詞頁面、一般全螢幕模式與 LP 模式，不會顯示於面板歌詞。",
      "fontFamily": { "label": "說明字型", "desc": "選擇文化背景說明使用的字型。" },
      "fontSize": { "label": "說明字型大小", "desc": "調整說明文字的大小。" },
      "fontWeight": { "label": "說明字重", "desc": "調整說明文字的粗細。" },
      "opacity": { "label": "說明不透明度", "desc": "調整說明文字的不透明度。" }
    },
    "alignment": {
      "label": "對齊方式",
      "desc": "選擇歌詞文字的對齊位置",
      "options": {
        "left": "靠左",
        "center": "居中",
        "right": "靠右"
      }
    },
    "sideMargin": {
      "label": "歌詞左右邊距",
      "desc": "在歌詞區域兩側加入邊距，讓歌詞向內集中。搭配靠左對齊時，歌詞會像 Spotify 全螢幕那樣靠近畫面中央。0% 為關閉。"
    },
    "lyricsBackdropBlur": {
      "label": "歌詞背後模糊",
      "desc": "只在歌詞區域背後加入高斯模糊，讓影片等複雜背景上的歌詞更容易閱讀。模糊區域會依歌詞對齊方式改變。0px 為關閉。"
    },
    "noise": {
      "label": "雜訊覆蓋",
      "desc": "在背景添加底片顆粒效果"
    },
    "albumBgBlur": {
      "label": "專輯背景模糊",
      "desc": "調整專輯背景的模糊強度"
    },
    "reduceMotion": {
      "label": "減少動效",
      "desc": "減少介面動畫。"
    },
    "blurGradientBackground": {
      "label": "模糊漸層背景",
      "desc": "擷取專輯封面顏色並套用模糊漸層背景"
    },
    "colorful": {
      "label": "多彩背景",
      "desc": "啟用基於專輯顏色的動態背景"
    },
    "gradientBackground": {
      "label": "專輯封面背景",
      "desc": "使用目前播放的專輯封面作為背景（在全螢幕模式下可能無法正常運作）"
    },
    "solidBackground": {
      "label": "純色背景",
      "desc": "使用自訂的單一顏色作為背景"
    },
    "solidBackgroundColor": {
      "label": "純色背景顏色",
      "desc": "選擇用於純色背景的顏色"
    },
    "videoFallback": {
      "label": "影片無法使用時的背景",
      "desc": "選擇找不到影片或無法播放時顯示的背景。"
    },
    "videoBackground": {
      "label": "影片背景",
      "desc": "使用 YouTube 影片作為背景（Beta）"
    },
    "videoHelper": {
      "label": "使用輔助程式",
      "desc": "在本地下載並播放 YouTube 影片。無需登入即可觀看影片。",
      "info": "💡 YouTube 影片無法載入嗎？\n\nGoogle 限制部分使用者在未登入的情況下播放 YouTube 影片。\n使用輔助程式即可正常載入。",
      "download": "下載輔助程式",
      "checkConnection": "檢查連線",
      "connected": "已連線至輔助程式",
      "disconnected": "無法連線至輔助程式",
      "status": {
        "connected": "已連線",
        "disconnected": "未連線",
        "checking": "檢查中..."
      }
    },
    "lyricsHelper": {
      "label": "使用歌詞輔助",
      "desc": "將曲目及歌詞資訊傳送至輔助程式。外部程式可透過 API 存取使用。",
      "sectionTitle": "輔助程式連動",
      "sectionSubtitle": "傳送歌詞至外部輔助應用程式",
      "info": "透過輔助應用程式，可在外部程式中顯示同步歌詞",
      "download": "下載輔助程式",
      "connected": "輔助程式已連線",
      "disconnected": "輔助程式未連線",
      "status": {
        "checking": "檢查中...",
        "connected": "已連線",
        "disconnected": "未連線"
      }
    },
    "videoBlur": {
      "label": "影片模糊",
      "desc": "調整影片背景的模糊強度 (0-40px)"
    },
    "videoCover": {
      "label": "影片填滿畫面",
      "desc": "將影片放大至填滿畫面（可能會裁切掉上下或左右部分）"
    },
    "videoScale": {
      "label": "影片縮放",
      "desc": "調整影片背景的縮放級別 (50-200%)"
    },
    "backgroundBrightness": {
      "label": "背景亮度",
      "desc": "調整背景的亮度等級 (0-100%)"
    },
    "solidBackgroundWarning": "使用純色背景時，背景亮度調整將不適用。",
    "updateCheck": {
      "label": "檢查更新",
      "desc": "自動檢查是否有新版本",
      "info": "最常每 24 小時檢查一次更新。"
    },
    "backgroundOpacity": {
      "label": "封面背景不透明度",
      "desc": "設定封面的不透明度"
    },
    "contentWidth": {
      "label": "內容寬度",
      "desc": "設定全螢幕及非全螢幕模式下的內容寬度"
    },
    "japaneseConversion": {
      "label": "日文標音轉換",
      "desc": "設定日文歌詞的標音轉換格式",
      "info": "此設定僅適用於同步及非同步歌詞。不適用於卡拉OK歌詞。",
      "options": {
        "disabled": "停用",
        "romaji": "羅馬拼音 (Romaji)",
        "furigana": "振假名 (Furigana)",
        "hiragana": "平假名 (Hiragana)",
        "katakana": "片假名 (Katakana)"
      }
    },
    "displayContent": {
      "label": "顯示內容",
      "desc": "將歌詞與其他內容一同顯示",
      "options": {
        "disabled": "停用",
        "romanization": "漢字發音",
        "translation": "翻譯"
      }
    },
    "autoTranslation": {
      "label": "自動翻譯",
      "desc": "若無翻譯歌詞，將自動提供翻譯",
      "options": {
        "disabled": "停用 (預設)",
        "google": "Google 翻譯",
        "microsoft": "Microsoft 翻譯"
      }
    },
    "lyricsMode": {
      "label": "歌詞模式",
      "options": {
        "karaoke": "卡拉OK",
        "synced": "同步",
        "unsynced": "非同步",
        "genius": "Genius"
      }
    },
    "playBarButton": {
      "label": "播放列按鈕",
      "desc": "在播放列顯示歌詞按鈕",
      "options": {
        "disabled": "停用",
        "normal": "一般",
        "fullscreen": "全螢幕"
      }
    },
    "autoScroll": {
      "label": "自動捲動",
      "desc": "啟用自動捲動。手動捲動 5 秒後將恢復自動捲動。"
    },
    "animation": {
      "label": "動畫",
      "desc": "顯示卡拉OK突顯行以外的動畫"
    },
    "karaoke": {
      "label": "卡拉OK 前奏倒數",
      "desc": "以數字顯示前奏倒數。若停用則顯示為點。"
    },
    "blurInactive": {
      "label": "非使用中行模糊",
      "desc": "將同步歌詞中非使用中的行模糊處理",
      "info": "啟用此選項可能會導致效能問題。"
    },
    "fade": {
      "label": "模糊與漸層",
      "desc": "在歌詞的頂部與底部顯示模糊與漸層效果",
      "info": "啟用此選項可能會導致效能問題。"
    },
    "syncedAsFallback": {
      "label": "以同步歌詞替代",
      "desc": "若未提供卡拉OK歌詞，則使用同步歌詞替代"
    },
    "unsyncedAsFallback": {
      "label": "以非同步歌詞替代",
      "desc": "若未提供同步歌詞，則使用非同步歌詞替代"
    },
    "preferUnsynced": {
      "label": "非同步歌詞優先於同步歌詞",
      "desc": "當同時有同步歌詞和非同步歌詞時，優先使用非同步歌詞。",
      "info": "* 部分非同步歌詞可能包含同步歌詞中沒有的內容。"
    },
    "customPreview": {
      "label": "自訂預覽",
      "desc": "自訂歌詞畫面預覽圖片。圖片將以 300x150px 顯示。",
      "placeholder": "請輸入圖片網址"
    },
    "trackSyncInfo": {
      "label": "曲目同步資訊",
      "desc": "管理與曲目連結的同步資訊"
    },
    "customDatabase": {
      "label": "自訂資料庫",
      "desc": "設定自訂資料庫 URL",
      "placeholder": "請輸入自訂資料庫 URL"
    },
    "debugVerbose": {
      "label": "除錯詳細資訊",
      "desc": "在控制台輸出更詳細的資訊"
    },
    "cache": {
      "deleteAll": "刪除所有快取歌詞",
      "noCache": "無快取歌詞"
    },
    "colors": {
      "customColor": "自訂顏色",
      "showMore": "顯示更多 ▼",
      "showLess": "收起 ▲",
      "black": "黑色",
      "charcoal": "木炭色",
      "darkSlate": "深岩灰色",
      "gray": "灰色",
      "darkNavy": "深海軍藍",
      "navy": "海軍藍",
      "royalBlue": "皇家藍",
      "sky": "天藍色",
      "indigo": "靛藍色",
      "purple": "紫色",
      "fuchsia": "紫紅色",
      "pink": "粉紅色",
      "wine": "酒紅色",
      "red": "紅色",
      "orange": "橙色",
      "amber": "琥珀色",
      "gold": "金色",
      "lime": "萊姆色",
      "green": "綠色",
      "emerald": "祖母綠",
      "teal": "藍綠色",
      "cyan": "青色",
      "brown": "棕色",
      "chocolate": "巧克力色"
    },
    "solidBackgroundInUse": "ℹ️ 正在使用純色背景",
    "fontPlaceholder": "輸入字型名稱 (例: Arial, 微軟正黑體)",
    "fontSelector": {
      "mode": "字型輸入方式",
      "preset": "字型清單",
      "custom": "手動輸入"
    },
    "hotkey": {
      "recording": "請按下組合鍵",
      "unassigned": "未指定",
      "hint": "點擊後按下想要的組合鍵",
      "change": "變更",
      "clear": "清除快捷鍵",
      "saved": "已儲存"
    },
    "syncLockTooltip": "右鍵可鎖定到這個字的時間",
    "syncLockSet": "已鎖定到所選字的時間。",
    "syncLockCleared": "已清除同步鎖定。",
    "syncLockRequiresTiming": "請先同步這一行一次，再鎖定其中一部分。",
    "syncLockNoEditableChars": "請右鍵更前面的字，以保留可重新同步的部分。",
    "shortcuts": {
      "primary": "主鍵",
      "secondary": "副鍵"
    },
    "syncCreatorSettings": {
      "title": "同步歌詞產生器設定",
      "subtitle": "設定同步歌詞產生器的鍵盤行為與錄製快捷鍵。",
      "autoBoundaryChars": {
        "label": "自動處理空格與標點",
        "desc": "使用鍵盤同步時，會自動包含相鄰的空格與標點。關閉後，可以手動為這些字元打點。"
      },
      "fillCurve": {
        "label": "卡拉 OK 填色校正曲線",
        "desc": "拖曳中間三個點，調整卡拉 OK 播放時單字與字元的填色進度。預設對角線會維持目前時序。",
        "reset": "重設"
      }
    },
    "aiProviders": {
      "title": "AI 提供者",
      "description": "選擇並劃分 AI 提供者的優先級。排在頂部的提供者將被優先嘗試。失敗時，將自動使用下一個提供者。",
      "translationStyle": {
        "title": "翻譯方式",
        "description": "選擇 AI 翻譯貼近原文措辭的程度。所有方式都會保留行結構和原意。",
        "natural": { "label": "自然（預設）", "description": "在保留含義和語氣的同時，使用自然道地的表達。" },
        "literal": { "label": "直譯", "description": "盡可能貼近原文的用詞和語序。" },
        "adaptive": { "label": "意譯", "description": "結合前後行的語境，使表達盡可能流暢連貫。" }
      },
      "retryCount": {
        "label": "每個提供者的重試次數",
        "description": "請求失敗後在同一提供者上額外嘗試的次數。設為 0 時，第一次失敗後立即切換到下一個提供者。"
      },
      "providerSelection": "AI 提供者選擇",
      "providerSelectionDesc": "選擇用於翻譯、發音和 TMI 生成的 AI 提供者",
      "metadataProvider": "元數據翻譯",
      "lyricsProvider": "歌詞翻譯/發音",
      "tmiProvider": "TMI 生成",
      "selectProvider": "選擇提供者...",
      "addonSettings": "插件設置",
      "addonSettingsDesc": "配置每個 AI 插件的設置",
      "noAddons": "未註冊 AI 插件。請檢查您的插件文件。",
      "noProviders": "未註冊 AI 提供者。",
      "moveUp": "上移",
      "moveDown": "下移",
      "supports": {
        "translate": "翻譯",
        "pronunciation": "發音",
        "metadata": "元數據",
        "tmi": "TMI",
        "researchWebSearch": "研究網頁搜尋",
        "lyricsStudy": "學習",
        "characterPronunciation": "逐字發音",
        "culturalAnnotations": "文化背景",
        "wordSupplements": "單字詳情",
        "motionDirection": "動態演出",
        "settingsAssistant": "設定助理"
      },
      "noEnabledProviders": "未啟用 AI 提供商。請在設置中至少啟用一個提供商。",
      "noPronunciationProviders": "沒有已啟用的 AI 提供者可以產生發音。請在 AI 提供者設定中為某個提供者開啟「發音」。",
      "pronunciationLab": {
        "errors": {
          "unsupportedSource": "Pronunciation Lab 無法讀取此語言的歌詞。",
          "unsupportedTarget": "Pronunciation Lab 無法用此語言標示發音。",
          "loadFailed": "無法下載 Pronunciation Lab 資料。請檢查網路連線後再試一次。"
        }
      },
      "localModel": {
        "quality": "翻譯品質",
        "tierLight": "本機輕量",
        "tierMedium": "本機中等",
        "tierHigh": "本機高品質",
        "tierHint": "品質越高，翻譯越準確，但會佔用更多儲存空間和記憶體。",
        "tierDownloaded": "已下載",
        "device": "處理器",
        "deviceAuto": "自動（優先使用 WebGPU）",
        "deviceCpu": "僅限 CPU（較慢）",
        "idleUnload": "閒置時釋放記憶體",
        "idleAfter": "{minutes} 分鐘後",
        "idleAfterHours": "{hours} 小時後",
        "idleNever": "永不",
        "statusNotDownloaded": "尚未下載。只要下載一次模型，即可在此裝置上翻譯。",
        "statusDownloading": "正在下載 {percent}% · {loaded} / {total} MB",
        "statusDownloaded": "已下載 · 翻譯時載入記憶體",
        "statusLoading": "正在載入記憶體…",
        "statusReady": "就緒 · {device}",
        "gpuUnavailable": "此裝置無法使用 WebGPU。",
        "gpuNoOffload": "WebGPU 未將任何模型層載入 GPU。",
        "gpuLoadFailed": "WebGPU 無法載入模型。",
        "gpuCompilerMissing": "WebGPU 無法載入 Windows GPU 著色器編譯器。請重新執行 ivLyrics 安裝指令，然後重新啟動 Spotify。",
        "gpuRuntimeFailed": "WebGPU 在翻譯過程中停止運作。",
        "gpuPartial": "GPU 執行 {total} 個模型層中的 {layers} 個。",
        "statusError": "錯誤：{error}",
        "download": "下載模型 ({size})",
        "cancel": "取消",
        "unload": "釋放記憶體",
        "remove": "刪除模型",
        "confirmRemove": "再按一次即可刪除",
        "test": "測試翻譯",
        "testTotalTime": "總耗時：{seconds}秒",
        "testSpeed": "{speed} 輸出詞元/秒 · {tokens} 詞元 · 解碼 {seconds}秒",
        "testSpeedUnavailable": "無法取得本次測試的輸出速度。",
        "testSpeedScope": "僅測量解碼時間，不包含下載、載入和提示詞處理。速度因裝置、預設和文字而異。",
        "testSmallerHint": "如果覺得較慢，可以試試更小的預設 {tier}；速度和品質可能有所不同。",
        "privacy": "歌詞只會在此裝置上翻譯，絕不會傳送到任何地方。執行引擎 (jsDelivr) 與模型 (Hugging Face) 只需下載一次。",
        "notReady": "本機模型尚未就緒。請先在 設定 > AI 提供者 > Local AI 中下載模型。",
        "unsupportedLanguage": "本機模型無法翻譯成{language}。",
        "downloadBusy": "請等模型下載完成後再試一次。",
        "errorNetwork": "無法連線到下載伺服器。請檢查網路連線後再試一次。",
        "errorHttpBusy": "下載伺服器目前忙碌中（HTTP {status}）。請稍候幾分鐘再試一次。",
        "errorHttpBlocked": "下載伺服器拒絕了請求（HTTP {status}）。請稍後再試，或關閉正在使用的 VPN 或代理伺服器。",
        "errorHttp": "下載伺服器傳回錯誤（HTTP {status}）。請稍後再試。",
        "errorStorage": "儲存空間不足，無法儲存模型。請釋出磁碟空間或選擇較輕量的品質後再試一次。",
        "errorEngine": "無法載入翻譯引擎。請檢查網路連線後再試一次。",
        "errorLoad": "無法載入模型。請刪除後重新下載。",
        "errorMemory": "記憶體不足，無法執行模型。請關閉其他應用程式或選擇較輕量的品質後再試一次。",
        "errorWebGpu": "圖形處理器（WebGPU）沒有回應。請再試一次，或將處理器設為「僅限 CPU」。",
        "errorTimeout": "此裝置上的翻譯耗時過長，已停止。較輕量的品質翻譯得更快。",
        "errorUnknown": "本機模型發生問題。請再試一次。",
        "errorSuperseded": "為了翻譯新歌曲，已停止此翻譯。"
      },
      "allProvidersFailed": "所有 AI 提供商都無法處理該請求。",
      "enabledCapabilities": "啟用的功能",
      "capabilityBlockedByProvider": "已被提供方總開關停用",
      "capabilitiesDesc": "選擇該供應商處理的功能",
      "openaiConnections": "其他相容 OpenAI 的供應商",
      "openaiConnectionsDesc": "如果主要連線失敗，將依序嘗試下方已啟用的供應商。",
      "addOpenaiConnection": "新增自訂供應商",
      "connectionName": "供應商名稱",
      "removeConnection": "刪除供應商",
      "testThisConnection": "測試此供應商",
      "connectionSuccess": "連線成功。",
      "saveConnection": "儲存",
      "sonarModelsFallback": "Sonar 沒有模型清單 API，將顯示內建的支援模型清單。",
      "pollinationsAllModels": "將請求存取所有模型。連線後請選擇要使用的模型。",
      "model": "模型",
      "modelId": "模型 ID",
      "baseUrl": "基礎 URL",
      "baseUrlDesc": "可自訂 OpenAI 相容 API 的位址。",
      "apiKey": "API 金鑰",
      "apiKeyDesc": "支援單一金鑰、換行列表或 JSON 陣列。僅儲存在此裝置上。",
      "refreshModels": "重新整理",
      "selectModel": "從模型清單中選擇",
      "loadingModels": "正在載入模型…",
      "modelsUnavailable": "無法載入模型清單。您可以手動輸入模型 ID。",
      "testingConnection": "測試連線…",
      "testConnection": "測試連線",
      "getApiKey": "取得金鑰",
      "noModels": "沒有可用模型",
      "pollinationsAccount": "Pollinations 帳戶",
      "pollinationsConnect": "登入 Pollinations",
      "pollinationsReconnect": "重新連線",
      "pollinationsWaiting": "等待登入",
      "pollinationsOpenLogin": "開啟登入頁面",
      "pollinationsDisconnect": "中斷連線",
      "pollinationsDisconnected": "Pollinations 帳戶 · 已停用",
      "pollinationsRequesting": "登入 Pollinations…",
      "pollinationsConnected": "Pollinations 帳戶 · 已啟用",
      "pollinationsKeyConfigured": "Pollinations 帳戶 · 已設定",
      "pollinationsKeyStatus": "Pollinations 帳戶 · 已啟用: %s",
      "pollinationsDescription": "支援手動 API 金鑰和帳戶登入權杖。有登入權杖時會優先使用。",
      "pollinationsInvalid": "API 金鑰無效。請重新連線或輸入新金鑰。",
      "pollinationsExpires": "%d 天後到期",
      "enterApiKeyFirst": "請先輸入 API 金鑰",
      "apiKeyRequired": "需要 API 金鑰。請在 AI 提供者設定中新增。",
      "modelRequired": "尚未選擇模型。請在 AI 提供者設定中選擇。",
      "accountRequired": "請先在 AI 提供者設定中連接 Pollinations 帳號。",
      "endpointRequired": "沒有端點啟用此功能。請在 AI 提供者設定中為至少一個端點啟用。",
      "emptyResponse": "回應為空",
      "apiKeyRotationDesc": "輸入單一金鑰，或以 JSON 陣列輸入多個金鑰輪流使用。",
      "advancedParams": "進階 API 參數",
      "advancedParamsDesc": "取消勾選的參數不會包含在 API 請求中。",
      "maxTokens": "最大權杖數",
      "maxOutputTokens": "最大輸出權杖數",
      "temperature": "溫度",
      "thinking": "思考模式",
      "thinkingBudget": "思考預算",
      "thinkingStreamingHint": "關閉思考模式後，回覆會即時串流輸出。",
      "customModel": "自訂模型",
      "getFreeApiKey": "取得免費金鑰",
      "groqDesc": "Groq 免費提供超高速推論。",
      "perplexityAgentModels": "使用 API 金鑰自動載入 Perplexity Agent API 的模型清單。音樂研究也會使用網頁搜尋。",
      "geminiBaseUrlDesc": "如需使用相容 Gemini 的 API，請修改此位址。",
      "modelsAvailable": "可用模型：{count} 個",
      "requestBodyMerge": "請求本文合併 JSON",
      "requestBodyMergeDesc": "會合併到預設的請求本文中。max_completion_tokens 與 temperature 預設會自動填入。將某個鍵設為 null 即可移除。",
      "requestBodyMergeNotObject": "請輸入 JSON 物件，而不是陣列或單一值。",
      "invalidJson": "JSON 格式無效",
      "pollinationsLoginTimeout": "登入逾時，請再試一次。"
    },
    "lyricsProviders": {
      "title": "歌詞提供者",
      "description": "選擇並劃分歌詞提供者的優先級。排在頂部的提供者將被優先嘗試。",
      "preferSyncDataProvider": {
        "label": "優先使用有同步資料的提供者",
        "desc": "如果目前歌曲有同步資料，會在一般提供者順序之前嘗試對應的歌詞提供者。"
      },
      "preferLyricsTypeOverProviderOrder": {
        "label": "優先逐字、逐詞、逐行、純文字歌詞",
        "desc": "先在所有提供者中尋找逐字同步歌詞，再依序尋找逐詞同步、逐行同步和純文字歌詞。同一類型內維持已設定的提供者順序。"
      },
      "openLyricsSkipUnspacedKorean": {
        "label": "略過沒有空格的韓語歌詞",
        "desc": "部分伺服器傳回的韓語歌詞缺少單字之間的空格。Open Lyrics 會略過這些歌詞，最多等待其他伺服器 5 秒，然後嘗試下一個歌詞提供者。如果為某首歌曲指定了 Open Lyrics，可能不會顯示歌詞。"
      },
      "lrclibCustomApi": {
        "label": "自訂 API 位址",
        "placeholder": "https://your-lrclib-server.example/api",
        "desc": "選用，可加快播放時載入歌詞的速度。先在此相容 LRCLIB 的伺服器上完成依 ID 或中繼資料查詢及自動搜尋。若無合適歌詞或無法連線，再透過 LRCLIB 官方 API 重複查詢與搜尋。兩者皆未能取得歌詞後，才會嘗試其他提供者。",
        "officialOnly": "在「建立卡拉 OK 同步」中手動搜尋歌詞，以及產生和送出同步資料時，一律使用 LRCLIB 官方 API 和資料。",
        "invalid": "請輸入使用 HTTP 或 HTTPS 的 API 基底 URL，且不包含使用者名稱、密碼、查詢參數或片段識別碼。"
      },
      "lrclibLocal": {
        "label": "本機 LRCLIB 資料庫",
        "desc": "請選擇 LRCLIB 官方 SQLite 傾印檔（.sqlite3 或 .sqlite3.gz）。歌詞會直接在此裝置上讀取，無需 API 伺服器。gzip 檔案只需解壓縮一次，需要足夠的磁碟可用空間；原始檔案不會被變更。",
        "officialOnly": "僅用於載入歌詞。建立卡拉 OK 同步、搜尋歌詞和送出同步資料時，仍使用 LRCLIB 官方 API。",
        "priority": "先嘗試本機檔案，接著嘗試已設定的自訂 API，最後使用 LRCLIB 官方 API。",
        "choose": "選擇資料庫檔案",
        "remove": "中斷資料庫連線",
        "cancel": "取消匯入",
        "empty": "尚未選擇資料庫",
        "ready": "{name} · {size}",
        "opening": "正在開啟資料庫…",
        "importing": "正在準備資料庫… {percent}% · 已解壓縮 {size}",
        "permission": "請重新選擇檔案以允許存取。",
        "invalidFile": "這不是有效的 SQLite 資料庫或 gzip 檔案。請確認下載是否已完成。",
        "invalidDatabase": "此檔案不包含支援的 LRCLIB 資料庫。",
        "noSpace": "儲存空間不足，無法解壓縮資料庫。請釋放磁碟空間，或選擇已解壓縮的 .sqlite3 檔案。",
        "unsupported": "此版本的 Spotify 不支援本機資料庫。",
        "unavailable": "無法開啟本機資料庫。請重新選擇檔案。",
        "removed": "已中斷資料庫連線。原始檔案並未刪除。",
        "canceled": "已取消資料庫匯入。",
        "error": "無法使用本機資料庫。"
      },
      "noProviders": "未註冊歌詞提供者。",
      "allowedTypes": "允許的歌詞類型",
      "moveUp": "上移",
      "moveDown": "下移",
      "types": {
        "character": "逐字同步歌詞",
        "word": "逐詞同步歌詞",
        "karaoke": "卡拉OK歌詞",
        "synced": "同步歌詞",
        "unsynced": "普通文本歌詞"
      },
      "supports": {
        "character": "逐字",
        "word": "逐詞",
        "karaoke": "卡拉OK",
        "synced": "同步",
        "unsynced": "普通",
        "ivLyricsSync": "ivLyrics Sync"
      },
      "spotifyInfo": {
        "title": "Spotify Premium 功能",
        "desc": "直接從 Spotify 取得歌詞。",
        "premium": "需要 Spotify Premium",
        "providers": "支援多個歌詞提供者",
        "quality": "準確度高，同步品質佳"
      },
      "attribution": "歌詞來源：{source}"
    }
  },
  "buttons": {
    "save": "儲存",
    "cancel": "取消",
    "reset": "重置",
    "import": "匯入",
    "export": "匯出",
    "open": "開啟",
    "close": "關閉",
    "apply": "套用",
    "confirm": "確認",
    "delete": "刪除",
    "edit": "編輯",
    "add": "新增",
    "remove": "移除",
    "clear": "清除",
    "refresh": "重新整理",
    "settings": "設定",
    "fullscreen": "全螢幕",
    "exitFullscreen": "離開全螢幕"
  },
  "menu": {
    "translation": "轉換",
    "settings": "設定",
    "syncAdjust": "同步調整",
    "syncAdjustTitle": "歌詞同步調整",
    "copyLyrics": "複製歌詞",
    "searchLyrics": "搜尋歌詞",
    "editLyrics": "編輯歌詞",
    "shareImage": "分享歌詞圖片",
    "translationOptions": "轉換選項",
    "translationOptionsSubtitle": "設定歌詞的發音與翻譯顯示",
    "detectedLanguage": "偵測到的語言",
    "detectedLanguageInfo": "目前播放歌曲的語言。將根據語言套用不同的轉換選項。",
    "unknownLanguage": "未知",
    "autoDetect": "自動偵測",
    "overrideLanguage": "手動設定語言",
    "overrideLanguageInfo": "手動設定此歌曲的語言。將以選擇的語言代替自動偵測進行翻譯。",
    "pronunciation": "發音",
    "pronunciationInfo": "使用所選標記方式顯示原文歌詞的發音",
    "pronunciationNotation": "發音標記方式",
    "pronunciationNotationInfo": "選擇產生發音時使用的標記方式。重新產生發音後會套用至目前歌詞。",
    "pronunciationNotationTranslation": "目前翻譯語言（預設）",
    "pronunciationNotationLatin": "拉丁字母（羅馬化）",
    "pronunciationNotationIpa": "國際音標（IPA）",
    "translationLabel": "翻譯",
    "translationInfo": "將原文歌詞翻譯為中文並顯示",
    "translationTargetLang": "翻譯目標語言",
    "translationTargetLangInfo": "歌詞將翻譯為此語言",
    "apiSettings": "AI 提供者設定",
    "apiSettingsSubtitle": "設定您的 AI 提供者",
    "apiKeySettings": "AI 提供者設定",
    "apiKeySettingsInfo": "點此設定您的 AI 提供者",
    "openSettings": "開啟設定",
    "translationSettings": "轉換設定",
    "regenerateTranslation": "重新產生翻譯",
    "lyricsProviderSelect": "選擇歌詞提供者",
    "lyricsProviderSelectSubtitle": "選擇僅用於這首歌的歌詞提供者。",
    "lyricsProviderAuto": "自動選擇",
    "lyricsProviderCurrent": "目前提供者",
    "lyricsProviderUnavailable": "無法使用",
    "searchLyricsAgain": "重新尋找歌詞",
    "trackBackground": "單曲背景",
    "trackBackgroundTitle": "單曲背景",
    "trackBackgroundSubtitle": "只為目前歌曲選擇背景類型。模糊、亮度與影片縮放等詳細選項會沿用預設背景設定。",
    "trackBackgroundCurrent": "目前套用的背景",
    "trackBackgroundSelect": "此歌曲的背景",
    "trackBackgroundSelectInfo": "選擇使用預設設定時，會使用 設定 > 外觀 > 視覺效果 中的背景。",
    "trackBackgroundUseGlobal": "使用預設設定",
    "localLyricsTools": "本機歌詞",
    "localLyricsToolsSubtitle": "本機曲目會與 ivLyrics 伺服器分離。匯入 LRC 檔，或在 LRCLIB 搜尋並儲存在此裝置。",
    "importLocalKaraokeSync": "匯入卡拉 OK 同步 JSON",
    "importLocalKaraokeSyncHint": "選擇在同步編輯器中匯出供本機歌曲使用的檔案。",
    "importLocalKaraokeSyncNeedsLyrics": "請先儲存相符的本機歌詞。",
    "localLyricsCurrent": "目前本機歌詞",
    "importLrcFile": "匯入 LRC 檔",
    "import": "匯入",
    "searchLrclibLocal": "搜尋 LRCLIB",
    "localLyricsProvider": "本機",
    "localLyricsLrclibSearch": "搜尋 LRCLIB 歌詞",
    "localLyricsLrclibSearchSubtitle": "本機曲目不會使用 ivLyrics 伺服器。選取的歌詞只會儲存在此裝置。",
    "localLyricsSearchEmpty": "請輸入搜尋關鍵字。",
    "localLyricsLrclibUnavailable": "LRCLIB 提供者無法使用。",
    "localLyricsSearchResultCount": "{count} 筆結果",
    "localLyricsSearchNoResults": "找不到結果。",
    "localLyricsSearchFailed": "歌詞搜尋失敗。",
    "localLyricsApplyFailed": "無法套用歌詞。",
    "localLyricsSearchPlaceholder": "依標題或藝人搜尋",
    "localLyricsSearching": "搜尋中",
    "search": "搜尋",
    "apply": "套用",
    "unknownTitle": "未知標題",
    "unknownArtist": "未知藝人",
    "localLyricsNoCandidateLyrics": "此結果沒有可套用的歌詞",
    "localLyricsDelete": "刪除本機歌詞",
    "localLyricsDeleteConfirm": "要刪除這首歌儲存的本機歌詞嗎？此操作無法復原。",
    "regenerateTranslationOptions": "選擇要重新生成的內容",
    "regenerateTranslationOptionsSubtitle": "選擇要重新產生的內容。",
    "regeneratePronunciationOnly": "僅發音",
    "regenerateTranslationOnly": "僅翻譯",
    "regenerateBoth": "發音與翻譯",
    "regenerateWordDetails": "單字詳情",
    "regenerateAction": "重新生成",
    "fullscreen": "全螢幕",
    "exitFullscreen": "退出全螢幕",
    "fullscreenInPage": "頁面內全螢幕",
    "fullscreenScreen": "顯示器全螢幕",
    "fullscreenInPageHint": "在歌詞頁面內開啟全螢幕版面，不會蓋住 Spotify",
    "fullscreenScreenHint": "將 Spotify 切換為佔滿整個顯示器並開啟全螢幕",
    "localLyricsApplying": "正在套用…",
    "currentTrack": "目前曲目",
    "more": "更多",
    "pronunciationFirst": "發音優先",
    "pronunciationFirstTitle": "發音優先模式",
    "pronunciationFirstDesc": "交換原文與發音的位置，方便跟著外語歌詞唱"
  },
  "messages": {
    "noLyrics": "無可用歌詞",
    "loading": "載入中...",
    "error": "發生錯誤",
    "saved": "已儲存",
    "copied": "已複製",
    "deleted": "已刪除",
    "updated": "已更新",
    "applied": "已套用",
    "noTrackInfo": "無曲目資訊",
    "syncedLyricsCopied": "同步歌詞已複製到剪貼簿。",
    "unsyncedLyricsCopied": "非同步歌詞已複製到剪貼簿。"
  },
  "update": {
    "newVersion": "有新的更新版本",
    "available": "可供使用！",
    "notes": "更新日誌",
    "update": "更新",
    "dismiss": "稍後",
    "alreadyLatest": "已是最新版本",
    "checkFailed": "檢查更新失敗",
    "versionChange": "版本",
    "copyCommand": "複製指令",
    "releaseNotes": "發行說明",
    "expand": "展開",
    "collapse": "收起",
    "copied": "已複製"
  },
  "fullscreen": {
    "title": "全螢幕",
    "background": "背景",
    "backgroundOptions": {
      "albumArt": "專輯封面",
      "animatedCanvas": "動態 Canvas",
      "artistArt": "藝人圖片",
      "staticColor": "純色"
    },
    "showExtraControls": {
      "label": "顯示額外控制項",
      "desc": "在全螢幕模式下顯示額外的控制按鈕"
    },
    "contextDisplay": {
      "label": "顯示播放來源",
      "desc": "在全螢幕模式下顯示目前播放的情境來源"
    },
    "upcomingLyrics": {
      "label": "顯示下一句歌詞",
      "desc": "在全螢幕模式下預先顯示下一句歌詞"
    },
    "volumeDisplay": {
      "label": "顯示音量",
      "desc": "在全螢幕模式下顯示音量控制"
    },
    "controls": {
      "like": "按讚",
      "unlike": "收回讚",
      "shuffle": "隨機播放",
      "smartShuffle": "智慧隨機播放",
      "smartShuffleRecommendation": "智慧隨機播放推薦內容",
      "previous": "上一首",
      "next": "下一首",
      "nextTrackLabel": "下一首",
      "play": "播放",
      "pause": "暫停",
      "repeatOff": "關閉重複",
      "repeatAll": "全部重複",
      "repeatOne": "單曲重複",
      "mute": "靜音",
      "unmute": "取消靜音",
      "share": "複製分享連結",
      "shareCopied": "🔗 分享連結已複製",
      "addToPlaylist": "加入播放清單",
      "playlistLoading": "正在載入播放清單...",
      "playlistEmpty": "找不到可編輯的播放清單。",
      "playlistLoadFailed": "無法載入播放清單。",
      "playlistNoTrack": "只能將 Spotify 曲目加入播放清單。",
      "playlistAdded": "已加入 {playlist}。",
      "playlistAlreadyContains": "{playlist} 已包含這首歌。",
      "playlistChecking": "正在檢查...",
      "playlistAlreadyInList": "已存在",
      "playlistRemove": "刪除",
      "playlistRemoved": "已從 {playlist} 移除。",
      "playlistAddFailed": "無法加入播放清單。",
      "playlistRemoveFailed": "無法從播放清單移除。",
      "playlistTracks": "首"
    },
    "queue": {
      "title": "播放清單",
      "recentlyPlayed": "最近播放",
      "nowPlaying": "正在播放",
      "upNext": "待播清單",
      "empty": "佇列是空的",
      "noRecent": "無最近播放紀錄",
      "recommended": "推薦歌曲"
    },
    "contextType": {
      "playlist": "播放清單",
      "album": "專輯",
      "artist": "藝人",
      "collection": "已按讚的歌曲",
      "station": "電台"
    },
    "menuToggle": "ivLyrics 選單",
    "menuToggleShort": "選單"
  },
  "about": {
    "version": "版本",
    "sourceCode": "原始碼",
    "reportIssue": "回報問題",
    "changelog": "變更日誌",
    "license": "授權條款",
    "credits": "致謝"
  },
  "translationMenu": {
    "none": "無",
    "disabled": "停用",
    "romaji": "羅馬拼音",
    "hiragana": "平假名",
    "katakana": "片假名",
    "furigana": "振假名",
    "romanization": "發音",
    "translation": "翻譯",
    "google": "Google 翻譯",
    "microsoft": "Microsoft 翻譯",
    "geminiRomaji": "發音",
    "geminiKo": "翻譯",
    "romajiGemini": "羅馬拼音 (Gemini)",
    "koGemini": "中文 (Gemini)",
    "simplifiedChinese": "簡體中文",
    "traditionalChineseHK": "繁體中文 (香港)",
    "traditionalChineseTW": "繁體中文 (台灣)",
    "pinyin": "拼音"
  },
  "firstLanguagePrompt": {
    "title": "{language}歌詞",
    "description": "選擇這種語言的歌曲要顯示哪些內容。",
    "original": "僅原文",
    "originalDescription": "僅顯示原文歌詞，不顯示發音或翻譯。",
    "pronunciation": "發音",
    "pronunciationDescription": "顯示原文歌詞和發音標註。",
    "translation": "翻譯",
    "translationDescription": "顯示原文歌詞和翻譯。",
    "both": "發音 + 翻譯",
    "bothDescription": "同時顯示發音標註和翻譯。",
    "notNow": "僅原文",
    "apply": "套用",
    "aiProviderHint": "目前僅啟用了 Bing 和 Google 翻譯。如需更自然、更豐富的翻譯，請在 AI 供應商設定中加入 AI 供應商。",
    "pronunciationAiProviderHint": "只有在 AI 供應商設定中加入 AI 供應商後，才能實際產生發音。"
  },
  "lyricsCacheEditor": {
    "protectEdits": "保護手動編輯",
    "protectEditsHint": "使用相同的歌詞來源和語言重新產生時，即使切換 AI 提供者也會保留已編輯的行。",
    "title": "編輯已儲存的發音 / 翻譯歌詞",
    "unknownTrack": "未知曲目",
    "lineCount": "可編輯行數",
    "close": "關閉",
    "loading": "正在載入已儲存的歌詞...",
    "original": "原文",
    "reference": "參考",
    "cached": "已有快取",
    "empty": "空白",
    "byUnit": "按單位",
    "joined": "合併發音",
    "editAsLine": "按行編輯",
    "editAsLineHint": "刪除按單位的發音，將此行作為整行編輯",
    "cachedByUnit": "已快取 · 按單位 {count} 行",
    "pronunciationPlaceholder": "每行歌詞對應一行",
    "translationPlaceholder": "每行歌詞對應一行",
    "shiftDown": "將此行及以下下移一行",
    "cancel": "取消",
    "saving": "儲存中...",
    "save": "儲存快取",
    "loadFailed": "無法載入已儲存的歌詞。",
    "lineOverflow": "編輯後的行數不能超過原始歌詞行數。",
    "trackMissing": "找不到目前播放中的曲目。",
    "saved": "已更新已儲存的發音與翻譯歌詞。",
    "saveFailed": "無法儲存已儲存的歌詞。",
    "button": "編輯已儲存的發音 / 翻譯歌詞"
  },
  "notifications": {
    "culturalAnnotationsFailed": "無法載入文化背景說明。",
    "languageChanged": "語言已變更，將在重新整理後生效。",
    "settingsSaved": "設定已儲存",
    "settingsReset": "設定已重置",
    "exportSuccess": "匯出成功",
    "importSuccess": "匯入成功",
    "importFailed": "設定匯入失敗",
    "syncDataCleared": "同步資料已刪除",
    "syncDataClearFailed": "同步資料刪除失敗",
    "lyricsCopied": "歌詞已複製到剪貼簿",
    "lyricsCopyFailed": "歌詞複製失敗",
    "translationCopied": "翻譯已複製到剪貼簿",
    "translationCopyFailed": "翻譯複製失敗",
    "secondTranslationCopied": "第二翻譯已複製到剪貼簿",
    "secondTranslationCopyFailed": "第二翻譯複製失敗",
    "installCommandCopied": "安裝指令已複製",
    "copyFailed": "複製失敗",
    "memoryCacheCleared": "記憶體快取已清除",
    "localCacheCleared": "本地快取已全部刪除",
    "localCacheTrackCleared": "目前歌曲的本地快取已刪除",
    "localLyricsDeleted": "已刪除本機歌詞",
    "localKaraokeSyncImported": "已為這首本機歌曲儲存卡拉 OK 同步。",
    "localKaraokeSyncLyricsChanged": "已儲存的歌詞已變更。請重新開啟本機歌詞並再次匯入。",
    "localKaraokeSync": {
      "invalidFile": "請選擇有效的 ivLyrics 卡拉 OK 同步 JSON 檔案。",
      "missingLyrics": "請先儲存相符的本機歌詞。",
      "missingVerification": "缺少歌詞驗證資訊或原始歌曲長度。請重新匯出供本機歌曲使用的檔案。",
      "lyricsMismatch": "歌詞或換行與同步檔案不符。",
      "missingDuration": "無法確認歌曲長度。請播放歌曲後再試一次。",
      "durationMismatch": "兩個錄音的長度相差超過兩秒。請使用同一版本的歌曲。",
      "incomplete": "部分歌詞行或人聲缺少時間標記。",
      "timingOutsideTrack": "部分時間標記超出錄音長度。"
    },
    "noLocalLyricsToDelete": "這首歌沒有儲存的本機歌詞",
    "exportSuccessDesc": "設定檔已儲存。",
    "exportFailed": "設定匯出失敗",
    "importSuccessDesc": "頁面即將重新整理...",
    "dbExportSuccess": "資料庫匯出成功",
    "dbExportSuccessDesc": "資料庫檔案已儲存。",
    "dbExportFailed": "資料庫匯出失敗",
    "dbImportSuccess": "資料庫匯入成功",
    "dbImportSuccessDesc": "頁面即將重新整理...",
    "dbImportFailed": "資料庫匯入失敗",
    "resetSuccess": "重置完成",
    "resetSuccessDesc": "頁面即將重新整理...",
    "resetFailed": "重置失敗",
    "updateCheckFailed": "檢查更新失敗",
    "checkNetworkConnection": "請檢查網路連線",
    "updateAvailable": "有可用的更新",
    "latestVersion": "已是最新版本",
    "noLyricsLoaded": "尚未載入歌詞。",
    "translationRegenerateGeminiOnly": "重新產生翻譯僅適用於 Gemini 翻譯。",
    "regeneratingTranslation": "正在重新產生翻譯...",
    "translationRegenerated": "翻譯已重新產生",
    "culturalAnnotationsRegenerated": "已重新產生文化背景說明。",
    "translationRegenerateFailed": "重新產生翻譯失敗",
    "culturalAnnotationsRegenerateFailed": "無法重新產生文化背景說明。",
    "regeneratingWordDetails": "正在重新產生單字詳情...",
    "wordDetailsRegenerated": "單字詳情已重新產生。",
    "wordDetailsRegenerateFailed": "單字詳情重新產生失敗",
    "lyricsProviderSaved": "已儲存這首歌的歌詞提供者設定。",
    "lyricsProviderSaveFailed": "無法儲存歌詞提供者設定。",
    "translationCacheRemoved": "翻譯快取已移除並重新載入！",
    "translationCacheReset": "已重置 {count} 個翻譯快取項目",
    "tooManyTranslationRequests": "翻譯請求過多，請於 1 分鐘後再試。",
    "requestingPronunciation": "正在請求發音，約需 30 秒",
    "requestingTranslation": "正在請求翻譯，約需 30 秒",
    "shareImageCopied": "圖片已複製到剪貼簿",
    "shareImageDownloaded": "圖片已下載",
    "shareImageShared": "已分享",
    "shareImageFailed": "圖片產生失敗",
    "shareImageNoLyrics": "請選擇要分享的歌詞",
    "noTrackPlaying": "無正在播放的曲目",
    "overlayConnected": "覆蓋已連線",
    "romajiTranslationFailed": "羅馬拼音/發音轉換失敗",
    "koreanTranslationFailed": "翻譯失敗",
    "pinyinLibraryUnavailable": "無法使用拼音函式庫。顯示原文。請允許 jsDelivr 或 unpkg。",
    "conversionSkippedSimplified": "跳過轉換：已是簡體中文",
    "conversionCompleted": "轉換已完成",
    "conversionFailed": "轉換失敗",
    "fileTooLarge": "檔案過大：最大限制為 1MB",
    "noValidLyricsInFile": "檔案中找不到有效的歌詞",
    "lyricsLoadedFromFile": "成功從檔案載入 {types} 歌詞",
    "lyricsLoadedFromLrclib": "已從 LRCLIB 載入歌詞。",
    "lyricsLoadFailed": "歌詞載入失敗：錯誤的檔案格式",
    "fileReadFailed": "檔案讀取失敗：檔案可能已損毀"
  },
  "misc": {
    "and": "及",
    "or": "或",
    "enabled": "已啟用",
    "disabled": "已停用",
    "default": "預設",
    "custom": "自訂",
    "none": "無",
    "auto": "自動",
    "manual": "手動",
    "on": "開",
    "off": "關",
    "yes": "是",
    "no": "否",
    "items": "個",
    "seconds": "秒",
    "minutes": "分",
    "lyricsProvider": "歌詞提供者",
    "syncContributor": "同步貢獻者",
    "seekToTime": "跳至 {time}"
  },
  "creatorProfile": {
    "title": "同步製作者",
    "anonymous": "匿名",
    "openProfile": "個人資料頁",
    "loading": "正在載入製作者資料...",
    "loadFailed": "無法載入製作者資料。",
    "back": "返回",
    "contributions": "已新增的同步歌詞",
    "tracks": "同步歌詞數",
    "points": "貢獻積分",
    "pointsShort": "分",
    "typeLine": "行",
    "typeWord": "詞",
    "typeCharacter": "字元",
    "typeMixed": "混合",
    "typeUnknown": "舊版同步",
    "likes": "喜歡",
    "like": "喜歡",
    "liked": "已喜歡",
    "likeActionFailed": "更新製作者喜歡失敗。",
    "likeLoginRequired": "要為製作者按喜歡需要先登入 Discord。",
    "addGreeting": "新增問候語",
    "editGreeting": "編輯問候語",
    "saveGreeting": "儲存",
    "cancelGreeting": "取消",
    "greetingPlaceholder": "寫一句要顯示在個人資料上的問候語。",
    "greetingLoginRequired": "需要登入 Discord 才能編輯創作者資料。",
    "greetingSaveFailed": "無法儲存問候語。",
    "greetingTranslateFailed": "無法翻譯問候語。",
    "greetingSaveSuccess": "問候語已儲存。",
    "ownProfile": "這是你的個人資料。",
    "loadMore": "載入更多",
    "loadingMore": "正在載入更多...",
    "noContributions": "還沒有新增任何同步歌詞。",
    "unknownTrack": "未知歌曲",
    "updated": "更新",
    "topArtists": "藝人登錄排行",
    "artistGroups": "藝人數",
    "noArtistStats": "尚無藝人統計。",
    "clearArtistFilter": "清除藝人篩選",
    "filteredArtist": "目前篩選的藝人",
    "supporter": "支持者",
    "monthlySupporter": "每月支持者",
    "nicknameStyle": "暱稱樣式",
    "nicknameStyleDesc": "此顏色將用於歌詞下方同步創作者署名中的暱稱。",
    "solid": "純色",
    "gradient": "漸層",
    "solidColor": "純色",
    "gradientStart": "起始顏色",
    "gradientEnd": "結束顏色",
    "gradientAngle": "漸層角度",
    "decorationPreview": "預覽",
    "saveDecoration": "儲存顏色",
    "resetDecoration": "恢復預設",
    "refreshSupportRole": "重新整理支持者身分組",
    "supportRoleNotFound": "找不到支持者身分組。請在 Discord 身分組指派後重新整理。",
    "monthlyOnlyGradient": "漸層僅供每月支持者使用。",
    "decorationSaved": "暱稱顏色已儲存。",
    "decorationReset": "暱稱顏色已重設。",
    "decorationSaveFailed": "無法儲存暱稱顏色。",
    "supportRoleRefreshFailed": "無法重新整理支持者身分組。"
  },
  "settingsAdvanced": {
    "patchNotes": {
      "empty": "沒有更新日誌。"
    },
    "donate": {
      "title": "請開發者喝杯咖啡",
      "button": "贊助",
      "fairyTitle": "在 Fairy 上贊助 ivLyrics（僅限韓國）"
    },
    "multiVocalColors": {
      "title": "多聲部顏色",
      "subtitle": "自訂男聲、女聲與合唱聲部顏色。",
      "description": "為每個多聲部演唱者選擇歌詞顏色。",
      "maleGroup": "男聲",
      "femaleGroup": "女聲",
      "duetGroup": "合唱",
      "useCreatorColors": {
        "label": "使用同步製作者的自訂顏色",
        "desc": "使用同步製作者嵌入資料的聲部顏色。關閉後，CUSTOM 聲部將使用製作者選擇的備用顏色。"
      },
      "reset": "重設顏色",
      "resetDone": "多聲部顏色已重設。",
      "invalidColor": "請輸入有效的 HEX 顏色。"
    },
    "performance": {
      "rendering": {
        "title": "渲染幀率",
        "subtitle": "限制歌詞更新頻率，以降低 GPU 與 CPU 負載。"
      },
      "frameRate": {
        "label": "歌詞幀率",
        "desc": "控制同步歌詞與卡拉 OK 歌詞每秒更新的次數。較低數值可降低負載，較高數值較流暢。",
        "unit": " FPS"
      },
      "textEffects": {
        "label": "文字效果",
        "desc": "播放抖動、呼吸、發光、故障等卡拉 OK 文字效果動畫。"
      },
      "visualCost": {
        "title": "視覺負載",
        "subtitle": "快速調整可能增加 GPU 工作量的效果。"
      },
      "backgroundWork": {
        "title": "背景工作",
        "subtitle": "控制可能增加 CPU、網路或磁碟活動的預先載入。"
      }
    },
    "syncMode": {
      "title": "同步模式",
      "subtitle": "精簡同步模式的顯示選項",
      "linesBefore": {
        "label": "顯示行數 (之前)",
        "desc": "目前播放歌詞之前要顯示的行數"
      },
      "linesAfter": {
        "label": "顯示行數 (之後)",
        "desc": "目前播放歌詞之後要顯示的行數"
      },
      "anchorPosition": {
        "label": "目前歌詞位置",
        "desc": "設定正在播放的歌詞距歌詞區域頂端的百分比位置。50% 為置中。"
      },
      "fadeoutBlur": {
        "label": "淡出模糊效果",
        "desc": "對非使用中的歌詞套用模糊效果"
      },
      "highlightMode": {
        "label": "突顯模式",
        "desc": "僅亮顯目前演唱的歌詞，其餘部分調暗顯示"
      },
      "highlightIntensity": {
        "label": "突顯強度",
        "desc": "調整非使用中歌詞的透明度 (越低越暗)"
      }
    },
    "instrumentalTrack": {
      "title": "純音樂曲目",
      "visual": {
        "label": "曲目視覺效果",
        "desc": "選擇確認整首曲目為純音樂時歌詞區域顯示的內容。",
        "options": {
          "wave": "波浪動畫",
          "label": "純音樂標籤",
          "hidden": "隱藏"
        }
      }
    },
    "instrumentalBreak": {
      "title": "器樂段標記",
      "subtitle": "用圖示取代較長的空白或僅含音符的歌詞段",
      "keepPreviousLyrics": {
        "label": "間奏時保留先前歌詞",
        "desc": "間奏期間仍顯示設定行數的先前歌詞。先前顯示行數為0時不顯示。"
      },
      "autoDetect": {
        "label": "自動偵測間奏空檔",
        "desc": "卡拉 OK 歌詞行結束後，如果到下一行之間有較長空檔，會自動顯示間奏標記。"
      },
      "icon": {
        "label": "圖示樣式",
        "desc": "選擇在超過 0.5 秒的空白/音符歌詞段中顯示的動畫",
        "options": {
          "equalizer": "01 等化器",
          "dotWave": "02 點波",
          "ripples": "03 漣漪",
          "orbit": "04 軌道",
          "diamonds": "05 菱形",
          "scan": "06 掃描",
          "arcs": "07 弧線",
          "signal": "08 訊號",
          "pulseDot": "09 脈衝點",
          "stack": "10 堆疊",
          "spark": "11 火花",
          "splitBars": "12 分段條",
          "metronome": "13 節拍器",
          "vinyl": "14 黑膠",
          "beat": "15 節拍",
          "reels": "16 捲軸",
          "triangle": "17 三角形",
          "morph": "18 變形",
          "strings": "19 弦線",
          "piano": "20 鋼琴",
          "bloom": "21 綻放",
          "speaker": "22 喇叭",
          "crossfade": "23 交叉淡化"
        }
      },
      "showLabel": {
        "label": "顯示文字標籤",
        "desc": "根據歌詞位置在圖示旁顯示前奏、間奏或尾奏"
      },
      "labelStyle": {
        "fontFamily": {
          "label": "文字標籤字體",
          "desc": "選擇前奏、間奏或尾奏標籤使用的字體"
        },
        "fontSize": {
          "label": "文字標籤大小",
          "desc": "文字標籤的字體大小"
        },
        "fontWeight": {
          "label": "文字標籤字重",
          "desc": "文字標籤的字體粗細"
        },
        "opacity": {
          "label": "文字標籤不透明度",
          "desc": "文字標籤的不透明度"
        }
      },
      "speed": {
        "label": "動畫速度",
        "desc": "調整圖示動畫速度"
      },
      "labels": {
        "prelude": "前奏",
        "break": "間奏",
        "postlude": "尾奏"
      }
    },
    "livePreview": {
      "title": "即時預覽",
      "subtitle": "即時確認設定的樣式",
      "sampleText": "這裡是歌詞範例",
      "sampleTextMixed": "這裡 Lyric あります",
      "sampleTextPhonetic": "這 裡 是 發 音"
    },
    "originalStyle": {
      "title": "原文樣式",
      "subtitle": "歌詞原文的字型設定",
      "fontFamily": "字型家族",
      "fontFamilyDesc": "選擇套用於原文歌詞的字型。若輸入多個字型請用逗號(,)分隔，將依序套用。",
      "fontSize": {
        "label": "字型大小",
        "desc": "原文歌詞的字型大小 (px)"
      },
      "fontWeight": {
        "label": "字型粗細",
        "desc": "原文歌詞的字型粗細"
      },
      "opacity": {
        "label": "不透明度",
        "desc": "原文歌詞的不透明度 (0-100%)"
      },
      "letterSpacing": {
        "label": "字元間距",
        "desc": "原文歌詞的字元之間距離 (px)"
      }
    },
    "pronunciationStyle": {
      "title": "發音樣式",
      "subtitle": "羅馬拼音等發音標記的字型設定",
      "fontFamily": "字型家族",
      "fontFamilyDesc": "選擇套用於發音標記的字型。若輸入多個字型請用逗號(,)分隔，將依序套用。",
      "fontSize": {
        "label": "字型大小",
        "desc": "發音標記的字型大小 (px)"
      },
      "fontWeight": {
        "label": "字型粗細",
        "desc": "發音標記的字型粗細"
      },
      "opacity": {
        "label": "不透明度",
        "desc": "發音標記的不透明度 (0-100%)"
      },
      "gap": {
        "label": "與原文間距",
        "desc": "原文與發音標記之間的留白"
      },
      "letterSpacing": {
        "label": "字元間距",
        "desc": "發音標記的字元之間距離 (px)"
      },
      "hyphenReplace": {
        "label": "連字號(-) 處理",
        "desc": "選擇如何顯示發音中的連字號(-) (例如: Tah-shee-kah → Tah shee kah 或 Tahsheekah)",
        "options": {
          "keep": "保留 (Tah-shee-kah)",
          "space": "替換為空格 (Tah shee kah)",
          "remove": "移除 (Tahsheekah)"
        }
      }
    },
    "translationStyle": {
      "title": "翻譯樣式",
      "subtitle": "翻譯歌詞的字型設定",
      "fontFamily": "字型家族",
      "fontFamilyDesc": "選擇套用於翻譯歌詞的字型。若輸入多個字型請用逗號(,)分隔，將依序套用。",
      "fontSize": {
        "label": "字型大小",
        "desc": "翻譯歌詞的字型大小 (px)"
      },
      "fontWeight": {
        "label": "字型粗細",
        "desc": "翻譯歌詞的字型粗細"
      },
      "opacity": {
        "label": "不透明度",
        "desc": "翻譯歌詞的不透明度 (0-100%)"
      },
      "gap": {
        "label": "與發音間距",
        "desc": "發音標記與翻譯文之間的留白 (px)"
      },
      "letterSpacing": {
        "label": "字元間距",
        "desc": "翻譯歌詞的字元之間距離 (px)"
      }
    },
    "furiganaStyle": {
      "title": "振假名樣式",
      "subtitle": "顯示於日文漢字上方的讀音(振假名)設定",
      "fontSize": {
        "label": "字型大小",
        "desc": "振假名的字型大小 (px)"
      },
      "fontWeight": {
        "label": "字型粗細",
        "desc": "振假名的字型粗細"
      },
      "opacity": {
        "label": "不透明度",
        "desc": "振假名的不透明度 (0-100%)"
      },
      "spacing": {
        "label": "間距",
        "desc": "振假名與漢字之間的留白 (px)"
      }
    },
    "textOutline": {
      "width": {
        "label": "文字描邊粗細",
        "desc": "字元外側可見描邊的粗細 (px)"
      },
      "color": {
        "label": "文字描邊顏色",
        "desc": "文字描邊的顏色（HEX 色碼）"
      }
    },
    "textShadow": {
      "title": "文字陰影",
      "subtitle": "提升可讀性的陰影效果",
      "enabled": {
        "label": "陰影效果",
        "desc": "為歌詞文字套用陰影效果"
      },
      "color": {
        "label": "陰影顏色",
        "desc": "陰影的顏色 (HEX 代碼)"
      },
      "opacity": {
        "label": "陰影不透明度",
        "desc": "陰影的不透明度 (0-100%)"
      },
      "blur": {
        "label": "模糊強度",
        "desc": "陰影的模糊程度"
      }
    },
    "playback": {
      "title": "播放動作",
      "subtitle": "播放相關功能設定",
      "replaceButton": {
        "label": "替換歌詞按鈕",
        "info": "將 Spotify 預設的歌詞按鈕替換為 ivLyrics"
      },
      "replaceFullscreenButton": {
        "label": "替換全螢幕按鈕",
        "info": "將 Spotify 預設的全螢幕按鈕替換為 ivLyrics 全螢幕"
      },
      "trackSyncShortcuts": {
        "decrease": {
          "label": "將目前歌曲的歌詞延後 100 毫秒",
          "info": "將目前歌曲的歌詞延後 100 毫秒. 可在歌詞頁面或全螢幕使用。預設快捷鍵: Shift+, (<)."
        },
        "increase": {
          "label": "將目前歌曲的歌詞提前 100 毫秒",
          "info": "將目前歌曲的歌詞提前 100 毫秒. 可在歌詞頁面或全螢幕使用。預設快捷鍵: Shift+. (>)."
        },
        "conflict": "此快捷鍵已被使用。請選擇其他快捷鍵。"
      },
      "quickSyncControls": {
        "label": "顯示曲目快速同步控制項",
        "info": "在歌詞頁面與全螢幕模式左下角顯示目前曲目的同步偏移控制項。隱藏後，仍可透過右側選單中的「歌詞同步調整」使用。"
      },
      "seekFadeCompensation": {
        "label": "點擊歌詞行時稍早開始",
        "info": "Spotify 在跳轉後會淡入音訊，可能導致第一個音節聽不清楚。啟用後，點擊歌詞行會跳轉到該行開始前 0.3 秒。"
      },
      "fullscreenShortcut": {
        "label": "全螢幕快速鍵",
        "desc": "進入歌詞全螢幕模式的鍵盤快速鍵"
      }
    },
    "nowPlayingPanel": {
      "title": "NowPlaying 面板歌詞",
      "subtitle": "右側「正在播放」面板的歌詞顯示設定",
      "enabled": {
        "label": "啟用面板歌詞",
        "desc": "在「正在播放」面板中顯示目前歌詞"
      },
      "fontScale": {
        "label": "整體字型大小倍率",
        "desc": "面板歌詞的整體大小比例 (50%-200%)"
      },
      "fontFamily": {
        "label": "預設字型",
        "desc": "面板歌詞使用的預設字型 (未個別設定字型時套用)"
      },
      "originalFont": {
        "label": "原文字型",
        "desc": "原文歌詞使用的字型 (若留空則使用預設字型，可用逗號指定多個)"
      },
      "phoneticFont": {
        "label": "發音字型",
        "desc": "發音(羅馬拼音等)使用的字型 (若留空則使用預設字型，可用逗號指定多個)"
      },
      "translationFont": {
        "label": "翻譯字型",
        "desc": "翻譯歌詞使用的字型 (若留空則使用預設字型，可用逗號指定多個)"
      },
      "originalSize": {
        "label": "原文字型大小",
        "desc": "原文歌詞的預設字型大小 (px)"
      },
      "phoneticSize": {
        "label": "發音字型大小",
        "desc": "發音(羅馬拼音等)的預設字型大小 (px)"
      },
      "translationSize": {
        "label": "翻譯字型大小",
        "desc": "翻譯歌詞的預設字型大小 (px)"
      },
      "preview": "預覽",
      "background": {
        "title": "背景",
        "subtitle": "面板背景樣式設定",
        "type": {
          "label": "背景類型",
          "desc": "選擇背景樣式",
          "album": "專輯顏色",
          "gradient": "自訂漸層",
          "custom": "純色",
          "transparent": "透明"
        },
        "color": {
          "label": "背景顏色",
          "desc": "自訂背景顏色"
        },
        "gradient1": {
          "label": "漸層顏色 1",
          "desc": "第一個漸層顏色"
        },
        "gradient2": {
          "label": "漸層顏色 2",
          "desc": "第二個漸層顏色"
        },
        "opacity": {
          "label": "背景不透明度",
          "desc": "背景不透明度 (0%=透明, 100%=不透明)"
        }
      },
      "border": {
        "title": "邊框",
        "subtitle": "面板邊框樣式設定",
        "enabled": {
          "label": "啟用邊框",
          "desc": "在面板周圍顯示邊框"
        },
        "color": {
          "label": "邊框顏色",
          "desc": "邊框顏色"
        },
        "opacity": {
          "label": "邊框不透明度",
          "desc": "邊框不透明度 (0%=透明, 100%=不透明)"
        }
      }
    },
    "karaokeMode": {
      "title": "卡拉OK 模式",
      "subtitle": "卡拉OK 風格歌詞顯示",
      "enabled": {
        "label": "使用卡拉OK 模式",
        "desc": "在支援卡拉OK歌詞的歌曲中使用卡拉OK分頁。若停用將固定於同步分頁"
      },
      "bounce": {
        "label": "文字彈跳效果",
        "desc": "在卡拉OK模式中，為目前演唱的文字套用彈跳動畫"
      },
      "lineTransition": {
        "label": "行切換動畫",
        "desc": "恢復目前歌詞行變更時的行移動效果。可能會增加 GPU 使用量。"
      },
      "spotifyFakeKaraoke": {
        "label": "虛擬卡拉OK",
        "desc": "當歌詞只提供逐行同步時間時，會根據 Spotify audio analysis 合成卡拉OK時間。當信心度較高時，韓文、日文與中文的行會被切分得更細。"
      },
      "pseudoKaraokeRenderAdvance": {
        "label": "虛擬卡拉OK渲染提前量",
        "desc": "僅對虛擬卡拉OK套用渲染時序偏移。數值越大，高亮推進越早。"
      },
      "motionStyle": {
        "label": "卡拉OK動態風格",
        "desc": "經典保留細微的彈跳效果。表現力使用彈簧物理：正在演唱的詞會放大、上浮並發光，尚未演唱的詞會略微縮小，長音會逐字動畫。",
        "options": {
          "classic": "經典",
          "expressive": "表現力"
        }
      },
      "syncedPronunciation": {
        "label": "使用同步發音",
        "desc": "依演唱的每個詞或字的時間取得卡拉OK歌詞的發音。開啟後可使用發音優先模式與發音卡拉OK填色。關閉時，發音會以整行純文字更快取得。"
      },
      "pronunciationFill": {
        "label": "發音卡拉OK填色",
        "desc": "即使關閉發音優先模式，原文下方的發音也會隨演唱時間像卡拉OK一樣填色。AI 會依單字或字元的時間拆分發音。不會套用彈跳、發光等其他效果。"
      }
    },
    "prefetch": {
      "title": "預先載入下一首",
      "subtitle": "預先載入下一首歌曲的元素以減少切換延遲",
      "enabled": {
        "label": "預先載入翻譯/發音",
        "desc": "預先請求下一首歌曲的翻譯和發音轉換"
      },
      "videoEnabled": {
        "label": "預先載入影片背景",
        "desc": "預先取得下一首歌曲的影片背景資訊"
      },
      "wordDetailsEnabled": {
        "label": "預先載入單字詳情",
        "desc": "為逐字卡拉OK預先取得每個單字的讀音與翻譯"
      }
    },
    "communitySync": {
      "title": "社群同步",
      "subtitle": "與其他使用者分享歌詞同步偏移量",
      "enabled": {
        "label": "使用社群同步",
        "desc": "使用社群分享的同步偏移量"
      },
      "autoApply": {
        "label": "自動套用",
        "desc": "若信賴度足夠，自動套用社群偏移量"
      },
      "autoSubmit": {
        "label": "自動提交",
        "desc": "變更同步偏移量時，自動分享至社群"
      },
      "minConfidence": {
        "label": "最低信賴度",
        "desc": "自動套用所需的最低信賴度 (0.0 ~ 1.0)。信賴度根據提交數量與偏移值的一致性計算。數值越高代表有更多使用者提交了相似的偏移量"
      }
    },
    "cacheManagement": {
      "title": "快取管理",
      "subtitle": "管理已儲存的資料",
      "memoryCache": {
        "label": "清除記憶體快取",
        "desc": "載入的歌詞會暫存於記憶體以供快速重新載入。無需重啟 Spotify 即可清空記憶體快取",
        "button": "清空快取"
      },
      "localCache": {
        "label": "管理本地快取 (IndexedDB)",
        "desc": "歌詞、翻譯、發音等儲存於本地，以減少重複聆聽時的 API 呼叫",
        "clearAll": "全部刪除",
        "clearCurrent": "刪除目前歌曲",
        "stats": "歌詞: {lyrics} 則, 翻譯: {translations} 則, 詮釋資料: {metadata} 筆"
      },
      "openDb": {
        "label": "OpenDB 索引快取",
        "desc": "用於尋找具有 sync-data 的歌詞提供者的 base + delta 索引。",
        "versionSummary": "基準 {baseDate} + 增量 {deltaCount} 筆",
        "coverageSummary": "ISRC {isrcCount} 筆 · 提供者 {providerCount} 個",
        "notDownloaded": "尚未下載索引。",
        "lastChecked": "上次檢查",
        "justNow": "剛剛",
        "stale": "離線 · 正在使用現有快取",
        "update": "重新取得 base + delta",
        "updating": "正在更新…",
        "unavailable": "OpenDB 快取服務無法使用。",
        "updateSuccess": "已重新下載 OpenDB 的 base 與 delta 檔案。",
        "updateFailed": "無法更新 OpenDB，已保留現有快取。",
        "updateFailedNoCache": "無法更新 OpenDB，且沒有可用的現有快取。"
      }
    },
    "languageDetection": {
      "title": "語言偵測",
      "subtitle": "用於文字轉換的語言偵測設定",
      "furigana": {
        "label": "日文漢字顯示振假名",
        "desc": "在日文歌詞的漢字(Kanji)上方顯示平假名讀音"
      },
      "japaneseThreshold": {
        "label": "日文偵測閾值",
        "desc": "根據歌詞中假名文字的比例偵測日文。數值越高偵測越嚴格 (百分比)"
      },
      "chineseThreshold": {
        "label": "中文偵測閾值",
        "desc": "根據繁體字與簡體字的比例偵測中文種類。數值越高偵測越嚴格 (百分比)"
      }
    },
    "apiKeys": {
      "subtitle": "用於外部服務連動的 API 金鑰"
    },
    "exportImport": {
      "title": "匯出/匯入設定",
      "subtitle": "將設定移轉至其他裝置",
      "export": {
        "label": "匯出設定",
        "button": "匯出",
        "processing": "正在匯出..."
      },
      "import": {
        "label": "匯入設定",
        "button": "匯入",
        "processing": "正在匯入...",
        "confirm": "將匯入 {count} 項設定並取代目前的設定。是否繼續？"
      }
    },
    "cloudSync": {
      "title": "雲端設定同步",
      "subtitle": "每月支持者可在多台電腦之間同步設定。",
      "platform": "電腦設定",
      "checking": "正在檢查雲端設定…",
      "loginRequired": "請使用 Discord 登入以使用雲端同步。",
      "monthlyRequired": "雲端同步僅限每月支持者使用。",
      "empty": "雲端尚未儲存電腦設定。",
      "remoteFound": "可使用雲端修訂版 {revision}。",
      "notSaved": "尚未儲存",
      "updatedAt": "更新於 {date}",
      "upload": "上傳目前設定",
      "uploading": "正在上傳…",
      "uploaded": "電腦設定已上傳為修訂版 {revision}。",
      "download": "套用雲端設定",
      "downloading": "正在套用…",
      "downloaded": "已套用雲端電腦設定。正在重新載入 ivLyrics…",
      "refresh": "重新整理",
      "delete": "刪除雲端資料",
      "deleting": "正在刪除…",
      "deleted": "已刪除雲端電腦設定。",
      "confirmDownload": "套用雲端電腦設定並重新載入 ivLyrics？",
      "confirmDelete": "永久刪除雲端電腦設定？",
      "conflict": "雲端設定已在其他裝置上變更。請重新整理後再上傳。",
      "failed": "雲端同步失敗：{error}",
      "excluded": "API 金鑰、帳戶權杖、快取、預設、單曲偏移量和本機歌詞僅保留在此裝置上。",
    },
    "settingsPresets": {
      "title": "設定預設",
      "subtitle": "儲存目前的設定組合，並一次套用。",
      "nameLabel": "預設名稱",
      "namePlaceholder": "例如：專注模式",
      "saveCurrent": "儲存目前設定",
      "savedPresets": "已儲存的預設",
      "empty": "尚未儲存任何預設。",
      "apply": "套用",
      "delete": "刪除",
      "saved": "已儲存預設「{name}」。",
      "saveFailed": "儲存預設失敗。",
      "applied": "已套用預設「{name}」。",
      "applyFailed": "套用預設失敗。",
      "deleted": "已刪除預設「{name}」。",
      "deleteFailed": "刪除預設失敗。",
      "nameRequired": "請輸入預設名稱。",
      "confirmApply": "套用預設「{name}」並重新載入頁面？",
      "confirmDelete": "刪除預設「{name}」？",
      "confirmOverwrite": "名為「{name}」的預設已存在。要覆寫嗎？",
      "settingsCount": "{count} 項設定",
      "updatedAt": "更新於 {date}",
      "excludedSecrets": "會儲存目前外觀與行為設定。API 金鑰會被排除。"
    },
    "dbExportImport": {
      "title": "匯出/匯入資料庫",
      "subtitle": "轉移翻譯、歌詞快取等所有資料",
      "export": {
        "label": "匯出資料庫",
        "button": "匯出",
        "processing": "匯出中..."
      },
      "import": {
        "label": "匯入資料庫",
        "button": "匯入",
        "processing": "匯入中...",
        "confirm": "所有現有資料庫資料將被覆蓋。是否繼續？"
      }
    },
    "resetSettings": {
      "title": "重置設定",
      "subtitle": "將所有設定還原為預設值",
      "reset": {
        "label": "重置所有設定",
        "desc": "將所有設定還原為預設值。此動作無法復原",
        "button": "重置",
        "confirm": "確定要重置所有設定嗎？\n\n此動作無法復原，所有設定將還原為預設值。\n\n若要繼續請點擊「確認」。",
        "processing": "重置中..."
      }
    },
    "fullscreenMode": {
      "title": "全螢幕基本設定",
      "subtitle": "設定全螢幕模式的基本動作",
      "shortcut": {
        "desc": "全螢幕快速鍵",
        "info": "設定切換全螢幕模式的鍵盤快速鍵"
      },
      "toggleTvModeKey": {
        "desc": "TV 模式切換快速鍵",
        "info": "僅在全螢幕模式下運作。切換 TV 模式與一般模式"
      },
      "tvMode": {
        "desc": "使用 TV 模式",
        "info": "在左下角顯示專輯封面與曲目資訊，歌詞則使用全畫面"
      },
      "tvModeAlbumSize": {
        "desc": "專輯大小",
        "info": "設定 TV 模式下的專輯封面大小 (像素)"
      },
      "splitView": {
        "desc": "分割版面配置",
        "info": "全螢幕時左側顯示專輯封面，右側顯示歌詞"
      },
      "invertPosition": {
        "desc": "反轉專輯/歌詞位置",
        "info": "交換專輯與歌詞的位置 (左右 ↔ 右左，直式模式下為上下 ↔ 下上)"
      },
      "showAlbumArt": {
        "desc": "顯示專輯封面",
        "info": "在全螢幕左側面板顯示專輯封面"
      },
      "showTrackInfo": {
        "desc": "顯示曲目資訊",
        "info": "在全螢幕顯示曲名與藝人"
      },
      "trimTitle": {
        "desc": "簡短標題顯示",
        "info": "從曲名移除 (Remaster), [feat. xxx] 等附加資訊，使其顯示更簡潔"
      },
      "translateMetadata": {
        "desc": "翻譯標題/藝人",
        "info": "翻譯並顯示外語曲名與藝人名稱"
      },
      "translateMetadataMode": {
        "desc": "翻譯顯示方式",
        "info": "選擇如何顯示標題與藝人",
        "options": {
          "all": "全部顯示 (原文 + 翻譯 + 發音)",
          "translated": "僅顯示翻譯 (若無則顯示原文)",
          "romanized": "僅顯示發音 (若無則顯示原文)",
          "originalTranslated": "原文 + 翻譯",
          "originalRomanized": "原文 + 發音"
        }
      },
      "infoGap": {
        "desc": "專輯封面間距",
        "info": "調整專輯封面與控制項/資訊之間的間距 (像素)"
      },
      "centerWhenNoLyrics": {
        "desc": "無歌詞時專輯居中",
        "info": "無歌詞或載入中時，將專輯封面置於畫面中央"
      },
      "twoColumnLayout": {
        "desc": "使用雙欄版面配置"
      },
      "browserFullscreen": {
        "desc": "使用 Spotify 全螢幕",
        "info": "進入全螢幕模式時，將 Spotify 切換至全螢幕以填滿顯示器"
      },
      "pageUiOnly": {
        "desc": "僅在歌詞頁面使用全螢幕 UI",
        "info": "不覆蓋整個 Spotify 視窗，而是在歌詞頁面內顯示全螢幕版面。"
      },
      "separateButtons": {
        "desc": "分開顯示全螢幕按鈕",
        "info": "在工具列中再加入一個全螢幕按鈕。原本的按鈕依目前設定開啟，新按鈕則以另一種方式（歌詞頁面內或整個顯示器）開啟。"
      },
      "hideOverlay": {
        "desc": "在 ivLyrics 全螢幕時隱藏覆蓋層",
        "info": "ivLyrics 全螢幕開啟時向覆蓋層應用程式傳送暫停播放狀態，讓桌面覆蓋歌詞自動淡出"
      }
    },
    "normalMode": {
      "title": "一般模式版面配置",
      "subtitle": "設定一般全螢幕模式的版面配置 (非 TV 模式時)",
      "showAlbumName": {
        "desc": "顯示專輯名稱",
        "info": "在曲名與藝人下方顯示專輯名稱"
      }
    },
    "tvMode": {
      "title": "TV 模式設定",
      "subtitle": "設定 TV 模式下的顯示選項",
      "showAlbumName": {
        "desc": "顯示專輯名稱",
        "info": "TV 模式下在藝人下方顯示專輯名稱"
      },
      "showControls": {
        "desc": "顯示控制按鈕",
        "info": "TV 模式下顯示播放/暫停、上一首/下一首等控制按鈕"
      },
      "showProgress": {
        "desc": "顯示播放進度條",
        "info": "TV 模式下顯示歌曲播放位置與時間的進度條"
      }
    },
    "metadataDisplay": {
      "title": "標題/藝人顯示",
      "subtitle": "設定曲名與藝人的顯示方式"
    },
    "fullscreenStyle": {
      "title": "全螢幕樣式",
      "subtitle": "全螢幕模式的視覺元素設定",
      "albumSize": {
        "desc": "專輯封面大小",
        "info": "設定全螢幕下的專輯封面最大尺寸 (100-500px)"
      },
      "albumRadius": {
        "desc": "專輯封面圓角",
        "info": "設定專輯封面的邊角圓滑度 (0-50px)"
      },
      "titleFontSize": {
        "desc": "標題字型大小",
        "info": "設定全螢幕下的曲名字型大小 (24-72px)"
      },
      "artistFontSize": {
        "desc": "藝人字型大小",
        "info": "設定全螢幕下的藝人名字型大小 (14-36px)"
      },
      "lyricsRightMargin": {
        "desc": "歌詞右側邊距",
        "info": "設定全螢幕下歌詞區域的右側邊距。防止居中對齊時歌詞偏向右側 (0-300px)"
      }
    },
    "fullscreenUI": {
      "title": "全螢幕 UI 元素",
      "subtitle": "設定全螢幕顯示的額外 UI 元素",
      "showClock": {
        "desc": "顯示時鐘",
        "info": "在畫面右上角顯示目前時間"
      },
      "clockSize": {
        "desc": "時鐘大小",
        "info": "設定時鐘文字的大小 (24-72px)"
      },
      "showContext": {
        "desc": "顯示播放情境",
        "info": "在左下角顯示目前播放的播放清單/專輯資訊"
      },
      "showContextImage": {
        "desc": "顯示情境圖片",
        "info": "一同顯示播放清單/專輯的縮圖"
      },
      "showNextTrack": {
        "desc": "下一首預覽",
        "info": "歌曲結束前在右上角顯示下一首歌曲資訊 (音樂節目風格)"
      },
      "nextTrackTime": {
        "desc": "下一首顯示時間",
        "info": "設定歌曲結束前幾秒開始顯示下一首 (5-30秒)",
        "unit": "秒"
      },
      "showControls": {
        "desc": "顯示播放器控制",
        "info": "顯示播放/暫停、上一首/下一首、隨機、重複、按讚按鈕"
      },
      "showVolume": {
        "desc": "顯示音量控制",
        "info": "在播放器控制中顯示音量調節滑桿"
      },
      "showProgressBar": {
        "desc": "顯示播放進度條",
        "info": "顯示歌曲的目前播放位置與總時間的進度條"
      },
      "showLyricsProgress": {
        "desc": "顯示歌詞進度",
        "info": "顯示目前歌詞行號與總歌詞行數"
      },
      "showQueue": {
        "desc": "顯示佇列面板",
        "info": "滑鼠移至畫面右側時顯示播放佇列"
      },
      "showSmartShuffleBadge": {
        "desc": "顯示智慧隨機播放標籤",
        "info": "在目前歌曲、下一首歌曲和佇列中標示由智慧隨機播放加入的歌曲"
      }
    },
    "controllerStyle": {
      "title": "歌曲控制",
      "subtitle": "選擇要顯示的歌曲控制項，並自訂其外觀。",
      "buttonSize": {
        "desc": "控制按鈕大小",
        "info": "設定播放、上一首/下一首等按鈕的大小 (28-48px)"
      },
      "background": {
        "desc": "控制器背景",
        "info": "為控制器添加半透明背景"
      }
    },
    "autoHide": {
      "title": "自動隱藏",
      "subtitle": "滑鼠閒置時自動隱藏 UI 設定",
      "enabled": {
        "info": "若不移動滑鼠，控制器與資訊將自動隱藏",
        "desc": "UI 自動隱藏"
      },
      "delay": {
        "desc": "自動隱藏延遲",
        "info": "滑鼠閒置後至 UI 隱藏前的時間 (1-10秒)"
      }
    },
    "tmiStyle": {
      "title": "TMI 樣式",
      "subtitle": "點擊專輯封面時顯示的 TMI 視窗樣式設定",
      "fontSize": {
        "desc": "TMI 字型大小",
        "info": "調整 TMI 視窗的整體字型大小 (80-150%)"
      }
    },
    "aboutTab": {
      "account": {
        "loginRequired": "需要登入 Discord。",
        "checking": "正在檢查帳戶資訊...",
        "title": "帳戶連動",
        "subtitle": "與你的 Discord 帳戶連動",
        "description": "基於 Discord 的 ivLyrics 貢獻帳戶",
        "info": "使用 Discord 登入以管理創作者資料。未經所有權驗證，既有的匿名貢獻不會自動移轉。",
        "loginButton": "使用 Discord 登入",
        "loading": "正在載入帳戶資訊...",
        "linked": "已連動",
        "linkedAt": "連動時間",
        "lastSync": "最近登入",
        "manageAccount": "切換帳戶",
        "refresh": "重新整理",
        "loggingIn": "正在開啟瀏覽器...",
        "startHint": "請在瀏覽器中完成 Discord 登入流程。",
        "failed": "Discord 登入失敗。",
        "loadFailed": "無法載入帳戶資訊。",
        "discordLoginSuccess": "Discord 帳戶已成功連動。",
        "logout": "登出",
        "logoutFailed": "無法從 Discord 登出。",
        "logoutSuccess": "已登出 Discord，並產生新的 user_hash。",
        "nickname": {
          "label": "暱稱",
          "enter": "請輸入暱稱。",
          "changed": "暱稱已變更。",
          "failed": "變更失敗",
          "error": "發生錯誤",
          "placeholder": "輸入暱稱",
          "none": "無暱稱",
          "saving": "儲存中...",
          "save": "儲存",
          "change": "變更"
        },
        "creatorPrivacy": {
          "title": "隱藏個人檔案",
          "description": "即使設為私人，您的資料仍會保留在貢獻者清單中，但姓名、頭像和個人檔案連結將會隱藏。",
          "public": "公開",
          "private": "私人",
          "loading": "正在載入隱私設定...",
          "loadFailed": "無法載入創作者個人檔案隱私設定。",
          "saveFailed": "無法更新創作者個人檔案隱私設定。",
          "savedPublic": "您的創作者個人檔案現在為公開。",
          "savedPrivate": "您的創作者個人檔案現在為私人。",
          "loginRequired": "需要登入 Discord 才能管理創作者個人檔案隱私設定。"
        },
        "backup": {
          "title": "備份與還原",
          "enterName": "請輸入備份名稱。",
          "success": "設定已備份。",
          "fail": "備份失敗",
          "error": "備份時發生錯誤",
          "restoreSuccess": "設定已還原。請重新啟動應用程式以套用變更。",
          "invalidFormat": "設定格式無效。",
          "databaseInUse": "{name} 正由其他視窗使用。請關閉其他 Spotify 視窗後重試。",
          "importInterrupted": "上次設定匯入已中斷。請重新啟動 Spotify 後再試。",
          "downloadFail": "下載設定失敗",
          "downloadError": "下載時發生錯誤",
          "deleteConfirm": "確定要刪除此備份嗎？",
          "deleted": "備份已刪除。",
          "deleteFail": "刪除失敗",
          "deleteError": "刪除時發生錯誤",
          "placeholder": "備份名稱 (例如: PC設定)",
          "backupBtn": "備份",
          "restoreBtn": "還原",
          "deleteBtn": "刪除",
          "noBackups": "沒有儲存的備份。"
        }
      },
      "appInfo": {
        "title": "應用程式資訊"
      },
      "developer": "開發:",
      "originalProject": "原始專案:",
      "thanks": "感謝所有對開源專案做出貢獻的人。",
      "clientInfo": {
        "title": "客戶端資訊",
        "subtitle": "此客戶端的唯一識別碼",
        "description": "這是為了帳戶連動而自動產生的唯一識別碼。此數值無法修改，且每個客戶端均不相同。請注意不要洩露此數值。",
        "copied": "客戶端 ID 已複製",
        "copyFailed": "複製失敗",
        "copy": "複製"
      },
      "update": {
        "title": "更新",
        "subtitle": "檢查最新版本",
        "checkUpdate": {
          "desc": "檢查最新版本",
          "button": "檢查更新",
          "checking": "檢查中..."
        },
        "protocol": {
          "desc": "一鍵更新",
          "info": "開啟 ivLyrics 更新頁面。頁面會嘗試自動啟動更新器，並在需要時顯示手動更新連結。",
          "unsupportedInfo": "此平台不支援一鍵更新。按下按鈕即可複製安裝指令。",
          "button": "更新",
          "opening": "正在開啟 ivLyrics 更新頁面。",
          "failed": "無法開啟更新頁面。",
          "unsupportedCopied": "此處不支援一鍵更新，因此已複製安裝指令。"
        },
        "copied": "已複製",
        "installCopied": "安裝指令已複製",
        "copyFailed": "複製失敗"
      },
      "patchNotes": {
        "title": "更新日誌",
        "subtitle": "最新更新內容",
        "loading": "正在載入更新日誌..."
      },
      "subtitle": "關於 ivLyrics",
      "appDescription": "包含多種功能的歌詞 Extension",
      "versionPrefix": "版本",
      "viewOnGithub": "在 GitHub 上查看",
      "patchNotesLoadFailed": "無法載入更新日誌",
      "checkGithubReleases": "請查看 GitHub Releases 頁面",
      "visitGithub": "造訪 GitHub 儲存庫",
      "joinDiscord": "加入 Discord 伺服器"
    },
    "debugTab": {
      "apiLogs": {
        "title": "API 請求記錄（{count}）",
        "empty": "尚無 API 請求。播放歌曲後，請求會顯示於此處。",
        "summary": "總計：{total} · 快取：{cached}",
        "unknownTime": "無時間資訊",
        "request": "請求：",
        "response": "回應：",
        "error": "錯誤：",
        "status": {
          "success": "成功",
          "error": "錯誤",
          "pending": "等待中",
          "cached": "已快取"
        }
      },
      "title": "除錯資訊",
      "subtitle": "回報 Bug 時傳送給開發者的資訊",
      "currentTrack": "目前曲目資訊",
      "trackInfo": "曲目資訊",
      "lyricsInfo": "歌詞資訊",
      "settingsInfo": "設定資訊",
      "noLyrics": "無歌詞資訊",
      "loading": "正在載入資訊...",
      "refresh": "重新整理",
      "copyToClipboard": "複製到剪貼簿",
      "copied": "已複製！",
      "copyFailed": "複製失敗",
      "sendToDiscord": "透過 Discord 回報",
      "rawJson": "JSON 資料"
    },
    "api": {
      "title": "API 設定",
      "getApiKey": {
        "desc": "取得 API 金鑰",
        "info": "可在 Google AI Studio 免費取得 Gemini API 金鑰",
        "button": "開啟 API 金鑰取得頁面"
      },
      "geminiKey": {
        "desc": "Gemini API 金鑰",
        "info": "若要使用運用 Google Gemini AI 的歌詞翻譯功能，需要 API 金鑰"
      }
    },
    "update": {
      "title": "更新",
      "subtitle": "檢查最新版本",
      "checkUpdate": {
        "desc": "檢查最新版本",
        "button": "檢查更新",
        "checking": "檢查中..."
      },
      "copied": "已複製",
      "installCopied": "安裝指令已複製",
      "copyFailed": "複製失敗",
      "currentVersionInfo": "目前版本: v{version}。將檢查 GitHub 是否有新更新",
      "checkFailedWithError": "檢查更新失敗: {error}"
    }
  },
  "syncAdjust": {
    "info": "將滑桿向右移動，歌詞將會快速通過。",
    "reset": "重置",
    "communityTitle": "社群同步",
    "communityOffset": "偏移量",
    "submissions": "提交數",
    "confidenceHigh": "高信賴度",
    "confidenceMedium": "普通信賴度",
    "confidenceLow": "低信賴度",
    "applyCommunity": "套用",
    "submitMine": "提交我的偏移量",
    "submitting": "提交中...",
    "submitSuccess": "已提交至社群",
    "submitFailed": "提交失敗",
    "noData": "無社群資料",
    "loading": "載入中...",
    "feedbackGood": "偏移量準確",
    "feedbackBad": "偏移量不準確",
    "cannotFeedbackOwnSubmission": "無法評價自己提交的偏移量",
    "feedbackPositiveSuccess": "感謝您的正面回饋！",
    "feedbackNegativeSuccess": "感謝您的回饋。我們會改進！",
    "feedbackFailed": "回饋提交失敗",
    "autoSubmitEnabled": "⚡ 自動提交已啟用",
    "trackTitle": "目前曲目同步",
    "trackInfo": "僅套用於目前播放的曲目。",
    "globalTitle": "全域同步",
    "globalInfo": "只會在此裝置上套用到所有歌曲，絕不會提交到社群。",
    "communityUnavailableLocal": "沒有 Spotify trackId 的本機曲目無法提交社群偏移。",
    "noVideo": "目前沒有播放影片",
    "quickLyricsLabel": "歌詞偏移",
    "quickVideoLabel": "影片偏移",
    "videoTitle": "目前影片",
    "videoInfo": "在自動比對後微調目前影片首句歌詞的時間。"
  },
  "playbarButton": {
    "label": "歌詞 Plus"
  },
  "generationStatus": {
    "wordSync": "逐詞同步",
    "externalWordSync": "正在外部歌詞伺服器上產生逐詞同步資料。",
    "wordSyncFailed": "逐詞同步失敗",
    "externalWordSyncFailed": "無法產生或套用逐詞同步資料。將保留目前的歌詞。",
    "complete": "完成！",
    "culturalAnnotations": "文化背景說明",
    "culturalAnnotationsLoading": "正在分析文化背景...",
    "wordSupplements": "單字詳情",
    "wordSupplementsLoading": "正在載入單字發音和釋義...",
    "pronunciationSync": "發音同步",
    "pronunciationSyncLoading": "AI 正在將發音與歌詞時間對齊...",
    "pronunciationSyncFailed": "發音同步失敗",
    "pronunciationSyncFailedDesc": "無法用 AI 產生發音時間，將以近似時間顯示。",
    "motionDirection": "動態編排",
    "motionDirectionFailed": "動態編排失敗"
  },
  "videoSync": {
    "title": "影片同步",
    "share": "分享",
    "shareInfo": "將此同步作為影片起點分享給所有人",
    "shared": "已分享影片同步。謝謝！",
    "shareFailed": "無法分享影片同步。",
    "cannotShare": "無法分享此同步：需要同步歌詞，且起點位於影片內。"
  },
  "videoBackground": {
    "loading": "正在載入影片資訊...",
    "notFound": "找不到影片。",
    "error": "發生錯誤。",
    "localTrackNeedsVideo": "對於本機曲目，請從影片按鈕手動設定 YouTube URL。",
    "noMatch": "找不到與這首歌相符的影片。請從影片按鈕選擇一個。",
    "timingGuess": "此影片的同步時間是估計值。請從影片按鈕設定演唱開始的位置。",
    "loadingMessage": "影片背景載入中... 約需 30 秒。",
    "downloadingVideo": "正在下載影片...",
    "downloading": "下載中: {percent}%",
    "processing": "正在處理影片...",
    "checking": "正在檢查影片...",
    "preparing": "正在準備下載影片...",
    "downloadComplete": "影片下載完成！",
    "helperNotConnected": "無法連線至輔助程式。請確認程式是否正在執行。",
    "helperError": "輔助程式發生錯誤。",
    "isrcMissing": "無法確認這首歌的 ISRC，因此無法載入影片背景。",
    "tryingCookiesFile": "正在嘗試使用 cookies.txt 檔案...",
    "tryingBrowserCookies": "正在嘗試使用 {browser} Cookie...",
    "checkingWithCookiesFile": "正在使用 cookies.txt 檢查影片...",
    "checkingWithBrowserCookies": "正在使用 {browser} Cookie 檢查影片...",
    "checkingAvailability": "正在檢查影片可用性...",
    "ageRestrictedNoCookies": "此為年齡限制影片。找不到 cookies.txt 檔案或支援的瀏覽器。請在設定中設定 cookies.txt 檔案。",
    "ageRestrictedFailed": "此為年齡限制影片。請在設定中設定有效的 cookies.txt 檔案。",
    "videoAlreadyDownloaded": "影片已下載",
    "videoAvailable": "影片可用",
    "videoNotDownloaded": "影片尚未下載"
  },
  "translator": {
    "missingApiKey": "尚未設定 Gemini API 金鑰。請在設定中輸入 API 金鑰。",
    "invalidApiKeyFormat": "API 金鑰格式不正確。Gemini API 金鑰應以 'AIza' 開頭。",
    "invalidRequestFormat": "請求格式不正確。請檢查 API 金鑰。",
    "invalidApiKey": "無效的 API 金鑰。請在設定中檢查 Gemini API 金鑰。",
    "accessForbidden": "禁止存取 API。請檢查 API 金鑰權限。",
    "rateLimitExceeded": "已超過請求限制。請稍後再試。",
    "serviceUnavailable": "翻譯服務暫時無法使用。請稍後再試。",
    "requestFailed": "API 請求失敗",
    "apiKeyError": "發生 Gemini API 金鑰相關錯誤。請在設定中檢查 API 金鑰。",
    "translationFailed": "翻譯失敗",
    "requestTimeout": "翻譯請求逾時。請重試。",
    "failedPrefix": "翻譯失敗",
    "noProviderConfigured": "尚未設定 AI 提供者。請在設定中選擇 AI 提供者。",
    "noResult": "未傳回任何結果。請重試。",
    "unreadableResult": "無法將結果與歌詞對應。請重試。",
    "cacheClearFailed": "無法清除已儲存的結果。"
  },
  "utils": {
    "allUrlsFailed": "無法從所有 URL 取得版本資訊",
    "invalidVersionFormat": "無效的版本格式",
    "unknownError": "未知錯誤",
    "requestTimeout": "請求逾時",
    "networkError": "網路連線失敗",
    "securityRestriction": "受瀏覽器安全性原則限制",
    "serverError": "伺服器回應錯誤",
    "terminalMac": "Terminal (終端機)"
  },
  "modes": {
    "character": "逐字",
    "word": "逐詞",
    "rightClickToLock": "按右鍵固定",
    "rightClickToUnlock": "按右鍵取消固定",
    "karaoke": "卡拉OK",
    "synced": "同步",
    "unsynced": "一般歌詞",
    "lockSelected": "固定為所選模式",
    "lockSelectedDesc": "只要歌曲支援此模式，就一律以此模式顯示歌詞。",
    "locked": "已固定",
    "unlocked": "已取消固定",
    "unavailableNoKaraoke": "這首歌沒有卡拉OK 同步",
    "unavailableKaraokeOff": "卡拉OK 模式已關閉",
    "unavailableNoSynced": "這首歌沒有同步歌詞"
  },
  "communityVideo": {
    "loginRequired": "註冊社群影片需要登入 Discord。",
    "title": "社群影片推薦",
    "loading": "正在載入影片列表...",
    "loadError": "無法載入影片列表",
    "randomSelectionLabel": "隨機社群影片",
    "randomSelectionDesc": "每次播放歌曲時，從符合條件的社群影片中隨機選擇一個。倒讚數多於按讚數的影片會被排除。",
    "randomSelectionWarning": "隨機選擇會增加多樣性，但也會提高未能選中最佳可用影片的可能性。",
    "hideDislikedLabel": "隱藏我倒讚的影片",
    "hideDislikedDesc": "從列表和隨機選擇中隱藏這些影片。已隱藏：{count} 部。",
    "allDislikedHidden": "所有可用影片都因被你倒讚而隱藏。",
    "noVideos": "無已登錄的社群影片",
    "localTrackDesc": "這是本機曲目。YouTube URL 只會儲存在此裝置上，不會傳送到伺服器。",
    "localOnlyApplied": "已套用本機影片。",
    "autoDetected": "自動登錄",
    "startTime": "開始",
    "submittedBy": "登錄者",
    "addVideo": "新增影片",
    "addVideoNoEmoji": "新增影片",
    "youtubeUrl": "YouTube URL",
    "startTimeSeconds": "開始時間 (秒)",
    "submit": "登錄",
    "submitting": "登錄中...",
    "submitted": "影片已成功登錄！",
    "updated": "影片資訊已更新！",
    "updatedAndApplied": "影片時間已更新並套用！",
    "submitError": "影片登錄失敗",
    "isrcMissing": "無法確認這首歌的 ISRC，因此無法提交社群影片。",
    "invalidUrl": "無效的 YouTube URL",
    "videoNotFound": "不存在的 YouTube 影片",
    "videoPrivate": "私人或已刪除的影片",
    "validationError": "無法確認影片。請重試",
    "selectVideo": "選擇影片",
    "preview": "預覽",
    "apply": "套用",
    "applyShort": "套用",
    "applied": "影片已套用",
    "videoTitle": "影片標題",
    "openOnYouTube": "在 YouTube 中開啟",
    "edit": "編輯",
    "updateAction": "更新",
    "updateAndApplyAction": "更新並套用",
    "loadingTitle": "正在取得標題...",
    "startTimeLabel": "第一句歌詞開始時間 (秒)",
    "startTimeHint": "輸入 YouTube 影片中第一句歌詞開始的時間",
    "skipSegmentsLabel": "要略過的片段",
    "skipSegmentsHint": "加入同步播放時需要略過的所有對話、劇情或其他非音樂片段。時間單位為秒。",
    "skipSegmentStart": "開始",
    "skipSegmentEnd": "結束",
    "addSkipSegment": "加入",
    "removeSkipSegment": "刪除略過片段",
    "skipSegmentCount": "{count}/{max} 個片段",
    "skipSegmentInvalid": "請輸入有效的開始與結束時間。結束時間必須至少比開始時間晚 0.1 秒。",
    "skipSegmentLimit": "最多可加入 {count} 個略過片段。",
    "delete": "刪除",
    "deleteConfirm": "確定要刪除此影片嗎？",
    "deleted": "影片已刪除",
    "deleteError": "影片刪除失敗",
    "downloading": "正在下載影片..."
  },
  "close": "關閉",
  "cancel": "取消",
  "shareImage": {
    "title": "分享歌詞圖片",
    "subtitle": "將喜歡的歌詞製作成圖片分享",
    "selectLyrics": "選擇歌詞",
    "selectLyricsHint": "點擊要包含在圖片中的歌詞行 (最多 10 行)",
    "template": "預設樣式",
    "templates": {
      "cover": "封面模糊",
      "gradient": "漸層",
      "minimal": "極簡",
      "glass": "玻璃",
      "word": "單詞學習"
    },
    "advancedSettings": "詳細設定",
    "sections": {
      "background": "背景",
      "cover": "專輯封面",
      "lyrics": "歌詞",
      "layout": "版面",
      "other": "其他"
    },
    "copyrightWarning": "⚠️ 版權宣告\n\n此歌詞圖片可能包含受版權保護的內容。\n\n• 請僅限於個人用途使用\n• 請勿用於商業用途\n• 分享至社群網站時請尊重原作者\n\n要繼續嗎？",
    "copyrightTitle": "版權宣告",
    "copyrightDesc": "此歌詞圖片可能包含受版權保護的內容。",
    "copyrightPoint1": "請僅限於個人用途使用",
    "copyrightPoint2": "請勿用於商業用途",
    "copyrightPoint3": "分享至社群網站時請尊重原作者",
    "copyrightConfirm": "同意並繼續",
    "settings": {
      "backgroundType": "背景樣式",
      "gradient": "漸層",
      "solid": "純色",
      "backgroundBlur": "背景模糊",
      "backgroundOpacity": "背景暗度",
      "showCover": "專輯封面",
      "showTrackInfo": "曲目資訊",
      "coverPosition": "封面位置",
      "posLeft": "左側",
      "posCenter": "中央",
      "coverSize": "封面大小",
      "coverRadius": "封面圓角",
      "coverBlur": "封面模糊",
      "showPronunciation": "發音",
      "showTranslation": "翻譯",
      "lyricsAlign": "歌詞對齊",
      "alignLeft": "靠左",
      "alignCenter": "居中",
      "fontSize": "字型大小",
      "blockGap": "行間距",
      "aspectRatio": "圖片比例",
      "imageWidth": "圖片寬度",
      "padding": "留白",
      "showWatermark": "顯示浮水印",
      "trackTitleSize": "歌曲標題大小",
      "trackTitleColor": "歌曲標題顏色",
      "trackTitleWeight": "歌曲標題字重",
      "trackArtistSize": "歌手名稱大小",
      "trackArtistColor": "歌手名稱顏色",
      "trackArtistWeight": "歌手名稱字重",
      "lyricsDetail": "匯出方式",
      "lineLevel": "按行",
      "wordLevel": "按詞",
      "origColor": "原文顏色",
      "origWeight": "原文字重",
      "pronSize": "整行讀音大小",
      "pronColor": "整行讀音顏色",
      "pronWeight": "整行讀音字重",
      "wordReadingSize": "單詞讀音大小",
      "transSize": "整行譯文大小",
      "transColor": "整行譯文顏色",
      "transWeight": "整行譯文字重",
      "wordGlossSize": "詞義大小",
      "fontSource": "字型來源",
      "fontDefault": "預設",
      "fontSettings": "應用程式設定",
      "fontCustom": "自訂",
      "customFontFamily": "自訂字型",
      "groupOriginal": "原文歌詞",
      "groupWordReading": "單詞讀音",
      "groupWordGloss": "單詞翻譯",
      "groupLinePron": "整行讀音",
      "groupLineTrans": "整行翻譯",
      "wordReadingColor": "單詞讀音顏色",
      "wordReadingWeight": "單詞讀音字重",
      "wordGlossColor": "詞義顏色",
      "wordGlossWeight": "詞義字重",
      "alignRight": "靠右對齊",
      "exportScale": "匯出倍率",
      "ratioAuto": "自動"
    },
    "preview": "預覽",
    "actions": {
      "copy": "複製到剪貼簿",
      "download": "下載",
      "share": "分享"
    },
    "copied": "✓ 已複製到剪貼簿",
    "downloaded": "✓ 已下載",
    "shared": "✓ 已分享",
    "maxLinesReached": "最多只能選擇 10 行",
    "noSelection": "請選擇歌詞"
  },
  "setupWizard": {
    "welcome": {
      "title": "歡迎使用 ivLyrics！",
      "subtitle": "在 Spotify 享受優美的歌詞體驗",
      "features": {
        "lyrics": "即時同步歌詞",
        "translation": "AI 翻譯支援",
        "customization": "豐富的自訂功能"
      },
      "start": "開始使用"
    },
    "language": {
      "title": "選擇語言",
      "subtitle": "請選擇要使用的語言"
    },
    "apiKey": {
      "title": "設定 Gemini API 金鑰",
      "subtitle": "若要使用 AI 翻譯功能，需要 API 金鑰",
      "guide": {
        "title": "API 金鑰取得方法",
        "step1": "造訪 Google AI Studio",
        "step2": "點擊 Get API Key",
        "step3": "建立新 API 金鑰",
        "step4": "複製產生的金鑰"
      },
      "getKey": "取得 API 金鑰",
      "skip": "稍後設定",
      "placeholder": "請輸入 API 金鑰...",
      "multipleKeysHint": "可在設定中登錄多個 API 金鑰"
    },
    "theme": {
      "title": "基本設定",
      "subtitle": "選擇歌詞顯示方式",
      "alignment": "對齊",
      "background": "背景效果",
      "backgrounds": {
        "colorful": "多彩",
        "gradient": "專輯封面",
        "blurGradient": "模糊漸層",
        "solid": "純色",
        "video": "影片"
      }
    },
    "translationTip": {
      "title": "翻譯設定指南",
      "subtitle": "翻譯功能依語言個別設定",
      "pronunciation": "發音",
      "translation": "翻譯",
      "description": "K-POP 歌曲啟用翻譯後，不會套用於 J-POP。請點擊下方的轉換按鈕，為各語言分別設定「發音」與「翻譯」選項。"
    },
    "overlayTip": {
      "title": "桌面覆蓋",
      "subtitle": "在桌面任何位置查看歌詞",
      "description": "安裝覆蓋應用程式後，可在使用其他應用程式時查看歌詞。隨時可在設定中啟用。",
      "requiresApp": "使用此功能需安裝另外的覆蓋應用程式。",
      "enabled": "啟用覆蓋",
      "downloadApp": "下載覆蓋應用程式"
    },
    "nowPlayingTip": {
      "title": "NowPlaying 面板歌詞",
      "subtitle": "在右側面板確認目前歌詞",
      "description": "在 Spotify 的「正在播放」面板顯示目前歌詞。無需全螢幕模式即可確認歌詞。",
      "enabled": "顯示面板歌詞",
      "linesCount": "顯示行數"
    },
    "pseudoKaraokeTip": {
      "title": "虛擬卡拉OK",
      "subtitle": "讓幾乎所有歌曲都能使用卡拉OK式高亮",
      "description": "使用 Spotify audio analysis 為只有逐行同步的歌詞合成卡拉OK時間。這樣幾乎所有歌曲都能使用卡拉OK模式，但時間是近似值，可能不夠準確。",
      "enabled": "啟用虛擬卡拉OK"
    },
    "complete": {
      "title": "準備完成！",
      "subtitle": "現在可以開始使用 ivLyrics 了",
      "startNow": "立即開始",
      "openSettings": "更多設定"
    },
    "navigation": {
      "next": "下一步",
      "back": "上一步",
      "skip": "跳過"
    },
    "videoTest": {  
      "title": "影片背景測試",
      "subtitle": "請確認下方 YouTube 影片是否正常播放",
      "question": "請問是否顯示需要登入才能播放影片？",
      "yes": "是",
      "no": "否",
      "helperRequired": "若是如此，您必須安裝輔助程式。",
      "helperDesc": "輔助程式可讓您無需登入 YouTube 即可播放影片。",
      "installHelper": "安裝輔助程式",
      "skip": "跳過"
    },
    "videoHelperTest": {  
      "title": "輔助程式測試",
      "subtitle": "確認輔助程式是否運作正常",
      "enableHelper": "啟用輔助程式",
      "testVideo": "播放測試影片",
      "testing": "測試中...",
      "success": "輔助程式運作正常！",
      "failed": "無法連線至輔助程式。請確認程式是否正在執行。",
      "downloading": "影片下載中: {percent}%",
      "skip": "跳過"
    },
    "quick": {
      "title": "打造你喜歡的歌詞體驗",
      "subtitle": "選好語言和顯示方式就準備好了，之後隨時都能更改。",
      "language": "語言",
      "appearance": "顯示",
      "playback": "播放",
      "languageHint": "第一次播放新語言的歌曲時，再選擇發音與翻譯。"
    }
  },
  "vinyl": {
    "cd": {
      "mode": "CD 模式",
      "subtitle": "自訂圓形專輯封面、透明中心環與視覺化效果。",
      "visualizerTitle": "視覺化效果",
      "visualizerDesc": "選擇 CD 周圍視覺化效果的形狀與顏色。",
      "discSizeLabel": "光碟大小",
      "discSizeDesc": "調整 CD 與周圍視覺化效果的大小。",
      "rotationLabel": "旋轉 CD",
      "rotationDesc": "播放時緩慢旋轉光碟，同時遵循減少動態效果設定。",
      "rotationSpeedLabel": "旋轉速度",
      "rotationSpeedDesc": "調整光碟旋轉速度，不改變音樂播放速度。",
      "enabledLabel": "顯示視覺化效果",
      "enabledDesc": "配合 Spotify 的歌曲分析資料變化，並非即時音訊或麥克風擷取。無法取得分析時保持靜止。",
      "styleLabel": "形狀",
      "styleDesc": "選擇長條、LED 方塊、尖刺、曲線、波浪、圓點、光暈、隨節拍的脈衝或粒子。",
      "styles": {
        "line": "曲線",
        "bars": "長條",
        "dots": "圓點",
        "wave": "波浪",
        "blocks": "方塊",
        "spikes": "尖刺",
        "aura": "光暈",
        "pulse": "脈衝",
        "particles": "粒子"
      },
      "mirrorLabel": "左右對稱",
      "mirrorDesc": "將頻譜從上到下展開，並讓左右兩側對稱。不適用於脈衝。",
      "colorModeLabel": "配色方式",
      "colorModeDesc": "使用專輯配色、白色、自訂顏色或彩虹。",
      "albumGradientLabel": "專輯配色漸層",
      "albumGradientDesc": "在視覺化效果周圍平滑混合專輯封面中的多種顏色。關閉後僅使用一種專輯代表色。",
      "colorModes": {
        "album": "專輯配色",
        "white": "白色",
        "custom": "自訂",
        "rainbow": "彩虹"
      },
      "colorLabel": "自訂顏色",
      "colorDesc": "僅在配色方式設為自訂時使用。",
      "sensitivityLabel": "靈敏度",
      "sensitivityDesc": "調整視覺化效果的反應強度，不改變音樂音量。",
      "densityLabel": "密度",
      "densityDesc": "調整 CD 周圍的長條、圓點或粒子數量。不適用於脈衝。",
      "thicknessLabel": "粗細",
      "thicknessDesc": "調整曲線、長條、圓點和粒子的粗細。",
      "loading": "正在載入音訊分析…",
      "unavailable": "無法使用音訊分析"
    },
    "mode": "黑膠模式",
    "openHint": "點擊專輯封面開啟",
    "closeHint": "點擊專輯封面返回",
    "recordHint": "點擊唱片播放或暫停",
    "tonearmHint": "拖曳唱臂調整播放位置",
    "tmiHint": "以右鍵點擊或長按專輯封面來開啟 TMI",
    "click": "點擊",
    "tmiGesture": "右鍵點擊 · 長按",
    "presentation": {
      "switcherLabel": "全螢幕呈現方式",
      "settingsTitle": "聚焦歌詞版面",
      "settingsDescription": "選擇點擊專輯封面開啟聚焦歌詞時使用的畫面配置。",
      "standardLabel": "標準",
      "vinylLabel": "完整黑膠唱盤",
      "vinylDescription": "顯示完整的黑膠唱盤，並在底部顯示大型目前歌詞。",
      "compactLabel": "CD 模式",
      "compactDescription": "將專輯封面顯示為中心有孔的圓形 CD，並在周圍顯示視覺化效果。",
      "videoLabel": "影片舞台",
      "videoDescription": "顯示同步的 YouTube 影片，並在底部顯示大型目前歌詞。",
      "motionLabel": "動態",
      "motionDescription": "由 AI 編排的動態文字排版：多行歌詞同畫面排布，每個詞在唱出的瞬間出現，鏡頭隨影片飛行與旋轉。適用於帶有逐詞或逐字時間軸的歌曲。",
      "motionUnavailable": "動態歌詞僅適用於有逐詞或逐字同步的歌曲。這首歌會顯示影片舞台歌詞。",
      "motionReducedMotion": "已開啟減少動態效果，因此顯示影片舞台歌詞，而非動態歌詞。",
      "motionDirecting": "AI 正在編排動態演出…",
      "motionDirectFailed": "AI 演出生成失敗，已改用內建演出。",
      "motionDirectionAi": "AI 編排",
      "motionDirectionBuiltIn": "內建編排",
      "motionRedirect": "重新演出"
    },
    "settings": {
      "subtitle": "調整黑膠模式的大小、動效與底部歌詞字型。",
      "albumClickOpensModeLabel": "點擊專輯封面開啟模式",
      "albumClickOpensModeDesc": "點擊專輯封面即可開啟所選的 LP、CD 或影片模式。關閉此選項後，仍可從選單中選擇模式。",
      "albumSizeLabel": "專輯封面大小",
      "albumSizeDesc": "調整黑膠模式中的專輯封面大小。",
      "recordSizeLabel": "唱片大小",
      "recordSizeDesc": "調整黑膠模式中的唱片大小。",
      "backgroundBlurLabel": "完整黑膠背景模糊",
      "backgroundBlurDesc": "僅在完整黑膠模式下為背景增加額外模糊。",
      "animationsLabel": "黑膠動畫",
      "animationsDesc": "啟用播放/暫停、唱片旋轉、進場與切歌動畫。",
      "centerRotationLabel": "旋轉唱片中心",
      "trackChangeAnimationLabel": "切歌動畫",
      "trackChangeAnimationDesc": "切換歌曲時播放封套與唱片的更換動畫。關閉此選項後，只要 LP 動畫已啟用，唱片仍會繼續旋轉。",
      "rotationSpeedLabel": "唱片旋轉速度",
      "rotationSpeedDesc": "可在 25–200% 之間調整。100% 時每 6 秒旋轉一圈，不會改變音樂播放速度。",
      "centerRotationDesc": "播放時讓唱片中央標籤隨唱片一起旋轉。",
      "lyricsLabel": "顯示黑膠歌詞",
      "lyricsDesc": "在黑膠模式的唱片下方顯示目前歌詞。",
      "motionBackgroundLabel": "動態背景",
      "motionBackgroundDesc": "選擇動態歌詞後面的背景：歌曲的影片，或在其他地方使用的曲目背景（專輯封面或顏色）。歌曲沒有影片或無法播放 YouTube 時，請使用曲目背景。",
      "motionBackgroundVideo": "影片",
      "motionBackgroundTrack": "曲目背景",
      "motionIntensityLabel": "動態強度",
      "motionIntensityDesc": "動態歌詞中鏡頭搖晃和移動的幅度。選擇「柔和」時也會減少文字猛烈衝入的效果。",
      "motionIntensityCalm": "柔和",
      "motionIntensityNormal": "標準",
      "motionIntensityWild": "強烈",
      "motionRotationLabel": "畫面旋轉",
      "motionRotationDesc": "動態歌詞旋轉畫面和影片的程度。「輕微」會去掉 90 度轉動、翻轉和整圈旋轉；「關閉」讓畫面始終保持水平。",
      "motionRotationFull": "完整",
      "motionRotationGentle": "輕微",
      "motionRotationOff": "關閉",
      "motionSafeLabel": "光敏安全模式",
      "motionSafeDesc": "移除動態歌詞中的閃光、故障和閃爍效果。",
      "tonearmTitle": "唱臂",
      "tonearmSubtitle": "自訂唱臂的造型、外觀與大小。",
      "tonearmStyleLabel": "唱臂樣式",
      "tonearmStyleDesc": "選擇黑膠模式中使用的唱臂設計。",
      "tonearmStyleS": "S 型（經典）",
      "tonearmStyleStraight": "直臂",
      "tonearmStyleJ": "J 型",
      "tonearmStyleLinear": "直線循跡",
      "tonearmFinishLabel": "唱臂外觀",
      "tonearmFinishDesc": "選擇唱臂的顏色與外觀。",
      "tonearmFinishWhite": "白色",
      "tonearmFinishSilver": "銀色",
      "tonearmFinishBlack": "黑色",
      "tonearmSizeLabel": "唱臂大小",
      "tonearmSizeDesc": "調整黑膠模式中的唱臂大小。",
      "typographySubtitle": "分別調整黑膠唱片下方原文、注音與翻譯的字型。",
      "videoStageTypographyTitle": "影片舞台歌詞",
      "videoStageTypographySubtitle": "為影片舞台中顯示的歌詞個別設定字型與文字背景。",
      "videoStageBackgroundColorLabel": "歌詞文字背景顏色",
      "videoStageBackgroundColorDesc": "選擇影片舞台歌詞文字後方的背景顏色。",
      "videoStageBackgroundOpacityLabel": "歌詞文字背景不透明度",
      "videoStageBackgroundOpacityDesc": "調整影片舞台歌詞文字背景的不透明度。"
    }
  },
  "tmi": {
    "getApiKeyDesc": "取得 Gemini API 金鑰",
    "getApiKeyInfo": "用於載入 TMI。可在 Google AI Studio 免費取得。",
    "viewInfo": "點擊以查看此歌曲的各種資訊",
    "requireKey": "需要在設定中設定 AI 提供者",
    "settingTitle": "Gemini API 金鑰",
    "settingDesc": "用於載入歌曲 TMI/資訊。",
    "title": "TMI",
    "didYouKnow": "你知道嗎？",
    "close": "關閉",
    "cancel": "取消",
    "loading": "正在尋找有趣的資訊...",
    "noData": "此歌曲尚無 TMI。",
    "clickForTMI": "查看 TMI",
    "clickToClose": "✕ 或點擊專輯封面以關閉",
    "regenerate": "重新產生 TMI。",
    "errorFetch": "載入 TMI 時發生錯誤。",
    "errorQuota": "已超過 API 配額。",
    "errorQuotaHint": "請稍後再試，或在設定中輸入其他 API 金鑰。",
    "disclaimer": "此內容由 AI 整理網路資訊顯示，可能包含不正確的資訊。",
    "verified": "已驗證",
    "unverified": "未驗證",
    "verifiedCount": "已驗證",
    "sources": "來源",
    "verifiedSources": "已驗證來源",
    "relatedSources": "相關來源",
    "otherSources": "其他來源",
    "confidenceVeryHigh": "信賴度極高",
    "confidenceHigh": "信賴度高",
    "confidenceMedium": "信賴度中等",
    "confidenceLow": "信賴度低",
    "confidenceNone": "無來源"
  },
  "research": {
    "title": "研究",
    "eyebrow": "音樂編輯式研究",
    "thesis": "中心論點",
    "contents": "內容",
    "editorialNote": "編者按",
    "fact": "事實",
    "requireProvider": "啟用支援「設定中的研究」的 AI 供應商",
    "regenerate": "再研究一下",
    "close": "關閉",
    "cancel": "取消",
    "loadingTitle": "閱讀字裡行間",
    "loading": "研究歌詞、聲音、藝術家和文化背景",
    "generating": "正在生成…",
    "aiGeneratedNotice": "本資訊由 AI 生成，可能包含不正確的內容。",
    "webSearchFallbackTitle": "網路搜尋失敗",
    "webSearchFallbackWarning": "網路搜尋暫時無法使用，研究將在不搜尋的情況下繼續生成，結果可能包含較多不準確資訊。",
    "fontControls": "文字大小",
    "fontDecrease": "縮小文字",
    "fontIncrease": "放大文字",
    "errorTitle": "研究無法完成",
    "errorFetch": "建立研究文件時出錯",
    "errorQuota": "超出 API 配額",
    "errorQuotaHint": "稍後重試或在「設定」中選擇其他 AI 提供者",
    "sourcesEmpty": "沒有返回來源連結",
    "disclaimer": "人工智慧生成的研究可能包含不準確之處。在依賴事實聲明之前檢查連結的來源",
    "styleTitle": "研究文字設定",
    "styleSubtitle": "調整全螢幕研究文件中使用的文字大小和輪廓",
    "fontSizeDesc": "研究文字大小",
    "fontSizeInfo": "調整研究文件的整體文字大小",
    "gestureHint": "右鍵單擊或按住專輯封面以開啟研究",
    "gesture": "右鍵單擊·按住",
    "tokenConsentTitle": "使用研究功能前",
    "tokenConsentBody": "首次產生研究內容時，分析歌曲及蒐集相關資料可能會使用大量權杖。",
    "tokenConsentNote": "權杖用量及可能產生的費用取決於所選的 AI 提供者與模型。",
    "tokenConsentAgree": "同意並開始研究",
    "providerDescription": "選擇翻譯、發音、研究和學習模式的人工智慧供應商",
    "sections": {
      "overview": "概述",
      "information": "基本資訊",
      "listeningGuide": "聆聽指南",
      "trivia": "趣味知識",
      "title": "標題分析",
      "lyrics": "歌詞分析",
      "chorus": "副歌分析",
      "ending": "結尾歌詞分析",
      "music": "音樂分析",
      "artist": "藝人背景",
      "comparison": "比較分析",
      "culture": "文化背景",
      "visual": "視覺世界",
      "critique": "最終樂評",
      "sources": "來源",
      "quality": "研究筆記"
    },
    "status": {
      "verified": "已驗證",
      "interpretation": "解讀",
      "uncertain": "不確定",
      "disputed": "有爭議"
    },
    "quality": {
      "verified": "已核實的事實",
      "interpretations": "解釋",
      "uncertain": "不確定的項目",
      "conflicts": "相互矛盾的資訊",
      "missing": "缺少資訊",
      "empty": "沒有額外的研究筆記"
    },
    "labels": {
      "original": "原文",
      "timeline": "時間軸",
      "sourceFootnote": "來源",
      "reading": "讀音",
      "meaning": "意義",
      "lyricConnection": "與歌詞的聯繫",
      "endingConnection": "與最終歌詞的聯繫",
      "speaker": "歌詞敘述者",
      "listener": "歌詞中的傾訴對象",
      "relationship": "關係",
      "emotionalArc": "情感發展",
      "literal": "字面意思",
      "symbolic": "象徵意義",
      "contextual": "上下文意義",
      "nuance": "細微差別",
      "role": "歌曲中的角色",
      "repeatedPhrases": "重複的短語",
      "change": "歌曲的發展",
      "finalLyric": "最後一句歌詞",
      "titleConnection": "與標題的聯繫",
      "openingConnection": "與開場歌詞的聯繫",
      "reinterpretation": "重新詮釋",
      "genre": "流派",
      "tempo": "速度",
      "rhythm": "節奏",
      "instrumentation": "樂器編制與音色",
      "vocal": "人聲",
      "harmony": "和聲",
      "arrangement": "編曲",
      "structure": "結構",
      "lyricMusic": "歌詞和音樂",
      "history": "歷史背景",
      "genreContext": "流派背景",
      "popCulture": "流行文化",
      "aesthetic": "視覺美學",
      "mv": "音樂錄影帶",
      "artwork": "藝術品",
      "visualInterpretation": "視覺解讀",
      "core": "核心解讀",
      "literary": "文學詮釋",
      "musical": "音樂詮釋",
      "career": "職業背景",
      "background": "背景",
      "ageAtRelease": "歌曲發行時的年齡",
      "careerStage": "職業生涯階段",
      "significance": "藝術意義",
      "similarities": "相似之處",
      "differences": "差異",
      "whyItMatters": "為什麼比較很重要",
      "listenHere": "從這裡播放",
      "listenFor": "值得留意",
      "surprise": "歌曲的意外轉折",
      "creationStory": "歌曲創作過程",
      "creatorVoices": "創作者原話",
      "creativeConnections": "創作關聯",
      "afterlife": "發行後的生命力",
      "mythCheck": "傳聞與事實",
      "sample": "取樣",
      "cover": "翻唱",
      "notableWork": "代表作品"
    }
  },
  "learningMode": {
    "button": "學習",
    "eyebrow": "AI 學習",
    "title": "AI 學習模式",
    "close": "關閉",
    "darkMode": "深色模式",
    "lightMode": "淺色模式",
    "tabExplain": "課程",
    "tabQuiz": "測驗",
    "tabWords": "單字本",
    "tabHistory": "學習記錄",
    "studyHistoryTitle": "已生成歌曲",
    "studyHistoryCount": "{count} 首",
    "studyHistoryEmpty": "尚未生成任何學習歌曲。",
    "studyHistoryCurrent": "目前學習",
    "historyMissingTrack": "無法開啟這首歌。",
    "historyPlayFailed": "開啟歌曲失敗。",
    "unknownSong": "未命名",
    "difficulty": "難度",
    "difficultyHint": "生成前選擇講解深度。",
    "difficultyEasy": "簡單",
    "difficultyNormal": "普通",
    "difficultyHard": "困難",
    "difficultyNative": "母語級",
    "quizRegenerate": "產生新題",
    "quizRegenerated": "已產生新測驗。",
    "quizRegenerateFailed": "無法重新產生測驗。",
    "loadingQuizOnly": "正在只重新產生測驗... ({current}/{total})",
    "quizType": "表達練習",
    "quizTypeMeaning": "理解含義",
    "quizTypeBlank": "填空",
    "quizTypeUsage": "情境運用",
    "quizTypeRewrite": "改寫句子",
    "quizTypeGrammar": "文法選擇",
    "quizStep": "第 {current}/{total} 題",
    "quizCorrect": "答對了",
    "quizWrong": "解析",
    "skipQuiz": "略過",
    "nextQuiz": "下一題",
    "quizDone": "完成",
    "quizResult": "結果",
    "quizResultPerfect": "完美。沒有答錯的題目。",
    "quizResultGood": "做得很好。再複習一次錯題即可。",
    "quizResultNeedsReview": "先看錯題筆記，然後再試一次。",
    "quizAccuracy": "正確率",
    "quizCorrectCount": "正確",
    "quizWrongCount": "錯誤",
    "quizReviewTitle": "錯題筆記",
    "quizReviewHint": "重新查看歌詞、你的答案和正確答案。",
    "quizYourAnswer": "你的答案",
    "quizCorrectAnswer": "正確答案",
    "quizReviewQuestion": "查看題目",
    "quizNoWrong": "沒有答錯的題目。",
    "quizGoWordbook": "開啟單字本",
    "quizRetryWrong": "重做錯題",
    "quizRetry": "重新答題",
    "wordbookTitle": "已儲存表達",
    "wordCount": "{count}",
    "wordSearch": "搜尋表達、意思或歌詞",
    "wordStatAll": "全部 {count}",
    "wordStatCurrent": "本曲 {count}",
    "wordStatReading": "讀音 {count}",
    "wordStatSource": "歌詞 {count}",
    "wordStatSynced": "已同步 {count}",
    "wordScopeAll": "全部",
    "wordScopeCurrent": "本曲",
    "wordScopeSynced": "已同步",
    "noWordResults": "沒有符合的已儲存單字。",
    "speak": "播放發音",
    "speakLyric": "播放歌詞",
    "playLyric": "播放歌詞",
    "lyricPlaybackUnavailable": "沒有可用於播放的同步歌詞時間。",
    "lyricPlaybackFailed": "無法從歌詞位置播放。",
    "wrongReview": "再次複習",
    "noLyrics": "沒有可用於學習的歌詞。",
    "empty": "這首歌尚無學習資料。",
    "generate": "生成",
    "regenerate": "重新生成",
    "loading": "正在分析歌詞...",
    "loadingProgress": "正在分段分析歌詞... ({current}/{total})",
    "loadingSummary": "正在建立歌曲概要...",
    "loadingLines": "正在建立歌詞卡片... ({current}/{total})",
    "loadingExpressions": "正在尋找關鍵表達... ({current}/{total})",
    "loadingQuiz": "正在建立測驗題目... ({current}/{total})",
    "loadFailed": "無法載入學習資料。",
    "generateFailed": "無法生成學習模式。",
    "generated": "已生成學習模式。",
    "noProvider": "請在設定中啟用支援學習的 AI 提供者。",
    "summary": "歌曲摘要",
    "currentLine": "目前歌詞",
    "sourceLine": "歌詞",
    "reading": "讀音",
    "pronunciation": "發音",
    "lessonProgress": "進度",
    "readyState": "準備開始學習",
    "grammarPatterns": "文法重點",
    "grammarPatternsHint": "這裡只顯示歌詞中可重複使用的結構。",
    "keyExpressions": "表達延伸",
    "expressionExpansionHint": "幫助把歌詞詞彙用在其他情境的延伸筆記。",
    "alternatives": "替代表達",
    "forms": "詞形",
    "relatedWords": "相關詞",
    "saveWord": "儲存",
    "savedWord": "已儲存",
    "removedWord": "已移除",
    "wordSaved": "已儲存到單字本。",
    "wordSaveFailed": "儲存單字失敗。",
    "removeWord": "移除",
    "noWords": "沒有已儲存單字。",
    "noQuiz": "沒有生成測驗。",
    "score": "{score}/{total} 正確",
    "omitted": "{count} 個歌詞片段超出分析範圍。",
    "linePending": "這張歌詞卡片仍在建立中。",
    "lineOutOfRange": "目前歌詞超出分析範圍。"
  },
  "notice": {
    "confirm": "確認",
    "next": "下一步",
    "dismissAll": "全部關閉"
  },
  "syncCreator": {
    "health": {
      "title": "同步檢查",
      "clean": "未發現問題。",
      "jump": "跳到第 {line} 行",
      "more": "另有 {count} 項",
      "notSynced": "未同步",
      "notSyncedRange": "第 {from}–{to} 行未同步",
      "outOfOrder": "比第 {line} 行早 {ms} 開始",
      "overlap": "與第 {line} 行重疊 {ms}",
      "partNotSynced": "人聲分段未同步",
      "short": "{count} 個音節短於 40ms(「{text}」{ms})",
      "long": "「{text}」之後有 {sec} 空隙",
      "openEnd": "最後一個音節持續 {sec} 直到下一行 — 請設定結束點"
    },
    "timing": {
      "title": "行時間軸",
      "gapBefore": "← 間隔",
      "duration": "行",
      "durationOpen": "行 ≥",
      "gapAfter": "間隔 →",
      "noTiming": "尚未同步。",
      "noTimingYet": "尚未同步 — 預計開始位置附近的音訊:",
      "partNotSynced": "此人聲分段還沒有時間。",
      "partActive": "人聲分段 {part}(編輯中)",
      "partSelect": "編輯人聲分段 {part}",
      "prevEnd": "第 {line} 行結束",
      "nextStart": "第 {line} 行開始",
      "legendShort": "< 40ms",
      "legendLong": "> 2.5s",
      "legendOpen": "未設定結束點",
      "legendNeighbours": "相鄰行",
      "legendSelect": "Ctrl/Cmd/Shift + 點擊：選取多個一起移動",
      "openEndShort": "未設定結束點",
      "dragStart": "拖曳以移動此音節的開始 (Shift = 微調)",
      "dragEnd": "拖曳以設定最後一個音節的結束位置",
      "audioLoading": "正在載入音訊分析…",
      "audioUnavailable": "此曲目沒有音訊分析",
      "audioLaneHint": "來自 Spotify 音訊分析的整體混音響度。刻度 = 音符起始,圓點 = 節拍。",
      "rulerHint": "點擊或拖曳以跳轉。捲動以平移。Ctrl/Cmd + 捲動以縮放。"
    },
    "loop": {
      "hint": "循環目前這一行(含 1 秒預備)。拖曳進度條上的控點來調整。錄製時暫停。",
      "toggle": "循環本行",
      "pausedRecording": "錄製時暫停",
      "reset": "重設為本行",
      "startHandle": "循環開始",
      "endHandle": "循環結束",
      "moveHint": "拖曳以移動視窗，拖曳邊緣以調整大小"
    },
    "exportForLocalTrack": "匯出供本機歌曲使用",
    "localTrackExportErrors": {
      "invalidFile": "請選擇有效的 ivLyrics 卡拉 OK 同步 JSON 檔案。",
      "missingDuration": "無法確認歌曲長度。請播放歌曲後再試一次。",
      "incomplete": "部分歌詞行或人聲缺少時間標記。",
      "timingOutsideTrack": "部分時間標記超出錄音長度。"
    },
    "loginRequired": "建立卡拉 OK 同步需要登入 Discord。",
    "title": "建立卡拉OK同步",
    "syncGranularityLabel": "同步單位",
    "syncGranularityLine": "行",
    "syncGranularityWord": "詞",
    "syncGranularityCharacter": "字元",
    "syncGranularityHint": "選擇記錄時間的單位",
    "lineSyncHint": "在該行開始時點按歌詞。",
    "wordSyncHint": "跟著每個詞點按或拖曳。",
    "buttonTooltip": "建立卡拉OK同步",
    "clickHereHint": "點此調整歌詞同步！",
    "loading": "載入中...",
    "loadLyrics": "載入歌詞",
    "reload": "重新載入",
    "loadingLyrics": "正在載入歌詞...",
    "selectProvider": "請從左側邊欄選擇歌詞提供者",
    "noLyrics": "找不到歌詞",
    "loadError": "歌詞載入錯誤",
    "currentLine": "目前歌詞",
    "nextLine": "下一句歌詞",
    "progress": "進度",
    "linesCompleted": "行已完成",
    "chars": "字元",
    "reset": "重置",
    "resetConfirm": "目前編輯中的所有同步資料都會被刪除。\n要從頭重新開始嗎？",
    "firstLine": "回到首行",
    "prevLine": "上一行",
    "nextLineBtn": "下一行",
    "recordMode": "錄製模式",
    "stopRecord": "停止錄製",
    "previewMode": "預覽模式",
    "stopPreview": "停止預覽",
    "idleMode": "待機中",
    "submit": "提交",
    "submitting": "提交中...",
    "noSyncData": "無已登錄的同步資料",
    "trackIdRequired": "沒有 Spotify trackId 的本機曲目無法提交卡拉 OK 同步。",
    "incompleteConfirm": "部分行尚未同步。確定要提交嗎？",
    "submitSuccess": "同步資料已提交！管理員核准後將生效。",
    "submitError": "同步資料提交失敗",
    "submitNetworkError": "無法連線至 ivLyrics 伺服器。編輯內容仍保留在編輯器中。請檢查網路連線後重試。",
    "isrcMissing": "無法確認這首歌的 ISRC，因此無法提交同步資料。",
    "workConflict": "與其他編輯狀態衝突。目前草稿已保留。請關閉其他編輯器，然後重新開啟這首歌。",
    "accountChanged": "登入帳號已變更。請重新開啟同步編輯器後再試。",
    "workSaveFailed": "無法儲存同步工作。請重新提交。",
    "revertMismatch": "已發布的同步與目前歌詞不相符。",
    "editorUnavailable": "同步編輯器無法使用。請重新啟動 Spotify 後再試。",
    "invalidFile": "此檔案不包含有效的同步資料。",
    "invalidSyncData": "同步資料無效",
    "codecUnavailable": "同步資料元件無法使用。請更新 ivLyrics。",
    "characterPronunciationMismatch": "產生的發音與目前歌詞不相符。請重試。",
    "submitTimeoutError": "伺服器回應逾時。編輯內容仍保留在編輯器中。請稍後重試。",
    "submitServerError": "ivLyrics 伺服器傳回 HTTP {status}。編輯內容仍保留在編輯器中。請稍後重試。",
    "dragHint": "拖曳以記錄每個字的時機。向左拖曳可取消。",
    "globalOffset": "全域偏移",
    "lineOffset": "行偏移",
    "lastCharEnd": {
      "title": "最後一個字的結束",
      "auto": "自動",
      "markNow": "此刻結束",
      "clear": "清除",
      "invalid": "結束時間必須在最後一個字之後，且不超過 60 秒。",
      "hint": "標記最後一個字拉長的時間。播放歌曲時，在聲音結束的那一刻按下「此刻結束」。"
    },
    "lineOffsetUnavailable": "同步後可調整",
    "selectionOffsetRequiresTiming": "所選字元需要先有時間軸 - 在偏移其中一部分之前請先同步該行。",
    "synced": "已登錄",
    "notSynced": "未登錄",
    "deleteLine": "刪除此行",
    "loadedExistingSyncData": "已載入現有同步資料",
    "historyTitle": "工作歷程",
    "historyResize": "調整歷程面板高度",
    "historyResizeHint": "上下拖曳以調整歷程面板的高度。",
    "sourceRailResize": "調整歌詞來源面板寬度",
    "inspectorRailResize": "調整屬性面板寬度",
    "timingPanelResize": "調整行時間面板高度",
    "timingPanelResizeHint": "上下拖曳可調整高度。按兩下可重設。",
    "historyEmpty": "自動儲存或手動儲存時，工作狀態會記錄在這裡。",
    "historySourceLoaded": "已載入歌詞來源",
    "historyLineCompleted": "第 {line} 行已完成",
    "historyPartCompleted": "第 {line} 行 · {part} 已完成",
    "historyCurrentWork": "目前工作",
    "historyManualCheckpoint": "手動檢查點",
    "historyAddCheckpoint": "儲存目前狀態",
    "historyCheckpointSaved": "檢查點已儲存。",
    "historyPrevious": "上一個狀態",
    "historyNext": "下一個狀態",
    "historyChecking": "正在檢查可復原內容",
    "historyRestoring": "正在復原",
    "historySaving": "正在儲存",
    "historyAutosaveToggle": "自動儲存",
    "historyAutosaveDescription": "在 3 秒內自動儲存目前工作的變更。",
    "historyAutosavePending": "等待下次自動儲存",
    "historyAutosaveDisabled": "自動儲存已關閉",
    "historySaved": "已自動儲存",
    "historyIdle": "等待儲存",
    "historySaveError": "儲存失敗",
    "closeUnsavedConfirm": "目前的工作尚未儲存。\n要在不儲存的情況下關閉編輯器嗎？",
    "exitConfirm": "要關閉編輯器嗎？",
    "historyNoSource": "無歌詞來源",
    "historyRecovered": "已復原此歌曲先前的工作進度。",
    "historyRestored": "已復原所選的工作狀態。",
    "historyRestoreError": "無法復原工作狀態。",
    "historyStopRecording": "請先停止錄製，再從工作歷程中復原。",
    "providerMismatch": "現有同步資料使用不同的歌詞提供者。您需要為當前帳戶的提供者建立新的同步資料。",
    "characterPronunciationGenerate": "AI逐字發音",
    "characterPronunciationGenerating": "正在生成AI發音...",
    "characterPronunciationProgressPreparing": "正在準備產生發音...",
    "characterPronunciationProgress": "{current}/{total} 段 - {percent}% - 剩餘 {remaining}",
    "characterPronunciationProgressRetry": "回應被截斷，正在將此段拆得更小...",
    "characterPronunciationHide": "隱藏發音",
    "characterPronunciationShow": "顯示發音",
    "characterPronunciationDesc": "使用AI生成與字元位置對齊的發音，並顯示在目前行下方。",
    "characterPronunciationTarget": "發音標記方式",
    "characterPronunciationTargetDesc": "選擇生成發音所使用的文字系統。",
    "characterPronunciationTargetLatin": "拉丁字母（羅馬化）",
    "characterPronunciationTargetTranslation": "目前翻譯語言",
    "characterPronunciationRegenerate": "重新生成發音",
    "characterPronunciationRegenerateDesc": "忽略已儲存的結果，並依所選標記方式重新生成發音。",
    "characterPronunciationPrimary": "放大發音",
    "characterPronunciationPrimaryDesc": "將生成的發音放大顯示，並縮小原文歌詞。",
    "characterPronunciationJapaneseOnly": "逐字發音只能為日文歌詞生成。",
    "characterPronunciationNoProvider": "沒有支援逐字發音的AI提供者。",
    "characterPronunciationGenerated": "已生成AI逐字發音。",
    "characterPronunciationEmpty": "生成的逐字發音為空。",
    "characterPronunciationError": "生成逐字發音失敗",
    "characterPronunciationProgressRetryFormat": "AI 對齊無效，正在以更小的片段重試...",
    "characterPronunciationProgressError": "AI 發音生成失敗，正在嘗試備用提供者...",
    "characterPronunciationTokenWarningTitle": "AI 逐字發音的權杖使用量",
    "characterPronunciationTokenWarningBody": "此功能會為卡拉 OK 逐字同步產生每個字元的發音，因此會比一般發音生成使用更多 AI 權杖。",
    "characterPronunciationTokenWarningUsage": "預估用量：約為一般逐行發音請求的 3-6 倍權杖。實際用量會依歌詞長度、語言和提供者重試次數而變化。",
    "characterPronunciationTokenWarningConfirm": "我了解並生成",
    "characterPronunciationTokenWarningCancel": "取消",
    "parentheticalLayoutTitle": "選擇括號聲部顯示方式",
    "parentheticalLayoutBody": "這一行包含多個括號中的聲部。請選擇它們的顯示與同步方式。",
    "parentheticalLayoutOriginal": "原文",
    "parentheticalLayoutSeparateLabel": "分別拆分",
    "parentheticalLayoutSeparateDesc": "將每個括號聲部作為獨立聲部行同步。",
    "parentheticalLayoutGroupedLabel": "合併到同一行",
    "parentheticalLayoutGroupedDesc": "將相鄰的括號聲部作為同一個聲部行同步。",
    "back": "關閉",
    "lrclibSearchResults": "LRCLIB 搜尋結果",
    "showLrclibSearchResults": "顯示搜尋結果",
    "hideLrclibSearchResults": "隱藏搜尋結果",
    "lrclibNoCandidates": "找不到 LRCLIB 候選歌詞",
    "lrclibSelectCandidate": "請選擇候選項目",
    "lrclibApplyCandidate": "載入這份歌詞",
    "lrclibLoaded": "已載入",
    "lrclibBadgeExact": "精確匹配",
    "lrclibBadgeSynced": "同步",
    "lrclibBadgePlain": "純文字",
    "lrclibBadgePrimary": "主要搜尋",
    "lrclibBadgeEnglish": "英文搜尋",
    "lrclibMetricArtist": "歌手",
    "lrclibMetricTitle": "標題",
    "lrclibMetricDiff": "差值",
    "lrclibIdLabel": "LRCLIB ID",
    "lrclibIdPlaceholder": "例如：5206921",
    "lrclibIdLoad": "用 ID 載入",
    "lrclibIdLoading": "正在載入...",
    "lrclibIdInvalid": "請輸入有效的 LRCLIB ID",
    "lrclibSubmitMismatch": "無法在 LRCLIB 中驗證目前的歌詞。編輯內容仍保留在編輯器中。你可以將它匯出為 JSON，或稍後再試一次。",
    "lrclibSubmitUseMatch": "LRCLIB 記錄 #{id}（{title} · {artist} · {album} · {duration} 秒）的歌詞逐行完全一致。要使用此 ID 提交目前的編輯內容嗎？",
    "lrclibIdLoadSuccess": "已透過 LRCLIB ID 載入歌詞",
    "lrclibIdLoadError": "無法透過 LRCLIB ID 載入歌詞",
    "lrclibIdCopied": "已複製 LRCLIB ID",
    "lrclibSearchQueryLabel": "LRCLIB 搜尋",
    "lrclibSearchQueryPlaceholder": "歌曲名稱或藝人",
    "lrclibSearchButton": "搜尋",
    "lrclibSearchLoading": "正在搜尋...",
    "lrclibSearchQueryRequired": "請輸入 LRCLIB 搜尋詞",
    "lrclibSearchError": "LRCLIB 搜尋失敗",
    "shortcuts": {
      "charForward": "1字",
      "charBack": "取消1字",
      "wordForward": "1詞",
      "wordBack": "取消1詞",
      "drag": "按住拖曳",
      "rightClick": "右鍵",
      "lockToCharacter": "鎖定到此字",
      "finish": "完成行",
      "cancel": "取消",
      "playPause": "播放/暫停",
      "seekBack": "-3秒",
      "seekForward": "+3秒",
      "syllable": "音節"
    },
    "copyLyrics": "複製歌詞",
    "virtualKaraoke": "虛擬卡拉OK資料",
    "lyricsCopied": "歌詞已複製到剪貼簿",
    "copyError": "複製失敗",
    "export": "匯出",
    "exportSuccess": "同步資料已匯出",
    "import": "匯入",
    "importSuccess": "同步資料已匯入",
    "importError": "匯入失敗",
    "importLyricsMismatch": "此檔案與目前歌詞及 LRCLIB {id} 的歌詞都不相符。",
    "importDifferentTrack": "這是另一首曲目的同步資料。是否仍要匯入？",
    "kindVocal": "無效果",
    "kindEffect": "抖動",
    "kindAdlib": "呼吸",
    "kindPulse": "脈衝",
    "kindWave": "波浪",
    "kindSparkle": "閃光",
    "kindEcho": "回聲",
    "kindWhisper": "低語",
    "kindBounce": "彈跳",
    "kindSway": "搖擺",
    "kindGlow": "發光",
    "kindGlitch": "故障",
    "kindFlicker": "閃爍",
    "kindFloat": "漂浮",
    "kindBlur": "模糊",
    "kindPop": "彈出",
    "rangeStyleTitle": "局部效果與色彩",
    "rangeStyleHint": "在預覽或閒置狀態下，在歌詞行上按住右鍵拖曳以選取字元。",
    "rangeStyleSelectLabel": "要套用樣式的字元範圍",
    "rangeStyleSelected": "已選取",
    "rangeStyleSelectPrompt": "請先在歌詞行上按住右鍵拖曳以選取字元。",
    "rangeStyleCount": "個範圍",
    "rangeStyleEmpty": "尚無樣式範圍",
    "rangeEffectApply": "套用效果",
    "rangeColorLabel": "局部色彩",
    "rangeColorApply": "套用色彩",
    "rangeStyleClear": "清除樣式",
    "rangeStyleApplied": "已將效果套用至所選字元。",
    "rangeColorApplied": "已將色彩套用至所選字元。",
    "rangeStyleCleared": "已清除所選範圍的樣式。",
    "select": "選擇",
    "speakerLabel": "演唱者",
    "speakerCustomColor": "自訂聲部顏色",
    "speakerCustomColorDesc": "此顏色會存入同步資料，並向允許製作者顏色的使用者顯示。",
    "speakerCustomFallback": "備用顏色群組",
    "speakerCustomFallbackDesc": "當使用者關閉製作者自訂顏色時使用。",
    "speakerCustomColorInvalid": "請輸入有效的 HEX 顏色。",
    "typeLabel": "文字效果",
    "unselectedType": "未選擇文字效果",
    "allLine": "整行",
    "bulkVocalLabel": "全部人聲",
    "bulkVocalPlaceholder": "設定演唱者...",
    "bulkVocalApplied": "已將人聲角色套用到整首歌。",
    "enableMultiVocalMode": "啟用多人聲模式",
    "mergeWithNextLine": "合併下一行",
    "mergedWithNextLine": "已將下一行合併為獨立的人聲部分。",
    "manualSplit": "手動拆分",
    "useAutoSplit": "使用自動拆分",
    "splitHere": "在此拆分",
    "multiVocalMetaRequired": "請先為目前人聲選擇 SPEAKER 和文字效果。",
    "selectVocalPartFirst": "請先選擇要同步的人聲部分。",
    "lineMissingSync": "第 {line} 行尚未同步。",
    "lineAllPartsMissingSync": "請同步第 {line} 行的所有人聲部分。",
    "linePartMetaRequired": "請為第 {line} 行的所有人聲部分選擇 SPEAKER 和文字效果。",
    "lineMetaRequired": "請為第 {line} 行選擇 SPEAKER 和文字效果。",
    "multiVocalBannerParts": "多人聲模式：請分別同步每個人聲部分。",
    "multiVocalBannerLine": "多人聲模式：請選擇此行的 SPEAKER 和文字效果。",
    "multiVocalDetectedTitle": "偵測到多人聲",
    "multiVocalDetectedBody": "歌詞中包含括號或分隔符，因此可以拆分為多個人聲部分進行同步。請選擇要以哪種方式處理這首歌。",
    "multiVocalDecisionNormal": "以普通模式繼續",
    "multiVocalDecisionMulti": "以多人聲模式繼續",
    "revert": "還原已發布的同步",
    "revertDesc": "捨棄未提交的變更並載入已發布的同步。",
    "revertConfirm": "捨棄未提交的變更並還原已發布的同步嗎？",
    "reverting": "正在還原同步...",
    "reverted": "已還原已發布的同步。",
    "noPublishedSync": "沒有已發布的同步。",
    "publishedLoadError": "無法確認這首歌是否有已發布的同步。請稍後重新載入歌詞。",
    "unsubmittedChanges": "有未提交的變更。",
    "previewUnavailable": "無法使用預覽。",
    "lrclibBadgeInstrumental": "純音樂",
    "preview": "預覽",
    "previewVocalCount": "{count} 個聲部",
    "shortcutsTitle": "卡拉OK同步建立快捷鍵",
    "markLineHint": "點擊可標記或取消標記目前這一行，按右鍵可清除所有標記。"
  },
  "marketplace": {
    "title": "外掛市集",
    "search": "搜尋外掛...",
    "filterAll": "全部",
    "filterLyrics": "歌詞",
    "filterAI": "AI",
    "filterStyle": "樣式",
    "install": "安裝",
    "uninstall": "解除安裝",
    "update": "更新",
    "installed": "已安裝",
    "installing": "安裝中...",
    "uninstalling": "解除安裝中...",
    "updateAvailable": "可更新",
    "by": "作者 {author}",
    "updated": "更新於 {date}",
    "version": "v{version}",
    "noAddons": "暫無可用外掛",
    "loadError": "載入外掛清單失敗",
    "installSuccess": "{name} 安裝成功",
    "installError": "外掛安裝失敗",
    "uninstallSuccess": "{name} 已解除安裝",
    "uninstallConfirm": "確定要解除安裝 {name} 嗎？",
    "backToLyrics": "返回",
    "retry": "重試",
    "addonDetail": "外掛詳情",
    "addonCount": "{count} 個外掛",
    "developerAddons": "這位開發者的外掛",
    "developer": "開發者",
    "moreByDeveloper": "更多來自這位開發者的外掛",
    "popular": "熱門",
    "disclaimerNotice": "以下外掛自動列出自帶有 ivlyrics-addon 標籤的 GitHub 儲存庫。這些是第三方外掛，與 ivLyrics 及其開發者 ivLis STUDIO 無關。如有疑問，請聯繫各外掛的開發者。",
    "disclaimerTitle": "第三方外掛",
    "disclaimerInstall": "這是一個未經 ivLis STUDIO 開發或驗證的第三方外掛。安裝風險自負。如有任何問題，請聯繫外掛開發者。",
    "dontShowAgain": "不再顯示",
    "browseTab": "外掛市集",
    "installedTab": "已安裝",
    "addFromUrl": "從 URL 新增",
    "searchInstalled": "搜尋已安裝的外掛...",
    "installedNotice": "即使 GitHub 上的來源消失，已安裝的外掛仍會保存在這裡。透過直接 URL 新增或載入失敗的外掛也可以隨時移除。",
    "loading": "正在載入...",
    "uninstallError": "無法解除安裝外掛",
    "directUrlTitle": "從 JavaScript URL 安裝",
    "directWarningTitle": "未經驗證的程式碼將在 ivLyrics 內執行",
    "directWarningBody": "此 JavaScript 可以存取 Spotify 工作階段資料和 ivLyrics 設定、修改介面並透過網路傳送資料。只有在你已檢查程式碼並信任其來源時才繼續。",
    "directUrlLabel": "HTTPS .js URL",
    "directUrlPlaceholder": "https://example.com/addon.js",
    "directSnapshotNotice": "ivLyrics 會儲存下載的副本，並在每次啟動時執行，直到你將其解除安裝。遠端檔案的變更不會自動安裝。",
    "directConsent": "我了解相關風險並信任此來源。",
    "directInstallSuccess": "已從 URL 安裝 {name}",
    "directErrorUrl": "請輸入路徑以 .js 結尾的有效 HTTPS URL。",
    "directErrorDownload": "無法從此 URL 下載 JavaScript。請檢查位址、存取權限和 2 MB 大小限制。",
    "directErrorMetadata": "此檔案不是與 ivLyrics 相容的歌詞或 AI 外掛，或者缺少中繼資料。",
    "directErrorDuplicate": "此 URL 或外掛 ID 已安裝。",
    "directErrorGeneric": "無法從此 URL 安裝外掛。",
    "sourceDirect": "直接 URL",
    "sourceUnavailable": "已下架",
    "loadFailed": "載入失敗",
    "blocked": "已封鎖",
    "blockedDescription": "此外掛在 ivLyrics 封鎖清單中，無法安裝或執行。",
    "blockedNotification": "外掛「{name}」已列入封鎖清單，現已停用。重新啟動 Spotify 後會完全停止執行。",
    "viewSource": "查看來源",
    "installedEmpty": "尚未安裝來自外掛市集或直接 URL 的外掛。"
  }
};
