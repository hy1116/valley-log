package com.valleylog;

import org.springframework.boot.SpringApplication;

public class TestValleyLogApplication {

	public static void main(String[] args) {
		SpringApplication.from(ValleyLogApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
