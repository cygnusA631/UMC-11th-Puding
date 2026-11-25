#!/usr/bin/env python3
"""Compile using cached dependencies, then run DB-free contracts without a listening socket.

This does NOT validate MySQL transactions or replace ./gradlew test.
"""
from pathlib import Path
import json
import os
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(os.environ.get('UMC_DEPENDENCY_CACHE', str(Path.home()/'.gradle/caches/modules-2/files-2.1')))
JAVA = Path(os.environ.get('JAVA_HOME', '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home'))/'bin'
JARS = sorted(CACHE.rglob('*.jar'))
if not JARS:
    raise SystemExit('Cached Gradle dependencies are required. Run ./gradlew test in a normal terminal first.')
CLASSPATH = os.pathsep.join(map(str,JARS))
RESULT = ROOT.parent/'results/week08-backend-offline-verification.json'
RESULT.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='umc-week08-check-') as temp:
    out = Path(temp)
    extension = out/'mockito-extensions/org.mockito.plugins.MockMaker'
    extension.parent.mkdir()
    extension.write_text('mock-maker-proxy\n')
    sources = sorted((ROOT/'src/main/java').rglob('*.java')) + sorted((ROOT/'src/test/java').rglob('*.java'))
    compiler = [str(JAVA/'javac'),'-encoding','UTF-8','-parameters','-cp',CLASSPATH,
                '-processorpath',CLASSPATH,'-d',str(out),*map(str,sources)]
    subprocess.run(compiler,check=True)
    launcher = out/'OfflineLauncher.java'
    launcher.write_text('''
import org.junit.platform.launcher.core.*;
import org.junit.platform.launcher.listeners.*;
import static org.junit.platform.engine.discovery.DiscoverySelectors.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.*;
import java.util.*;
public class OfflineLauncher {
  public static void main(String[] args) throws Exception {
    var listener = new SummaryGeneratingListener();
    var launcher = LauncherFactory.create();
    launcher.registerTestExecutionListeners(listener);
    launcher.execute(LauncherDiscoveryRequestBuilder.request().selectors(
      selectClass("com.umc.movie.Week08ContractTests"),selectClass("com.umc.movie.JwtUtilTests")).build());
    var s=listener.getSummary();
    var result=new LinkedHashMap<String,Object>();
    result.put("target","In-process MockMvc + real controllers/services, mocked repositories; no DB or live HTTP");
    result.put("compiled","All main and test Java sources using cached dependencies and Java 21");
    result.put("testsFound",s.getTestsFoundCount());
    result.put("testsSucceeded",s.getTestsSucceededCount());
    result.put("testsFailed",s.getTestsFailedCount());
    result.put("testsSkipped",s.getTestsSkippedCount());
    result.put("failures",s.getFailures().stream().map(f->f.getTestIdentifier().getDisplayName()+": "+f.getException()).toList());
    result.put("notVerified",List.of("MySQL commit/rollback and UNIQUE concurrency","Live HTTP and Swagger UI browser rendering","Manual screenshots"));
    new ObjectMapper().writerWithDefaultPrettyPrinter().writeValue(Path.of(args[0]).toFile(),result);
    System.out.println(new ObjectMapper().writeValueAsString(result));
    if(s.getTestsFailedCount()>0 || s.getTestsSucceededCount()!=18) System.exit(1);
  }
}
''')
    subprocess.run([str(JAVA/'javac'),'-proc:none','-cp',CLASSPATH,'-d',str(out),str(launcher)],check=True)
    subprocess.run([str(JAVA/'java'),'-cp',str(out)+os.pathsep+CLASSPATH,'OfflineLauncher',str(RESULT)],check=True)
