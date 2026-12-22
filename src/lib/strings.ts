import type { LanguageCode } from './types';

export interface AppStrings {
  brand: string;
  tagline: string;
  homeIntro: string;
  homeSubtitle: string;
  navHome: string;
  navRead: string;
  navCash: string;
  navEmergency: string;
  navRemember: string;
  navSettings: string;
  demoModeOn: string;
  demoModeOff: string;
  voiceCommandBtn: string;
  voiceListening: string;
  voiceHint: string;
  voiceUnavailable: string;
  odiaVoiceWarning: string;
  stopSpeaking: string;
  repeatLast: string;
  pauseReading: string;
  resumeReading: string;
  backHome: string;

  // Modules
  readTitle: string;
  readDesc: string;
  cashTitle: string;
  cashDesc: string;
  emergencyTitle: string;
  emergencyDesc: string;
  rememberTitle: string;
  rememberDesc: string;

  // Read screen
  modeText: string;
  modeMedicine: string;
  scanCamera: string;
  uploadPhoto: string;
  tryPracticeSample: string;
  readingProgress: string;
  medicineSafetyHeading: string;
  medicineSafetyNote: string;
  strengthLabel: string;
  expiryLabel: string;
  expiryPastWarning: string;
  expiryNotFound: string;
  strengthNotFound: string;
  noScanYet: string;
  scanningNow: string;
  lineByLine: string;

  // Cash screen
  cashHeading: string;
  cashPositionTip: string;
  cashPracticeBtn: string;
  cashDisclaimer: string;
  cashAcceptedPrefix: string;
  cashRejectedTitle: string;
  cashPracticeBadge: string;
  cashNoScanYet: string;

  // Emergency screen
  emergencyHeading: string;
  emergencySub: string;
  emergencyDemoBtn: string;
  emergencyLiveBtn: string;
  emergencyConfirmTitle: string;
  emergencyConfirmBody: string;
  emergencyConfirmSend: string;
  emergencyCancel: string;
  emergencyNoContacts: string;
  emergencyManageContacts: string;
  emergencyCallFirst: string;
  emergencyOpenSms: string;
  emergencyShortcutTip: string;
  emergencyStatusTitle: string;

  // Remember screen
  rememberHeading: string;
  voiceNotesTab: string;
  remindersTab: string;
  recordStart: string;
  recordStop: string;
  recordNoteTitlePlaceholder: string;
  recordLimitTip: string;
  recordNoNotes: string;
  reminderAddTitle: string;
  reminderPresets: string;
  reminderTitleLabel: string;
  reminderTimeLabel: string;
  reminderCategoryLabel: string;
  reminderAddBtn: string;
  reminderEmpty: string;
  deleteLabel: string;
  playLabel: string;
  stopLabel: string;
  markDoneLabel: string;

  // Settings screen
  settingsHeading: string;
  languageLabel: string;
  safetyModeLabel: string;
  safetyDemoDesc: string;
  textSizeLabel: string;
  textNormal: string;
  textLarge: string;
  textXLarge: string;
  contrastLabel: string;
  contrastDesc: string;
  speechRateLabel: string;
  autoSpeakLabel: string;
  trustedContactsHeading: string;
  trustedContactsLimit: string;
  contactNameLabel: string;
  contactPhoneLabel: string;
  contactRelationLabel: string;
  contactAddBtn: string;
  contactPermissionNote: string;
}

export const STRINGS: Record<LanguageCode, AppStrings> = {
  en: {
    brand: 'Netra Saathi',
    tagline: 'Voice-first, offline-first assistive companion',
    homeIntro: 'Clear voice guidance for daily independence',
    homeSubtitle: 'Read printed labels, identify Indian currency notes, reach trusted contacts, and keep spoken reminders with large high-contrast controls.',
    navHome: 'Home',
    navRead: 'Read',
    navCash: 'Cash',
    navEmergency: 'Emergency',
    navRemember: 'Remember',
    navSettings: 'Settings',
    demoModeOn: 'Demo mode active',
    demoModeOff: 'Live mode active',
    voiceCommandBtn: 'Voice command',
    voiceListening: 'Listening for command…',
    voiceHint: 'Say: Read, Medicine, Cash, Emergency, Remember, Repeat, or Stop.',
    voiceUnavailable: 'Voice recognition is not available in this browser. All touch controls work directly.',
    odiaVoiceWarning: 'No local Odia voice was found on this device. Install an Odia voice or use your screen reader alongside on-screen text.',
    stopSpeaking: 'Stop',
    repeatLast: 'Repeat',
    pauseReading: 'Pause',
    resumeReading: 'Resume',
    backHome: 'Home',

    readTitle: 'Read',
    readDesc: 'Scan printed notices or medicine labels and hear text line by line.',
    cashTitle: 'Cash',
    cashDesc: 'Check Indian banknotes (₹10 to ₹500) with conservative verification.',
    emergencyTitle: 'Emergency',
    emergencyDesc: 'Alert up to three trusted contacts with safe demo testing by default.',
    rememberTitle: 'Remember',
    rememberDesc: 'Save one-minute voice notes and spoken appointment reminders locally.',

    modeText: 'Printed text',
    modeMedicine: 'Medicine label',
    scanCamera: 'Take photo',
    uploadPhoto: 'Choose image',
    tryPracticeSample: 'Try practice sample',
    readingProgress: 'Spoken output',
    medicineSafetyHeading: 'Medicine label check',
    medicineSafetyNote: 'Label reading only. Never recommends dosage or confirms safety. Always confirm medicine details with a doctor or pharmacist.',
    strengthLabel: 'Printed strength (verify)',
    expiryLabel: 'Possible expiry date',
    expiryPastWarning: 'This date appears to be in the past. Do not use without checking with a health professional.',
    expiryNotFound: 'No expiry date detected.',
    strengthNotFound: 'No strength unit detected.',
    noScanYet: 'Take a photo, choose an image, or try the practice sample to begin reading.',
    scanningNow: 'Reading image text…',
    lineByLine: 'Line-by-line text',

    cashHeading: 'Identify banknote',
    cashPositionTip: 'Place one banknote flat in good light with the whole note inside the frame.',
    cashPracticeBtn: 'Try practice ₹100 sample',
    cashDisclaimer: 'Denomination aid only. This tool cannot detect counterfeit notes.',
    cashAcceptedPrefix: 'Estimated note',
    cashRejectedTitle: 'Could not confirm denomination',
    cashPracticeBadge: 'Simulated practice sample',
    cashNoScanYet: 'Capture a banknote photo or test the labelled ₹100 practice sample.',

    emergencyHeading: 'Emergency alert',
    emergencySub: 'Reach up to three trusted people. Demo mode stays enabled by default so nothing is sent by accident.',
    emergencyDemoBtn: 'Practice emergency alert',
    emergencyLiveBtn: 'Send live emergency alert',
    emergencyConfirmTitle: 'Confirm live emergency alert',
    emergencyConfirmBody: 'This will attempt to read your current location and prepare an alert for your trusted contacts. Continue?',
    emergencyConfirmSend: 'Confirm alert',
    emergencyCancel: 'Cancel',
    emergencyNoContacts: 'No trusted contacts saved yet. Add 1 to 3 contacts in Settings first.',
    emergencyManageContacts: 'Manage contacts in Settings',
    emergencyCallFirst: 'Open dialer for first contact',
    emergencyOpenSms: 'Open SMS app with message',
    emergencyShortcutTip: 'Press Volume Up or Arrow Up three times quickly while the app is open to jump here.',
    emergencyStatusTitle: 'Recipient status',

    rememberHeading: 'Voice notes & reminders',
    voiceNotesTab: 'Voice notes',
    remindersTab: 'Reminders',
    recordStart: 'Start recording',
    recordStop: 'Stop recording',
    recordNoteTitlePlaceholder: 'Optional note title',
    recordLimitTip: 'Recordings stay privately on this device (maximum 60 seconds).',
    recordNoNotes: 'No voice notes saved yet. Tap Start recording to save a quick memo.',
    reminderAddTitle: 'Add a reminder',
    reminderPresets: 'Quick presets',
    reminderTitleLabel: 'Reminder title',
    reminderTimeLabel: 'Date and time',
    reminderCategoryLabel: 'Category',
    reminderAddBtn: 'Save reminder',
    reminderEmpty: 'No reminders scheduled yet.',
    deleteLabel: 'Delete',
    playLabel: 'Play',
    stopLabel: 'Stop',
    markDoneLabel: 'Mark done',

    settingsHeading: 'Settings & accessibility',
    languageLabel: 'Language',
    safetyModeLabel: 'Demo mode (recommended for practice)',
    safetyDemoDesc: 'When enabled, emergency alerts only simulate delivery and never request location or open SMS/dialer.',
    textSizeLabel: 'Text size',
    textNormal: 'Standard',
    textLarge: 'Large',
    textXLarge: 'Extra large',
    contrastLabel: 'High-contrast dark mode',
    contrastDesc: 'Switches between daylight alabaster and high-contrast dark surfaces.',
    speechRateLabel: 'Speaking speed',
    autoSpeakLabel: 'Speak results automatically',
    trustedContactsHeading: 'Trusted contacts',
    trustedContactsLimit: 'Up to 3 contacts · 7 to 15 digit phone numbers',
    contactNameLabel: 'Name',
    contactPhoneLabel: 'Phone number',
    contactRelationLabel: 'Relationship',
    contactAddBtn: 'Add contact',
    contactPermissionNote: 'Add contacts only with their permission. For demos, use dummy numbers with Demo mode on.',
  },
  hi: {
    brand: 'नेत्र साथी',
    tagline: 'आवाज़-प्रथम, ऑफ़लाइन सहायक ऐप',
    homeIntro: 'दैनिक आत्मनिर्भरता के लिए स्पष्ट आवाज़ मार्गदर्शन',
    homeSubtitle: 'बड़े, उच्च-कंट्रास्ट बटन के साथ छपा हुआ टेक्स्ट और दवा लेबल पढ़ें, भारतीय नोट पहचानें, आपात संदेश भेजें और वॉइस रिमाइंडर रखें।',
    navHome: 'होम',
    navRead: 'पढ़ें',
    navCash: 'नोट',
    navEmergency: 'आपातकाल',
    navRemember: 'याद रखें',
    navSettings: 'सेटिंग',
    demoModeOn: 'डेमो मोड चालू',
    demoModeOff: 'लाइव मोड चालू',
    voiceCommandBtn: 'वॉइस कमांड',
    voiceListening: 'आदेश सुन रहे हैं…',
    voiceHint: 'बोलें: पढ़ो, दवाई, नोट, मदद, याद, दोबारा, या रुको।',
    voiceUnavailable: 'इस ब्राउज़र में वॉइस पहचान उपलब्ध नहीं है। सभी टच बटन काम करते हैं।',
    odiaVoiceWarning: 'इस डिवाइस पर उड़िया आवाज़ उपलब्ध नहीं है। कृपया स्क्रीन रीडर या टेक्स्ट देखें।',
    stopSpeaking: 'रोकें',
    repeatLast: 'दोहराएं',
    pauseReading: 'विराम',
    resumeReading: 'जारी रखें',
    backHome: 'होम',

    readTitle: 'पढ़ें',
    readDesc: 'छपे नोटिस या दवा लेबल स्कैन करें और पंक्ति-दर-पंक्ति सुनें।',
    cashTitle: 'नोट',
    cashDesc: '₹10 से ₹500 तक के भारतीय नोट की सुरक्षित जाँच करें।',
    emergencyTitle: 'आपातकाल',
    emergencyDesc: 'सुरक्षित डेमो परीक्षण के साथ तीन विश्वसनीय संपर्कों को सूचित करें।',
    rememberTitle: 'याद रखें',
    rememberDesc: 'एक मिनट के वॉइस नोट और समय रिमाइंडर स्थानीय रूप से सहेजें।',

    modeText: 'छपा टेक्स्ट',
    modeMedicine: 'दवा लेबल',
    scanCamera: 'फ़ोटो लें',
    uploadPhoto: 'इमेज चुनें',
    tryPracticeSample: 'अभ्यास नमूना आज़माएं',
    readingProgress: 'बोला गया परिणाम',
    medicineSafetyHeading: 'दवा लेबल जाँच',
    medicineSafetyNote: 'यह केवल लेबल पढ़ता है। खुराक या सुरक्षा की पुष्टि नहीं करता। हमेशा डॉक्टर या फार्मासिस्ट से जांच करें।',
    strengthLabel: 'छपी शक्ति (जांच करें)',
    expiryLabel: 'संभावित समाप्ति तिथि',
    expiryPastWarning: 'यह तिथि पुरानी प्रतीत होती है। विशेषज्ञ से पूछे बिना उपयोग न करें।',
    expiryNotFound: 'समाप्ति तिथि नहीं मिली।',
    strengthNotFound: 'शक्ति इकाई नहीं मिली।',
    noScanYet: 'पढ़ने के लिए फ़ोटो लें, इमेज चुनें या अभ्यास नमूना चलाएं।',
    scanningNow: 'इमेज पढ़ी जा रही है…',
    lineByLine: 'पंक्ति-दर-पंक्ति टेक्स्ट',

    cashHeading: 'नोट पहचानें',
    cashPositionTip: 'अच्छी रोशनी में एक नोट को सीधा रखकर पूरा फ़्रेम में लाएं।',
    cashPracticeBtn: '₹100 अभ्यास नमूना चलाएं',
    cashDisclaimer: 'केवल मूल्य पहचान सहायता। नकली नोट की पहचान नहीं करता।',
    cashAcceptedPrefix: 'अनुमानित नोट',
    cashRejectedTitle: 'मूल्य की पुष्टि नहीं हो सकी',
    cashPracticeBadge: 'अभ्यास नमूना (सिमुलेटेड)',
    cashNoScanYet: 'नोट की फ़ोटो लें या ₹100 अभ्यास नमूना आज़माएं।',

    emergencyHeading: 'आपातकालीन अलर्ट',
    emergencySub: 'अधिकतम तीन विश्वसनीय संपर्कों को सूचित करें। गलती से संदेश न जाए इसके लिए डेमो मोड चालू रहता है।',
    emergencyDemoBtn: 'डेमो आपात अलर्ट चलाएं',
    emergencyLiveBtn: 'लाइव आपात अलर्ट भेजें',
    emergencyConfirmTitle: 'लाइव अलर्ट की पुष्टि करें',
    emergencyConfirmBody: 'यह आपकी लोकेशन पढ़कर आपके संपर्कों के लिए अलर्ट तैयार करेगा। आगे बढ़ें?',
    emergencyConfirmSend: 'पुष्टि करें',
    emergencyCancel: 'रद्द करें',
    emergencyNoContacts: 'अभी कोई संपर्क नहीं जोड़ा गया है। पहले सेटिंग में 1 से 3 संपर्क जोड़ें।',
    emergencyManageContacts: 'सेटिंग में संपर्क जोड़ें',
    emergencyCallFirst: 'पहले संपर्क को डायल करें',
    emergencyOpenSms: 'SMS ऐप में संदेश खोलें',
    emergencyShortcutTip: 'ऐप खुला होने पर तीन बार तेज़ी से Volume Up या Arrow Up दबाने पर यह स्क्रीन खुलती है।',
    emergencyStatusTitle: 'संपर्क स्थिति',

    rememberHeading: 'वॉइस नोट और रिमाइंडर',
    voiceNotesTab: 'वॉइस नोट',
    remindersTab: 'रिमाइंडर',
    recordStart: 'रिकॉर्डिंग शुरू करें',
    recordStop: 'रिकॉर्डिंग रोकें',
    recordNoteTitlePlaceholder: 'नोट का नाम (वैकल्पिक)',
    recordLimitTip: 'रिकॉर्डिंग केवल इसी डिवाइस पर सुरक्षित रहती है (अधिकतम 60 सेकंड)।',
    recordNoNotes: 'अभी कोई वॉइस नोट नहीं है। रिकॉर्डिंग शुरू करें दबाएं।',
    reminderAddTitle: 'नया रिमाइंडर जोड़ें',
    reminderPresets: 'त्वरित विकल्प',
    reminderTitleLabel: 'रिमाइंडर शीर्षक',
    reminderTimeLabel: 'दिनांक और समय',
    reminderCategoryLabel: 'श्रेणी',
    reminderAddBtn: 'रिमाइंडर सहेजें',
    reminderEmpty: 'कोई रिमाइंडर निर्धारित नहीं है।',
    deleteLabel: 'हटाएं',
    playLabel: 'सुनें',
    stopLabel: 'रोकें',
    markDoneLabel: 'पूर्ण करें',

    settingsHeading: 'सेटिंग और सुगमता',
    languageLabel: 'भाषा',
    safetyModeLabel: 'डेमो मोड (अभ्यास के लिए सुरक्षित)',
    safetyDemoDesc: 'चालू रहने पर आपात अलर्ट केवल सिमुलेट होता है और कोई SMS या कॉल नहीं होती।',
    textSizeLabel: 'टेक्स्ट आकार',
    textNormal: 'सामान्य',
    textLarge: 'बड़ा',
    textXLarge: 'अत्यधिक बड़ा',
    contrastLabel: 'उच्च-कंट्रास्ट डार्क मोड',
    contrastDesc: 'उजले और गहरे उच्च-कंट्रास्ट रंग के बीच बदलें।',
    speechRateLabel: 'बोलने की गति',
    autoSpeakLabel: 'परिणाम स्वतः बोलें',
    trustedContactsHeading: 'विश्वसनीय संपर्क',
    trustedContactsLimit: 'अधिकतम 3 संपर्क · 7 से 15 अंकों का नंबर',
    contactNameLabel: 'नाम',
    contactPhoneLabel: 'फ़ोन नंबर',
    contactRelationLabel: 'संबंध',
    contactAddBtn: 'संपर्क जोड़ें',
    contactPermissionNote: 'संपर्क केवल उनकी अनुमति से जोड़ें। डेमो के लिए डमी नंबर उपयोग करें।',
  },
  or: {
    brand: 'ନେତ୍ର ସାଥୀ',
    tagline: 'ସ୍ୱର-ପ୍ରଥମ, ଅଫ୍‌ଲାଇନ୍ ସହାୟକ ଆପ୍',
    homeIntro: 'ଦୈନନ୍ଦିନ ସ୍ୱାବଲମ୍ବନ ପାଇଁ ସ୍ପଷ୍ଟ ସ୍ୱର ସହାୟତା',
    homeSubtitle: 'ବଡ଼ ବଟନ୍ ସହ ଛପା ଲେଖା ଓ ଔଷଧ ଲେବଲ୍ ପଢ଼ନ୍ତୁ, ଭାରତୀୟ ଟଙ୍କା ଚିହ୍ନନ୍ତୁ, ଜରୁରୀ ସନ୍ଦେଶ ପଠାନ୍ତୁ ଏବଂ ସ୍ମରଣିକା ରଖନ୍ତୁ।',
    navHome: 'ମୁଖ୍ୟ',
    navRead: 'ପଢ଼ନ୍ତୁ',
    navCash: 'ଟଙ୍କା',
    navEmergency: 'ଜରୁରୀ',
    navRemember: 'ମନେ ରଖନ୍ତୁ',
    navSettings: 'ସେଟିଂ',
    demoModeOn: 'ଡେମୋ ମୋଡ୍ ଚାଲୁ',
    demoModeOff: 'ଲାଇଭ୍ ମୋଡ୍ ଚାଲୁ',
    voiceCommandBtn: 'ସ୍ୱର ଆଦେଶ',
    voiceListening: 'ଆଦେଶ ଶୁଣୁଛି…',
    voiceHint: 'କୁହନ୍ତୁ: ପଢ଼ନ୍ତୁ, ଔଷଧ, ଟଙ୍କା, ଜରୁରୀ, ମନେ ରଖନ୍ତୁ, ପୁଣି, କିମ୍ବା ଥମ୍।',
    voiceUnavailable: 'ଏହି ବ୍ରାଉଜର୍‌ରେ ସ୍ୱର ଚିହ୍ନଟ ଉପଲବ୍ଧ ନାହିଁ। ସମସ୍ତ ବଟନ୍ କାମ କରେ।',
    odiaVoiceWarning: 'ଏହି ଡିଭାଇସ୍‌ରେ ଓଡ଼ିଆ ସ୍ୱର ଉପଲବ୍ଧ ନାହିଁ। ଦୟାକରି ସ୍କ୍ରିନ୍ ରିଡର୍ ବ୍ୟବହାର କରନ୍ତୁ।',
    stopSpeaking: 'ବନ୍ଦ',
    repeatLast: 'ପୁଣି ଶୁଣନ୍ତୁ',
    pauseReading: 'ବିରାମ',
    resumeReading: 'ଆଗକୁ',
    backHome: 'ମୁଖ୍ୟ',

    readTitle: 'ପଢ଼ନ୍ତୁ',
    readDesc: 'ଛପା ସୂଚନା କିମ୍ବା ଔଷଧ ଲେବଲ୍ ସ୍କାନ୍ କରି ଧାଡ଼ି ଧାଡ଼ି ଶୁଣନ୍ତୁ।',
    cashTitle: 'ଟଙ୍କା',
    cashDesc: '₹10 ରୁ ₹500 ପର୍ଯ୍ୟନ୍ତ ଭାରତୀୟ ନୋଟ୍ ସତର୍କତାର ସହ ଯାଞ୍ଚ କରନ୍ତୁ।',
    emergencyTitle: 'ଜରୁରୀ',
    emergencyDesc: 'ସୁରକ୍ଷିତ ଡେମୋ ପରୀକ୍ଷା ସହ ତିନି ବିଶ୍ୱସ୍ତ ସମ୍ପର୍କଙ୍କୁ ଜଣାନ୍ତୁ।',
    rememberTitle: 'ମନେ ରଖନ୍ତୁ',
    rememberDesc: 'ଏକ ମିନିଟ୍ ସ୍ୱର ନୋଟ୍ ଓ ସ୍ମରଣିକା ଏହି ଡିଭାଇସ୍‌ରେ ରଖନ୍ତୁ।',

    modeText: 'ଛପା ଲେଖା',
    modeMedicine: 'ଔଷଧ ଲେବଲ୍',
    scanCamera: 'ଫଟୋ ନିଅନ୍ତୁ',
    uploadPhoto: 'ଛବି ବାଛନ୍ତୁ',
    tryPracticeSample: 'ଅଭ୍ୟାସ ନମୁନା ଦେଖନ୍ତୁ',
    readingProgress: 'ପଢ଼ାଯାଇଥିବା ଫଳାଫଳ',
    medicineSafetyHeading: 'ଔଷଧ ଲେବଲ୍ ଯାଞ୍ଚ',
    medicineSafetyNote: 'କେବଳ ଲେବଲ୍ ପଢ଼ାଯାଏ। ମାତ୍ରା କିମ୍ବା ସୁରକ୍ଷା ନିଶ୍ଚିତ କରେ ନାହିଁ। ସବୁବେଳେ ଡାକ୍ତରଙ୍କ ସହ ପରାମର୍ଶ କରନ୍ତୁ।',
    strengthLabel: 'ଛପା ଶକ୍ତି (ଯାଞ୍ଚ କରନ୍ତୁ)',
    expiryLabel: 'ସମ୍ଭାବ୍ୟ ଶେଷ ତାରିଖ',
    expiryPastWarning: 'ଏହି ତାରିଖ ପୁରୁଣା ଲାଗୁଛି। ବିଶେଷଜ୍ଞଙ୍କୁ ପଚାରିବା ବିନା ବ୍ୟବହାର କରନ୍ତୁ ନାହିଁ।',
    expiryNotFound: 'ଶେଷ ତାରିଖ ମିଳିଲା ନାହିଁ।',
    strengthNotFound: 'ଶକ୍ତି ଏକକ ମିଳିଲା ନାହିଁ।',
    noScanYet: 'ଫଟୋ ନିଅନ୍ତୁ, ଛବି ବାଛନ୍ତୁ କିମ୍ବା ଅଭ୍ୟାସ ନମୁନା ଚଲାନ୍ତୁ।',
    scanningNow: 'ଲେଖା ପଢ଼ାଯାଉଛି…',
    lineByLine: 'ଧାଡ଼ି ଧାଡ଼ି ଲେଖା',

    cashHeading: 'ଟଙ୍କା ଚିହ୍ନନ୍ତୁ',
    cashPositionTip: 'ଭଲ ଆଲୋକରେ ଗୋଟିଏ ନୋଟ୍‌କୁ ସିଧା ରଖି ସମ୍ପୂର୍ଣ୍ଣ ଦେଖାନ୍ତୁ।',
    cashPracticeBtn: '₹100 ଅଭ୍ୟାସ ନମୁନା ଚଲାନ୍ତୁ',
    cashDisclaimer: 'କେବଳ ମୂଲ୍ୟ ଚିହ୍ନଟ ସହାୟତା। ନକଲି ନୋଟ୍ ଚିହ୍ନଟ କରେ ନାହିଁ।',
    cashAcceptedPrefix: 'ଅନୁମାନିତ ନୋଟ୍',
    cashRejectedTitle: 'ମୂଲ୍ୟ ନିଶ୍ଚିତ ହୋଇପାରିଲା ନାହିଁ',
    cashPracticeBadge: 'ଅଭ୍ୟାସ ନମୁନା',
    cashNoScanYet: 'ନୋଟ୍ ଫଟୋ ନିଅନ୍ତୁ କିମ୍ବା ₹100 ଅଭ୍ୟାସ ନମୁନା ଦେଖନ୍ତୁ।',

    emergencyHeading: 'ଜରୁରୀ ସୂଚନା',
    emergencySub: 'ତିନି ଜଣ ବିଶ୍ୱସ୍ତ ସମ୍ପର୍କଙ୍କୁ ଜଣାନ୍ତୁ। ଭୁଲ୍‌ରେ ସନ୍ଦେଶ ନ ଯିବାକୁ ଡେମୋ ମୋଡ୍ ଚାଲୁ ରୁହେ।',
    emergencyDemoBtn: 'ଡେମୋ ଜରୁରୀ ସୂଚନା',
    emergencyLiveBtn: 'ଲାଇଭ୍ ଜରୁରୀ ସୂଚନା ପଠାନ୍ତୁ',
    emergencyConfirmTitle: 'ଲାଇଭ୍ ସୂଚନା ନିଶ୍ଚିତ କରନ୍ତୁ',
    emergencyConfirmBody: 'ଏହା ଆପଣଙ୍କ ସ୍ଥାନ ଯାଞ୍ଚ କରି ବିଶ୍ୱସ୍ତ ସମ୍ପର୍କଙ୍କ ପାଇଁ ସନ୍ଦେଶ ପ୍ରସ୍ତୁତ କରିବ। ଆଗକୁ ବଢ଼ିବେ?',
    emergencyConfirmSend: 'ନିଶ୍ଚିତ କରନ୍ତୁ',
    emergencyCancel: 'ବାତିଲ୍',
    emergencyNoContacts: 'କୌଣସି ବିଶ୍ୱସ୍ତ ସମ୍ପର୍କ ଯୋଗ ହୋଇନାହିଁ। ପ୍ରଥମେ ସେଟିଂରେ ଯୋଗ କରନ୍ତୁ।',
    emergencyManageContacts: 'ସେଟିଂରେ ସମ୍ପର୍କ ଯୋଗ କରନ୍ତୁ',
    emergencyCallFirst: 'ପ୍ରଥମ ସମ୍ପର୍କଙ୍କୁ କଲ୍ କରନ୍ତୁ',
    emergencyOpenSms: 'SMS ଆପ୍ ଖୋଲନ୍ତୁ',
    emergencyShortcutTip: 'ଆପ୍ ଖୋଲା ଥିବା ବେଳେ ତିନିଥର Volume Up କିମ୍ବା Arrow Up ଦବାଇ ଏଠାକୁ ଆସନ୍ତୁ।',
    emergencyStatusTitle: 'ସମ୍ପର୍କ ସ୍ଥିତି',

    rememberHeading: 'ସ୍ୱର ନୋଟ୍ ଓ ସ୍ମରଣିକା',
    voiceNotesTab: 'ସ୍ୱର ନୋଟ୍',
    remindersTab: 'ସ୍ମରଣିକା',
    recordStart: 'ରେକର୍ଡିଂ ଆରମ୍ଭ କରନ୍ତୁ',
    recordStop: 'ରେକର୍ଡିଂ ବନ୍ଦ କରନ୍ତୁ',
    recordNoteTitlePlaceholder: 'ନୋଟ୍ ନାମ (ଇଚ୍ଛାଧୀନ)',
    recordLimitTip: 'ରେକର୍ଡିଂ ଏହି ଡିଭାଇସ୍‌ରେ ସୁରକ୍ଷିତ ରୁହେ (ସର୍ବାଧିକ 60 ସେକେଣ୍ଡ)।',
    recordNoNotes: 'ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ସ୍ୱର ନୋଟ୍ ନାହିଁ।',
    reminderAddTitle: 'ନୂଆ ସ୍ମରଣିକା ଯୋଗ କରନ୍ତୁ',
    reminderPresets: 'ତୁରନ୍ତ ବିକଳ୍ପ',
    reminderTitleLabel: 'ସ୍ମରଣିକା ଶୀର୍ଷକ',
    reminderTimeLabel: 'ତାରିଖ ଓ ସମୟ',
    reminderCategoryLabel: 'ଶ୍ରେଣୀ',
    reminderAddBtn: 'ସଂରକ୍ଷଣ କରନ୍ତୁ',
    reminderEmpty: 'କୌଣସି ସ୍ମରଣିକା ନାହିଁ।',
    deleteLabel: 'ହଟାନ୍ତୁ',
    playLabel: 'ଶୁଣନ୍ତୁ',
    stopLabel: 'ବନ୍ଦ',
    markDoneLabel: 'ସମ୍ପୂର୍ଣ୍ଣ',

    settingsHeading: 'ସେଟିଂ ଓ ସୁଗମତା',
    languageLabel: 'ଭାଷା',
    safetyModeLabel: 'ଡେମୋ ମୋଡ୍ (ଅଭ୍ୟାସ ପାଇଁ)',
    safetyDemoDesc: 'ଚାଲୁ ଥିବା ବେଳେ ଜରୁରୀ ସନ୍ଦେଶ କେବଳ ଅଭ୍ୟାସ ଭାବେ ଦେଖାଯାଏ।',
    textSizeLabel: 'ଅକ୍ଷର ଆକାର',
    textNormal: 'ସାଧାରଣ',
    textLarge: 'ବଡ଼',
    textXLarge: 'ଅତି ବଡ଼',
    contrastLabel: 'ଉଚ୍ଚ-କଣ୍ଟ୍ରାଷ୍ଟ ଡାର୍କ ମୋଡ୍',
    contrastDesc: 'ଆଲୋକ ଏବଂ ଗାଢ଼ ରଙ୍ଗ ମଧ୍ୟରେ ବଦଳାନ୍ତୁ।',
    speechRateLabel: 'କଥା ବେଗ',
    autoSpeakLabel: 'ଫଳାଫଳ ଆପେ କୁହନ୍ତୁ',
    trustedContactsHeading: 'ବିଶ୍ୱସ୍ତ ସମ୍ପର୍କ',
    trustedContactsLimit: 'ସର୍ବାଧିକ 3 ସମ୍ପର୍କ · 7 ରୁ 15 ଅଙ୍କ',
    contactNameLabel: 'ନାମ',
    contactPhoneLabel: 'ଫୋନ୍ ନମ୍ବର',
    contactRelationLabel: 'ସମ୍ପର୍କ',
    contactAddBtn: 'ସମ୍ପର୍କ ଯୋଗ କରନ୍ତୁ',
    contactPermissionNote: 'କେବଳ ଅନୁମତି ନେଇ ସମ୍ପର୍କ ଯୋଗ କରନ୍ତୁ।',
  },
};
