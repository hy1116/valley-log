plugins {
	java
	id("org.springframework.boot") version "4.2.0"
	id("io.spring.dependency-management") version "1.1.7"
}

group = "com.valleylog"
version = "0.0.1-SNAPSHOT"

java {
	toolchain {
		languageVersion = JavaLanguageVersion.of(21)
	}
}

repositories {
	mavenCentral()
}

dependencies {
	implementation("org.springframework.boot:spring-boot-starter-actuator")
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	implementation("org.springframework.boot:spring-boot-starter-websocket")
	implementation("org.flywaydb:flyway-database-postgresql")
	// Cloudflare Access 로그인 확인(admin/AccessLogin)에만 쓴다. Spring Security 자체는 쓰지 않는다.
	implementation("org.springframework.security:spring-security-oauth2-jose")
	compileOnly("org.projectlombok:lombok")
	runtimeOnly("org.postgresql:postgresql")
	annotationProcessor("org.projectlombok:lombok")
	testImplementation("org.springframework.boot:spring-boot-starter-actuator-test")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testImplementation("org.springframework.boot:spring-boot-starter-websocket-test")
	testImplementation("org.springframework.boot:spring-boot-testcontainers")
	testImplementation("org.testcontainers:testcontainers-junit-jupiter")
	testImplementation("org.testcontainers:testcontainers-postgresql")
	testCompileOnly("org.projectlombok:lombok")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
	testAnnotationProcessor("org.projectlombok:lombok")
}

tasks.withType<Test> {
	useJUnitPlatform()
}

// 프론트엔드(frontend/, Vite + React)는 npm으로 빌드하고 Spring Boot가 classpath:/static에서 내보낸다.
// 백엔드만 빌드하려면 -PskipFrontend를 붙인다.
val frontendDir = layout.projectDirectory.dir("frontend")

val npmInstall by tasks.registering(Exec::class) {
	description = "Installs frontend dependencies."
	workingDir = frontendDir.asFile
	commandLine("npm", "ci", "--no-audit", "--no-fund")
	inputs.files(frontendDir.file("package.json"), frontendDir.file("package-lock.json"))
	outputs.dir(frontendDir.dir("node_modules"))
}

val npmBuild by tasks.registering(Exec::class) {
	description = "Builds the frontend into frontend/dist."
	dependsOn(npmInstall)
	workingDir = frontendDir.asFile
	commandLine("npm", "run", "build")
	inputs.dir(frontendDir.dir("src"))
	inputs.dir(frontendDir.dir("public"))
	inputs.files(
		frontendDir.file("index.html"),
		frontendDir.file("admin.html"),
		frontendDir.file("package.json"),
		frontendDir.file("vite.config.ts"),
		frontendDir.file("tsconfig.json"),
		frontendDir.file("tsconfig.app.json"),
		frontendDir.file("tsconfig.node.json"),
	)
	outputs.dir(frontendDir.dir("dist"))
}

if (!providers.gradleProperty("skipFrontend").isPresent) {
	tasks.processResources {
		dependsOn(npmBuild)
		from(frontendDir.dir("dist")) { into("static") }
	}
}
