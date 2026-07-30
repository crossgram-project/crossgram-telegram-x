plugins {
  java
}

repositories {
  mavenCentral()
}

dependencies {
  implementation("org.json:json:20250517")
  testImplementation(platform("org.junit:junit-bom:5.13.4"))
  testImplementation("org.junit.jupiter:junit-jupiter")
  testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

sourceSets {
  main {
    java {
      srcDir("../../features/server-switch/files/app/src/main/java")
      include("org/thunderdog/challegram/crossgram/CrossgramServerConfiguration.java")
      include("org/thunderdog/challegram/crossgram/CrossgramServerConfigurationStore.java")
    }
  }
}

tasks.test {
  useJUnitPlatform()
}
