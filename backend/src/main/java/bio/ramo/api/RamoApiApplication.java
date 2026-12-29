package bio.ramo.api;

import bio.ramo.api.common.DnsCachePolicy;
import bio.ramo.api.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableConfigurationProperties(AppProperties.class)
@EnableScheduling
public class RamoApiApplication {

	public static void main(String[] args) {
		DnsCachePolicy.apply(); // mitigação DNS rebinding (F-004) — antes de qualquer resolução
		SpringApplication.run(RamoApiApplication.class, args);
	}

}
