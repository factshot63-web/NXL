import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.tasks.KotlinCompile

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}

// Align Java/Kotlin JVM targets in every subproject (plugins such as
// file_picker default to Java 11 / Kotlin 1.8, which fails the build).
subprojects {
    tasks.withType<JavaCompile>().configureEach {
        sourceCompatibility = JavaVersion.VERSION_17.toString()
        targetCompatibility = JavaVersion.VERSION_17.toString()
    }
    tasks.withType<KotlinCompile>().configureEach {
        compilerOptions {
            jvmTarget.set(JvmTarget.JVM_17)
        }
    }
}

// Surface build failure reason as a GitHub Actions annotation.
gradle.buildFinished {
    val f = failure
    if (f != null) {
        var msg = f.message ?: f.toString()
        var cause = f.cause
        while (cause != null) {
            msg += " CAUSE: " + (cause.message ?: cause.toString())
            cause = cause.cause
        }
        println("::error::BUILDFAIL " + msg.replace("\n", " | ").take(900))
    }
}
