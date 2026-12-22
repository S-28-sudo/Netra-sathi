# Netra Saathi
**Voice-first, offline-first assistive Android application**  
Hackathon prototype for Viksit Bharat 2047 / Healthy & Empowered Villages

This project contains the Flutter frontend and the on-device Java Android backend for the four proposed modules. It is an original implementation of the requirements in the supplied proposal screenshots, not a copy of a third-party app.

## 1. Try it on Android

Prerequisites:
- A recent stable Flutter SDK (3.32 or newer), Android Studio with a compatible SDK and JDK, and Python 3.10+.
- An Android phone running Android 8 (API 26) or later. Enable USB debugging for development.
- Internet during development/dependency download. The release app itself uses local models, voice assets, storage and device APIs rather than a web server.

From the extracted **NetraSaathi** folder:

```bash
flutter doctor
python tools/setup.py
cd app
flutter devices
flutter run
```

On Windows you can use `py tools/setup.py` rather than `python`. The setup utility generates a standard Flutter Android project (including Gradle wrapper, themes, launch resources), then installs the actual frontend and backend source from this archive. It will not overwrite an existing output directory. If a recent Flutter template changes its Gradle DSL, set app minSdk to 26 and append the dependencies listed under `backend/android/dependencies.gradle.kts.txt` manually.

Build an APK once Flutter and Android SDK are installed:

```bash
cd app
flutter analyze
flutter test
flutter build apk --debug
```

APK: `app/build/app/outputs/flutter-apk/app-debug.apk`.

For distribution, configure your own signing credentials and use a release build. Debug builds are suitable for a controlled hackathon demo, not a production accessibility or emergency product. Do not distribute a release until permissions, accessibility, privacy, model performance, and alarms have been validated.

## 2. Project layout

```text
NetraSaathi/
├── frontend/
│   ├── lib/main.dart          Flutter UI and workflows
│   ├── lib/strings.dart       English, Hindi, Odia interface/prompt text
│   ├── lib/device.dart        Typed MethodChannel client
│   ├── test/                 localization tests
│   └── pubspec.yaml
├── backend/
│   ├── android/src/main/
│   │   ├── java/com/netrasaathi/app/
│   │   │   ├── MainActivity.java     native device API and orchestration
│   │   │   ├── LocalStore.java       app-private contacts, notes, reminders
│   │   │   ├── ScanRules.java        OCR parsing and fixed voice commands
│   │   │   ├── CurrencyModel.java    optional TFLite inference
│   │   │   ├── ReminderReceiver.java local notifications
│   │   │   └── BootReceiver.java     reschedule on boot
│   │   ├── assets/odia/       recorded-prompt placement guide
│   │   ├── assets/model/      model placement guide
│   │   └── AndroidManifest.xml
│   └── tests/                 standalone Java assertions
├── tools/
│   ├── setup.py               creates the Flutter Android shell
│   ├── test_backend.py        standalone JVM rule tests
│   └── train_currency.py      real model training and evaluation
└── docs/
    ├── API.md                 frontend/backend contract
    └── VALIDATION.md          test checklist and development status
```

## 3. Architecture

```text
Large accessible Flutter controls / TalkBack / fixed spoken commands
                          |
                    MethodChannel
                          |
        +-----------------+----------------+
        | Java Android services            |
        | OCR / TFLite / TTS / recorder    |
        | SMS / GPS / dialer / alarms      |
        +-----------------+----------------+
                          |
     Private device preferences + AAC voice files
```

**No Node.js, remote REST server, database server, cloud account, login, or API key is required.** The backend is a native service layer running inside the Android app because the proposal prioritizes rural offline access. SharedPreferences stores structured JSON for small local collections; voice recordings are stored in the app's private files directory. Release manifest removes the Internet permission; inspect the merged release manifest before distribution.

## 4. Implemented workflows

| Module | Prototype implementation |
|---|---|
| Read | System camera capture, bundled ML Kit Latin/Devanagari OCR, results spoken line by line, pause/resume/repeat. Medicine mode reports uncertain printed strength and explicitly labelled possible expiry; it never recommends dosing or confirms a product's safety. |
| Cash | Camera, conservative experimental OCR matching without weights; optional trained TFLite classifier with an additional OTHER class, probability and margin rejection. No counterfeit detection. |
| Emergency | Local trusted contacts (up to three), safe demo by default, live confirmation, runtime permissions, recent location or a time-limited location attempt, separate SMS send statuses, first-contact dialer. Triple Volume Up while app is open opens the Emergency screen. |
| Remember | Local voice recording/play/delete (one minute per note), preset or caregiver-entered reminders, Android notifications, foreground announcement or tap notification to hear. |
| Accessibility | Large touch controls, icon/text labels, contrast, readable typography, TalkBack semantics, scalable text, English/Hindi/Odia UI, installed offline TTS and optional Odia prompt recordings. Android on-device speech recognizer where available (API 31+ and installed service/model). |

Voice commands are a fixed, recognized vocabulary. The Android recognizer itself is generic on-device speech recognition and the app filters its output. Touch remains available when offline speech recognition is missing. Pronunciation of OCR text depends on the chosen installed voice and original script. Odia text is not translated/reinterpreted.

## 5. Set up the demo

1. Open Settings and select English, Hindi, or Odia. Add one to three trusted contacts with their permission. For a practice session use a dummy non-sensitive number with a syntactically valid seven-to-fifteen digit structure; **keep Demo mode enabled**.
2. Open Cash, choose the practice sample, and hear a labelled simulated ₹100 result. This is not evidence of currency recognition accuracy.
3. Open Read, choose Medicine label, and try the practice sample. The fictional example deliberately contains an old expiry and the confirmation warning.
4. Open Emergency and choose Practice emergency alert. Each recipient must show simulated status. No location request, SMS or dialer launch occurs in demo mode.
5. In Remember, record a short voice note, play it and add a future appointment reminder.

A real camera scan is independent of the practice samples. A demo alert never sends an SMS even if contacts are genuine.

## 6. Train the currency model (required for actual classifier)

No note photographs or trained model were supplied. Do not claim model accuracy until you have evaluated it. Collect or obtain permission to use real photographs of supported banknotes in varying lighting, angles, both sides, worn/folded conditions, and non-banknote examples. Split by **physical note and capture session**, not randomly by near-duplicate image. Include separate validation and untouched test sessions.

```text
data/
  train/10/  train/20/  train/50/  train/100/  train/200/  train/500/  train/other/
  val/10/    val/20/    val/50/    val/100/    val/200/    val/500/    val/other/
  test/10/   test/20/   test/50/   test/100/   test/200/   test/500/   test/other/
```

```bash
# Python 3.10 or 3.11 in a separate ML environment is recommended.
python -m venv .ml-env
# Activate it using the command appropriate to your OS.
python -m pip install tensorflow==2.16.1 "numpy<2"
python tools/train_currency.py /path/to/data --epochs 15
```

The script uses a MobileNetV2 classifier, computes held-out statistics and exports the documented TFLite input/output contract. It requires real images in all three splits; five images per folder is only the script's technical minimum, not sufficient evidence of performance. The first pretrained training run downloads weights. The output goes into `backend/android/src/main/assets/model/currency.tflite`. Review `currency.evaluation.json` and decline deployment if wrong accepted predictions remain unsafe. If you already assembled `app`, copy just the model to `app/android/app/src/main/assets/model/currency.tflite` and rebuild, or run setup into a new output folder.

Without the model, actual cash scans use an experimental OCR estimate, requiring matching denomination words, digits and a reserve-bank marker. Failure to identify is normal. Neither the fallback nor model validates that an item is a genuine banknote.

## 7. Odia audio

A human-recorded prompt list is in `backend/android/src/main/assets/odia/README.md`. Record the key prompts with a fluent Odia speaker and verify their wording. Copy the MP3s to the assets folder before setup, or into the equivalent generated app assets directory afterward. If a file is absent, the app tries an installed local TTS voice. If none exists, it displays a voice-unavailable warning with a TalkBack fallback. Translations are draft text, not yet checked by a native-speaking accessibility tester.

## 8. Safety, reliability and privacy limitations

- This is a prototype, not a clinical decision or emergency-response system. OCR can misread packaging and expiry dates; a future detected date does not establish safety. Always confirm medication information with an appropriate health professional. The reader reports printed strength, not dosage instructions.
- Real SMS requires a SIM, mobile service, permission, and possibly carrier charges; no mobile data is needed for standard SMS, but service and delivery are not guaranteed. The app reports the Android send callback, not receipt or delivery. GPS may be stale, approximate, unavailable or denied. Withholding location still allows an SMS when permission and service permit.
- Automatic background/lock-screen hardware triggers, automatic calling and exact-alarm guarantees are **not implemented**. Triple Volume Up opens the alert screen while the application is foregrounded, then live sending requires an explicit confirmation to avoid accidental dispatch. Dialing opens the native dialer, not an automatic call.
- Reminder alarms are inexact and subject to battery saver, permissions, reboot and force-stop behavior. Do not use them alone for critical medication schedules. Background notifications are spoken when opened; a foreground reminder also requests speech.
- The standard system camera is used with spoken positioning instructions, not real-time direction/blur detection. The camera app's own accessibility depends on the device.
- Odia print OCR, live camera framing guidance, continuous wake words, object recognition, accessible navigation and government scheme integrations remain roadmap features.
- The release app requests no Internet permission and app-specific data is not sent to an application server. Android OS/camera/voice services, mobile carriers, linked apps, notification settings, and the recipient's handling of SMS are outside the app's control. The camera provider may have its own storage policy. Scans are deleted from app cache after processing; app-private data is not separately encrypted beyond Android's normal sandbox/device protections. No cloud backup is enabled in the supplied manifest.
- Check Google Play SMS-permission policy if planning store distribution; controlled sideload testing may be needed.
- Native build/device verification, TalkBack trials with real users, a trained cash model and real Odia recordings must happen before pilot use.

## 9. Validation commands

```bash
python tools/test_backend.py
# After setup and with Flutter installed:
cd app
flutter analyze
flutter test
flutter run
```

Refer to `docs/VALIDATION.md`. Backend rule tests can run on a standalone Java 17+ JVM. The Android SDK and Flutter were not available in the creation environment, so no tested APK is included and the native integration is not claimed to have been device-tested.

## 10. Technical references

- [ML Kit bundled OCR for Android](https://developers.google.com/ml-kit/vision/text-recognition/v2/android)
- [Android on-device SpeechRecognizer](https://developer.android.com/reference/android/speech/SpeechRecognizer)
- [Android SmsManager callbacks and permissions](https://developer.android.com/reference/android/telephony/SmsManager)
- [Android alarm scheduling](https://developer.android.com/develop/background-work/services/alarms)
