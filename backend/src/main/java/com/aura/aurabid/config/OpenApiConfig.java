package com.aura.aurabid.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    public static final String BEARER_SCHEME = "bearerAuth";
    public static final String HOST_TOKEN_SCHEME = "hostToken";

    @Bean
    public OpenAPI aurabidOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Aurabid – Real-Time Multi-Room Auction Platform API")
                        .version("1.1.0")
                        .description("JWT-authenticated multi-room auction REST API with role-based access control, "
                                + "host authorization, private invitation rooms, optimistic-locking bidding, and STOMP WebSockets.")
                        .contact(new Contact().name("Aurabid Team")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER_SCHEME))
                .components(new Components()
                        .addSecuritySchemes(BEARER_SCHEME, new SecurityScheme()
                                .name(BEARER_SCHEME)
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("Paste JWT token from POST /api/auth/login"))
                        .addSecuritySchemes(HOST_TOKEN_SCHEME, new SecurityScheme()
                                .name("X-Host-Token")
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.HEADER)
                                .description("Optional/secondary host token returned when creating a room")));
    }
}
