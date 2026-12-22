#!/usr/bin/env python3
"""Run standalone JVM rule tests; no Android SDK or device required."""
from pathlib import Path
import shutil, subprocess, tempfile, sys
root=Path(__file__).resolve().parents[1]
sources=[str(root/'backend/android/src/main/java/com/netrasaathi/app/ScanRules.java'),str(root/'backend/tests/ScanRulesTest.java')]
java=shutil.which('java')
if not java:sys.exit('Install a JDK 17+.')
compiler=[shutil.which('javac')] if shutil.which('javac') else [java,'-m','jdk.compiler/com.sun.tools.javac.Main']
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(compiler+['-d',tmp]+sources,check=True)
    subprocess.run([java,'-ea','-cp',tmp,'com.netrasaathi.app.ScanRulesTest'],check=True)
