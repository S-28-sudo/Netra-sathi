#!/usr/bin/env python3
"""Generate the native Flutter shell and assemble the checked-in frontend/backend."""
import argparse
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=pathlib.Path,default=ROOT/"app")
    parser.add_argument("--skip-pub",action="store_true")
    args=parser.parse_args()
    output=args.output.resolve()
    flutter=shutil.which("flutter") or shutil.which("flutter.bat")
    if not flutter:
        sys.exit("Install Flutter stable (3.32 or newer), Android Studio, Android SDK, and put flutter on PATH.")
    if output.exists():
        sys.exit(f"Refusing to overwrite {output}. Use a new --output path.")
    subprocess.run([flutter,"create","--no-pub","--platforms=android","--android-language=java","--org=com.netrasaathi","--project-name=app",str(output)],check=True)
    for name in ("lib","test"):
        shutil.rmtree(output/name,ignore_errors=True)
        shutil.copytree(ROOT/"frontend"/name,output/name)
    shutil.copy2(ROOT/"frontend"/"pubspec.yaml",output/"pubspec.yaml")
    # Remove fixture template's Java activity before copying actual backend.
    java_dir=output/"android/app/src/main/java/com/netrasaathi/app"
    java_dir.mkdir(parents=True,exist_ok=True)
    shutil.copytree(ROOT/"backend/android/src",output/"android/app/src",dirs_exist_ok=True)
    gradle=output/"android/app/build.gradle.kts"
    deps=(ROOT/"backend/android/dependencies.gradle.kts.txt").read_text(encoding="utf-8")
    if gradle.exists():
        source=gradle.read_text(encoding="utf-8")
        source,count=re.subn(r"minSdk\s*=\s*[^\n]+","minSdk = 26",source,count=1)
        if count!=1:sys.exit("Unexpected Flutter Gradle template. Set minSdk = 26 and append dependencies manually.")
        gradle.write_text(source+"\n"+deps,encoding="utf-8")
    else:
        gradle=output/"android/app/build.gradle"
        source=gradle.read_text(encoding="utf-8")
        source,count=re.subn(r"minSdk(?:Version)?\s*(?:=\s*)?[^\n]+","minSdkVersion 26",source,count=1)
        if count!=1:sys.exit("Unexpected Flutter Gradle template. Set minSdkVersion 26 and append dependencies manually.")
        groovy=re.sub(r'implementation\("([^"]+)"\)',r'implementation "\1"',deps)
        gradle.write_text(source+"\n"+groovy,encoding="utf-8")
    # Use app-specific display name from copied manifest; Flutter creates themes and default launcher art.
    if not args.skip_pub:subprocess.run([flutter,"pub","get"],cwd=output,check=True)
    print(f"Assembled at {output}\nRun: cd \"{output}\"\nflutter run\nOr: flutter build apk --debug")
if __name__=="__main__":main()
