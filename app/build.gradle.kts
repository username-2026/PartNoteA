plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.cosmo.partsnote"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.cosmo.partsnote"
        minSdk = 26
        targetSdk = 35
        versionCode = 3123
        versionName = "3.1.23"
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            // 보안 강화: R8 코드 난독화 및 미사용 리소스 축소 활성화
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    implementation("com.google.android.material:material:1.12.0")

    testImplementation("junit:junit:4.13.2")
}

// 웹(HTML/CSS/JS) 정식 회귀 테스트 스위트 실행 태스크 (./gradlew verifyWebRegression)
tasks.register<Exec>("verifyWebRegression") {
    group = "verification"
    description = "Runs the Node.js regression test suite in dev_tools/tests/run_regression.js"
    workingDir = rootProject.projectDir
    commandLine("node", "dev_tools/tests/run_regression.js")
}
